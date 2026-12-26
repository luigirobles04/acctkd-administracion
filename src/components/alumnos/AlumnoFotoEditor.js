'use client'

import { useRef, useState } from 'react'
import AlumnoAvatar from '@/components/alumnos/AlumnoAvatar'
import { validarFotoCarnet } from '@/lib/campeonato/validar-foto'
import { borrarFotoAlumno, subirFotoAlumno } from '@/lib/academia/foto-alumno-client'

export default function AlumnoFotoEditor({
  alumno,
  pendingFile = null,
  pendingPreview = null,
  onPendingChange,
  onChanged,
  compact = false,
}) {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const persisted = Boolean(alumno?.id_alumno)
  const tieneFoto = Boolean(pendingFile || alumno?.foto_url || pendingPreview)

  async function elegirArchivo(file) {
    setError(null)
    const check = await validarFotoCarnet(file)
    if (!check.ok) {
      setError(check.error)
      return
    }

    if (!persisted) {
      onPendingChange?.({ file: check.uploadFile, preview: check.preview })
      return
    }

    setBusy(true)
    try {
      const data = await subirFotoAlumno(alumno.id_alumno, check.uploadFile)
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
    if (!persisted) {
      onPendingChange?.({ file: null, preview: null })
      if (inputRef.current) inputRef.current.value = ''
      return
    }
    if (!alumno?.foto_url) return
    if (!window.confirm('¿Quitar la foto de este alumno?')) return

    setBusy(true)
    try {
      await borrarFotoAlumno(alumno.id_alumno)
      onChanged?.(null)
    } catch (err) {
      setError(err.message || 'No se pudo borrar la foto')
    } finally {
      setBusy(false)
    }
  }

  const previewAlumno = pendingPreview
    ? { ...alumno, foto_url: null }
    : alumno

  return (
    <div style={{
      display: 'flex',
      flexDirection: compact ? 'column' : 'row',
      alignItems: compact ? 'center' : 'flex-start',
      gap: compact ? 8 : 14,
      flexWrap: 'wrap',
      flexShrink: 0,
    }}>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        title={tieneFoto ? 'Cambiar foto' : 'Poner foto'}
        style={{
          position: 'relative',
          border: 'none',
          background: 'transparent',
          padding: 0,
          cursor: busy ? 'wait' : 'pointer',
        }}
      >
        {pendingPreview ? (
          <div className="ios-avatar ios-avatar-lg has-foto" style={{ overflow: 'hidden' }}>
            {/* Preview local del archivo elegido, antes de guardar. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pendingPreview} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          </div>
        ) : (
          <AlumnoAvatar alumno={previewAlumno} size="lg" />
        )}
        <span
          style={{
            position: 'absolute',
            right: -2,
            bottom: -2,
            width: 22,
            height: 22,
            borderRadius: 999,
            background: 'var(--red, #E53935)',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 1px 4px rgba(0,0,0,0.2)',
          }}
        >
          <span className="material-symbols-rounded" style={{ fontSize: 14 }}>photo_camera</span>
        </span>
      </button>

      <div style={{ minWidth: 0, flex: compact ? undefined : 1 }}>
        {!compact && (
          <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Foto del alumno</p>
        )}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: compact ? 'center' : 'flex-start' }}>
          <button
            type="button"
            className="ios-btn ios-btn-ghost"
            style={{ height: 34, padding: '0 12px', fontSize: 13 }}
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            <span className="material-symbols-rounded" style={{ fontSize: 16 }}>
              {tieneFoto ? 'edit' : 'add_a_photo'}
            </span>
            {busy ? 'Guardando…' : tieneFoto ? 'Cambiar foto' : 'Poner foto'}
          </button>
          {tieneFoto && (
            <button
              type="button"
              className="ios-btn ios-btn-ghost"
              style={{ height: 34, padding: '0 12px', fontSize: 13, color: 'var(--red-dark, #B71C1C)' }}
              disabled={busy}
              onClick={quitarFoto}
            >
              <span className="material-symbols-rounded" style={{ fontSize: 16 }}>delete</span>
              Quitar foto
            </button>
          )}
        </div>
        {!compact && (
          <p style={{ fontSize: 12, color: 'var(--label3)', marginTop: 6 }}>
            JPG, PNG o foto del celular. Se puede cambiar o borrar cuando quieras.
          </p>
        )}
        {error && (
          <p role="alert" style={{ fontSize: 12, color: 'var(--red-dark, #B71C1C)', marginTop: 6 }}>{error}</p>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) elegirArchivo(file)
        }}
      />
    </div>
  )
}
