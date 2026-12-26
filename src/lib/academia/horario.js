/** Días ISO: 1 = lunes … 7 = domingo. Coincide con turno.dias_array. */
export const DIAS_HORARIO = [
  { n: 1, corto: 'Lun', codigo: 'L' },
  { n: 2, corto: 'Mar', codigo: 'Ma' },
  { n: 3, corto: 'Mié', codigo: 'M' },
  { n: 4, corto: 'Jue', codigo: 'J' },
  { n: 5, corto: 'Vie', codigo: 'V' },
  { n: 6, corto: 'Sáb', codigo: 'S' },
  { n: 7, corto: 'Dom', codigo: 'D' },
]

export const PRESETS_DIAS = [
  { id: '2maj', label: '2 días · Mar · Jue', dias: [2, 4] },
  { id: '2lm', label: '2 días · Lun · Mié', dias: [1, 3] },
  { id: '2mv', label: '2 días · Mié · Vie', dias: [3, 5] },
  { id: '3lmv', label: '3 días · Lun · Mié · Vie', dias: [1, 3, 5] },
  { id: '4lv', label: '4 días · Lun a Jue', dias: [1, 2, 3, 4] },
  { id: '5lv', label: '5 días · Lun a Vie', dias: [1, 2, 3, 4, 5] },
  { id: 'sab', label: 'Sábado', dias: [6] },
  { id: 'dly', label: 'Domingo', dias: [7] },
]

export function normalizarDias(dias) {
  return [...new Set((dias || []).map(Number).filter((n) => n >= 1 && n <= 7))].sort((a, b) => a - b)
}

export function etiquetaDias(dias) {
  const list = normalizarDias(dias)
  if (!list.length) return 'Sin días'
  const preset = PRESETS_DIAS.find((p) => p.dias.join() === list.join())
  if (preset) return preset.label
  return list.map((n) => DIAS_HORARIO.find((d) => d.n === n)?.corto || n).join(' · ')
}

export function codigoDias(dias) {
  const list = normalizarDias(dias)
  if (list.join() === '1,3,5') return 'L-M-V'
  if (list.join() === '2,4') return 'Ma-J'
  return list.map((n) => DIAS_HORARIO.find((d) => d.n === n)?.codigo || n).join('-')
}

export function horaCorta(hora) {
  if (!hora) return ''
  return String(hora).slice(0, 5)
}

export function horaAmPm(hora) {
  const corta = horaCorta(hora)
  if (!corta) return ''
  const [hRaw, m] = corta.split(':').map(Number)
  const suf = hRaw >= 12 ? 'PM' : 'AM'
  const h = hRaw % 12 || 12
  return `${h}:${String(m).padStart(2, '0')} ${suf}`
}

export function rangoHorario(inicio, fin) {
  if (!inicio) return ''
  return `${horaAmPm(inicio)} – ${horaAmPm(fin) || ''}`.trim()
}

export function nombreHorario({ dias, horaInicio, horaFin }) {
  const diasTxt = codigoDias(dias)
  const ini = horaAmPm(horaInicio)
  const fin = horaAmPm(horaFin)
  if (!ini) return diasTxt
  if (!fin) return `${diasTxt} ${ini}`
  const mismoPeriodo = ini.slice(-2) === fin.slice(-2)
  const inicioCorto = mismoPeriodo ? ini.replace(/\s[AP]M$/, '') : ini
  return `${diasTxt} ${inicioCorto} - ${fin}`
}

export function validarHorario({ dias, horaInicio, horaFin }) {
  const list = normalizarDias(dias)
  if (!list.length) return 'Elige al menos un día.'
  if (!horaInicio || !horaFin) return 'Indica hora de inicio y de fin.'
  if (horaCorta(horaFin) <= horaCorta(horaInicio)) return 'La hora de fin debe ser después del inicio.'
  return null
}