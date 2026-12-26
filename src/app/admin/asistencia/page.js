'use client'
import { useEffect, useMemo, useState } from 'react'
import AdminLayout from '@/components/layout/AdminLayout'
import {
  listarTurnos,
  listarAsistenciaDeTurno,
  listarAsistenciaRangoTurno,
  listarAsistenciaDiaTodosLosTurnos,
  listarAsistenciaRangoTodosLosTurnos,
  marcarTodosPresentes,
  buscarAlumnosParaAsistencia,
  ESTADOS,
  turnoTieneSesionEsteDia,
  inicioSemanaLunesISO,
  finSemanaDomingoISO,
  rangoMesContainingISO,
} from '@/lib/services/asistencia.service'
import { marcarAsistenciaApi, quitarAsistenciaApi } from '@/lib/academia/asistencia-api'
import { formatFechaLarga, formatFecha, hoyISO, DIAS_SEMANA } from '@/lib/utils/format'
import BeltIcon from '@/components/ui/BeltIcon'
import { etiquetaCinturon } from '@/lib/academia/cinturon'
import AlumnoAvatar from '@/components/alumnos/AlumnoAvatar'
import { useDisciplina } from '@/lib/academia/useDisciplina'

const MODOS_VISTA = [
  { id: 'dia', label: 'Día' },
  { id: 'semana', label: 'Semana' },
  { id: 'mes', label: 'Mes' },
  { id: 'rango', label: 'Rango' },
]

