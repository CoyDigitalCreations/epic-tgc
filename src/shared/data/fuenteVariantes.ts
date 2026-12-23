/**
 * Formato de `seed/FuenteVariantes.json`: lo que EXPORTA el Card-Maker y lo que lee `npm run sync:variantes` (mismo patrón que
 * FuenteArte.json → sync:fuentes). Es un ARRAY de variantes; la ilustración, si la hay, viaja embebida como data URL WebP en `imageUrl`.
 *
 * Código puro y compartido: el Maker (navegador) y el script (Node) validan con las MISMAS reglas, así que lo que el Maker deja exportar
 * es lo que el sync acepta.
 */
import { ACABADOS } from './acabados'
import { rutaImagenVariante, tieneEfectoVisual } from './variantes'
import type { AcabadoVariante, VarianteCarta } from './variantes'

export interface VarianteFuente {
  id: string
  cardId: string
  nombre: string
  acabado?: AcabadoVariante
  fullArt?: boolean
  adquisicion: 'gratis' | 'tienda'
  /** Ilustración alterna como data URL `data:image/webp;base64,…`; sin ella la variante usa el arte de siempre. */
  imageUrl?: string
}

const ACABADOS_VALIDOS: string[] = ACABADOS.filter((a) => a.id !== 'ninguno').map((a) => a.id)

/** `Aurora Boreal` → `aurora-boreal` (sin acentos ni símbolos); vacío si no queda ningún carácter útil. */
export function slugVariante(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** Id estable de una variante: `{cardId}--{slug del nombre}`. Es también el nombre del archivo de la imagen. */
export const idVariante = (cardId: string, nombre: string): string => `${cardId}--${slugVariante(nombre)}`

/** `data:image/webp;base64,…` (el sync solo admite webp: es lo que `rutaImagenVariante` promete). */
export const esDataUrlWebp = (url: unknown): url is string => typeof url === 'string' && /^data:image\/webp;base64,.+/.test(url)

export interface ResultadoValidacion {
  errores: string[]
  variantes: VarianteFuente[]
}

/** Valida el contenido de FuenteVariantes.json. `cartasValidas` son los ids de carta que existen en el motor. Todo o nada: con errores no se escribe nada. */
export function validarFuenteVariantes(contenido: unknown, cartasValidas: ReadonlySet<string>): ResultadoValidacion {
  const errores: string[] = []
  if (!Array.isArray(contenido)) return { errores: ['FuenteVariantes.json debe ser un ARRAY de variantes ([{...}, {...}])'], variantes: [] }

  const variantes: VarianteFuente[] = []
  const vistos = new Set<string>()
  contenido.forEach((bruto, i) => {
    const v = (bruto ?? {}) as Record<string, unknown>
    const etiqueta = typeof v.id === 'string' && v.id ? v.id : `#${i + 1}`
    const falla = (msg: string) => errores.push(`${etiqueta}: ${msg}`)

    if (typeof v.id !== 'string' || typeof v.cardId !== 'string' || typeof v.nombre !== 'string' || !v.nombre.trim()) {
      return falla('faltan id, cardId o nombre')
    }
    if (!cartasValidas.has(v.cardId)) falla(`la carta ${v.cardId} no existe`)
    if (!slugVariante(v.nombre)) falla('el nombre no genera un identificador (usa letras o números)')
    else if (v.id !== idVariante(v.cardId, v.nombre)) falla(`el id debe ser ${idVariante(v.cardId, v.nombre)} (cardId--nombre)`)
    if (vistos.has(v.id)) falla('id repetido')
    vistos.add(v.id)
    if (v.acabado !== undefined && !ACABADOS_VALIDOS.includes(String(v.acabado))) falla(`acabado desconocido (${String(v.acabado)})`)
    if (v.adquisicion !== 'gratis' && v.adquisicion !== 'tienda') falla('adquisicion debe ser "gratis" o "tienda"')
    if (v.imageUrl !== undefined && !esDataUrlWebp(v.imageUrl)) falla('la imagen debe ser un data URL WebP (la conversión la hace el Maker)')
    if (!tieneEfectoVisual({ acabado: v.acabado as AcabadoVariante | undefined, imagen: v.imageUrl as string | undefined, fullArt: v.fullArt === true })) {
      falla('es idéntica a la carta normal: agrégale un acabado, un arte alterno o full art')
    }
    variantes.push(v as unknown as VarianteFuente)
  })
  return { errores, variantes }
}

/** Entrada de catálogo (sin los bytes de la imagen) a partir de una variante de la fuente. Orden estable por id para que el JSON no cambie sin motivo. */
export function catalogoDesdeFuente(variantes: VarianteFuente[]): VarianteCarta[] {
  return [...variantes]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((v) => ({
      id: v.id,
      cardId: v.cardId,
      nombre: v.nombre.trim(),
      ...(v.acabado ? { acabado: v.acabado } : {}),
      ...(v.imageUrl ? { imagen: rutaImagenVariante(v.id) } : {}),
      ...(v.fullArt ? { fullArt: true } : {}),
      adquisicion: v.adquisicion,
    }))
}
