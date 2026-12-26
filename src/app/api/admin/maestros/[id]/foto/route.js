import { NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase-server'
import { guardAdminSession } from '@/lib/admin-auth'
import { readUploadFile } from '@/lib/campeonato/upload-file'
import {
  BUCKET_MAESTROS_FOTOS,
  extractFotoMaestroPath,
  validarBufferFotoMaestro,
} from '@/lib/academia/foto-maestro'

export const dynamic = 'force-dynamic'

function idMaestroDe(paramsId) {
  const id = Number(paramsId)
  if (!Number.isInteger(id) || id <= 0) return null
  return id
}

async function obtenerMaestroFoto(sb, id) {
  const { data, error } = await sb
    .from('maestro')
    .select('id_maestro, foto_url')
    .eq('id_maestro', id)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function GET(request, { params }) {
  const denied = guardAdminSession(request, 'panel')
  if (denied) return denied

  try {
    const { id: rawId } = await params
    const id = idMaestroDe(rawId)
    if (!id) return NextResponse.json({ error: 'Instructor inválido' }, { status: 400 })

    const sb = getSupabaseAdmin()
    const maestro = await obtenerMaestroFoto(sb, id)
    if (!maestro) return NextResponse.json({ error: 'No encontrado' }, { status: 404 })

    const path = extractFotoMaestroPath(maestro.foto_url)
    if (!path) return new Response('Sin foto', { status: 404 })

    const { data, error } = await sb.storage.from(BUCKET_MAESTROS_FOTOS).download(path)
    if (error || !data) return new Response('No encontrada', { status: 404 })

    const ext = path.split('.').pop()?.toLowerCase()
    const type = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg'
    const buf = Buffer.from(await data.arrayBuffer())
    return new Response(buf, {
      status: 200,
      headers: { 'Content-Type': type, 'Cache-Control': 'private, max-age=3600' },
    })
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}

export async function POST(request, { params }) {
  const denied = guardAdminSession(request, 'panel')
  if (denied) return denied

  try {
    const { id: rawId } = await params
    const id = idMaestroDe(rawId)
    if (!id) return NextResponse.json({ error: 'Instructor inválido' }, { status: 400 })

    const file = await readUploadFile(request)
    const buffer = Buffer.from(await file.arrayBuffer())
    const check = validarBufferFotoMaestro(buffer)
    if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 })

    const sb = getSupabaseAdmin()
    const maestro = await obtenerMaestroFoto(sb, id)
    if (!maestro) return NextResponse.json({ error: 'No encontrado' }, { status: 404 })

    const path = `maestro/${id}/foto.${check.ext}`
    const { error: upErr } = await sb.storage.from(BUCKET_MAESTROS_FOTOS).upload(path, buffer, {
      upsert: true,
      contentType: check.mime,
    })
    if (upErr) return NextResponse.json({ error: upErr.message }, { status: 500 })

    const { error: dbErr } = await sb.from('maestro').update({ foto_url: path }).eq('id_maestro', id)
    if (dbErr) return NextResponse.json({ error: dbErr.message }, { status: 500 })

    const oldPath = extractFotoMaestroPath(maestro.foto_url)
    if (oldPath && oldPath !== path) {
      await sb.storage.from(BUCKET_MAESTROS_FOTOS).remove([oldPath])
    }

    return NextResponse.json({ ok: true, foto_url: path })
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}

export async function DELETE(request, { params }) {
  const denied = guardAdminSession(request, 'panel')
  if (denied) return denied

  try {
    const { id: rawId } = await params
    const id = idMaestroDe(rawId)
    if (!id) return NextResponse.json({ error: 'Instructor inválido' }, { status: 400 })

    const sb = getSupabaseAdmin()
    const maestro = await obtenerMaestroFoto(sb, id)
    if (!maestro) return NextResponse.json({ error: 'No encontrado' }, { status: 404 })

    const path = extractFotoMaestroPath(maestro.foto_url)
    if (path) await sb.storage.from(BUCKET_MAESTROS_FOTOS).remove([path])

    const { error: dbErr } = await sb.from('maestro').update({ foto_url: null }).eq('id_maestro', id)
    if (dbErr) return NextResponse.json({ error: dbErr.message }, { status: 500 })

    return NextResponse.json({ ok: true, foto_url: null })
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}