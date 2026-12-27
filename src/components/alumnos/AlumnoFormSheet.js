'use client'
import { useEffect, useState } from 'react'
import {
  crearAlumno,
  actualizarAlumno,
  guardarApoderadoParaAlumno,
  obtenerAlumnoPorDni,
  apoderadoPorDni,
  rellenarFormularioDesdeAlumno,
} from '@/lib/services/alumno.service'
import AlumnoFotoEditor from '@/components/alumnos/AlumnoFotoEditor'
import CinturonPicker from '@/components/alumnos/CinturonPicker'
import { subirFotoAlumno } from '@/lib/academia/foto-alumno-client'
import { etiquetaDias, rangoHorario } from '@/lib/academia/horario'
import { inscribirEnPrograma, retirarDePrograma } from '@/lib/services/programa.service'
import { leerDisciplinaActiva } from '@/lib/academia/disciplina'

const TABS = [
  { id: 'alumno',       label: 'Alumno',       icon: 'person' },
  { id: 'disciplinas',  label: 'Disciplinas',  icon: 'sports_martial_arts' },
  { id: 'academico',    label: 'Académico',    icon: 'school' },
  { id: 'apoderado',    label: 'Apoderado',    icon: 'family_restroom' },
  { id: 'medico',       label: 'Médico',       icon: 'medical_information' },
]

function filasInscripcionIniciales(alumnoExistente, programas) {
  const activas = (alumnoExistente?.matriculas || []).filter((m) => m && m.activo !== false)
  if (activas.length) {
    return activas.map((m, i) => ({
      key: `m-${m.id_matricula ?? i}`,
      id_programa: String(m.id_programa || ''),
      id_plan: m.id_plan != null ? String(m.id_plan) : '',
      id_turno: m.id_turno != null ? String(m.id_turno) : '',
      monto: m.monto_mensualidad != null && m.monto_mensualidad !== '' ? String(m.monto_mensualidad) : '',
    }))
  }
  const codigo = typeof window !== 'undefined' ? leerDisciplinaActiva() : 'taekwondo'
  const prog =
    programas.find((p) => p.codigo === codigo)
    || programas.find((p) => p.codigo === 'taekwondo')
    || programas[0]
  if (alumnoExistente && (alumnoExistente.id_plan || alumnoExistente.id_turno)) {
    return [{
      key: 'legacy',
      id_programa: String(
        alumnoExistente.turno?.id_programa || alumnoExistente.plan?.id_programa || prog?.id_programa || '',
      ),
      id_plan: alumnoExistente.id_plan != null ? String(alumnoExistente.id_plan) : '',
      id_turno: alumnoExistente.id_turno != null ? String(alumnoExistente.id_turno) : '',
      monto:
        alumnoExistente.monto_mensualidad != null && alumnoExistente.monto_mensualidad !== ''
          ? String(alumnoExistente.monto_mensualidad)
          : '',
    }]
  }
  return prog
    ? [{ key: 'new-0', id_programa: String(prog.id_programa), id_plan: '', id_turno: '', monto: '' }]
    : []
}

const SEXO = [{ v: 'M', l: 'Masculino' }, { v: 'F', l: 'Femenino' }]
const TIPO_SANGRE = ['O+','O-','A+','A-','B+','B-','AB+','AB-']
const RELACION = ['Padre','Madre','Abuelo/a','Tío/a','Hermano/a','Tutor legal','Otro']