function addDaysISO(iso, delta) {
  const [y, m, d] = iso.split('-').map(Number)
  const t = new Date(y, m - 1, d + delta)
  const yy = t.getFullYear()
  const mm = String(t.getMonth() + 1).padStart(2, '0')
  const dd = String(t.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

function diasDeTurno(turno) {
  if (Array.isArray(turno?.dias_array) && turno.dias_array.length) {
    return turno.dias_array
      .map((n) => DIAS_SEMANA.find((d) => d.id === n)?.corto)
      .filter(Boolean)
      .join('·')
  }
  return turno?.dias_semana || ''
}

function horario(turno) {
  if (!turno?.hora_inicio) return ''
  return `${turno.hora_inicio.slice(0, 5)}–${turno.hora_fin?.slice(0, 5) || ''}`
}

function simboloEstado(estado) {
  if (estado === ESTADOS.PRESENTE) return 'P'
  if (estado === ESTADOS.JUSTIFICADA) return 'J'
  if (estado === ESTADOS.RECUPERACION) return 'R'
  return 'A'
}

function colorCeldaRango(estado) {
  if (estado === ESTADOS.PRESENTE || estado === ESTADOS.RECUPERACION) return '#D1FAE5'
  if (estado === ESTADOS.JUSTIFICADA) return '#FEF3C7'
  return '#F3F4F6'
}

const VAL_TURNOS_TODOS = 'todos'

export default function AsistenciaPage() {
  const [turnos, setTurnos] = useState([])
  const [fecha, setFecha] = useState(() => hoyISO())
  const [fechaDesdeRango, setFechaDesdeRango] = useState(() => addDaysISO(hoyISO(), -7))
  const [fechaHastaRango, setFechaHastaRango] = useState(() => hoyISO())
  const [modoVista, setModoVista] = useState('dia')
  const [valorTurno, setValorTurno] = useState(VAL_TURNOS_TODOS)
  const disciplina = useDisciplina()
  const filtroPrograma = disciplina.codigo
  const turnosDisciplina = useMemo(
    () => turnos.filter((t) => t.programa?.codigo === filtroPrograma),
    [turnos, filtroPrograma],
  )

  /** @type {[{ turno:any, clase:any, filas:any[] }] | null} */
  const [bloquesDia, setBloquesDia] = useState(null)
  /** un solo turno (día) */
  const [claseSingle, setClaseSingle] = useState(null)
  const [filasSingle, setFilasSingle] = useState([])

  /** @type {Awaited<ReturnType<typeof listarAsistenciaRangoTurno>> | null} */
  const [matrizSingle, setMatrizSingle] = useState(null)
  /** todas las matrices rango por turno */
  const [matricesTodos, setMatricesTodos] = useState(null)

  const [loading, setLoading] = useState(true)
  const [savingKey, setSavingKey] = useState(null)
  const [toast, setToast] = useState('')
  const [initError, setInitError] = useState('')

  useEffect(() => {
    ;(async () => {
      setInitError('')
      try {
        const ts = await listarTurnos()
        setTurnos(ts)
      } catch (e) {
        console.error(e)
        const msg =
          typeof e.message === 'string' && /Supabase/i.test(e.message)
            ? e.message
            : 'No se pudieron cargar los turnos. Revisa tu conexión y variables Supabase.'
        setInitError(msg)
      }
    })()
  }, [])

  const idsTurnos = useMemo(() => {
    const n = valorTurno === VAL_TURNOS_TODOS ? null : Number(valorTurno)
    return { esTodos: valorTurno === VAL_TURNOS_TODOS, idTurno: n }
  }, [valorTurno])

  const periodoCalculado = useMemo(() => {
    if (modoVista === 'dia') return { desde: fecha, hasta: fecha }
    if (modoVista === 'semana') {
      const l = inicioSemanaLunesISO(fecha)
      return { desde: l, hasta: finSemanaDomingoISO(l) }
    }
    if (modoVista === 'mes') {
      const { desde, hasta } = rangoMesContainingISO(fecha)
      return { desde, hasta }
    }
    const d0 = fechaDesdeRango <= fechaHastaRango ? fechaDesdeRango : fechaHastaRango
    const d1 = fechaDesdeRango <= fechaHastaRango ? fechaHastaRango : fechaDesdeRango
    return { desde: d0, hasta: d1 }
  }, [modoVista, fecha, fechaDesdeRango, fechaHastaRango])

  useEffect(() => {
    cargar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnos.length, fecha, fechaDesdeRango, fechaHastaRango, modoVista, valorTurno, filtroPrograma])

  useEffect(() => {
    function alVolver() {
      if (document.visibilityState === 'visible') cargar({ silencioso: true })
    }
    window.addEventListener('focus', alVolver)
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      window.removeEventListener('focus', alVolver)
      document.removeEventListener('visibilitychange', alVolver)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnos.length, fecha, fechaDesdeRango, fechaHastaRango, modoVista, valorTurno, filtroPrograma])

  async function cargar({ silencioso = false } = {}) {
    if (!turnos.length) {
      setLoading(false)
      return
    }

    const { desde, hasta } = periodoCalculado
    if (!silencioso) {
      setLoading(true)
      setToast('')
      setBloquesDia(null)
      setMatrizSingle(null)
      setMatricesTodos(null)
      setClaseSingle(null)
      setFilasSingle([])
    }
    try {
      if (modoVista === 'dia') {
        if (idsTurnos.esTodos) {
          const bloques = await listarAsistenciaDiaTodosLosTurnos(fecha)
          setBloquesDia(bloques.filter((b) => b.turno?.programa?.codigo === filtroPrograma))
        } else {
          const sel = turnos.find((x) => x.id_turno === idsTurnos.idTurno)
          if (!sel || !turnoTieneSesionEsteDia(fecha, sel.dias_array)) {
            setClaseSingle(null)
            setFilasSingle([])
          } else {
            const { clase, filas } = await listarAsistenciaDeTurno({ idTurno: idsTurnos.idTurno, fecha })
            setClaseSingle(clase)
            setFilasSingle(filas)
          }
        }
      } else {
        if (idsTurnos.esTodos) {
          const mats = await listarAsistenciaRangoTodosLosTurnos({ fechaDesde: desde, fechaHasta: hasta })
          setMatricesTodos(mats.filter((b) => b.turno?.programa?.codigo === filtroPrograma))
        } else if (idsTurnos.idTurno) {
          const m = await listarAsistenciaRangoTurno({ idTurno: idsTurnos.idTurno, fechaDesde: desde, fechaHasta: hasta })
          setMatrizSingle(m)
        }
      }
    } catch (e) {
      console.error(e)
      setToast('Error al cargar: ' + e.message)
    } finally {
      setLoading(false)
    }
  }

  function mostrarToast(msg) {
    setToast(msg)
    setInitError('')
    setTimeout(() => setToast(''), 1600)
  }

  async function cambiarEstado(idAlumno, estado, idClase) {
    if (!idClase) return
    const key = `${idClase}-${idAlumno}`
    setSavingKey(key)

    const actualizarLista = (prev) =>
      prev.map((f) => (f.alumno.id_alumno === idAlumno ? { ...f, estado } : f))

    if (!idsTurnos.esTodos && modoVista === 'dia') setFilasSingle(actualizarLista)
    if (bloquesDia?.length && idsTurnos.esTodos) {
      setBloquesDia(
        bloquesDia.map((bl) =>
          bl.clase?.id_clase === idClase ? { ...bl, filas: actualizarLista(bl.filas || []) } : bl,
        ),
      )
    }
    const filaActual = (!idsTurnos.esTodos ? filasSingle : (bloquesDia || []).find((bl) => bl.clase?.id_clase === idClase)?.filas || [])
      .find((f) => f.alumno.id_alumno === idAlumno)
    const quitarVisita = estado === ESTADOS.AUSENTE && filaActual?.visita

    try {
      if (quitarVisita) {
        await quitarAsistenciaApi({ idClase, idAlumno })
        const sacar = (prev) => prev.filter((f) => f.alumno.id_alumno !== idAlumno)
        if (!idsTurnos.esTodos && modoVista === 'dia') setFilasSingle(sacar)
        if (bloquesDia?.length && idsTurnos.esTodos) {
          setBloquesDia(
            bloquesDia.map((bl) =>
              bl.clase?.id_clase === idClase ? { ...bl, filas: sacar(bl.filas || []) } : bl,
            ),
          )
        }
        mostrarToast('Quitado de la lista')
      } else {
        await marcarAsistenciaApi({ idClase, idAlumno, estado })
        mostrarToast('Guardado')
      }
    } catch (e) {
      console.error(e)
      mostrarToast('Error al guardar')
      cargar()
    } finally {
      setSavingKey(null)
    }
  }

  async function marcarTodosBloque(idClase, filas) {
    if (!filas?.length || !idClase) return
    const ids = filas.map((f) => f.alumno.id_alumno)
    try {
      await marcarTodosPresentes({ idClase, idsAlumnos: ids })

      const marcar = (lista) =>
        lista.map((f) => ({
          ...f,
          estado: ESTADOS.PRESENTE,
        }))

      if (!idsTurnos.esTodos && modoVista === 'dia') setFilasSingle((prev) => marcar(prev))
      if (bloquesDia?.length && idsTurnos.esTodos) {
        setBloquesDia(
          bloquesDia.map((bl) =>
            bl.clase?.id_clase === idClase ? { ...bl, filas: marcar(bl.filas || []) } : bl,
          ),
        )
      }
      mostrarToast(`${ids.length} marcados presentes`)
    } catch (e) {
      mostrarToast('Error: ' + e.message)
    }
  }

  const resumenFilasLocal = useMemo(() => {
    let filas =
      modoVista === 'dia'
        ? !idsTurnos.esTodos && claseSingle && filasSingle.length
          ? filasSingle
          : []
        : []
    const r = { total: filas.length, p: 0, a: 0, j: 0, rec: 0 }
    for (const f of filas) {
      if (f.estado === ESTADOS.PRESENTE) r.p++
      else if (f.estado === ESTADOS.JUSTIFICADA) r.j++
      else if (f.estado === ESTADOS.RECUPERACION) r.rec++
      else r.a++
    }
    const base = r.p + r.a + r.j
    return { ...r, pct: base > 0 ? Math.round((r.p / base) * 100) : 0 }
  }, [modoVista, idsTurnos.esTodos, claseSingle, filasSingle])

  const textoPeriodoLinea = useMemo(() => {
    const { desde, hasta } = periodoCalculado
    if (desde === hasta) return formatFechaLarga(desde)
    return `${formatFecha(desde)} → ${formatFecha(hasta)}`
  }, [periodoCalculado])

  function resumenDeMatriz(m) {
    if (!m?.matrix || !m?.alumnos?.length || !m?.fechasSesion?.length) return null
    let cel = 0
    let fal = 0
    let pr = 0
    let ju = 0
    let re = 0
    for (const { fecha: fiso } of m.fechasSesion) {
      const col = m.matrix.get(fiso)
      if (!col) continue
      for (const alum of m.alumnos) {
        const e = col.get(alum.id_alumno) ?? ESTADOS.AUSENTE
        cel++
        if (e === ESTADOS.AUSENTE) fal++
        else if (e === ESTADOS.PRESENTE) pr++
        else if (e === ESTADOS.JUSTIFICADA) ju++
        else if (e === ESTADOS.RECUPERACION) re++
      }
    }
    const base = fal + pr + ju
    return { celulas: cel, ausentes: fal, presentes: pr, justif: ju, recuper: re, pct: base > 0 ? Math.round(((pr + re) / base) * 100) : 0 }
  }

  const resumenRangoTodos = useMemo(() => {
    if (!matricesTodos?.length) return null
    let ac = {
      celulas: 0,
      ausentes: 0,
      presentes: 0,
      justif: 0,
      recuper: 0,
    }
    for (const bloc of matricesTodos) {
      const rs = resumenDeMatriz(bloc)
      if (!rs) continue
      ac.celulas += rs.celulas
      ac.ausentes += rs.ausentes
      ac.presentes += rs.presentes
      ac.justif += rs.justif
      ac.recuper += rs.recuper
    }
    const base = ac.ausentes + ac.presentes + ac.justif
    const pct = base > 0 ? Math.round(((ac.presentes + ac.recuper) / base) * 100) : 0
    return { ...ac, pct }
  }, [matricesTodos])

  const resumenRangoSingle = useMemo(() => resumenDeMatriz(matrizSingle), [matrizSingle])

  const diaValidoUnTurno =
    modoVista === 'dia' && !idsTurnos.esTodos
      ? turnoTieneSesionEsteDia(fecha, turnos.find((t) => t.id_turno === idsTurnos.idTurno)?.dias_array)
      : true

  return (
    <AdminLayout title={`Asistencia · ${disciplina.nombre}`} subtitle={`${textoPeriodoLinea.charAt(0).toUpperCase() + textoPeriodoLinea.slice(1)} · solo horarios de ${disciplina.nombre}`}>
      <div style={{ maxWidth: 1180, margin: '0 auto' }}>
        {(initError || toast) && (
          <div
            role="alert"
            style={{
              marginBottom: 14,
              padding: '11px 14px',
              borderRadius: 12,
              fontSize: 13,
              background: initError ? 'rgba(229,57,53,0.1)' : 'rgba(5,150,105,0.12)',
              border: initError ? '1px solid rgba(229,57,53,0.35)' : '1px solid rgba(5,150,105,0.35)',
              color: initError ? '#B71C1C' : '#065F46',
            }}
          >
            {initError || toast}
          </div>
        )}

        <p style={{ fontSize: 13, color: 'var(--academy-muted, var(--label3))', lineHeight: 1.4, marginBottom: 10 }}>
          Toca el círculo si vino. Un niño nuevo de este horario aparece solo. Si vino a recuperar, agrégalo en la clase.
        </p>

        <div className="ios-form-section" style={{ marginBottom: 14 }}>
          <div className="ios-form-row" style={{ alignItems: 'center' }}>
            <div style={{ flex: 1, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className={`ios-chip ${modoVista === 'dia' ? 'active' : ''}`} onClick={() => setModoVista('dia')}>
                Día
              </button>
              <button type="button" className={`ios-chip ${modoVista === 'semana' ? 'active' : ''}`} onClick={() => setModoVista('semana')}>
                Semana
              </button>
              <button type="button" className={`ios-chip ${modoVista === 'mes' ? 'active' : ''}`} onClick={() => setModoVista('mes')}>
                Mes
              </button>
              <button type="button" className={`ios-chip ${modoVista === 'rango' ? 'active' : ''}`} onClick={() => setModoVista('rango')}>
                Rango
              </button>
            </div>
          </div>
          {modoVista === 'rango' && (
            <>
              <div className="ios-form-row">
                <span className="ios-form-row-label">Desde</span>
                <input type="date" value={fechaDesdeRango} onChange={(e) => setFechaDesdeRango(e.target.value)} style={{ textAlign: 'right' }} />
              </div>
              <div className="ios-form-row">
                <span className="ios-form-row-label">Hasta</span>
                <input type="date" value={fechaHastaRango} onChange={(e) => setFechaHastaRango(e.target.value)} style={{ textAlign: 'right' }} />
              </div>
            </>
          )}
          {(modoVista === 'dia' || modoVista === 'semana' || modoVista === 'mes') && (
            <div className="ios-form-row">
              <span className="ios-form-row-label">{modoVista === 'dia' ? 'Día seleccionado' : 'Mes / semana desde'}</span>
              <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} style={{ textAlign: 'right' }} />
            </div>
          )}
          <div className="ios-form-row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="ios-chip" style={{ flexShrink: 0 }} onClick={() => setFecha(hoyISO())}>
              Ir a hoy
            </button>
            <button type="button" className="ios-chip" style={{ flexShrink: 0 }} onClick={() => cargar()}>
              Actualizar lista
            </button>
          </div>
        </div>

        <div className="ios-form-section" style={{ marginBottom: 16 }}>
          <div className="ios-form-row">
            <span className="ios-form-row-label">Horario · turno</span>
            <select
              value={valorTurno}
              onChange={(e) => setValorTurno(e.target.value === VAL_TURNOS_TODOS ? VAL_TURNOS_TODOS : e.target.value)}
              style={{
                flex: 1,
                textAlign: 'right',
                background: 'transparent',
                border: 'none',
                outline: 'none',
                fontSize: 15,
                color: 'var(--label)',
                fontFamily: 'inherit',
                minWidth: 0,
              }}
            >
              <option value={VAL_TURNOS_TODOS}>Todos los horarios de {disciplina.nombre}</option>
              {turnos.filter((t) => t.programa?.codigo === filtroPrograma).map((t) => (
                <option key={t.id_turno} value={String(t.id_turno)}>
                  {t.nombre} · {horario(t)} · {diasDeTurno(t)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {modoVista === 'dia' && !idsTurnos.esTodos && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8, marginBottom: 16 }}>
              <Stat label="Total" valor={diaValidoUnTurno ? resumenFilasLocal.total : '—'} color="var(--label)" />
              <Stat label="Presentes" valor={diaValidoUnTurno ? resumenFilasLocal.p : '—'} color="#059669" />
              <Stat label="Ausentes" valor={diaValidoUnTurno ? resumenFilasLocal.a : '—'} color="#6B7280" />
              <Stat label="Justif." valor={diaValidoUnTurno ? resumenFilasLocal.j : '—'} color="#F59E0B" />
              <Stat label="Recup." valor={diaValidoUnTurno ? resumenFilasLocal.rec : '—'} color="#3B82F6" />
            </div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 12, alignItems: 'center' }}>
              <span style={{ fontSize: 12, color: 'var(--label3)', fontWeight: 600 }}>
                {diaValidoUnTurno ? `${resumenFilasLocal.p + resumenFilasLocal.rec} de ${resumenFilasLocal.total} vinieron` : '—'}
              </span>
              <div style={{ flex: 1 }} />
              <button
                className="ios-chip"
                onClick={() => cargar()}
                disabled={loading}
              >
                Actualizar lista
              </button>
              <button
                className="ios-chip"
                onClick={() => claseSingle && marcarTodosBloque(claseSingle.id_clase, filasSingle)}
                disabled={!filasSingle.length || loading || !diaValidoUnTurno}
                style={{ background: '#059669', color: '#fff', fontWeight: 600 }}
              >
                Todos vinieron
              </button>
            </div>
          </>
        )}

        {(modoVista === 'semana' || modoVista === 'mes' || modoVista === 'rango') &&
          ((idsTurnos.esTodos ? resumenRangoTodos : resumenRangoSingle)?.celulas || 0) > 0 && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0,1fr))', gap: 8 }}>
                {(() => {
                  const r = idsTurnos.esTodos ? resumenRangoTodos : resumenRangoSingle
                  if (!r) return null
                  return (
                    <>
                      <Stat label="Celdas" valor={r.celulas} color="var(--label)" />
                      <Stat label="Ausentes · A" valor={r.ausentes} color="#6B7280" />
                      <Stat label="Presentes · P" valor={r.presentes} color="#059669" />
                      <Stat label="Justif. · J" valor={r.justif} color="#F59E0B" />
                      <Stat label="Recup. · R" valor={r.recuper} color="#3B82F6" />
                      <Stat label="Cubre sesión %" valor={`${r.pct}%`} color="#1F3864" />
                    </>
                  )
                })()}
              </div>
            </div>
          )}

        {/* evita doble estadística en día+todos */}
        {modoVista === 'dia' && idsTurnos.esTodos && bloquesDia?.length ? (
          <p style={{ fontSize: 12, color: 'var(--label3)', marginBottom: 12 }}>
            Clases de hoy. Pasa lista en cada horario.
          </p>
        ) : null}

        <div className="ios-form-section" style={{ padding: 0 }}>
          {loading ? (
            <div className="ios-empty">
              <div
                style={{
                  width: 28,
                  height: 28,
                  border: '2px solid var(--red)',
                  borderTopColor: 'transparent',
                  borderRadius: '50%',
                  margin: '0 auto 8px',
                  animation: 'spin 0.8s linear infinite',
                }}
              />
              Cargando…
            </div>
          ) : !turnosDisciplina.length ? (
            <div className="ios-empty">
              <span className="material-symbols-rounded ios-empty-icon">event_busy</span>
              <p>No hay horarios de {disciplina.nombre}. Créalos en Horarios de esta disciplina.</p>
            </div>
          ) : modoVista === 'dia' && idsTurnos.esTodos ? (
            !bloquesDia?.length ? (
              <div className="ios-empty">
                <span className="material-symbols-rounded ios-empty-icon">calendar_month</span>
                <p style={{ fontWeight: 600 }}>Ningún turno tiene sesión este día</p>
                <p style={{ fontSize: 13, marginTop: 6 }}>
                  Cambia la fecha · hoy corresponde a: <strong>{formatFechaLarga(hoyISO())}</strong>
                </p>
              </div>
            ) : (
              bloquesDia.map((bl) => (
                <BloqueDiaTurno
                  key={`${bl.turno?.id_turno}-${bl.clase?.id_clase}-${fecha}`}
                  mostrarCinta={disciplina.usaGrados}
                  bloque={bl}
                  savingKey={savingKey}
                  onEstado={(idAlum, est) => cambiarEstado(idAlum, est, bl.clase?.id_clase)}
                  onTodosPresentes={() => marcarTodosBloque(bl.clase?.id_clase, bl.filas)}
                  onAgregar={async (alumno, comoRecuperacion) => {
                    await cambiarEstado(
                      alumno.id_alumno,
                      comoRecuperacion ? ESTADOS.RECUPERACION : ESTADOS.PRESENTE,
                      bl.clase?.id_clase,
                    )
                    await cargar()
                  }}
                />
              ))
            )
          ) : modoVista === 'dia' && !idsTurnos.esTodos && !diaValidoUnTurno ? (
            <div className="ios-empty">
              <span className="material-symbols-rounded ios-empty-icon">calendar_month</span>
              <p style={{ fontWeight: 600 }}>Este día no corresponde a una sesión de este turno</p>
            </div>
          ) : modoVista === 'dia' && !filasSingle.length ? (
            <div className="ios-empty">
              <span className="material-symbols-rounded ios-empty-icon">groups</span>
              <p>No hay alumnos asignados a este turno</p>
            </div>
          ) : modoVista === 'dia' && idsTurnos.esTodos === false ? (
            <>
              <AgregarAlumnoClase
                idTurno={idsTurnos.idTurno}
                idsEnLista={filasSingle.map((f) => f.alumno.id_alumno)}
                onAgregar={async (alumno, comoRecuperacion) => {
                  await cambiarEstado(
                    alumno.id_alumno,
                    comoRecuperacion ? ESTADOS.RECUPERACION : ESTADOS.PRESENTE,
                    claseSingle?.id_clase,
                  )
                  await cargar()
                }}
              />
              {filasSingle.map((f) => (
                <FilaAsistencia
                  mostrarCinta={disciplina.usaGrados}
                  key={f.alumno.id_alumno}
                  fila={f}
                  saving={savingKey === `${claseSingle?.id_clase}-${f.alumno.id_alumno}`}
                  onEstado={(est) => cambiarEstado(f.alumno.id_alumno, est, claseSingle?.id_clase)}
                />
              ))}
            </>
          ) : idsTurnos.esTodos && matricesTodos?.length ? (
            matricesTodos.map((matBloc) => <TablaMatrizTurno key={`t-${matBloc.turno?.id_turno}-${matBloc.fechaDesde}`} bloc={matBloc} />)
          ) : !idsTurnos.esTodos && matrizSingle ? (
            <TablaMatrizTurno key={`one-${matrizSingle.turno?.id_turno}`} bloc={matrizSingle} />
          ) : modoVista !== 'dia' ? (
            <div className="ios-empty">
              <span className="material-symbols-rounded ios-empty-icon">event_busy</span>
              <p>No hay datos en ese período / turno</p>
            </div>
          ) : null}
        </div>

        {toast && !initError && <div className="ios-toast">{toast}</div>}
      </div>
      <style jsx>{`
        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </AdminLayout>
  )
}

function Stat({ label, valor, color }) {
  const vDisp = valor == null ? '—' : valor
  return (
    <div className="ios-form-section" style={{ padding: '10px 8px', textAlign: 'center', margin: 0 }}>
      <p style={{ fontSize: 22, fontWeight: 800, color, letterSpacing: -0.5 }}>{vDisp}</p>
      <p
        style={{
          fontSize: 10,
          color: 'var(--label3)',
          textTransform: 'uppercase',
          letterSpacing: 0.5,
          fontWeight: 700,
        }}
      >
        {label}
      </p>
    </div>
  )
}

function BloqueDiaTurno({ bloque, savingKey, onEstado, onTodosPresentes, onAgregar, mostrarCinta = true }) {
  const t = bloque.turno
  const filas = bloque.filas || []

  const res = useMemo(() => {
    const r = { total: filas.length, p: 0, a: 0, j: 0, rec: 0 }
    for (const f of filas) {
      if (f.estado === ESTADOS.PRESENTE) r.p++
      else if (f.estado === ESTADOS.JUSTIFICADA) r.j++
      else if (f.estado === ESTADOS.RECUPERACION) r.rec++
      else r.a++
    }
    const base = r.p + r.a + r.j
    return { ...r, pct: base > 0 ? Math.round((r.p / base) * 100) : 0 }
  }, [filas])

  return (
    <>
      <div
        style={{
          padding: '12px 14px',
          background: 'rgba(60,60,67,0.06)',
          borderBottom: '0.5px solid var(--separator)',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          alignItems: 'center',
        }}
      >
        <strong style={{ fontSize: 15 }}>{t?.nombre || 'Turno'}</strong>
        <span style={{ fontSize: 12, color: 'var(--label3)' }}>
          {horario(t)} · {diasDeTurno(t)}
        </span>
        <div style={{ flex: 1 }} />
        <span style={{ fontSize: 13, fontWeight: 700, color: res.p + res.rec === res.total && res.total > 0 ? '#059669' : '#dc2626' }}>
          {res.p + res.rec} de {res.total} vinieron
        </span>
        <button type="button" className="ios-chip" style={{ background: '#059669', color: '#fff', fontWeight: 600 }} onClick={onTodosPresentes}>
          Todos vinieron
        </button>
      </div>
      <AgregarAlumnoClase
        idTurno={t?.id_turno}
        idsEnLista={filas.map((f) => f.alumno.id_alumno)}
        onAgregar={onAgregar}
      />
      {filas.length === 0 ? (
        <div className="ios-empty">
          <p style={{ padding: '12px 16px', fontSize: 13 }}>Sin alumnos en este turno.</p>
        </div>
      ) : (
        filas.map((f) => (
          <FilaAsistencia
            mostrarCinta={mostrarCinta}
            key={f.alumno.id_alumno}
            fila={f}
            saving={savingKey === `${bloque.clase?.id_clase}-${f.alumno.id_alumno}`}
            onEstado={(est) => onEstado(f.alumno.id_alumno, est)}
          />
        ))
      )}
    </>
  )
}

function TablaMatrizTurno({ bloc }) {
  const keyBase = `${bloc.turno?.id_turno}-${bloc.fechaDesde}-${bloc.fechaHasta}`
  return (
    <div style={{ marginBottom: 18 }}>
      <div
        style={{
          padding: '10px 14px',
          borderBottom: '0.5px solid var(--separator)',
          fontWeight: 700,
          fontSize: 14,
          background: 'rgba(60,60,67,0.05)',
        }}
      >
        {bloc.turno?.nombre || 'Turno'}{' '}
        <span style={{ fontWeight: 500, fontSize: 12, color: 'var(--label3)', marginLeft: 8 }}>
          {horario(bloc.turno)} · {diasDeTurno(bloc.turno)}
        </span>
      </div>
      {!bloc.fechasSesion?.length ? (
        <p style={{ padding: 16, fontSize: 13, color: 'var(--label3)' }}>Este turno no tiene sesiones en el período (según agenda).</p>
      ) : !bloc.alumnos?.length ? (
        <p style={{ padding: 16, fontSize: 13 }}>Sin alumnos asignados a este turno.</p>
      ) : (
        <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <table style={{ borderCollapse: 'collapse', fontSize: 12, width: '100%', minWidth: 480 }}>
            <thead>
              <tr>
                <th
                  style={{
                    padding: '8px 10px',
                    textAlign: 'left',
                    position: 'sticky',
                    left: 0,
                    background: '#fff',
                    zIndex: 2,
                    boxShadow: '1px 0 0 var(--separator)',
                  }}
                >
                  Alumno
                </th>
                {bloc.fechasSesion.map(({ fecha: fiso, clase: cl }) => (
                  <th key={fiso} title={cl ? '' : 'Sin clase registrada aún'} style={{ padding: '6px 4px', minWidth: 44 }}>
                    <div style={{ fontWeight: 800, letterSpacing: -0.2 }}>{String(fiso).slice(8, 10)}</div>
                    <div style={{ fontSize: 9, color: 'var(--label3)', marginTop: 2 }}>{!cl ? '−' : '✓'}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bloc.alumnos.map((alumno, ix) => (
                <tr key={`${keyBase}-a-${alumno.id_alumno}`}>
                  <td
                    style={{
                      padding: '6px 10px',
                      position: 'sticky',
                      left: 0,
                      background: '#fff',
                      zIndex: 1,
                      boxShadow: '1px 0 0 var(--separator)',
                      maxWidth: 180,
                      borderBottom: '0.5px solid var(--separator)',
                    }}
                  >
                    <div className="ios-hstack" style={{ gap: 8 }}>
                      <span style={{ color: 'var(--label3)', fontSize: 11, width: 16 }}>{ix + 1}</span>
                      <span className="truncate-1" style={{ fontWeight: 600, fontSize: 13 }}>
                        {alumno.apellidos}, {alumno.nombres}
                      </span>
                    </div>
                  </td>
                  {bloc.fechasSesion.map(({ fecha: fiso }) => {
                    const estado = bloc.matrix.get(fiso)?.get(alumno.id_alumno) ?? ESTADOS.AUSENTE
                    return (
                      <td
                        key={fiso + '-' + alumno.id_alumno}
                        style={{
                          textAlign: 'center',
                          fontWeight: 800,
                          borderBottom: '0.5px solid var(--separator)',
                          padding: 4,
                          background: colorCeldaRango(estado),
                          color: estado === ESTADOS.AUSENTE ? '#4B5563' : '#111827',
                        }}
                        title={String(estado).replace(/_/g, ' ')}
                      >
                        {simboloEstado(estado)}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function FilaAsistencia({ fila, saving, onEstado, mostrarCinta = true }) {
  const a = fila.alumno
  const grado = mostrarCinta ? a.grado : null
  const vino = fila.estado === ESTADOS.PRESENTE || fila.estado === ESTADOS.RECUPERACION
  const nombre = `${a.nombres || ''} ${a.apellidos || ''}`.trim()
  return (
    <div className="academy-asistencia-row">
      <AlumnoAvatar alumno={a} />
      <div style={{ minWidth: 0 }}>
        <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--label)', lineHeight: 1.25 }}>
          {nombre}
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
          {mostrarCinta ? (
            grado ? (
            <span className="academy-belt-inline">
              <BeltIcon grado={grado} size={36} title={etiquetaCinturon(grado)} />
              <span>{etiquetaCinturon(grado)}</span>
            </span>
          ) : (
            <span style={{ fontSize: 11, color: 'var(--label3)' }}>Sin cinta</span>
          )
          ) : null}
          {fila.visita || fila.estado === ESTADOS.RECUPERACION ? (
            <span style={{ fontSize: 11, fontWeight: 700, color: '#1d4ed8' }}>Recuperación</span>
          ) : null}
          {fila.estado === ESTADOS.JUSTIFICADA ? (
            <span style={{ fontSize: 11, fontWeight: 700, color: '#b45309' }}>Justificada</span>
          ) : null}
          {a.estado === 'prueba' ? (
            <span style={{ fontSize: 11, fontWeight: 700, color: '#8A5700' }}>Prueba</span>
          ) : null}
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
          <button
            type="button"
            className="ios-chip"
            disabled={saving}
            onClick={() => onEstado(fila.estado === ESTADOS.JUSTIFICADA ? ESTADOS.AUSENTE : ESTADOS.JUSTIFICADA)}
            style={{ height: 26, fontSize: 11, padding: '0 8px' }}
          >
            Justificar
          </button>
          {!fila.visita ? (
            <button
              type="button"
              className="ios-chip"
              disabled={saving}
              onClick={() => onEstado(fila.estado === ESTADOS.RECUPERACION ? ESTADOS.PRESENTE : ESTADOS.RECUPERACION)}
              style={{ height: 26, fontSize: 11, padding: '0 8px' }}
            >
              Recuperó
            </button>
          ) : (
            <button
              type="button"
              className="ios-chip"
              disabled={saving}
              onClick={() => onEstado(ESTADOS.AUSENTE)}
              style={{ height: 26, fontSize: 11, padding: '0 8px' }}
            >
              Quitar
            </button>
          )}
        </div>
      </div>
      <button
        type="button"
        aria-label={vino ? 'Quitar asistencia' : 'Marcar que vino'}
        disabled={saving}
        onClick={() => onEstado(vino ? ESTADOS.AUSENTE : ESTADOS.PRESENTE)}
        style={{
          width: 40,
          height: 40,
          borderRadius: 999,
          border: vino ? 'none' : '2px solid #cbd5e1',
          background: vino ? '#16a34a' : '#fff',
          color: '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: saving ? 'wait' : 'pointer',
          flexShrink: 0,
          opacity: saving ? 0.5 : 1,
        }}
      >
        {vino ? <span className="material-symbols-rounded" style={{ fontSize: 22 }}>check</span> : null}
      </button>
    </div>
  )
}

function AgregarAlumnoClase({ idTurno, idsEnLista, onAgregar }) {
  const [abierto, setAbierto] = useState(false)
  const [q, setQ] = useState('')
  const [hits, setHits] = useState([])
  const [buscando, setBuscando] = useState(false)
  const idsKey = (idsEnLista || []).join(',')

  const puedeBuscar = abierto && q.trim().length >= 2

  useEffect(() => {
    if (!puedeBuscar) return undefined
    let cancelled = false
    const ids = new Set(idsKey ? idsKey.split(',').map(Number) : [])
    const t = setTimeout(() => {
      setBuscando(true)
      buscarAlumnosParaAsistencia(q).then((rows) => {
        if (!cancelled) setHits((rows || []).filter((a) => !ids.has(a.id_alumno)))
      }).catch(() => {
        if (!cancelled) setHits([])
      }).finally(() => {
        if (!cancelled) setBuscando(false)
      })
    }, 200)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [puedeBuscar, q, idsKey])

  return (
    <div style={{ padding: '10px 14px', borderBottom: '0.5px solid var(--separator)' }}>
      {!abierto ? (
        <button type="button" className="ios-chip" onClick={() => setAbierto(true)}>
          + Agregar alumno
        </button>
      ) : (
        <div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar por nombre o código"
              style={{ flex: 1, height: 36, borderRadius: 10, border: '1px solid var(--separator)', padding: '0 10px' }}
            />
            <button type="button" className="ios-chip" onClick={() => { setAbierto(false); setQ('') }}>Cerrar</button>
          </div>
          <p style={{ fontSize: 12, color: 'var(--label3)', marginTop: 6 }}>
            Búscalo por nombre. Si es de otro horario, queda como recuperación.
          </p>
          {puedeBuscar && buscando ? <p style={{ fontSize: 12, marginTop: 8 }}>Buscando…</p> : null}
          {(puedeBuscar ? hits : []).map((a) => {
            const otroTurno = a.id_turno && Number(a.id_turno) !== Number(idTurno)
            return (
              <button
                key={a.id_alumno}
                type="button"
                onClick={() => onAgregar?.(a, otroTurno || !a.id_turno)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                  padding: '8px 0', border: 'none', borderTop: '0.5px solid var(--separator)',
                  background: 'transparent', cursor: 'pointer', textAlign: 'left',
                }}
              >
                <AlumnoAvatar alumno={a} size="sm" />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 13, fontWeight: 600 }}>{a.apellidos}, {a.nombres}</span>
                  <span style={{ fontSize: 11, color: 'var(--label3)' }}>
                    {otroTurno ? `Recuperación · ${a.turno?.nombre || 'otro turno'}` : (a.turno?.nombre || 'Sin turno')}
                  </span>
                </span>
                {a.grado ? (
                  <span className="academy-belt-inline">
                    <BeltIcon grado={a.grado} size={32} title={etiquetaCinturon(a.grado)} />
                    <span>{etiquetaCinturon(a.grado)}</span>
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
