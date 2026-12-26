/** Envío server-side de texto por WhatsApp (Cloud API o webhook genérico). */

function normalizarTelefonoE164(telefono) {
  const n = String(telefono || '').replace(/\D/g, '')
  if (n.length < 9) return null
  return n.startsWith('51') ? n : `51${n}`
}

export function whatsappEnvioConfigurado() {
  if (process.env.WHATSAPP_SEND_WEBHOOK) return true
  if (process.env.WHATSAPP_CLOUD_TOKEN && process.env.WHATSAPP_CLOUD_PHONE_NUMBER_ID) return true
  return false
}

export async function enviarWhatsAppTexto({ telefono, mensaje }) {
  const to = normalizarTelefonoE164(telefono)
  if (!to) return { ok: false, mode: 'omitido', error: 'Teléfono inválido' }
  if (!mensaje?.trim()) return { ok: false, mode: 'omitido', error: 'Mensaje vacío' }

  const webhook = process.env.WHATSAPP_SEND_WEBHOOK
  if (webhook) {
    try {
      const headers = { 'Content-Type': 'application/json' }
      const secret = process.env.WHATSAPP_SEND_WEBHOOK_SECRET
      if (secret) headers.Authorization = `Bearer ${secret}`
      const res = await fetch(webhook, {
        method: 'POST',
        headers,
        body: JSON.stringify({ telefono: to, mensaje }),
      })
      const text = await res.text().catch(() => '')
      if (!res.ok) {
        return { ok: false, mode: 'webhook', error: text || res.statusText }
      }
      let providerId = null
      try {
        const json = JSON.parse(text)
        providerId = json.id || json.messageId || json.sid || null
      } catch {
        providerId = null
      }
      return { ok: true, mode: 'webhook', providerId }
    } catch (e) {
      return { ok: false, mode: 'webhook', error: e.message || String(e) }
    }
  }

  const token = process.env.WHATSAPP_CLOUD_TOKEN
  const phoneId = process.env.WHATSAPP_CLOUD_PHONE_NUMBER_ID
  if (token && phoneId) {
    try {
      const res = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to,
          type: 'text',
          text: { body: mensaje },
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        const errMsg = json?.error?.message || res.statusText
        return { ok: false, mode: 'cloud', error: errMsg }
      }
      const providerId = json?.messages?.[0]?.id || null
      return { ok: true, mode: 'cloud', providerId }
    } catch (e) {
      return { ok: false, mode: 'cloud', error: e.message || String(e) }
    }
  }

  return {
    ok: false,
    mode: 'sin_config',
    error: 'Configure WHATSAPP_CLOUD_TOKEN + WHATSAPP_CLOUD_PHONE_NUMBER_ID o WHATSAPP_SEND_WEBHOOK',
  }
}