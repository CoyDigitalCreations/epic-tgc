/**
 * variantesApi — la variante (foil, holo, arte alterno, full art) que el jugador pone a cada una de sus cartas.
 *
 * Por ahora solo vive en este navegador (localStorage). Cuando haya propiedad y cobro, la verdad pasará al servidor y se validará allí
 * qué variantes tiene cada cuenta.
 */
import { normalizarVariantesElegidas } from '../../shared/data/variantes'
import type { VariantesElegidas } from '../../shared/data/variantes'

const CLAVE_LOCAL = 'epic.variantes'

/** Elecciones guardadas en este navegador. Sin almacenamiento, JSON roto o ids que ya no existen: se descartan en silencio. */
export function leerVariantesLocal(): VariantesElegidas {
  try {
    const bruto = window.localStorage.getItem(CLAVE_LOCAL)
    return bruto === null ? {} : normalizarVariantesElegidas(JSON.parse(bruto))
  } catch {
    return {}
  }
}

/** Elige la variante `varianteId` para `cardId`; `null` vuelve a la carta normal. */
export function guardarVarianteLocal(cardId: string, varianteId: string | null): void {
  try {
    const actual = leerVariantesLocal()
    if (varianteId === null) delete actual[cardId]
    else actual[cardId] = varianteId
    window.localStorage.setItem(CLAVE_LOCAL, JSON.stringify(normalizarVariantesElegidas(actual)))
  } catch {
    // sin almacenamiento (modo privado): la elección vale solo para esta sesión de la página
  }
}
