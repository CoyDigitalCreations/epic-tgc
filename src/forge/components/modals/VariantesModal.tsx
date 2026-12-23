import { useEffect, useMemo, useState } from 'react'
import type { ChangeEvent } from 'react'
import { Boton } from '../../../shared/ui/Boton'
import { Campo, CLASE_CAMPO } from '../../../shared/ui/Campo'
import { Modal } from '../../../shared/ui/Modal'
import { ACABADOS } from '../../../shared/data/acabados'
import { idVariante, slugVariante } from '../../../shared/data/fuenteVariantes'
import { aplicarVariante, tieneEfectoVisual } from '../../../shared/data/variantes'
import type { AcabadoVariante, VarianteCarta } from '../../../shared/data/variantes'
import { useCardStore } from '../../store/useCardStore'
import { useVariantesStore } from '../../store/useVariantesStore'
import { getCardImage } from '../../utils/image-store'
import { archivoAWebp } from '../../utils/a-webp'
import { exportarFuenteVariantes } from '../../utils/export-variantes'
import { RenderCarta } from '../CardPreview'

const ANCHO_PREVIA = 190
const ESCALA_PREVIA = ANCHO_PREVIA / 744

interface Props {
  isOpen: boolean
  onClose: () => void
}

/**
 * Variantes de una carta (foil/holo, arte alterno, full art): se cargan aquí y se exportan a FuenteVariantes.json; después
 * `npm run sync:variantes` las deja en el juego. Una variante COMBINA: acabado + arte alterno + full art, en cualquier mezcla.
 */
