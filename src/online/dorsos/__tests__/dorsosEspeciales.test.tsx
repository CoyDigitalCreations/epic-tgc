import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { render } from '@testing-library/react'
import type { CardInstance } from '../../game'
import { MiniCard } from '../../components/MiniCard'
import { DorsosContext } from '../contexto'
import { DorsoCarta } from '../DorsoCarta'
import {
  DORSO_INICIAL,
  DORSOS,
  DORSOS_ESPECIALES,
  dorsoEspecialPorId,
  dorsosElegibles,
  ID_MAX_ESPECIAL,
  ID_MIN_ESPECIAL,
  normalizarDorso,
  normalizarDorsoBot,
  resolverDorsoBot,
} from '../dorsos'
import type { DorsoEspecial } from '../dorsos'

const GRATIS: DorsoEspecial = { id: 100, nombre: 'Aurora', descripcion: 'Prueba gratis', imagen: '/dorsos/aurora.webp', adquisicion: 'gratis' }
const TIENDA: DorsoEspecial = { id: 101, nombre: 'Eclipse', descripcion: 'Prueba de pago', imagen: '/dorsos/eclipse.webp', adquisicion: 'tienda' }

const inst = (extra: Partial<CardInstance> = {}): CardInstance => ({ cardInstanceId: 'x', cardId: null, owner: 'B', ...extra })

describe('catálogo REAL de reversos especiales (guardia)', () => {
  const DIR = join(process.cwd(), 'public', 'dorsos')

  it('hoy está vacío: nadie ve nada nuevo hasta que haya arte y cobro', () => {
    expect(DORSOS_ESPECIALES).toEqual([])
    expect(dorsosElegibles().map((d) => d.id)).toEqual(DORSOS.map((d) => d.id))
  })

  it('sus reglas se cumplen para cada entrada futura: id único dentro de 100-999, ruta bajo /dorsos/ y archivo real', () => {
    const ids = DORSOS_ESPECIALES.map((d) => d.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const d of DORSOS_ESPECIALES) {
      expect(Number.isInteger(d.id) && d.id >= ID_MIN_ESPECIAL && d.id <= ID_MAX_ESPECIAL, `${d.nombre}: id fuera de rango`).toBe(true)
      expect(d.imagen.startsWith('/dorsos/') && d.imagen.endsWith('.webp'), `${d.nombre}: ruta`).toBe(true)
      expect(existsSync(join(process.cwd(), 'public', d.imagen)), `${d.nombre}: falta ${d.imagen}`).toBe(true)
    }
  })

  it('no hay imágenes huérfanas en public/dorsos que el catálogo no use', () => {
    if (!existsSync(DIR)) return
    const enDisco = readdirSync(DIR).filter((f) => f.endsWith('.webp')).map((f) => `/dorsos/${f}`).sort()
    expect(enDisco).toEqual(DORSOS_ESPECIALES.map((d) => d.imagen).sort())
  })

  it('el rango del código coincide con el CHECK de la migración (si uno cambia, el otro también)', () => {
    const sql = readFileSync(join(process.cwd(), 'supabase', 'migrations', '20261222120000_eter_dorsos_especiales.sql'), 'utf8')
    expect(sql).toContain(`between ${ID_MIN_ESPECIAL} and ${ID_MAX_ESPECIAL}`)
    expect(sql).toContain('between 0 and 4')
  })
})

describe('reversos especiales (con catálogo de ejemplo)', () => {
  beforeEach(() => {
    DORSOS_ESPECIALES.push(GRATIS, TIENDA)
  })
  afterEach(() => {
    DORSOS_ESPECIALES.length = 0
  })

  it('un id especial existente es válido y se conserva; uno que no existe cae al inicial', () => {
    expect(normalizarDorso(100)).toBe(100)
    expect(normalizarDorso(101)).toBe(101)
    for (const raro of [99, 102, 1000, 100.5, '100', null, undefined]) expect(normalizarDorso(raro)).toBe(DORSO_INICIAL)
  })

  it('los 5 patrones de siempre siguen valiendo igual', () => {
    for (const d of DORSOS) expect(normalizarDorso(d.id)).toBe(d.id)
    expect(normalizarDorso(5)).toBe(DORSO_INICIAL)
  })

  it('el selector ofrece los patrones y los gratuitos, pero NO los de tienda', () => {
    const ids = dorsosElegibles().map((d) => d.id)
    expect(ids).toEqual([...DORSOS.map((d) => d.id), 100])
    expect(ids).not.toContain(101)
  })

  it('un dorso de tienda SÍ se dibuja si lo lleva el rival (se ve aunque yo no pueda elegirlo)', () => {
    const { container } = render(
      <DorsosContext.Provider value={{ A: 0, B: 101 }}>
        <MiniCard inst={inst({ owner: 'B' })} />
      </DorsosContext.Provider>,
    )
    const img = container.querySelector('img[data-dorso]')!
    expect(img.getAttribute('data-dorso')).toBe('101')
    expect(img.getAttribute('src')).toBe('/dorsos/eclipse.webp')
  })

  it('DorsoCarta dibuja una imagen que llena su contenedor, sin texto alternativo ni arrastre', () => {
    const { container } = render(<DorsoCarta id={100} />)
    const img = container.querySelector('img')!
    expect(container.querySelector('svg')).toBeNull()
    expect(img.getAttribute('src')).toBe('/dorsos/aurora.webp')
    expect(img.getAttribute('alt')).toBe('')
    expect(img.getAttribute('aria-hidden')).toBe('true')
    expect(img.draggable).toBe(false)
    expect(img.style.width).toBe('100%')
    expect(img.style.height).toBe('100%')
  })

  it('un patrón de siempre sigue dibujándose como SVG', () => {
    const { container } = render(<DorsoCarta id={2} />)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('svg')!.getAttribute('data-dorso')).toBe('2')
  })

  it('el bot en «auto» nunca estrena un especial, y siempre es distinto al mío', () => {
    for (const propio of [0, 3, 100, 101]) {
      for (const semilla of [0, 1, 2, 3, 99, -4]) {
        const bot = resolverDorsoBot('auto', propio, semilla)
        expect(bot, `${propio}/${semilla}`).not.toBe(propio)
        expect(DORSOS.some((d) => d.id === bot)).toBe(true)
      }
    }
  })

  it('el reverso del bot admite un especial explícito', () => {
    expect(normalizarDorsoBot(100)).toBe(100)
  })

  it('dorsoEspecialPorId solo responde a números del catálogo', () => {
    expect(dorsoEspecialPorId(100)).toBe(GRATIS)
    expect(dorsoEspecialPorId('100')).toBeUndefined()
    expect(dorsoEspecialPorId(7)).toBeUndefined()
  })
})
