import { beforeEach, describe, expect, it } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ALL_CARDS } from '../../../shared/data/paquetes'
import { validarFuenteVariantes } from '../../../shared/data/fuenteVariantes'
import { useCardStore } from '../../store/useCardStore'
import { useVariantesStore } from '../../store/useVariantesStore'
import { fuenteDeVariantes } from '../../utils/export-variantes'
import { VariantesModal } from '../modals/VariantesModal'

const CARTA = ALL_CARDS[0]
const WEBP = 'data:image/webp;base64,AAAA'

beforeEach(() => {
  useVariantesStore.setState({ variantes: [] })
  useCardStore.setState({ cards: [CARTA] })
})

describe('useVariantesStore', () => {
  it('guarda, reemplaza por id y quita', async () => {
    const { guardar, quitar } = useVariantesStore.getState()
    await guardar({ id: `${CARTA.id}--foil`, cardId: CARTA.id, nombre: 'Foil', acabado: 'foil', adquisicion: 'tienda' })
    await guardar({ id: `${CARTA.id}--foil`, cardId: CARTA.id, nombre: 'Foil', acabado: 'holo', adquisicion: 'tienda' })
    expect(useVariantesStore.getState().variantes).toHaveLength(1)
    expect(useVariantesStore.getState().variantes[0].acabado).toBe('holo')
    await quitar(`${CARTA.id}--foil`)
    expect(useVariantesStore.getState().variantes).toEqual([])
  })

  it('la imagen NO se guarda en el store (va a IndexedDB), solo la marca', async () => {
    await useVariantesStore.getState().guardar({ id: `${CARTA.id}--arte`, cardId: CARTA.id, nombre: 'Arte', adquisicion: 'gratis' }, WEBP)
    const v = useVariantesStore.getState().variantes[0]
    expect(v.tieneImagen).toBe(true)
    expect(JSON.stringify(useVariantesStore.getState().variantes)).not.toContain('base64')
  })

  it('reemplazar sin imagen nueva conserva la que ya tenía', async () => {
    const base = { id: `${CARTA.id}--arte`, cardId: CARTA.id, nombre: 'Arte', adquisicion: 'gratis' as const }
    await useVariantesStore.getState().guardar(base, WEBP)
    await useVariantesStore.getState().guardar({ ...base, fullArt: true })
    expect(useVariantesStore.getState().variantes[0].tieneImagen).toBe(true)
  })
})

describe('contrato Maker → sync', () => {
  it('lo que exporta el Maker pasa la validación del sync (con imagen embebida de vuelta)', async () => {
    const { guardar } = useVariantesStore.getState()
    await guardar({ id: `${CARTA.id}--aurora`, cardId: CARTA.id, nombre: 'Aurora', acabado: 'holo', fullArt: true, adquisicion: 'tienda' }, WEBP)
    await guardar({ id: `${CARTA.id}--foil`, cardId: CARTA.id, nombre: 'Foil', acabado: 'foil', adquisicion: 'gratis' })
    const fuente = await fuenteDeVariantes(useVariantesStore.getState().variantes)
    expect(fuente.find((v) => v.id.endsWith('aurora'))?.imageUrl).toBe(WEBP)
    expect(fuente.find((v) => v.id.endsWith('foil'))?.imageUrl).toBeUndefined()
    expect(JSON.stringify(fuente)).not.toContain('tieneImagen')
    expect(validarFuenteVariantes(fuente, new Set([CARTA.id])).errores).toEqual([])
  })
})

describe('VariantesModal', () => {
  const abrir = () => render(<VariantesModal isOpen onClose={() => {}} />)

  it('cerrado no pinta nada', () => {
    const { container } = render(<VariantesModal isOpen={false} onClose={() => {}} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('sin carta elegida no deja agregar y pide elegir una', () => {
    abrir()
    expect(screen.getByText('Elige una carta')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Agregar variante/ })).toBeNull()
  })

  it('agrega una variante foil de la carta elegida', async () => {
    abrir()
    fireEvent.change(screen.getByRole('combobox', { name: /Carta/ }), { target: { value: CARTA.id } })
    fireEvent.change(screen.getByPlaceholderText('Ej: Aurora'), { target: { value: 'Brillo' } })
    const agregar = screen.getByRole('button', { name: /Agregar variante/ })
    // sin acabado, arte ni full art sería idéntica a la carta normal
    expect((agregar as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(screen.getByRole('combobox', { name: /Acabado/ }), { target: { value: 'foil' } })
    expect((agregar as HTMLButtonElement).disabled).toBe(false)
    await act(async () => {
      fireEvent.click(agregar)
    })
    await waitFor(() => expect(useVariantesStore.getState().variantes).toHaveLength(1))
    expect(useVariantesStore.getState().variantes[0]).toMatchObject({ id: `${CARTA.id}--brillo`, acabado: 'foil', adquisicion: 'tienda' })
  })

  it('full art solo, sin acabado ni imagen, también es una variante válida', async () => {
    abrir()
    fireEvent.change(screen.getByRole('combobox', { name: /Carta/ }), { target: { value: CARTA.id } })
    fireEvent.change(screen.getByPlaceholderText('Ej: Aurora'), { target: { value: 'Sangre' } })
    fireEvent.click(screen.getByRole('checkbox'))
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Agregar variante/ }))
    })
    await waitFor(() => expect(useVariantesStore.getState().variantes[0]).toMatchObject({ fullArt: true }))
  })

  it('un nombre sin letras ni números no genera id y avisa', () => {
    abrir()
    fireEvent.change(screen.getByRole('combobox', { name: /Carta/ }), { target: { value: CARTA.id } })
    fireEvent.change(screen.getByPlaceholderText('Ej: Aurora'), { target: { value: '???' } })
    expect(screen.getByText(/Usa letras o números/)).toBeTruthy()
  })

  it('exportar está desactivado sin variantes', () => {
    abrir()
    expect((screen.getByRole('button', { name: /Exportar FuenteVariantes/ }) as HTMLButtonElement).disabled).toBe(true)
  })
})
