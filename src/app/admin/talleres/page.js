'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { leerDisciplinaActiva } from '@/lib/academia/disciplina'

export default function TalleresRedirectPage() {
  const router = useRouter()
  useEffect(() => {
    const d = leerDisciplinaActiva()
    router.replace(d === 'ballet' ? '/admin/ballet' : '/admin/mma')
  }, [router])
  return null
}
