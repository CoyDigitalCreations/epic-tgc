/**
 * acabadoApi — el acabado (foil/holo) que el jugador aplica a sus cartas.
 *
 * Por ahora solo vive en este navegador (localStorage): es una prueba del efecto. Cuando haya propiedad y cobro, la verdad pasará al
 * servidor (como el reverso, `eter.profiles`) y se validará allí qué acabados tiene cada cuenta.
 */
import { ACABADO_INICIAL, normalizarAcabado } from '../../shared/data/acabados'
import type { AcabadoId } from '../../shared/data/acabados'

const CLAVE_LOCAL = 'epic.acabado'

/** Acabado guardado en este navegador. Si el almacenamiento no está disponible o el valor es raro, «ninguno». */
export function leerAcabadoLocal(): AcabadoId {
  try {
    const bruto = window.localStorage.getItem(CLAVE_LOCAL)
    return bruto === null ? ACABADO_INICIAL : normalizarAcabado(bruto)
  } catch {
    return ACABADO_INICIAL
  }
}

export function guardarAcabadoLocal(id: AcabadoId): void {
  try {
    window.localStorage.setItem(CLAVE_LOCAL, normalizarAcabado(id))
  } catch {
    // sin almacenamiento (modo privado): la elección vale solo para esta sesión de la página
  }
}
