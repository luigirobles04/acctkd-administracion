'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { disciplinaPorCodigo, leerDisciplinaActiva, listarDisciplinas } from '@/lib/academia/disciplina'
import { useDisciplinasCatalogo } from '@/lib/academia/useDisciplinasCatalogo'

export function useDisciplina() {
  const pathname = usePathname()
  const { disciplinas } = useDisciplinasCatalogo()
  const [codigo, setCodigo] = useState(() => {
    if (typeof window === 'undefined') return 'taekwondo'
    return leerDisciplinaActiva()
  })

  useEffect(() => {
    const sync = (ev) => {
      const next = ev?.detail?.codigo || leerDisciplinaActiva()
      setCodigo(next)
      if (typeof window !== 'undefined') localStorage.setItem('acctkd_disciplina', next)
    }
    sync()
    window.addEventListener('acctkd-disciplina', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('acctkd-disciplina', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [pathname])

  return disciplinaPorCodigo(codigo, disciplinas.length ? disciplinas : listarDisciplinas())
}
