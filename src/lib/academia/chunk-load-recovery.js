'use client'

import { useEffect } from 'react'

const RELOAD_KEY = 'acctkd_chunk_reload'

export function mensajeEsChunkLoadError(message) {
  if (!message) return false
  const s = String(message)
  return /Loading chunk|ChunkLoadError|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(s)
}

/** Tras un deploy, la primera navegación puede pedir un JS viejo; recarga una vez. */
export function useChunkLoadRecovery() {
  useEffect(() => {
    function intentarRecarga(reason) {
      if (!mensajeEsChunkLoadError(reason)) return
      try {
        const last = sessionStorage.getItem(RELOAD_KEY)
        const now = Date.now()
        if (last && now - Number(last) < 20_000) return
        sessionStorage.setItem(RELOAD_KEY, String(now))
      } catch {
        /* ignore */
      }
      window.location.reload()
    }

    const onError = (e) => intentarRecarga(e?.message || e?.error?.message)
    const onRejection = (e) => intentarRecarga(e?.reason?.message || e?.reason)

    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onRejection)
    return () => {
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onRejection)
    }
  }, [])
}

export function reintentarAdminTrasError(error, reset) {
  if (mensajeEsChunkLoadError(error?.message)) {
    window.location.reload()
    return
  }
  reset()
}