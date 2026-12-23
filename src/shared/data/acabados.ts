/**
 * Acabados de carta: una capa puramente visual encima de la carta (foil, holo). NO cambia la carta, su `cardId` ni sus reglas: el motor,
 * el seed y los mazos no los conocen. «ninguno» es el comportamiento de siempre.
 *
 * (No confundir con `card.variante === 'full-art'`, que es un layout de la carta.)
 */
export const ACABADOS = [
  { id: 'ninguno', nombre: 'Normal', descripcion: 'Sin acabado' },
  { id: 'foil', nombre: 'Foil', descripcion: 'Brillo metálico' },
  { id: 'holo', nombre: 'Holo', descripcion: 'Reflejos de arcoíris' },
] as const

export type AcabadoId = (typeof ACABADOS)[number]['id']

export const ACABADO_INICIAL: AcabadoId = 'ninguno'

/** Un valor desconocido (versión vieja, dato corrupto, otra fuente) cae a «ninguno» en vez de romper el dibujo. */
export function normalizarAcabado(valor: unknown): AcabadoId {
  return ACABADOS.some((a) => a.id === valor) ? (valor as AcabadoId) : ACABADO_INICIAL
}
