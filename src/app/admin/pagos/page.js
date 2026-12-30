'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import AdminLayout from '@/components/layout/AdminLayout'
import { supabase, getSupabase } from '@/lib/supabase'
import {
  formatMoney,
  formatFecha,
  formatTelefono,
  waLink,
  hoyISO,
  labelConceptoPago,
  etiquetaMetodoVisible,
} from '@/lib/utils/format'
import { listarMensualidadesProximasAVencer, DIAS_VENCE_MENSUALIDAD_PRONTO, clasificarCuotaMensualidadVisual, esMensualidadPago } from '@/lib/services/pagoAlerts.service'
import { SkeletonList } from '@/components/ui/Skeleton'
import AlumnoAvatar from '@/components/alumnos/AlumnoAvatar'
import { montoPensionAlumno, tienePensionPropiaEnDisciplina } from '@/lib/academia/pension'
import { actualizarMontoPlan, listarAlumnos, listarPlanes } from '@/lib/services/alumno.service'
import { useDisciplina } from '@/lib/academia/useDisciplina'
import {
  alumnosActivosDeDisciplina,
  matriculaDeDisciplina,
  montoDisciplina,
  pagoEsDeDisciplina,
} from '@/lib/academia/disciplina'
import { listarProgramas } from '@/lib/services/programa.service'
import { obtenerNumeroRecibo, asegurarNumeroRecibo } from '@/lib/academia/recibo.service'
import ReciboPreview from '@/components/pagos/ReciboPreview'
import { adminFetch } from '@/lib/admin-client'
import { labelPeriodoPago, periodoMesCalendario } from '@/lib/academia/periodo-pago'
import { montoAbonado, montoCuota, saldoCuota } from '@/lib/academia/pago-cuota'
import { useAcademiaRealtime } from '@/lib/academia/useAcademiaRealtime'
import { mensajeCobroPendiente, telefonoWhatsAppAlumno } from '@/lib/academia/whatsapp-mensajes'
import { codigoConceptoDesdeTexto } from '@/lib/academia/concepto-pago'

const PRIORIDAD_ESTADO = { vencido: 0, pendiente: 1, parcial: 1, pagado: 2, anulado: 3 }

const FILTROS_ESTADO = [
  { id: 'todos', label: 'Todos' },
  { id: 'pagado', label: 'Pagados' },
  { id: 'pendiente', label: 'Pendientes' },
  { id: 'vencido', label: 'Vencidos' },
  { id: 'parcial', label: 'Parciales' },
]

function labelMesCorrespondiente(fechaIso) {
  return labelPeriodoPago({ mes_correspondiente: fechaIso })
}

function periodoInicialNuevoPago() {
  const ym = new Date().toISOString().slice(0, 7)
  const { periodo_desde, periodo_hasta } = periodoMesCalendario(ym)
  return {
    periodo_desde,
    periodo_hasta,
    mes_correspondiente: `${ym}-01`,
  }
}

function ymDesdeFechaRef() {
  return new Date().toISOString().slice(0, 7)
}

function ymRestarMeses(ym, delta) {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y, m - 1, 1)
  d.setMonth(d.getMonth() - delta)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function tituloMesYM(ym) {
  const [y, m] = ym.split('-').map(Number)
  if (!y || !m) return ym
  return new Date(y, m - 1, 1).toLocaleDateString('es-PE', { month: 'long', year: 'numeric' }).replace(/^\w/, (c) => c.toUpperCase())
}

function sumaCobradoMes(pagosArray, ym) {
  return pagosArray
    .filter((p) => p.estado === 'pagado' && typeof p.fecha_pago === 'string' && p.fecha_pago.startsWith(ym))
    .reduce((s, p) => s + parseFloat(p.monto_final || p.monto), 0)
}

function badgeCuotaMensualidadOPorEstado(p) {
  if (esMensualidadPago(p) && (p.estado === 'pendiente' || p.estado === 'vencido')) {
    const c = clasificarCuotaMensualidadVisual(p)
    if (c === 'vencida') return { cls: 'badge-red', txt: 'Vencido' }
    if (c === 'proximo') return { cls: 'badge-yellow', txt: 'Pendiente' }
    if (c === 'pendiente_otro') return { cls: 'badge-yellow', txt: 'Sin pagar' }
  }
  return {
    cls: {
      pagado: 'badge-green',
      pendiente: 'badge-yellow',
      vencido: 'badge-red',
      parcial: 'badge-yellow',
      anulado: 'badge-gray',
    }[p.estado] || 'badge-gray',
    txt: {
      pagado: 'Pagado',
      pendiente: 'Pendiente',
      vencido: 'Vencido',
      parcial: 'Parcial',
      anulado: 'Anulado',
    }[p.estado] || p.estado || '—',
  }
}

function normalizeMonthInput(isoDay) {
  if (!isoDay || isoDay.length < 7) return ''
  return isoDay.slice(0, 7)
}

const METODO_A_CODIGO = {
  efectivo: 'EFECTIVO',
  yape: 'YAPE',
  plin: 'PLIN',
  transferencia: 'BCP',
  tarjeta: 'TARJETA',
}

async function idsConceptoMetodoPagos(sb, conceptoTxt, metodoTxt) {
  const codConc = codigoConceptoDesdeTexto(conceptoTxt)
  const codMet = METODO_A_CODIGO[(metodoTxt || 'efectivo').trim().toLowerCase()] || 'EFECTIVO'
  const [{ data: c }, { data: m }] = await Promise.all([
    sb.from('concepto_pago').select('id_concepto').eq('codigo', codConc).maybeSingle(),
    sb.from('metodo_pago').select('id_metodo').eq('codigo', codMet).maybeSingle(),
  ])
  return { id_concepto: c?.id_concepto ?? null, id_metodo: m?.id_metodo ?? null }
}

