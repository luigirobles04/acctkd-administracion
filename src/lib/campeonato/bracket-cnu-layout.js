/** Layout árbol CNU (Campeonato Nacional Universitario) — como PDF oficial */

import { columnasBracket, colorByeEnBloque, rondasOrdenadas, bracketSlotsFromInscritos } from '@/lib/campeonato/bracket-export'

const ROWS_PER_MATCH = 4
export const COL_SEED = 0
export const COL_NAME = 1
export const COL_TEAM = 2
export const COL_BRACKET = 3

function fmtCombate(num, cancha) {
  if (!num && num !== 0) return ''
  const s = String(num).trim()
  if (s.includes('/')) return s
  const n = String(num).padStart(2, '0')
  return cancha ? `${cancha}/${n}` : n
}

function slotFromRaw(c, color = null) {
  if (!c?.nombres && !c?.id_linea) return { nombre: 'POR DEFINIR', academia: '', vacio: true, color }
  return { nombre: (c.nombres || 'POR DEFINIR').toUpperCase(), academia: c.academia || '', academia_logo: c.academia_logo || '', vacio: false, color }
}

/** Primera ronda completa: combates reales + byes (pasan directo a la siguiente ronda) */
export function entradasPrimeraRonda(porRonda, { inscritos = null } = {}) {
  const rondas = rondasOrdenadas(porRonda)
  if (!rondas.length) return []
  const dbMaxR = rondas[0]
  const slotsInfo = inscritos != null && inscritos >= 2
    ? bracketSlotsFromInscritos(inscritos)
    : { maxR: dbMaxR, expectedSlots: 2 ** (dbMaxR - 1) }
  const primeraRonda = porRonda[slotsInfo.maxR]?.length ? slotsInfo.maxR : dbMaxR
  const lista = (porRonda[primeraRonda] || []).sort((a, b) => a.match_numero - b.match_numero)
  const expectedSlots = slotsInfo.expectedSlots
  const byMatch = new Map(lista.map((m) => [m.match_numero, m]))
  const out = []

  for (let mn = 1; mn <= expectedSlots; mn++) {
    const m = byMatch.get(mn)
    if (!m || m.estado === 'vacío') {
      out.push({
        es_bye: false,
        vacio: true,
        numero_combate: '',
        chung: slotFromRaw(null),
        hong: slotFromRaw(null),
      })
      continue
    }
    out.push({
      es_bye: Boolean(m.es_bye),
      vacio: false,
      numero_combate: m.es_bye
        ? ''
        : (m.etiqueta_pista || m.orden_pista || m.orden_bracket || m.orden_llave || ''),
      chung: slotFromRaw(m.competidor1, m.color1 || (m.es_bye ? colorByeEnBloque(mn) : 'azul')),
      hong: m.es_bye ? null : slotFromRaw(m.competidor2, m.color2 || 'rojo'),
    })
  }

  return out
}

/** Cuenta competidores reales en entradas (byes + pares, sin slots vacíos). */
export function countPlayersInEntradas(entradas) {
  let n = 0
  for (const e of entradas || []) {
    if (!e || e.vacio) continue
    if (e.es_bye) {
      const p = e.chung?.vacio === false ? e.chung : e.hong
      if (p && !p.vacio) n++
      continue
    }
    if (e.chung && !e.chung.vacio) n++
    if (e.hong && !e.hong.vacio) n++
  }
  return n
}

/** Brazo horizontal desde la fila del jugador hacia la columna del conector */
function armFromPlayer(addBorder, row, toCol) {
  for (let c = COL_NAME; c <= toCol; c++) addBorder(row, c, { bottom: true })
}

