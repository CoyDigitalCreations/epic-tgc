import { createContext, useContext } from 'react'
import type { PlayerId } from '../game'
import { ACABADO_INICIAL } from '../../shared/data/acabados'
import type { AcabadoId } from '../../shared/data/acabados'

/** Acabado de las cartas de cada asiento. Hoy solo el asiento propio puede llevar uno (el rival no lo ve: ver ProveedorAcabados). */
export type AcabadosPorAsiento = Record<PlayerId, AcabadoId>

const POR_DEFECTO: AcabadosPorAsiento = { A: ACABADO_INICIAL, B: ACABADO_INICIAL }

export const AcabadosContext = createContext<AcabadosPorAsiento>(POR_DEFECTO)

/** Acabados por asiento del tablero en el que estamos (sin proveedor: ninguna carta lleva acabado). */
export const useAcabados = (): AcabadosPorAsiento => useContext(AcabadosContext)
