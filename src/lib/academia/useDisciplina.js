'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { disciplinaPorCodigo, leerDisciplinaActiva } from '@/lib/academia/disciplina'

export function useDisciplina() {
  const pathname = usePathname()
  const [codigo, setCodigo] = useState('taekwondo')

  useEffect(() => {
    const sync = () => {
      const next = leerDisciplinaActiva()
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

  return disciplinaPorCodigo(codigo)
}
