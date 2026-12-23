import type { CSSProperties } from 'react'
import { normalizarAcabado } from '../../../shared/data/acabados'
import type { AcabadoId } from '../../../shared/data/acabados'

/**
 * Brillos en degradados con transparencia, SIN `mix-blend-mode` ni filtros: en el tablero hay muchas cartas a la vez y esos efectos
 * son los que más castigan a un teléfono de gama media. Por eso, además, la capa es ESTÁTICA salvo que se pida `animado`
 * (solo el zoom de una carta, donde hay una sola).
 */
const FOIL = 'linear-gradient(115deg, transparent 18%, rgba(255,255,255,0.20) 36%, rgba(255,226,150,0.30) 50%, rgba(255,255,255,0.16) 64%, transparent 82%)'
const HOLO_RAYAS = 'repeating-linear-gradient(115deg, rgba(255,255,255,0.07) 0 7px, rgba(255,255,255,0) 7px 16px)'
const HOLO_ARCOIRIS =
  'linear-gradient(125deg, rgba(255,0,128,0.20) 0%, rgba(255,190,0,0.18) 25%, rgba(0,255,170,0.18) 50%, rgba(0,160,255,0.20) 75%, rgba(170,0,255,0.20) 100%)'

interface CapaAcabadoProps {
  tipo: AcabadoId | string | undefined
  /** Barrido de luz continuo. Apagado por defecto (tablero); se respeta `prefers-reduced-motion` desde index.css. */
  animado?: boolean
  /** Radio de las esquinas en px: el de la carta de 744×1038 (28) por defecto; menor en muestras pequeñas. */
  radio?: number
}

/**
 * Capa de acabado de una carta de 744×1038: va como ÚLTIMO hijo del contenedor de la carta (posición absoluta, sin capturar clics).
 * Sin acabado (o con un valor desconocido) no pinta nada.
 */
export function CapaAcabado({ tipo, animado = false, radio = 28 }: CapaAcabadoProps) {
  const acabado = normalizarAcabado(tipo)
  if (acabado === 'ninguno') return null

  const base: CSSProperties = {
    position: 'absolute',
    inset: 0,
    borderRadius: radio,
    pointerEvents: 'none',
    zIndex: 25,
  }
  const estilo: CSSProperties =
    acabado === 'foil'
      ? { ...base, background: FOIL, backgroundSize: animado ? '250% 100%' : '100% 100%' }
      : { ...base, background: `${HOLO_RAYAS}, ${HOLO_ARCOIRIS}`, backgroundSize: animado ? 'auto, 200% 200%' : 'auto, 100% 100%' }

  return <div aria-hidden="true" data-acabado={acabado} className={animado ? 'anim-acabado' : undefined} style={estilo} />
}
