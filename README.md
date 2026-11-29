# Sistema de control: órdenes de compra y taller de computadoras

Versión web del proyecto integrado hecho en Java (NetBeans). Tiene las mismas funciones y reglas, y usa **la misma base de datos** (PostgreSQL en Supabase), pero ahora se usa desde el navegador.

- **Página en línea:** https://sistema-control-web-qpuy.onrender.com
- **Código fuente:** https://github.com/kiwiSov/sistema-control-web

---

## Cómo ver el proyecto (para el profesor)

### Opción 1: entrar a la página (recomendada, no se instala nada)

1. Abrir el enlace: https://sistema-control-web-qpuy.onrender.com
2. **Esperar** si tarda en cargar. La página está en un hosting gratuito que se "duerme" cuando nadie la visita; la primera carga puede tardar cerca de **1 minuto**. Después responde normal. No hay que activar nada.
3. Iniciar sesión con una de estas cuentas:

   | Tipo | Usuario | Contraseña |
   |---|---|---|
   | Administrador | `admin` | `admin123` |
   | Usuario normal | `usuario` | `usuario123` |

   El administrador además gestiona proveedores, materiales y usuarios.

Si después de 2 minutos no abre, recargar la página una vez más.

### Opción 2: ejecutarlo en la computadora (localhost)

**Se necesita:**
- [Node.js](https://nodejs.org) versión 18 o superior (la LTS).
- Internet (la base de datos está en la nube).
- El archivo **`conexion.properties`** con los datos de la base. No está en GitHub por seguridad; viene **aparte, junto con la entrega**.

**Pasos:**
1. Descargar el código: en GitHub, botón **Code > Download ZIP**, y descomprimirlo (o `git clone https://github.com/kiwiSov/sistema-control-web.git`).
2. Abrir una terminal en la carpeta donde está `server.js`.
3. Copiar el archivo `conexion.properties` en esa misma carpeta, junto a `server.js`.
4. Instalar dependencias:
   ```
   npm install
   ```
5. Iniciar:
   ```
   npm start
   ```
   Debe aparecer: `Conectado a la base de datos.`
6. Abrir **http://localhost:3000** en el navegador e iniciar sesión con las cuentas de arriba.

Para detenerlo: `Ctrl + C` en la terminal.

> No se necesita instalar ninguna base de datos: el sistema se conecta a la que ya está en Supabase.

---

## Qué incluye

**Inicio de sesión:** selector Administrador / Usuario, combo de cuentas activas y contraseña.

**Administración de órdenes de compra**
- **Panel:** indicadores, entregas vencidas y gráficas.
- **Nueva orden:** folio automático, partidas, subtotal, IVA (16%) y total; CSV preliminar.
- **Seguimiento:** enviar, cerrar y cancelar; recepciones por partida; historial; impresión con el formato de NetBeans.
- **Reportes:** 8 reportes con gráficas, CSV e impresión.
- **Proveedores, Materiales y Usuarios** (solo administrador): alta, edición y baja.

**Control de computadoras (taller):** estadísticas, stock por tipo, agregar / ver / actualizar / eliminar equipos, equipos entregados y 6 reportes. Validaciones iguales a las del programa Java.

**Exportar e imprimir:** todas las listas se exportan a CSV o se imprimen con formato (`OrdenCompra.html` y `Reporte.html`), completas o filtradas por proveedor, estado, categoría, rol o tipo de equipo.

## Cómo funciona

```
Navegador  ->  Servidor Node.js (Express)  ->  PostgreSQL (Supabase)
 (public/)         (server.js, /api)
```

Un navegador no puede conectarse directo a PostgreSQL sin exponer las credenciales; por eso el servidor guarda la conexión y la página le pide los datos por una API. Las contraseñas se comparan con SHA-256, igual que en la versión Java. Las reglas de la base (llaves únicas, foráneas y CHECK) siguen protegiendo los datos.

## Estructura

```
server.js              Servidor y API (reglas de negocio, conexión a la base)
package.json           Dependencias (express, pg, jsonwebtoken)
public/index.html      Interfaz completa
public/plantillas/     Formatos de impresión (los mismos de NetBeans)
BaseDeDatos/           Scripts SQL (esquema, datos de ejemplo, consultas)
.env.example           Ejemplo de variables de entorno
```

## Base de datos

Los scripts para crearla desde cero están en `BaseDeDatos/` (`esquema.sql`, `datos_ejemplo.sql`, `ordenes_ejemplo.sql`). Se ejecutan en Supabase en **SQL Editor > New query**.

## Publicación (Render)

Web Service conectado a este repositorio: Build `npm install`, Start `npm start`, y variables de entorno `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`, `PGSSL=require` y `JWT_SECRET`. Cada `git push` redespliega la página.

## Problemas comunes

| Problema | Solución |
|---|---|
| La página en línea tarda en abrir | Esperar cerca de 1 minuto (hosting gratuito en reposo) y recargar |
| El login dice que no hay conexión con la base | Esperar y recargar; en local, revisar `conexion.properties` |
| `npm` no se reconoce | Instalar Node.js LTS y reiniciar la terminal |
| `ENOENT package.json` | La terminal está en otra carpeta; entrar a donde está `server.js` |
| No se abre el documento al imprimir | Permitir ventanas emergentes para el sitio |

## Tecnologías

Node.js · Express · PostgreSQL (Supabase) · JavaScript, HTML y CSS.
