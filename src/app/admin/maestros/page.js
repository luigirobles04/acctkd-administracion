'use client'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import AdminLayout from '@/components/layout/AdminLayout'
import MaestroFormSheet from '@/components/maestros/MaestroFormSheet'
import { listarMaestros } from '@/lib/services/maestro.service'
import { listarHorarios } from '@/lib/services/turno.service'
import { listarProgramas } from '@/lib/services/programa.service'
import { formatTelefono, formatMoney } from '@/lib/utils/format'
import { SkeletonList } from '@/components/ui/Skeleton'
import MaestroAvatar from '@/components/maestros/MaestroAvatar'
import { useDisciplina } from '@/lib/academia/useDisciplina'
import { hrefDisciplina } from '@/lib/academia/disciplina'

export default function MaestrosPage() {
  const router = useRouter()
  const disciplina = useDisciplina()
  const [maestros, setMaestros] = useState([])
  const [turnos, setTurnos] = useState([])
  const [programaId, setProgramaId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)

  async function cargar() {
    setLoading(true)
    try {
      const programas = await listarProgramas()
      const idProg = programas.find((p) => p.codigo === disciplina.codigo)?.id_programa ?? null
      setProgramaId(idProg)
      const [m, h] = await Promise.all([
        listarMaestros({ soloActivos: true, idPrograma: idProg }),
        listarHorarios({ incluirInactivos: false }),
      ])
      setMaestros(m)
      setTurnos((h || []).filter((t) => t.id_programa === idProg))
    } catch (err) { console.error(err) }
    finally { setLoading(false) }
  }
  useEffect(() => { cargar() }, [disciplina.codigo])

  const filtrados = useMemo(() => {
    const t = search.toLowerCase().trim()
    if (!t) return maestros
    return maestros.filter(m =>
      [m.nombres, m.apellidos, m.dni, m.num_kukkiwon, m.correo]
        .filter(Boolean).join(' ').toLowerCase().includes(t),
    )
  }, [maestros, search])

  return (
    <AdminLayout
      title={`Instructores · ${disciplina.nombre}`}
      subtitle={`${maestros.length} activos en ${disciplina.nombre}`}
      actions={
        <button className="ios-btn ios-btn-primary" style={{ height: 38, padding: '0 16px', fontSize: 14 }}
          onClick={() => setShowForm(true)}>
          <span className="material-symbols-rounded" style={{ fontSize: 18 }}>add</span>
          <span className="hidden sm:inline">Nuevo maestro</span>
        </button>
      }>
      <div style={{ maxWidth: 1180, margin: '0 auto' }}>
        <div className="ios-searchbar" style={{ marginBottom: 16 }}>
          <span className="ios-searchbar-icon material-symbols-rounded" style={{ fontSize: 18 }}>search</span>
          <input type="search" placeholder="Buscar por nombre o DNI..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>

        <div className="ios-form-section" style={{ padding: 0 }}>
          {loading ? (
            <SkeletonList rows={6} />
          ) : filtrados.length === 0 ? (
            <div className="ios-empty">
              <span className="material-symbols-rounded ios-empty-icon">person_pin</span>
              <p style={{ fontSize: 15, color: 'var(--label2)', fontWeight: 500 }}>
                {search ? 'No se encontraron maestros' : 'Aún no has registrado maestros'}
              </p>
              {!search && (
                <button className="ios-btn ios-btn-primary" style={{ marginTop: 14, height: 42 }}
                  onClick={() => setShowForm(true)}>
                  <span className="material-symbols-rounded" style={{ fontSize: 18 }}>add</span>
                  Registrar primer maestro
                </button>
              )}
            </div>
          ) : (
            filtrados.map(m => (
              <div key={m.id_maestro} className="ios-data-row" onClick={() => router.push(hrefDisciplina(`/admin/maestros/${m.id_maestro}`, disciplina.codigo))}>
                <MaestroAvatar maestro={m} size="sm" />
                <div style={{ minWidth: 0 }}>
                  <p className="truncate-1" style={{ fontSize: 15, fontWeight: 600, letterSpacing: -0.2 }}>
                    {m.apellidos}, {m.nombres}
                  </p>
                  <p className="truncate-1" style={{ fontSize: 12, color: 'var(--label3)', marginTop: 2 }}>
                    {m.dan_nivel ? `${m.dan_nivel}° DAN` : 'Sin DAN'}
                    {m.especialidad ? ` · ${m.especialidad}` : ''}
                    {m.num_kukkiwon ? ` · Kukkiwon #${m.num_kukkiwon}` : ''}
                  </p>
                  <p className="truncate-1" style={{ fontSize: 11, color: 'var(--label3)', marginTop: 2 }}>
                    {formatTelefono(m.telefono)} {m.sueldo_mensual ? ` · ${formatMoney(m.sueldo_mensual)}/mes` : ''}
                  </p>
                </div>
                <div className="ios-hstack" style={{ gap: 10 }}>
                  {m.curso_coach_wt && (
                    <span className="ios-badge badge-green" title="Coach WT vigente">
                      <span className="material-symbols-rounded" style={{ fontSize: 12, marginRight: 2, verticalAlign: 'middle' }}>verified</span>
                      Coach WT
                    </span>
                  )}
                  <span className="material-symbols-rounded" style={{ fontSize: 18, color: 'var(--label4)' }}>chevron_right</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {showForm && (
        <MaestroFormSheet
          turnosDisponibles={turnos}
          idPrograma={programaId}
          usaGrados={disciplina.usaGrados}
          disciplinaNombre={disciplina.nombre}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); cargar() }}
        />
      )}

      <style jsx>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </AdminLayout>
  )
}
