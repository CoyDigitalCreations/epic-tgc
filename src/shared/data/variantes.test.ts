import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import {
  aplicarVariante,
  cartasConVariantes,
  variantesElegibles,
  normalizarVariantesElegidas,
  rutaImagenVariante,
  tieneEfectoVisual,
  VARIANTES,
  variantesDeCarta,
  varianteElegida,
} from './variantes'
import type { VarianteCarta } from './variantes'
import { ACABADOS } from './acabados'
import { ALL_CARDS, CARD_ART_IDS } from './paquetes'

const A: VarianteCarta = { id: 'FB-010--aurora', cardId: 'FB-010', nombre: 'Aurora', imagen: '/cartas/variantes/FB-010--aurora.webp', adquisicion: 'gratis' }
const B: VarianteCarta = { id: 'FB-010--foil', cardId: 'FB-010', nombre: 'Foil', acabado: 'foil', adquisicion: 'tienda' }

describe('catálogo REAL de variantes (guardia)', () => {
  const DIR = join(process.cwd(), 'public', 'cartas', 'variantes')

  it('cada entrada futura cumple las reglas: id `{cardId}--slug` único, carta que existe, algo visible que cambia y datos válidos', () => {
    const ids = VARIANTES.map((v) => v.id)
    expect(new Set(ids).size, 'ids repetidos').toBe(ids.length)
    const acabadosValidos: string[] = ACABADOS.filter((a) => a.id !== 'ninguno').map((a) => a.id)
    for (const v of VARIANTES) {
      expect(CARD_ART_IDS.has(v.cardId), `${v.id}: la carta ${v.cardId} no existe`).toBe(true)
      expect(v.id, `${v.id}: formato del id`).toMatch(new RegExp(`^${v.cardId}--[a-z0-9]+(-[a-z0-9]+)*$`))
      expect(tieneEfectoVisual(v), `${v.id}: es idéntica a la carta normal`).toBe(true)
      expect(['gratis', 'tienda'], `${v.id}: adquisicion`).toContain(v.adquisicion)
      if (v.acabado) expect(acabadosValidos, `${v.id}: acabado`).toContain(v.acabado)
      if (v.imagen) {
        expect(v.imagen, `${v.id}: ruta`).toBe(rutaImagenVariante(v.id))
        expect(existsSync(join(process.cwd(), 'public', v.imagen)), `${v.id}: falta ${v.imagen}`).toBe(true)
      }
    }
  })

  it('no hay imágenes huérfanas en public/cartas/variantes que el catálogo no use', () => {
    if (!existsSync(DIR)) return
    const enDisco = readdirSync(DIR).filter((f) => f.endsWith('.webp')).map((f) => `/cartas/variantes/${f}`).sort()
    expect(enDisco).toEqual(VARIANTES.flatMap((v) => (v.imagen ? [v.imagen] : [])).sort())
  })

  it('la subcarpeta NO contamina la guardia de fuentes: public/cartas/ solo tiene los .webp de las cartas del seed al nivel superior', () => {
    const arriba = readdirSync(join(process.cwd(), 'public', 'cartas')).filter((f) => f.endsWith('.webp')).map((f) => f.replace(/\.webp$/, ''))
    for (const id of arriba) expect(CARD_ART_IDS.has(id), `${id}.webp no es una carta del seed`).toBe(true)
  })
})

describe('variantes (con catálogo de ejemplo)', () => {
  beforeEach(() => {
    VARIANTES.push(A, B)
  })
  afterEach(() => {
    VARIANTES.length = 0
  })

  it('varianteElegida devuelve la variante que eligió el dueño para esa carta', () => {
    expect(varianteElegida({ 'FB-010': A.id }, 'FB-010')).toBe(A)
    expect(varianteElegida({ 'FB-010': B.id }, 'FB-010')).toBe(B)
  })

  it('sin elección, sin carta o con una carta distinta: la carta normal (undefined)', () => {
    expect(varianteElegida(undefined, 'FB-010')).toBeUndefined()
    expect(varianteElegida({}, 'FB-010')).toBeUndefined()
    expect(varianteElegida({ 'FB-010': A.id }, undefined)).toBeUndefined()
    expect(varianteElegida({ 'FB-010': A.id }, 'FB-011')).toBeUndefined()
  })

  it('una variante que no existe, o que es de OTRA carta, se ignora en vez de romper el dibujo', () => {
    expect(varianteElegida({ 'FB-010': 'inventada' }, 'FB-010')).toBeUndefined()
    expect(varianteElegida({ 'FB-011': A.id }, 'FB-011')).toBeUndefined()
  })

  it('variantesDeCarta lista las de esa carta', () => {
    expect(variantesDeCarta('FB-010').map((v) => v.id)).toEqual([A.id, B.id])
    expect(variantesDeCarta('FB-011')).toEqual([])
    expect(variantesDeCarta(undefined)).toEqual([])
  })

  it('normalizarVariantesElegidas conserva lo válido y descarta lo viejo, roto o ajeno', () => {
    expect(normalizarVariantesElegidas({ 'FB-010': A.id })).toEqual({ 'FB-010': A.id })
    expect(normalizarVariantesElegidas({ 'FB-010': 'borrada', 'FB-011': A.id, 'FB-012': 5 })).toEqual({})
    for (const raro of [null, undefined, 'x', 3, [], [A.id]]) expect(normalizarVariantesElegidas(raro)).toEqual({})
  })

  it('variantesElegibles: las gratis siempre; las de tienda solo si se piden (desarrollo)', () => {
    expect(variantesElegibles('FB-010', false).map((v) => v.id)).toEqual([A.id])
    expect(variantesElegibles('FB-010', true).map((v) => v.id)).toEqual([A.id, B.id])
    expect(variantesElegibles('FB-011', true)).toEqual([])
    expect(variantesElegibles(undefined, true)).toEqual([])
  })

  it('cartasConVariantes: sin repetir y sin cartas cuyas variantes están todas en tienda (producción)', () => {
    expect(cartasConVariantes(true)).toEqual(['FB-010'])
    VARIANTES.length = 0
    VARIANTES.push(B)
    expect(cartasConVariantes(false)).toEqual([])
    expect(cartasConVariantes(true)).toEqual(['FB-010'])
  })

  it('tieneEfectoVisual: una variante que no cambia nada no es una variante', () => {
    expect(tieneEfectoVisual({})).toBe(false)
    expect(tieneEfectoVisual({ acabado: 'holo' })).toBe(true)
    expect(tieneEfectoVisual({ imagen: '/x.webp' })).toBe(true)
    expect(tieneEfectoVisual({ fullArt: true })).toBe(true)
    expect(tieneEfectoVisual({ fullArt: false })).toBe(false)
  })
})

describe('aplicarVariante (layout full art)', () => {
  const carta = ALL_CARDS[0]

  it('sin variante, o sin full art, devuelve la MISMA carta', () => {
    expect(aplicarVariante(carta, undefined)).toBe(carta)
    expect(aplicarVariante(carta, { ...B })).toBe(carta)
  })

  it('con fullArt devuelve una copia con el layout a sangre completa, sin tocar la original', () => {
    const original = JSON.stringify(carta)
    const conFull = aplicarVariante(carta, { ...A, fullArt: true })
    expect(conFull.variante).toBe('full-art')
    expect(conFull.id).toBe(carta.id)
    expect(JSON.stringify(carta)).toBe(original)
  })
})
