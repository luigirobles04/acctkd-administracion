'use client'

import { useEffect, useState } from 'react'
import { formatMoney } from '@/lib/utils/format'
import {
  montoPensionAlumno,
  tienePensionPropiaEnDisciplina,
  tienePensionPropiaEnMatricula,
} from '@/lib/academia/pension'
import { guardarPensionDisciplina } from '@/lib/services/alumno.service'
import { matriculaDeDisciplina, montoDisciplina } from '@/lib/academia/disciplina'
import { etiquetaDias, rangoHorario } from '@/lib/academia/horario'

export default function PensionAlumnoEditor({ alumno, disciplinaCodigo = 'taekwondo', disciplinaNombre, onSaved }) {
  const matricula = matriculaDeDisciplina(alumno, disciplinaCodigo)
  const referenciaPlan = Number(matricula?.plan?.monto ?? alumno?.plan?.monto ?? 0)
  const efectiva = montoDisciplina(alumno, disciplinaCodigo) || (disciplinaCodigo === 'taekwondo' ? montoPensionAlumno(alumno) : 0)
  const propia = tienePensionPropiaEnDisciplina(alumno, disciplinaCodigo)
  const [valor, setValor] = useState(() => (propia && matricula ? String(matricula.monto_mensualidad) : propia && disciplinaCodigo === 'taekwondo' ? String(alumno.monto_mensualidad) : efectiva > 0 ? String(efectiva) : ''))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const nombreDisc = disciplinaNombre || matricula?.programa?.nombre || 'esta disciplina'

  useEffect(() => {
    const p = tienePensionPropiaEnDisciplina(alumno, disciplinaCodigo)
    const m = montoDisciplina(alumno, disciplinaCodigo) || (disciplinaCodigo === 'taekwondo' ? montoPensionAlumno(alumno) : 0)
    if (p && matriculaDeDisciplina(alumno, disciplinaCodigo)) {
      const mm = matriculaDeDisciplina(alumno, disciplinaCodigo).monto_mensualidad
      setValor(mm != null && mm !== '' ? String(mm) : '')
    } else if (p && disciplinaCodigo === 'taekwondo') {
      setValor(String(alumno.monto_mensualidad ?? ''))
    } else {
      setValor(m > 0 ? String(m) : '')
    }
  }, [alumno, disciplinaCodigo])

  async function guardar(usarReferenciaPlan = false) {
    setSaving(true)
    setError('')
    try {
      const saved = await guardarPensionDisciplina(
        alumno.id_alumno,
        disciplinaCodigo,
        usarReferenciaPlan ? null : valor,
      )
      onSaved?.(saved)
    } catch (err) {
      setError(err?.message || 'No se pudo guardar la pensión')
    } finally {
      setSaving(false)
    }
  }

  const turnoLbl = matricula?.turno
    ? `${matricula.turno.nombre} · ${etiquetaDias(matricula.turno.dias_array)} · ${rangoHorario(matricula.turno.hora_inicio, matricula.turno.hora_fin)}`
    : alumno.turno?.nombre && disciplinaCodigo === 'taekwondo'
      ? alumno.turno.nombre
      : null

  return (
    <div className="academy-card" style={{ marginBottom: 14 }}>
      <p style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>Pensión · {nombreDisc}</p>
      <p style={{ fontSize: 12, color: 'var(--academy-muted, var(--label3))', marginBottom: 8, lineHeight: 1.45 }}>
        Cada alumno puede tener un monto distinto según <strong>horario y días</strong> de clase. El plan solo es referencia
        {referenciaPlan > 0 ? ` (S/ ${referenciaPlan.toFixed(0)})` : ''}; al cobrar siempre puedes editar el monto.
      </p>
      {turnoLbl ? (
        <p style={{ fontSize: 12, color: 'var(--label2)', marginBottom: 10 }}>
          Horario actual: <strong>{turnoLbl}</strong>
        </p>
      ) : null}
      <p style={{ fontSize: 12, marginBottom: 10 }}>
        Cobra ahora: <strong>{formatMoney(efectiva)}</strong>
        {propia ? ' · acordado para este alumno' : referenciaPlan > 0 ? ' · según plan/horario' : ''}
      </p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          type="number"
          min="1"
          step="0.01"
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          placeholder={referenciaPlan > 0 ? `Ej. ${referenciaPlan}` : 'Monto mensual'}
          style={{ flex: '1 1 160px', height: 38, borderRadius: 10, border: '1px solid var(--separator)', padding: '0 10px' }}
        />
        <button type="button" className="ios-btn ios-btn-primary" disabled={saving || !valor} onClick={() => guardar(false)}>
          Guardar pensión
        </button>
        {(propia || tienePensionPropiaEnMatricula(matricula)) && referenciaPlan > 0 ? (
          <button type="button" className="ios-chip" disabled={saving} onClick={() => guardar(true)}>
            Usar solo referencia del plan
          </button>
        ) : null}
      </div>
      {error ? <p style={{ fontSize: 12, color: '#B71C1C', marginTop: 8 }}>{error}</p> : null}
    </div>
  )
}