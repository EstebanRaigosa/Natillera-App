-- 4×1000 en la entrega del cierre.
--
-- Cuando el cierre se entrega por transferencia, el banco le cobra el GMF a la cuenta de
-- la natillera: para entregarle $X al socio salen $X + 4×1000 de la caja. Se guarda
-- aparte (valor_4x1000) para que el desglose diga cuánto fue para el socio y cuánto para
-- el banco, y el egreso de caja va por la suma: es lo que de verdad salió.
--
-- Solo con transferencia: en efectivo no hay movimiento bancario.

alter table public.entregas_cierre
  add column if not exists valor_4x1000 numeric(12,2) not null default 0
    check (valor_4x1000 >= 0);

comment on column public.entregas_cierre.valor_4x1000 is
  'GMF que cobró el banco por la transferencia. El egreso de caja es valor + valor_4x1000.';

-- La firma cambia (parámetro nuevo): se borra la anterior para no dejar dos versiones
drop function if exists public.registrar_entrega_cierre(uuid, numeric, text, date);

create or replace function public.registrar_entrega_cierre(
  p_socio_natillera_id uuid,
  p_valor numeric,
  p_forma_pago text,
  p_fecha date default current_date,
  p_valor_4x1000 numeric default 0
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
  v_gmf numeric := round(coalesce(p_valor_4x1000, 0));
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
  if v_gmf < 0 then
    raise exception 'El 4×1000 no puede ser negativo';
  end if;
  if v_gmf > 0 and p_forma_pago <> 'transferencia' then
    raise exception 'El 4×1000 solo aplica a transferencias';
  end if;
  if exists (select 1 from entregas_cierre where socio_natillera_id = p_socio_natillera_id) then
    raise exception 'A este socio ya se le registró la entrega del cierre';
  end if;

  insert into movimientos_fondo (natillera_id, tipo, monto, forma_pago, descripcion, fecha)
  values (v_natillera, 'salida', round(p_valor) + v_gmf, p_forma_pago, 'Entrega de cierre - ' || v_nombre, coalesce(p_fecha, current_date))
  returning id into v_movimiento;

  insert into entregas_cierre (natillera_id, socio_natillera_id, movimiento_id, valor, valor_4x1000, forma_pago, fecha)
  values (v_natillera, p_socio_natillera_id, v_movimiento, round(p_valor), v_gmf, p_forma_pago, coalesce(p_fecha, current_date))
  returning * into v_entrega;

  return v_entrega;
end;
$$;

revoke all on function public.registrar_entrega_cierre(uuid, numeric, text, date, numeric) from public, anon;
grant execute on function public.registrar_entrega_cierre(uuid, numeric, text, date, numeric) to authenticated;
