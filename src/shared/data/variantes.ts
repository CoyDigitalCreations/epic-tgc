/**
 * Variantes de carta: otra VERSIÓN de una carta que ya existe, pensada para vender. Una variante COMBINA, sin excluirse:
 *   - un acabado (foil o holo) sobre el arte que sea,
 *   - un arte alterno (otra ilustración),
 *   - el layout de arte a sangre completa (full art).
 * Eso permite «Idris normal», «Idris foil», «Idris arte Aurora + holo», «Idris arte Aurora full art + foil»… conviviendo. La carta de siempre
 * («normal») no es una variante: es lo que se ve si no se elige ninguna.
 *
 * Es una capa COSMÉTICA sobre el mismo `cardId`: el motor, el seed, los mazos (66 cartas por `cardId`) y el balance no se enteran.
 *
 * El catálogo (`variantes.json`) lo GENERA `npm run sync:variantes` a partir de `seed/FuenteVariantes.json` (que exporta el Card-Maker,
 * local y fuera de git, igual que FuenteArte). Las imágenes van en `public/cartas/variantes/{id}.webp`, NUNCA sueltas en `public/cartas/`:
 * la guardia de `fuentes.test.ts` exige que los .webp de ese nivel coincidan con las cartas del seed (y solo lee ese nivel).
 *
 * Hoy el catálogo está VACÍO a propósito: nadie ve nada nuevo hasta que haya contenido y cobro.
 */
import type { AnyCard } from '../types'
import { normalizarAcabado } from './acabados'
import type { AcabadoId } from './acabados'
import catalogo from './variantes.json'

/** Acabado que puede llevar una variante (el «ninguno» no es un acabado: es no tener). */
export type AcabadoVariante = Exclude<AcabadoId, 'ninguno'>

export interface VarianteCarta {
  /** Único y estable: `{cardId}--{slug}` (p. ej. `FB-010--aurora`). Es también el nombre del archivo de la imagen. */
  id: string
  /** Carta a la que pertenece. */
  cardId: string
  nombre: string
  acabado?: AcabadoVariante
  /** Ruta pública de la ilustración alterna (`/cartas/variantes/{id}.webp`); sin ella usa el arte de siempre. */
  imagen?: string
  /** Arte a sangre completa (el layout `full-art` que ya existe para las cartas). */
  fullArt?: boolean
  /** `gratis`: la puede elegir cualquiera; `tienda`: solo quien la tenga (propiedad verificada en servidor, fase de cobro). */
  adquisicion: 'gratis' | 'tienda'
}

/** Variante elegida por carta: `cardId` → `id` de una variante. Una carta sin elección se ve normal. */
export type VariantesElegidas = Record<string, string>

/** Arreglo mutable a propósito (lo llenan las pruebas); el código de la app solo lo lee. */
export const VARIANTES: VarianteCarta[] = [...(catalogo as VarianteCarta[])]

export const rutaImagenVariante = (id: string): string => `/cartas/variantes/${id}.webp`

/** Una variante idéntica a la carta normal no tiene sentido: tiene que cambiar algo visible. */
export const tieneEfectoVisual = (v: Pick<VarianteCarta, 'acabado' | 'imagen' | 'fullArt'>): boolean =>
  Boolean(v.acabado || v.imagen || v.fullArt)

/** Variantes que existen para una carta. */
export function variantesDeCarta(cardId: string | undefined): VarianteCarta[] {
  return cardId ? VARIANTES.filter((v) => v.cardId === cardId) : []
}

/**
 * Variantes que el jugador puede ELEGIR para una carta. Las `gratis` siempre; las de `tienda` solo se ofrecen mientras no exista la
 * propiedad verificada en servidor (cobro): en desarrollo (`incluirTienda`) para poder probarlas, y en producción NO, para no regalar lo
 * que se va a vender.
 */
export function variantesElegibles(cardId: string | undefined, incluirTienda: boolean = import.meta.env.DEV): VarianteCarta[] {
  return variantesDeCarta(cardId).filter((v) => v.adquisicion === 'gratis' || incluirTienda)
}

/** Cartas que tienen al menos una variante elegible, en orden de aparición del catálogo. */
export function cartasConVariantes(incluirTienda: boolean = import.meta.env.DEV): string[] {
  return [...new Set(VARIANTES.map((v) => v.cardId))].filter((id) => variantesElegibles(id, incluirTienda).length > 0)
}

/**
 * Variante que debe verse para `cardId` según lo que eligió su dueño, o undefined (= la carta normal). Un id desconocido, o de otra
 * carta, se ignora: nunca rompe el dibujo.
 */
export function varianteElegida(elegidas: VariantesElegidas | undefined, cardId: string | undefined): VarianteCarta | undefined {
  if (!elegidas || !cardId) return undefined
  const id = elegidas[cardId]
  if (typeof id !== 'string') return undefined
  return VARIANTES.find((v) => v.id === id && v.cardId === cardId)
}

/** Limpia lo guardado (JSON viejo, corrupto o de otra versión): solo quedan elecciones que hoy existen en el catálogo. */
export function normalizarVariantesElegidas(valor: unknown): VariantesElegidas {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return {}
  const limpio: VariantesElegidas = {}
  for (const [cardId, id] of Object.entries(valor)) {
    if (typeof id === 'string' && VARIANTES.some((v) => v.id === id && v.cardId === cardId)) limpio[cardId] = id
  }
  return limpio
}

/** Acabado de una variante con un valor desconocido caído a «ninguno» (dato corrupto en el catálogo). */
export const acabadoDe = (v: VarianteCarta | undefined): AcabadoId => normalizarAcabado(v?.acabado)

/** La carta que se pasa a `RenderCarta`: con el layout full art si la variante lo pide. Sin variante, la misma carta. */
export function aplicarVariante<T extends AnyCard>(carta: T, v: Pick<VarianteCarta, 'fullArt'> | undefined): T {
  return v?.fullArt ? { ...carta, variante: 'full-art' } : carta
}
