'use client'

import { useId } from 'react'
import { colorCinturonVisible, colorPuntaCinturon, esCinturonClaro, esGradoDan, varianteCinturon } from '@/lib/academia/cinturon'

export default function BeltIcon({ grado, size = 28, title }) {
  const uid = useId().replace(/:/g, '')
  const color = colorCinturonVisible(grado)
  const variant = varianteCinturon(grado)
  const claro = esCinturonClaro(color)
  const dan = esGradoDan(grado?.nombre)
  const punta = colorPuntaCinturon(grado)
  const stroke = claro ? '#64748b' : shade(color, -46)
  const puntaStroke = punta ? (esCinturonClaro(punta) ? '#64748b' : shade(punta, -46)) : stroke
  const knot = variant === 'color' ? (claro ? '#e8eaed' : shade(color, -20)) : '#111111'
  const hi = claro ? '#ffffff' : shade(color, 42)
  const lo = claro ? '#d4d4d8' : shade(color, -18)
  const h = Math.round(size * 0.74)
  const fillId = `belt-fill-${uid}`
  const knotId = `belt-knot-${uid}`

  return (
    <svg
      width={size}
      height={h}
      viewBox="0 0 72 52"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      aria-label={title}
      style={{ display: 'block', flexShrink: 0, overflow: 'visible' }}
    >
      <defs>
        <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={hi} />
          <stop offset="42%" stopColor={color} />
          <stop offset="100%" stopColor={lo} />
        </linearGradient>
        <linearGradient id={knotId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={claro ? '#f8fafc' : shade(knot, 28)} />
          <stop offset="100%" stopColor={knot} />
        </linearGradient>
      </defs>
      <ellipse cx="36" cy="49.2" rx="16" ry="1.8" fill="rgba(15,23,42,0.12)" />
      <rect x="3" y="13" width="66" height="12.5" rx="4.2" fill={`url(#${fillId})`} stroke={stroke} strokeWidth="1.15" />
      {punta ? (
        <>
          <rect x="3" y="13" width="9.5" height="12.5" rx="3.4" fill={punta} stroke={puntaStroke} strokeWidth="1.05" />
          <rect x="59.5" y="13" width="9.5" height="12.5" rx="3.4" fill={punta} stroke={puntaStroke} strokeWidth="1.05" />
        </>
      ) : null}
      <path
        d="M28.4 24.2 L19.2 46.4 Q18.6 48.4 21.2 48.4 L28.6 48.4 Q30.6 48.4 31.1 46.6 L34.4 25.1 Z"
        fill={`url(#${fillId})`}
        stroke={stroke}
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
      <path
        d="M43.6 24.2 L52.8 46.4 Q53.4 48.4 50.8 48.4 L43.4 48.4 Q41.4 48.4 40.9 46.6 L37.6 25.1 Z"
        fill={`url(#${fillId})`}
        stroke={stroke}
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
      <rect x="26.2" y="8.4" width="19.6" height="19.2" rx="4" fill={`url(#${knotId})`} stroke={stroke} strokeWidth="1.15" />
      {dan ? <rect x="29.4" y="16.2" width="13.2" height="3.1" rx="1" fill="#e0b423" /> : null}
    </svg>
  )
}

function shade(hex, amount) {
  const raw = String(hex || '').replace('#', '')
  if (raw.length !== 6) return hex
  const num = parseInt(raw, 16)
  const r = Math.max(0, Math.min(255, (num >> 16) + amount))
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amount))
  const b = Math.max(0, Math.min(255, (num & 0xff) + amount))
  return `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`
}