export default function PagosPage() {
  const academiaNombre = process.env.NEXT_PUBLIC_ACADEMIA_NOMBRE || 'ACCTKD'

  const [pagos, setPagos] = useState([])
  const [alumnos, setAlumnos] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [wizardPaso, setWizardPaso] = useState(1)
  const [reciboListo, setReciboListo] = useState(null)
  const [reciboPdfSaving, setReciboPdfSaving] = useState(false)
  const reciboPreviewRef = useRef(null)
  const [saving, setSaving] = useState(false)
  const [filtro, setFiltro] = useState('todos')
  const [search, setSearch] = useState('')
  const [cobroSheet, setCobroSheet] = useState(null)
  const [cobroFecha, setCobroFecha] = useState(() => hoyISO())
  const [cobroMetodo, setCobroMetodo] = useState('efectivo')
  const [cobroSaving, setCobroSaving] = useState(false)
  const [cobroMonto, setCobroMonto] = useState('')
  const [abonosPorPago, setAbonosPorPago] = useState({})
  const [editPago, setEditPago] = useState(null)
  const [editSaving, setEditSaving] = useState(false)
  const [recWa, setRecWa] = useState(null)
  const [listError, setListError] = useState(null)
  const [proximosVencer, setProximosVencer] = useState([])
  const [planes, setPlanes] = useState([])
  const [programas, setProgramas] = useState([])
  const disciplina = useDisciplina()
  const [planDraft, setPlanDraft] = useState({})
  const [planSaving, setPlanSaving] = useState(null)
  const [mesEstadisticasYm, setMesEstadisticasYm] = useState(() => ymDesdeFechaRef())
  const [form, setForm] = useState(() => ({
    id_alumno: '',
    concepto: 'Mensualidad',
    monto: 80,
    descuento: 0,
    fecha_pago: hoyISO(),
    ...periodoInicialNuevoPago(),
    metodo_pago: 'efectivo',
    observaciones: '',
  }))

  useEffect(() => {
    if (!showModal) return
    setForm({
      id_alumno: '',
      concepto: 'Mensualidad',
      monto: 80,
      descuento: 0,
      fecha_pago: hoyISO(),
      ...periodoInicialNuevoPago(),
      metodo_pago: 'efectivo',
      observaciones: '',
    })
  }, [showModal])

  const planMontoAplicado = useRef(null)

  useEffect(() => {
    if (!form.id_alumno) {
      planMontoAplicado.current = null
      return
    }
    const key = String(form.id_alumno)
    if (planMontoAplicado.current === key) return
    const alum = alumnos.find((a) => String(a.id_alumno) === key)
    const mPlan = disciplina.principal
      ? (montoDisciplina(alum, 'taekwondo') || montoPensionAlumno(alum))
      : montoDisciplina(alum, disciplina.codigo)
    if (!mPlan) return
    planMontoAplicado.current = key
    setForm((prev) => ({ ...prev, monto: Number(mPlan) }))
  }, [form.id_alumno, alumnos, disciplina])

  const fetchAll = useCallback(async () => {
    setLoading(true)
    setListError(null)
    try {
      if (!supabase) {
        setListError('Falta configurar Supabase (NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY).')
        setPagos([])
        setAlumnos([])
        return
      }
      const selPagos =
        '*, alumno:id_alumno(id_alumno, nombres, apellidos, dni, telefono, foto_url, codigo_alumno), sede:id_sede(nombre), concepto_pago(nombre), metodo_cat:metodo_pago!id_metodo(nombre)'
      const [{ data: pagosData, error: errPagos }, alumnosData, planesData, programasData] = await Promise.all([
        supabase.from('pago').select(selPagos).order('fecha_pago', { ascending: false }).limit(500),
        listarAlumnos().catch(() => []),
        listarPlanes().catch(() => []),
        listarProgramas().catch(() => []),
      ])
      setPlanes(planesData || [])
      setProgramas(programasData || [])
      setPlanDraft(Object.fromEntries((planesData || []).map((p) => [p.id_plan, String(p.monto)])))
      let listaPagos = []
      if (errPagos) {
        console.error(errPagos)
        const retry = await supabase
          .from('pago')
          .select('*')
          .order('fecha_pago', { ascending: false })
          .limit(500)
        if (retry.error) {
          setListError(retry.error.message || String(retry.error))
          setPagos([])
          listaPagos = []
        } else {
          listaPagos = retry.data || []
          setPagos(listaPagos)
          setListError(`Pagos (sin enlaces): ${errPagos.message}`)
        }
      } else {
        listaPagos = pagosData || []
        setPagos(listaPagos)
      }
      try {
        const ids = listaPagos.map((p) => p.id_pago).filter(Boolean)
        if (ids.length) {
          const { data: abData, error: errAb } = await supabase
            .from('pago_abono')
            .select('*, metodo_cat:metodo_pago!id_metodo(nombre)')
            .in('id_pago', ids)
            .order('fecha_pago', { ascending: true })
          if (!errAb) {
            const map = {}
            ;(abData || []).forEach((a) => {
              if (!map[a.id_pago]) map[a.id_pago] = []
              map[a.id_pago].push(a)
            })
            setAbonosPorPago(map)
          }
        } else {
          setAbonosPorPago({})
        }
      } catch {
        setAbonosPorPago({})
      }
      setAlumnos(alumnosData || [])

      try {
        const prox = await listarMensualidadesProximasAVencer()
        setProximosVencer(Array.isArray(prox) ? prox : [])
      } catch (eV) {
        console.warn(eV)
        setProximosVencer([])
      }
    } catch (e) {
      console.error(e)
      setListError(e?.message || String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchAll() }, [fetchAll])
  useAcademiaRealtime(fetchAll)

  async function cargarRecordatoriosWa() {
    try {
      const res = await adminFetch(`/api/admin/academia/recordatorios?d=${encodeURIComponent(disciplina.codigo)}`)
      const json = await res.json()
      if (res.ok && json?.pendientes) setRecWa(json)
      else setRecWa({ pendientes: { antes_3d: 0, dia_vence: 0 }, preview: { antes_3d: [], dia_vence: [] } })
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    cargarRecordatoriosWa()
  }, [disciplina.codigo])


  async function handleSave(e) {
    e.preventDefault()
    if (wizardPaso < 3) {
      if (wizardPaso === 1 && !form.id_alumno) {
        alert('Elige un alumno para continuar.')
        return
      }
      if (wizardPaso === 2 && !(parseFloat(form.monto) > 0)) {
        alert('Indica un monto válido.')
        return
      }
      setWizardPaso((p) => p + 1)
      return
    }
    if (!supabase) {
      alert('Supabase no está configurado.')
      return
    }
    setSaving(true)
    try {
      const idAl = parseInt(form.id_alumno, 10)
      const alum = alumnos.find((a) => a.id_alumno === idAl)
      const sb = getSupabase()
      const { id_concepto, id_metodo } = await idsConceptoMetodoPagos(sb, form.concepto, form.metodo_pago)
      const numero = await obtenerNumeroRecibo()
      const payload = {
        id_alumno: idAl,
        id_sede: alum?.id_sede ?? 1,
        concepto: form.concepto,
        monto: parseFloat(form.monto),
        descuento: parseFloat(form.descuento || 0),
        fecha_pago: form.fecha_pago,
        mes_correspondiente: form.periodo_desde ? `${form.periodo_desde.slice(0, 7)}-01` : (form.mes_correspondiente || null),
        periodo_desde: form.periodo_desde || null,
        periodo_hasta: form.periodo_hasta || null,
        metodo_pago: form.metodo_pago || 'efectivo',
        observaciones: form.observaciones?.trim() || null,
        estado: 'pagado',
        id_plan:
          planes.find((p) => p.programa?.codigo === disciplina.codigo)?.id_plan
          || matriculaDeDisciplina(alum, disciplina.codigo)?.id_plan
          || (disciplina.principal ? alum?.plan?.id_plan : null)
          || null,
        id_concepto,
        id_metodo,
        numero_recibo: numero,
      }
      const { data, error } = await sb
        .from('pago')
        .insert(payload)
        .select('*, alumno:id_alumno(id_alumno, nombres, apellidos, dni, telefono, foto_url, codigo_alumno), sede:id_sede(nombre), concepto_pago(nombre), metodo_cat:metodo_pago!id_metodo(nombre)')
        .single()
      if (error) throw error
      setShowModal(false)
      setReciboListo(data)
      fetchAll()
    } catch (err) {
      alert('Error: ' + (err.message || err))
    } finally {
      setSaving(false)
    }
  }

  function abrirRegistrarCobro(p) {
    setCobroFecha(hoyISO())
    const m = (p.metodo_pago || '').toLowerCase()
    const ok = ['efectivo', 'transferencia', 'yape', 'plin'].includes(m)
    setCobroMetodo(ok ? m : 'efectivo')
    setCobroMonto(String(saldoCuota(p).toFixed(2)))
    setCobroSheet(p)
  }

  async function ejecutarCobroPendiente() {
    if (!cobroSheet || !supabase) return
    setCobroSaving(true)
    try {
      const sb = getSupabase()
      const codMet =
        METODO_A_CODIGO[(cobroMetodo || 'efectivo').trim().toLowerCase()] || 'EFECTIVO'
      const { data: m } = await sb
        .from('metodo_pago')
        .select('id_metodo')
        .eq('codigo', codMet)
        .maybeSingle()
      const montoAb = parseFloat(cobroMonto)
      if (!Number.isFinite(montoAb) || montoAb <= 0) throw new Error('Indica un monto de abono válido.')

      const res = await adminFetch('/api/admin/academia/pagos/abonar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_pago: cobroSheet.id_pago,
          fecha_pago: cobroFecha,
          monto: montoAb,
          id_metodo: m?.id_metodo ?? null,
          metodo_pago: cobroMetodo,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Error al cobrar')
      const pagado = json.pago
      const abono = json.abono
      setReciboListo({
        ...cobroSheet,
        ...pagado,
        monto: abono?.monto ?? montoAb,
        monto_final: abono?.monto ?? montoAb,
        numero_recibo: abono?.numero_recibo || pagado?.numero_recibo,
        estado: pagado?.estado,
        fecha_pago: cobroFecha,
        metodo_pago: cobroMetodo,
      })
      setCobroSheet(null)
      await fetchAll()
    } catch (err) {
      alert('No se pudo registrar el cobro: ' + (err.message || err))
    } finally {
      setCobroSaving(false)
    }
  }

  async function guardarEdicionPago() {
    if (!editPago) return
    setEditSaving(true)
    try {
      const res = await adminFetch('/api/admin/academia/pagos/gestion', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_pago: editPago.id_pago,
          monto: editPago.monto,
          descuento: editPago.descuento,
          concepto: editPago.concepto,
          observaciones: editPago.observaciones,
          fecha_vencimiento: editPago.fecha_vencimiento || null,
          periodo_desde: editPago.periodo_desde || null,
          periodo_hasta: editPago.periodo_hasta || null,
          fecha_pago: editPago.fecha_pago,
          metodo_pago: editPago.metodo_pago,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'No se pudo guardar')
      const actualizado = json.pago
      if (actualizado?.id_pago) {
        setPagos((lista) =>
          lista.map((p) =>
            p.id_pago === actualizado.id_pago
              ? { ...p, ...actualizado, concepto: actualizado.concepto ?? editPago.concepto }
              : p,
          ),
        )
        setReciboListo((prev) =>
          prev?.id_pago === actualizado.id_pago
            ? { ...prev, ...actualizado, concepto: actualizado.concepto ?? editPago.concepto }
            : prev,
        )
      }
      setEditPago(null)
      await fetchAll()
    } catch (err) {
      alert(err.message || 'Error al editar')
    } finally {
      setEditSaving(false)
    }
  }

  async function anularPagoRow(p) {
    const motivo = window.prompt('Motivo de anulación (opcional):')
    if (motivo === null) return
    try {
      const res = await adminFetch('/api/admin/academia/pagos/gestion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion: 'anular', id_pago: p.id_pago, motivo }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'No se pudo anular')
      await fetchAll()
    } catch (err) {
      alert(err.message || 'Error')
    }
  }

  async function eliminarAbono(idAbono) {
    if (!window.confirm('¿Eliminar este abono? Se recalculará el saldo de la cuota.')) return
    try {
      const res = await adminFetch('/api/admin/academia/pagos/gestion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion: 'eliminar_abono', id_abono: idAbono }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'No se pudo eliminar')
      await fetchAll()
    } catch (err) {
      alert(err.message || 'Error')
    }
  }

  const ymMesActualHoy = ymDesdeFechaRef()
  const ymMesAnteriorVsHoy = ymRestarMeses(ymMesActualHoy, 1)
  const programaActivo = programas.find((p) => p.codigo === disciplina.codigo)
  const alumnosDisciplina = useMemo(
    () => alumnosActivosDeDisciplina(alumnos, disciplina.codigo, planes),
    [alumnos, disciplina.codigo, planes],
  )
  const idsDisciplina = useMemo(() => new Set(alumnosDisciplina.map((a) => a.id_alumno)), [alumnosDisciplina])
  const pagosDisciplina = useMemo(
    () => pagos.filter((p) => pagoEsDeDisciplina(p, disciplina.codigo, planes)),
    [pagos, disciplina.codigo, planes],
  )
  const planesDisciplina = useMemo(
    () => planes.filter((p) => !programaActivo || p.id_programa === programaActivo.id_programa),
    [planes, programaActivo],
  )
  const proximosDisciplina = useMemo(
    () =>
      proximosVencer.filter(
        (p) =>
          idsDisciplina.has(p.id_alumno || p.alumno?.id_alumno)
          && pagoEsDeDisciplina(p, disciplina.codigo, planes),
      ),
    [proximosVencer, idsDisciplina, disciplina.codigo, planes],
  )
  const hayCobrosEnOtraDisciplina = useMemo(
    () => pagos.some((p) => !pagoEsDeDisciplina(p, disciplina.codigo, planes)),
    [pagos, disciplina.codigo, planes],
  )

  const cobradoMesSeleccion = sumaCobradoMes(pagosDisciplina, mesEstadisticasYm)
  const cobradoMesPasadoVsHoy = sumaCobradoMes(pagosDisciplina, ymMesAnteriorVsHoy)

  const pendientes = pagosDisciplina.filter(
    (p) => (p.estado === 'pendiente' || p.estado === 'vencido' || p.estado === 'parcial') && saldoCuota(p) > 0.009,
  ).length

  const filtradosOrdenados = useMemo(() => {
    const base = filtro === 'todos' ? pagosDisciplina : pagosDisciplina.filter((p) => p.estado === filtro)
    const sorted = [...base].sort((a, b) => {
      const pa = PRIORIDAD_ESTADO[a.estado] ?? 9
      const pb = PRIORIDAD_ESTADO[b.estado] ?? 9
      if (pa !== pb) return pa - pb
      return String(b.fecha_pago || '').localeCompare(String(a.fecha_pago || ''))
    })
    const t = search.toLowerCase().trim()
    if (!t) return sorted
    return sorted.filter((p) => {
      const a = p.alumno
      const blob = [
        a?.nombres,
        a?.apellidos,
        a?.dni,
        labelConceptoPago(p),
        etiquetaMetodoVisible(p),
        p.estado,
        p.sede?.nombre,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return blob.includes(t)
    })
  }, [pagosDisciplina, filtro, search])

  const alumSel = useMemo(
    () => alumnos.find((a) => String(a.id_alumno) === String(form.id_alumno)),
    [alumnos, form.id_alumno],
  )

  function puedeCobrarPorWa(p) {
    const t = telefonoWhatsAppAlumno(p.alumno)
    return (
      (p.estado === 'pendiente' || p.estado === 'vencido' || p.estado === 'parcial')
      && saldoCuota(p) > 0.009
      && t
    )
  }

  function linkWaPago(p) {
    const t = telefonoWhatsAppAlumno(p.alumno)
    const monto = saldoCuota(p)
    const mesLbl = labelPeriodoPago(p)
    const msg = mensajeCobroPendiente({
      alumno: p.alumno,
      monto,
      concepto: labelConceptoPago(p),
      mesLabel: mesLbl,
      academiaNombre,
    })
    return waLink(t, msg)
  }

  return (
    <AdminLayout
      title={`Pagos · ${disciplina.nombre}`}
      subtitle={`${pagosDisciplina.length} movimientos · ${pendientes} pendientes o vencidos · ${alumnosDisciplina.length} alumnos de ${disciplina.nombre}`}
      actions={
        <button
          className="ios-btn ios-btn-primary"
          style={{ height: 38, padding: '0 16px', fontSize: 14 }}
          type="button"
          onClick={() => { setWizardPaso(1); setShowModal(true) }}
        >
          <span className="material-symbols-rounded" style={{ fontSize: 18 }}>add</span>
          <span className="hidden sm:inline">Registrar pago</span>
        </button>
      }
    >
      <div style={{ maxWidth: 1180, margin: '0 auto' }}>
        {planesDisciplina.length ? (
          <div className="academy-card" style={{ marginBottom: 14 }}>
            <p style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>Referencia de planes · {disciplina.nombre}</p>
            <p style={{ fontSize: 12, color: 'var(--academy-muted, var(--label3))', marginBottom: 10, lineHeight: 1.45 }}>
              Precio por defecto del catálogo. Cada alumno puede pagar otro monto según horario o días — ajústalo en su ficha.
              Al cambiar aquí solo se actualizan cuotas <strong>pendientes</strong> de quienes no tienen pensión propia.
            </p>
            {planesDisciplina.map((p) => (
              <div key={p.id_plan} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8, flexWrap: 'wrap' }}>
                <span style={{ flex: '1 1 180px', fontSize: 13, fontWeight: 600 }}>{p.nombre}</span>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={planDraft[p.id_plan] ?? ''}
                  onChange={(e) => setPlanDraft((prev) => ({ ...prev, [p.id_plan]: e.target.value }))}
                  style={{ width: 110, height: 36, borderRadius: 10, border: '1px solid var(--separator)', padding: '0 8px' }}
                />
                <button
                  type="button"
                  className="ios-chip"
                  disabled={planSaving === p.id_plan}
                  onClick={async () => {
                    setPlanSaving(p.id_plan)
                    try {
                      await actualizarMontoPlan(p.id_plan, planDraft[p.id_plan])
                      await fetchAll()
                    } catch (err) {
                      alert(err?.message || 'No se pudo guardar el plan')
                    } finally {
                      setPlanSaving(null)
                    }
                  }}
                >
                  Guardar
                </button>
              </div>
            ))}
          </div>
        ) : null}

        <div className="academy-card" style={{ marginBottom: 14 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
            <div>
              <p style={{ fontSize: 14, fontWeight: 800, marginBottom: 4 }}>Recordatorios por WhatsApp</p>
              <p style={{ fontSize: 12, color: 'var(--academy-muted)', lineHeight: 1.45, maxWidth: 560 }}>
                Cuotas de <strong>esta disciplina</strong> que vencen en <strong>3 días</strong> o <strong>hoy</strong>.
                Pulsa <strong>Enviar</strong> en cada fila: se abre WhatsApp con el mensaje ya escrito (teléfono del apoderado o del alumno).
              </p>
            </div>
            <button
              type="button"
              className="ios-btn ios-btn-ghost"
              style={{ height: 38 }}
              onClick={() => cargarRecordatoriosWa()}
            >
              Actualizar lista
            </button>
          </div>
          {recWa ? (
            <div style={{ marginTop: 14, display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
              <div style={{ padding: 12, borderRadius: 12, background: 'var(--academy-surface-2)' }}>
                <strong style={{ fontSize: 13 }}>Vence en 3 días ({recWa.pendientes?.antes_3d ?? 0})</strong>
                {(recWa.pendientes?.antes_3d ?? 0) === 0 ? (
                  <p style={{ fontSize: 12, color: 'var(--academy-muted)', marginTop: 8 }}>Nadie por ahora.</p>
                ) : (
                  <ul style={{ margin: '8px 0 0', padding: 0, listStyle: 'none', fontSize: 12 }}>
                    {(recWa.preview?.antes_3d || []).map((x) => (
                      <li key={x.id_pago} style={{ marginBottom: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <span style={{ color: 'var(--academy-muted)' }}>{x.alumno}</span>
                        {x.wa ? (
                          <a href={x.wa} target="_blank" rel="noreferrer" className="ios-btn ios-btn-primary" style={{ height: 30, padding: '0 10px', fontSize: 12 }}>
                            Enviar
                          </a>
                        ) : (
                          <span style={{ color: '#b45309', fontSize: 11 }}>Sin teléfono</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div style={{ padding: 12, borderRadius: 12, background: 'var(--academy-surface-2)' }}>
                <strong style={{ fontSize: 13 }}>Vence hoy ({recWa.pendientes?.dia_vence ?? 0})</strong>
                {(recWa.pendientes?.dia_vence ?? 0) === 0 ? (
                  <p style={{ fontSize: 12, color: 'var(--academy-muted)', marginTop: 8 }}>Nadie por hoy.</p>
                ) : (
                  <ul style={{ margin: '8px 0 0', padding: 0, listStyle: 'none', fontSize: 12 }}>
                    {(recWa.preview?.dia_vence || []).map((x) => (
                      <li key={x.id_pago} style={{ marginBottom: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <span style={{ color: 'var(--academy-muted)' }}>{x.alumno}</span>
                        {x.wa ? (
                          <a href={x.wa} target="_blank" rel="noreferrer" className="ios-btn ios-btn-primary" style={{ height: 30, padding: '0 10px', fontSize: 12 }}>
                            Enviar
                          </a>
                        ) : (
                          <span style={{ color: '#b45309', fontSize: 11 }}>Sin teléfono</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : null}
        </div>

        {listError && (
          <div
            role="alert"
            style={{
              marginBottom: 16,
              padding: '12px 14px',
              borderRadius: 12,
              background: 'rgba(229,57,53,0.1)',
              border: '1px solid rgba(229,57,53,0.35)',
              fontSize: 13,
              color: '#B71C1C',
            }}
          >
            <strong>No se pudieron cargar algunos datos.</strong> {listError}
          </div>
        )}
        <div
          style={{
            marginBottom: 20,
            borderRadius: 16,
            padding: '18px 18px 16px',
            background: 'linear-gradient(148deg, rgba(5, 150, 105, 0.09) 0%, rgba(13, 148, 136, 0.06) 42%, rgba(255,255,255, 0.95) 68%)',
            border: '1px solid rgba(5, 150, 105, 0.2)',
            boxShadow: '0 10px 28px rgba(31, 56, 100, 0.07)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 16 }}>
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 14,
                background: 'linear-gradient(145deg, #059669 0%, #0D9488 100%)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                boxShadow: '0 4px 14px rgba(5, 150, 105, 0.35)',
              }}
              aria-hidden
            >
              <span className="material-symbols-rounded" style={{ fontSize: 26 }}>payments</span>
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <p
                style={{
                  margin: 0,
                  fontSize: 18,
                  fontWeight: 800,
                  letterSpacing: -0.35,
                  color: 'var(--label)',
                  lineHeight: 1.2,
                }}
              >
                Resumen cobrado
              </p>
              <p
                style={{
                  margin: '6px 0 0',
                  fontSize: 13,
                  color: 'var(--label3)',
                  lineHeight: 1.5,
                  fontWeight: 500,
                }}
              >
                Totales por <strong style={{ color: 'var(--label)', fontWeight: 700 }}>fecha de pago</strong> del mes que elijas abajo.
                La tarjeta <strong style={{ color: 'var(--label)', fontWeight: 700 }}>Mes anterior</strong> del grid usa siempre el mes previo al <strong>hoy</strong>.
              </p>
            </div>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
              padding: '12px 14px',
              borderRadius: 14,
              background: 'rgba(255, 255, 255, 0.76)',
              border: '1px solid rgba(60, 60, 67, 0.09)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.8)',
            }}
          >
            <span className="material-symbols-rounded" style={{ fontSize: 22, color: '#059669', flexShrink: 0 }}>edit_calendar</span>
            <div style={{ flex: '1 1 160px', minWidth: 0 }}>
              <p
                style={{
                  margin: 0,
                  fontSize: 10,
                  fontWeight: 800,
                  color: 'var(--label3)',
                  letterSpacing: 0.7,
                  textTransform: 'uppercase',
                }}
              >
                Mes a consultar
              </p>
              <p style={{ margin: '4px 0 0', fontSize: 16, fontWeight: 700, color: 'var(--label)', letterSpacing: -0.2 }}>
                {tituloMesYM(mesEstadisticasYm)}
              </p>
            </div>
            <input
              type="month"
              value={mesEstadisticasYm}
              onChange={(e) => e.target.value && setMesEstadisticasYm(e.target.value.slice(0, 7))}
              aria-label="Cambiar mes del resumen de cobros"
              style={{
                padding: '10px 14px',
                borderRadius: 12,
                border: '1px solid rgba(5, 150, 105, 0.4)',
                background: '#fff',
                fontFamily: 'inherit',
                fontSize: 15,
                fontWeight: 700,
                color: '#065f46',
                cursor: 'pointer',
                flexShrink: 0,
                boxShadow: '0 2px 10px rgba(5, 150, 105, 0.12)',
              }}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-5">
          <StatMini label={`Mes elegido (${tituloMesYM(mesEstadisticasYm)})`} valor={formatMoney(cobradoMesSeleccion)} color="#059669" icon="payments" />
          <StatMini
            label={`Mes anterior (${tituloMesYM(ymMesAnteriorVsHoy)})`}
            valor={formatMoney(cobradoMesPasadoVsHoy)}
            color="#0D9488"
            icon="calendar_month"
          />
          <StatMini label="Pendientes / vencidos" valor={pendientes} color="#D97706" icon="schedule" />
          <StatMini label="Movimientos" valor={pagosDisciplina.length} color="#1F3864" icon="receipt_long" />
          <StatMini label="Alumnos (cobros)" valor={alumnosDisciplina.length} color="#E53935" icon="school" />
        </div>

        {proximosDisciplina.length > 0 && (
          <div
            className="ios-form-section"
            style={{ marginBottom: 16, background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.28)' }}
          >
            <p className="ios-form-section-title" style={{ paddingTop: 4 }}>
              Próximos vencimientos · {disciplina.nombre} ({proximosDisciplina.length} · {DIAS_VENCE_MENSUALIDAD_PRONTO} días)
            </p>
            <div style={{ padding: '4px 0 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {proximosDisciplina.slice(0, 12).map((pv) => {
                const al = pv.alumno
                const nom = al ? `${al.apellidos ?? ''}, ${al.nombres ?? ''}`.trim() || 'Alumno' : '—'
                const monto = parseFloat(pv.monto_final || pv.monto)
                const mesLbl = labelMesCorrespondiente(pv.mes_correspondiente)
                return (
                  <div key={pv.id_pago} className="ios-form-row" style={{ minHeight: 44 }}>
                    <span style={{ fontWeight: 600, flex: '1 1 160px', minWidth: 0 }} className="truncate-1">
                      {nom}
                    </span>
                    <span style={{ fontSize: 12, color: 'var(--label3)', textAlign: 'right' }}>
                      {mesLbl ? `${mesLbl} · ` : ''}
                      Vence <strong>{formatFecha(pv.fecha_vencimiento)}</strong> ·{' '}
                      <strong>{formatMoney(monto)}</strong>
                    </span>
                  </div>
                )
              })}
              {proximosDisciplina.length > 12 ? (
                <p style={{ fontSize: 12, color: 'var(--label3)', paddingLeft: 2 }}>
                  Hay {proximosDisciplina.length - 12} movimientos más en «Pendientes».
                </p>
              ) : null}
            </div>
          </div>
        )}

        <div className="ios-searchbar" style={{ marginBottom: 12 }}>
          <span className="ios-searchbar-icon material-symbols-rounded" style={{ fontSize: 18 }}>search</span>
          <input
            type="search"
            placeholder="Buscar por alumno, concepto o medio de pago…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', marginBottom: 16, paddingBottom: 4 }}>
          {FILTROS_ESTADO.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`ios-chip ${filtro === f.id ? 'active' : ''}`}
              onClick={() => setFiltro(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="ios-form-section" style={{ padding: 0 }}>
          {loading ? (
            <SkeletonList rows={7} />
          ) : filtradosOrdenados.length === 0 ? (
            <div className="ios-empty">
              <span className="material-symbols-rounded ios-empty-icon">payments</span>
              <p style={{ fontSize: 15, color: 'var(--label2)', fontWeight: 500 }}>
                {search
                  ? 'No hay pagos que coincidan con la búsqueda'
                  : filtro !== 'todos' && pagosDisciplina.length > 0
                    ? 'No hay registros con este filtro. Prueba «Todos».'
                    : pagosDisciplina.length === 0 && hayCobrosEnOtraDisciplina
                      ? `Los cobros de ${disciplina.nombre} aparecen aquí. Hay movimientos registrados con plan de otra disciplina — cambia la pestaña arriba (ej. MMA).`
                      : pagosDisciplina.length === 0
                        ? `Aún no hay cobros de ${disciplina.nombre}.`
                        : 'No hay registros con este filtro'}
              </p>
            </div>
          ) : (
            <div>
              {filtradosOrdenados.map((p) => {
                const a = p.alumno
                const totalCuota = montoCuota(p)
                const abonadoCuota = montoAbonado(p)
                const saldoRestante = saldoCuota(p)
                const mesLbl = labelPeriodoPago(p)
                const badgeSt = badgeCuotaMensualidadOPorEstado(p)
                const claseCuotaVisual = esMensualidadPago(p) ? clasificarCuotaMensualidadVisual(p) : null
                const esPendiente =
                  (p.estado === 'pendiente' || p.estado === 'vencido' || p.estado === 'parcial')
                  && saldoRestante > 0.009
                const abonosLista = abonosPorPago[p.id_pago] || []
                const cobrarWa = puedeCobrarPorWa(p)
                const urlWa = cobrarWa ? linkWaPago(p) : null
                const filaBg =
                  claseCuotaVisual === 'vencida' || p.estado === 'vencido'
                    ? 'linear-gradient(90deg, rgba(220,38,38,0.07) 0%, transparent 10px)'
                    : esPendiente
                      ? 'linear-gradient(90deg, rgba(245,158,11,0.1) 0%, transparent 10px)'
                      : undefined
                const busy = cobroSaving && cobroSheet?.id_pago === p.id_pago
                const textoCintaCobro =
                  claseCuotaVisual === 'vencida'
                    ? 'Cuota vencida'
                    : claseCuotaVisual === 'proximo'
                      ? 'Cuota próxima a vencer'
                      : claseCuotaVisual === 'pendiente_otro'
                        ? 'Cuota pendiente'
                        : p.estado === 'vencido'
                          ? 'Cobro vencido'
                          : 'Cobro pendiente'

                const iconoDeudaCritica =
                  claseCuotaVisual === 'vencida' || p.estado === 'vencido'

                return (
                  <div
                    key={p.id_pago}
                    style={{
                      borderBottom: '0.5px solid var(--separator)',
                      background: filaBg,
                    }}
                  >
                    <div
                      className="ios-data-row"
                      style={{
                        borderBottom: esPendiente ? 'none' : undefined,
                        cursor: 'default',
                        alignItems: 'flex-start',
                      }}
                      role="group"
                      aria-label={`Pago ${p.id_pago} · ${labelConceptoPago(p)}`}
                    >
                      <AlumnoAvatar alumno={a} />
                      <div style={{ minWidth: 0 }}>
                        <div className="ios-hstack" style={{ gap: 8, marginBottom: 2 }}>
                          <p className="truncate-1" style={{ fontSize: 15, fontWeight: 600, letterSpacing: -0.2 }}>
                            {a ? `${a.apellidos}, ${a.nombres}` : '—'}
                          </p>
                          {!esPendiente && etiquetaMetodoVisible(p) !== '—' ? (
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 700,
                                color: '#065F46',
                                background: 'rgba(16,185,129,0.12)',
                                padding: '2px 6px',
                                borderRadius: 4,
                                letterSpacing: 0.15,
                                flexShrink: 0,
                                textTransform: 'capitalize',
                              }}
                            >
                              {etiquetaMetodoVisible(p)}
                            </span>
                          ) : esPendiente ? (
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 700,
                                color: 'var(--label3)',
                                background: 'rgba(60,60,67,0.08)',
                                padding: '2px 6px',
                                borderRadius: 4,
                                flexShrink: 0,
                              }}
                            >
                              Medio al cobrar
                            </span>
                          ) : null}
                        </div>
                        <p className="truncate-1" style={{ fontSize: 12, color: 'var(--label3)' }}>
                          {labelConceptoPago(p)}
                          {mesLbl ? ` · ${mesLbl}` : ''}
                          {p.sede?.nombre ? ` · ${p.sede.nombre}` : ''}
                        </p>
                        <p className="truncate-1 sm:hidden" style={{ fontSize: 11, color: 'var(--label3)', marginTop: 2 }}>
                          {formatTelefono(a?.telefono) || '—'}
                          {!esPendiente && etiquetaMetodoVisible(p) !== '—'
                            ? ` · ${etiquetaMetodoVisible(p)}`
                            : ''}
                        </p>
                        <div className="ios-hstack sm:hidden" style={{ gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                          <span className={`ios-badge ${badgeSt.cls}`}>{badgeSt.txt}</span>
                        </div>
                      </div>
                      <div
                        className="ios-hstack"
                        style={{
                          flexDirection: 'column',
                          alignItems: 'flex-end',
                          gap: 8,
                          flexShrink: 0,
                        }}
                      >
                        <div style={{ textAlign: 'right' }}>
                          <p style={{ fontWeight: 700, fontSize: 15, letterSpacing: -0.3, color: 'var(--label)' }}>
                            {formatMoney(totalCuota)}
                          </p>
                          {p.estado === 'parcial' || abonadoCuota > 0 ? (
                            <p style={{ fontSize: 11, color: '#B45309', fontWeight: 600, marginTop: 2 }}>
                              Abonado {formatMoney(abonadoCuota)}
                              {saldoRestante > 0.009 ? ` · Saldo ${formatMoney(saldoRestante)}` : ''}
                            </p>
                          ) : null}
                          {p.descuento > 0 ? (
                            <p style={{ fontSize: 11, color: '#1A7A34', fontWeight: 600, marginTop: 2 }}>
                              −{formatMoney(p.descuento)} dto.
                            </p>
                          ) : null}
                          <p style={{ fontSize: 11, color: 'var(--label3)', marginTop: 2, textTransform: 'capitalize' }}>
                            {esPendiente
                              ? p.fecha_vencimiento
                                ? `Vence ${formatFecha(p.fecha_vencimiento)}`
                                : 'Aún sin cobrar'
                              : etiquetaMetodoVisible(p) !== '—'
                                ? `${etiquetaMetodoVisible(p)} · ${formatFecha(p.fecha_pago)}`
                                : formatFecha(p.fecha_pago)}
                          </p>
                          <span className={`hidden sm:inline-flex ios-badge ${badgeSt.cls}`} style={{ marginTop: 6 }}>
                            {badgeSt.txt}
                          </span>
                          {p.estado === 'pagado' ? (
                            <button
                              type="button"
                              className="ios-btn ios-btn-ghost"
                              style={{ height: 32, fontSize: 12, marginTop: 6 }}
                              onClick={async () => {
                                try {
                                  const numero = await asegurarNumeroRecibo(p)
                                  setReciboListo({ ...p, numero_recibo: numero })
                                } catch (err) {
                                  alert('No se pudo generar el recibo: ' + (err.message || err))
                                }
                              }}
                            >
                              Recibo PDF
                            </button>
                          ) : null}
                          {p.estado !== 'anulado' ? (
                            <div className="ios-hstack" style={{ gap: 6, marginTop: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                              <button
                                type="button"
                                className="ios-btn ios-btn-ghost"
                                style={{ height: 30, fontSize: 11 }}
                                onClick={() => setEditPago({ ...p })}
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                className="ios-btn ios-btn-ghost"
                                style={{ height: 30, fontSize: 11, color: 'var(--red)' }}
                                onClick={() => anularPagoRow(p)}
                              >
                                Anular
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </div>
                    {abonosLista.length > 0 && (
                      <div style={{ padding: '0 12px 10px 56px', fontSize: 12, color: 'var(--label3)' }}>
                        <p style={{ fontWeight: 700, color: 'var(--label)', marginBottom: 6 }}>Abonos registrados</p>
                        {abonosLista.map((ab) => (
                          <div key={ab.id_abono} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                            <span>
                              {formatFecha(ab.fecha_pago)} · {formatMoney(ab.monto)}
                              {ab.numero_recibo ? ` · Recibo ${ab.numero_recibo}` : ''}
                            </span>
                            <button
                              type="button"
                              className="ios-btn ios-btn-ghost"
                              style={{ height: 26, fontSize: 10 }}
                              onClick={() => setReciboListo({
                                ...p,
                                monto: ab.monto,
                                monto_final: ab.monto,
                                fecha_pago: ab.fecha_pago,
                                numero_recibo: ab.numero_recibo,
                                metodo_pago: ab.metodo_pago,
                              })}
                            >
                              Recibo
                            </button>
                            <button
                              type="button"
                              className="ios-btn ios-btn-ghost"
                              style={{ height: 26, fontSize: 10, color: 'var(--red)' }}
                              onClick={() => eliminarAbono(ab.id_abono)}
                            >
                              Quitar
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    {esPendiente && (
                      <div style={{ padding: '0 12px 14px 56px' }}>
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            gap: 12,
                            padding: '12px 14px',
                            borderRadius: 16,
                            background: 'rgba(255,255,255,0.94)',
                            border: '0.5px solid var(--separator)',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
                          }}
                        >
                          <div style={{ flex: '1 1 180px', minWidth: 0 }}>
                            <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--label)', marginBottom: 4 }}>
                              <span
                                className="material-symbols-rounded"
                                style={{
                                  fontSize: 16,
                                  verticalAlign: 'text-bottom',
                                  marginRight: 4,
                                  color: iconoDeudaCritica ? 'var(--red)' : '#D97706',
                                }}
                              >
                                {iconoDeudaCritica ? 'warning' : 'schedule'}
                              </span>
                              {textoCintaCobro} · Saldo {formatMoney(saldoRestante)}
                              {abonadoCuota > 0 ? ` (de ${formatMoney(totalCuota)})` : ''}
                            </p>
                            <p style={{ fontSize: 11, color: 'var(--label3)', lineHeight: 1.45 }}>
                              Mensaje listo para WhatsApp con el monto y el período
                              {mesLbl ? ` (${mesLbl})` : ''}.
                            </p>
                          </div>
                          <div className="ios-hstack" style={{ gap: 10, flexShrink: 0 }}>
                            {urlWa ? (
                              <a
                                href={urlWa}
                                target="_blank"
                                rel="noreferrer"
                                className="ios-btn ios-btn-ghost"
                                style={{ height: 44, width: 44, padding: 0, borderRadius: 14, border: '1px solid rgba(37, 211, 102, 0.35)' }}
                                title="Abrir WhatsApp con mensaje de mensualidad pendiente"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <span className="material-symbols-rounded" style={{ fontSize: 24, color: '#25D366' }}>chat</span>
                              </a>
                            ) : (
                              <span
                                title="Agrega el teléfono del alumno en su ficha para enviar WhatsApp"
                                style={{
                                  height: 44,
                                  width: 44,
                                  borderRadius: 14,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  background: 'rgba(60,60,67,0.08)',
                                  opacity: 0.55,
                                  cursor: 'help',
                                }}
                              >
                                <span className="material-symbols-rounded" style={{ fontSize: 22, color: 'var(--label3)' }}>chat</span>
                              </span>
                            )}
                            <button
                              type="button"
                              className="ios-btn ios-btn-primary"
                              style={{ height: 44, padding: '0 18px', fontSize: 14, fontWeight: 700, gap: 6, display: 'inline-flex', alignItems: 'center' }}
                              onClick={() => abrirRegistrarCobro(p)}
                              disabled={busy}
                            >
                              <span className="material-symbols-rounded" style={{ fontSize: 20 }}>
                                {busy ? 'hourglass_empty' : 'task_alt'}
                              </span>
                              {busy ? 'Guardando…' : p.estado === 'parcial' ? 'Registrar abono' : 'Registrar cobro'}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <style jsx>{`
        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>

      {showModal && (
        <div
          className="ios-sheet-overlay anim-fade-in flex items-end sm:items-center justify-center p-0 sm:p-5"
          style={{ zIndex: 120 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-pago-titulo"
          onClick={() => setShowModal(false)}
        >
          <div
            className="ios-sheet anim-fade-up max-h-[92dvh] overflow-y-auto w-full sm:max-w-[520px] sm:!rounded-[28px]"
            style={{ boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ios-sheet-handle sm:hidden" aria-hidden />
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                padding: '0 20px 14px',
                borderBottom: '0.5px solid var(--separator)',
              }}
            >
              <div>
                <h2 id="modal-pago-titulo" style={{ fontSize: 20, fontWeight: 700, letterSpacing: -0.4 }}>
                  Registrar cobro
                </h2>
                <p style={{ fontSize: 12, color: 'var(--label3)', marginTop: 4, lineHeight: 1.35 }}>
                  Paso {wizardPaso} de 3 · {wizardPaso === 1 ? 'Elige el alumno' : wizardPaso === 2 ? 'Concepto y monto' : 'Método y confirmación'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  background: 'rgba(60,60,67,0.08)',
                  border: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
                aria-label="Cerrar"
              >
                <span className="material-symbols-rounded" style={{ fontSize: 20, color: 'var(--label2)' }}>close</span>
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div style={{ padding: '14px 16px 108px' }}>
                <div
                  style={{
                    marginBottom: 18,
                    padding: '12px 14px',
                    borderRadius: 14,
                    background: 'rgba(52,199,89,0.09)',
                    border: '0.5px solid rgba(52,199,89,0.28)',
                  }}
                >
                  <p style={{ fontSize: 12, fontWeight: 700, color: '#1A7A34', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className="material-symbols-rounded" style={{ fontSize: 18 }}>auto_awesome</span>
                    Al guardar
                  </p>
                  <ul style={{ fontSize: 12, color: 'var(--label2)', margin: 0, paddingLeft: 18, lineHeight: 1.55 }}>
                    <li>
                      Estado <strong>Pagado</strong>
                    </li>
                    <li>Monto sugerido según horario/alumno (siempre editable antes de guardar)</li>
                  </ul>
                </div>

                {wizardPaso === 1 && (
                <PagoFormSection titulo="Alumno">
                  <PagoRow label="Seleccionar *">
                    <select
                      required
                      value={form.id_alumno}
                      onChange={(e) => setForm((prev) => ({ ...prev, id_alumno: e.target.value }))}
                    >
                      <option value="">Elige un alumno…</option>
                      {alumnosDisciplina.map((a) => (
                        <option key={a.id_alumno} value={a.id_alumno}>
                          {a.apellidos}, {a.nombres} ({a.estado})
                        </option>
                      ))}
                    </select>
                  </PagoRow>
                  {alumSel ? (
                    <div style={{ padding: '6px 16px 12px', fontSize: 12, color: 'var(--label3)' }}>
                      {disciplina.nombre} · sugerido{' '}
                      <strong>{formatMoney(disciplina.principal ? (montoDisciplina(alumSel, 'taekwondo') || montoPensionAlumno(alumSel)) : montoDisciplina(alumSel, disciplina.codigo))}</strong>
                      {tienePensionPropiaEnDisciplina(alumSel, disciplina.codigo) ? ' · monto acordado' : ' · referencia plan/horario'}
                    </div>
                  ) : null}
                </PagoFormSection>
                )}

                {wizardPaso === 2 && (
                <PagoFormSection titulo="Detalle del pago">
                  <PagoRow label="Concepto">
                    <input
                      value={form.concepto}
                      onChange={(e) => setForm((prev) => ({ ...prev, concepto: e.target.value }))}
                      placeholder="Mensualidad"
                    />
                  </PagoRow>
                  <PagoRow label="Monto S/ *">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={form.monto}
                      onChange={(e) => setForm((prev) => ({ ...prev, monto: e.target.value }))}
                    />
                  </PagoRow>
                  <PagoRow label="Descuento">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={form.descuento}
                      onChange={(e) => setForm((prev) => ({ ...prev, descuento: e.target.value }))}
                      placeholder="0"
                    />
                  </PagoRow>
                  <PagoRow label="Atajo mes">
                    <input
                      type="month"
                      value={normalizeMonthInput(form.periodo_desde || form.mes_correspondiente)}
                      onChange={(e) => {
                        if (!e.target.value) return
                        const { periodo_desde, periodo_hasta } = periodoMesCalendario(e.target.value)
                        setForm((prev) => ({
                          ...prev,
                          periodo_desde,
                          periodo_hasta,
                          mes_correspondiente: `${e.target.value}-01`,
                        }))
                      }}
                    />
                  </PagoRow>
                  <PagoRow label="Cubre desde *">
                    <input
                      type="date"
                      required
                      value={form.periodo_desde || ''}
                      onChange={(e) => setForm((prev) => ({ ...prev, periodo_desde: e.target.value }))}
                    />
                  </PagoRow>
                  <PagoRow label="Cubre hasta *">
                    <input
                      type="date"
                      required
                      value={form.periodo_hasta || ''}
                      onChange={(e) => setForm((prev) => ({ ...prev, periodo_hasta: e.target.value }))}
                    />
                  </PagoRow>
                </PagoFormSection>
                )}

                {wizardPaso === 3 && (
                <>
                <PagoFormSection titulo="Cobro">
                  <PagoRow label="Fecha pago *">
                    <input
                      type="date"
                      required
                      value={form.fecha_pago}
                      onChange={(e) => setForm((prev) => ({ ...prev, fecha_pago: e.target.value }))}
                    />
                  </PagoRow>
                  <PagoRow label="Método *">
                    <select
                      value={form.metodo_pago}
                      onChange={(e) => setForm((prev) => ({ ...prev, metodo_pago: e.target.value }))}
                    >
                      <option value="efectivo">Efectivo</option>
                      <option value="transferencia">Transferencia</option>
                      <option value="yape">Yape</option>
                      <option value="plin">Plin</option>
                    </select>
                  </PagoRow>
                </PagoFormSection>

                <PagoFormSection titulo="Notas (opcional)">
                  <div style={{ padding: '10px 16px 12px' }}>
                    <textarea
                      value={form.observaciones}
                      onChange={(e) => setForm((prev) => ({ ...prev, observaciones: e.target.value }))}
                      placeholder="N.º de operación, yape, etc."
                      rows={3}
                      style={{
                        width: '100%',
                        minHeight: 72,
                        padding: 12,
                        border: 'none',
                        outline: 'none',
                        background: 'rgba(118,118,128,0.10)',
                        borderRadius: 10,
                        fontFamily: 'inherit',
                        fontSize: 14,
                        resize: 'vertical',
                      }}
                    />
                  </div>
                </PagoFormSection>
                </>
                )}
              </div>

              <div
                style={{
                  position: 'sticky',
                  bottom: 0,
                  left: 0,
                  right: 0,
                  background: 'rgba(242,242,247,0.96)',
                  backdropFilter: 'blur(20px)',
                  WebkitBackdropFilter: 'blur(20px)',
                  padding: '12px 16px 20px',
                  borderTop: '0.5px solid var(--separator)',
                  display: 'flex',
                  gap: 10,
                }}
              >
                <button
                  type="button"
                  onClick={() => (wizardPaso > 1 ? setWizardPaso((p) => p - 1) : setShowModal(false))}
                  className="ios-btn ios-btn-ghost"
                  style={{ flex: 1, height: 46 }}
                >
                  {wizardPaso > 1 ? 'Atrás' : 'Cancelar'}
                </button>
                <button type="submit" disabled={saving} className="ios-btn ios-btn-primary" style={{ flex: 2, height: 46 }}>
                  {saving ? 'Guardando…' : wizardPaso < 3 ? 'Siguiente' : 'Guardar cobro'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {cobroSheet && (
        <div
          className="ios-sheet-overlay anim-fade-in flex items-end sm:items-center justify-center p-0 sm:p-5"
          style={{ zIndex: 125 }}
          onClick={() => !cobroSaving && setCobroSheet(null)}
        >
          <div
            className="ios-sheet anim-fade-up max-h-[90dvh] overflow-y-auto w-full sm:max-w-[440px] sm:!rounded-[28px]"
            style={{ background: 'rgba(255,255,255,0.98)', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cobro-sheet-titulo"
          >
            <div className="ios-sheet-handle sm:hidden" aria-hidden />
            <div style={{ padding: '18px 20px 14px', borderBottom: '0.5px solid var(--separator)' }}>
              <h2 id="cobro-sheet-titulo" style={{ fontSize: 18, fontWeight: 700, letterSpacing: -0.3 }}>
                Registrar cobro recibido
              </h2>
              <p style={{ fontSize: 13, color: 'var(--label)', fontWeight: 600, marginTop: 8 }}>
                {cobroSheet.alumno
                  ? `${cobroSheet.alumno.apellidos}, ${cobroSheet.alumno.nombres}`
                  : '—'}
              </p>
              <p style={{ fontSize: 13, color: 'var(--label3)', marginTop: 4 }}>
                Total {formatMoney(montoCuota(cobroSheet))}
                {montoAbonado(cobroSheet) > 0 ? ` · Abonado ${formatMoney(montoAbonado(cobroSheet))}` : ''}
                {labelPeriodoPago(cobroSheet)
                  ? ` · ${labelPeriodoPago(cobroSheet)}`
                  : ''}
              </p>
            </div>

            <div style={{ padding: '14px 16px 18px' }}>
              <PagoFormSection titulo="Abono o cobro total">
                <PagoRow label="Monto S/ *">
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    max={saldoCuota(cobroSheet)}
                    value={cobroMonto}
                    onChange={(e) => setCobroMonto(e.target.value)}
                  />
                </PagoRow>
                <p style={{ fontSize: 11, color: 'var(--label3)', margin: '0 0 8px' }}>
                  Saldo pendiente: <strong>{formatMoney(saldoCuota(cobroSheet))}</strong>. Puedes cobrar en varias partes.
                </p>
                <PagoRow label="Fecha cobro *">
                  <input type="date" value={cobroFecha} onChange={(e) => setCobroFecha(e.target.value)} required />
                </PagoRow>
                <PagoRow label="Método *">
                  <select value={cobroMetodo} onChange={(e) => setCobroMetodo(e.target.value)}>
                    <option value="efectivo">Efectivo</option>
                    <option value="transferencia">Transferencia</option>
                    <option value="yape">Yape</option>
                    <option value="plin">Plin</option>
                  </select>
                </PagoRow>
              </PagoFormSection>
              <p style={{ fontSize: 11, color: 'var(--label3)', marginTop: 14, lineHeight: 1.45, padding: '0 4px' }}>
                Cada abono genera su recibo. Si el monto cubre el saldo, la cuota queda <strong>Pagada</strong>.
              </p>
            </div>

            <div
              style={{
                padding: '12px 16px calc(20px + env(safe-area-inset-bottom, 0px))',
                display: 'flex',
                gap: 10,
                borderTop: '0.5px solid var(--separator)',
                background: 'rgba(242,242,247,0.96)',
              }}
            >
              <button
                type="button"
                className="ios-btn ios-btn-ghost"
                style={{ flex: 1, height: 46 }}
                disabled={cobroSaving}
                onClick={() => setCobroSheet(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="ios-btn ios-btn-primary"
                style={{ flex: 2, height: 46 }}
                disabled={cobroSaving}
                onClick={ejecutarCobroPendiente}
              >
                {cobroSaving ? 'Guardando…' : 'Confirmar pago'}
              </button>
            </div>
          </div>
        </div>
      )}

      {editPago && (
        <div
          className="ios-sheet-overlay anim-fade-in flex items-end sm:items-center justify-center p-0 sm:p-5"
          style={{ zIndex: 126 }}
          onClick={() => !editSaving && setEditPago(null)}
        >
          <div
            className="ios-sheet anim-fade-up max-h-[90dvh] overflow-y-auto w-full sm:max-w-[480px] sm:!rounded-[28px]"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div style={{ padding: '18px 20px 14px', borderBottom: '0.5px solid var(--separator)' }}>
              <h2 style={{ fontSize: 18, fontWeight: 700 }}>Corregir pago</h2>
              <p style={{ fontSize: 13, color: 'var(--label3)', marginTop: 6 }}>
                Cambia monto, concepto, vencimiento o fechas. Los abonos ya cobrados se mantienen.
              </p>
            </div>
            <div style={{ padding: 16 }}>
              <PagoFormSection titulo="Datos del movimiento">
                <PagoRow label="Concepto">
                  <input value={editPago.concepto || ''} onChange={(e) => setEditPago((x) => ({ ...x, concepto: e.target.value }))} />
                </PagoRow>
                <PagoRow label="Monto S/">
                  <input type="number" step="0.01" value={editPago.monto} onChange={(e) => setEditPago((x) => ({ ...x, monto: e.target.value }))} />
                </PagoRow>
                <PagoRow label="Descuento S/">
                  <input type="number" step="0.01" value={editPago.descuento || 0} onChange={(e) => setEditPago((x) => ({ ...x, descuento: e.target.value }))} />
                </PagoRow>
                <PagoRow label="Vence">
                  <input type="date" value={editPago.fecha_vencimiento || ''} onChange={(e) => setEditPago((x) => ({ ...x, fecha_vencimiento: e.target.value }))} />
                </PagoRow>
                <PagoRow label="Periodo desde">
                  <input type="date" value={editPago.periodo_desde || ''} onChange={(e) => setEditPago((x) => ({ ...x, periodo_desde: e.target.value }))} />
                </PagoRow>
                <PagoRow label="Periodo hasta">
                  <input type="date" value={editPago.periodo_hasta || ''} onChange={(e) => setEditPago((x) => ({ ...x, periodo_hasta: e.target.value }))} />
                </PagoRow>
                {editPago.estado === 'pagado' ? (
                  <PagoRow label="Fecha cobro">
                    <input type="date" value={editPago.fecha_pago || ''} onChange={(e) => setEditPago((x) => ({ ...x, fecha_pago: e.target.value }))} />
                  </PagoRow>
                ) : null}
                <PagoRow label="Notas">
                  <textarea rows={2} value={editPago.observaciones || ''} onChange={(e) => setEditPago((x) => ({ ...x, observaciones: e.target.value }))} />
                </PagoRow>
              </PagoFormSection>
            </div>
            <div style={{ padding: '12px 16px 20px', display: 'flex', gap: 10, borderTop: '0.5px solid var(--separator)' }}>
              <button type="button" className="ios-btn ios-btn-ghost" style={{ flex: 1, height: 46 }} disabled={editSaving} onClick={() => setEditPago(null)}>Cancelar</button>
              <button type="button" className="ios-btn ios-btn-primary" style={{ flex: 2, height: 46 }} disabled={editSaving} onClick={guardarEdicionPago}>{editSaving ? 'Guardando…' : 'Guardar cambios'}</button>
            </div>
          </div>
        </div>
      )}

      {reciboListo && (
        <div
          className="ios-sheet-overlay anim-fade-in flex items-end sm:items-center justify-center p-0 sm:p-5"
          style={{ zIndex: 130 }}
          onClick={() => setReciboListo(null)}
        >
          <div
            className="ios-sheet anim-fade-up w-full sm:max-w-[420px] sm:!rounded-[28px]"
            style={{ background: '#fff', padding: 22 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <p style={{ fontSize: 12, fontWeight: 700, color: '#16a34a', marginBottom: 10 }}>Recibo de pago</p>
            <ReciboPreview ref={reciboPreviewRef} pago={reciboListo} academiaNombre={academiaNombre} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 18 }}>
              <button
                type="button"
                className="ios-btn ios-btn-primary"
                style={{ height: 44 }}
                disabled={reciboPdfSaving}
                onClick={async () => {
                  setReciboPdfSaving(true)
                  try {
                    const { generarReciboPdf } = await import('@/lib/academia/recibo-pdf')
                    await generarReciboPdf(reciboListo, {
                      academiaNombre,
                      element: reciboPreviewRef.current,
                    })
                  } catch (err) {
                    console.error(err)
                    window.alert(err?.message || 'No se pudo generar el PDF del recibo.')
                  } finally {
                    setReciboPdfSaving(false)
                  }
                }}
              >
                {reciboPdfSaving ? 'Generando PDF…' : 'Descargar recibo PDF'}
              </button>
              {reciboListo.alumno?.telefono ? (
                <a
                  href={waLink(
                    reciboListo.alumno.telefono,
                    `Hola, te enviamos el recibo ${reciboListo.numero_recibo || ''} de ${academiaNombre} por ${formatMoney(parseFloat(reciboListo.monto_final || reciboListo.monto))}. ¡Gracias!`,
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="ios-btn ios-btn-ghost"
                  style={{ height: 44, textDecoration: 'none' }}
                >
                  Enviar por WhatsApp
                </a>
              ) : null}
              <button type="button" className="ios-btn ios-btn-ghost" style={{ height: 44 }} onClick={() => setReciboListo(null)}>
                Listo
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}

function PagoFormSection({ titulo, children }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <p className="ios-form-section-title">{titulo}</p>
      <div className="ios-form-section" style={{ marginBottom: 0 }}>
        {children}
      </div>
    </div>
  )
}

function PagoRow({ label, children }) {
  return (
    <div className="ios-form-row">
      <span className="ios-form-row-label">{label}</span>
      {children}
    </div>
  )
}

function StatMini({ label, valor, color, icon }) {
  return (
    <div className="ios-card-flat" style={{ padding: 14, display: 'flex', alignItems: 'center', gap: 10 }}>
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: 10,
          background: `${color}18`,
          color,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <span className="material-symbols-rounded" style={{ fontSize: 20 }}>
          {icon}
        </span>
      </div>
      <div style={{ minWidth: 0 }}>
        <p
          style={{
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: -0.5,
            color: 'var(--label)',
            lineHeight: 1,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {valor}
        </p>
        <p style={{ fontSize: 11, color: 'var(--label3)', marginTop: 2, fontWeight: 500 }}>{label}</p>
      </div>
    </div>
  )
}
