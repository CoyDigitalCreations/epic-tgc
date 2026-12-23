import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { CardInstance } from '../../game'
import { MiniCard } from '../../components/MiniCard'
import { guardarAcabadoLocal, leerAcabadoLocal } from '../acabadoApi'
import { AcabadosContext } from '../contexto'
import { ProveedorAcabados } from '../ProveedorAcabados'
import { SelectorAcabado } from '../SelectorAcabado'
import { ACABADOS } from '../../../shared/data/acabados'

const inst = (extra: Partial<CardInstance> = {}): CardInstance => ({
  cardInstanceId: 'x',
  cardId: 'FB-010',
  owner: 'A',
  ...extra,
})

beforeEach(() => {
  window.localStorage.clear()
})

describe('acabadoApi (copia local)', () => {
  it('sin nada guardado es «ninguno»', () => {
    expect(leerAcabadoLocal()).toBe('ninguno')
  })

  it('guarda y lee de vuelta', () => {
    guardarAcabadoLocal('holo')
    expect(leerAcabadoLocal()).toBe('holo')
  })

  it('un valor corrupto en el almacenamiento cae a «ninguno» en vez de romper', () => {
    window.localStorage.setItem('epic.acabado', 'dorado')
    expect(leerAcabadoLocal()).toBe('ninguno')
  })
})

describe('MiniCard: el acabado es el de su DUEÑO', () => {
  it('mi carta boca arriba lleva mi acabado y la del rival no', () => {
    const { container } = render(
      <AcabadosContext.Provider value={{ A: 'foil', B: 'ninguno' }}>
        <MiniCard inst={inst({ cardInstanceId: 'a', owner: 'A' })} />
        <MiniCard inst={inst({ cardInstanceId: 'b', owner: 'B' })} />
      </AcabadosContext.Provider>,
    )
    expect(container.querySelectorAll('[data-acabado="foil"]')).toHaveLength(1)
    expect(container.querySelectorAll('[data-acabado]')).toHaveLength(1)
  })

  it('sin proveedor ninguna carta lleva acabado (comportamiento de siempre)', () => {
    const { container } = render(<MiniCard inst={inst()} />)
    expect(container.querySelector('[data-acabado]')).toBeNull()
  })

  it('en el tablero el acabado es ESTÁTICO (sin animación)', () => {
    const { container } = render(
      <AcabadosContext.Provider value={{ A: 'holo', B: 'ninguno' }}>
        <MiniCard inst={inst()} />
      </AcabadosContext.Provider>,
    )
    expect(container.querySelector('[data-acabado]')!.className).not.toContain('anim-acabado')
  })

  it('una carta boca abajo no muestra acabado (no hay frente que decorar)', () => {
    const { container } = render(
      <AcabadosContext.Provider value={{ A: 'foil', B: 'foil' }}>
        <MiniCard inst={inst()} bocaAbajo />
      </AcabadosContext.Provider>,
    )
    expect(container.querySelector('[data-acabado]')).toBeNull()
  })
})

describe('ProveedorAcabados', () => {
  it('reparte mi acabado guardado a mi asiento y deja al rival sin acabado (no lo ve)', () => {
    guardarAcabadoLocal('holo')
    const { container } = render(
      <ProveedorAcabados yo="A">
        <MiniCard inst={inst({ cardInstanceId: 'a', owner: 'A' })} />
        <MiniCard inst={inst({ cardInstanceId: 'b', owner: 'B' })} />
      </ProveedorAcabados>,
    )
    expect(container.querySelectorAll('[data-acabado="holo"]')).toHaveLength(1)
  })

  it('si juego desde el asiento B, el acabado va a las cartas B', () => {
    guardarAcabadoLocal('foil')
    const { container } = render(
      <ProveedorAcabados yo="B">
        <MiniCard inst={inst({ cardInstanceId: 'a', owner: 'A' })} />
        <MiniCard inst={inst({ cardInstanceId: 'b', owner: 'B' })} />
      </ProveedorAcabados>,
    )
    expect(container.querySelectorAll('[data-acabado="foil"]')).toHaveLength(1)
    const cartas = container.querySelectorAll('[data-acabado]')
    expect(cartas).toHaveLength(1)
  })

  it('sin acabado guardado nadie lleva uno', () => {
    const { container } = render(
      <ProveedorAcabados yo="A">
        <MiniCard inst={inst()} />
      </ProveedorAcabados>,
    )
    expect(container.querySelector('[data-acabado]')).toBeNull()
  })
})

describe('SelectorAcabado', () => {
  it('muestra los acabados y «Normal» está elegido al inicio', () => {
    render(<SelectorAcabado />)
    const opciones = screen.getAllByRole('radio')
    expect(opciones).toHaveLength(ACABADOS.length)
    expect(screen.getByRole('radio', { name: 'Normal' })).toHaveAttribute('aria-checked', 'true')
  })

  it('al elegir uno lo marca y lo guarda en este navegador', async () => {
    render(<SelectorAcabado />)
    await userEvent.click(screen.getByRole('radio', { name: 'Holo' }))
    expect(screen.getByRole('radio', { name: 'Holo' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: 'Normal' })).toHaveAttribute('aria-checked', 'false')
    expect(leerAcabadoLocal()).toBe('holo')
  })

  it('arranca con lo ya guardado', () => {
    guardarAcabadoLocal('foil')
    render(<SelectorAcabado />)
    expect(screen.getByRole('radio', { name: 'Foil' })).toHaveAttribute('aria-checked', 'true')
  })
})
