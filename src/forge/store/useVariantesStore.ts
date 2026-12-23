import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { deleteCardImage, saveCardImage } from '../utils/image-store'
import type { VarianteFuente } from '../../shared/data/fuenteVariantes'

/** Variante tal como se guarda en el Maker: SIN la imagen, que vive en IndexedDB (localStorage tiene ~5 MB de tope). */
export type VarianteMaker = Omit<VarianteFuente, 'imageUrl'> & { tieneImagen: boolean }

/** Clave de la imagen en IndexedDB. El prefijo evita chocar con los ids de las cartas, que comparten el mismo almacén. */
export const claveImagenVariante = (id: string): string => `variante:${id}`

interface VariantesStore {
  variantes: VarianteMaker[]
  /** Agrega o reemplaza (por id) una variante; `imageUrl` en data URL WebP, o undefined para dejar la ilustración como esté. */
  guardar: (variante: Omit<VarianteMaker, 'tieneImagen'>, imageUrl?: string) => Promise<void>
  quitar: (id: string) => Promise<void>
}

export const useVariantesStore = create<VariantesStore>()(
  persist(
    (set, get) => ({
      variantes: [],
      guardar: async (variante, imageUrl) => {
        const previa = get().variantes.find((v) => v.id === variante.id)
        if (imageUrl) await saveCardImage(claveImagenVariante(variante.id), imageUrl)
        const tieneImagen = imageUrl ? true : (previa?.tieneImagen ?? false)
        set((s) => ({ variantes: [...s.variantes.filter((v) => v.id !== variante.id), { ...variante, tieneImagen }] }))
      },
      quitar: async (id) => {
        await deleteCardImage(claveImagenVariante(id))
        set((s) => ({ variantes: s.variantes.filter((v) => v.id !== id) }))
      },
    }),
    { name: 'forge:variantes', storage: createJSONStorage(() => localStorage), partialize: (s) => ({ variantes: s.variantes }) },
  ),
)
