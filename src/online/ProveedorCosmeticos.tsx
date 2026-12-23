import type { ReactNode } from 'react'
import { ProveedorAcabados } from './acabados/ProveedorAcabados'
import { ProveedorVariantes } from './variantes/ProveedorVariantes'
import type { PlayerId } from './game'

/**
 * Todo lo cosmético de las cartas propias en un solo punto de montaje de la partida: las variantes por carta (foil/holo, arte alterno,
 * full art) y el acabado global de PRUEBA (ver `SelectorAcabado`, se retirará cuando el jugador elija variantes por carta). Los reversos
 * van aparte (`DorsosContext`) porque sí viajan al rival. Cada proveedor es independiente: añadir otro cosmético es una línea aquí.
 */
export function ProveedorCosmeticos({ yo, children }: { yo: PlayerId; children: ReactNode }) {
  return (
    <ProveedorAcabados yo={yo}>
      <ProveedorVariantes yo={yo}>{children}</ProveedorVariantes>
    </ProveedorAcabados>
  )
}
