import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { PlayerId } from '../game'
import { leerVariantesLocal } from './variantesApi'
import { VariantesContext } from './contexto'
import type { VariantesPorAsiento } from './contexto'

/**
 * Reparte las variantes elegidas a las cartas del asiento `yo`. El rival NO las ve: cada quien ve las suyas, así que no hace falta
 * servidor. (Que el rival las vea, como pasa con los reversos, exigiría una función SQL y es otra fase.) Se lee una vez al montar.
 */
export function ProveedorVariantes({ yo, children }: { yo: PlayerId; children: ReactNode }) {
  const [propias] = useState(() => leerVariantesLocal())
  // Memoizado: es el valor de un contexto, un objeto nuevo en cada render re-pintaría todas las cartas
  const valor = useMemo(() => ({ A: {}, B: {}, [yo]: propias }) as VariantesPorAsiento, [yo, propias])
  return <VariantesContext.Provider value={valor}>{children}</VariantesContext.Provider>
}
