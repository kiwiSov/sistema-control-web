-- =====================================================================
--  CONSULTAS: lo que hoy hacen los ciclos for de la clase Reportes, pero hechas por la base de datos.
--  Cada reporte del formulario de Reportes se convierte en UN SELECT.
--  Los signos ? son los datos que el programa manda con PreparedStatement (nunca se pegan al texto del SQL).
--  Reglas de siempre: en los reportes de dinero solo cuentan las ordenes que NO son Borrador ni Cancelada.
-- =====================================================================

-- 0. Ordenes de compra pendientes (Borrador, Enviada, Parcialmente recibida), las que se entregan primero arriba
select t.folio, p.nombre as proveedor, t.fecha_entrega, t.estado, t.total
from v_ordenes_totales t join proveedores p on p.id = t.id_proveedor
where t.estado in ('Borrador', 'Enviada', 'Parcialmente recibida')
order by t.fecha_entrega;

-- 1. Compras por proveedor (el que mas se compro primero)
select p.nombre as proveedor, count(*) as ordenes, sum(t.total) as total_comprado
from v_ordenes_totales t join proveedores p on p.id = t.id_proveedor
where t.estado not in ('Borrador', 'Cancelada')
group by p.id, p.nombre
order by total_comprado desc;

-- 2. Compras por periodo (? = fecha desde, ? = fecha hasta)
select t.folio, t.fecha_creacion, p.nombre as proveedor, t.estado, t.total
from v_ordenes_totales t join proveedores p on p.id = t.id_proveedor
where t.estado not in ('Borrador', 'Cancelada')
  and t.fecha_creacion between ? and ?
order by t.fecha_creacion;

-- 3. Gasto por categoria (sin IVA)
select m.categoria, count(*) as partidas, sum(pa.cantidad * pa.precio_unitario) as importe_sin_iva
from partidas_orden pa
join ordenes_compra o on o.id = pa.id_orden
join materiales m     on m.id = pa.id_material
where o.estado not in ('Borrador', 'Cancelada')
group by m.categoria
order by m.categoria;

-- 4. Historial de precios (? = id del material; para todos quitar la condicion)
select m.clave || ' ' || m.descripcion as material, o.fecha_creacion, 'OC-' || lpad(o.id::text, 4, '0') as folio,
       pr.nombre as proveedor, pa.cantidad, pa.precio_unitario
from partidas_orden pa
join ordenes_compra o on o.id = pa.id_orden
join materiales m     on m.id = pa.id_material
join proveedores pr   on pr.id = o.id_proveedor
where o.estado not in ('Borrador', 'Cancelada')
  and pa.id_material = ?
order by material, o.fecha_creacion;

-- 5. Ordenes por estado (los estados sin ordenes salen en 0)
select e.estado, count(t.id) as ordenes, coalesce(sum(t.total), 0) as total_con_iva
from (values ('Borrador'), ('Enviada'), ('Parcialmente recibida'), ('Recibida'), ('Cerrada'), ('Cancelada')) as e(estado)
left join v_ordenes_totales t on t.estado = e.estado
group by e.estado;

-- 6. Entregas vencidas (enviadas o recibidas a medias cuya fecha de entrega ya paso)
select t.folio, p.nombre as proveedor, t.fecha_entrega,
       current_date - t.fecha_entrega as dias_de_retraso, t.estado,
       (select sum((pa.cantidad - pa.cantidad_recibida) * pa.precio_unitario) from partidas_orden pa where pa.id_orden = t.id) as pendiente_sin_iva
from v_ordenes_totales t join proveedores p on p.id = t.id_proveedor
where t.estado in ('Enviada', 'Parcialmente recibida') and t.fecha_entrega < current_date
order by dias_de_retraso desc;

-- 7. Material pendiente de recibir (ordenes abiertas)
select m.clave, m.descripcion, m.unidad, sum(pa.cantidad - pa.cantidad_recibida) as pendiente, count(*) as ordenes
from partidas_orden pa
join ordenes_compra o on o.id = pa.id_orden
join materiales m     on m.id = pa.id_material
where o.estado in ('Enviada', 'Parcialmente recibida') and pa.cantidad > pa.cantidad_recibida
group by m.id, m.clave, m.descripcion, m.unidad
order by m.clave;

-- =====================================================================
--  OPERACIONES QUE DEBEN IR JUNTAS (TRANSACCION: o se hace todo o no se hace nada)
--  Se ejecutan con la misma conexion usando con.setAutoCommit(false) ... con.commit() / con.rollback()
-- =====================================================================

-- Crear una orden de compra (Datos.crearOrdenCompra):
--   1) insert into ordenes_compra (id_proveedor, fecha_entrega, observaciones, creada_por) values (?, ?, ?, ?) returning id;
--   2) por cada partida:  insert into partidas_orden (id_orden, id_material, cantidad, precio_unitario) values (?, ?, ?, ?);
--   3) insert into historial_orden (id_orden, usuario, estado_anterior, estado_nuevo) values (?, ?, '-', 'Borrador');

-- Cambiar el estado (Datos.cambiarEstado):
--   1) update ordenes_compra set estado = ? where id = ?;
--   2) insert into historial_orden (id_orden, usuario, estado_anterior, estado_nuevo) values (?, ?, ?, ?);

-- Registrar una recepcion (Datos.registrarRecepcion):
--   1) update partidas_orden set cantidad_recibida = cantidad_recibida + ? where id = ?;   (la base rechaza si se pasa de lo pedido)
--   2) si ya no queda nada pendiente: update ordenes_compra set estado = 'Recibida' ...  si no, 'Parcialmente recibida'
--   3) insert into historial_orden ... (solo si cambio el estado)
