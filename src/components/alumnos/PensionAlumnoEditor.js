'use client'

import { useState } from 'react'
import { formatMoney } from '@/lib/utils/format'
import { montoPensionAlumno, tienePensionEspecial } from '@/lib/academia/pension'
import { guardarPensionAlumno } from '@/lib/services/alumno.service'

export default function PensionAlumnoEditor({ alumno, onSaved }) {
  const especial = tienePensionEspecial(alumno)
  const [valor, setValor] = useState(especial ? String(alumno.monto_mensualidad) : '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const efectiva = montoPensionAlumno(alumno)

  async function guardar(usarPlan = false) {
    setSaving(true)
    setError('')
    try {
      const saved = await guardarPensionAlumno(alumno.id_alumno, usarPlan ? null : valor)
      onSaved?.(saved)
    } catch (err) {
      setError(err?.message || 'No se pudo guardar la pensión')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="academy-card" style={{ marginBottom: 14 }}>
      <p style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>Pensión mensual</p>
      <p style={{ fontSize: 12, color: 'var(--academy-muted, var(--label3))', marginBottom: 10 }}>
        Plan {alumno.plan?.nombre || 'sin plan'} · {formatMoney(alumno.plan?.monto || 0)}.
        Ahora cobra {formatMoney(efectiva)}
        {especial ? ' · precio especial de este alumno' : ''}.
      </p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          type="number"
          min="1"
          step="0.01"
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          placeholder={`Precio del plan · ${Number(alumno.plan?.monto || 0).toFixed(0)}`}
          style={{ flex: '1 1 160px', height: 38, borderRadius: 10, border: '1px solid var(--separator)', padding: '0 10px' }}
        />
        <button type="button" className="ios-btn ios-btn-primary" disabled={saving || !valor} onClick={() => guardar(false)}>
          Guardar pensión
        </button>
        {especial ? (
          <button type="button" className="ios-chip" disabled={saving} onClick={() => guardar(true)}>
            Usar precio del plan
          </button>
        ) : null}
      </div>
      {error ? <p style={{ fontSize: 12, color: '#B71C1C', marginTop: 8 }}>{error}</p> : null}
    </div>
  )
}
