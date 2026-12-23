import { describe, expect, it } from 'vitest'
import { ACABADO_INICIAL, ACABADOS, normalizarAcabado } from './acabados'

describe('catálogo de acabados', () => {
  it('ofrece «ninguno», «foil» y «holo», con nombres distintos', () => {
    expect(ACABADOS.map((a) => a.id)).toEqual(['ninguno', 'foil', 'holo'])
    expect(new Set(ACABADOS.map((a) => a.nombre)).size).toBe(ACABADOS.length)
  })

  it('el acabado inicial es «ninguno»: sin elegir nada, las cartas se ven como siempre', () => {
    expect(ACABADO_INICIAL).toBe('ninguno')
  })

  it('un valor desconocido cae a «ninguno» (dato viejo, corrupto o de otra fuente)', () => {
    for (const valido of ['ninguno', 'foil', 'holo']) expect(normalizarAcabado(valido)).toBe(valido)
    for (const raro of ['dorado', 'FOIL', '', 0, 1, null, undefined, {}, []]) expect(normalizarAcabado(raro)).toBe('ninguno')
  })
})
