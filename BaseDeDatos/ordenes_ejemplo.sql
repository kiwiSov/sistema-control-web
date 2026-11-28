-- =====================================================================
--  ORDENES DE COMPRA DE EJEMPLO (las mismas que traia el programa con archivos de texto).
--  Ejecutar DESPUES de esquema.sql y datos_ejemplo.sql, una sola vez.
--  Las fechas se calculan a partir de HOY, asi siempre hay ordenes recientes y una con la entrega vencida (OC-0008).
--  Usa proveedores 1..3 y materiales 1..6 de datos_ejemplo.sql.
-- =====================================================================
do $$
declare
   v_id integer;
begin
   -- OC-0001: enviada, entrega en 3 dias
   insert into ordenes_compra (id_proveedor, fecha_creacion, fecha_entrega, observaciones, estado, creada_por)
      values (1, current_date - 10, current_date + 3, 'Entrega en almacen general', 'Enviada', 'admin') returning id into v_id;
   insert into partidas_orden (id_orden, id_material, cantidad, precio_unitario, cantidad_recibida) values (v_id, 1, 20, 95.00, 0), (v_id, 2, 10, 60.00, 0);
   insert into historial_orden (id_orden, fecha, usuario, estado_anterior, estado_nuevo) values
      (v_id, now() - interval '10 days', 'admin', '-', 'Borrador'), (v_id, now() - interval '9 days', 'admin', 'Borrador', 'Enviada');

   -- OC-0002: recibida a medias
   insert into ordenes_compra (id_proveedor, fecha_creacion, fecha_entrega, observaciones, estado, creada_por)
      values (2, current_date - 8, current_date + 2, '', 'Parcialmente recibida', 'admin') returning id into v_id;
   insert into partidas_orden (id_orden, id_material, cantidad, precio_unitario, cantidad_recibida) values (v_id, 3, 200, 12.50, 120), (v_id, 4, 10, 130.00, 0);
   insert into historial_orden (id_orden, fecha, usuario, estado_anterior, estado_nuevo) values
      (v_id, now() - interval '8 days', 'admin', '-', 'Borrador'), (v_id, now() - interval '7 days', 'admin', 'Borrador', 'Enviada'),
      (v_id, now() - interval '3 days', 'admin', 'Enviada', 'Parcialmente recibida');

   -- OC-0003: cerrada
   insert into ordenes_compra (id_proveedor, fecha_creacion, fecha_entrega, observaciones, estado, creada_por)
      values (3, current_date - 30, current_date - 25, '', 'Cerrada', 'admin') returning id into v_id;
   insert into partidas_orden (id_orden, id_material, cantidad, precio_unitario, cantidad_recibida) values (v_id, 5, 5, 145.00, 5);
   insert into historial_orden (id_orden, fecha, usuario, estado_anterior, estado_nuevo) values
      (v_id, now() - interval '30 days', 'admin', '-', 'Borrador'), (v_id, now() - interval '29 days', 'admin', 'Borrador', 'Enviada'),
      (v_id, now() - interval '24 days', 'admin', 'Enviada', 'Recibida'), (v_id, now() - interval '23 days', 'admin', 'Recibida', 'Cerrada');

   -- OC-0004: borrador
   insert into ordenes_compra (id_proveedor, fecha_creacion, fecha_entrega, observaciones, estado, creada_por)
      values (1, current_date - 1, current_date + 10, 'Pedido de limpieza', 'Borrador', 'admin') returning id into v_id;
   insert into partidas_orden (id_orden, id_material, cantidad, precio_unitario, cantidad_recibida) values (v_id, 6, 24, 28.00, 0);
   insert into historial_orden (id_orden, fecha, usuario, estado_anterior, estado_nuevo) values (v_id, now() - interval '1 day', 'admin', '-', 'Borrador');

   -- OC-0005: cerrada
   insert into ordenes_compra (id_proveedor, fecha_creacion, fecha_entrega, observaciones, estado, creada_por)
      values (1, current_date - 25, current_date - 20, '', 'Cerrada', 'admin') returning id into v_id;
   insert into partidas_orden (id_orden, id_material, cantidad, precio_unitario, cantidad_recibida) values (v_id, 1, 15, 90.00, 15);
   insert into historial_orden (id_orden, fecha, usuario, estado_anterior, estado_nuevo) values
      (v_id, now() - interval '25 days', 'admin', '-', 'Borrador'), (v_id, now() - interval '24 days', 'admin', 'Borrador', 'Enviada'),
      (v_id, now() - interval '19 days', 'admin', 'Enviada', 'Recibida'), (v_id, now() - interval '18 days', 'admin', 'Recibida', 'Cerrada');

   -- OC-0006: cerrada
   insert into ordenes_compra (id_proveedor, fecha_creacion, fecha_entrega, observaciones, estado, creada_por)
      values (2, current_date - 15, current_date - 10, '', 'Cerrada', 'admin') returning id into v_id;
   insert into partidas_orden (id_orden, id_material, cantidad, precio_unitario, cantidad_recibida) values (v_id, 3, 100, 11.80, 100);
   insert into historial_orden (id_orden, fecha, usuario, estado_anterior, estado_nuevo) values
      (v_id, now() - interval '15 days', 'admin', '-', 'Borrador'), (v_id, now() - interval '14 days', 'admin', 'Borrador', 'Enviada'),
      (v_id, now() - interval '11 days', 'admin', 'Enviada', 'Recibida'), (v_id, now() - interval '10 days', 'admin', 'Recibida', 'Cerrada');

   -- OC-0007: cancelada
   insert into ordenes_compra (id_proveedor, fecha_creacion, fecha_entrega, observaciones, estado, creada_por)
      values (3, current_date - 12, current_date - 5, 'Se cancelo porque ya no se ocupaba', 'Cancelada', 'admin') returning id into v_id;
   insert into partidas_orden (id_orden, id_material, cantidad, precio_unitario, cantidad_recibida) values (v_id, 2, 5, 58.00, 0);
   insert into historial_orden (id_orden, fecha, usuario, estado_anterior, estado_nuevo) values
      (v_id, now() - interval '12 days', 'admin', '-', 'Borrador'), (v_id, now() - interval '11 days', 'admin', 'Borrador', 'Cancelada');

   -- OC-0008: enviada y con la entrega ya vencida (para ver las filas rojas y el reporte de entregas vencidas)
   insert into ordenes_compra (id_proveedor, fecha_creacion, fecha_entrega, observaciones, estado, creada_por)
      values (3, current_date - 14, current_date - 4, 'Entrega atrasada', 'Enviada', 'admin') returning id into v_id;
   insert into partidas_orden (id_orden, id_material, cantidad, precio_unitario, cantidad_recibida) values (v_id, 5, 3, 148.00, 0);
   insert into historial_orden (id_orden, fecha, usuario, estado_anterior, estado_nuevo) values
      (v_id, now() - interval '14 days', 'admin', '-', 'Borrador'), (v_id, now() - interval '13 days', 'admin', 'Borrador', 'Enviada');
end $$;
