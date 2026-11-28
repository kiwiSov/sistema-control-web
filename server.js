// Servidor web: mismas reglas que Datos.java / BaseDatos.java, misma base de Supabase.
// Navegador -> /api (Express) -> pg -> Supabase. La contrasena de la BD nunca llega al navegador.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
require('pg').types.setTypeParser(1082, v => v); // las fechas (date) se quedan como texto AAAA-MM-DD, sin cambios por zona horaria
const express = require('express'), jwt = require('jsonwebtoken'), { Pool } = require('pg');

// ---- Configuracion: variables de entorno o el mismo conexion.properties del programa Java
const cfg = {};
try { for (const l of fs.readFileSync(path.join(__dirname, 'conexion.properties'), 'utf8').split(/\r?\n/)) {
  const m = l.match(/^\s*([^#=\s]+)\s*=\s*(.*)$/); if (m) cfg[m[1]] = m[2].trim(); } } catch (e) {}
try { for (const l of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) {
  const m = l.match(/^\s*([^#=\s]+)\s*=\s*(.*)$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim(); } } catch (e) {}
const pool = new Pool({
  host: process.env.PGHOST || cfg.host, port: +(process.env.PGPORT || cfg.puerto || 5432),
  database: process.env.PGDATABASE || cfg.base || 'postgres', user: process.env.PGUSER || cfg.usuario,
  password: process.env.PGPASSWORD || cfg.contrasena,
  ssl: (process.env.PGSSL || cfg.ssl || 'require') === 'disable' ? false : { rejectUnauthorized: false },
  max: 5, connectionTimeoutMillis: 10000
});
// Si no hay JWT_SECRET se genera uno al arrancar (las sesiones se cierran al reiniciar el servidor).
const SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const sha = t => crypto.createHash('sha256').update(String(t), 'utf8').digest('hex');
const q = (sql, p) => pool.query(sql, p);

const app = express();
app.set('trust proxy', 1); // detras del proxy de Render/Railway: IP real para el limite de intentos
app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(__dirname, 'public')));
const wrap = fn => (req, res) => fn(req, res).catch(e => {
  // 23503 FK, 23505 unico, 23514 check (las mismas reglas que protegen al programa Java)
  const msg = { '23503': 'Ese registro esta en uso en otra tabla, no se puede borrar.', '23505': 'Ya existe un registro con ese dato (usuario, RFC o clave repetidos).',
    '23514': 'Algun dato no cumple las reglas de la base.', '22P02': 'Dato con formato incorrecto.' }[e.code] || 'Error del servidor: ' + e.message;
  res.status(e.status || 400).json({ error: e.status ? e.message : msg });
});
const fail = (status, message) => { const e = new Error(message); e.status = status; throw e; };

// ---- Login (misma comparacion de hash SHA-256 que Seguridad.java)
const intentos = {};
app.post('/api/login', wrap(async (req, res) => {
  const { usuario = '', contrasena = '' } = req.body, k = req.ip + usuario.toLowerCase();
  if ((intentos[k] || 0) >= 8) fail(429, 'Demasiados intentos. Espera unos minutos.');
  const r = await q('select id, usuario, nombre, rol, activo, contrasena from usuarios where lower(usuario)=lower($1)', [usuario]);
  const u = r.rows[0];
  if (!u || !u.activo || u.contrasena !== sha(contrasena)) { intentos[k] = (intentos[k] || 0) + 1; setTimeout(() => delete intentos[k], 600000); fail(401, 'Usuario o contrasena incorrectos.'); }
  delete intentos[k];
  const user = { id: u.id, usuario: u.usuario, nombre: u.nombre, rol: u.rol };
  res.json({ token: jwt.sign(user, SECRET, { expiresIn: '8h' }), user });
}));
const auth = (req, res, next) => { try { req.user = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), SECRET); next(); } catch (e) { res.status(401).json({ error: 'Sesion vencida' }); } };
const admin = (req, res, next) => req.user.rol === 'Admin' ? next() : res.status(403).json({ error: 'Solo para administradores.' });
app.get('/healthz', (req, res) => res.send('ok'));
app.get('/api/cuentas', wrap(async (req, res) => {
  const rol = req.query.rol === 'Admin' ? 'Admin' : 'Usuario';
  res.json((await q('select usuario, nombre from usuarios where rol=$1 and activo order by usuario', [rol])).rows);
}));
app.use('/api', auth);
app.get('/api/yo', (req, res) => res.json(req.user));

// ---- CRUD generico (usuarios, proveedores, materiales, equipos) con validaciones iguales al esquema
const T = {
  usuarios: { admin: true, cols: ['usuario', 'nombre', 'rol', 'activo'], sel: 'id, usuario, nombre, rol, activo' },
  proveedores: { admin: true, cols: ['rfc', 'nombre', 'contacto', 'telefono', 'correo', 'condiciones_pago', 'activo'] },
  materiales: { admin: true, cols: ['clave', 'descripcion', 'unidad', 'categoria', 'stock_minimo', 'precio_referencia'] },
  equipos: { cols: ['nombre', 'equipo', 'falla', 'costo', 'estado'] }
};
// Leer proveedores y materiales lo puede hacer cualquier usuario (los necesita para crear ordenes); modificar solo el admin.
const needAdmin = (req, res, next) => T[req.params.t] ? ((T[req.params.t].admin && !(req.method === 'GET' && req.params.t !== 'usuarios')) ? admin(req, res, next) : next()) : res.status(404).json({ error: 'No existe' });
const vals = (t, b, parcial) => T[t].cols.map(c => b[c]);
function valida(t, b) {
  if (t === 'usuarios' && !/^[A-Za-z0-9_]{4,15}$/.test(b.usuario || '')) fail(400, 'Usuario: 4 a 15 letras, numeros o guion bajo.');
  if (t === 'proveedores') { if (!/^.{12,13}$/.test(b.rfc || '')) fail(400, 'El RFC debe tener 12 o 13 caracteres.'); if (!/^[0-9]{10}$/.test(b.telefono || '')) fail(400, 'Telefono: 10 digitos.'); }
  if (t === 'materiales' && !(+b.precio_referencia > 0)) fail(400, 'El precio debe ser mayor a 0.');
  if (t === 'equipos') {
    const L = /^[a-zA-ZáéíóúÁÉÍÓÚñÑ ]+$/, nom = (b.nombre || '').trim(), fa = (b.falla || '').trim();
    if (!L.test(nom) || nom.length < 3) fail(400, 'El nombre solo puede tener letras y espacios (mínimo 3 letras).');
    if (!(b.equipo || '').trim()) fail(400, 'Elige el tipo de equipo.');
    if (fa.length < 5 || !L.test(fa)) fail(400, 'La descripción: mínimo 5 caracteres, solo letras y espacios, sin comas. Si quieres escribir números hazlo con letras.');
    if (!(+b.costo > 0 && +b.costo <= 100000)) fail(400, 'El costo debe ser mayor a 0 y máximo $100,000.');
    if (!['En revision', 'En proceso', 'Finalizado', 'Entregado'].includes(b.estado)) fail(400, 'Estado de equipo no válido.');
  }
  for (const c of T[t].cols) if (b[c] == null || b[c] === '' || (typeof b[c] === 'number' && isNaN(b[c]))) fail(400, 'Falta el campo: ' + c);
}
app.get('/api/t/:t', needAdmin, wrap(async (req, res) => {
  const t = T[req.params.t];
  res.json((await q(`select ${t.sel || '*'} from ${req.params.t} order by id`)).rows);
}));
app.post('/api/t/:t', needAdmin, wrap(async (req, res) => {
  const n = req.params.t, t = T[n], b = req.body; valida(n, b);
  const cols = [...t.cols], v = vals(n, b);
  if (n === 'usuarios') { if (!b.contrasena || b.contrasena.length < 6) fail(400, 'La contrasena debe tener al menos 6 caracteres.'); cols.push('contrasena'); v.push(sha(b.contrasena)); }
  const r = await q(`insert into ${n} (${cols.join(',')}) values (${cols.map((_, i) => '$' + (i + 1))}) returning id`, v);
  res.json({ id: r.rows[0].id });
}));
app.put('/api/t/:t/:id', needAdmin, wrap(async (req, res) => {
  const n = req.params.t, t = T[n], b = req.body; valida(n, b);
  const cols = [...t.cols], v = vals(n, b);
  if (n === 'usuarios' && b.contrasena) { cols.push('contrasena'); v.push(sha(b.contrasena)); }
  if (n === 'usuarios' && +req.params.id === req.user.id && (b.activo === false || b.rol !== 'Admin')) fail(400, 'No puedes quitarte tu propio acceso de administrador.');
  v.push(req.params.id);
  await q(`update ${n} set ${cols.map((c, i) => c + '=$' + (i + 1))} where id=$${v.length}`, v);
  res.json({ ok: true });
}));
app.delete('/api/t/:t/:id', needAdmin, wrap(async (req, res) => {
  if (req.params.t === 'usuarios' && +req.params.id === req.user.id) fail(400, 'No puedes eliminar tu propio usuario.');
  await q(`delete from ${req.params.t} where id=$1`, [req.params.id]); res.json({ ok: true });
}));

// ---- Ordenes de compra (flujo de Estados.java)
const FLUJO = { 'Borrador': ['Enviada', 'Cancelada'], 'Enviada': ['Parcialmente recibida', 'Recibida', 'Cancelada'], 'Parcialmente recibida': ['Recibida'], 'Recibida': ['Cerrada'], 'Cerrada': [], 'Cancelada': [] };
app.get('/api/flujo', (req, res) => res.json(FLUJO));
const baseOrd = `select v.*, p.nombre as proveedor, (v.estado in ('Borrador','Enviada','Parcialmente recibida') and v.fecha_entrega < current_date) as vencida,
  greatest(current_date - v.fecha_entrega, 0) as dias_retraso from v_ordenes_totales v join proveedores p on p.id = v.id_proveedor`;
app.get('/api/ordenes', wrap(async (req, res) => res.json((await q(baseOrd + ' order by v.id desc')).rows)));
app.get('/api/ordenes/folio', wrap(async (req, res) => res.json({ folio: 'OC-' + String((await q('select coalesce(max(id),0)+1 n from ordenes_compra')).rows[0].n).padStart(4, '0') })));
app.get('/api/ordenes/:id', wrap(async (req, res) => {
  const o = (await q(baseOrd + ' where v.id=$1', [req.params.id])).rows[0]; if (!o) fail(404, 'Orden no encontrada');
  o.observaciones = (await q('select observaciones from ordenes_compra where id=$1', [o.id])).rows[0].observaciones;
  o.prov = (await q('select rfc, contacto, telefono, correo, condiciones_pago from proveedores where id=$1', [o.id_proveedor])).rows[0];
  o.partidas = (await q(`select pa.id, pa.id_material, m.clave, m.descripcion, m.unidad, pa.cantidad, pa.precio_unitario, pa.cantidad_recibida
    from partidas_orden pa join materiales m on m.id = pa.id_material where pa.id_orden=$1 order by pa.id`, [o.id])).rows;
  o.historial = (await q('select fecha, usuario, estado_anterior, estado_nuevo from historial_orden where id_orden=$1 order by id', [o.id])).rows;
  res.json(o);
}));
async function tx(fn) { const c = await pool.connect(); try { await c.query('begin'); const r = await fn(c); await c.query('commit'); return r; } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); } }
app.post('/api/ordenes', wrap(async (req, res) => {
  const { id_proveedor, fecha_entrega, observaciones = '', partidas = [] } = req.body;
  if (!id_proveedor || !fecha_entrega) fail(400, 'Elige proveedor y fecha de entrega.');
  if (!partidas.length) fail(400, 'Agrega al menos una partida.');
  if (new Set(partidas.map(p => +p.id_material)).size !== partidas.length) fail(400, 'Un material no puede repetirse en la misma orden.');
  const prov = (await q('select activo from proveedores where id=$1', [id_proveedor])).rows[0];
  if (!prov || !prov.activo) fail(400, 'El proveedor no esta activo.');
  const id = await tx(async c => {
    const o = await c.query('insert into ordenes_compra (id_proveedor, fecha_entrega, observaciones, creada_por) values ($1,$2,$3,$4) returning id', [id_proveedor, fecha_entrega, observaciones.slice(0, 200), req.user.usuario]);
    for (const p of partidas) await c.query('insert into partidas_orden (id_orden, id_material, cantidad, precio_unitario) values ($1,$2,$3,$4)', [o.rows[0].id, p.id_material, p.cantidad, p.precio_unitario]);
    await c.query('insert into historial_orden (id_orden, usuario, estado_anterior, estado_nuevo) values ($1,$2,$3,$4)', [o.rows[0].id, req.user.usuario, '-', 'Borrador']);
    return o.rows[0].id;
  });
  res.json({ id });
}));
app.post('/api/ordenes/:id/estado', wrap(async (req, res) => {
  const nuevo = req.body.estado;
  await tx(async c => {
    const o = (await c.query('select estado from ordenes_compra where id=$1 for update', [req.params.id])).rows[0]; if (!o) fail(404, 'Orden no encontrada');
    if (['Parcialmente recibida', 'Recibida'].includes(nuevo) && o.estado === 'Enviada') fail(400, 'Ese estado se pone solo cuando se registran recepciones.');
    if (!(FLUJO[o.estado] || []).includes(nuevo)) fail(400, `No se puede pasar de "${o.estado}" a "${nuevo}".`);
    await c.query('update ordenes_compra set estado=$1 where id=$2', [nuevo, req.params.id]);
    await c.query('insert into historial_orden (id_orden, usuario, estado_anterior, estado_nuevo) values ($1,$2,$3,$4)', [req.params.id, req.user.usuario, o.estado, nuevo]);
  });
  res.json({ ok: true });
}));
app.post('/api/ordenes/:id/recepcion', wrap(async (req, res) => {
  const cant = parseInt(req.body.cantidad, 10);
  if (!(cant > 0)) fail(400, 'La cantidad debe ser mayor a 0.');
  const nuevoEstado = await tx(async c => {
    const o = (await c.query('select estado from ordenes_compra where id=$1 for update', [req.params.id])).rows[0]; if (!o) fail(404, 'Orden no encontrada');
    if (!['Enviada', 'Parcialmente recibida'].includes(o.estado)) fail(400, 'Solo se recibe material de ordenes Enviadas o Parcialmente recibidas.');
    const p = (await c.query('select cantidad, cantidad_recibida from partidas_orden where id=$1 and id_orden=$2 for update', [req.body.id_partida, req.params.id])).rows[0];
    if (!p) fail(404, 'Partida no encontrada');
    if (p.cantidad_recibida + cant > p.cantidad) fail(400, `Solo faltan ${p.cantidad - p.cantidad_recibida} por recibir en esa partida.`);
    await c.query('update partidas_orden set cantidad_recibida = cantidad_recibida + $1 where id=$2', [cant, req.body.id_partida]);
    const falta = (await c.query('select count(*)::int n from partidas_orden where id_orden=$1 and cantidad_recibida < cantidad', [req.params.id])).rows[0].n;
    const est = falta === 0 ? 'Recibida' : 'Parcialmente recibida';
    if (est !== o.estado) {
      await c.query('update ordenes_compra set estado=$1 where id=$2', [est, req.params.id]);
      await c.query('insert into historial_orden (id_orden, usuario, estado_anterior, estado_nuevo) values ($1,$2,$3,$4)', [req.params.id, req.user.usuario, o.estado, est]);
    }
    return est;
  });
  res.json({ estado: nuevoEstado });
}));

// ---- Dashboard y reportes (los mismos de Reportes.java / ProyectoeReportes.java, ahora en SQL)
app.get('/api/dashboard', wrap(async (req, res) => {
  const [est, venc, prov, cat, eq, tot, bajo] = await Promise.all([
    q('select estado, count(*)::int n, coalesce(sum(total),0)::float total from v_ordenes_totales group by estado'),
    q(baseOrd + " where v.estado in ('Borrador','Enviada','Parcialmente recibida') and v.fecha_entrega < current_date order by v.fecha_entrega"),
    q(`select p.nombre, count(*)::int ordenes, coalesce(sum(v.total),0)::float total from v_ordenes_totales v join proveedores p on p.id=v.id_proveedor where v.estado<>'Cancelada' group by p.nombre order by 3 desc limit 6`),
    q(`select m.categoria, coalesce(sum(pa.cantidad*pa.precio_unitario),0)::float importe from partidas_orden pa join materiales m on m.id=pa.id_material join ordenes_compra o on o.id=pa.id_orden where o.estado<>'Cancelada' group by m.categoria order by 2 desc`),
    q('select estado, count(*)::int n, coalesce(sum(costo),0)::float total from equipos group by estado'),
    q("select (select count(*)::int from proveedores where activo) proveedores, (select count(*)::int from materiales) materiales, (select count(*)::int from equipos) equipos"),
    q(`select m.clave, m.descripcion, sum(pa.cantidad - pa.cantidad_recibida)::int pendiente from partidas_orden pa join materiales m on m.id=pa.id_material join ordenes_compra o on o.id=pa.id_orden where o.estado in ('Enviada','Parcialmente recibida') group by m.clave, m.descripcion having sum(pa.cantidad - pa.cantidad_recibida) > 0 order by 3 desc limit 6`)
  ]);
  res.json({ estados: est.rows, vencidas: venc.rows, proveedores: prov.rows, categorias: cat.rows, equipos: eq.rows, totales: tot.rows[0], pendiente: bajo.rows });
}));
const tabla = async (sql, p) => { const r = await pool.query({ text: sql, values: p, rowMode: 'array' }); return { cols: r.fields.map(f => f.name), rows: r.rows }; };
const PEND = "('Borrador','Enviada','Parcialmente recibida')", JV = 'from v_ordenes_totales v join proveedores p on p.id=v.id_proveedor';
const PART = 'from partidas_orden pa join materiales m on m.id=pa.id_material join ordenes_compra o on o.id=pa.id_orden';
// Los 8 reportes de ReportesForm.java
app.get('/api/rep/:tipo', wrap(async (req, res) => {
  const { desde, hasta, material } = req.query, S = {
    pendientes: [`select v.folio "Folio", p.nombre "Proveedor", v.fecha_entrega::text "Entrega", v.estado "Estado", v.total::float "Total" ${JV} where v.estado in ${PEND} order by v.fecha_entrega`],
    proveedor: [`select p.nombre "Proveedor", count(*)::int "Ordenes", coalesce(sum(v.total),0)::float "Total comprado" ${JV} where v.estado<>'Cancelada' group by p.nombre order by 3 desc`],
    periodo: [`select v.folio "Folio", v.fecha_creacion::text "Fecha", p.nombre "Proveedor", v.estado "Estado", v.total::float "Total" ${JV} where v.fecha_creacion between $1 and $2 order by v.fecha_creacion, v.id`, [desde, hasta]],
    categoria: [`select m.categoria "Categoria", count(*)::int "Partidas", sum(pa.cantidad*pa.precio_unitario)::float "Importe sin IVA" ${PART} where o.estado<>'Cancelada' group by m.categoria order by 3 desc`],
    precios: [`select m.clave||' '||m.descripcion "Material", o.fecha_creacion::text "Fecha", 'OC-'||lpad(o.id::text,4,'0') "Folio", p.nombre "Proveedor", pa.cantidad "Cantidad", pa.precio_unitario::float "Precio unitario" ${PART} join proveedores p on p.id=o.id_proveedor where o.estado<>'Cancelada' and ($1::int is null or m.id=$1::int) order by m.clave, o.fecha_creacion`, [material || null]],
    estado: ['select estado "Estado", count(*)::int "Ordenes", coalesce(sum(total),0)::float "Total con IVA" from v_ordenes_totales group by estado order by 1'],
    vencidas: [`select v.folio "Folio", p.nombre "Proveedor", v.fecha_entrega::text "Entrega", (current_date-v.fecha_entrega)::int "Dias de retraso", v.estado "Estado", coalesce((select sum((pa.cantidad-pa.cantidad_recibida)*pa.precio_unitario) from partidas_orden pa where pa.id_orden=v.id),0)::float "Pendiente sin IVA" ${JV} where v.estado in ${PEND} and v.fecha_entrega<current_date order by v.fecha_entrega`],
    material: [`select m.clave "Clave", m.descripcion "Descripcion", m.unidad "Unidad", sum(pa.cantidad-pa.cantidad_recibida)::int "Pendiente", count(distinct o.id)::int "Ordenes" ${PART} where o.estado in ('Enviada','Parcialmente recibida') group by m.clave, m.descripcion, m.unidad having sum(pa.cantidad-pa.cantidad_recibida)>0 order by 4 desc`]
  }[req.params.tipo];
  if (!S) fail(404, 'Reporte no existe');
  if (req.params.tipo === 'periodo' && (!desde || !hasta)) fail(400, 'Indica las fechas desde y hasta (aaaa-mm-dd).');
  res.json(await tabla(S[0], S[1]));
}));
// Estadisticas del taller (ProyectoeReportes.java)
async function taller() {
  const [r, may, men, est, tip] = await Promise.all([
    q('select count(*)::int n, coalesce(sum(costo),0)::float suma, coalesce(avg(costo),0)::float prom from equipos'),
    q('select nombre, equipo, costo::float from equipos order by costo desc limit 1'), q('select nombre, equipo, costo::float from equipos order by costo asc limit 1'),
    q('select estado, count(*)::int n, coalesce(sum(costo),0)::float ingresos from equipos group by estado'), q('select equipo, count(*)::int n from equipos group by equipo order by 2 desc')]);
  return { ...r.rows[0], mayor: may.rows[0], menor: men.rows[0], estados: est.rows, tipos: tip.rows };
}
app.get('/api/taller', wrap(async (req, res) => res.json(await taller())));
app.get('/api/repeq/:tipo', wrap(async (req, res) => {
  const t = req.params.tipo, E = 'select id "ID", nombre "Cliente", equipo "Equipo", falla "Falla", costo::float "Costo", estado "Estado" from equipos';
  if (t === 'todos') return res.json(await tabla(E + ' order by id'));
  if (t === 'entregados') return res.json(await tabla(E + " where estado='Entregado' order by id"));
  if (t === 'estado') return res.json(await tabla(E + ' where estado=$1 order by id', [req.query.estado]));
  if (t === 'tipo') return res.json(await tabla('select equipo "Tipo de equipo", count(*)::int "Cantidad" from equipos group by equipo order by 2 desc'));
  if (t === 'ingresos') return res.json(await tabla('select estado "Estado", count(*)::int "Equipos", coalesce(sum(costo),0)::float "Ingresos" from equipos group by estado order by 1'));
  if (t === 'estadisticas') {
    const d = await taller(), c = e => (d.estados.find(x => x.estado === e) || { n: 0 }).n, m = x => x ? `${x.nombre} - ${x.equipo}` : '';
    return res.json({ cols: ['Concepto', 'Valor', 'Detalle'], rows: [['Total de equipos', d.n, ''], ['Dinero acumulado', d.suma, ''], ['Costo promedio', d.prom, ''],
      ['Equipo más caro', d.mayor ? d.mayor.costo : 0, m(d.mayor)], ['Equipo más barato', d.menor ? d.menor.costo : 0, m(d.menor)],
      ...['En revision', 'En proceso', 'Finalizado', 'Entregado'].map(e => ['Equipos ' + e, c(e), ''])] });
  }
  fail(404, 'Reporte no existe');
}));

app.use((req, res) => res.status(404).json({ error: 'No encontrado' }));
const PORT = process.env.PORT || 3000;
q('select 1').then(() => console.log('Conectado a la base de datos.')).catch(e => console.error('SIN CONEXION A LA BD:', e.message));
app.listen(PORT, () => console.log(`Sistema web en http://localhost:${PORT}`));
