-- 079: panel de actividad por natillera (solo superadmin).
--
-- La auditoría no sirve para medir uso: de 27 mil eventos solo unos 4 mil traen la
-- natillera (los «configuracion/REGISTER» y las sesiones no la llevan). El uso se mide
-- con lo que de verdad se hizo en cada natillera, leído de sus propias tablas, con la
-- hora en que se registró (created_at) y no la fecha que el admin escribió en el pago.
--
-- Ojo al leerlo: crear una serie de actividades o cargar socios en bloque produce muchos
-- eventos en un minuto. Por eso el panel mide la frecuencia en DÍAS con actividad, que no
-- se infla con las cargas masivas.

-- Todos los eventos de todas las natilleras. Interna: solo la usan las dos funciones de
-- abajo, que ya comprobaron que quien llama es el superadmin.
create or replace function public._eventos_natilleras()
returns table(natillera_id uuid, tipo text, fecha timestamptz, detalle text, valor numeric)
language sql
stable security definer
set search_path to 'public'
as $$
  select sn.natillera_id, 'pago_cuota', h.created_at, h.socio_nombre::text, h.valor_total
    from historial_pagos_cuota h
    join cuotas c on c.id = h.cuota_id
    join socios_natillera sn on sn.id = c.socio_natillera_id
  union all
  select a.natillera_id, 'pago_actividad', coalesce(sa.fecha_causacion, sa.fecha_pago),
         concat_ws(' · ', sa.nombre_socio, a.descripcion), sa.valor_pagado
    from socios_actividad sa
    join actividades a on a.id = sa.actividad_id
   where sa.valor_pagado > 0 and sa.fecha_pago is not null
  union all
  select natillera_id, 'actividad_creada', created_at, descripcion::text, null from actividades
  union all
  select sn.natillera_id, 'prestamo', p.created_at, p.nombre_socio::text, p.monto
    from prestamos p join socios_natillera sn on sn.id = p.socio_natillera_id
  union all
  select sn.natillera_id, 'abono_prestamo', pp.created_at, pp.nombre_socio::text, pp.valor
    from pagos_prestamo pp
    join prestamos p on p.id = pp.prestamo_id
    join socios_natillera sn on sn.id = p.socio_natillera_id
  union all
  select natillera_id, 'movimiento_caja', created_at,
         concat_ws(' · ', case tipo when 'entrada' then 'Entrada' else 'Salida' end, descripcion), monto
    from movimientos_fondo m
   -- La entrega del cierre ya cuenta como evento propio; su egreso de caja no se repite
   where not exists (select 1 from entregas_cierre ec where ec.movimiento_id = m.id)
  union all
  select sn.natillera_id, 'socio_agregado', sn.created_at, coalesce(s.nombre, sn.nombre)::text, null
    from socios_natillera sn left join socios s on s.id = sn.socio_id
  union all
  select natillera_id, 'corte_caja', creado_en, concat_ws(' · ', estado, creado_por_nombre), null from cortes_caja
  union all
  select natillera_id, 'entrega_cierre', created_at, forma_pago::text, valor from entregas_cierre
  union all
  select natillera_id, 'comprobante', created_at, descripcion, null
    from auditoria where entidad = 'comprobante' and natillera_id is not null
  union all
  select natillera_id, 'colaborador', created_at, concat_ws(' · ', email_invitado, rol), null
    from natillera_colaboradores
$$;

revoke all on function public._eventos_natilleras() from public, anon, authenticated;

-- Resumen de todas las natilleras: datos, uso en los últimos p_dias y uso por tipo.
create or replace function public.superadmin_actividad_natilleras(p_dias int default 30)
returns json
language plpgsql
stable security definer
set search_path to 'public'
as $$
declare
  dias int := least(greatest(coalesce(p_dias, 30), 1), 365);
  desde timestamptz := now() - make_interval(days => dias);
  -- 12 semanas cerradas en el lunes de esta semana, en hora de Colombia
  semana0 date := date_trunc('week', (now() at time zone 'America/Bogota'))::date - 77;
  resultado json;
