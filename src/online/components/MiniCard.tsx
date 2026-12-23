import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { RenderCarta } from '../../forge/components/CardPreview'
import { useCardImage } from '../../forge/hooks/useCardImage'
import type { AnyCard } from '../../shared/types'
import { getCardMeta } from '../game'
import type { CardInstance } from '../game'
import { useAnimacionActiva, useEnVuelo } from '../animacion/contexto'
import { useAcabados } from '../acabados/contexto'
import { aplicarVariante, varianteElegida } from '../../shared/data/variantes'
import { useVariantes } from '../variantes/contexto'
import { useDorsos } from '../dorsos/contexto'
import { DorsoCarta } from '../dorsos/DorsoCarta'
import { useInspeccionar } from './tableroContext'

const ANCHO_CARTA = 744
const ALTO_CARTA = 1038
/** Duración de la revelación de una carta (debe coincidir con `.anim-revelar-*` en index.css). */
const DURACION_REVELAR_MS = 900

export const TAMANOS = { xs: 44, sm: 64, md: 74, lg: 128 } as const
export type TamanoMini = keyof typeof TAMANOS

/** Opción extra del menú emergente de la carta (junto a "Ver carta"). */
export interface OpcionMenuCarta {
  etiqueta: string
  onElegir: () => void
}

interface MiniCardProps {
  inst: CardInstance
  tamano?: TamanoMini
  /** Ancho en px que pisa a `tamano` (el fantasma de la animación de movimiento usa el de su destino). */
  anchoPx?: number
  /**
   * Copia "decorativa" (inspector, fantasma de animación): sin ancla `data-inst`
   * (no debe confundir la medición del FLIP) y sin alimentar al inspector por hover.
   */
  sinAncla?: boolean
  /** Sin tooltip ni `title` con el nombre: para galerías que ya muestran el nombre como etiqueta (evita duplicarlo). */
  sinTooltip?: boolean
  /**
   * Override del meta a renderizar (p. ej. stats modificadas por efectos:
   * poder/resistencia actuales de la instancia). Si no se pasa, se usa
   * getCardMeta(inst.cardId).
   */
  carta?: AnyCard
  agotado?: boolean
  seleccionada?: boolean
  /**
   * Muestra la carta como DORSO (boca abajo) aunque su cardId sea visible
   * para el jugador (Arcanas/Combate/Vínculos propios). El clic/zoom siguen
   * funcionando: el dueño puede inspeccionar su propia carta.
   */
  bocaAbajo?: boolean
  onClick?: () => void
  /**
   * Abre la carta en grande (CartaZoom) para revisar su efecto. Si `onClick`
   * también está definido, el clic de la carta hace lo suyo y aparece una
   * lupita para el zoom; si no, el clic abre un menú emergente con "Ver carta"
   * (el zoom NUNCA se abre por un clic suelto: así no se cuela al pulsar un
   * botón de acción de la carta).
   */
  onZoom?: () => void
  /** Opciones extra del menú emergente (p. ej. "Ver todos"). Solo aplican si la carta no tiene `onClick`. */
  opciones?: OpcionMenuCarta[]
  title?: string
  /**
   * Nombre del campeón al que está equipado este artefacto (Mística/Arcana).
   * Se muestra en el tooltip hover: "→ equipado a [nombre]".
   */
  equipadoANombre?: string
  /**
   * Éteres bloqueados como MiniCards encima de la carta (Místicas/Arcanas).
   * Los puntos azules en la carta se mantienen como indicador adicional.
   * Si se pasa, se renderizan horizontalmente SOBRE la carta.
   */
  eteresBloqueados?: CardInstance[]
  /** Click en la fila de Éteres bloqueados (abre el panel de bloqueados). */
  onÉterClick?: () => void
  /** Marcador extra superpuesto (badges de estado de zona). */
  marca?: ReactNode
  /** Tablero invertido: counter-rotate la lupita de zoom. */
  invertida?: boolean
  /**
   * Rota la carta 90° si está agotada (solo casillas del campo 2B-2F).
   * Default false: en modales, cadena, mano y paneles SIEMPRE vertical.
   */
  rotarSiAgotado?: boolean
  /**
   * Los `children` (botones de acción) se superponen sobre la parte baja de la
   * carta en vez de ir debajo: no agrandan la casilla ni mueven el tablero
   * cuando aparecen (p. ej. Atacar/Bloquear/Activar de un Campeón).
   */
  hijosSobreCarta?: boolean
  children?: ReactNode
}

