import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { PlayerId } from '../game'
import { ACABADO_INICIAL } from '../../shared/data/acabados'
import { leerAcabadoLocal } from './acabadoApi'
import { AcabadosContext } from './contexto'
import type { AcabadosPorAsiento } from './contexto'

/**
 * Reparte el acabado elegido a las cartas del asiento `yo`. El rival NO lo ve: cada quien ve sus propios acabados, así que no hace
 * falta servidor ni se filtra nada. (Que el rival los vea, como pasa con los reversos, exigiría una función SQL y es otra fase.)
 * Se lee una vez al montar la partida: cambiarlo a media partida no hace falta.
 */
export function ProveedorAcabados({ yo, children }: { yo: PlayerId; children: ReactNode }) {
  const [propio] = useState(() => leerAcabadoLocal())
  // Memoizado: es el valor de un contexto, un objeto nuevo en cada render re-pintaría todas las cartas
  const valor = useMemo(() => ({ A: ACABADO_INICIAL, B: ACABADO_INICIAL, [yo]: propio }) as AcabadosPorAsiento, [yo, propio])
  return <AcabadosContext.Provider value={valor}>{children}</AcabadosContext.Provider>
}
