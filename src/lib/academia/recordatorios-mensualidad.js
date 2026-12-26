import { esMensualidadPago } from '@/lib/services/pagoAlerts.service'
import { labelPeriodoPago } from '@/lib/academia/periodo-pago'
import { saldoCuota } from '@/lib/academia/pago-cuota'
import { formatFecha } from '@/lib/utils/format'
import {
  mensajeRecordatorioMensualidad,
  telefonoWhatsAppAlumno,
} from '@/lib/academia/whatsapp-mensajes'
import { enviarWhatsAppTexto, whatsappEnvioConfigurado } from '@/lib/academia/whatsapp-envio'

const SELECT_PAGO = `
  id_pago, id_alumno, estado, fecha_vencimiento, monto, descuento, monto_final, monto_abonado,
  mes_correspondiente, periodo_desde, periodo_hasta, concepto,
  alumno:id_alumno(
    nombres, apellidos, telefono,
    apoderado:id_apoderado(nombres, telefono)
  ),
  concepto_pago(codigo)
`

function isoDia(fecha = new Date()) {
  return fecha.toISOString().slice(0, 10)
}

function sumarDias(iso, delta) {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + delta)
  return d.toISOString().slice(0, 10)
}

export const TIPOS_RECORDATORIO = [
  { tipo: 'antes_3d', offsetDias: 3 },
  { tipo: 'dia_vence', offsetDias: 0 },
]

export async function listarCuotasParaRecordatorio(sb, { hoyIso = isoDia(), tipo }) {
  const conf = TIPOS_RECORDATORIO.find((t) => t.tipo === tipo)
  if (!conf) return []
  const fechaVence = sumarDias(hoyIso, conf.offsetDias)

  const { data, error } = await sb
    .from('pago')
    .select(SELECT_PAGO)
    .in('estado', ['pendiente', 'parcial', 'vencido'])
    .eq('fecha_vencimiento', fechaVence)
    .limit(500)

  if (error) throw error
  return (data || []).filter((p) => esMensualidadPago(p) && saldoCuota(p) > 0.009)
}

async function yaEnviado(sb, { idPago, tipo, fechaVencimientoRef }) {
  const { data } = await sb
    .from('pago_recordatorio')
    .select('id_recordatorio')
    .eq('id_pago', idPago)
    .eq('tipo', tipo)
    .eq('fecha_vencimiento_ref', fechaVencimientoRef)
    .maybeSingle()
  return Boolean(data?.id_recordatorio)
}

export async function ejecutarRecordatoriosMensualidad(sb, {
  hoyIso = isoDia(),
  academiaNombre = process.env.NEXT_PUBLIC_ACADEMIA_NOMBRE || 'ACCTKD',
  dryRun = false,
  forzar = false,
} = {}) {
  const resumen = {
    hoy: hoyIso,
    api: whatsappEnvioConfigurado(),
    dryRun,
    enviados: 0,
    fallidos: 0,
    omitidos: 0,
    manual: 0,
    detalle: [],
  }

  const modoApi = process.env.RECORDATORIOS_WA_MODO === 'api' && whatsappEnvioConfigurado()
  if (!modoApi) {
    for (const { tipo } of TIPOS_RECORDATORIO) {
      const cuotas = await listarCuotasParaRecordatorio(sb, { hoyIso, tipo })
      resumen.manual += cuotas.length
      resumen.detalle.push({ tipo, pendientes: cuotas.length, modo: 'enlaces_wa' })
    }
    return resumen
  }

  const enabled = process.env.RECORDATORIOS_WA_ENABLED !== '0'
  if (!enabled) {
    resumen.omitidos += 1
    resumen.detalle.push({ info: 'RECORDATORIOS_WA_ENABLED=0' })
    return resumen
  }

  for (const { tipo } of TIPOS_RECORDATORIO) {
    const cuotas = await listarCuotasParaRecordatorio(sb, { hoyIso, tipo })
    for (const pago of cuotas) {
      const fv = String(pago.fecha_vencimiento).slice(0, 10)
      const alumno = pago.alumno
      const telefono = telefonoWhatsAppAlumno(alumno)
      const monto = saldoCuota(pago)
      const mesLabel = labelPeriodoPago(pago)
      const fechaVenceLabel = formatFecha(fv)

      if (!telefono) {
        resumen.omitidos += 1
        if (!dryRun && !forzar) {
          await sb.from('pago_recordatorio').upsert(
            {
              id_pago: pago.id_pago,
              tipo,
              fecha_vencimiento_ref: fv,
              telefono: null,
              estado: 'omitido',
              error: 'Sin teléfono de alumno o apoderado',
              mensaje: null,
            },
            { onConflict: 'id_pago,tipo,fecha_vencimiento_ref' },
          )
        }
        resumen.detalle.push({ id_pago: pago.id_pago, tipo, estado: 'omitido', motivo: 'sin_telefono' })
        continue
      }

      if (!forzar && !dryRun && (await yaEnviado(sb, { idPago: pago.id_pago, tipo, fechaVencimientoRef: fv }))) {
        resumen.omitidos += 1
        continue
      }

      const mensaje = mensajeRecordatorioMensualidad({
        alumno,
        monto,
        mesLabel,
        fechaVenceLabel,
        academiaNombre,
        tipo,
      })

      if (dryRun) {
        resumen.detalle.push({ id_pago: pago.id_pago, tipo, telefono, mensaje, estado: 'simulado' })
        continue
      }

      const envio = await enviarWhatsAppTexto({ telefono, mensaje })
      let estado = 'enviado'
      if (!envio.ok) {
        estado = envio.mode === 'sin_config' ? 'listo_manual' : 'fallido'
      }

      await sb.from('pago_recordatorio').upsert(
        {
          id_pago: pago.id_pago,
          tipo,
          fecha_vencimiento_ref: fv,
          telefono,
          estado,
          provider: envio.mode,
          provider_id: envio.providerId || null,
          mensaje,
          error: envio.error || null,
        },
        { onConflict: 'id_pago,tipo,fecha_vencimiento_ref' },
      )

      if (estado === 'enviado') resumen.enviados += 1
      else if (estado === 'listo_manual') resumen.manual += 1
      else if (estado === 'fallido') resumen.fallidos += 1
      else resumen.omitidos += 1

      resumen.detalle.push({
        id_pago: pago.id_pago,
        tipo,
        telefono,
        estado,
        error: envio.error,
      })
    }
  }

  return resumen
}