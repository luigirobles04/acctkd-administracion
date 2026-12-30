'use client'

import { forwardRef } from 'react'
import { formatFecha, formatMoney, labelConceptoPago, etiquetaMetodoVisible } from '@/lib/utils/format'
import { camposRecibo, montoNetoPago } from '@/lib/academia/recibo'

function etiquetaEstado(estado) {
  const map = {
    pagado: 'Pagado',
    pendiente: 'Pendiente',
    vencido: 'Vencido',
    parcial: 'Pago parcial',
    anulado: 'Anulado',
  }
  const k = String(estado || 'pagado').toLowerCase()
  return map[k] || estado || 'Pagado'
}

function valorFila(pago, label, value) {
  if (label === 'Fecha') return formatFecha(pago?.fecha_pago)
  if (label === 'Método') return etiquetaMetodoVisible(pago, false)
  if (label === 'Estado') return etiquetaEstado(value)
  return String(value || '—')
}

const ReciboPreview = forwardRef(function ReciboPreview({ pago, academiaNombre = 'ACCTKD' }, ref) {
  const campos = camposRecibo(pago)
  const estado = String(pago?.estado || 'pagado')
  const concepto = labelConceptoPago(pago)
  const bruto = Number(pago?.monto || 0)
  const descuento = Number(pago?.descuento || 0)
  const neto = montoNetoPago(pago)
  const estadoCls =
    estado === 'pagado'
      ? 'academy-recibo-estado--ok'
      : estado === 'anulado'
        ? 'academy-recibo-estado--muted'
        : 'academy-recibo-estado--warn'

  return (
    <article ref={ref} className="academy-recibo academy-recibo-ticket academy-recibo-v2">
      <header className="academy-recibo-head">
        <div className="academy-recibo-brand">
          <span className="academy-recibo-logo" aria-hidden>
            <img src="/branding/academia-logo-sm.png" alt="" width={36} height={36} />
          </span>
          <div>
            <strong>{academiaNombre}</strong>
            <span>Comprobante de pago</span>
            <small>Sede El Recreo · Trujillo</small>
          </div>
        </div>
        <div className="academy-recibo-num">
          <b>N.º {campos.numero}</b>
          <em className={estadoCls}>{etiquetaEstado(estado)}</em>
        </div>
      </header>

      <div className="academy-recibo-concepto" aria-label="Concepto del pago">
        <span className="academy-recibo-concepto-label">Concepto</span>
        <p className="academy-recibo-concepto-text">{concepto}</p>
      </div>

      <dl className="academy-recibo-body">
        {campos.filas.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{valorFila(pago, label, value)}</dd>
          </div>
        ))}
      </dl>

      <div className="academy-recibo-totals">
        {descuento > 0 ? (
          <>
            <div className="academy-recibo-totals-row">
              <span>Subtotal</span>
              <strong>{formatMoney(bruto)}</strong>
            </div>
            <div className="academy-recibo-totals-row academy-recibo-totals-disc">
              <span>Descuento</span>
              <strong>− {formatMoney(descuento)}</strong>
            </div>
          </>
        ) : null}
        <div className="academy-recibo-total">
          <span>Total pagado</span>
          <strong>{formatMoney(neto)}</strong>
        </div>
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