export default function AlumnoFormSheet({
  alumnoExistente = null,
  planes = [], turnos = [], grados = [], programas = [],
  onClose,
  onSaved,
}) {
  const editando = !!alumnoExistente
  const [tab, setTab] = useState('alumno')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [fotoAlumno, setFotoAlumno] = useState(alumnoExistente?.foto_url || null)
  const [fotoPendiente, setFotoPendiente] = useState(null)
  const [fotoPreview, setFotoPreview] = useState(null)
  const [inscripciones, setInscripciones] = useState(() => filasInscripcionIniciales(alumnoExistente, programas))
  const [alumnoVinculado, setAlumnoVinculado] = useState(null)
  const [dniSinFicha, setDniSinFicha] = useState(false)
  const [buscandoDni, setBuscandoDni] = useState(false)

  const [form, setForm] = useState(() => ({
    // Alumno
    nombres: alumnoExistente?.nombres || '',
    apellidos: alumnoExistente?.apellidos || '',
    dni: alumnoExistente?.dni || '',
    fecha_nacimiento: alumnoExistente?.fecha_nacimiento || '',
    sexo: alumnoExistente?.sexo || 'M',
    telefono: alumnoExistente?.telefono || '',
    correo: alumnoExistente?.correo || '',
    direccion: alumnoExistente?.direccion || '',
    estado: alumnoExistente?.estado || 'activo',
    fecha_ingreso: alumnoExistente?.fecha_ingreso || new Date().toISOString().slice(0, 10),
    // Académico
    id_grado_actual: alumnoExistente?.id_grado_actual || '',
    // Apoderado
    apo_nombres: alumnoExistente?.apoderado?.nombres || '',
    apo_apellidos: alumnoExistente?.apoderado?.apellidos || '',
    apo_dni: alumnoExistente?.apoderado?.dni || '',
    apo_telefono: alumnoExistente?.apoderado?.telefono || '',
    apo_correo: alumnoExistente?.apoderado?.correo || '',
    apo_relacion: alumnoExistente?.apoderado?.relacion || 'Padre',
    // Médico
    tipo_sangre: alumnoExistente?.tipo_sangre || '',
    alergias: alumnoExistente?.alergias || '',
    condicion_medica: alumnoExistente?.condicion_medica || '',
    seguro_medico: alumnoExistente?.seguro_medico || '',
    contacto_emergencia_nombre: alumnoExistente?.contacto_emergencia_nombre || '',
    contacto_emergencia_telefono: alumnoExistente?.contacto_emergencia_telefono || '',
    observaciones: alumnoExistente?.observaciones || '',
  }))

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }))

  useEffect(() => {
    if (editando || !grados?.length) return
    setForm(p => {
      if ((p.estado || '') === 'prueba') return p
      if (p.id_grado_actual !== '' && p.id_grado_actual != null) return p
      const id = grados[0]?.id_grado
      if (id == null) return p
      return { ...p, id_grado_actual: String(id) }
    })
  }, [editando, grados, form.estado])

  useEffect(() => {
    if (editando || inscripciones.length || !programas.length) return
    setInscripciones(filasInscripcionIniciales(null, programas))
  }, [editando, inscripciones.length, programas])

  function actualizarInscripcion(key, patch) {
    setInscripciones((lista) => lista.map((f) => (f.key === key ? { ...f, ...patch } : f)))
  }

  function agregarDisciplina() {
    const usados = new Set(inscripciones.map((f) => String(f.id_programa)).filter(Boolean))
    const libre = programas.find((p) => !usados.has(String(p.id_programa)))
    if (!libre) return
    setInscripciones((lista) => [
      ...lista,
      {
        key: `new-${Date.now()}`,
        id_programa: String(libre.id_programa),
        id_plan: '',
        id_turno: '',
        monto: '',
      },
    ])
  }

  async function quitarDisciplina(fila) {
    if (inscripciones.length <= 1) {
      setError('Debe quedar al menos una disciplina o usa estado Retirado.')
      setTab('disciplinas')
      return
    }
    if (editando && fila.id_programa) {
      try {
        await retirarDePrograma(alumnoExistente.id_alumno, Number(fila.id_programa))
      } catch (err) {
        setError(err.message || 'No se pudo quitar la disciplina')
        return
      }
    }
    setInscripciones((lista) => lista.filter((x) => x.key !== fila.key))
  }

  function programaDeFila(fila) {
    return programas.find((p) => String(p.id_programa) === String(fila.id_programa))
  }

  const idAlumnoObjetivo = editando ? alumnoExistente?.id_alumno : alumnoVinculado?.id_alumno

  async function buscarAlumnoPorDni() {
    const dniLimpio = String(form.dni || '').replace(/\D/g, '')
    if (dniLimpio.length < 6) {
      setError('Escribe el DNI del alumno (mínimo 6 dígitos) y pulsa Buscar.')
      setTab('alumno')
      return
    }
    setBuscandoDni(true)
    setError(null)
    try {
      const full = await obtenerAlumnoPorDni(dniLimpio)
      if (!full) {
        setAlumnoVinculado(null)
        setDniSinFicha(true)
        setForm((p) => ({ ...p, dni: dniLimpio }))
        return
      }
      setDniSinFicha(false)
      setAlumnoVinculado(full)
      setForm((p) => ({ ...p, ...rellenarFormularioDesdeAlumno(full) }))
      setFotoAlumno(full.foto_url || null)
      setInscripciones(() => {
        const base = filasInscripcionIniciales(full, programas)
        const codigo = leerDisciplinaActiva()
        const prog = programas.find((p) => p.codigo === codigo)
        if (prog && !base.some((f) => String(f.id_programa) === String(prog.id_programa))) {
          base.push({
            key: `new-${Date.now()}`,
            id_programa: String(prog.id_programa),
            id_plan: '',
            id_turno: '',
            monto: '',
          })
        }
        return base
      })
      setTab('disciplinas')
    } catch (err) {
      setError(err.message || 'No se pudo buscar por DNI')
    } finally {
      setBuscandoDni(false)
    }
  }

  async function buscarApoderadoPorDni() {
    const apoDni = String(form.apo_dni || '').replace(/\D/g, '')
    if (apoDni.length < 6) return
    try {
      const apo = await apoderadoPorDni(apoDni)
      if (!apo) return
      setForm((p) => ({
        ...p,
        apo_nombres: apo.nombres || p.apo_nombres,
        apo_apellidos: apo.apellidos || p.apo_apellidos,
        apo_telefono: apo.telefono || p.apo_telefono,
        apo_correo: apo.correo || p.apo_correo,
        apo_relacion: apo.relacion || p.apo_relacion,
      }))
    } catch {
      /* ignore */
    }
  }

  async function handleSubmit(e) {
    e?.preventDefault()
    setError(null)
    if (!form.nombres.trim() || !form.apellidos.trim()) {
      setTab('alumno'); setError('Nombres y apellidos son obligatorios')
      return
    }
    const dniLimpio = String(form.dni || '').replace(/\D/g, '')
    if (dniLimpio.length < 6) {
      setTab('alumno')
      setError('El DNI del alumno es obligatorio (identificador único, mínimo 6 dígitos).')
      return
    }
    const filasValidas = inscripciones.filter((f) => f.id_programa)
    if (!filasValidas.length && form.estado !== 'retirado') {
      setTab('disciplinas')
      setError('Agrega al menos una disciplina (Taekwondo, MMA, etc.).')
      return
    }
    setSaving(true)
    try {
      const filaTkd = filasValidas.find((f) => programaDeFila(f)?.codigo === 'taekwondo')
      const alumno = {
        nombres: form.nombres.trim(),
        apellidos: form.apellidos.trim(),
        dni: dniLimpio,
        fecha_nacimiento: form.fecha_nacimiento || null,
        sexo: form.sexo || null,
        telefono: form.telefono?.trim() || null,
        correo: form.correo?.trim() || null,
        direccion: form.direccion?.trim() || null,
        estado: form.estado || 'prueba',
        fecha_ingreso: form.fecha_ingreso || null,
        id_plan: filaTkd?.id_plan || filasValidas[0]?.id_plan || null,
        id_turno: filaTkd?.id_turno || filasValidas[0]?.id_turno || null,
        id_grado_actual: form.estado === 'prueba' ? null : (form.id_grado_actual ? Number(form.id_grado_actual) : null),
        tipo_sangre: form.tipo_sangre || null,
        alergias: form.alergias?.trim() || null,
        condicion_medica: form.condicion_medica?.trim() || null,
        seguro_medico: form.seguro_medico?.trim() || null,
        contacto_emergencia_nombre: form.contacto_emergencia_nombre?.trim() || null,
        contacto_emergencia_telefono: form.contacto_emergencia_telefono?.trim() || null,
        observaciones: form.observaciones?.trim() || null,
      }
      if (form.apo_nombres?.trim()) {
        const apoDni = String(form.apo_dni || '').replace(/\D/g, '')
        if (apoDni.length < 6) {
          setTab('apoderado')
          setError('Si registras apoderado, su DNI es obligatorio (identificador único).')
          setSaving(false)
          return
        }
      }

      const apoderado = form.apo_nombres?.trim() ? {
        nombres: form.apo_nombres.trim(),
        apellidos: form.apo_apellidos?.trim() || '',
        dni: String(form.apo_dni || '').replace(/\D/g, ''),
        telefono: form.apo_telefono?.trim() || null,
        correo: form.apo_correo?.trim() || null,
        relacion: form.apo_relacion || null,
      } : null

      const tieneTkd = filasValidas.some((f) => programaDeFila(f)?.usa_grados !== false && programaDeFila(f)?.codigo === 'taekwondo')
      const usaGradosAlguno = filasValidas.some((f) => programaDeFila(f)?.usa_grados !== false)
      if (!usaGradosAlguno && !tieneTkd) alumno.id_grado_actual = null

      async function aplicarInscripciones(idAlumno) {
        for (const fila of filasValidas) {
          const prog = programaDeFila(fila)
          if (!prog) continue
          const monto =
            fila.monto === '' || fila.monto == null ? null : Number(fila.monto)
          await inscribirEnPrograma({
            idAlumno,
            idPrograma: prog.id_programa,
            idTurno: fila.id_turno || null,
            idPlan: fila.id_plan || null,
            monto,
            estado: alumno.estado,
          })
        }
      }

      if (idAlumnoObjetivo) {
        const idApo =
          editando
            ? alumnoExistente.id_apoderado
            : alumnoVinculado?.id_apoderado
        await actualizarAlumno(idAlumnoObjetivo, alumno)
        await aplicarInscripciones(idAlumnoObjetivo)
        if (apoderado) {
          await guardarApoderadoParaAlumno(idAlumnoObjetivo, apoderado, idApo || null)
        }
      } else {
        const creado = await crearAlumno({ alumno, apoderado })
        if (creado?.id_alumno) {
          await aplicarInscripciones(creado.id_alumno)
        }
        if (fotoPendiente && creado?.id_alumno) {
          await subirFotoAlumno(creado.id_alumno, fotoPendiente)
        }
      }
      onSaved?.()
    } catch (err) {
      console.error(err)
      setError(err.message || 'Error al guardar')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="ios-sheet-overlay anim-fade-in" onClick={onClose}
      style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div
        className="ios-sheet anim-fade-up"
        onClick={e => e.stopPropagation()}
        style={{ maxWidth: 640, borderRadius: 'var(--r-xl) var(--r-xl) 0 0' }}>
        <div className="ios-sheet-handle" />

        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '0 20px 12px', borderBottom: '0.5px solid var(--separator)',
        }}>
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 700, letterSpacing: -0.4 }}>
              {editando ? 'Editar alumno' : alumnoVinculado ? 'Inscribir en otra disciplina' : 'Nuevo alumno'}
            </h2>
            <p style={{ fontSize: 12, color: 'var(--label3)', marginTop: 2 }}>
              {editando || alumnoVinculado
                ? `${form.apellidos} ${form.nombres}`.trim()
                : 'Busca por DNI si ya está en la academia'}
            </p>
          </div>
          <button onClick={onClose} style={{
            width: 34, height: 34, borderRadius: 10,
            background: 'rgba(60,60,67,0.08)', border: 'none',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', flexShrink: 0,
          }}>
            <span className="material-symbols-rounded" style={{ fontSize: 20, color: 'var(--label2)' }}>close</span>
          </button>
        </div>

        {/* Tabs */}
        <div style={{ padding: '12px 16px 0', display: 'flex', gap: 8, overflowX: 'auto' }}>
          {TABS.map(t => (
            <button key={t.id}
              onClick={() => setTab(t.id)}
              className={`ios-chip ${tab === t.id ? 'active' : ''}`}>
              <span className="material-symbols-rounded" style={{ fontSize: 15 }}>{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>

        {/* Error bar */}
        {error && (
          <div style={{
            margin: '12px 16px 0', padding: '10px 14px',
            background: 'rgba(229,57,53,0.08)', border: '0.5px solid rgba(229,57,53,0.3)',
            borderRadius: 10, fontSize: 13, color: 'var(--red-dark)',
          }}>
            <span className="material-symbols-rounded" style={{ fontSize: 15, verticalAlign: 'text-bottom', marginRight: 4 }}>error</span>
            {error}
          </div>
        )}

        {/* Body */}
        <form onSubmit={handleSubmit}>
          <div style={{ padding: '14px 16px 100px' }}>
            {tab === 'alumno' && (
              <>
              <Section titulo="Foto">
                <div style={{ padding: '12px 14px' }}>
                  <AlumnoFotoEditor
                    alumno={editando ? { ...alumnoExistente, foto_url: fotoAlumno } : { nombres: form.nombres, apellidos: form.apellidos }}
                    pendingFile={fotoPendiente}
                    pendingPreview={fotoPreview}
                    onPendingChange={({ file, preview }) => {
                      setFotoPendiente(file)
                      setFotoPreview(preview)
                    }}
                    onChanged={(url) => setFotoAlumno(url)}
                  />
                </div>
              </Section>
              <Section titulo="Buscar por DNI">
                <p style={{ fontSize: 12, color: 'var(--label3)', padding: '8px 16px 0', lineHeight: 1.45 }}>
                  Si el niño ya existe (otra disciplina), busca aquí y solo agrega el taller. El apoderado puede tener varios hijos con su mismo DNI en la pestaña Apoderado.
                </p>
                <div style={{ display: 'flex', gap: 8, padding: '10px 16px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    value={form.dni}
                    onChange={(e) => {
                      set('dni', e.target.value)
                      setAlumnoVinculado(null)
                      setDniSinFicha(false)
                    }}
                    inputMode="numeric"
                    maxLength={15}
                    placeholder="DNI del alumno"
                    style={{ flex: '1 1 160px', height: 40, borderRadius: 10, border: '1px solid var(--separator)', padding: '0 10px' }}
                  />
                  <button
                    type="button"
                    className="ios-btn ios-btn-primary"
                    style={{ height: 40, padding: '0 14px' }}
                    disabled={buscandoDni}
                    onClick={buscarAlumnoPorDni}
                  >
                    {buscandoDni ? 'Buscando…' : 'Buscar'}
                  </button>
                </div>
                {alumnoVinculado ? (
                  <p style={{ fontSize: 12, color: '#15803d', fontWeight: 600, padding: '0 16px 10px' }}>
                    Ficha encontrada — ve a Disciplinas y guarda.
                  </p>
                ) : null}
                {dniSinFicha ? (
                  <p style={{ fontSize: 12, color: 'var(--label2)', padding: '0 16px 10px' }}>
                    No hay alumno con ese DNI. Completa los datos para un registro nuevo.
                  </p>
                ) : null}
              </Section>
              <Section titulo="Datos personales">
                <Row label="Nombres *"><input value={form.nombres} onChange={e => set('nombres', e.target.value)} required autoFocus /></Row>
                <Row label="Apellidos *"><input value={form.apellidos} onChange={e => set('apellidos', e.target.value)} required /></Row>
                <Row label="Fecha nac."><input type="date" value={form.fecha_nacimiento} onChange={e => set('fecha_nacimiento', e.target.value)} /></Row>
                <Row label="Sexo">
                  <select value={form.sexo} onChange={e => set('sexo', e.target.value)}>
                    {SEXO.map(s => <option key={s.v} value={s.v}>{s.l}</option>)}
                  </select>
                </Row>
                <Row label="Teléfono"><input type="tel" value={form.telefono} onChange={e => set('telefono', e.target.value)} /></Row>
                <Row label="Correo"><input type="email" value={form.correo} onChange={e => set('correo', e.target.value)} placeholder="—" /></Row>
                <Row label="Dirección"><input value={form.direccion} onChange={e => set('direccion', e.target.value)} placeholder="—" /></Row>
              </Section>
              </>
            )}

            {tab === 'disciplinas' && (
              <>
                <p style={{ fontSize: 13, color: 'var(--label2)', lineHeight: 1.5, marginBottom: 14, padding: '0 2px' }}>
                  Un mismo alumno puede entrenar en <strong>varias disciplinas</strong> (TKD + MMA, etc.).
                  En cada una elige horario y pensión; pueden ser distintos.
                </p>
                {inscripciones.map((fila, idx) => {
                  const prog = programaDeFila(fila)
                  const usados = new Set(
                    inscripciones.filter((x) => x.key !== fila.key).map((x) => String(x.id_programa)),
                  )
                  return (
                    <div key={fila.key} className="ios-form-section" style={{ marginBottom: 14, padding: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                        <strong style={{ fontSize: 14 }}>Disciplina {idx + 1}</strong>
                        {inscripciones.length > 1 ? (
                          <button type="button" className="ios-chip" onClick={() => quitarDisciplina(fila)}>
                            Quitar
                          </button>
                        ) : null}
                      </div>
                      <Row label="Taller">
                        <select
                          value={fila.id_programa}
                          onChange={(e) =>
                            actualizarInscripcion(fila.key, {
                              id_programa: e.target.value,
                              id_plan: '',
                              id_turno: '',
                            })
                          }
                        >
                          <option value="">— Elegir —</option>
                          {programas.map((p) => (
                            <option
                              key={p.id_programa}
                              value={p.id_programa}
                              disabled={usados.has(String(p.id_programa))}
                            >
                              {p.nombre}
                            </option>
                          ))}
                        </select>
                      </Row>
                      <Row label="Plan (ref.)">
                        <select
                          value={fila.id_plan}
                          onChange={(e) => actualizarInscripcion(fila.key, { id_plan: e.target.value })}
                        >
                          <option value="">— Opcional —</option>
                          {planes
                            .filter((p) => !fila.id_programa || String(p.id_programa) === String(fila.id_programa))
                            .map((p) => (
                              <option key={p.id_plan} value={p.id_plan}>
                                {p.nombre} · ref. S/ {Number(p.monto).toFixed(0)}
                              </option>
                            ))}
                        </select>
                      </Row>
                      <Row label="Horario">
                        <select
                          value={fila.id_turno}
                          onChange={(e) => actualizarInscripcion(fila.key, { id_turno: e.target.value })}
                        >
                          <option value="">— Elegir horario —</option>
                          {turnos
                            .filter((t) => !fila.id_programa || String(t.id_programa) === String(fila.id_programa))
                            .map((t) => (
                              <option key={t.id_turno} value={t.id_turno}>
                                {t.nombre} · {etiquetaDias(t.dias_array)} · {rangoHorario(t.hora_inicio, t.hora_fin)}
                              </option>
                            ))}
                        </select>
                      </Row>
                      <Row label="Pensión S/">
                        <input
                          type="number"
                          min="1"
                          step="0.01"
                          value={fila.monto}
                          onChange={(e) => actualizarInscripcion(fila.key, { monto: e.target.value })}
                          placeholder={prog ? 'Según horario / alumno' : 'Monto mensual'}
                        />
                      </Row>
                    </div>
                  )
                })}
                {inscripciones.length < programas.length ? (
                  <button
                    type="button"
                    className="ios-btn ios-btn-ghost"
                    style={{ width: '100%', height: 42, marginBottom: 8 }}
                    onClick={agregarDisciplina}
                  >
                    + Agregar otra disciplina
                  </button>
                ) : null}
              </>
            )}

            {tab === 'academico' && (
              <>
                {(inscripciones.some((f) => programaDeFila(f)?.codigo === 'taekwondo' || programaDeFila(f)?.usa_grados) || inscripciones.length === 0) && (
                <Section titulo="Cinturón actual">
                  <div style={{ padding: '10px 12px 12px' }}>
                    <p style={{ fontSize: 12, color: 'var(--label3)', marginBottom: 10 }}>
                      {form.estado === 'prueba'
                        ? 'En prueba todavía no se asigna cinturón. Si ya entrena y tiene cinta, cámbialo a Activo.'
                        : 'Si el alumno ya tiene cinta, toca su cinturón. No hace falta empezar desde blanco.'}
                    </p>
                    {form.estado === 'prueba' ? null : (
                      <CinturonPicker
                        grados={grados}
                        value={form.id_grado_actual}
                        onChange={(id) => set('id_grado_actual', id)}
                      />
                    )}
                  </div>
                </Section>
                )}

                <Section titulo="Estado en la academia">
                  <Row label="Estado">
                    <select value={form.estado} onChange={(e) => {
                      const next = e.target.value
                      setForm(p => ({
                        ...p,
                        estado: next,
                        ...(next === 'prueba' ? { id_grado_actual: '' } : {}),
                      }))
                    }}>
                      <option value="prueba">En prueba</option>
                      <option value="activo">Activo</option>
                      <option value="suspendido">Suspendido</option>
                      <option value="retirado">Retirado</option>
                    </select>
                  </Row>
                  <Row label="Fecha ingreso"><input type="date" value={form.fecha_ingreso} onChange={e => set('fecha_ingreso', e.target.value)} /></Row>
                </Section>
              </>
            )}

            {tab === 'apoderado' && (
              <Section titulo="Datos del apoderado (opcional si es mayor de edad)">
                <div style={{ padding: '10px 16px 4px', fontSize: 12, color: 'var(--label3)', lineHeight: 1.45 }}>
                  Un apoderado (mismo DNI) puede tener varios hijos. Busca su DNI y se cargan nombre y teléfono.
                </div>
                <div style={{ display: 'flex', gap: 8, padding: '6px 16px 10px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    value={form.apo_dni}
                    onChange={(e) => set('apo_dni', e.target.value)}
                    onBlur={buscarApoderadoPorDni}
                    inputMode="numeric"
                    maxLength={15}
                    placeholder="DNI del apoderado"
                    style={{ flex: '1 1 160px', height: 40, borderRadius: 10, border: '1px solid var(--separator)', padding: '0 10px' }}
                  />
                  <button type="button" className="ios-chip" onClick={buscarApoderadoPorDni}>
                    Buscar apoderado
                  </button>
                </div>
                <Row label="Nombres"><input value={form.apo_nombres} onChange={e => set('apo_nombres', e.target.value)} /></Row>
                <Row label="Apellidos"><input value={form.apo_apellidos} onChange={e => set('apo_apellidos', e.target.value)} /></Row>
                <Row label="Teléfono"><input type="tel" value={form.apo_telefono} onChange={e => set('apo_telefono', e.target.value)} /></Row>
                <Row label="Correo"><input type="email" value={form.apo_correo} onChange={e => set('apo_correo', e.target.value)} /></Row>
                <Row label="Relación">
                  <select value={form.apo_relacion} onChange={e => set('apo_relacion', e.target.value)}>
                    {RELACION.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </Row>
              </Section>
            )}

            {tab === 'medico' && (
              <>
                <Section titulo="Información médica">
                  <Row label="Tipo sangre">
                    <select value={form.tipo_sangre} onChange={e => set('tipo_sangre', e.target.value)}>
                      <option value="">—</option>
                      {TIPO_SANGRE.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </Row>
                  <Row label="Alergias"><input value={form.alergias} onChange={e => set('alergias', e.target.value)} placeholder="Ninguna" /></Row>
                  <Row label="Condición médica"><input value={form.condicion_medica} onChange={e => set('condicion_medica', e.target.value)} placeholder="—" /></Row>
                  <Row label="Seguro médico"><input value={form.seguro_medico} onChange={e => set('seguro_medico', e.target.value)} placeholder="SIS / EsSalud / Particular" /></Row>
                </Section>
                <Section titulo="Contacto de emergencia">
                  <Row label="Nombre"><input value={form.contacto_emergencia_nombre} onChange={e => set('contacto_emergencia_nombre', e.target.value)} /></Row>
                  <Row label="Teléfono"><input type="tel" value={form.contacto_emergencia_telefono} onChange={e => set('contacto_emergencia_telefono', e.target.value)} /></Row>
                </Section>
                <Section titulo="Observaciones">
                  <div style={{ padding: '10px 16px' }}>
                    <textarea
                      value={form.observaciones}
                      onChange={e => set('observaciones', e.target.value)}
                      rows={4}
                      placeholder="Notas adicionales sobre el alumno..."
                      style={{
                        width: '100%', minHeight: 84, padding: 12,
                        border: 'none', outline: 'none',
                        background: 'rgba(118,118,128,0.10)', borderRadius: 10,
                        fontFamily: 'inherit', fontSize: 14, resize: 'vertical',
                      }}
                    />
                  </div>
                </Section>
              </>
            )}
          </div>

          {/* Footer fijo */}
          <div style={{
            position: 'sticky', bottom: 0, left: 0, right: 0,
            background: 'rgba(242,242,247,0.95)',
            backdropFilter: 'blur(30px)',
            WebkitBackdropFilter: 'blur(30px)',
            padding: '12px 16px 20px',
            borderTop: '0.5px solid var(--separator)',
            display: 'flex', gap: 10,
          }}>
            <button type="button" onClick={onClose} className="ios-btn ios-btn-ghost" style={{ flex: 1, height: 46 }}>
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="ios-btn ios-btn-primary" style={{ flex: 2, height: 46 }}>
              {saving
                ? 'Guardando...'
                : editando
                  ? 'Guardar cambios'
                  : alumnoVinculado
                    ? 'Guardar disciplinas'
                    : 'Registrar alumno'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function Section({ titulo, children }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <p className="ios-form-section-title">{titulo}</p>
      <div className="ios-form-section" style={{ marginBottom: 0 }}>{children}</div>
    </div>
  )
}

function Row({ label, children }) {
  return (
    <div className="ios-form-row">
      <span className="ios-form-row-label">{label}</span>
      {children}
    </div>
  )
}
