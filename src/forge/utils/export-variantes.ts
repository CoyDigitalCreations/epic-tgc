import { getCardImage } from './image-store'
import { claveImagenVariante } from '../store/useVariantesStore'
import type { VarianteMaker } from '../store/useVariantesStore'
import type { VarianteFuente } from '../../shared/data/fuenteVariantes'

/** Nombre del archivo que `npm run sync:variantes` lee desde seed/. */
export const FUENTE_VARIANTES = 'FuenteVariantes'

/** Variantes del Maker con la ilustración (IndexedDB) embebida de vuelta: el contenido exacto de FuenteVariantes.json. */
export async function fuenteDeVariantes(variantes: VarianteMaker[]): Promise<VarianteFuente[]> {
  return Promise.all(
    variantes.map(async ({ tieneImagen, ...v }) => {
      const imageUrl = tieneImagen ? await getCardImage(claveImagenVariante(v.id)) : undefined
      return imageUrl ? { ...v, imageUrl } : v
    }),
  )
}

/** Descarga `FuenteVariantes.json`; se coloca en seed/ y se corre `npm run sync:variantes`. */
export async function exportarFuenteVariantes(variantes: VarianteMaker[]): Promise<void> {
  const json = JSON.stringify(await fuenteDeVariantes(variantes), null, 2)
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  const enlace = document.createElement('a')
  enlace.download = `${FUENTE_VARIANTES}.json`
  enlace.href = url
  enlace.click()
  URL.revokeObjectURL(url)
}
