/**
 * Orquestación de sync:variantes con el I/O inyectado (testeable con un fs simulado).
 *
 * seed/FuenteVariantes.json (export del Card-Maker, local y fuera de git)
 *   → public/cartas/variantes/{id}.webp   (ilustraciones alternas)
 *   → src/shared/data/variantes.json      (catálogo pequeño y versionado que lee el juego)
 *
 * Valida TODO antes de escribir; si algo falla no se escribe nada. Es idempotente (segunda corrida = «0 cambios»).
 */
import { catalogoDesdeFuente, validarFuenteVariantes } from '../../src/shared/data/fuenteVariantes'
import { parsearDataUrlImagen } from './fuentes'
import type { IoSync } from './ejecutarSync'

export interface OpcionesSyncVariantes {
  /** seed/FuenteVariantes.json */
  rutaFuente: string
  /** seed/FuenteEfectos.json: de aquí salen los ids de carta que existen */
  rutaEfectos: string
  /** public/cartas/variantes */
  dirVariantes: string
  /** src/shared/data/variantes.json */
  rutaCatalogo: string
  dryRun: boolean
  /** Borra las imágenes de variantes que ya no están en la fuente. */
  prune: boolean
}

export interface ResultadoSyncVariantes {
  codigo: number
  cambios: number
  escrituras: number
  borrados: number
}

const REGLA = '─'.repeat(72)

function fallo(io: IoSync, mensaje: string): ResultadoSyncVariantes {
  io.error(mensaje)
  return { codigo: 1, cambios: 0, escrituras: 0, borrados: 0 }
}

const unir = (dir: string, archivo: string) => `${dir}/${archivo}`

export function ejecutarSyncVariantes(opts: OpcionesSyncVariantes, io: IoSync): ResultadoSyncVariantes {
  const { rutaFuente, rutaEfectos, dirVariantes, rutaCatalogo, dryRun, prune } = opts
  io.log(REGLA)
  io.log('SYNC VARIANTES — FuenteVariantes.json → public/cartas/variantes + catálogo')
  io.log(`Fuente:    ${rutaFuente}`)
  io.log(`Imágenes:  ${dirVariantes}`)
  io.log(`Catálogo:  ${rutaCatalogo}`)
  io.log(`Modo:      ${dryRun ? 'DRY-RUN (no escribe)' : 'ESCRIBIR'}${prune ? ' + PRUNE' : ''}`)
  io.log(REGLA)

  // 1. Fuente (local, fuera de git: puede no existir)
  if (!io.existe(rutaFuente)) {
    return fallo(io, `\n❌ FuenteVariantes.json no está disponible: ${rutaFuente}\n   Expórtalo desde el Card-Maker (botón «Variantes») y colócalo ahí.`)
  }
  let contenido: unknown
  try {
    contenido = JSON.parse(io.leerTexto(rutaFuente))
  } catch (err) {
    return fallo(io, `\n❌ No se pudo leer/parsear el JSON: ${(err as Error).message}`)
  }

  // 2. Cartas que existen en el motor
  let ids: Set<string>
  try {
    ids = new Set((JSON.parse(io.leerTexto(rutaEfectos)) as Array<{ id: string }>).map((c) => c.id))
  } catch {
    return fallo(io, `\n❌ No se pudo leer ${rutaEfectos}`)
  }

  // 3. Validar todo antes de escribir
  const { errores, variantes } = validarFuenteVariantes(contenido, ids)
  if (errores.length > 0) {
    io.error('\n❌ ERRORES DE VALIDACIÓN:')
    for (const e of errores) io.error(`  ${e}`)
    return fallo(io, '\nCorrige FuenteVariantes.json antes de sincronizar. Abortando sin escribir nada.')
  }

  // 4. Plan de imágenes
  const existentes = new Map<string, Buffer>()
  for (const archivo of io.listar(dirVariantes)) {
    if (archivo.endsWith('.webp')) existentes.set(archivo, io.leerBytes(unir(dirVariantes, archivo)))
  }
  const escribir: Array<{ archivo: string; bytes: Buffer }> = []
  let iguales = 0
  const vigentes = new Set<string>()
  for (const v of variantes) {
    if (!v.imageUrl) continue
    const imagen = parsearDataUrlImagen(v.imageUrl)
    if (!imagen) return fallo(io, `\n❌ ${v.id}: no se pudo decodificar la imagen`)
    const archivo = `${v.id}.webp`
    vigentes.add(archivo)
    const actual = existentes.get(archivo)
    if (actual && actual.equals(imagen.bytes)) iguales++
    else escribir.push({ archivo, bytes: imagen.bytes })
  }
  const obsoletos = [...existentes.keys()].filter((f) => !vigentes.has(f))
  const eliminar = prune ? obsoletos : []

  // 5. Catálogo
  const textoNuevo = JSON.stringify(catalogoDesdeFuente(variantes), null, 2) + '\n'
  const textoActual = io.existe(rutaCatalogo) ? io.leerTexto(rutaCatalogo) : ''
  const catalogoCambia = textoNuevo.trimEnd() !== textoActual.trimEnd()

  io.log(`\nVariantes en la fuente: ${variantes.length}`)
  io.log(`  Imágenes por escribir: ${escribir.length}${escribir.length ? ` → ${escribir.map((e) => e.archivo).join(', ')}` : ''}`)
  io.log(`  Imágenes sin cambios:  ${iguales}`)
  io.log(`  Imágenes obsoletas:    ${obsoletos.length}${obsoletos.length ? ` → ${obsoletos.join(', ')}` : ''}${prune ? ' (SE ELIMINAN)' : ' (se conservan; usa --prune para borrarlas)'}`)
  io.log(`  Catálogo:              ${catalogoCambia ? 'cambia' : 'sin cambios'}`)

  const cambios = escribir.length + eliminar.length + (catalogoCambia ? 1 : 0)
  if (cambios === 0) io.log('\n✅ 0 cambios: las variantes ya están sincronizadas.')
  if (dryRun) {
    io.log('\n🔎 DRY-RUN: no se escribió nada.')
    return { codigo: 0, cambios, escrituras: 0, borrados: 0 }
  }

  // 6. Escribir solo lo que cambió (cada escritura es atómica)
  let escrituras = 0
  let borrados = 0
  for (const e of escribir) {
    io.escribirAtomico(unir(dirVariantes, e.archivo), e.bytes)
    escrituras++
  }
  if (catalogoCambia) {
    io.escribirAtomico(rutaCatalogo, textoNuevo)
    escrituras++
  }
  for (const archivo of eliminar) {
    io.borrar(unir(dirVariantes, archivo))
    borrados++
  }
  if (obsoletos.length > 0 && !prune) io.log('\n⚠️  Quedan imágenes obsoletas: el guardia de pruebas fallará hasta que las borres (--prune).')
  io.log(`\n✅ ${escrituras} escrituras, ${borrados} borrados.`)
  return { codigo: 0, cambios, escrituras, borrados }
}
