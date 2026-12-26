'use client'

import BeltIcon from '@/components/ui/BeltIcon'

export default function CinturonPicker({ grados = [], value, onChange, disabled = false }) {
  return (
    <div className="academy-belt-picker" role="listbox" aria-label="Cinturón actual">
      {grados.map((g) => {
        const selected = String(value || '') === String(g.id_grado)
        return (
          <button
            key={g.id_grado}
            type="button"
            role="option"
            aria-selected={selected}
            disabled={disabled}
            className={`academy-belt-pick${selected ? ' active' : ''}`}
            onClick={() => onChange(String(g.id_grado))}
          >
            <BeltIcon grado={g} size={42} title={g.nombre} />
            <strong>{g.nombre}</strong>
            <span>{g.descripcion || `Nivel ${g.nivel ?? '—'}`}</span>
          </button>
        )
      })}
    </div>
  )
}
