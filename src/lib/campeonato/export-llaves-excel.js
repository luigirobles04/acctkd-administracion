import ExcelJS from 'exceljs'
import { agruparPorArea } from '@/lib/campeonato/bracket-export'
import { layoutCnuBracket } from '@/lib/campeonato/bracket-cnu-layout'
import { slugArchivo } from '@/lib/campeonato/export-utils'

const FILL = {
  yellow: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } },
  white: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } },
  gray: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8E8E8' } },
  red: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFC0000A' } },
  green: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCfce7' } },
}

const BORDER = { style: 'medium', color: { argb: 'FF111111' } }
const BOX = { style: 'thin', color: { argb: 'FF9CA3AF' } }

function safeMerge(ws, r1, c1, r2, c2) {
  try {
    ws.mergeCells(r1, c1, r2, c2)
  } catch {
    /* celda ya fusionada */
  }
}

function applyCell(ws, r, c, spec) {
  const cell = ws.getCell(r, c)
  const bg = spec.bg === 'gray' ? FILL.gray : FILL.white
  cell.fill = bg

  if (spec.v != null) cell.value = spec.v

  if (spec.chung) {
    cell.font = { bold: true, size: 10, color: { argb: 'FF1D4ED8' }, italic: spec.italic }
  } else if (spec.hong) {
    cell.font = { bold: true, size: 10, color: { argb: 'FFDC2626' }, italic: spec.italic }
  } else if (spec.bold) {
    cell.font = { ...(cell.font || {}), bold: true, size: spec.small ? 9 : 10, italic: spec.italic }
  } else if (spec.small) {
    cell.font = { size: 9, color: { argb: 'FF333333' } }
  } else if (spec.italic) {
    cell.font = { size: 10, italic: true, color: { argb: 'FF666666' } }
  }

  if (spec.matchNo) {
    cell.font = { bold: true, size: 11, color: { argb: 'FF000000' } }
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: false }
  } else if (spec.align) {
    cell.alignment = { horizontal: spec.align, vertical: 'middle', wrapText: false }
  } else {
    cell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: Boolean(spec.chung || spec.hong) }
  }

  const bracket = spec.border
    ? {
        top: spec.border.top ? BORDER : undefined,
        bottom: spec.border.bottom ? BORDER : undefined,
        left: spec.border.left ? BORDER : undefined,
        right: spec.border.right ? BORDER : undefined,
      }
    : {}

  if (spec.chung || spec.hong) {
    cell.border = {
      top: BOX,
      bottom: bracket.bottom || BOX,
      left: BOX,
      right: bracket.right || BOX,
    }
  } else if (spec.border) {
    cell.border = bracket
  }
}

function writeRoundHeaders(ws, layout, row) {
  const labels = layout.roundLabels || []
  if (!labels.length) return

  const positions = [2]
  let col = 4
  for (let i = 1; i < labels.length - 1; i++) {
    positions.push(col)
    col += 2
  }
  positions.push(col)

  labels.forEach((label, i) => {
    const c = positions[i] ?? 2 + i * 2
    const cell = ws.getCell(row, c)
    cell.value = label
    cell.font = { bold: true, size: 9, color: { argb: 'FF555555' } }
    cell.alignment = { horizontal: i === 0 ? 'left' : 'center', vertical: 'middle' }
  })
}

function rowTieneContenido(layout, r) {
  for (let c = 0; c < layout.cols; c++) {
    const v = layout.cells.get(`${r},${c}`)?.v
    if (v != null && String(v).trim() !== '') return true
  }
  return false
}

function rowTieneBorde(layout, r) {
  for (let c = 0; c < layout.cols; c++) {
    const b = layout.cells.get(`${r},${c}`)?.border
    if (b && (b.top || b.bottom || b.left || b.right)) return true
  }
  return false
}

function anchosLlave(pdfLike) {
  const cols = [{ width: 5 }, { width: pdfLike ? 48 : 28 }, { width: pdfLike ? 3 : 16 }]
  for (let i = 0; i < 10; i++) cols.push({ width: pdfLike ? (i % 2 === 0 ? 13 : 5.5) : i % 2 === 0 ? 3 : 10 })
  return cols
}

