'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import '@/app/academy-admin.css'

export default function ApoderadoLoginPage() {
  const router = useRouter()
  const [codigo, setCodigo] = useState('')
  const [dni, setDni] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const res = await fetch('/api/apoderado/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo, dni }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'No se pudo entrar')
      localStorage.setItem('acctkd_apoderado_token', json.token)
      localStorage.setItem('acctkd_apoderado_alumno', JSON.stringify(json.alumno))
      router.push('/apoderado/panel')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="academy-shell" style={{ minHeight: '100vh', justifyContent: 'center' }}>
      <div style={{ maxWidth: 400, margin: '40px auto', padding: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
          <Image src="/logo-transparent.png" alt="ACCTKD" width={48} height={48} />
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>Portal familias</h1>
            <p style={{ fontSize: 13, color: 'var(--academy-muted)', margin: 0 }}>Pagos, asistencia y eventos</p>
          </div>
        </div>
        <form onSubmit={onSubmit} className="academy-card" style={{ padding: 20 }}>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Código del alumno</label>
          <input
            className="ios-input"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            placeholder="Ej. CCTKD-0059"
            required
            autoComplete="off"
          />
          <label style={{ display: 'block', fontSize: 13, fontWeight: 600, margin: '14px 0 6px' }}>DNI (apoderado o alumno)</label>
          <input
            className="ios-input"
            value={dni}
            onChange={(e) => setDni(e.target.value)}
            placeholder="Documento de identidad"
            required
            inputMode="numeric"
          />
          {error ? <p style={{ color: '#dc2626', fontSize: 13, marginTop: 12 }}>{error}</p> : null}
          <button type="submit" className="ios-btn ios-btn-primary" style={{ width: '100%', marginTop: 18, height: 44 }} disabled={busy}>
            {busy ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
        <p style={{ textAlign: 'center', fontSize: 12, color: 'var(--academy-muted)', marginTop: 16 }}>
          ¿Eres staff? <Link href="/login">Acceso administración</Link>
        </p>
      </div>
    </div>
  )
}