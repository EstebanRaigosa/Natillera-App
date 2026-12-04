-- 078: observaciones y soporte (foto o PDF del comprobante) de cada pago de cuota.
--
-- Van en historial_pagos_cuota y no en cuotas: una cuota puede recibir varios abonos,
-- cada uno con su propia consignación. cuotas.comprobante_url se sobrescribía en cada
-- abono y no servía para conciliar contra el extracto.
--
-- El archivo vive en el bucket privado «comprobantes-pago», en
-- {natillera_id}/{cuota_id}/{aleatorio}-{nombre}. La primera carpeta es la natillera
-- para que las políticas decidan con mis_natilleras() sin consultar otras tablas.

ALTER TABLE public.historial_pagos_cuota
  ADD COLUMN IF NOT EXISTS observaciones text,
  ADD COLUMN IF NOT EXISTS soporte_ruta text,
  ADD COLUMN IF NOT EXISTS soporte_nombre text,
  ADD COLUMN IF NOT EXISTS soporte_mime text;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'comprobantes-pago', 'comprobantes-pago', false, 10485760,
  -- heic/heif: si el navegador no logra recodificar la foto del iPhone, sube el original
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Ver: cualquiera que vea la natillera (admin, colaborador, socio).
DROP POLICY IF EXISTS comprobantes_pago_select ON storage.objects;
CREATE POLICY comprobantes_pago_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'comprobantes-pago'
    AND (
      (SELECT public.es_superusuario())
      OR (storage.foldername(name))[1] IN (SELECT n::text FROM public.mis_natilleras() n)
    )
  );

-- Subir: quien puede registrar pagos (admin o colaborador con gestionar_cuotas).
DROP POLICY IF EXISTS comprobantes_pago_insert ON storage.objects;
CREATE POLICY comprobantes_pago_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'comprobantes-pago'
    AND (
      (SELECT public.es_superusuario())
      OR EXISTS (
        SELECT 1 FROM public.natilleras n
        WHERE n.id::text = (storage.foldername(name))[1]
          AND (
            n.admin_id = (SELECT auth.uid())
            OR EXISTS (
              SELECT 1 FROM public.natillera_colaboradores nc
              WHERE nc.natillera_id = n.id
                AND nc.usuario_id = (SELECT auth.uid())
                AND (nc.permisos ->> 'gestionar_cuotas')::boolean = true
            )
          )
      )
    )
  );

-- Borrar: solo el admin (igual que borrar el pago en historial_pagos_cuota).
DROP POLICY IF EXISTS comprobantes_pago_delete ON storage.objects;
CREATE POLICY comprobantes_pago_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'comprobantes-pago'
    AND (
      (SELECT public.es_superusuario())
      OR EXISTS (
        SELECT 1 FROM public.natilleras n
        WHERE n.id::text = (storage.foldername(name))[1]
          AND n.admin_id = (SELECT auth.uid())
      )
    )
  );
