-- =====================================================================
--  DATOS DE EJEMPLO (los mismos que trae el programa la primera vez).
--  Ejecutar DESPUES de esquema.sql, una sola vez.
--  Las contrasenas se guardan como hash SHA-256 (hexadecimal), por eso se usa la extension pgcrypto:
--     admin / admin123      usuario / usuario123
--  El programa Java tiene que comparar contra el hash (ver GUIA_BASE_DE_DATOS.txt, paso 6).
-- =====================================================================
create extension if not exists pgcrypto;

insert into usuarios (usuario, nombre, contrasena, rol, activo) values
  ('admin',   'Administrador',     encode(digest('admin123',   'sha256'), 'hex'), 'Admin',   true),
  ('usuario', 'Usuario de prueba', encode(digest('usuario123', 'sha256'), 'hex'), 'Usuario', true);

insert into proveedores (rfc, nombre, contacto, telefono, correo, condiciones_pago, activo) values
  ('PGO010101AB1', 'Papelera del Golfo',     'Laura Ramos', '9381112233', 'ventas@papeleragolfo.com',      '30 dias', true),
  ('EDC020202CD2', 'Electronica del Carmen', 'Jorge Salas', '9382223344', 'contacto@electrocarmen.com',    '15 dias', true),
  ('FPE030303EF3', 'Ferreteria Peninsular',  'Marta Diaz',  '9383334455', 'pedidos@ferrepeninsular.com',   'Contado', true),
  ('LTO040404GH4', 'Limpieza Total',         'Raul Pech',   '9384445566', 'info@limpiezatotal.com',        '60 dias', false);

insert into materiales (clave, descripcion, unidad, categoria, stock_minimo, precio_referencia) values
  ('MAT-001', 'Hojas blancas carta', 'Paquete', 'Papeleria',   10,  95.00),
  ('MAT-002', 'Plumas negras',       'Caja',    'Papeleria',    8,  60.00),
  ('MAT-003', 'Cable UTP cat6',      'Metro',   'Electronica', 50,  12.50),
  ('MAT-004', 'Memoria USB 32GB',    'Pieza',   'Electronica',  5, 130.00),
  ('MAT-005', 'Martillo',            'Pieza',   'Herramienta',  2, 150.00),
  ('MAT-006', 'Cloro 1L',            'Litro',   'Limpieza',     6,  28.00);

-- Equipos que ya estaban en equipos.txt (se omite el id para que la base los numere sola)
insert into equipos (nombre, equipo, falla, costo, estado) values
  ('Manuel',   'Laptop',          'Limpieza general',                      250.00, 'En revision'),
  ('Kevin',    'Impresora',       'Se atoran los papeles',                 750.00, 'Entregado'),
  ('Roger',    'All In One',      'No funcionan las entradas de usb',     1800.00, 'En revision'),
  ('Marco',    'Servidor',        'Falla de la psu',                      1600.00, 'Entregado'),
  ('Braulio',  'Tableta grafica', 'Falla de video',                        750.00, 'Entregado'),
  ('Iker',     'PC Escritorio',   'No prende',                             750.00, 'Entregado'),
  ('Maria',    'Laptop',          'No prende la camara',                   850.00, 'Finalizado'),
  ('Gerardo',  'PC Escritorio',   'Ventiladores no giran/ gpu rota',      2350.00, 'Finalizado'),
  ('Matias',   'Laptop',          'Teclado sin funcionar y entradas rota', 750.00, 'En proceso'),
  ('Montse',   'Celular',         'no detecta touch de la pantalla',       750.00, 'Finalizado');
