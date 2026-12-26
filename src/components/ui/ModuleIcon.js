'use client'

import BeltKnotIcon from './BeltKnotIcon'

export default function ModuleIcon({
  icon: Icon,
  bg = '#dbeafe',
  fg = '#2563eb',
  size = 34,
  beltKnot = false,
  className = '',
}) {
  const iconSize = Math.round(size * 0.52)
  return (
    <span
      className={`academy-module-icon ${className}`.trim()}
      style={{
        width: size,
        height: size,
        background: bg,
        color: fg,
      }}
    >
      {beltKnot ? <BeltKnotIcon size={iconSize + 1} /> : Icon ? <Icon size={iconSize} strokeWidth={2.15} /> : null}
    </span>
  )
}
