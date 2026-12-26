import crypto from 'crypto'

function secret() {
  const s = process.env.SESSION_SECRET
  if (s) return s
  if (process.env.NODE_ENV === 'production') return null
  return 'acctkd-dev-session'
}

/** Sesión corta portal apoderados (solo lectura del alumno vinculado). */
export function createApoderadoToken({ id_alumno, expDias = 1 }) {
  if (!secret()) throw new Error('SESSION_SECRET no configurado')
  const exp = Date.now() + expDias * 24 * 3600 * 1000
  const payload = { kind: 'apoderado', id_alumno, exp }
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const sig = crypto.createHmac('sha256', secret()).update(body).digest('base64url')
  return `${body}.${sig}`
}

export function verifyApoderadoToken(token) {
  if (!secret() || !token?.includes('.')) return null
  const [body, sig] = token.split('.')
  const expected = crypto.createHmac('sha256', secret()).update(body).digest('base64url')
  if (sig !== expected) return null
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString())
    if (payload.kind !== 'apoderado' || !payload.id_alumno || payload.exp < Date.now()) return null
    return payload
  } catch {
    return null
  }
}

export function apoderadoTokenFromRequest(request) {
  const auth = request.headers.get('authorization')
  if (auth?.startsWith('Bearer ')) return verifyApoderadoToken(auth.slice(7))
  const cookie = request.headers.get('cookie') || ''
  const m = cookie.match(/(?:^|;\s*)acctkd_apoderado=([^;]+)/)
  if (m) return verifyApoderadoToken(decodeURIComponent(m[1]))
  return null
}