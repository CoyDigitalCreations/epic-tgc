import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ALL_CARDS } from '../../../shared/data/paquetes'
import { useCardStore } from '../../store/useCardStore'
import { useVariantesStore } from '../../store/useVariantesStore'
import { CardPreview } from '../CardPreview'
import * as exportPng from '../../utils/export-png'

vi.mock('../../utils/export-png', () => ({
  exportCardToPng: vi.fn().mockResolvedValue(undefined),
  exportCardToWebp: vi.fn().mockResolvedValue(undefined),
}))

const CARTA = ALL_CARDS[0]
const OTRA = ALL_CARDS[1]
const WEBP = 'data:image/webp;base64,AAAA'

async function conVariantes() {
  const { guardar } = useVariantesStore.getState()
  await guardar({ id: `${CARTA.id}--aurora`, cardId: CARTA.id, nombre: 'Aurora', acabado: 'holo', fullArt: true, adquisicion: 'tienda' }, WEBP)
  await guardar({ id: `${CARTA.id}--brillo`, cardId: CARTA.id, nombre: 'Brillo', acabado: 'foil', adquisicion: 'gratis' })
}

beforeEach(() => {
  vi.clearAllMocks()
  useVariantesStore.setState({ variantes: [] })
  useCardStore.setState({ cards: [CARTA, OTRA], draft: {}, selectedCardId: CARTA.id })
})

describe('CardPreview: previsualizar variantes', () => {
  it('sin variantes cargadas no aparece ningún selector (nada cambia)', () => {
    render(<CardPreview />)
    expect(screen.queryByRole('group', { name: /Variantes/ })).toBeNull()
    expect(document.querySelector('[data-acabado]')).toBeNull()
  })

  it('con variantes aparece «Normal» + cada variante, y empieza en Normal', async () => {
    await conVariantes()
    render(<CardPreview />)
    const grupo = screen.getByRole('group', { name: /Variantes/ })
    expect(grupo.textContent).toContain('Normal')
    expect(screen.getByRole('button', { name: 'Aurora' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Normal' }).getAttribute('aria-pressed')).toBe('true')
    expect(document.querySelector('[data-acabado]')).toBeNull()
  })

  it('elegir una variante pinta su acabado sobre la carta; volver a Normal lo quita', async () => {
    await conVariantes()
    render(<CardPreview />)
    fireEvent.click(screen.getByRole('button', { name: 'Brillo' }))
    expect(document.querySelector('[data-acabado="foil"]')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Aurora' }))
    expect(document.querySelector('[data-acabado="holo"]')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Normal' }))
    expect(document.querySelector('[data-acabado]')).toBeNull()
  })

  it('la variante con arte alterno usa SU imagen (la lee de IndexedDB/caché)', async () => {
    await conVariantes()
    const { container } = render(<CardPreview />)
    fireEvent.click(screen.getByRole('button', { name: 'Aurora' }))
    await waitFor(() => expect(container.innerHTML).toContain(WEBP))
  })

  it('mientras se ve una variante NO se puede exportar (no meter el brillo en las imágenes del manual)', async () => {
    await conVariantes()
    render(<CardPreview />)
    fireEvent.click(screen.getByRole('button', { name: 'Aurora' }))
    const png = screen.getByRole('button', { name: 'Exportar PNG' }) as HTMLButtonElement
    const webp = screen.getByRole('button', { name: 'Exportar WebP' }) as HTMLButtonElement
    expect(png.disabled).toBe(true)
    expect(webp.disabled).toBe(true)
    fireEvent.click(png)
    fireEvent.click(webp)
    expect(exportPng.exportCardToPng).not.toHaveBeenCalled()
    expect(exportPng.exportCardToWebp).not.toHaveBeenCalled()
  })

  it('en Normal la exportación sigue funcionando', async () => {
    await conVariantes()
    render(<CardPreview />)
    const png = screen.getByRole('button', { name: 'Exportar PNG' }) as HTMLButtonElement
    expect(png.disabled).toBe(false)
    fireEvent.click(png)
    await waitFor(() => expect(exportPng.exportCardToPng).toHaveBeenCalled())
  })

  it('al cambiar a otra carta vuelve a Normal y solo ofrece las variantes de ESA carta', async () => {
    await conVariantes()
    render(<CardPreview />)
    fireEvent.click(screen.getByRole('button', { name: 'Aurora' }))
    expect(document.querySelector('[data-acabado="holo"]')).not.toBeNull()
    useCardStore.setState({ selectedCardId: OTRA.id })
    await waitFor(() => expect(screen.queryByRole('group', { name: /Variantes/ })).toBeNull())
    expect(document.querySelector('[data-acabado]')).toBeNull()
  })
})