export function VariantesModal({ isOpen, onClose }: Props) {
  const cartas = useCardStore((s) => s.cards)
  const variantes = useVariantesStore((s) => s.variantes)
  const guardar = useVariantesStore((s) => s.guardar)
  const quitar = useVariantesStore((s) => s.quitar)

  const [cardId, setCardId] = useState('')
  const [nombre, setNombre] = useState('')
  const [acabado, setAcabado] = useState<AcabadoVariante | ''>('')
  const [fullArt, setFullArt] = useState(false)
  const [adquisicion, setAdquisicion] = useState<'gratis' | 'tienda'>('tienda')
  const [imagen, setImagen] = useState<string | undefined>()
  const [error, setError] = useState<string | null>(null)
  const [arteBase, setArteBase] = useState<string | undefined>()

  const carta = useMemo(() => cartas.find((c) => c.id === cardId), [cartas, cardId])
  const deLaCarta = variantes.filter((v) => v.cardId === cardId)
  const id = cardId && slugVariante(nombre) ? idVariante(cardId, nombre) : ''
  const yaExiste = deLaCarta.some((v) => v.id === id)

  // Arte actual de la carta (para ver la variante sobre el arte de siempre cuando no sube uno alterno)
  useEffect(() => {
    let vigente = true
    if (!carta) {
      setArteBase(undefined)
      return
    }
    ;(carta.hasImage ? getCardImage(carta.id) : Promise.resolve(undefined)).then((url) => {
      if (vigente) setArteBase(url ?? carta.imageUrl)
    })
    return () => {
      vigente = false
    }
  }, [carta])

  useEffect(() => {
    if (!isOpen) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const borrador: Pick<VarianteCarta, 'acabado' | 'imagen' | 'fullArt'> = { acabado: acabado || undefined, imagen, fullArt }
  const sinEfecto = !tieneEfectoVisual(borrador)

  async function elegirImagen(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0]
    if (!archivo) return
    setError(null)
    try {
      setImagen(await archivoAWebp(archivo))
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function agregar() {
    if (!carta || !id || sinEfecto) return
    await guardar(
      { id, cardId: carta.id, nombre: nombre.trim(), ...(acabado ? { acabado } : {}), ...(fullArt ? { fullArt: true } : {}), adquisicion },
      imagen,
    )
    setNombre('')
    setAcabado('')
    setFullArt(false)
    setImagen(undefined)
  }

  async function exportar() {
    setError(null)
    try {
      await exportarFuenteVariantes(variantes)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  const previaCarta = carta ? aplicarVariante(carta, { fullArt }) : undefined

  return (
    <Modal
      titulo="Variantes de carta"
      subtitulo="Foil, holo, arte alterno y full art. Una variante puede combinarlos. Exporta FuenteVariantes.json, colócalo en seed/ y corre npm run sync:variantes."
      icono="✨"
      ancho="xl"
      onCerrar={onClose}
      pie={
        <>
          <span className="mr-auto self-center text-[11px] text-gray-500">{variantes.length} variante(s) guardada(s)</span>
          <Boton onClick={exportar} disabled={variantes.length === 0}>
            Exportar FuenteVariantes.json
          </Boton>
          <Boton variante="primario" onClick={onClose}>
            Cerrar
          </Boton>
        </>
      }
    >
      <div className="grid gap-5 pt-2 md:grid-cols-[1fr_auto]">
        <div className="flex flex-col gap-4">
          <Campo etiqueta="Carta">
            <select value={cardId} onChange={(e) => setCardId(e.target.value)} className={`${CLASE_CAMPO} cursor-pointer`}>
              <option value="">Elige una carta de tu colección…</option>
              {cartas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.id} — {c.name}
                </option>
              ))}
            </select>
          </Campo>

          {carta && deLaCarta.length > 0 && (
            <ul className="flex flex-col gap-1 rounded-lg border border-card-border p-2 text-xs text-gray-300">
              {deLaCarta.map((v) => (
                <li key={v.id} className="flex items-center gap-2">
                  <span className="font-medium text-gray-100">{v.nombre}</span>
                  <span className="text-gray-500">
                    {[v.acabado, v.tieneImagen && 'arte', v.fullArt && 'full art', v.adquisicion].filter(Boolean).join(' · ')}
                  </span>
                  <button type="button" onClick={() => quitar(v.id)} className="ml-auto cursor-pointer text-red-300 hover:text-red-200">
                    Quitar
                  </button>
                </li>
              ))}
            </ul>
          )}

          {carta && (
            <>
              <Campo etiqueta="Nombre de la variante">
                <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: Aurora" className={CLASE_CAMPO} />
              </Campo>
              {nombre && !id && <p className="-mt-2 text-[11px] text-red-300">Usa letras o números en el nombre.</p>}
              {yaExiste && <p className="-mt-2 text-[11px] text-amber-300">Ya existe «{id}»: al agregar se reemplaza.</p>}

              <div className="grid gap-4 sm:grid-cols-2">
                <Campo etiqueta="Acabado">
                  <select value={acabado} onChange={(e) => setAcabado(e.target.value as AcabadoVariante | '')} className={`${CLASE_CAMPO} cursor-pointer`}>
                    <option value="">Ninguno</option>
                    {ACABADOS.filter((a) => a.id !== 'ninguno').map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.nombre}
                      </option>
                    ))}
                  </select>
                </Campo>
                <Campo etiqueta="Cómo se consigue">
                  <select value={adquisicion} onChange={(e) => setAdquisicion(e.target.value as 'gratis' | 'tienda')} className={`${CLASE_CAMPO} cursor-pointer`}>
                    <option value="tienda">Tienda (de pago)</option>
                    <option value="gratis">Gratis</option>
                  </select>
                </Campo>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-200">
                <input type="checkbox" checked={fullArt} onChange={(e) => setFullArt(e.target.checked)} />
                Full art (arte a sangre completa)
              </label>

              <Campo etiqueta="Arte alterno (opcional, se convierte a WebP)">
                <input type="file" accept="image/png,image/jpeg,image/webp,image/avif" onChange={elegirImagen} className="text-xs text-gray-300" />
              </Campo>
              {imagen && (
                <button type="button" onClick={() => setImagen(undefined)} className="-mt-2 w-fit cursor-pointer text-[11px] text-gray-400 hover:text-gray-200">
                  Quitar el arte cargado
                </button>
              )}

              {sinEfecto && <p className="text-[11px] text-amber-300">Elige un acabado, un arte alterno o full art: si no, sería igual a la carta normal.</p>}
              {error && <p className="text-[11px] text-red-300">{error}</p>}
              <Boton variante="primario" onClick={agregar} disabled={!id || sinEfecto}>
                {yaExiste ? 'Reemplazar variante' : 'Agregar variante'}
              </Boton>
            </>
          )}
        </div>

        <div className="flex flex-col items-center gap-2">
          <span className="text-[11px] uppercase tracking-wider text-gray-500">Vista previa</span>
          <div className="relative overflow-hidden rounded-lg" style={{ width: ANCHO_PREVIA, height: Math.round(1038 * ESCALA_PREVIA) }}>
            {previaCarta ? (
              <div style={{ width: 744, height: 1038, transform: `scale(${ESCALA_PREVIA})`, transformOrigin: 'top left' }}>
                <RenderCarta card={previaCarta} imageUrl={imagen ?? arteBase} acabado={acabado || 'ninguno'} acabadoAnimado />
              </div>
            ) : (
              <div className="flex h-full w-full items-center justify-center rounded-lg border border-dashed border-card-border text-center text-xs text-gray-500">
                Elige una carta
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  )
}