begin
  if not public.es_super_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  with ev as (
    select e.*, (e.fecha at time zone 'America/Bogota')::date dia from public._eventos_natilleras() e
    where e.fecha is not null
  ),
  por_tipo as (
    select natillera_id, json_object_agg(tipo, json_build_object(
             'total', total, 'periodo', periodo, 'ultima', ultima)) tipos
    from (
      select natillera_id, tipo, count(*) total,
             count(*) filter (where fecha >= desde) periodo, max(fecha) ultima
      from ev group by 1, 2
    ) t group by 1
  ),
  resumen as (
    select natillera_id, count(*) total,
           count(*) filter (where fecha >= desde) periodo,
           count(distinct dia) filter (where fecha >= desde) dias_periodo,
           count(distinct dia) dias_total,
           min(fecha) primera, max(fecha) ultima
    from ev group by 1
  ),
  ultima as (
    select distinct on (natillera_id) natillera_id, tipo, detalle
    from ev order by natillera_id, fecha desc
  ),
  semanas as (
    select natillera_id, json_agg(c order by s) serie
    from (
      select x.natillera_id, s, count(ev.*) c
      from (select distinct natillera_id from ev) x
      cross join generate_series(0, 11) s
      left join ev on ev.natillera_id = x.natillera_id
                  and ev.dia >= semana0 + s * 7 and ev.dia < semana0 + (s + 1) * 7
      group by 1, 2
    ) t group by 1
  ),
  r_socios as (
    select sn.natillera_id,
           count(*) filter (where coalesce(sn.estado, 'activo') = 'activo') activos,
           count(*) filter (where sn.estado = 'inactivo') retirados,
           count(*) filter (where coalesce(sn.estado, 'activo') = 'activo' and s.usuario_id is not null) con_app
    from socios_natillera sn left join socios s on s.id = sn.socio_id group by 1
  ),
  r_cuotas as (
    select sn.natillera_id, count(*) total,
           count(*) filter (where c.estado = 'pagada') pagadas,
           count(*) filter (where c.estado = 'mora' and coalesce(sn.estado, 'activo') = 'activo') mora,
           coalesce(sum(c.valor_pagado), 0) recaudado
    from cuotas c join socios_natillera sn on sn.id = c.socio_natillera_id group by 1
  ),
  r_prestamos as (
    select sn.natillera_id, count(*) total,
           count(*) filter (where p.estado = 'activo') activos,
           coalesce(sum(p.saldo_actual) filter (where p.estado = 'activo'), 0) saldo
    from prestamos p join socios_natillera sn on sn.id = p.socio_natillera_id group by 1
  ),
  r_actividades as (
    select natillera_id, count(*) total, count(*) filter (where estado = 'en_curso') en_curso
    from actividades group by 1
  ),
  r_colaboradores as (
    select natillera_id, count(*) filter (where estado = 'aceptada') activos from natillera_colaboradores group by 1
  ),
  accesos as (
    select user_id, max(coalesce(ultimo_latido, inicio)) ultimo from accesos_usuario group by 1
  )
  select coalesce(json_agg(json_build_object(
    'id', n.id, 'nombre', n.nombre, 'estado', n.estado, 'descripcion', n.descripcion,
    'periodicidad', n.periodicidad, 'fecha_inicio', n.fecha_inicio, 'fecha_cierre', n.fecha_cierre,
    'mes_inicio', n.mes_inicio, 'mes_fin', n.mes_fin, 'anio', coalesce(n.anio_inicio, n.anio),
    'cuotas_automaticas', n.cuotas_automaticas, 'creada', n.created_at,
    'admin', json_build_object('id', n.admin_id, 'email', up.email, 'nombre', up.nombre,
                               'ultimo_acceso', greatest(up.ultimo_acceso, ac.ultimo)),
    'socios', json_build_object('activos', coalesce(so.activos, 0), 'retirados', coalesce(so.retirados, 0),
                                'con_app', coalesce(so.con_app, 0)),
    'colaboradores', coalesce(co.activos, 0),
    'cuotas', json_build_object('total', coalesce(cu.total, 0), 'pagadas', coalesce(cu.pagadas, 0),
                                'mora', coalesce(cu.mora, 0), 'recaudado', coalesce(cu.recaudado, 0)),
    'prestamos', json_build_object('total', coalesce(pr.total, 0), 'activos', coalesce(pr.activos, 0),
                                   'saldo', coalesce(pr.saldo, 0)),
    'actividades', json_build_object('total', coalesce(ab.total, 0), 'en_curso', coalesce(ab.en_curso, 0)),
    'uso', json_build_object(
      'eventos_total', coalesce(r.total, 0), 'eventos_periodo', coalesce(r.periodo, 0),
      'dias_periodo', coalesce(r.dias_periodo, 0), 'dias_total', coalesce(r.dias_total, 0),
      'primera', r.primera, 'ultima', r.ultima,
      'ultima_tipo', u.tipo, 'ultima_detalle', u.detalle,
      'por_tipo', coalesce(pt.tipos, '{}'::json),
      'semanas', coalesce(se.serie, '[0,0,0,0,0,0,0,0,0,0,0,0]'::json))
  ) order by r.ultima desc nulls last), '[]'::json)
  into resultado
  from natilleras n
  left join user_profiles up on up.id = n.admin_id
  left join accesos ac on ac.user_id = n.admin_id
  left join resumen r on r.natillera_id = n.id
  left join ultima u on u.natillera_id = n.id
  left join por_tipo pt on pt.natillera_id = n.id
  left join semanas se on se.natillera_id = n.id
  left join r_socios so on so.natillera_id = n.id
  left join r_cuotas cu on cu.natillera_id = n.id
  left join r_prestamos pr on pr.natillera_id = n.id
  left join r_actividades ab on ab.natillera_id = n.id
  left join r_colaboradores co on co.natillera_id = n.id;

  return json_build_object('dias', dias, 'generado', now(), 'semana_inicio', semana0, 'natilleras', resultado);
end $$;

revoke all on function public.superadmin_actividad_natilleras(int) from public, anon;
grant execute on function public.superadmin_actividad_natilleras(int) to authenticated;

-- Últimos eventos de una natillera, para el detalle del panel.
create or replace function public.superadmin_eventos_natillera(p_natillera_id uuid, p_limite int default 100)
returns json
language plpgsql
stable security definer
set search_path to 'public'
as $$
declare
  resultado json;
begin
  if not public.es_super_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  select coalesce(json_agg(json_build_object('tipo', tipo, 'fecha', fecha, 'detalle', detalle, 'valor', valor)
                  order by fecha desc), '[]'::json)
  into resultado
  from (
    select * from public._eventos_natilleras() e
    where e.natillera_id = p_natillera_id and e.fecha is not null
    order by e.fecha desc
    limit least(greatest(coalesce(p_limite, 100), 1), 500)
  ) t;

  return resultado;
end $$;

revoke all on function public.superadmin_eventos_natillera(uuid, int) from public, anon;
grant execute on function public.superadmin_eventos_natillera(uuid, int) to authenticated;
