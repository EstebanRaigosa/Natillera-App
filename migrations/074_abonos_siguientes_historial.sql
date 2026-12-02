-- Excedente abonado a otras cuotas: el pago principal guarda a cuáles fue y cuánto.
--
-- Cada abono queda como pago de su propia cuota (con su historial y su comprobante), pero
-- sin este enlace el comprobante del pago principal no puede mostrarlos al reenviarse: el
-- socio pagó una sola vez y debe ver todo lo que entregó.
-- Forma: [{ cuota_id, historial_id, periodo, valor, impuesto }]

alter table public.historial_pagos_cuota
  add column if not exists detalle_abonos_siguientes jsonb;

comment on column public.historial_pagos_cuota.detalle_abonos_siguientes is
  'Excedente de este pago abonado a cuotas siguientes: [{cuota_id, historial_id, periodo, valor, impuesto}]. Esos montos NO están en valor_total: son pagos de sus propias cuotas.';
