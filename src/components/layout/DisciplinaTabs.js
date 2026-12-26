'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { cambiarRutaDisciplina, guardarDisciplinaActiva } from '@/lib/academia/disciplina'
import { useDisciplinasCatalogo } from '@/lib/academia/useDisciplinasCatalogo'

export default function DisciplinaTabs({ activa }) {
  const router = useRouter()
  const pathname = usePathname()
  const [searchQs, setSearchQs] = useState('')
  const { disciplinas } = useDisciplinasCatalogo()

  useEffect(() => {
    function sync() {
      if (typeof window === 'undefined') return
      setSearchQs(window.location.search || '')
    }
    sync()
    window.addEventListener('popstate', sync)
    window.addEventListener('acctkd-disciplina', sync)
    return () => {
      window.removeEventListener('popstate', sync)
      window.removeEventListener('acctkd-disciplina', sync)
    }
  }, [pathname])

  function elegir(codigo) {
    if (codigo === activa) return
    guardarDisciplinaActiva(codigo)
    const dest = cambiarRutaDisciplina(pathname, searchQs, codigo)
    router.push(dest)
  }

  return (
    <div className="disciplina-tabs" role="tablist" aria-label="Disciplinas de la sede El Recreo">
      <p className="disciplina-tabs-sede">Sede El Recreo · elige la disciplina</p>
      <div className="disciplina-tabs-row">
        {disciplinas.map((d) => (
          <button
            key={d.codigo}
            type="button"
            role="tab"
            aria-selected={activa === d.codigo}
            className={`disciplina-tab ${activa === d.codigo ? 'active' : ''}`}
            style={{ '--disciplina-color': d.color }}
            onClick={() => elegir(d.codigo)}
          >
            <strong>{d.nombre}</strong>
            <span>{d.principal ? 'Principal' : 'Aparte'}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
