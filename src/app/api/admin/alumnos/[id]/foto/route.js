import { NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase-server'
import { guardAdminSession } from '@/lib/admin-auth'
import { readUploadFile } from '@/lib/campeonato/upload-file'
import {
  BUCKET_ALUMNOS_FOTOS,
  extractFotoAlumnoPath,
  validarBufferFotoAlumno,
} from '@/lib/academia/foto-alumno'

export const dynamic = 'force-dynamic'

function idAlumnoDe(paramsId) {
  const id = Number(paramsId)
  if (!Number.isInteger(id) || id <= 0) return null
  return id
}

async function obtenerAlumnoFoto(sb, id) {
  const { data, error } = await sb
    .from('alumno')
    .select('id_alumno, foto_url')
    .eq('id_alumno', id)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function GET(request, { params }) {
  const denied = guardAdminSession(request, 'panel')
  if (denied) return denied

  try {
    const { id: rawId } = await params
    const id = idAlumnoDe(rawId)
    if (!id) return NextResponse.json({ error: 'Alumno inválido' }, { status: 400 })

    const sb = getSupabaseAdmin()
    const alumno = await obtenerAlumnoFoto(sb, id)
    if (!alumno) return NextResponse.json({ error: 'Alumno no encontrado' }, { status: 404 })

    const path = extractFotoAlumnoPath(alumno.foto_url)
    if (!path) return new Response('Sin foto', { status: 404 })

    const { data, error } = await sb.storage.from(BUCKET_ALUMNOS_FOTOS).download(path)
    if (error || !data) return new Response('No encontrada', { status: 404 })

    const ext = path.split('.').pop()?.toLowerCase()
    const type = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg'

    return new Response(data, {
      headers: {
        'Content-Type': type,
        'Cache-Control': 'private, max-age=3600',
      },
    })
  } catch (e) {
    return NextResponse.json({ error: e.message || 'Error al leer la foto' }, { status: 500 })
  }
}

export async function POST(request, { params }) {
  const denied = guardAdminSession(request, 'panel')
  if (denied) return denied

  try {
    const { id: rawId } = await params
    const id = idAlumnoDe(rawId)
    if (!id) return NextResponse.json({ error: 'Alumno inválido' }, { status: 400 })

    const formData = await request.formData()
    const file = formData.get('file')
    if (!file) return NextResponse.json({ error: 'Archivo requerido' }, { status: 400 })

    const { buffer } = await readUploadFile(file)
    const check = validarBufferFotoAlumno(buffer)
    if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 })

    const sb = getSupabaseAdmin()
    const alumno = await obtenerAlumnoFoto(sb, id)
    if (!alumno) return NextResponse.json({ error: 'Alumno no encontrado' }, { status: 404 })

    const path = `${id}/${Date.now()}.${check.ext}`
    const { error: upErr } = await sb.storage.from(BUCKET_ALUMNOS_FOTOS).upload(path, buffer, {
      contentType: check.mime,
      upsert: false,
    })
    if (upErr) throw upErr

    const { error: dbErr } = await sb.from('alumno').update({ foto_url: path }).eq('id_alumno', id)
    if (dbErr) {
      await sb.storage.from(BUCKET_ALUMNOS_FOTOS).remove([path])
      throw dbErr
    }

    const oldPath = extractFotoAlumnoPath(alumno.foto_url)
    if (oldPath && oldPath !== path) {
      await sb.storage.from(BUCKET_ALUMNOS_FOTOS).remove([oldPath])
    }

    return NextResponse.json({ ok: true, foto_url: path })
  } catch (e) {
    return NextResponse.json({ error: e.message || 'Error al guardar la foto' }, { status: 500 })
  }
}

export async function DELETE(request, { params }) {
  const denied = guardAdminSession(request, 'panel')
  if (denied) return denied

  try {
    const { id: rawId } = await params
    const id = idAlumnoDe(rawId)
    if (!id) return NextResponse.json({ error: 'Alumno inválido' }, { status: 400 })

    const sb = getSupabaseAdmin()
    const alumno = await obtenerAlumnoFoto(sb, id)
    if (!alumno) return NextResponse.json({ error: 'Alumno no encontrado' }, { status: 404 })

    const path = extractFotoAlumnoPath(alumno.foto_url)
    if (path) {
      await sb.storage.from(BUCKET_ALUMNOS_FOTOS).remove([path])
    }

    const { error: dbErr } = await sb.from('alumno').update({ foto_url: null }).eq('id_alumno', id)
    if (dbErr) throw dbErr

    return NextResponse.json({ ok: true, foto_url: null })
  } catch (e) {
    return NextResponse.json({ error: e.message || 'Error al borrar la foto' }, { status: 500 })
  }
}
