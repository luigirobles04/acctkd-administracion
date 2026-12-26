import { NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase-server'
import { createApoderadoToken } from '@/lib/apoderado-session'

export const dynamic = 'force-dynamic'

function normalizaDni(v) {
  return String(v || '').replace(/\D/g, '')
}

export async function POST(request) {
  try {
    const { codigo, dni } = await request.json()
    const cod = String(codigo || '').trim().toUpperCase()
    const dniNorm = normalizaDni(dni)
    if (!cod || dniNorm.length < 6) {
      return NextResponse.json({ error: 'Ingresa código de alumno y DNI del apoderado o alumno' }, { status: 400 })
    }

    const sb = getSupabaseAdmin()
    const { data: alumno, error } = await sb
      .from('alumno')
      .select(
        'id_alumno, nombres, apellidos, codigo_alumno, dni, foto_url, estado, apoderado:id_apoderado(nombres, apellidos, dni, telefono)',
      )
      .ilike('codigo_alumno', cod)
      .maybeSingle()
    if (error) throw error
    if (!alumno) return NextResponse.json({ error: 'Código de alumno no encontrado' }, { status: 404 })

    const dniAlumno = normalizaDni(alumno.dni)
    const dniApo = normalizaDni(alumno.apoderado?.dni)
    if (dniNorm !== dniAlumno && dniNorm !== dniApo) {
      return NextResponse.json({ error: 'DNI no coincide con el alumno ni con el apoderado registrado' }, { status: 401 })
    }

    const token = createApoderadoToken({ id_alumno: alumno.id_alumno })
    const res = NextResponse.json({
      ok: true,
      token,
      alumno: {
        id_alumno: alumno.id_alumno,
        nombres: alumno.nombres,
        apellidos: alumno.apellidos,
        codigo_alumno: alumno.codigo_alumno,
        estado: alumno.estado,
      },
    })
    res.cookies.set('acctkd_apoderado', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 24 * 3600,
    })
    return res
  } catch (e) {
    return NextResponse.json({ error: e.message || 'Error de acceso' }, { status: 500 })
  }
}