import AdminLayout from '@/components/layout/AdminLayout'
import { SkeletonList } from '@/components/ui/Skeleton'

export default function PagosLoading() {
  return (
    <AdminLayout title="Pagos" subtitle="Cargando movimientos…">
      <div style={{ maxWidth: 1180, margin: '0 auto' }}>
        <SkeletonList rows={10} />
      </div>
    </AdminLayout>
  )
}