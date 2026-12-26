'use client'

import { useRef, useState } from 'react'
import MaestroAvatar from '@/components/maestros/MaestroAvatar'
import { validarFotoCarnet } from '@/lib/campeonato/validar-foto'
import { borrarFotoMaestro, subirFotoMaestro } from '@/lib/academia/foto-maestro-client'

export default function MaestroFotoEditor({ maestro, onChanged, compact = false }) {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [live, setLive] = useState(null)
  const actual = live ? { ...maestro, foto_url: live } : maestro
  const tieneFoto = Boolean(actual?.foto_url)

  async function elegirArchivo(file) {
    setError(null)
    const check = await validarFotoCarnet(file)
    if (!check.ok) {
      setError(check.error)
      return
    }
    if (!maestro?.id_maestro) return

    setBusy(true)
    try {
      const data = await subirFotoMaestro(maestro.id_maestro, check.uploadFile)
      setLive(data.foto_url || null)
      onChanged?.(data.foto_url || null)
    } catch (err) {
      setError(err.message || 'No se pudo guardar la foto')
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  async function quitarFoto() {
    setError(null)
    if (!maestro?.foto_url && !live) return
    if (!window.confirm('¿Quitar la foto de este instructor?')) return
    setBusy(true)
    try {
      await borrarFotoMaestro(maestro.id_maestro)
      setLive(null)
      onChanged?.(null)
    } catch (err) {
      setError(err.message || 'No se pudo borrar la foto')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{
      display: 'flex',
      flexDirection: compact ? 'column' : 'row',
      alignItems: compact ? 'center' : 'flex-start',
      gap: compact ? 8 : 14,
      flexWrap: 'wrap',
    }}>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        title={tieneFoto ? 'Cambiar foto' : 'Poner foto'}
        style={{ border: 'none', background: 'transparent', padding: 0, cursor: busy ? 'wait' : 'pointer' }}
      >
        <MaestroAvatar maestro={actual} size={compact ? 'md' : 'lg'} />
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) elegirArchivo(f)
        }}
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <p style={{ fontSize: 13, color: 'var(--academy-muted)', margin: 0 }}>
          Foto del instructor (JPG, PNG o WEBP · máx. 5 MB)
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="ios-btn ios-btn-ghost" style={{ height: 36 }} disabled={busy} onClick={() => inputRef.current?.click()}>
            {tieneFoto ? 'Cambiar foto' : 'Subir foto'}
          </button>
          {tieneFoto && (
            <button type="button" className="ios-btn ios-btn-ghost" style={{ height: 36 }} disabled={busy} onClick={quitarFoto}>
              Quitar
            </button>
          )}
        </div>
        {error && <p style={{ fontSize: 12, color: 'var(--red)', margin: 0 }}>{error}</p>}
      </div>
    </div>
  )
}