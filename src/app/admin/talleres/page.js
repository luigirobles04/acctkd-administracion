'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { leerDisciplinaActiva } from '@/lib/academia/disciplina'

export default function TalleresRedirectPage() {
  const router = useRouter()
  useEffect(() => {
    const d = leerDisciplinaActiva()
    if (d === 'ballet') router.replace('/admin/ballet')
    else if (d === 'acrodance') router.replace('/admin/acrodance')
    else router.replace('/admin/mma')
  }, [router])
  return null
}
