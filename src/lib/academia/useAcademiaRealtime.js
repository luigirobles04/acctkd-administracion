'use client'

import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'

const TABLAS = ['pago', 'pago_abono', 'alumno', 'matricula', 'asistencia_alumno', 'programa']

/** Refresco suave cuando otro usuario o pestaña cambia datos en Supabase. */
export function useAcademiaRealtime(onRefresh, { activo = true } = {}) {
  useEffect(() => {
    if (!activo || !supabase || typeof onRefresh !== 'function') return

    let timer = null
    const programar = () => {
      if (timer) return
      timer = window.setTimeout(() => {
        timer = null
        onRefresh()
        window.dispatchEvent(new Event('acctkd-academia-sync'))
      }, 400)
    }

    const channel = supabase
      .channel(`academia-sync-${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pago' }, programar)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pago_abono' }, programar)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'alumno' }, programar)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matricula' }, programar)
      .subscribe()

    const onVis = () => {
      if (document.visibilityState === 'visible') onRefresh()
    }
    document.addEventListener('visibilitychange', onVis)

    return () => {
      document.removeEventListener('visibilitychange', onVis)
      if (timer) window.clearTimeout(timer)
      supabase.removeChannel(channel)
    }
  }, [activo, onRefresh])
}

export { TABLAS }