'use client'
import { useEffect, useState } from 'react'
import AdminLayout from '@/components/layout/AdminLayout'
import { supabase } from '@/lib/supabase'
import { SkeletonList } from '@/components/ui/Skeleton'
import ModuleIcon from '@/components/ui/ModuleIcon'
import { Building2 } from 'lucide-react'

export default function SedesPage() {
  const [sedes, setSedes] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.from('sede').select('*').then(({ data }) => {
      setSedes(data || [])
      setLoading(false)
    })
  }, [])

  return (
    <AdminLayout title="Sedes">
      <div className="max-w-4xl mx-auto">
        <div className="grid md:grid-cols-2 gap-4">
          {loading ? (
            <div className="col-span-2 academy-card">
              <SkeletonList rows={3} />
            </div>
          ) : sedes.map(s => (
            <div key={s.id_sede} className="academy-card">
              <div className="flex items-center gap-3 mb-3">
                <ModuleIcon icon={Building2} bg="#e0e7ff" fg="#4f46e5" size={40} />
                <div>
                  <h3 className="font-bold" style={{ color: 'var(--academy-text, #0f172a)' }}>{s.nombre}</h3>
                  <span className={`badge ${s.activo ? 'badge-green' : 'badge-gray'}`}>
                    {s.activo ? 'Activa' : 'Inactiva'}
                  </span>
                </div>
              </div>
              <p className="text-sm" style={{ color: 'var(--academy-muted, #64748b)' }}>{s.direccion || '—'}</p>
              <p className="text-sm" style={{ color: 'var(--academy-muted, #64748b)' }}>{s.distrito}</p>
              {s.telefono && <p className="text-sm mt-1" style={{ color: 'var(--academy-muted, #64748b)' }}>Tel: {s.telefono}</p>}
            </div>
          ))}
        </div>
      </div>
    </AdminLayout>
  )
}
