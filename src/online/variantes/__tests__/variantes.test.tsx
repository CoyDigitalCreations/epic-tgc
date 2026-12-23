import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { VARIANTES } from '../../../shared/data/variantes'
import type { VarianteCarta } from '../../../shared/data/variantes'
import type { CardInstance } from '../../game'
import { MiniCard } from '../../components/MiniCard'
import { ProveedorCosmeticos } from '../../ProveedorCosmeticos'
import { guardarAcabadoLocal } from '../../acabados/acabadoApi'
import { guardarVarianteLocal, leerVariantesLocal } from '../variantesApi'
import { VariantesContext } from '../contexto'
import { ProveedorVariantes } from '../ProveedorVariantes'

const ARTE: VarianteCarta = { id: 'FB-010--aurora', cardId: 'FB-010', nombre: 'Aurora', imagen: '/cartas/variantes/FB-010--aurora.webp', adquisicion: 'gratis' }
const FOIL: VarianteCarta = { id: 'FB-010--foil', cardId: 'FB-010', nombre: 'Foil', acabado: 'foil', adquisicion: 'tienda' }
const COMPLETA: VarianteCarta = {
  id: 'FB-010--completa',
  cardId: 'FB-010',
  nombre: 'Aurora completa',
  imagen: '/cartas/variantes/FB-010--completa.webp',
  acabado: 'holo',
  fullArt: true,
  adquisicion: 'tienda',
}

const inst = (extra: Partial<CardInstance> = {}): CardInstance => ({ cardInstanceId: 'x', cardId: 'FB-010', owner: 'A', ...extra })

/** La capa de arte de RenderCarta es un `background: url(...)`: se busca la URL en el HTML pintado. */
const usaImagen = (container: HTMLElement, ruta: string) => container.innerHTML.includes(ruta)
/** El layout normal pinta el arte en 586px de alto; el full art a sangre completa no tiene ese bloque. */
const esFullArt = (container: HTMLElement) => !container.innerHTML.includes('height: 586px')

const conVariante = (v: VarianteCarta, owner: 'A' | 'B' = 'A') =>
  render(
    <VariantesContext.Provider value={{ A: owner === 'A' ? { 'FB-010': v.id } : {}, B: owner === 'B' ? { 'FB-010': v.id } : {} }}>
      <MiniCard inst={inst({ owner })} />
    </VariantesContext.Provider>,
  ).container

beforeEach(() => {
  window.localStorage.clear()
  VARIANTES.push(ARTE, FOIL, COMPLETA)
})
afterEach(() => {
  VARIANTES.length = 0
})

describe('variantesApi (copia local)', () => {
  it('sin nada guardado no hay elecciones', () => {
    expect(leerVariantesLocal()).toEqual({})
  })

  it('guarda, lee de vuelta y permite volver a la carta normal con null', () => {
    guardarVarianteLocal('FB-010', ARTE.id)
    expect(leerVariantesLocal()).toEqual({ 'FB-010': ARTE.id })
    guardarVarianteLocal('FB-010', null)
    expect(leerVariantesLocal()).toEqual({})
  })

  it('JSON roto en el almacenamiento se ignora en vez de romper', () => {
    window.localStorage.setItem('epic.variantes', '{no es json')
    expect(leerVariantesLocal()).toEqual({})
  })

  it('una elección cuya variante ya no existe en el catálogo se descarta al leer', () => {
    window.localStorage.setItem('epic.variantes', JSON.stringify({ 'FB-010': 'borrada' }))
    expect(leerVariantesLocal()).toEqual({})
  })
})

