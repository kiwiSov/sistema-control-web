# Sistema de control — versión web

Misma base de datos (Supabase/PostgreSQL) y mismas reglas que el programa de NetBeans, ahora en el navegador.

**Inicio de sesión:** selector Administrador/Usuario, combo de cuentas y mensaje con las cuentas de prueba.
**Menú principal:** Administración de órdenes de compra o Control de computadoras.
**Órdenes de compra:** Panel con gráficas, Nueva orden (folio, partidas, IVA), Seguimiento (enviar, cancelar, cerrar,
recepciones por partida, historial, imprimir), Reportes (los 8 del programa, con gráficas, CSV y documento imprimible),
Proveedores, Materiales y Usuarios (solo Admin).
**Taller:** Estadísticas, Stock por tipo, Agregar equipo, Ver/actualizar/eliminar (filtro por estado y búsqueda por ID),
Entregados y los 6 reportes de computadoras.
**Impresión:** las órdenes y los listados se imprimen con las mismas plantillas de NetBeans (`public/plantillas/OrdenCompra.html` y `Reporte.html`); para cambiar el formato basta editarlas. Cada lista permite exportar CSV o imprimir todo o filtrado (por proveedor, estado, categoría, rol, tipo de equipo...).
Todas las tablas se pueden ordenar, buscar y exportar a CSV. Modo claro/oscuro.

## Cómo correrlo
1. Instala Node.js 18 o más nuevo.
2. Copia tu `conexion.properties` (el mismo del proyecto Java) junto a `server.js`
   (o copia `.env.example` a `.env` y llena los datos).
3. En esta carpeta: `npm install` y luego `npm start`
4. Abre http://localhost:3000 — entra con `admin / admin123` o `usuario / usuario123`.

## Cómo funciona
Navegador -> /api (server.js, Express) -> Supabase. La página nunca ve la contraseña de la base:
por eso hace falta el servidor (un navegador no puede conectarse directo a PostgreSQL).
Las contraseñas se comparan con SHA-256 igual que Seguridad.java, así que tus usuarios actuales funcionan tal cual.
Las reglas del esquema (UNIQUE, CHECK, llaves foráneas) siguen protegiendo los datos y el servidor las traduce a mensajes claros.

## Para publicarlo en internet
Súbelo a Render, Railway o Fly.io. Define las variables de .env.example (con un JWT_SECRET largo) y usa HTTPS.
No subas conexion.properties ni .env a GitHub (ya van en .gitignore).

## Base de datos
Los scripts para crearla desde cero están en `BaseDeDatos/` (esquema.sql, datos_ejemplo.sql, ordenes_ejemplo.sql).
Se ejecutan en Supabase: SQL Editor > New query > pegar > Run.

## Variables de entorno (Render / Railway / Fly.io)
PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD, PGSSL=require, JWT_SECRET  (valores en .env.example)
