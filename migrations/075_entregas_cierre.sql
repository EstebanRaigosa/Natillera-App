-- Entrega del cierre a cada socio: marca a quién ya se le entregó su plata y saca ese
-- dinero de la caja.
--
-- El cierre se entrega de a poco (un socio hoy, otro mañana, unos en efectivo y otros
-- por transferencia), así que cada entrega es un egreso propio en movimientos_fondo, con
-- su forma de pago: la caja baja por lo que de verdad salió y en qué bolsillo.
--
-- El egreso va SIN origen_egreso a propósito: ni sale del «recaudado» ni de las
-- «utilidades» en el sentido de esos bolsillos (que el cierre usa para calcular las
-- utilidades adicionales). Con origen 'utilidades', cada entrega bajaría las utilidades
-- y el cierre de los demás socios cambiaría mientras se reparte.
--
-- La descripción empieza por «Entrega de cierre - »: es como el resto de la app reconoce
-- los movimientos automáticos (deuda D-01 de useMovimientosFondo), y así Movimientos no
-- deja editarlo por fuera del cierre.

create table if not exists public.entregas_cierre (
  id uuid primary key default gen_random_uuid(),
  natillera_id uuid not null references public.natilleras(id) on delete cascade,
  socio_natillera_id uuid not null references public.socios_natillera(id) on delete cascade,
  -- Borrar el egreso (desde Totales, por ejemplo) desmarca la entrega: la marca y la caja
  -- nunca pueden decir cosas distintas.
  movimiento_id uuid not null references public.movimientos_fondo(id) on delete cascade,
  valor numeric(12,2) not null check (valor > 0),
  forma_pago text not null check (forma_pago in ('efectivo', 'transferencia')),
  fecha date not null default current_date,
  registrado_por uuid default auth.uid(),
  created_at timestamptz not null default now(),
  -- Una sola entrega por socio: entregar dos veces sería sacar dos veces la plata
  constraint entregas_cierre_socio_unico unique (socio_natillera_id)
);

create index if not exists entregas_cierre_natillera_idx on public.entregas_cierre (natillera_id);

alter table public.entregas_cierre enable row level security;

drop policy if exists entregas_cierre_select on public.entregas_cierre;
create policy entregas_cierre_select on public.entregas_cierre
  for select using (
    (select public.es_superusuario()) or natillera_id in (select public.mis_natilleras())
  );
-- Sin políticas de escritura: solo se escribe por las funciones de abajo, que crean la
-- entrega y su egreso juntos o no crean nada.

comment on table public.entregas_cierre is
  'Entrega del cierre a cada socio, con el egreso de caja (movimientos_fondo) que la registró.';

/*
 * Registrar: egreso + marca en una sola transacción. SECURITY DEFINER porque el egreso
 * exige el permiso gestionar_cuotas y quien hace el cierre tiene cerrar_natillera; el
 * permiso se comprueba aquí mismo.
 */
create or replace function public.registrar_entrega_cierre(
  p_socio_natillera_id uuid,
  p_valor numeric,
  p_forma_pago text,
  p_fecha date default current_date
)
returns public.entregas_cierre
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_natillera uuid;
  v_nombre text;
  v_movimiento uuid;
  v_entrega public.entregas_cierre;
begin
  select sn.natillera_id, coalesce(s.nombre, 'Socio')
    into v_natillera, v_nombre
    from socios_natillera sn
    left join socios s on s.id = sn.socio_id
   where sn.id = p_socio_natillera_id;

  if v_natillera is null then
    raise exception 'Socio no encontrado';
  end if;
  if not public.tiene_permiso_natillera(v_natillera, 'cerrar_natillera') then
    raise exception 'No tienes permiso para entregar el cierre de esta natillera';
  end if;
  if coalesce(p_valor, 0) <= 0 then
    raise exception 'El valor a entregar debe ser mayor que cero';
  end if;
  if p_forma_pago not in ('efectivo', 'transferencia') then
    raise exception 'Forma de pago no válida';
  end if;
  if exists (select 1 from entregas_cierre where socio_natillera_id = p_socio_natillera_id) then
    raise exception 'A este socio ya se le registró la entrega del cierre';
  end if;

  insert into movimientos_fondo (natillera_id, tipo, monto, forma_pago, descripcion, fecha)
  values (v_natillera, 'salida', round(p_valor), p_forma_pago, 'Entrega de cierre - ' || v_nombre, coalesce(p_fecha, current_date))
  returning id into v_movimiento;

  insert into entregas_cierre (natillera_id, socio_natillera_id, movimiento_id, valor, forma_pago, fecha)
  values (v_natillera, p_socio_natillera_id, v_movimiento, round(p_valor), p_forma_pago, coalesce(p_fecha, current_date))
  returning * into v_entrega;

  return v_entrega;
end;
$$;

-- Desmarcar: se borra el egreso y la marca cae con él (on delete cascade)
create or replace function public.anular_entrega_cierre(p_entrega_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_entrega public.entregas_cierre;
begin
  select * into v_entrega from entregas_cierre where id = p_entrega_id;
  if v_entrega.id is null then
    raise exception 'La entrega ya no existe';
  end if;
  if not public.tiene_permiso_natillera(v_entrega.natillera_id, 'cerrar_natillera') then
    raise exception 'No tienes permiso para modificar el cierre de esta natillera';
  end if;
  delete from movimientos_fondo where id = v_entrega.movimiento_id;
end;
$$;

revoke all on function public.registrar_entrega_cierre(uuid, numeric, text, date) from public, anon;
revoke all on function public.anular_entrega_cierre(uuid) from public, anon;
grant execute on function public.registrar_entrega_cierre(uuid, numeric, text, date) to authenticated;
grant execute on function public.anular_entrega_cierre(uuid) to authenticated;