describe('MiniCard con variante: las combinaciones conviven', () => {
  it('la carta normal (sin variante) no cambia nada', () => {
    const { container } = render(<MiniCard inst={inst()} />)
    expect(container.querySelector('[data-acabado]')).toBeNull()
    expect(usaImagen(container, '/cartas/variantes/')).toBe(false)
    expect(esFullArt(container)).toBe(false)
  })

  it('solo arte alterno: cambia la ilustración, sin acabado ni full art', () => {
    const c = conVariante(ARTE)
    expect(usaImagen(c, ARTE.imagen!)).toBe(true)
    expect(c.querySelector('[data-acabado]')).toBeNull()
    expect(esFullArt(c)).toBe(false)
  })

  it('solo foil sobre el arte de siempre: lleva el acabado y NO cambia la ilustración', () => {
    const c = conVariante(FOIL)
    expect(c.querySelector('[data-acabado="foil"]')).not.toBeNull()
    expect(usaImagen(c, '/cartas/variantes/')).toBe(false)
    expect(esFullArt(c)).toBe(false)
  })

  it('arte alterno + holo + full art, todo a la vez', () => {
    const c = conVariante(COMPLETA)
    expect(usaImagen(c, COMPLETA.imagen!)).toBe(true)
    expect(c.querySelector('[data-acabado="holo"]')).not.toBeNull()
    expect(esFullArt(c)).toBe(true)
  })

  it('el acabado de la variante manda sobre el acabado global de prueba', () => {
    window.localStorage.setItem('epic.acabado', 'holo')
    guardarVarianteLocal('FB-010', FOIL.id)
    const { container } = render(
      <ProveedorCosmeticos yo="A">
        <MiniCard inst={inst()} />
      </ProveedorCosmeticos>,
    )
    expect(container.querySelector('[data-acabado="foil"]')).not.toBeNull()
    expect(container.querySelector('[data-acabado="holo"]')).toBeNull()
  })

  it('una variante solo de arte conserva el acabado global de prueba (no lo apaga)', () => {
    guardarAcabadoLocal('holo')
    guardarVarianteLocal('FB-010', ARTE.id)
    const { container } = render(
      <ProveedorCosmeticos yo="A">
        <MiniCard inst={inst()} />
      </ProveedorCosmeticos>,
    )
    expect(container.querySelector('[data-acabado="holo"]')).not.toBeNull()
    expect(usaImagen(container, ARTE.imagen!)).toBe(true)
  })
})

describe('MiniCard: la variante es la de su DUEÑO', () => {
  it('mi carta lleva mi variante y la del rival (misma carta) no', () => {
    const mia = conVariante(COMPLETA, 'A')
    expect(usaImagen(mia, COMPLETA.imagen!)).toBe(true)
    const rival = render(
      <VariantesContext.Provider value={{ A: { 'FB-010': COMPLETA.id }, B: {} }}>
        <MiniCard inst={inst({ owner: 'B' })} />
      </VariantesContext.Provider>,
    ).container
    expect(usaImagen(rival, COMPLETA.imagen!)).toBe(false)
    expect(rival.querySelector('[data-acabado]')).toBeNull()
  })

  it('una elección para OTRA carta no afecta a esta', () => {
    const { container } = render(
      <VariantesContext.Provider value={{ A: { 'FB-011': ARTE.id }, B: {} }}>
        <MiniCard inst={inst()} />
      </VariantesContext.Provider>,
    )
    expect(usaImagen(container, ARTE.imagen!)).toBe(false)
  })

  it('una variante de OTRA carta puesta por error en esta se ignora', () => {
    const { container } = render(
      <VariantesContext.Provider value={{ A: { 'FB-011': ARTE.id }, B: {} }}>
        <MiniCard inst={inst({ cardId: 'FB-011' })} />
      </VariantesContext.Provider>,
    )
    expect(usaImagen(container, ARTE.imagen!)).toBe(false)
  })

  it('una carta boca abajo no muestra variante (no hay frente que decorar)', () => {
    const { container } = render(
      <VariantesContext.Provider value={{ A: { 'FB-010': FOIL.id }, B: {} }}>
        <MiniCard inst={inst()} bocaAbajo />
      </VariantesContext.Provider>,
    )
    expect(container.querySelector('[data-acabado]')).toBeNull()
  })
})

describe('ProveedorVariantes', () => {
  it('reparte lo guardado a mi asiento y deja al rival sin nada', () => {
    guardarVarianteLocal('FB-010', ARTE.id)
    const mia = render(
      <ProveedorVariantes yo="A">
        <MiniCard inst={inst({ owner: 'A' })} />
      </ProveedorVariantes>,
    )
    expect(usaImagen(mia.container, ARTE.imagen!)).toBe(true)
    const rival = render(
      <ProveedorVariantes yo="A">
        <MiniCard inst={inst({ owner: 'B' })} />
      </ProveedorVariantes>,
    )
    expect(usaImagen(rival.container, ARTE.imagen!)).toBe(false)
  })

  it('con el catálogo vacío y sin nada guardado, ProveedorCosmeticos no cambia nada', () => {
    VARIANTES.length = 0
    const { container } = render(
      <ProveedorCosmeticos yo="A">
        <MiniCard inst={inst({ owner: 'A' })} />
      </ProveedorCosmeticos>,
    )
    expect(container.querySelector('[data-acabado]')).toBeNull()
    expect(usaImagen(container, '/cartas/variantes/')).toBe(false)
  })
})
