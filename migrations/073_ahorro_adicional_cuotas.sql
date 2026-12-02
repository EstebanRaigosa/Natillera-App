-- Ahorro adicional: lo que el socio paga por encima de la cuota y decide ahorrar.
--
-- La cuota es el mínimo (de ella dependen el estado, la mora y las sanciones). Lo que se
-- paga de más va en su propia columna y no en valor_pagado: el cierre, la caja y el portal
-- cuentan una cuota pagada por su valor_cuota, así que un excedente dentro de valor_pagado
-- se habría perdido sin aviso. Que cuente o no para el reparto proporcional de utilidades
-- lo decide cada natillera en config_cierre.ahorro_adicional_en_reparto (sin la clave: sí).

alter table public.cuotas
  add column if not exists valor_ahorro_adicional numeric(12,2) not null default 0;

alter table public.historial_pagos_cuota
  add column if not exists valor_ahorro_adicional numeric(12,2) not null default 0;

comment on column public.cuotas.valor_ahorro_adicional is
  'Ahorro voluntario pagado con esta cuota, por encima de valor_cuota. No cuenta para el estado ni la mora.';
comment on column public.historial_pagos_cuota.valor_ahorro_adicional is
  'Parte de esta transacción que fue ahorro adicional (incluida en valor_total).';

-- El portal suma el ahorro en la base de datos: sin esto el socio no vería su ahorro
-- adicional. Se edita la definición vigente en vez de copiarla entera, y cada reemplazo
-- debe coincidir exactamente una vez: si la función cambió, la migración falla entera y
-- no deja una versión a medias.
do $$
declare
  def text;
  buscar text;
begin
  -- portal_datos_socio: cada cuota trae su ahorro adicional, y el ahorro del grupo lo suma
  def := pg_get_functiondef('public.portal_datos_socio(uuid)'::regprocedure);

  buscar := $b$'valor_pagado_efectivo', c.valor_pagado_efectivo, 'valor_pagado_transferencia', c.valor_pagado_transferencia,$b$;
  if (length(def) - length(replace(def, buscar, ''))) / length(buscar) <> 1 then
    raise exception 'portal_datos_socio: no se encontró una sola vez el desglose de la cuota';
  end if;
  def := replace(def, buscar, buscar || $b$
        'valor_ahorro_adicional', coalesce(c.valor_ahorro_adicional, 0),$b$);

  buscar := $b$select coalesce(sum(c.valor_cuota), 0) from cuotas c
        join socios_natillera x on x.id = c.socio_natillera_id
        where x.natillera_id = nat.id and c.valor_pagado >= c.valor_cuota$b$;
  if (length(def) - length(replace(def, buscar, ''))) / length(buscar) <> 1 then
    raise exception 'portal_datos_socio: no se encontró una sola vez el ahorro del grupo';
  end if;
  def := replace(def, buscar, $b$select coalesce(sum(
          case when c.valor_pagado >= c.valor_cuota then c.valor_cuota else 0 end
          + coalesce(c.valor_ahorro_adicional, 0)
        ), 0) from cuotas c
        join socios_natillera x on x.id = c.socio_natillera_id
        where x.natillera_id = nat.id$b$);
  execute def;

  -- portal_mis_natilleras: el ahorro de cada natillera del socio
  def := pg_get_functiondef('public.portal_mis_natilleras()'::regprocedure);
  buscar := $b$coalesce(sum(c.valor_cuota) filter (where c.valor_pagado >= c.valor_cuota), 0),$b$;
  if (length(def) - length(replace(def, buscar, ''))) / length(buscar) <> 1 then
    raise exception 'portal_mis_natilleras: no se encontró una sola vez el ahorro';
  end if;
  def := replace(def, buscar, $b$coalesce(sum(c.valor_cuota) filter (where c.valor_pagado >= c.valor_cuota), 0)
           + coalesce(sum(c.valor_ahorro_adicional), 0),$b$);
  execute def;
end $$;
