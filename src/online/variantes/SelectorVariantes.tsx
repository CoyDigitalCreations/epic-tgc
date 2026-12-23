import { useState } from 'react'
import { RenderCarta } from '../../forge/components/CardPreview'
import { useCardImage } from '../../forge/hooks/useCardImage'
import { aplicarVariante, cartasConVariantes, variantesElegibles } from '../../shared/data/variantes'
import type { VarianteCarta, VariantesElegidas } from '../../shared/data/variantes'
import { Seccion } from '../../shared/ui/Seccion'
import { getCardMeta } from '../game'
import { guardarVarianteLocal, leerVariantesLocal } from './variantesApi'

const ANCHO_MINIATURA = 104
const ESCALA = ANCHO_MINIATURA / 744

/** La carta dibujada tal como se verá con esa variante (o la normal si es null), a tamaño de miniatura. */
function Miniatura({ cardId, variante }: { cardId: string; variante: VarianteCarta | null }) {
  const meta = getCardMeta(cardId)
  const arteBase = useCardImage(cardId, meta?.hasImage, meta?.imageUrl)
  if (!meta) return null
  return (
    <span
      className="relative block shrink-0 overflow-hidden rounded-md border border-[#3b3b5c]"
      style={{ width: ANCHO_MINIATURA, height: Math.round(1038 * ESCALA) }}
    >
      <span className="block" style={{ width: 744, height: 1038, transform: `scale(${ESCALA})`, transformOrigin: 'top left' }}>
        <RenderCarta card={aplicarVariante(meta, variante ?? undefined)} imageUrl={variante?.imagen ?? arteBase} acabado={variante?.acabado} />
      </span>
    </span>
  )
}

function Opcion({ cardId, variante, activo, onElegir }: { cardId: string; variante: VarianteCarta | null; activo: boolean; onElegir: () => void }) {
  const nombre = variante?.nombre ?? 'Normal'
  return (
    <button
      type="button"
      role="radio"
      aria-checked={activo}
      aria-label={nombre}
      onClick={onElegir}
      className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-2 text-center transition focus:outline-none focus-visible:border-ether-400 ${
        activo ? 'border-ether-400 bg-ether-600/10 shadow-[0_0_18px_-4px_rgba(144,144,255,0.5)]' : 'border-white/10 bg-white/[0.02] hover:border-white/25'
      }`}
    >
      <Miniatura cardId={cardId} variante={variante} />
      <span className={`text-xs font-medium ${activo ? 'text-ether-200' : 'text-gray-200'}`}>{nombre}</span>
      {variante?.adquisicion === 'tienda' && <span className="text-[10px] text-amber-300">De tienda (prueba)</span>}
    </button>
  )
}

/**
 * Elegir la variante (foil, holo, arte alterno, full art) con la que se ve cada una de tus cartas en el tablero. Solo salen las cartas
 * que tienen variantes disponibles. Se guarda al instante en este navegador y por ahora la ves solo tú.
 */
export function SelectorVariantes() {
  const [elegidas, setElegidas] = useState<VariantesElegidas>(() => leerVariantesLocal())
  const cartas = cartasConVariantes()

  function elegir(cardId: string, varianteId: string | null) {
    if ((elegidas[cardId] ?? null) === varianteId) return
    guardarVarianteLocal(cardId, varianteId)
    setElegidas(leerVariantesLocal())
  }

  return (
    <section aria-label="Variantes de las cartas" className="space-y-4">
      <Seccion cantidad={cartas.length}>Variantes de tus cartas</Seccion>
      <p className="text-xs text-gray-500">
        Elige cómo se ve cada carta en el tablero: foil, holo, otro arte o arte a sangre completa. Por ahora se guarda solo en este navegador y lo
        ves únicamente tú.
      </p>
      {cartas.length === 0 ? (
        <p className="text-sm text-gray-500">Todavía no hay variantes disponibles. Cuando salgan, las verás aquí.</p>
      ) : (
        <ul className="space-y-4">
          {cartas.map((cardId) => {
            const opciones = variantesElegibles(cardId)
            const actual = elegidas[cardId] ?? null
            return (
              <li key={cardId} className="space-y-2 rounded-xl border border-white/10 p-3">
                <p className="text-sm font-medium text-gray-100">{getCardMeta(cardId)?.name ?? cardId}</p>
                <div role="radiogroup" aria-label={`Variante de ${getCardMeta(cardId)?.name ?? cardId}`} className="flex flex-wrap gap-3">
                  <Opcion cardId={cardId} variante={null} activo={actual === null} onElegir={() => elegir(cardId, null)} />
                  {opciones.map((v) => (
                    <Opcion key={v.id} cardId={cardId} variante={v} activo={actual === v.id} onElegir={() => elegir(cardId, v.id)} />
                  ))}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
