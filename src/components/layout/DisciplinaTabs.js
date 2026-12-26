'use client'

import { useRouter } from 'next/navigation'
import { DISCIPLINAS, guardarDisciplinaActiva } from '@/lib/academia/disciplina'

export default function DisciplinaTabs({ activa }) {
  const router = useRouter()

  function elegir(codigo) {
    guardarDisciplinaActiva(codigo)
    if (codigo === 'taekwondo') router.push('/admin/dashboard')
    else router.push(`/admin/${codigo}`)
  }

  return (
    <div className="disciplina-tabs" role="tablist" aria-label="Disciplinas de la sede El Recreo">
      <p className="disciplina-tabs-sede">Sede El Recreo · elige la disciplina</p>
      <div className="disciplina-tabs-row">
        {DISCIPLINAS.map((d) => (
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
