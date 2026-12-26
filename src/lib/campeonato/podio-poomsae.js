/** Podios Poomsae — ranking por puntaje (0–10) al cerrar categoría */

import { fetchOrdenPoomsaeCampeonato } from '@/lib/campeonato/poomsae-orden'
import { MEDALLA_EMOJI, MEDALLA_LABEL } from '@/lib/campeonato/podio-kyorugi'
import { MIN_ACADEMIAS_PARA_PUNTOS } from '@/lib/campeonato/medallero'

export { MEDALLA_EMOJI, MEDALLA_LABEL }

/**
 * @param {{ participantes: Array<{ id_linea, dorsal, nombres, academia, puntaje, calificado }> }} cat
 */
export function calcularPodioPoomsaeCategoria(cat) {
  const lista = cat?.participantes || []
  if (!lista.length) return { estado: 'sin_inscritos', podio: null }

  const calificados = lista.filter((p) => p.calificado && p.puntaje != null)
  if (!calificados.length) return { estado: 'sin_calificar', podio: null }

  const todosListos = lista.every((p) => p.calificado && p.puntaje != null)
  if (!todosListos && !cat.cerrada) return { estado: 'en_curso', podio: null, progreso: { calificados: calificados.length, total: lista.length } }

  const ordenados = [...calificados].sort(
    (a, b) => b.puntaje - a.puntaje || a.id_linea - b.id_linea,
  )
  const oro = ordenados[0] || null
  const plata = ordenados[1] || null
  const marcaBronce = ordenados[2]?.puntaje
  const bronce = marcaBronce == null
    ? []
    : ordenados.filter((p, i) => i >= 2 && Number(p.puntaje) === Number(marcaBronce))

  return {
    estado: 'completo',
    podio: {
      oro: oro ? competidorPodio(oro) : null,
      plata: plata ? competidorPodio(plata) : null,
      bronce: bronce.map(competidorPodio).filter(Boolean),
    },
    progreso: { calificados: calificados.length, total: lista.length },
  }
}

function competidorPodio(p) {
  return {
    id_linea: p.id_linea,
    dorsal: p.dorsal || '',
    nombres: p.nombres || '',
    academia: p.academia || '',
    puntaje: p.puntaje,
  }
}

export async function fetchPodiosPoomsaeCampeonato(sb, idCampeonato) {
  const { categorias } = await fetchOrdenPoomsaeCampeonato(sb, idCampeonato)

  const podios = (categorias || []).map((cat) => {
    const { estado, podio, progreso } = calcularPodioPoomsaeCategoria({
      participantes: cat.participantes,
      cerrada: cat.cerrada,
    })
    const acadSet = new Set(
      (cat.participantes || []).map((p) => (p.academia || '').trim() || 'Sin academia'),
    )
    const academias_distintas = acadSet.size
    const suma_puntos = academias_distintas >= MIN_ACADEMIAS_PARA_PUNTOS
    return {
      grupo_key: cat.grupo_key,
      id_categoria: cat.id_categoria,
      modalidad_key: cat.modalidad_key,
      nombre: cat.nombre_display || cat.nombre,
      division: cat.division,
      genero: cat.genero,
      estado,
      inscritos: cat.inscritos,
      calificados: cat.calificados,
      academias_distintas,
      suma_puntos,
      progreso,
      podio,
    }
  })

  const resumen = {
    total: podios.length,
    completos: podios.filter((p) => p.estado === 'completo').length,
    enCurso: podios.filter((p) => p.estado === 'en_curso').length,
    sinCalificar: podios.filter((p) => p.estado === 'sin_calificar').length,
  }

  return { podios, resumen }
}
