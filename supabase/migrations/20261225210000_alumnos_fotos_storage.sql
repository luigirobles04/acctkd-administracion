-- Bucket privado para fotos de alumnos de la academia.
-- El acceso público directo falla; la app sirve archivos vía /api/admin/alumnos/[id]/foto.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('alumnos-fotos', 'alumnos-fotos', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;
