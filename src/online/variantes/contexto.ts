import { createContext, useContext } from 'react'
import type { PlayerId } from '../game'
import type { VariantesElegidas } from '../../shared/data/variantes'

/** Variantes elegidas por cada asiento. Hoy solo el asiento propio puede llevar alguna (el rival no las ve). */
export type VariantesPorAsiento = Record<PlayerId, VariantesElegidas>

const SIN_VARIANTES: VariantesElegidas = {}
const POR_DEFECTO: VariantesPorAsiento = { A: SIN_VARIANTES, B: SIN_VARIANTES }

export const VariantesContext = createContext<VariantesPorAsiento>(POR_DEFECTO)

/** Variantes por asiento del tablero en el que estamos (sin proveedor: todas las cartas normales). */
export const useVariantes = (): VariantesPorAsiento => useContext(VariantesContext)
