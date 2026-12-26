export function Skeleton({ width = '100%', height = 12, style }) {
  return <div className="academy-skel" style={{ width, height, ...style }} aria-hidden />
}

export function SkeletonList({ rows = 6 }) {
  return (
    <div className="academy-skel-list" role="status" aria-label="Cargando">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="academy-skel-row">
          <Skeleton width={38} height={38} style={{ borderRadius: 999, flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            <Skeleton width="62%" height={12} />
            <Skeleton width="40%" height={10} style={{ marginTop: 8 }} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function SkeletonKpis({ count = 4 }) {
  return (
    <div className="academy-kpi-grid">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="academy-kpi-card">
          <Skeleton width={42} height={42} style={{ borderRadius: 11, marginBottom: 12 }} />
          <Skeleton width="48%" height={22} />
          <Skeleton width="70%" height={10} style={{ marginTop: 10 }} />
        </div>
      ))}
    </div>
  )
}
