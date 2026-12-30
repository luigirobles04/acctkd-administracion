import { jsPDF } from 'jspdf'
import html2canvas from 'html2canvas'
import { formatFecha, formatMoney, labelConceptoPago, etiquetaMetodoVisible } from '@/lib/utils/format'
import { camposRecibo, montoNetoPago } from './recibo'

function valorFila(pago, label, value) {
  if (label === 'Concepto') return labelConceptoPago(pago)
  if (label === 'Fecha') return formatFecha(pago?.fecha_pago)
  if (label === 'Método') return etiquetaMetodoVisible(pago, false)
  if (label === 'Descuento') return formatMoney(value)
  if (label === 'Estado') return String(value || 'pagado')
  return String(value || '—')
}

function nombreArchivoRecibo(pago) {
  const campos = camposRecibo(pago)
  return `recibo-${String(campos.numero).replace(/[^\w-]+/g, '_')}.pdf`
}

/** PDF del mismo bloque HTML que ves en el modal (sin hoja A5 vacía). */
export async function generarReciboPdfDesdeNodo(element, pago) {
  if (!element) throw new Error('Abre la vista previa del recibo antes de descargar.')
  const canvas = await html2canvas(element, {
    scale: Math.min(3, (typeof window !== 'undefined' && window.devicePixelRatio > 1) ? 2.5 : 2),
    backgroundColor: '#ffffff',
    useCORS: true,
    logging: false,
  })

  const marginMm = 5
  const anchoTicketMm = 96
  const altoImagenMm = (canvas.height / canvas.width) * (anchoTicketMm - marginMm * 2)
  const altoPaginaMm = Math.max(120, altoImagenMm + marginMm * 2)
  const doc = new jsPDF({
    unit: 'mm',
    format: [anchoTicketMm, altoPaginaMm],
    orientation: 'portrait',
  })

  doc.addImage(
    canvas.toDataURL('image/jpeg', 0.94),
    'JPEG',
    marginMm,
    marginMm,
    anchoTicketMm - marginMm * 2,
    altoImagenMm,
  )
  doc.save(nombreArchivoRecibo(pago))
}

/** Fallback sin DOM (poco usado); el flujo normal pasa `element` desde Pagos. */
export function generarReciboPdfManual(pago, { academiaNombre = 'ACCTKD' } = {}) {
  const doc = new jsPDF({ unit: 'mm', format: [96, 200], orientation: 'portrait' })
  const campos = camposRecibo(pago)
  const monto = montoNetoPago(pago)
  let y = 8

  doc.setFillColor(15, 23, 42)
  doc.roundedRect(4, y, 88, 22, 2, 2, 'F')
  doc.setFillColor(220, 38, 38)
  doc.rect(4, y + 22, 88, 1.2, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.text(academiaNombre, 8, y + 8, { maxWidth: 58 })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.text('Recibo de pago', 8, y + 14)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text(`N.º ${campos.numero}`, 90, y + 9, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(134, 239, 172)
  doc.text(String(pago?.estado || 'pagado').toUpperCase(), 90, y + 15, { align: 'right' })
  y += 30

  doc.setFillColor(255, 247, 237)
  doc.roundedRect(6, y, 84, 14, 2, 2, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7)
  doc.setTextColor(194, 65, 12)
  doc.text('CONCEPTO', 8, y + 5)
  doc.setFontSize(9)
  doc.setTextColor(15, 23, 42)
  doc.text(labelConceptoPago(pago), 8, y + 10, { maxWidth: 80 })
  y += 18

  campos.filas.forEach(([label, value]) => {
    doc.setDrawColor(226, 232, 240)
    doc.line(8, y, 88, y)
    y += 5
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(100, 116, 139)
    doc.text(label, 8, y)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(15, 23, 42)
    const val = valorFila(pago, label, value)
    doc.text(val, 88, y, { align: 'right', maxWidth: 54 })
    y += 6
  })

  y += 2
  doc.setFillColor(248, 250, 252)
  doc.roundedRect(8, y, 80, 16, 2, 2, 'F')
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(100, 116, 139)
  doc.text('Total pagado', 12, y + 6)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(15, 23, 42)
  doc.text(formatMoney(monto), 12, y + 13)
  y += 22

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(100, 116, 139)
  doc.text('Documento interno de la academia. Conservar como constancia de pago.', 8, y, { maxWidth: 80 })
  doc.save(nombreArchivoRecibo(pago))
}

export async function generarReciboPdf(pago, { academiaNombre = 'ACCTKD', element = null } = {}) {
  if (element) {
    await generarReciboPdfDesdeNodo(element, pago)
    return
  }
  generarReciboPdfManual(pago, { academiaNombre })
}

export function generarReporteMensualPdf({
  academiaNombre = 'ACCTKD',
  mesLabel,
  cobrado,
  pendientes,
  vencidos,
  asistenciaPct,
  morosos = [],
}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  doc.setFillColor(15, 23, 42)
  doc.rect(0, 0, 210, 32, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text(academiaNombre, 16, 14)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  doc.text(`Reporte mensual · ${mesLabel}`, 16, 23)

  doc.setTextColor(15, 23, 42)
  doc.setFontSize(12)
  let y = 46
  const kpi = (label, value) => {
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(100, 116, 139)
    doc.text(label, 16, y)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(15, 23, 42)
    doc.text(String(value), 90, y)
    y += 9
  }
  kpi('Ingresos cobrados', formatMoney(cobrado))
  kpi('Pagos pendientes', String(pendientes))
  kpi('Pagos vencidos', String(vencidos))
  kpi('Asistencia del mes', asistenciaPct == null ? '—' : `${asistenciaPct}%`)

  y += 6
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text('Alumnos con saldo pendiente', 16, y)
  y += 8
  doc.setFontSize(10)
  if (!morosos.length) {
    doc.setFont('helvetica', 'normal')
    doc.text('No hay mensualidades pendientes o vencidas.', 16, y)
  } else {
    morosos.slice(0, 28).forEach((m) => {
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(15, 23, 42)
      const line = `${m.nombre}  ·  ${formatMoney(m.monto)}  ·  ${m.estado}`
      doc.text(line.slice(0, 95), 16, y)
      y += 6
    })
  }

  const stamp = new Date().toISOString().slice(0, 10)
  doc.save(`reporte-academia-${stamp}.pdf`)
}