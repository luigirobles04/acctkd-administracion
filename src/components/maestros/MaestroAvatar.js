'use client'

import { useEffect, useState } from 'react'
import { iniciales } from '@/lib/utils/format'
import { cargarFotoMaestroUrl } from '@/lib/academia/foto-maestro-client'

const SIZE_CLASS = {
  sm: 'ios-avatar ios-avatar-sm',
  md: 'ios-avatar',
  lg: 'ios-avatar ios-avatar-lg',
}

export default function MaestroAvatar({ maestro, size = 'md', className = '', style }) {
  const id = maestro?.id_maestro
  const [src, setSrc] = useState(null)
  const fotoUrl = maestro?.foto_url || null

  useEffect(() => {
    let cancelled = false
    setSrc(null)
    if (!id || !fotoUrl) return undefined
    cargarFotoMaestroUrl(id, fotoUrl).then((url) => {
      if (!cancelled) setSrc(url)
    }).catch(() => {})
    return () => { cancelled = true }
  }, [id, fotoUrl])

  const cls = `${SIZE_CLASS[size] || SIZE_CLASS.md}${src ? ' has-foto' : ''}${className ? ` ${className}` : ''}`

  return (
    <div className={cls} style={{ overflow: 'hidden', ...style }} aria-hidden="true">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      ) : (
        iniciales(maestro?.nombres, maestro?.apellidos)
      )}
    </div>
  )
}