'use client'

import { useEffect } from 'react'
import { mensajeEsChunkLoadError, reintentarAdminTrasError } from '@/lib/academia/chunk-load-recovery'

export default function AdminError({ error, reset }) {
  useEffect(() => {
    if (mensajeEsChunkLoadError(error?.message)) {
      reintentarAdminTrasError(error, reset)
    }
  }, [error, reset])
  return (
    <div
      style={{
        minHeight: '60vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        textAlign: 'center',
        gap: 12,
      }}
    >
      <p style={{ fontSize: 40, margin: 0 }} aria-hidden>
        ⚠️
      </p>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>No se pudo cargar esta pantalla</h1>
      <p style={{ fontSize: 14, color: 'var(--label3, #666)', maxWidth: 420, lineHeight: 1.5, margin: 0 }}>
        Puede ser un fallo temporal al cargar la página. Recarga o vuelve al inicio de la academia.
      </p>
      {process.env.NODE_ENV === 'development' && error?.message ? (
        <pre style={{ fontSize: 11, textAlign: 'left', maxWidth: 520, overflow: 'auto', opacity: 0.85 }}>
          {error.message}
        </pre>
      ) : null}
      <div style={{ display: 'flex', gap: 10, marginTop: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button
          type="button"
          className="ios-btn ios-btn-primary"
          style={{ height: 42, padding: '0 20px' }}
          onClick={() => reintentarAdminTrasError(error, reset)}
        >
          Reintentar
        </button>
        <button
          type="button"
          className="ios-btn ios-btn-ghost"
          style={{ height: 42, padding: '0 20px' }}
          onClick={() => {
            window.location.href = '/admin/dashboard'
          }}
        >
          Ir al inicio
        </button>
      </div>
    </div>
  )
}