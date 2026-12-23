import { describe, it, expect } from 'vitest'
import { Buffer } from 'node:buffer'
import { ejecutarSyncVariantes, type OpcionesSyncVariantes } from './ejecutarSyncVariantes'
import type { IoSync } from './ejecutarSync'

const OPTS: OpcionesSyncVariantes = {
  rutaFuente: '/seed/FuenteVariantes.json',
  rutaEfectos: '/seed/FuenteEfectos.json',
  dirVariantes: '/public/cartas/variantes',
  rutaCatalogo: '/src/shared/data/variantes.json',
  dryRun: false,
  prune: false,
}

const webp = (texto: string) => `data:image/webp;base64,${Buffer.from(texto).toString('base64')}`
const MOTOR = JSON.stringify([{ id: 'FB-010' }, { id: 'FB-011' }])

const AURORA = { id: 'FB-010--aurora', cardId: 'FB-010', nombre: 'Aurora', fullArt: true, adquisicion: 'tienda', imageUrl: webp('arte-aurora') }
const FOIL = { id: 'FB-011--foil', cardId: 'FB-011', nombre: 'Foil', acabado: 'foil', adquisicion: 'tienda' }

function crearIo(archivos: Record<string, string | Buffer>) {
  const fs = new Map<string, string | Buffer>(Object.entries(archivos))
  const errores: string[] = []
  const escrituras: string[] = []
  const borrados: string[] = []
  const io: IoSync = {
    existe: (r) => fs.has(r),
    leerTexto: (r) => {
      const v = fs.get(r)
      if (v === undefined) throw new Error(`ENOENT ${r}`)
      return v.toString()
    },
    listar: (dir) => [...fs.keys()].filter((k) => k.startsWith(`${dir}/`)).map((k) => k.slice(dir.length + 1)),
    leerBytes: (r) => Buffer.from(fs.get(r) as Buffer),
    escribirAtomico: (r, c) => {
      fs.set(r, c)
      escrituras.push(r)
    },
    borrar: (r) => {
      fs.delete(r)
      borrados.push(r)
    },
    log: () => {},
    error: (m) => errores.push(m),
  }
  return { io, fs, errores, escrituras, borrados }
}

const base = (variantes: unknown[]) => ({ [OPTS.rutaFuente]: JSON.stringify(variantes), [OPTS.rutaEfectos]: MOTOR })

describe('ejecutarSyncVariantes', () => {
  it('escribe las imágenes y el catálogo (solo la variante con arte genera archivo)', () => {
    const sim = crearIo(base([AURORA, FOIL]))
    const r = ejecutarSyncVariantes(OPTS, sim.io)
    expect(r.codigo).toBe(0)
    expect(sim.fs.get(`${OPTS.dirVariantes}/FB-010--aurora.webp`)).toEqual(Buffer.from('arte-aurora'))
    expect(sim.fs.has(`${OPTS.dirVariantes}/FB-011--foil.webp`)).toBe(false)
    const catalogo = JSON.parse(sim.fs.get(OPTS.rutaCatalogo) as string)
    expect(catalogo).toEqual([
      { id: 'FB-010--aurora', cardId: 'FB-010', nombre: 'Aurora', imagen: '/cartas/variantes/FB-010--aurora.webp', fullArt: true, adquisicion: 'tienda' },
      { id: 'FB-011--foil', cardId: 'FB-011', nombre: 'Foil', acabado: 'foil', adquisicion: 'tienda' },
    ])
  })

  it('el catálogo NO lleva los bytes de la imagen (solo la ruta)', () => {
    const sim = crearIo(base([AURORA]))
    ejecutarSyncVariantes(OPTS, sim.io)
    expect(sim.fs.get(OPTS.rutaCatalogo) as string).not.toContain('base64')
  })

  it('es idempotente: la segunda corrida no escribe nada', () => {
    const sim = crearIo(base([AURORA, FOIL]))
    ejecutarSyncVariantes(OPTS, sim.io)
    sim.escrituras.length = 0
    const r = ejecutarSyncVariantes(OPTS, sim.io)
    expect(r.cambios).toBe(0)
    expect(sim.escrituras).toEqual([])
  })

  it('--dry-run informa los cambios y no escribe nada', () => {
    const sim = crearIo(base([AURORA]))
    const r = ejecutarSyncVariantes({ ...OPTS, dryRun: true }, sim.io)
    expect(r.codigo).toBe(0)
    expect(r.cambios).toBe(2)
    expect(sim.escrituras).toEqual([])
  })

  it('con errores de validación NO escribe nada y devuelve código 1', () => {
    const sim = crearIo(base([AURORA, { ...FOIL, cardId: 'NO-EXISTE', id: 'NO-EXISTE--foil' }]))
    const r = ejecutarSyncVariantes(OPTS, sim.io)
    expect(r.codigo).toBe(1)
    expect(sim.escrituras).toEqual([])
    expect(sim.errores.join('\n')).toContain('NO-EXISTE')
  })

  it('una imagen que no es webp se rechaza antes de escribir', () => {
    const png = { ...AURORA, imageUrl: 'data:image/png;base64,AAAA' }
    const sim = crearIo(base([png]))
    expect(ejecutarSyncVariantes(OPTS, sim.io).codigo).toBe(1)
    expect(sim.escrituras).toEqual([])
  })

  it('imágenes obsoletas: se conservan sin --prune y se borran con --prune', () => {
    const vieja = `${OPTS.dirVariantes}/FB-010--vieja.webp`
    const sim = crearIo({ ...base([FOIL]), [vieja]: Buffer.from('x') })
    ejecutarSyncVariantes(OPTS, sim.io)
    expect(sim.fs.has(vieja)).toBe(true)
    ejecutarSyncVariantes({ ...OPTS, prune: true }, sim.io)
    expect(sim.fs.has(vieja)).toBe(false)
    expect(sim.borrados).toEqual([vieja])
  })

  it('sin FuenteVariantes.json falla con un mensaje claro', () => {
    const sim = crearIo({ [OPTS.rutaEfectos]: MOTOR })
    const r = ejecutarSyncVariantes(OPTS, sim.io)
    expect(r.codigo).toBe(1)
    expect(sim.errores.join('\n')).toContain('FuenteVariantes.json')
  })

  it('una fuente vacía deja el catálogo vacío', () => {
    const sim = crearIo({ ...base([]), [OPTS.rutaCatalogo]: '[]\n' })
    const r = ejecutarSyncVariantes(OPTS, sim.io)
    expect(r.cambios).toBe(0)
  })
})
