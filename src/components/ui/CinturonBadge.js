'use client'

import { etiquetaCinturon } from '@/lib/academia/cinturon'
import BeltIcon from '@/components/ui/BeltIcon'

export default function CinturonBadge({ grado, compact = false, showLabel = true, plain = false }) {
  const label = etiquetaCinturon(grado)

  return (
    <span className={`academy-cinturon-badge${compact ? ' compact' : ''}${plain ? ' plain' : ''}`} title={label}>
      <BeltIcon grado={grado} size={compact ? 28 : 46} title={label} />
      {showLabel ? <span className="academy-cinturon-label">{label}</span> : null}
    </span>
  )
}
