/**
 * Reversos de carta que puede elegir el jugador. El índice es lo que se guarda (`eter.profiles.dorso`, CHECK 0-4): si se añade o se
 * reordena un patrón hay que mantenerlo en sincronía con esa restricción y con las cartas ya elegidas.
 */
export const DORSOS = [
  { id: 0, nombre: 'Retícula del Eje', descripcion: 'Rombos entrelazados' },
  { id: 1, nombre: 'Escamas', descripcion: 'Arcos que se solapan' },
  { id: 2, nombre: 'Marea', descripcion: 'Olas en reposo' },
  { id: 3, nombre: 'Cielo estrellado', descripcion: 'Estrellas dispersas' },
  { id: 4, nombre: 'Panal', descripcion: 'Celdas hexagonales' },
] as const

export type DorsoId = number

export const DORSO_INICIAL: DorsoId = 0

/**
 * Reversos «especiales»: una IMAGEN predefinida por nosotros (nunca subida por el jugador), pensados para vender. Conviven con los 5
 * patrones de arriba, que no se tocan. Ids en el rango 100-999 para no chocar con futuros patrones; ese rango es el que admite el
 * CHECK de `eter.profiles.dorso` tras la migración `20261222120000_eter_dorsos_especiales.sql` (que hay que APLICAR antes de añadir
 * el primero). Las imágenes viven en `public/dorsos/` (WebP optimizado: son estáticos que se despliegan con el build).
 *
 * Hoy el catálogo está VACÍO a propósito: nadie ve nada nuevo hasta que haya arte y cobro.
 */
export const ID_MIN_ESPECIAL = 100
export const ID_MAX_ESPECIAL = 999

export interface DorsoEspecial {
  id: DorsoId
  nombre: string
  descripcion: string
  /** Ruta pública, p. ej. `/dorsos/aurora.webp` (proporción de la carta, 744×1038). */
  imagen: string
  /** `gratis`: lo puede elegir cualquiera; `tienda`: se mostrará solo a quien lo tenga (propiedad verificada en servidor, fase de cobro). */
  adquisicion: 'gratis' | 'tienda'
}

/** Es un arreglo mutable a propósito (lo llenan las pruebas); el código de la app solo lo lee. */
export const DORSOS_ESPECIALES: DorsoEspecial[] = []

export function dorsoEspecialPorId(id: unknown): DorsoEspecial | undefined {
  return typeof id === 'number' ? DORSOS_ESPECIALES.find((d) => d.id === id) : undefined
}

/**
 * Reversos que un jugador puede ELEGIR hoy: los 5 patrones y los especiales gratuitos. Los de tienda no aparecen aquí hasta que exista
 * la propiedad verificada en servidor; sí se DIBUJAN si un rival los lleva (ver `normalizarDorso`).
 */
export function dorsosElegibles(): ReadonlyArray<{ id: DorsoId; nombre: string; descripcion: string }> {
  return [...DORSOS, ...DORSOS_ESPECIALES.filter((d) => d.adquisicion === 'gratis')]
}

/** Un valor desconocido (versión vieja, dato corrupto, otra fuente) cae al reverso inicial en vez de romper el dibujo. */
export function normalizarDorso(valor: unknown): DorsoId {
  if (typeof valor !== 'number' || !Number.isInteger(valor)) return DORSO_INICIAL
  if (valor >= 0 && valor < DORSOS.length) return valor
  return dorsoEspecialPorId(valor) ? valor : DORSO_INICIAL
}

/** Reverso del rival en una partida contra el bot: uno de los 5 o «auto». */
export type DorsoBotElegido = 'auto' | DorsoId

/** Cualquier valor que no sea «auto» ni un reverso válido vuelve a «auto». */
export function normalizarDorsoBot(valor: unknown): DorsoBotElegido {
  return valor === 'auto' ? 'auto' : typeof valor === 'number' && normalizarDorso(valor) === valor ? valor : 'auto'
}

/**
 * Reverso que lleva el bot. Con «auto» es SIEMPRE distinto al tuyo (para distinguir de un vistazo de quién es cada carta oculta) y
 * cambia con la semilla, así cada partida nueva puede estrenar uno. Con una elección explícita se respeta tal cual, incluso igual al tuyo.
 */
export function resolverDorsoBot(eleccion: DorsoBotElegido, propio: DorsoId, semilla: number): DorsoId {
  if (eleccion !== 'auto') return eleccion
  const otros = DORSOS.length - 1
  const salto = 1 + (((Math.trunc(semilla) % otros) + otros) % otros)
  return (propio + salto) % DORSOS.length
}
