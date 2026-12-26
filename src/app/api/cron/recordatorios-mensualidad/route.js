import { NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase-server'
import { ejecutarRecordatoriosMensualidad } from '@/lib/academia/recordatorios-mensualidad'

/** Recordatorios WhatsApp · 9:00 AM Lima ≈ 14:00 UTC */
export async function GET(request) {
  const auth = request.headers.get('authorization')
  const secret = process.env.CRON_SECRET
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const sb = getSupabaseAdmin()
    const resumen = await ejecutarRecordatoriosMensualidad(sb)
    return NextResponse.json({ ok: true, ...resumen })
  } catch (e) {
    return NextResponse.json({ error: e.message || 'Error en recordatorios' }, { status: 500 })
  }
}