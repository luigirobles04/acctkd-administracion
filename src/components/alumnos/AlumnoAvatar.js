'use client'

import { useEffect, useState } from 'react'
import { iniciales } from '@/lib/utils/format'
import { cargarFotoAlumnoUrl, onFotoAlumnoChange } from '@/lib/academia/foto-alumno-client'

const SIZE_CLASS = {
  sm: 'ios-avatar ios-avatar-sm',
  md: 'ios-avatar',
  lg: 'ios-avatar ios-avatar-lg',
}

export default function AlumnoAvatar({ alumno, size = 'md', className = '', style }) {
  const id = alumno?.id_alumno
  const [live, setLive] = useState(null)
  const [srcByKey, setSrcByKey] = useState({})
  const fotoUrl = live && Number(live.id) === Number(id)
    ? live.fotoUrl
    : (alumno?.foto_url || null)
  const key = id && fotoUrl ? `${id}:${fotoUrl}` : null
  const src = key ? srcByKey[key] : null

  useEffect(() => {
    return onFotoAlumnoChange((changedId, nextUrl) => {
      if (Number(changedId) === Number(id)) {
        setLive({ id: changedId, fotoUrl: nextUrl || null })
      }
    })
  }, [id])

  useEffect(() => {
    if (!key || !id || !fotoUrl) return undefined
    let cancelled = false
    cargarFotoAlumnoUrl(id, fotoUrl).then((url) => {
      if (!cancelled && url) {
        setSrcByKey((prev) => (prev[key] ? prev : { ...prev, [key]: url }))
      }
    }).catch(() => {})
    return () => { cancelled = true }
  }, [key, id, fotoUrl])

  const cls = `${SIZE_CLASS[size] || SIZE_CLASS.md}${src ? ' has-foto' : ''}${className ? ` ${className}` : ''}`

  return (
    <div className={cls} style={{ overflow: 'hidden', ...style }} aria-hidden="true">
      {src ? (
        // Blob autenticado: next/image no aplica a object URLs.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      ) : (
        iniciales(alumno?.nombres, alumno?.apellidos)
      )}
    </div>
  )
}
