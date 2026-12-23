/** Tamaño máximo de una ilustración: el mismo lienzo de la carta (744×1038). */
const MAX_W = 744
const MAX_H = 1038

function cargarImagen(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('No se pudo leer la imagen'))
    img.src = src
  })
}

function leerComoDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const lector = new FileReader()
    lector.onload = () => resolve(lector.result as string)
    lector.onerror = () => reject(new Error('Error al leer el archivo'))
    lector.readAsDataURL(file)
  })
}

/**
 * Convierte SIEMPRE a WebP (calidad 0.85) y reduce a 744×1038 como máximo, sin agrandar nunca. A diferencia de `fileToCompressedDataUrl`
 * (que devuelve el original si no mejora), aquí el formato es obligatorio: el sync de variantes solo admite `.webp`.
 * Falla con un mensaje claro si el navegador no puede codificar WebP.
 */
export async function archivoAWebp(file: File): Promise<string> {
  const img = await cargarImagen(await leerComoDataUrl(file))
  const escala = Math.min(1, MAX_W / img.width, MAX_H / img.height)
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.max(1, Math.round(img.width * escala))
  lienzo.height = Math.max(1, Math.round(img.height * escala))
  const ctx = lienzo.getContext('2d')
  if (!ctx) throw new Error('No se pudo procesar la imagen')
  ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height)
  const url = lienzo.toDataURL('image/webp', 0.85)
  // Un navegador sin soporte devuelve PNG en silencio: se detecta y se avisa en vez de exportar un formato que el sync rechazaría
  if (!url.startsWith('data:image/webp')) throw new Error('Este navegador no puede generar WebP. Usa Chrome o Edge.')
  return url
}
