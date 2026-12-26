import { NextResponse } from 'next/server'
import { guardAdminSession } from '@/lib/admin-auth'
import { getSupabaseAdmin } from '@/lib/supabase-server'
import {
  ejecutarRecordatoriosMensualidad,
  listarCuotasParaRecordatorio,
} from '@/lib/academia/recordatorios-mensualidad'
import { whatsappEnvioConfigurado } from '@/lib/academia/whatsapp-envio'
import { waLink, formatFecha } from '@/lib/utils/format'
import { mensajeRecordatorioMensualidad, telefonoWhatsAppAlumno } from '@/lib/academia/whatsapp-mensajes'
import { labelPeriodoPago } from '@/lib/academia/periodo-pago'
import { saldoCuota } from '@/lib/academia/pago-cuota'

export const dynamic = 'force-dynamic'

function hoyIso() {
  return new Date().toISOString().slice(0, 10)
}

export async function GET(request) {
  const denied = guardAdminSession(request, 'panel')
  if (denied) return denied

  try {
    const sb = getSupabaseAdmin()
    const hoy = hoyIso()
    const academiaNombre = process.env.NEXT_PUBLIC_ACADEMIA_NOMBRE || 'ACCTKD'

    const [t3, hoyVence, ultimos] = await Promise.all([
      listarCuotasParaRecordatorio(sb, { hoyIso: hoy, tipo: 'antes_3d' }),
      listarCuotasParaRecordatorio(sb, { hoyIso: hoy, tipo: 'dia_vence' }),
      sb
        .from('pago_recordatorio')
        .select('id_recordatorio, id_pago, tipo, estado, telefono, created_at, error')
        .gte('created_at', `${hoy}T00:00:00`)
        .order('created_at', { ascending: false })
        .limit(50),
    ])

    const preview = async (lista, tipo) =>
      lista.slice(0, 8).map((p) => {
        const alumno = p.alumno
        const tel = telefonoWhatsAppAlumno(alumno)
        const mensaje = mensajeRecordatorioMensualidad({
          alumno,
          monto: saldoCuota(p),
          mesLabel: labelPeriodoPago(p),
          fechaVenceLabel: formatFecha(p.fecha_vencimiento),
          academiaNombre,
          tipo,
        })
        return {
          id_pago: p.id_pago,
          alumno: alumno ? `${alumno.apellidos}, ${alumno.nombres}` : '—',
          telefono: tel,
          wa: tel ? waLink(tel, mensaje) : null,
        }
      })

    return NextResponse.json({
      apiConfigurada: whatsappEnvioConfigurado(),
      hoy,
      pendientes: {
        antes_3d: t3.length,
        dia_vence: hoyVence.length,
      },
      preview: {
        antes_3d: await preview(t3, 'antes_3d'),
        dia_vence: await preview(hoyVence, 'dia_vence'),
      },
      logHoy: ultimos.data || [],
    })
  } catch (e) {
    return NextResponse.json({ error: e.message || 'Error' }, { status: 500 })
  }
}

export async function POST(request) {
  const denied = guardAdminSession(request, 'panel')
  if (denied) return denied

  try {
    const body = await request.json().catch(() => ({}))
    const sb = getSupabaseAdmin()
    const resumen = await ejecutarRecordatoriosMensualidad(sb, {
      dryRun: Boolean(body.dryRun),
      forzar: Boolean(body.forzar),
    })
    return NextResponse.json({ ok: true, ...resumen })
  } catch (e) {
    return NextResponse.json({ error: e.message || 'No se pudo ejecutar' }, { status: 500 })
  }
}