/**
 * Miniatura de carta en el tablero. Se renderiza desde la VISTA 6.2:
 * `cardId === null` → dorso (carta oculta al jugador). Si `bocaArriba`
 * (Vínculo roto por Ruptura) se marca como tal.
 * Reutiliza `RenderCarta` del creador (744×1038) escalado: las cartas del
 * tablero se ven IDÉNTICAS a las exportadas desde Éter Forge.
 */
export function MiniCard({
  inst,
  tamano = 'md',
  anchoPx,
  sinAncla,
  sinTooltip,
  carta,
  agotado,
  seleccionada,
  bocaAbajo,
  onClick,
  onZoom,
  opciones,
  title,
  equipadoANombre,
  eteresBloqueados,
  onÉterClick,
  marca,
  invertida,
  rotarSiAgotado = false,
  hijosSobreCarta = false,
  children,
}: MiniCardProps) {
  const cardId = inst.cardId ?? undefined
  const meta = cardId ? (carta ?? getCardMeta(cardId)) : null
  const imagenBase = useCardImage(cardId, meta?.hasImage, meta?.imageUrl)
  // Variante elegida por su dueño para esta carta (arte alterno, foil/holo, full art); sin ella, la carta de siempre
  const variante = varianteElegida(useVariantes()[inst.owner], cardId)
  const imageUrl = variante?.imagen ?? imagenBase
  const ancho = anchoPx ?? TAMANOS[tamano]
  const escala = ancho / ANCHO_CARTA
  // Su fantasma está en vuelo: la carta real espera invisible (conserva el hueco)
  const visibility = useEnVuelo(inst.cardInstanceId) ? 'hidden' : undefined
  const inspeccionar = useInspeccionar()
  // Reverso de la carta: el que eligió su DUEÑO (el rival ve sus dorsos con el reverso que ese rival escogió)
  const dorso = useDorsos()[inst.owner] ?? 0
  // Acabado (foil/holo): el de la variante manda sobre el global de prueba. Estático en el tablero (muchas cartas a la vez), animado solo en el zoom
  const acabadoGlobal = useAcabados()[inst.owner]
  const acabado = variante?.acabado ?? acabadoGlobal
  const ancla = sinAncla ? undefined : inst.cardInstanceId
  // Rotación SOLO en campo (rotarSiAgotado): modales/mano/cadena siempre vertical
  const agotada = rotarSiAgotado && (agotado ?? inst.agotado === true)
  // Invocación cansada (§5.2): el Campeón recién invocado está ENDEREZADO pero no ataca este turno → atenuado
  const cansada = rotarSiAgotado && meta?.type === 'Campeón' && inst.entradaEsteTurno === true
  const eteres = inst.eterBloqueado?.length ?? 0
  // Éteres bloqueados como cartas encima (solo Místicas/Arcanas)
  const esArtefacto = meta?.type === 'Mística' || meta?.type === 'Arcana'
  const eteresVisibles = esArtefacto && eteresBloqueados && eteresBloqueados.length > 0
  // Tooltip hover: nombre + vínculo de equipamiento
  const tooltipBase = equipadoANombre
    ? `${meta?.name ?? ''} → equipado a ${equipadoANombre}`
    : (title ?? meta?.name ?? '')
  const tooltipTexto = cansada ? `${tooltipBase} (invocación cansada: no ataca este turno)` : tooltipBase
  // Último Éter bloqueado para el overlay rotado (hooks arriba del return)
  const ultimoEter = eteresVisibles ? eteresBloqueados![eteresBloqueados!.length - 1] : null
  const metaEter = ultimoEter?.cardId ? getCardMeta(ultimoEter.cardId) : null
  const imgEter = useCardImage(ultimoEter?.cardId ?? undefined, metaEter?.hasImage, metaEter?.imageUrl)
  // Éter cards don't have combat stats (poder/resistencia) — metaEter is enough
  const eterRender: AnyCard | null = metaEter
  /**
   * Campeón cansado: la carta se gira 90° (parte de arriba hacia la IZQUIERDA)
   * con la MISMA escala que la vertical: la rotada ocupa altoCarta × ancho,
   * exactamente el tamaño de la carta vertical girada. Las casillas del tablero
   * son tan anchas como el alto de una carta (ANCHO_CELDA) para acomodarla.
   */
  const altoCarta = ALTO_CARTA * escala

  // Revelación en el lugar (Ruptura de un Vínculo, Arcana que se activa): el dorso gira y aparece la cara.
  const esDorso = !cardId || !meta || !!bocaAbajo
  const animar = useAnimacionActiva()
  const eraDorso = useRef(esDorso)
  const [revelando, setRevelando] = useState(false)
  useEffect(() => {
    const antes = eraDorso.current
    eraDorso.current = esDorso
    if (!antes || esDorso || !animar) return
    setRevelando(true)
    const id = window.setTimeout(() => setRevelando(false), DURACION_REVELAR_MS)
    return () => window.clearTimeout(id)
  }, [esDorso, animar])

  // Menú emergente de la carta (Ver carta / opciones extra). Solo si el clic no tiene otro oficio.
  const anclaRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [menu, setMenu] = useState<{ x: number; arriba: number; abajo: number } | null>(null)
  const entradasMenu: OpcionMenuCarta[] = [
    ...(onZoom ? [{ etiqueta: 'Ver carta', onElegir: onZoom }] : []),
    ...(opciones ?? []),
  ]
  const conMenu = !onClick && entradasMenu.length > 0
  const alternarMenu = () => {
    if (menu) return setMenu(null)
    const r = anclaRef.current?.getBoundingClientRect()
    if (r) setMenu({ x: r.left + r.width / 2, arriba: r.top, abajo: r.bottom })
  }
  const alHacerClic = onClick ?? (conMenu ? alternarMenu : undefined)

  useEffect(() => {
    if (!menu) return
    const cerrar = () => setMenu(null)
    const fuera = (e: PointerEvent) => {
      const objetivo = e.target as Node
      if (!menuRef.current?.contains(objetivo) && !anclaRef.current?.contains(objetivo)) cerrar()
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrar()
    }
    document.addEventListener('pointerdown', fuera)
    document.addEventListener('keydown', escape)
    window.addEventListener('scroll', cerrar, true)
    window.addEventListener('resize', cerrar)
    return () => {
      document.removeEventListener('pointerdown', fuera)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('scroll', cerrar, true)
      window.removeEventListener('resize', cerrar)
    }
  }, [menu])

  // En un portal: no lo recortan las casillas ni lo gira el tablero invertido
  const menuNode =
    menu &&
    createPortal(
      <div
        ref={menuRef}
        role="group"
        aria-label="Opciones de la carta"
        onClick={(e) => e.stopPropagation()}
        className="fixed z-[70] flex flex-col gap-1 min-w-28 p-1.5 rounded-lg bg-[#0d0d14]/95 border border-card-border shadow-2xl"
        style={
          menu.arriba > 90
            ? { left: menu.x, top: menu.arriba - 6, transform: 'translate(-50%, -100%)' }
            : { left: menu.x, top: menu.abajo + 6, transform: 'translateX(-50%)' }
        }
      >
        {entradasMenu.map((o) => (
          <button
            key={o.etiqueta}
            onClick={() => {
              setMenu(null)
              o.onElegir()
            }}
            className="text-xs px-3 py-1.5 rounded transition-colors cursor-pointer whitespace-nowrap bg-surface-2 hover:bg-card-border text-gray-300"
          >
            {o.etiqueta}
          </button>
        ))}
      </div>,
      document.body,
    )

  if (esDorso) {
    // Dorso: boca abajo (mano rival, mazos, Arcanas/Vínculos rivales o
    // Arcanas/Combate/Vínculos PROPIOS que el dueño prefiere ver como dorso).
    // Si hay onClick/onZoom (carta propia) el clic abre su menú ("Ver carta").
    return (
      <div className="flex flex-col items-center gap-1" style={{ width: ancho, visibility }}>
        <div
          ref={anclaRef}
          data-inst={ancla}
          style={{
            aspectRatio: '744/1038',
            width: ancho,
            borderRadius: 6,
            border: '1px solid #3b3b5c',
            background: 'linear-gradient(135deg, #14142b 0%, #1e1e3a 60%, #2a2a4e 100%)',
            overflow: 'hidden',
            cursor: alHacerClic ? 'pointer' : 'default',
          }}
          onClick={alHacerClic}
          aria-label="Carta boca abajo"
        >
          <DorsoCarta id={dorso} />
        </div>
        {menuNode}
        {children}
      </div>
    )
  }

  // Stats en vivo de la instancia (overrides de efectos), para que el badge
  // ATK/RES del render muestre los valores ACTUALES, no los del meta.
  const conStatsVivos =
    meta.type === 'Campeón' && (inst.poder !== undefined || inst.resistencia !== undefined)
  const cartaViva: AnyCard = conStatsVivos
    ? {
        ...meta,
        stats: {
          ...meta.stats,
          poder: inst.poder ?? meta.stats.poder,
          resistencia: inst.resistencia ?? meta.stats.resistencia,
        },
      }
    : meta
  const aRenderizar = aplicarVariante(cartaViva, variante)

  return (
    <div className="group relative flex flex-col items-center gap-1" style={{ width: ancho, visibility }}>
      {/* Tooltip hover: nombre de la carta + vínculo equipado */}
      {meta && !sinTooltip && !menu && (
        <div
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 z-30 opacity-0 group-hover:opacity-100 transition-opacity duration-150 whitespace-nowrap px-2 py-1 rounded bg-black/85 border border-gray-600 text-[10px] text-gray-200"
          style={{ bottom: '100%', marginBottom: 4 }}
        >
          {tooltipTexto}
        </div>
      )}
      <div
        ref={anclaRef}
        data-inst={ancla}
        onMouseEnter={sinAncla ? undefined : () => inspeccionar({ inst, carta: aRenderizar })}
        style={{
          width: agotada ? altoCarta : ancho,
          height: agotada ? ancho : altoCarta,
          position: 'relative',
          cursor: alHacerClic ? 'pointer' : 'default',
          transition: 'transform 150ms ease, box-shadow 150ms ease',
        }}
        onClick={alHacerClic}
        title={sinTooltip ? undefined : tooltipTexto}
      >
        <div className={revelando ? 'anim-revelar-frente' : undefined} style={{ position: 'absolute', inset: 0 }}>
          {rotarSiAgotado ? (
            // Campo: el giro de agotar/enderezar se anima girando la carta sobre su centro
            <div
              data-cansada={cansada ? 'true' : undefined}
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: agotada ? 'none' : undefined,
                opacity: cansada ? 0.55 : 1,
                transition: 'opacity 150ms ease',
              }}
            >
              <div
                className={animar ? 'anim-giro' : undefined}
                style={{
                  transform: `scale(${escala}) rotate(${agotada ? -90 : 0}deg)`,
                  transformOrigin: 'center',
                  width: ANCHO_CARTA,
                  height: ALTO_CARTA,
                }}
              >
                <RenderCarta card={aRenderizar} imageUrl={imageUrl} acabado={acabado} />
              </div>
            </div>
          ) : (
            <div
              style={{
                transform: `scale(${escala})`,
                transformOrigin: 'top left',
                width: ANCHO_CARTA,
                height: ALTO_CARTA,
              }}
            >
              <RenderCarta card={aRenderizar} imageUrl={imageUrl} acabado={acabado} />
            </div>
          )}
        </div>
        {revelando && (
          <div
            aria-hidden="true"
            className="anim-revelar-dorso"
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: 6,
              border: '1px solid #3b3b5c',
              background: 'linear-gradient(135deg, #14142b 0%, #1e1e3a 60%, #2a2a4e 100%)',
              overflow: 'hidden',
              pointerEvents: 'none',
              zIndex: 5,
            }}
          >
            <DorsoCarta id={dorso} />
          </div>
        )}

        {/* Anillo de selección (éteres elegidos para pagar, carta en modo selección) */}
        {seleccionada && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: 8,
              border: '2px solid #fbbf24',
              boxShadow: '0 0 10px rgba(251,191,36,0.7)',
              pointerEvents: 'none',
            }}
            aria-hidden="true"
          />
        )}

        {/* Badge de Vínculo roto (bocaArriba por Ruptura) */}
        {inst.bocaArriba && meta?.type === 'Vínculo' && (
          <div
            style={{
              position: 'absolute',
              top: ancho * 0.08,
              left: 0,
              right: 0,
              textAlign: 'center',
              fontSize: tamano === 'sm' ? 5 : 7,
              color: '#f59e0b',
              fontWeight: 700,
              letterSpacing: 1,
              textTransform: 'uppercase',
              textShadow: '0 1px 3px rgba(0,0,0,0.9)',
              pointerEvents: 'none',
            }}
          >
            Roto
          </div>
        )}

        {/* Último Éter bloqueado como overlay SOBRE la imagen (Místicas/Arcanas).
            Solo la última carta, en posición rotada (como agotado). Los puntos
            azules abajo indican el total. Clic abre el panel con todas.
            El overlay es MÁS GRANDE que la carta y sobresale de ella. */}
        {eteresVisibles && eterRender && (
          <div
            className="cursor-pointer"
            onClick={(e) => {
              e.stopPropagation()
              onÉterClick?.()
            }}
            title="Ver Éteres bloqueados"
            style={{
              position: 'absolute',
              bottom: 6,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 4,
              pointerEvents: 'auto',
            }}
          >
            <div
              style={{
                width: ancho * 1.3,
                height: ancho * 0.85,
                position: 'relative',
              }}
            >
              {/* Carta rotada 90° (posición agotado) — claramente más ancha que la carta madre */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  pointerEvents: 'none',
                }}
              >
                <div
                  style={{
                    transform: `scale(${(ancho * 0.85) / ANCHO_CARTA}) rotate(-90deg)`,
                    transformOrigin: 'center',
                    width: ANCHO_CARTA,
                    height: ALTO_CARTA,
                  }}
                >
                  <RenderCarta card={eterRender} imageUrl={imgEter} />
                </div>
              </div>
            </div>
            {/* Badge ×N si hay más de una */}
            {eteresBloqueados!.length > 1 && (
              <span
                style={{
                  position: 'absolute',
                  bottom: -2,
                  right: -4,
                  background: 'rgba(0,0,0,0.8)',
                  color: '#22d3ee',
                  fontSize: 8,
                  fontWeight: 700,
                  padding: '1px 4px',
                  borderRadius: 4,
                  border: '1px solid rgba(34,211,238,0.4)',
                  pointerEvents: 'none',
                  ...(invertida ? { transform: 'rotate(180deg)' } : undefined),
                }}
              >
                ×{eteresBloqueados!.length}
              </span>
            )}
          </div>
        )}

        {/* Éteres bloqueados — indicador (puntos azules, 1B-1F) */}
        {eteres > 0 && (
          <div
            style={{
              position: 'absolute',
              bottom: 2,
              left: 3,
              display: 'flex',
              gap: 1,
              pointerEvents: 'none',
            }}
          >
            {Array.from({ length: eteres }).map((_, i) => (
              <span
                key={i}
                style={{
                  width: Math.max(3, ancho * 0.05),
                  height: Math.max(3, ancho * 0.05),
                  borderRadius: 99,
                  background: '#22d3ee',
                  display: 'inline-block',
                }}
              />
            ))}
          </div>
        )}

        {marca}

        {/* Botones de acción superpuestos sobre la parte baja de la carta (no agrandan la casilla) */}
        {hijosSobreCarta && children && (
          <div
            className="absolute inset-x-0 bottom-0 z-10 flex justify-center px-0.5 pb-0.5 pt-3"
            style={{ background: 'linear-gradient(to top, rgba(8,8,16,0.92) 40%, transparent)' }}
            // Pulsar un botón de acción (Bloquear, Atacar…) no debe disparar el clic de la carta
            onClick={(e) => e.stopPropagation()}
          >
            {children}
          </div>
        )}

        {/* Lupita de zoom: solo cuando el clic de la carta ya hace otra cosa
            (pagar éter, responder…). Sin onClick, el clic directo abre el zoom. */}
        {onClick && onZoom && (
          <span
            role="button"
            aria-label="Ver carta grande"
            onClick={(e) => {
              e.stopPropagation()
              onZoom()
            }}
            style={{
              position: 'absolute',
              bottom: 2,
              right: 2,
              zIndex: 5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: Math.max(14, ancho * 0.09),
              height: Math.max(14, ancho * 0.09),
              borderRadius: 6,
              background: 'rgba(0,0,0,0.7)',
              border: '1px solid #4b4b7a',
              color: '#e5e7eb',
              ...(invertida ? { transform: 'rotate(180deg)' } : undefined),
              cursor: 'pointer',
            }}
          >
            <svg width={Math.max(7, ancho * 0.045)} height={Math.max(7, ancho * 0.045)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <line x1="16.5" y1="16.5" x2="21" y2="21" />
            </svg>
          </span>
        )}
      </div>
      {menuNode}
      {!hijosSobreCarta && children}
    </div>
  )
}
