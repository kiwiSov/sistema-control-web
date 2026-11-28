# Sistema de control: órdenes de compra y taller de computadoras

Versión web del proyecto integrado desarrollado en Java (NetBeans). Mantiene las mismas funciones, las mismas reglas de negocio y **la misma base de datos** (PostgreSQL en Supabase), pero ahora se usa desde el navegador.

**Página en línea:** https://TU-NOMBRE.onrender.com
**Repositorio:** https://github.com/kiwiSov/sistema-control-web

> El plan gratuito del hosting se "duerme" tras unos 15 minutos sin visitas. La primera carga puede tardar cerca de un minuto; después responde normal.

## Usuarios de prueba

| Tipo | Usuario | Contraseña |
|---|---|---|
| Administrador | `admin` | `admin123` |
| Usuario normal | `usuario` | `usuario123` |

El administrador puede gestionar proveedores, materiales y usuarios. El usuario normal solo opera órdenes y equipos.

## Qué incluye

**Inicio de sesión:** selector Administrador / Usuario, combo con las cuentas activas y contraseña.

**Menú principal:** acceso a las dos áreas del sistema.

**Administración de órdenes de compra**
- **Panel:** indicadores, entregas vencidas y gráficas (estado, proveedor, categoría, material pendiente).
- **Nueva orden:** folio automático, partidas, subtotal, IVA (16%) y total. Permite exportar un CSV preliminar.
- **Seguimiento:** enviar, cerrar y cancelar órdenes; registrar recepciones por partida (parciales o totales); historial de cambios; impresión de la orden con el formato de la plantilla `OrdenCompra.html`.
- **Reportes:** 8 reportes (pendientes, por proveedor, por periodo, gasto por categoría, historial de precios, por estado, entregas vencidas y material pendiente de recibir), con CSV e impresión.
- **Proveedores, Materiales y Usuarios** (solo administrador): alta, edición y baja, con exportación a CSV e impresión con formato.

**Control de computadoras (taller)**
- Estadísticas, stock por tipo, agregar equipo, ver / actualizar / eliminar, equipos entregados y 6 reportes.
- Las validaciones son las mismas del programa Java (nombre solo con letras, falla sin comas, costo hasta $100,000).

**Exportar e imprimir:** todas las listas se pueden exportar a CSV o imprimir con el formato de `Reporte.html`, completas o filtradas (por proveedor, estado, categoría, rol, tipo de equipo, etc.). Las tablas también se pueden buscar y ordenar. Incluye modo claro y oscuro.

## Cómo funciona

```
Navegador  ->  Servidor Node.js (Express)  ->  Base de datos PostgreSQL (Supabase)
 (public/)         (server.js, /api)
```

Un navegador no puede conectarse directo a PostgreSQL sin exponer las credenciales, por eso existe el servidor: guarda la conexión a la base y expone una API que la página consume. Las contraseñas de usuario se almacenan y comparan con SHA-256, igual que en la versión Java. La sesión se maneja con un token (JWT) que dura 8 horas.

Las reglas de la base (llaves únicas, llaves foráneas, restricciones CHECK) siguen protegiendo los datos; el servidor traduce sus errores a mensajes claros.

## Ejecutarlo en local (localhost)

### Requisitos
- [Node.js](https://nodejs.org) 18 o superior (versión LTS).
- Conexión a internet (la base de datos está en Supabase).
- El archivo `conexion.properties` con los datos de la base. **No viene en el repositorio por seguridad**; se entrega por separado.

### Pasos
1. Descargar el repositorio (botón **Code > Download ZIP**) y descomprimirlo, o clonarlo:
   ```
   git clone https://github.com/kiwiSov/sistema-control-web.git
   ```
2. Abrir una terminal dentro de la carpeta del proyecto (donde está `server.js`).
3. Copiar `conexion.properties` en esa misma carpeta, junto a `server.js`. Formato:
   ```
   host=HOST_DE_SUPABASE
   puerto=5432
   base=postgres
   usuario=USUARIO
   contrasena=CONTRASENA
   ssl=require
   ```
   Alternativa: copiar `.env.example` como `.env` y llenar las variables.
4. Instalar dependencias:
   ```
   npm install
   ```
5. Iniciar el servidor:
   ```
   npm start
   ```
   En la terminal debe aparecer `Conectado a la base de datos.`
6. Abrir **http://localhost:3000** en el navegador e iniciar sesión con un usuario de prueba.

Para detenerlo: `Ctrl + C` en la terminal.

## Publicarlo como página web (Render)

1. Subir el proyecto a un repositorio de GitHub (sin `conexion.properties` ni `.env`; el `.gitignore` ya los excluye).
2. En [render.com](https://render.com) crear un **Web Service** conectado al repositorio.
3. Configuración: Runtime `Node`, Build Command `npm install`, Start Command `npm start`, plan Free.
4. En **Environment Variables** agregar:

   | Variable | Valor |
   |---|---|
   | `PGHOST` | host de la base |
   | `PGPORT` | puerto (5432) |
   | `PGDATABASE` | nombre de la base |
   | `PGUSER` | usuario de la base |
   | `PGPASSWORD` | contraseña de la base |
   | `PGSSL` | `require` |
   | `JWT_SECRET` | una frase larga y secreta |

5. En *Advanced*, Health Check Path: `/healthz`.
6. Al terminar el despliegue, Render entrega un enlace `https://nombre.onrender.com`.

Cada `git push` al repositorio redespliega la página automáticamente.

## Base de datos

Los scripts para crearla desde cero están en `BaseDeDatos/`:

- `esquema.sql`: tablas, restricciones y vistas.
- `datos_ejemplo.sql` y `ordenes_ejemplo.sql`: datos de prueba.
- `consultas_reportes.sql`: consultas de los reportes.

Se ejecutan en Supabase desde **SQL Editor > New query**, en ese orden.

## Estructura del proyecto

```
server.js              Servidor Express y API (conexión a la base, reglas de negocio)
package.json           Dependencias (express, pg, jsonwebtoken)
public/
  index.html           Interfaz completa (login, menús, módulos)
  plantillas/
    OrdenCompra.html   Formato de impresión de la orden (el mismo de NetBeans)
    Reporte.html       Formato de impresión de listas y reportes
BaseDeDatos/           Scripts SQL
.env.example           Ejemplo de variables de entorno
```

Para cambiar el aspecto de los documentos impresos basta editar los HTML de `public/plantillas/`, igual que en la versión Java.

## Solución de problemas

| Problema | Causa probable | Solución |
|---|---|---|
| `npm` no se reconoce | Node.js no instalado o terminal abierta antes de instalarlo | Instalar Node.js LTS y reiniciar la terminal |
| `ENOENT package.json` | Terminal en otra carpeta | Entrar a la carpeta donde está `server.js` |
| "No hay conexión con la base de datos" en el login | Falta `conexion.properties` o sus datos son incorrectos | Revisar el archivo y los mensajes de la terminal |
| La página en línea tarda en abrir | Plan gratuito en reposo | Esperar cerca de un minuto |
| El login falla de pronto en la versión en línea | Proyecto de Supabase pausado por inactividad | Restaurarlo desde el panel de Supabase |
| No se abre el documento al imprimir | El navegador bloqueó la ventana emergente | Permitir ventanas emergentes para el sitio |

## Tecnologías

Node.js · Express · PostgreSQL (Supabase) · JavaScript, HTML y CSS (sin frameworks en el cliente).
