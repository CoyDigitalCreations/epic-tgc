import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ALL_CARDS } from '../../../shared/data/paquetes'
import { CapaAcabado } from '../card-art'
import { RenderCarta } from '../CardPreview'

const carta = ALL_CARDS[0]

describe('CapaAcabado', () => {
  it('«ninguno», un valor desconocido o sin valor no pintan nada', () => {
    for (const tipo of ['ninguno', 'dorado', '', undefined]) {
      const { container } = render(<CapaAcabado tipo={tipo} />)
      expect(container.firstChild, String(tipo)).toBeNull()
    }
  })

  it.each(['foil', 'holo'] as const)('«%s» pinta una capa decorativa que no captura clics', (tipo) => {
    const { container } = render(<CapaAcabado tipo={tipo} />)
    const capa = container.querySelector<HTMLElement>(`[data-acabado="${tipo}"]`)!
    expect(capa).not.toBeNull()
    expect(capa.getAttribute('aria-hidden')).toBe('true')
    expect(capa.style.pointerEvents).toBe('none')
    expect(capa.style.position).toBe('absolute')
  })

  it('es estática por defecto (el tablero tiene muchas cartas) y solo anima si se pide', () => {
    const estatica = render(<CapaAcabado tipo="foil" />).container.querySelector('[data-acabado]')!
    expect(estatica.className).not.toContain('anim-acabado')
    const animada = render(<CapaAcabado tipo="foil" animado />).container.querySelector('[data-acabado]')!
    expect(animada.className).toContain('anim-acabado')
  })

  it('no usa mix-blend-mode ni filtros (castigan a un teléfono de gama media)', () => {
    for (const tipo of ['foil', 'holo'] as const) {
      for (const animado of [false, true]) {
        const capa = render(<CapaAcabado tipo={tipo} animado={animado} />).container.querySelector<HTMLElement>('[data-acabado]')!
        expect(capa.style.mixBlendMode).toBe('')
        expect(capa.style.filter).toBe('')
      }
    }
  })

  it('el radio de las esquinas se puede reducir para muestras pequeñas', () => {
    const capa = render(<CapaAcabado tipo="holo" radio={6} />).container.querySelector<HTMLElement>('[data-acabado]')!
    expect(capa.style.borderRadius).toBe('6px')
  })
})

describe('RenderCarta con acabado', () => {
  it('SIN acabado no añade nada: la exportación a PNG/WebP y el creador salen idénticos a siempre', () => {
    const { container } = render(<RenderCarta card={carta} />)
    expect(container.querySelector('[data-acabado]')).toBeNull()
  })

  it.each(['foil', 'holo'] as const)('con «%s» añade la capa como ÚLTIMO hijo, encima de todo', (acabado) => {
    const { container } = render(<RenderCarta card={carta} acabado={acabado} />)
    const raiz = container.firstElementChild!
    const ultimo = raiz.lastElementChild!
    expect(ultimo.getAttribute('data-acabado')).toBe(acabado)
  })

  it('el acabado no cambia el resto de la carta (mismo nombre, mismas dimensiones)', () => {
    const sin = render(<RenderCarta card={carta} />).container.firstElementChild as HTMLElement
    const con = render(<RenderCarta card={carta} acabado="holo" />).container.firstElementChild as HTMLElement
    expect(con.style.width).toBe(sin.style.width)
    expect(con.style.height).toBe(sin.style.height)
    expect(con.textContent).toBe(sin.textContent)
  })
})
