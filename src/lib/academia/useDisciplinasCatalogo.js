'use client'

import { useEffect, useState } from 'react'
import { listarProgramas } from '@/lib/services/programa.service'
import { listarDisciplinas, setDisciplinasCatalogo } from '@/lib/academia/disciplina'

export function useDisciplinasCatalogo() {
  const [disciplinas, setDisciplinas] = useState(listarDisciplinas())
  const [listo, setListo] = useState(false)

  useEffect(() => {
    let cancel = false
    function sync() {
      listarProgramas()
        .then((programas) => {
          if (cancel) return
          setDisciplinasCatalogo(programas)
          setDisciplinas(listarDisciplinas())
          setListo(true)
        })
        .catch(() => {
          if (!cancel) setListo(true)
        })
    }
    sync()
    window.addEventListener('acctkd-programas-updated', sync)
    return () => {
      cancel = true
      window.removeEventListener('acctkd-programas-updated', sync)
    }
  }, [])

  return { disciplinas, listo }
}