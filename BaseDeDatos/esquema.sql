-- =====================================================================
--  ESQUEMA DE BASE DE DATOS - Sistema de control
--  Motor: PostgreSQL (es el que usa Supabase). Sirve para los dos modulos:
--    * Administracion de ordenes de compra: usuarios, proveedores, materiales,
--      ordenes_compra, partidas_orden, historial_orden
--    * Control de computadoras: equipos (reemplaza al archivo equipos.txt)
--
--  Como usarlo en Supabase: Dashboard > SQL Editor > New query > pegar todo > Run.
--  Se puede ejecutar varias veces sin problema (usa IF NOT EXISTS).
-- =====================================================================

-- ---------------------------------------------------------------------
--  USUARIOS  (antes: DatosOrdenesCompra/Usuarios.txt)
--  La contrasena se guarda como HASH, nunca en texto normal (ver GUIA_BASE_DE_DATOS.txt).
-- ---------------------------------------------------------------------
create table if not exists usuarios (
    id          integer generated always as identity primary key,
    usuario     varchar(15)  not null check (usuario ~ '^[A-Za-z0-9_]{4,15}$'),
    nombre      varchar(80)  not null,
    contrasena  varchar(100) not null,
    rol         varchar(10)  not null check (rol in ('Admin', 'Usuario')),
    activo      boolean      not null default true
);
-- el usuario no se puede repetir (sin importar mayusculas, igual que buscarUsuario en Datos)
create unique index if not exists ux_usuarios_usuario on usuarios (lower(usuario));

-- ---------------------------------------------------------------------
--  PROVEEDORES  (antes: Proveedores.txt)
-- ---------------------------------------------------------------------
create table if not exists proveedores (
    id               integer generated always as identity primary key,
    rfc              varchar(13)  not null check (length(rfc) between 12 and 13),
    nombre           varchar(80)  not null,
    contacto         varchar(60)  not null,
    telefono         varchar(10)  not null check (telefono ~ '^[0-9]{10}$'),
    correo           varchar(80)  not null,
    condiciones_pago varchar(20)  not null,
    activo           boolean      not null default true
);
create unique index if not exists ux_proveedores_rfc on proveedores (upper(rfc));

-- ---------------------------------------------------------------------
--  MATERIALES  (antes: Materiales.txt)
-- ---------------------------------------------------------------------
create table if not exists materiales (
    id                integer generated always as identity primary key,
    clave             varchar(20)   not null check (position(' ' in clave) = 0),
    descripcion       varchar(100)  not null,
    unidad            varchar(20)   not null,
    categoria         varchar(30)   not null,
    stock_minimo      integer       not null default 0 check (stock_minimo >= 0),
    precio_referencia numeric(12,2) not null check (precio_referencia > 0)
);
create unique index if not exists ux_materiales_clave on materiales (upper(clave));

-- ---------------------------------------------------------------------
--  ORDENES DE COMPRA  (antes: OrdenesCompra.txt)
--  El folio OC-0001 no se guarda: se arma con el id (OC- + id con 4 digitos).
--  El subtotal, el IVA y el total tampoco se guardan, se calculan con las partidas (ver la vista de abajo).
--  Si se borra un proveedor que tiene ordenes, la base lo impide (on delete restrict).
-- ---------------------------------------------------------------------
create table if not exists ordenes_compra (
    id             integer generated always as identity primary key,
    id_proveedor   integer      not null references proveedores(id) on delete restrict,
    fecha_creacion date         not null default current_date,
    fecha_entrega  date         not null,
    observaciones  varchar(200) not null default '',
    estado         varchar(25)  not null default 'Borrador'
                   check (estado in ('Borrador', 'Enviada', 'Parcialmente recibida', 'Recibida', 'Cerrada', 'Cancelada')),
    creada_por     varchar(15)  not null,
    check (fecha_entrega >= fecha_creacion)
);
create index if not exists ix_ordenes_estado    on ordenes_compra (estado);
create index if not exists ix_ordenes_proveedor on ordenes_compra (id_proveedor);

