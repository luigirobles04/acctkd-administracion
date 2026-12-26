'use client'

import { useParams, useRouter } from 'next/navigation'
import { useEffect } from 'react'
import DisciplinaHome from '@/components/disciplina/DisciplinaHome'
import { codigoDesdeRutaAdmin } from '@/lib/academia/disciplinas-catalog'
/** Inscripción rápida en talleres (MMA, ballet, disciplinas nuevas, etc.). */
export default function DisciplinaDinamicaPage() {
  const params = useParams()
  const router = useRouter()
  const codigo = String(params?.disciplina || '')
  const deRuta = codigoDesdeRutaAdmin(`/admin/${codigo}`)

  useEffect(() => {
    if (!deRuta) router.replace('/admin/dashboard')
  }, [deRuta, router])

  if (!deRuta || deRuta !== codigo) return null

  if (codigo === 'taekwondo') {
    return null
  }

  return <DisciplinaHome codigo={codigo} />
}