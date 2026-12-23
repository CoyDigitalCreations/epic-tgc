import { describe, expect, it } from 'vitest'
import { catalogoDesdeFuente, idVariante, slugVariante, validarFuenteVariantes } from './fuenteVariantes'
import type { VarianteFuente } from './fuenteVariantes'

const CARTAS = new Set(['FB-010', 'FB-011'])
const WEBP = 'data:image/webp;base64,AAAA'
const ok = (extra: Partial<VarianteFuente> = {}): VarianteFuente => ({
  id: 'FB-010--aurora',
  cardId: 'FB-010',
  nombre: 'Aurora',
  acabado: 'holo',
  adquisicion: 'tienda',
  ...extra,
})

describe('slug e id', () => {
  it('quita acentos y símbolos', () => {
    expect(slugVariante('Aurora Boreal')).toBe('aurora-boreal')
    expect(slugVariante('  ¡Éter & Fuego!  ')).toBe('eter-fuego')
    expect(slugVariante('???')).toBe('')
  })
  it('el id es cardId--slug', () => {
    expect(idVariante('FB-010', 'Aurora Boreal')).toBe('FB-010--aurora-boreal')
  })
})

describe('validarFuenteVariantes', () => {
  it('acepta variantes válidas, con cualquier combinación', () => {
    const lista = [
      ok(),
      ok({ id: 'FB-010--arte', nombre: 'Arte', acabado: undefined, imageUrl: WEBP }),
      ok({ id: 'FB-010--completa', nombre: 'Completa', imageUrl: WEBP, fullArt: true }),
      ok({ id: 'FB-011--sangre', cardId: 'FB-011', nombre: 'Sangre', acabado: undefined, fullArt: true, adquisicion: 'gratis' }),
    ]
    expect(validarFuenteVariantes(lista, CARTAS).errores).toEqual([])
  })

  it('exige un ARRAY', () => {
    expect(validarFuenteVariantes({}, CARTAS).errores).toHaveLength(1)
    expect(validarFuenteVariantes(null, CARTAS).errores).toHaveLength(1)
  })

  const casos: Array<[string, unknown, string]> = [
    ['carta inexistente', ok({ cardId: 'NO', id: 'NO--aurora' }), 'no existe'],
    ['id que no coincide con cardId--nombre', ok({ id: 'FB-010--otro' }), 'el id debe ser'],
    ['acabado desconocido', ok({ acabado: 'diamante' as never }), 'acabado desconocido'],
    ['adquisicion inválida', ok({ adquisicion: 'regalo' as never }), 'adquisicion'],
    ['imagen que no es webp', ok({ imageUrl: 'data:image/png;base64,AAAA' }), 'WebP'],
    ['idéntica a la carta normal', ok({ acabado: undefined }), 'idéntica'],
    ['nombre sin letras', ok({ nombre: '???', id: 'FB-010--' }), 'identificador'],
    ['faltan datos', { id: 'x' }, 'faltan'],
  ]
  it.each(casos)('rechaza: %s', (_n, variante, texto) => {
    const { errores } = validarFuenteVariantes([variante], CARTAS)
    expect(errores.join('\n')).toContain(texto)
  })

  it('rechaza ids repetidos', () => {
    expect(validarFuenteVariantes([ok(), ok()], CARTAS).errores.join('\n')).toContain('repetido')
  })
})

describe('catalogoDesdeFuente', () => {
  it('quita la imagen embebida y deja solo la ruta; ordena por id', () => {
    const cat = catalogoDesdeFuente([ok({ id: 'FB-011--b', cardId: 'FB-011', nombre: 'B', imageUrl: WEBP }), ok({ acabado: 'foil' })])
    expect(cat.map((v) => v.id)).toEqual(['FB-010--aurora', 'FB-011--b'])
    expect(cat[1].imagen).toBe('/cartas/variantes/FB-011--b.webp')
    expect(JSON.stringify(cat)).not.toContain('base64')
  })
  it('no añade campos vacíos', () => {
    expect(Object.keys(catalogoDesdeFuente([ok()])[0]).sort()).toEqual(['acabado', 'adquisicion', 'cardId', 'id', 'nombre'])
  })
})
