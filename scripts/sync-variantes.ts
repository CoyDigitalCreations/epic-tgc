/**
 * sync-variantes — Deriva el catálogo de variantes (foil/holo, arte alterno, full art) a partir de
 * seed/FuenteVariantes.json (export del Card-Maker; local, fuera de git):
 *   - public/cartas/variantes/{id}.webp   (ilustraciones alternas)
 *   - src/shared/data/variantes.json      (catálogo que lee el juego)
 *
 * Uso:
 *   npm run sync:variantes -- [ruta/FuenteVariantes.json] [--dry-run] [--prune]
 *
 *   --dry-run   Muestra qué cambiaría SIN escribir nada
 *   --prune     Borra las imágenes de variantes que ya no están en la fuente
 *
 * La lógica vive en scripts/lib/ejecutarSyncVariantes.ts y src/shared/data/fuenteVariantes.ts (con pruebas).
 */
import { existsSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ejecutarSyncVariantes } from './lib/ejecutarSyncVariantes'
import type { IoSync } from './lib/ejecutarSync'

const __dirname = dirname(fileURLToPath(import.meta.url))

const args = process.argv.slice(2)
const flags = new Set(args.filter((a) => a.startsWith('--')))
const rutaArg = args.find((a) => !a.startsWith('--'))

const io: IoSync = {
  existe: (ruta) => existsSync(ruta),
  leerTexto: (ruta) => readFileSync(ruta, 'utf8'),
  listar: (dir) => (existsSync(dir) ? readdirSync(dir) : []),
  leerBytes: (ruta) => readFileSync(ruta),
  escribirAtomico: (ruta, contenido) => {
    mkdirSync(dirname(ruta), { recursive: true })
    const temporal = `${ruta}.tmp-${process.pid}`
    writeFileSync(temporal, contenido)
    renameSync(temporal, ruta)
  },
  borrar: (ruta) => unlinkSync(ruta),
  log: (mensaje) => console.log(mensaje),
  error: (mensaje) => console.error(mensaje),
}

const resultado = ejecutarSyncVariantes(
  {
    rutaFuente: rutaArg ? resolve(process.cwd(), rutaArg) : resolve(__dirname, '../seed/FuenteVariantes.json'),
    rutaEfectos: resolve(__dirname, '../seed/FuenteEfectos.json'),
    dirVariantes: resolve(__dirname, '../public/cartas/variantes'),
    rutaCatalogo: resolve(__dirname, '../src/shared/data/variantes.json'),
    dryRun: flags.has('--dry-run'),
    prune: flags.has('--prune'),
  },
  io,
)

process.exit(resultado.codigo)
