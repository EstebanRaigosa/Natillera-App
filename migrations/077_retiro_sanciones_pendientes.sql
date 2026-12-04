-- Sanciones pendientes descontadas al retirar a un socio.
--
-- Si el socio se va debiendo sanciones de mora, se le descuentan del ahorro que se le
-- devuelve y esas sanciones quedan pagadas (cuotas.valor_pagado_sancion). El comprobante
-- guarda cuánto se descontó y de qué cuotas, para que la reactivación pueda deshacerlo.

alter table public.comprobantes_salida
  add column if not exists valor_sanciones_pendientes numeric not null default 0,
  add column if not exists detalle_sanciones jsonb not null default '[]'::jsonb;

comment on column public.comprobantes_salida.valor_sanciones_pendientes is
  'Sanciones de mora que debía y se le descontaron del ahorro (no incluidas en valor_entregar).';
comment on column public.comprobantes_salida.detalle_sanciones is
  'Sanciones saldadas en el retiro: [{cuota_id, periodo, valor, multa_antes, pagado_antes}]. Se usan para revertir al reactivar.';