function writeCategoriaCnu(ws, cat, startRow, layoutOpts = {}) {
  const layout = layoutCnuBracket(cat.porRonda, {
    cancha: cat.cancha,
    inscritos: cat.inscritos,
    ...layoutOpts,
  })
  if (!layout) return startRow

  const pdfLike = Boolean(layoutOpts.pdfLike)
  const rowH = pdfLike ? 16 : 18
  const rowHArm = pdfLike ? 11 : 8
  const rowHEmpty = pdfLike ? 4 : 6
  const gapAfter = pdfLike ? 2 : 3

  const mergeEnd = Math.max(10, layout.cols)
  safeMerge(ws, startRow, 2, startRow, mergeEnd)
  const title = ws.getCell(startRow, 2)
  title.value = `Categoría ${cat.nombre}`
  title.fill = FILL.yellow
  title.font = { bold: true, size: 11 }
  title.alignment = { vertical: 'middle' }

  const headerRow = startRow + 1
  writeRoundHeaders(ws, layout, headerRow)

  let row = startRow + 2
  for (let r = 0; r < layout.rows; r++) {
    const hasContent = rowTieneContenido(layout, r)
    const hasArm = rowTieneBorde(layout, r)
    ws.getRow(row + r).height = hasContent ? rowH : hasArm ? rowHArm : rowHEmpty
    for (let c = 0; c < layout.cols; c++) {
      const spec = layout.cells.get(`${r},${c}`)
      applyCell(ws, row + r, c + 1, spec || {})
    }
  }

  for (const merge of layout.merges || []) {
    const m = merge.match(/([A-Z]+)(\d+):([A-Z]+)(\d+)/)
    if (!m) continue
    const [, c1, r1, c2, r2] = m
    const col1 = c1.charCodeAt(0) - 64
    const col2 = c2.charCodeAt(0) - 64
    safeMerge(ws, row + Number(r1) - 1, col1, row + Number(r2) - 1, col2)
    const merged = ws.getCell(row + Number(r1) - 1, col1)
    merged.fill = FILL.gray
    merged.alignment = { vertical: 'middle', wrapText: false }
  }

  return row + layout.rows + gapAfter
}

function addResumenSheet(wb, camp, resumen) {
  const ws = wb.addWorksheet('Resumen')
  safeMerge(ws, 1, 1, 1, 7)
  const h = ws.getCell(1, 1)
  h.value = `LLAVES KYORUGI · ${camp}`
  h.fill = FILL.red
  h.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } }

  const headers = ['Categoría', 'División', 'Género', 'Inscritos', 'Combates', 'Área', 'Llave']
  headers.forEach((t, i) => {
    const c = ws.getCell(3, i + 1)
    c.value = t
    c.fill = FILL.red
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  })

  let row = 4
  for (const r of resumen || []) {
    ws.getCell(row, 1).value = r.categoria
    ws.getCell(row, 2).value = r.division
    ws.getCell(row, 3).value = r.genero
    ws.getCell(row, 4).value = r.inscritos
    ws.getCell(row, 5).value = r.combates
    ws.getCell(row, 6).value = r.cancha
    ws.getCell(row, 7).value = r.llave
    if (r.llave === 'Sí') ws.getCell(row, 7).fill = FILL.green
    row++
  }
  ws.columns = [{ width: 36 }, { width: 14 }, { width: 10 }, { width: 10 }, { width: 10 }, { width: 12 }, { width: 8 }]
}

function addAreaSheet(wb, camp, areaNum, categorias, layoutOpts = {}) {
  const ws = wb.addWorksheet(`AREA ${areaNum}`)
  ws.views = [{ showGridLines: false, state: 'normal' }]

  safeMerge(ws, 1, 2, 1, 12)
  const h = ws.getCell(1, 2)
  h.value = `ÁREA # ${areaNum}`
  h.fill = FILL.yellow
  h.font = { bold: true, size: 14 }
  h.alignment = { vertical: 'middle' }

  ws.pageSetup = {
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    paperSize: 9,
    horizontalCentered: true,
  }
  ws.pageSetup.fitToHeight = 0

  let row = 3
  for (const cat of categorias) {
    row = writeCategoriaCnu(ws, cat, row, layoutOpts)
  }

  anchosLlave(Boolean(layoutOpts.pdfLike)).forEach((col, i) => {
    ws.getColumn(i + 1).width = col.width
  })
}

/** Genera buffer xlsx en servidor (ExcelJS no corre bien en browser) */
export async function buildLlavesExcelBuffer(data, opts = {}) {
  const camp = data.campeonato?.nombre || 'Campeonato'
  const areas = agruparPorArea(data.categorias, data.inscritosPorCat || {})
  const wb = new ExcelJS.Workbook()
  const layoutOpts = opts.pdfLike ? { pdfLike: true } : opts.compact ? { rowsPerMatch: 2 } : {}

  addResumenSheet(wb, camp, data.resumen)
  for (const n of [1, 2, 3]) {
    const cats = areas[n]
    if (!cats.length) continue
    addAreaSheet(wb, camp, n, cats, layoutOpts)
  }

  return wb.xlsx.writeBuffer()
}

export async function buildLlavesExcelResponse(data) {
  const buffer = await buildLlavesExcelBuffer(data)
  const camp = data.campeonato?.nombre || 'Campeonato'
  const filename = `llaves-kyorugi-${slugArchivo(camp)}.xlsx`
  return new Response(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}
