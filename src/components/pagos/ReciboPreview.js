'use client'

import { forwardRef } from 'react'
import { formatFecha, formatMoney, labelConceptoPago, etiquetaMetodoVisible } from '@/lib/utils/format'
import { camposRecibo } from '@/lib/academia/recibo'

function valorFila(pago, label, value) {
  if (label === 'Concepto') return labelConceptoPago(pago)
  if (label === 'Fecha') return formatFecha(pago?.fecha_pago)
  if (label === 'Método') return etiquetaMetodoVisible(pago, false)
  if (label === 'Descuento') return formatMoney(value)
  if (label === 'Estado') return String(value || 'pagado')
  return String(value || '—')
}

const ReciboPreview = forwardRef(function ReciboPreview({ pago, academiaNombre = 'ACCTKD' }, ref) {
  const campos = camposRecibo(pago)
  const estado = String(pago?.estado || 'pagado')

  return (
    <article ref={ref} className="academy-recibo academy-recibo-ticket">
      <header className="academy-recibo-head">
        <div className="academy-recibo-brand">
          <span className="academy-recibo-logo" aria-hidden>
            <img src="/branding/academia-logo-sm.png" alt="" width={36} height={36} />
          </span>
          <div>
            <strong>{academiaNombre}</strong>
            <span>Recibo de pago</span>
            <small>Constancia interna de la academia</small>
          </div>
        </div>
        <div className="academy-recibo-num">
          <b>N.º {campos.numero}</b>
          <em>{estado}</em>
        </div>
      </header>
      <dl className="academy-recibo-body">
        {campos.filas.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{valorFila(pago, label, value)}</dd>
          </div>
        ))}
      </dl>
      <div className="academy-recibo-total">
        <span>Total pagado</span>
        <strong>{formatMoney(campos.monto)}</strong>
      </div>
      <p className="academy-recibo-foot">
        Documento interno de la academia. Conservar como constancia de pago.
        <br />
        Gracias por entrenar con nosotros.
      </p>
    </article>
  )
})

export default ReciboPreview