import { adminFetch } from '@/lib/admin-client'

export async function marcarAsistenciaApi({ idClase, idAlumno, estado }) {
  const res = await adminFetch('/api/admin/academia/asistencia/marcar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id_clase: idClase, id_alumno: idAlumno, estado }),
  })
  const json = await res.json()
  if (!res.ok) throw new Error(json.error || 'No se pudo marcar')
  return json.asistencia
}

export async function quitarAsistenciaApi({ idClase, idAlumno }) {
  const q = new URLSearchParams({ id_clase: String(idClase), id_alumno: String(idAlumno) })
  const res = await adminFetch(`/api/admin/academia/asistencia/marcar?${q}`, { method: 'DELETE' })
  const json = await res.json()
  if (!res.ok) throw new Error(json.error || 'No se pudo quitar')
  return json
}