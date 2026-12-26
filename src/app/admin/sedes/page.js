'use client'

import { useEffect, useMemo, useState } from 'react'
import AdminLayout from '@/components/layout/AdminLayout'
import { SkeletonList } from '@/components/ui/Skeleton'
import {
  DIAS_HORARIO,
  PRESETS_DIAS,
  etiquetaDias,
  horaCorta,
  nombreHorario,
  rangoHorario,
} from '@/lib/academia/horario'
import {
  actualizarHorario,
  asignarAlumnosAHorario,
  crearHorario,
  listarAlumnosHorario,
  listarHorarios,
  listarSedes,
  setHorarioActivo,
} from '@/lib/services/turno.service'
import { listarProgramas, retirarDePrograma } from '@/lib/services/programa.service'
import { useDisciplina } from '@/lib/academia/useDisciplina'

const VACIO = {
  id_sede: 1,
  nombre: '',
  hora_inicio: '16:00',
  hora_fin: '17:00',
  dias_array: [1, 3, 5],
  descripcion: '',
  activo: true,
  nombreAuto: true,
}

export default function HorariosPage() {
  const [sedes, setSedes] = useState([])
  const [horarios, setHorarios] = useState([])
  const [alumnos, setAlumnos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [seleccion, setSeleccion] = useState(null)
  const [form, setForm] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const [marcados, setMarcados] = useState([])
  const [destino, setDestino] = useState('')
  const [mostrarInactivos, setMostrarInactivos] = useState(false)
  const [programas, setProgramas] = useState([])
  const [programaId, setProgramaId] = useState(null)
  const disciplina = useDisciplina()

  async function cargar() {
    setLoading(true)
    setError(null)
    try {
      const [s, h, a, p] = await Promise.all([listarSedes(), listarHorarios(), listarAlumnosHorario(), listarProgramas()])
      setSedes(s)
      setHorarios(h)
      setAlumnos(a)
      setProgramas(p)
      const idProg = p.find((x) => x.codigo === disciplina.codigo)?.id_programa ?? p[0]?.id_programa ?? null
      setProgramaId(idProg)
      setSeleccion((prev) => {
        if (prev && h.some((t) => t.id_turno === prev && t.id_programa === idProg)) return prev
        return h.find((t) => t.activo && t.id_programa === idProg)?.id_turno || 'sin'
      })
    } catch (err) {
      setError(err.message || 'No se pudieron cargar los horarios.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { cargar() }, [disciplina.codigo])

  const visibles = useMemo(
    () => horarios.filter((h) => (mostrarInactivos || h.activo) && (!programaId || h.id_programa === programaId)),
    [horarios, mostrarInactivos, programaId],
  )

  function turnoEnPrograma(alumno) {
    const mat = (alumno.matriculas || []).find((m) => m.id_programa === programaId)
    return mat?.id_turno || null
  }

  const conteo = useMemo(() => {
    const map = { sin: 0 }
    for (const a of alumnos) {
      const key = turnoEnPrograma(a) || 'sin'
      if (key === 'sin' && !(a.matriculas || []).some((m) => m.id_programa === programaId)) continue
      map[key] = (map[key] || 0) + 1
    }
    return map
  }, [alumnos, programaId])

  const horarioSel = horarios.find((h) => h.id_turno === seleccion) || null

  const alumnosGrupo = useMemo(() => {
    const q = busqueda.toLowerCase().trim()
    return alumnos.filter((a) => {
      const turnoAlumno = turnoEnPrograma(a)
      const inscrito = (a.matriculas || []).some((m) => m.id_programa === programaId)
      const enGrupo = seleccion === 'sin' ? inscrito && !turnoAlumno : turnoAlumno === seleccion
      if (!enGrupo) return false
      if (!q) return true
      return [a.nombres, a.apellidos, a.codigo_alumno].filter(Boolean).join(' ').toLowerCase().includes(q)
    })
  }, [alumnos, seleccion, busqueda, programaId])

  const candidatos = useMemo(() => {
    const q = busqueda.toLowerCase().trim()
    if (!q || seleccion === 'sin') return []
    return alumnos.filter((a) => {
      if (turnoEnPrograma(a) === seleccion) return false
      return [a.nombres, a.apellidos, a.codigo_alumno].filter(Boolean).join(' ').toLowerCase().includes(q)
    }).slice(0, 8)
  }, [alumnos, seleccion, busqueda, programaId])

  function abrirNuevo() {
    setForm({ ...VACIO, id_sede: sedes[0]?.id_sede || 1, id_programa: programaId })
  }

  function abrirEditar(h) {
    const auto = nombreHorario({ dias: h.dias_array, horaInicio: h.hora_inicio, horaFin: h.hora_fin })
    setForm({
      id_turno: h.id_turno,
      id_programa: h.id_programa,
      id_sede: h.id_sede || 1,
      nombre: h.nombre || '',
      hora_inicio: horaCorta(h.hora_inicio),
      hora_fin: horaCorta(h.hora_fin),
      dias_array: Array.isArray(h.dias_array) ? h.dias_array : [],
      descripcion: h.descripcion || '',
      activo: h.activo !== false,
      nombreAuto: !h.nombre || h.nombre === auto,
    })
  }

  async function guardarHorario(e) {
    e.preventDefault()
    setGuardando(true)
    setError(null)
    try {
      const payload = {
        ...form,
        nombre: form.nombreAuto
          ? nombreHorario({ dias: form.dias_array, horaInicio: form.hora_inicio, horaFin: form.hora_fin })
          : form.nombre,
      }
      const saved = form.id_turno
        ? await actualizarHorario(form.id_turno, payload)
        : await crearHorario(payload)
      setForm(null)
      await cargar()
      setSeleccion(saved.id_turno)
    } catch (err) {
      setError(err.message || 'No se pudo guardar el horario.')
    } finally {
      setGuardando(false)
    }
  }

  async function toggleActivo(h) {
    const n = conteo[h.id_turno] || 0
    if (h.activo && n > 0) {
      const ok = window.confirm(`Este horario tiene ${n} alumno${n === 1 ? '' : 's'}. Si lo desactivas, deja de aparecer en asistencia y en el alta de alumnos. ¿Continuar?`)
      if (!ok) return
    }
    try {
      await setHorarioActivo(h.id_turno, !h.activo)
      await cargar()
    } catch (err) {
      setError(err.message || 'No se pudo cambiar el estado.')
    }
  }

  async function moverMarcados() {
    if (!marcados.length) return
    try {
      if (destino === '') {
        for (const id of marcados) await retirarDePrograma(id, programaId)
      } else {
        await asignarAlumnosAHorario(marcados, Number(destino))
        const destinoHorario = horarios.find((h) => h.id_turno === Number(destino))
        if (destinoHorario?.id_programa && destinoHorario.id_programa !== programaId) {
          for (const id of marcados) await retirarDePrograma(id, programaId)
        }
      }
      setMarcados([])
      setDestino('')
      await cargar()
    } catch (err) {
      setError(err.message || 'No se pudo mover a los alumnos.')
    }
  }

  async function asignarUno(idAlumno) {
    if (seleccion === 'sin') return
    try {
      await asignarAlumnosAHorario([idAlumno], seleccion)
      await cargar()
    } catch (err) {
      setError(err.message || 'No se pudo asignar el alumno.')
    }
  }

  function toggleMarca(id) {
    setMarcados((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const sede = sedes[0]

  return (
    <AdminLayout
      title={`Horarios · ${disciplina.nombre}`}
      subtitle={`Sede El Recreo · solo horarios de ${disciplina.nombre}. Asistencia y fichas usan estos grupos.`}
      actions={
        <button className="ios-btn ios-btn-primary" style={{ height: 38, padding: '0 16px', fontSize: 14 }} onClick={abrirNuevo}>
          Nuevo horario
        </button>
      }
    >
      <div style={{ maxWidth: 1180, margin: '0 auto' }}>
        {error && (
          <div className="academy-alert" style={{ marginBottom: 14, cursor: 'default' }}>{error}</div>
        )}

        {sede && (
          <div className="academy-card" style={{ marginBottom: 14, display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <p style={{ fontSize: 12, color: 'var(--academy-muted)', fontWeight: 600 }}>Escuela</p>
              <h2 style={{ fontSize: 18, fontWeight: 700 }}>{sede.nombre}</h2>
              <p style={{ fontSize: 13, color: 'var(--academy-muted)' }}>{[sede.direccion, sede.distrito].filter(Boolean).join(' · ') || '—'}</p>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--academy-muted)' }}>
              <input type="checkbox" checked={mostrarInactivos} onChange={(e) => setMostrarInactivos(e.target.checked)} />
              Ver horarios inactivos
            </label>
          </div>
        )}

        <div className="horario-layout">
          <div>
            {loading ? (
              <div className="academy-card"><SkeletonList rows={6} /></div>
            ) : (
              <div className="horario-grid">
                <button
                  type="button"
                  className={`horario-card ${seleccion === 'sin' ? 'active' : ''}`}
                  onClick={() => { setSeleccion('sin'); setMarcados([]) }}
                >
                  <strong>Sin horario</strong>
                  <span>{conteo.sin || 0} alumnos</span>
                </button>
                {visibles.map((h) => (
                  <button
                    key={h.id_turno}
                    type="button"
                    className={`horario-card ${seleccion === h.id_turno ? 'active' : ''} ${h.activo ? '' : 'off'}`}
                    onClick={() => { setSeleccion(h.id_turno); setMarcados([]) }}
                  >
                    <strong>{h.nombre}</strong>
                    <span>{etiquetaDias(h.dias_array)} · {rangoHorario(h.hora_inicio, h.hora_fin)}</span>
                    <em>{conteo[h.id_turno] || 0} alumnos{h.activo ? '' : ' · inactivo'}</em>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="academy-card horario-detalle">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
              <div>
                <p style={{ fontSize: 12, color: 'var(--academy-muted)', fontWeight: 600 }}>Grupo</p>
                <h3 style={{ fontSize: 18, fontWeight: 700 }}>
                  {seleccion === 'sin' ? 'Sin horario' : (horarioSel?.nombre || 'Horario')}
                </h3>
                {horarioSel && (
                  <p style={{ fontSize: 13, color: 'var(--academy-muted)' }}>
                    {etiquetaDias(horarioSel.dias_array)} · {rangoHorario(horarioSel.hora_inicio, horarioSel.hora_fin)}
                  </p>
                )}
              </div>
              {horarioSel && (
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="ios-btn ios-btn-ghost" style={{ height: 36 }} onClick={() => abrirEditar(horarioSel)}>Editar</button>
                  <button className="ios-btn ios-btn-ghost" style={{ height: 36 }} onClick={() => toggleActivo(horarioSel)}>
                    {horarioSel.activo ? 'Desactivar' : 'Activar'}
                  </button>
                </div>
              )}
            </div>

            <div className="ios-searchbar" style={{ marginBottom: 12 }}>
              <span className="ios-searchbar-icon material-symbols-rounded" style={{ fontSize: 18 }}>search</span>
              <input
                type="search"
                placeholder={seleccion === 'sin' ? 'Buscar alumno sin horario...' : 'Buscar en el grupo o para agregar...'}
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>

            {candidatos.length > 0 && (
              <div style={{ marginBottom: 12 }}>
                <p style={{ fontSize: 12, color: 'var(--academy-muted)', marginBottom: 6 }}>Agregar a este horario</p>
                {candidatos.map((a) => (
                  <button key={a.id_alumno} type="button" className="horario-alumno" onClick={() => asignarUno(a.id_alumno)}>
                    <span>{a.apellidos}, {a.nombres}</span>
                    <em>Agregar</em>
                  </button>
                ))}
              </div>
            )}

            {marcados.length > 0 && (
              <div className="horario-mover">
                <span>{marcados.length} seleccionado{marcados.length === 1 ? '' : 's'}</span>
                <select value={destino} onChange={(e) => setDestino(e.target.value)}>
                  <option value="">Sin horario</option>
                  {horarios.filter((h) => h.activo && h.id_programa === programaId).map((h) => (
                    <option key={h.id_turno} value={h.id_turno}>{h.nombre}</option>
                  ))}
                </select>
                <button className="ios-btn ios-btn-primary" style={{ height: 36 }} onClick={moverMarcados}>Mover</button>
              </div>
            )}

            {alumnosGrupo.length === 0 ? (
              <p style={{ fontSize: 14, color: 'var(--academy-muted)', padding: '18px 4px' }}>
                {busqueda ? 'No hay coincidencias en este grupo.' : 'Este grupo todavía no tiene alumnos.'}
              </p>
            ) : alumnosGrupo.map((a) => (
              <label key={a.id_alumno} className="horario-alumno">
                <input type="checkbox" checked={marcados.includes(a.id_alumno)} onChange={() => toggleMarca(a.id_alumno)} />
                <span>{a.apellidos}, {a.nombres}</span>
                <em>{a.codigo_alumno || a.estado}</em>
              </label>
            ))}
          </div>
        </div>
      </div>

      {form && (
        <div className="ios-sheet-overlay anim-fade-in" onClick={() => setForm(null)} style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
          <form className="ios-sheet anim-fade-up" onClick={(e) => e.stopPropagation()} onSubmit={guardarHorario} style={{ maxWidth: 560, borderRadius: 'var(--r-xl) var(--r-xl) 0 0', padding: '8px 20px 24px' }}>
            <div className="ios-sheet-handle" />
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>{form.id_turno ? 'Editar horario' : 'Nuevo horario'}</h2>
            <p style={{ fontSize: 13, color: 'var(--academy-muted)', marginBottom: 14 }}>
              Al guardar, el nombre y los días se actualizan en asistencia y en las fichas.
            </p>

            <p className="ios-form-section-title">Días</p>
            <p style={{ fontSize: 13, color: 'var(--academy-muted)', margin: '0 0 10px' }}>
              {form.dias_array.length} día{form.dias_array.length === 1 ? '' : 's'} por semana · elige libre o un atajo
            </p>
            <div className="horario-presets">
              {PRESETS_DIAS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`ios-chip ${form.dias_array.join() === p.dias.join() ? 'active' : ''}`}
                  onClick={() => setForm((f) => ({ ...f, dias_array: p.dias }))}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="horario-dias">
              {DIAS_HORARIO.map((d) => {
                const on = form.dias_array.includes(d.n)
                return (
                  <button
                    key={d.n}
                    type="button"
                    className={`horario-dia ${on ? 'on' : ''}`}
                    onClick={() => setForm((f) => ({
                      ...f,
                      dias_array: on ? f.dias_array.filter((n) => n !== d.n) : [...f.dias_array, d.n].sort((a, b) => a - b),
                    }))}
                  >
                    {d.corto}
                  </button>
                )
              })}
            </div>

            <div className="horario-horas">
              <label>
                Inicio
                <input type="time" value={form.hora_inicio} onChange={(e) => setForm((f) => ({ ...f, hora_inicio: e.target.value }))} required />
              </label>
              <label>
                Fin
                <input type="time" value={form.hora_fin} onChange={(e) => setForm((f) => ({ ...f, hora_fin: e.target.value }))} required />
              </label>
            </div>

            <label className="horario-check">
              <input type="checkbox" checked={form.nombreAuto} onChange={(e) => setForm((f) => ({ ...f, nombreAuto: e.target.checked }))} />
              Nombre automático
            </label>
            <input
              className="horario-nombre"
              value={form.nombreAuto ? nombreHorario({ dias: form.dias_array, horaInicio: form.hora_inicio, horaFin: form.hora_fin }) : form.nombre}
              onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value, nombreAuto: false }))}
              placeholder="Nombre del horario"
            />

            {sedes.length > 1 && (
              <select value={form.id_sede} onChange={(e) => setForm((f) => ({ ...f, id_sede: Number(e.target.value) }))} style={{ width: '100%', marginTop: 10 }}>
                {sedes.map((s) => <option key={s.id_sede} value={s.id_sede}>{s.nombre}</option>)}
              </select>
            )}

            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              <button type="button" className="ios-btn ios-btn-ghost" style={{ flex: 1, height: 44 }} onClick={() => setForm(null)}>Cancelar</button>
              <button type="submit" className="ios-btn ios-btn-primary" style={{ flex: 2, height: 44 }} disabled={guardando}>
                {guardando ? 'Guardando...' : 'Guardar horario'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminLayout>
  )
}
