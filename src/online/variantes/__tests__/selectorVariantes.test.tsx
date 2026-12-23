import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { VARIANTES } from '../../../shared/data/variantes'
import type { VarianteCarta } from '../../../shared/data/variantes'
import { getCardMeta } from '../../game'
import { leerVariantesLocal } from '../variantesApi'
import { SelectorVariantes } from '../SelectorVariantes'

const NOMBRE = getCardMeta('FB-010')!.name
const ARTE: VarianteCarta = { id: 'FB-010--aurora', cardId: 'FB-010', nombre: 'Aurora', imagen: '/cartas/variantes/FB-010--aurora.webp', acabado: 'holo', adquisicion: 'gratis' }
const TIENDA: VarianteCarta = { id: 'FB-010--oro', cardId: 'FB-010', nombre: 'Oro', acabado: 'foil', adquisicion: 'tienda' }

beforeEach(() => {
  window.localStorage.clear()
  VARIANTES.push(ARTE, TIENDA)
})
afterEach(() => {
  VARIANTES.length = 0
  vi.unstubAllEnvs()
})

const grupo = () => screen.getByRole('radiogroup', { name: `Variante de ${NOMBRE}` })

describe('SelectorVariantes', () => {
  it('sin variantes en el catálogo avisa que todavía no hay y no pinta cartas', () => {
    VARIANTES.length = 0
    render(<SelectorVariantes />)
    expect(screen.getByText(/Todavía no hay variantes disponibles/)).toBeTruthy()
    expect(screen.queryByRole('radiogroup')).toBeNull()
  })

  it('lista la carta con «Normal» (marcada por defecto) y cada variante', () => {
    render(<SelectorVariantes />)
    const g = within(grupo())
    expect(g.getByRole('radio', { name: 'Normal' }).getAttribute('aria-checked')).toBe('true')
    expect(g.getByRole('radio', { name: 'Aurora' }).getAttribute('aria-checked')).toBe('false')
  })

  it('elegir una variante la guarda; volver a Normal la quita', () => {
    render(<SelectorVariantes />)
    fireEvent.click(within(grupo()).getByRole('radio', { name: 'Aurora' }))
    expect(leerVariantesLocal()).toEqual({ 'FB-010': ARTE.id })
    expect(within(grupo()).getByRole('radio', { name: 'Aurora' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(within(grupo()).getByRole('radio', { name: 'Normal' }))
    expect(leerVariantesLocal()).toEqual({})
    expect(within(grupo()).getByRole('radio', { name: 'Normal' }).getAttribute('aria-checked')).toBe('true')
  })

  it('arranca con lo que ya había elegido', () => {
    window.localStorage.setItem('epic.variantes', JSON.stringify({ 'FB-010': ARTE.id }))
    render(<SelectorVariantes />)
    expect(within(grupo()).getByRole('radio', { name: 'Aurora' }).getAttribute('aria-checked')).toBe('true')
  })

  it('cada opción muestra la carta tal como se verá (el acabado de la variante, y nada en «Normal»)', () => {
    render(<SelectorVariantes />)
    const g = within(grupo())
    expect(g.getByRole('radio', { name: 'Aurora' }).querySelector('[data-acabado="holo"]')).not.toBeNull()
    expect(g.getByRole('radio', { name: 'Normal' }).querySelector('[data-acabado]')).toBeNull()
  })

  it('en desarrollo ofrece también las de tienda (marcadas como prueba)', () => {
    render(<SelectorVariantes />)
    expect(within(grupo()).getByRole('radio', { name: 'Oro' })).toBeTruthy()
    expect(screen.getByText(/De tienda \(prueba\)/)).toBeTruthy()
  })

  it('en producción NO ofrece las de tienda (no se regala lo que se va a vender)', () => {
    vi.stubEnv('DEV', false)
    render(<SelectorVariantes />)
    expect(within(grupo()).queryByRole('radio', { name: 'Oro' })).toBeNull()
    expect(within(grupo()).getByRole('radio', { name: 'Aurora' })).toBeTruthy()
  })

  it('en producción una carta cuyas variantes son TODAS de tienda ni aparece', () => {
    vi.stubEnv('DEV', false)
    VARIANTES.length = 0
    VARIANTES.push(TIENDA)
    render(<SelectorVariantes />)
    expect(screen.queryByRole('radiogroup')).toBeNull()
    expect(screen.getByText(/Todavía no hay variantes disponibles/)).toBeTruthy()
  })
})