-- ---------------------------------------------------------------------
--  PARTIDAS DE LA ORDEN  (antes: PartidasOrdenesCompra.txt)
--  Si se borra la orden se borran sus partidas (on delete cascade).
--  Un material no puede estar dos veces en la misma orden (unique).
--  En el programa la partida se identifica por su posicion dentro de la orden: se leen con ORDER BY id.
-- ---------------------------------------------------------------------
create table if not exists partidas_orden (
    id                integer generated always as identity primary key,
    id_orden          integer       not null references ordenes_compra(id) on delete cascade,
    id_material       integer       not null references materiales(id) on delete restrict,
    cantidad          integer       not null check (cantidad > 0),
    precio_unitario   numeric(12,2) not null check (precio_unitario > 0),
    cantidad_recibida integer       not null default 0,
    unique (id_orden, id_material),
    check (cantidad_recibida >= 0 and cantidad_recibida <= cantidad)
);
create index if not exists ix_partidas_orden on partidas_orden (id_orden);
create index if not exists ix_partidas_material on partidas_orden (id_material);

-- ---------------------------------------------------------------------
--  HISTORIAL DE ESTADOS  (antes: Historial.txt)
-- ---------------------------------------------------------------------
create table if not exists historial_orden (
    id              integer generated always as identity primary key,
    id_orden        integer      not null references ordenes_compra(id) on delete cascade,
    fecha           timestamp    not null default now(),
    usuario         varchar(15)  not null,
    estado_anterior varchar(25)  not null,
    estado_nuevo    varchar(25)  not null
);
create index if not exists ix_historial_orden on historial_orden (id_orden);

-- ---------------------------------------------------------------------
--  EQUIPOS  (antes: equipos.txt del control de computadoras)
--  En el archivo la columna "Nombre" es el nombre del cliente y "Descripcion de ingreso" es la falla.
-- ---------------------------------------------------------------------
create table if not exists equipos (
    id      integer generated always as identity primary key,
    nombre  varchar(60)   not null,
    equipo  varchar(40)   not null,
    falla   varchar(200)  not null,
    costo   numeric(10,2) not null check (costo > 0 and costo <= 100000),
    estado  varchar(15)   not null default 'En revision'
            check (estado in ('En revision', 'En proceso', 'Finalizado', 'Entregado'))
);
create index if not exists ix_equipos_estado on equipos (estado);

-- ---------------------------------------------------------------------
--  VISTA: totales de cada orden (subtotal, IVA 16% y total), igual que OrdenCompra.getTotal() en Java
-- ---------------------------------------------------------------------
create or replace view v_ordenes_totales with (security_invoker = true) as
select o.id,
       'OC-' || lpad(o.id::text, 4, '0')                                         as folio,
       o.id_proveedor, o.fecha_creacion, o.fecha_entrega, o.estado, o.creada_por,
       coalesce(sum(p.cantidad * p.precio_unitario), 0)::numeric(14,2)             as subtotal,
       round(coalesce(sum(p.cantidad * p.precio_unitario), 0) * 0.16, 2)           as iva,
       round(coalesce(sum(p.cantidad * p.precio_unitario), 0) * 1.16, 2)           as total
from ordenes_compra o
left join partidas_orden p on p.id_orden = o.id
group by o.id;

-- ---------------------------------------------------------------------
--  SEGURIDAD EN SUPABASE (importante)
--  Las tablas del esquema "public" quedan expuestas por la API publica de Supabase. Con RLS activado y sin
--  politicas, esa API no deja leer ni escribir nada. El programa Java entra con el usuario "postgres" del
--  pooler, que se salta RLS, asi que sigue funcionando normal.
--  (Si usas PostgreSQL en tu computadora, esto no estorba.)
-- ---------------------------------------------------------------------
alter table usuarios        enable row level security;
alter table proveedores     enable row level security;
alter table materiales      enable row level security;
alter table ordenes_compra  enable row level security;
alter table partidas_orden  enable row level security;
alter table historial_orden enable row level security;
alter table equipos         enable row level security;
