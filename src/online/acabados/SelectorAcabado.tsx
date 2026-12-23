import { useState } from 'react'
import { CapaAcabado } from '../../forge/components/card-art/CapaAcabado'
import { ACABADOS } from '../../shared/data/acabados'
import type { AcabadoId } from '../../shared/data/acabados'
import { Seccion } from '../../shared/ui/Seccion'
import { guardarAcabadoLocal, leerAcabadoLocal } from './acabadoApi'

/**
 * Elegir el acabado que llevan tus cartas en el tablero. Es una prueba: se guarda solo en este navegador y por ahora lo ves tú.
 */
export function SelectorAcabado() {
  const [elegido, setElegido] = useState<AcabadoId>(() => leerAcabadoLocal())

  function elegir(id: AcabadoId) {
    if (id === elegido) return
    setElegido(id)
    guardarAcabadoLocal(id)
  }

  return (
    <section aria-label="Acabado de las cartas" className="space-y-4">
      <Seccion>Acabado de tus cartas</Seccion>
      <p className="text-xs text-gray-500">
        Elige un efecto de brillo para tus cartas en el tablero. Por ahora se guarda solo en este navegador y lo ves únicamente tú.
      </p>
      <div role="radiogroup" aria-label="Acabado de tus cartas" className="grid grid-cols-3 gap-4 sm:max-w-md">
        {ACABADOS.map((a) => {
          const activo = a.id === elegido
          return (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={activo}
              aria-label={a.nombre}
              onClick={() => elegir(a.id)}
              className={`group flex cursor-pointer flex-col items-center gap-2 rounded-xl border p-2 text-center transition focus:outline-none focus-visible:border-ether-400 ${
                activo ? 'border-ether-400 bg-ether-600/10 shadow-[0_0_18px_-4px_rgba(144,144,255,0.5)]' : 'border-white/10 bg-white/[0.02] hover:border-white/25'
              }`}
            >
              {/* Muestra: la capa llena su contenedor, que tiene la proporción de una carta */}
              <span
                className="relative block w-full overflow-hidden rounded-md border border-[#3b3b5c] bg-linear-to-br from-[#14142b] to-[#2a2a4e]"
                style={{ aspectRatio: '744/1038' }}
              >
                <CapaAcabado tipo={a.id} animado radio={6} />
              </span>
              <span className="space-y-0.5">
                <span className={`block text-xs font-medium ${activo ? 'text-ether-200' : 'text-gray-200'}`}>{a.nombre}</span>
                <span className="block text-[10px] text-gray-500">{a.descripcion}</span>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