/** @returns {{ rows: number, cols: number, cells: Map<string, CellSpec>, merges: string[], roundLabels: string[] }} */
export function layoutCnuBracket(
  porRonda,
  { cancha, inscritos = null, rowsPerMatch = ROWS_PER_MATCH, skipEmptySlots = false } = {},
) {
  const entradasAll = entradasPrimeraRonda(porRonda, { inscritos })
  const cols = columnasBracket(porRonda, { inscritos, numBlocks: entradasAll.length })
  let entradas = entradasAll
  if (skipEmptySlots) entradas = entradas.filter((e) => !e.vacio)
  if (!cols.length || !entradas.length) return null

  const rpm = Math.max(2, rowsPerMatch)
  const numBlocks0 = entradas.length
  const numRows = numBlocks0 * rpm
  const bracketCols = cols.length * 2 + 1
  const totalCols = 3 + bracketCols

  const cells = new Map()
  const merges = []

  const setValue = (r, c, spec) => {
    const key = `${r},${c}`
    const prev = cells.get(key) || {}
    cells.set(key, { ...prev, ...spec })
  }

  const addBorder = (r, c, b) => {
    const key = `${r},${c}`
    const prev = cells.get(key) || {}
    cells.set(key, { ...prev, border: { ...(prev.border || {}), ...b } })
  }

  const outRow = (roundIdx, mi) => {
    const span = rpm * 2 ** roundIdx
    return mi * span + span / 2 - 1
  }

  const drawPlayer = (r, p, seed, { chung = true, hong = false } = {}) => {
    setValue(r, COL_SEED, { v: seed, align: 'center', bold: true, bg: 'white' })
    setValue(r, COL_NAME, {
      v: p?.nombre || 'POR DEFINIR',
      bold: true,
      bg: 'gray',
      italic: p?.vacio,
      chung,
      hong,
      mergeAcademy: true,
    })
    setValue(r, COL_TEAM, { v: p?.academia || '', bg: 'gray', small: true, mergeAcademy: true })
    armFromPlayer(addBorder, r, COL_TEAM)
  }

  let seed = 1

  // ── Columna Name/Team + conector 1.ª ronda ──
  entradas.forEach((entry, bi) => {
    if (entry.vacio) return

    const rTop = bi * rpm
    const rBot = rTop + rpm - 1
    const rMid = rpm <= 2 ? rBot : rTop + 1
    const center = outRow(0, bi)

    if (entry.es_bye) {
      const p = entry.chung?.vacio === false ? entry.chung : entry.hong
      const hong = p?.color === 'rojo'
      drawPlayer(rTop, p, seed++, { chung: !hong, hong })
      armFromPlayer(addBorder, center, COL_BRACKET)
      return
    }

    drawPlayer(rTop, entry.chung, seed++, { chung: true })
    drawPlayer(rBot, entry.hong, seed++, { hong: true })

    for (let r = rTop; r <= rBot; r++) addBorder(r, COL_BRACKET, { right: true })
    addBorder(rTop, COL_BRACKET, { top: true })
    addBorder(rBot, COL_BRACKET, { bottom: true })

    if (entry.numero_combate) {
      setValue(rMid, COL_BRACKET, {
        v: fmtCombate(entry.numero_combate, cancha),
        align: 'center',
        bold: true,
        matchNo: true,
      })
    }
  })

  // 2 jugadores (1 bloque, 1 columna): salida vertical → gap → Winner
  if (cols.length === 1 && numBlocks0 === 1) {
    const mid = outRow(0, 0)
    addBorder(mid, COL_BRACKET, { bottom: true })
    addBorder(mid, COL_BRACKET + 1, { bottom: true })
  }

  // ── Rondas siguientes ──
  cols.forEach((col, roundIdx) => {
    if (roundIdx === 0) return

    const colBase = COL_BRACKET + roundIdx * 2
    const gapCol = colBase - 1
    const prevCol = colBase - 2
    const levelBlockCount = numBlocks0 / 2 ** (roundIdx - 1)

    col.combates.forEach((m, mi) => {
      const feedA = mi * 2
      const feedB = mi * 2 + 1
      const vTop = outRow(roundIdx - 1, feedA)
      const vBot = feedB < levelBlockCount ? outRow(roundIdx - 1, feedB) : vTop
      const mid = outRow(roundIdx, mi)

      // Brazos horizontales (como PDF: línea desde cada feeder hacia la vertical)
      for (const r of [vTop, vBot]) {
        addBorder(r, prevCol, { bottom: true })
        addBorder(r, gapCol, { bottom: true })
      }

      const rStart = Math.min(vTop, vBot)
      const rEnd = Math.max(vTop, vBot)
      for (let r = rStart; r <= rEnd; r++) addBorder(r, colBase, { right: true })
      addBorder(rStart, colBase, { top: true })
      addBorder(rEnd, colBase, { bottom: true })

      // Salida hacia siguiente ronda (o Winner)
      addBorder(mid, colBase, { bottom: true })
      if (roundIdx === cols.length - 1) {
        addBorder(mid, colBase + 1, { bottom: true })
      }

      if (m.numero_combate) {
        setValue(mid, colBase, {
          v: fmtCombate(m.numero_combate, cancha),
          align: 'center',
          bold: true,
          matchNo: true,
        })
      }
    })
  })

  for (let r = 0; r < numRows; r++) {
    if (cells.get(`${r},${COL_NAME}`)?.mergeAcademy) {
      merges.push(`B${r + 1}:C${r + 1}`)
    }
  }

  const roundLabels = ['Name / Team', ...cols.map((c) => c.label), 'Winner']

  return { rows: numRows, cols: totalCols, cells, merges, bracketCols: cols, roundLabels, entradas }
}

export function participantesPrimeraRonda(porRonda) {
  const rondas = rondasOrdenadas(porRonda)
  if (!rondas.length) return []
  const primera = rondas[0]
  const out = []
  for (const m of (porRonda[primera] || [])
    .filter((x) => x.estado !== 'vacío' && x.estado !== 'bye')
    .sort((a, b) => a.match_numero - b.match_numero)) {
    out.push(m.competidor1, m.competidor2)
  }
  return out
}

/** Fila central de un bloque o merge (misma fórmula que layoutCnuBracket) */
export function outRowCenter(roundIdx, mi) {
  const span = ROWS_PER_MATCH * 2 ** roundIdx
  return mi * span + span / 2 - 1
}

export { ROWS_PER_MATCH }
