'use client'

import { useEffect, useState } from 'react'
import AdminLayout from '@/components/layout/AdminLayout'
import { crearPrograma, listarProgramas } from '@/lib/services/programa.service'
import { setDisciplinasCatalogo } from '@/lib/academia/disciplina'
import { programaADisciplina } from '@/lib/academia/disciplinas-catalog'

export default function DisciplinasAdminPage() {
  const [programas, setProgramas] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [form, setForm] = useState({
    nombre: '',
    codigo: '',
    color: '#64748b',
    usaGrados: false,
    montoInicial: '',
  })

  async function cargar() {
    setLoading(true)
    try {
      const rows = await listarProgramas({ soloActivos: false })
      setProgramas(rows)
      setDisciplinasCatalogo(rows)
    } catch (err) {
      console.error(err)
      setError(err.message || 'No se pudo cargar el listado.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { cargar() }, [])

  async function handleCrear(e) {
    e.preventDefault()
    setError('')
    setOk('')
    if (!form.nombre.trim()) {
      setError('Escribe el nombre de la disciplina.')
      return
    }
    setSaving(true)
    try {
      await crearPrograma({
        nombre: form.nombre,
        codigo: form.codigo || form.nombre,
        color: form.color,
        usaGrados: form.usaGrados,
        montoInicial: form.montoInicial === '' ? 0 : Number(form.montoInicial),
      })
      setForm({ nombre: '', codigo: '', color: '#64748b', usaGrados: false, montoInicial: '' })
      setOk('Disciplina creada. Aparecerá en las pestañas superiores al recargar o cambiar de página.')
      await cargar()
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('acctkd-programas-updated'))
      }
    } catch (err) {
      setError(err.message || 'No se pudo crear la disciplina.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminLayout
      title="Disciplinas"
      subtitle="Agrega talleres con los mismos módulos que Taekwondo (alumnos, pagos, horarios, instructores)."
    >
      <div style={{ maxWidth: 720, display: 'grid', gap: 20 }}>
        {error ? <p className="ios-banner ios-banner-error">{error}</p> : null}
        {ok ? <p className="ios-banner ios-banner-ok">{ok}</p> : null}

        <form className="academy-card" onSubmit={handleCrear} style={{ display: 'grid', gap: 12 }}>
          <h2 style={{ fontSize: 17, fontWeight: 800, margin: 0 }}>Nueva disciplina</h2>
          <label>
            Nombre visible
            <input
              value={form.nombre}
              onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
              placeholder="Ej. Yoga, Box fitness…"
            />
          </label>
          <label>
            Código (URL)
            <input
              value={form.codigo}
              onChange={(e) => setForm((f) => ({ ...f, codigo: e.target.value }))}
              placeholder="Opcional: yoga_fitness"
            />
          </label>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <label style={{ flex: '1 1 120px' }}>
              Color
              <input type="color" value={form.color} onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))} />
            </label>
            <label style={{ flex: '1 1 120px' }}>
              Pensión base (S/)
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.montoInicial}
                onChange={(e) => setForm((f) => ({ ...f, montoInicial: e.target.value }))}
              />
            </label>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              type="checkbox"
              checked={form.usaGrados}
              onChange={(e) => setForm((f) => ({ ...f, usaGrados: e.target.checked }))}
            />
            Usa grados / cinturones
          </label>
          <p style={{ fontSize: 13, color: 'var(--academy-muted)', margin: 0 }}>
            Después crea horarios en Sedes asignándolos a esta disciplina e instructores en su ficha.
          </p>
          <button type="submit" className="ios-btn ios-btn-primary" disabled={saving}>
            {saving ? 'Guardando…' : 'Crear disciplina'}
          </button>
        </form>

        <div className="academy-card">
          <h2 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 12px' }}>Activas en la academia</h2>
          {loading ? <p>Cargando…</p> : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
              {programas.filter((p) => p.activo !== false).map((p) => {
                const d = programaADisciplina(p)
                return (
                  <li
                    key={p.id_programa}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 12,
                      background: 'var(--academy-surface-2)',
                    }}
                  >
                    <span style={{ width: 12, height: 12, borderRadius: 99, background: d.color }} aria-hidden />
                    <strong>{d.nombre}</strong>
                    <span style={{ color: 'var(--academy-muted)', fontSize: 13 }}>· {d.codigo}</span>
                    {d.principal ? <span className="ios-pill">Principal</span> : null}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </AdminLayout>
  )
}