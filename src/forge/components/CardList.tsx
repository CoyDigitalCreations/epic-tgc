import { lazy, Suspense, useState, useMemo, useRef, useEffect } from 'react'
import { useCardStore } from '../store/useCardStore'
import { exportCollectionToJson, importCollectionFromJson, exportCollectionSinArte, FUENTE_ARTE, FUENTE_EFECTOS } from '../utils/export-json'
import { exportPaqueteToJson, importPaqueteFromJson } from '../utils/export-paquete'
import { CARD_TYPES, RARITIES, KEYWORDS, FACCIONES, type CardType, type Faccion, type Keyword, type Rarity } from '../../shared/types'
import { PAQUETES, ESTASIS_CARDS, DISONANCIA_CARDS, PURGA_CARDS, MUTACION_CARDS, ESTANDAR_CARDS, progresoPaquete } from '../../shared/data/paquetes'
import { RuneIcon } from './card-art'
import { ConfirmModal } from './modals/ConfirmModal'
import { ColeccionModal } from './modals/ColeccionModal'
import { PaqueteModal } from './modals/PaqueteModal'
import { VariantesModal } from './modals/VariantesModal'
import { useCardImage } from '../hooks/useCardImage'
import type { AnyCard } from '../../shared/types'

/** El balance se carga bajo demanda: el Card-Maker no trae el código del balanceador hasta que alguien pide ver una carta. */
const BalanceCartaModal = lazy(() => import('./modals/BalanceCartaModal').then((m) => ({ default: m.BalanceCartaModal })))

/** Cartas disponibles por paquete (clave = paquete.id) — el import los agrega a la colección */
const CARTAS_POR_PAQUETE: Record<string, AnyCard[]> = {
  estasis: ESTASIS_CARDS,
  disonancia: DISONANCIA_CARDS,
  purga: PURGA_CARDS,
  mutacion: MUTACION_CARDS,
  estandar: ESTANDAR_CARDS,
}

/** Tamaño de las miniaturas: ancho mínimo de cada tarjeta en la rejilla (S/M/L). */
const DENSIDADES = { s: 72, m: 96, l: 132 } as const
type Densidad = keyof typeof DENSIDADES
const CLAVE_DENSIDAD = 'forge:coleccion-densidad'

function leerDensidad(): Densidad {
  try {
    const v = localStorage.getItem(CLAVE_DENSIDAD)
    return v === 's' || v === 'm' || v === 'l' ? v : 'm'
  } catch {
    return 'm'
  }
}

const ITEM_MENU = 'w-full cursor-pointer rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-left text-xs text-gray-300 transition-colors hover:bg-white/10'
const ITEM_MENU_ORO = 'w-full cursor-pointer rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-left text-xs text-amber-200 transition-colors hover:bg-amber-500/20'
const ITEM_MENU_PELIGRO = 'w-full cursor-pointer rounded-lg border border-red-400/20 bg-red-600/20 px-3 py-1.5 text-left text-xs text-red-200 transition-colors hover:bg-red-600/40'

interface CardGridItemProps {
  card: AnyCard
  selected: boolean
  onSelect: () => void
  onEdit: () => void
  onBalance: () => void
  onDelete: () => void
}

/** Single grid tile. Hooks are required here (can't be inside a .map). */
function CardGridItem({ card, selected, onSelect, onEdit, onBalance, onDelete }: CardGridItemProps) {
  const imageUrl = useCardImage(card.id, card.hasImage, card.imageUrl)
  return (
    <div
      onClick={onSelect}
      className={`bg-white/[0.03] border rounded-lg p-1.5 cursor-pointer transition-all hover:-translate-y-0.5
        ${selected
          ? 'border-ether-400 ring-1 ring-ether-400 shadow-[0_10px_30px_-10px_rgba(80,80,255,0.6)]'
          : 'border-white/10 hover:border-white/25'
        }`}
    >
      {/* Mini preview */}
      <div
        style={{
          aspectRatio: '744/1038',
          borderRadius: 6,
          background: imageUrl
            ? `url(${imageUrl}) center top / cover no-repeat`
            : 'linear-gradient(135deg, #16162a, #1e1e36)',
          border: '1px solid #3b3b5c',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Mini name bar */}
        <div
          style={{
            padding: '4px 6px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: imageUrl ? 'linear-gradient(180deg, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0.3) 70%, transparent 100%)' : 'none',
          }}
        >
          <span
            style={{
              fontFamily: '"Cinzel", serif',
              fontSize: 8,
              fontWeight: 700,
              color: '#f0f0f0',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              flex: 1,
            }}
          >
            {card.name || 'Sin nombre'}
          </span>
          <span
            style={{
              fontSize: 8,
              color: '#93c5fd',
              fontWeight: 700,
            }}
          >
            {card.stats?.cost ?? 0}
          </span>
        </div>
        {/* Mini stats if combat */}
        {(card.type === 'Campeón' || card.type === 'Mística' || card.type === 'Éter') && (
          <div
            style={{
              marginTop: 'auto',
              padding: '2px 6px',
              display: 'flex',
              justifyContent: 'space-between',
              background: imageUrl ? 'linear-gradient(0deg, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0.4) 60%, transparent 100%)' : 'rgba(0,0,0,0.4)',
              fontSize: 8,
            }}
          >
            <span style={{ color: '#ef4444', fontWeight: 700 }}>
              {(card.stats as { poder?: number }).poder ?? 0}
            </span>
            <span style={{ color: '#22c55e', fontWeight: 700 }}>
              {(card.stats as { resistencia?: number }).resistencia ?? 0}
            </span>
          </div>
        )}
      </div>
      {/* Card name + actions */}
      <div className="mt-1.5">
        <div className="flex items-center gap-1.5">
          <p className="text-[11px] text-gray-200 truncate font-medium flex-1">
            {card.name || 'Sin nombre'}
          </p>
          {card.limiteCopias && (
            <span className="text-[10px] font-mono text-gray-500 bg-surface border border-card-border rounded px-1 py-0.5 leading-none shrink-0">
              ×{card.limiteCopias}
            </span>
          )}
        </div>
        <p className="text-[9px] text-gray-500 flex items-center gap-1">
          {card.type}
          {(() => {
            const paquete = PAQUETES.find((p) => p.id === card.paqueteId)
            return paquete ? (
              <span style={{ display: 'inline-flex' }} title={paquete.nombre}>
                <RuneIcon
                  faccion={paquete.facciones[0]}
                  color={paquete.color}
                  size={10}
                />
              </span>
            ) : null
          })()}
        </p>
      </div>
      <div className="flex gap-1 mt-1">
        <button
          onClick={(e) => {
            e.stopPropagation()
            onEdit()
          }}
          title="Editar"
          aria-label={`Editar ${card.name || "carta"}`}
          className="flex-1 text-[10px] bg-ether-600/25 hover:bg-ether-600/45 text-ether-200 py-0.5
                     rounded-md transition-colors cursor-pointer"
        >
          ✏️
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation()
            onBalance()
          }}
          title="Ver el balance de esta carta"
          aria-label={`Ver balance de ${card.name || "carta"}`}
          className="flex-1 text-[10px] bg-amber-500/15 hover:bg-amber-500/30 text-amber-200 py-0.5
                     rounded-md transition-colors cursor-pointer"
        >
          📊
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation()
            onDelete()
          }}
          title="Eliminar"
          aria-label={`Eliminar ${card.name || "carta"}`}
          className="flex-1 text-[10px] bg-red-600/20 hover:bg-red-600/40 text-red-200 py-0.5
                     rounded-md transition-colors cursor-pointer"
        >
          🗑️
        </button>
      </div>
    </div>
  )
}

export function CardList({ onPlegar }: { onPlegar?: () => void } = {}) {
  const menuArchivoRef = useRef<HTMLDetailsElement>(null)
  const [densidad, setDensidad] = useState<Densidad>(leerDensidad)
  const elegirDensidad = (d: Densidad) => {
    setDensidad(d)
    try {
      localStorage.setItem(CLAVE_DENSIDAD, d)
    } catch {
      /* sin almacenamiento: solo se pierde el recuerdo */
    }
  }
  const cerrarMenuArchivo = () => menuArchivoRef.current?.removeAttribute("open")
  // El menú «Archivo» se cierra al hacer clic fuera de él
  useEffect(() => {
    const alHacerClic = (e: MouseEvent) => {
      const menu = menuArchivoRef.current
      if (menu?.open && e.target instanceof Node && !menu.contains(e.target)) menu.removeAttribute("open")
    }
    document.addEventListener("click", alHacerClic)
    return () => document.removeEventListener("click", alHacerClic)
  }, [])
  const cards = useCardStore((s) => s.cards)
  const deleteCard = useCardStore((s) => s.deleteCard)
  const loadCards = useCardStore((s) => s.loadCards)
  const clearCards = useCardStore((s) => s.clearCards)
  const setSelectedCardId = useCardStore((s) => s.setSelectedCardId)
  const selectedCardId = useCardStore((s) => s.selectedCardId)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Paquetes personalizados (creados desde el card maker)
  const userPacks = useCardStore((s) => s.userPacks)
  const crearPaquete = useCardStore((s) => s.crearPaquete)
  const eliminarPaquete = useCardStore((s) => s.eliminarPaquete)
  const [showPaqueteModal, setShowPaqueteModal] = useState(false)
  const [showVariantesModal, setShowVariantesModal] = useState(false)
  const paqueteFileInputRef = useRef<HTMLInputElement>(null)

  // Colecciones múltiples (A3)
  const colecciones = useCardStore((s) => s.colecciones)
  const coleccionActivaId = useCardStore((s) => s.coleccionActivaId)
  const setColeccionActiva = useCardStore((s) => s.setColeccionActiva)
  const crearColeccion = useCardStore((s) => s.crearColeccion)
  const renombrarColeccion = useCardStore((s) => s.renombrarColeccion)
  const eliminarColeccion = useCardStore((s) => s.eliminarColeccion)
  const [modalModo, setModalModo] = useState<'crear' | 'renombrar' | null>(null)
  const [showEliminarModal, setShowEliminarModal] = useState(false)
  const coleccionActiva = useMemo(
    () => colecciones.find((c) => c.id === coleccionActivaId),
    [colecciones, coleccionActivaId],
  )

  // Filters
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<CardType | 'Todas'>('Todas')
  const [paqueteFilter, setPaqueteFilter] = useState<string | 'Todos'>('Todos')
  const [costeFilter, setCosteFilter] = useState<string>('Todos')
  const [faccionFilter, setFaccionFilter] = useState<Faccion | 'Todas'>('Todas')
  const [keywordFilter, setKeywordFilter] = useState<Keyword | 'Todas'>('Todas')
  const [rarityFilter, setRarityFilter] = useState<Rarity | 'Todas'>('Todas')

  // Clear confirmation
  const [showClearModal, setShowClearModal] = useState(false)

  const filteredCards = useMemo(
    () =>
      cards.filter((card) => {
        if (typeFilter !== 'Todas' && card.type !== typeFilter) return false
        if (paqueteFilter !== 'Todos' && card.paqueteId !== paqueteFilter) return false
        if (rarityFilter !== 'Todas' && card.rarity !== rarityFilter) return false
        if (faccionFilter !== 'Todas' && !card.facciones?.includes(faccionFilter)) return false
        if (keywordFilter !== 'Todas' && !card.keywords?.includes(keywordFilter)) return false
        if (costeFilter !== 'Todos') {
          const coste = card.stats?.cost ?? 0
          if (costeFilter === '7+' && coste < 7) return false
          if (costeFilter !== '7+' && coste !== Number(costeFilter)) return false
        }
        if (search) {
          const q = search.toLowerCase()
          const name = (card.name || '').toLowerCase()
          if (!name.includes(q)) return false
        }
        return true
      }),
    [cards, search, typeFilter, paqueteFilter, costeFilter, faccionFilter, keywordFilter, rarityFilter],
  )

  // Balance de una carta (modal bajo demanda); se guarda el id para mostrar siempre la carta tal como está en la colección
  const [balanceCardId, setBalanceCardId] = useState<string | null>(null)
  const balanceCard = useMemo(() => cards.find((c) => c.id === balanceCardId) ?? null, [cards, balanceCardId])

  const handleEdit = (card: (typeof cards)[number]) => {
    setSelectedCardId(card.id)
  }

  const handleImport = () => {
    fileInputRef.current?.click()
  }

  const handleImportPaquete = (paqueteId: string) => {
    const cartas = CARTAS_POR_PAQUETE[paqueteId] ?? []
    if (cartas.length === 0) return
    // Asegurar que todas tengan paqueteId (puede haberse perdido en migraciones)
    const cartasConPaquete = cartas.map((c) => ({ ...c, paqueteId }))
    const existentes = new Set(cards.map((c) => c.id))
    const nuevas = cartas.filter((c) => !existentes.has(c.id))
    loadCards(cartasConPaquete)
    if (nuevas.length === 0) {
      alert('El paquete ya está completo en tu colección.')
    } else {
      alert(
        `Paquete importado: ${nuevas.length} cartas nuevas agregadas ` +
        `(ya tenías ${cartas.length - nuevas.length} en la colección).`,
      )
    }
  }

  /** Paquetes visibles: oficiales + personalizados del usuario. */
  const paquetesVisibles = useMemo(
    () => [...PAQUETES, ...userPacks],
    [userPacks],
  )

  /** Copias (limiteCopias sumado) de un paquete en la colección activa. */
  const conteoCartasPaquete = (paqueteId: string) =>
    cards
      .filter((c) => c.paqueteId === paqueteId)
      .reduce((acc, c) => acc + Number(c.limiteCopias ?? 1), 0)

  const handleImportPaqueteJson = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const { paquete, cards: cartas } = await importPaqueteFromJson(file)
      const existente = [...PAQUETES, ...useCardStore.getState().userPacks].find(
        (p) => p.id === paquete.id,
      )
      if (existente) {
        alert(`El paquete "${paquete.nombre}" ya existe en tu colección.`)
      } else {
        crearPaquete({
          nombre: paquete.nombre,
          tipo: paquete.tipo,
          facciones: paquete.facciones,
          lore: paquete.lore || undefined,
          entrega: paquete.entrega,
          id: paquete.id,
        })
        loadCards(cartas)
        alert(
          `Paquete "${paquete.nombre}" importado con ${cartas.length} cartas.`,
        )
      }
    } catch (err) {
      alert('Error al importar paquete: ' + (err as Error).message)
    }
    e.target.value = ''
  }

  // Progreso de colección por paquete (copias / total)
  const progresoPorPaquete = useMemo(() => {
    const map = new Map<string, ReturnType<typeof progresoPaquete>>()
    for (const paquete of PAQUETES) {
      map.set(paquete.id, progresoPaquete(cards, paquete.id))
    }
    return map
  }, [cards])

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const imported = await importCollectionFromJson(file)
      loadCards(imported)
    } catch (err) {
      alert('Error al importar: ' + (err as Error).message)
    }
    e.target.value = ''
  }

  // Filtros del panel plegable (los de tipo y la búsqueda están siempre a la vista)
  const filtrosActivos = [
    costeFilter !== 'Todos',
    faccionFilter !== 'Todas',
    keywordFilter !== 'Todas',
    rarityFilter !== 'Todas',
    paqueteFilter !== 'Todos',
  ].filter(Boolean).length

  return (
    <div className="flex min-h-0 flex-col xl:h-full">
      <div className="shrink-0">
      {/* Selector de colección (A3) */}
      <div className="flex items-center gap-2 flex-wrap mb-2">
        <label className="text-[10px] uppercase tracking-wider text-gray-500 mr-1">
          Colección:
        </label>
        <select
          value={coleccionActivaId}
          onChange={(e) => setColeccionActiva(e.target.value)}
          title="Colección activa (la ve el juego online)"
          className="bg-[#0a0a12] border border-white/10 rounded-lg px-3 py-1.5 text-xs
                     text-gray-100 focus:outline-none focus:border-ether-400
                     transition-colors cursor-pointer"
        >
          {colecciones.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre} ({c.cards.length})
            </option>
          ))}
        </select>
        <button
          onClick={() => setModalModo('crear')}
          title="Crear colección nueva"
          className="text-xs border border-ether-400/30 bg-ether-600/25 hover:bg-ether-600/45 text-ether-200 px-2.5 py-1.5 rounded-lg
                     transition-colors cursor-pointer"
        >
          + Nueva
        </button>
        <button
          onClick={() => setModalModo('renombrar')}
          title="Renombrar colección activa"
          className="text-xs border border-white/10 bg-white/5 hover:bg-white/10 text-gray-300 px-2.5 py-1.5 rounded-lg
                     transition-colors cursor-pointer"
        >
          Renombrar
        </button>
        {colecciones.length > 1 && (
          <button
            onClick={() => setShowEliminarModal(true)}
            title={`Eliminar "${coleccionActiva?.nombre ?? ''}" con todas sus cartas`}
            className="text-xs border border-red-400/20 bg-red-600/20 hover:bg-red-600/40 text-red-200 px-2.5 py-1.5 rounded-lg
                       transition-colors cursor-pointer"
          >
            Eliminar
          </button>
        )}
      </div>

      {/* Header */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-display text-gray-100">
          Colección
          {filteredCards.length !== cards.length
            ? ` (${filteredCards.length}/${cards.length})`
            : ` (${cards.length})`}
        </h2>
        <div className="flex items-center gap-1.5">
          <div role="group" aria-label="Tamaño de las miniaturas" className="flex overflow-hidden rounded-lg border border-white/10">
            {(Object.keys(DENSIDADES) as Densidad[]).map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={densidad === d}
                title={`Miniaturas ${d === "s" ? "pequeñas" : d === "m" ? "medianas" : "grandes"}`}
                aria-label={`Miniaturas ${d === "s" ? "pequeñas" : d === "m" ? "medianas" : "grandes"}`}
                onClick={() => elegirDensidad(d)}
                className={`cursor-pointer px-2 py-1 text-[11px] font-medium uppercase transition-colors ${
                  densidad === d ? "bg-ether-600 text-white" : "bg-white/[0.04] text-gray-400 hover:text-gray-100"
                }`}
              >
                {d}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowVariantesModal(true)}
            title="Foil, holo, arte alterno y full art de una carta"
            className="cursor-pointer rounded-lg border border-ether-400/40 bg-ether-600/20 px-3 py-1 text-xs text-ether-200 transition-colors hover:bg-ether-600/40"
          >
            ✨ Variantes
          </button>
          <details ref={menuArchivoRef} className="relative">
            <summary className="cursor-pointer list-none rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-xs text-gray-200 transition-colors hover:bg-white/10">
              Archivo ▾
            </summary>
            <div className="absolute right-0 z-20 mt-1 flex w-64 flex-col gap-1 rounded-xl border border-white/10 bg-[#13131f] p-2 shadow-xl">
              <button
                onClick={() => {
                  cerrarMenuArchivo()
                  handleImport()
                }}
                title="Cargar cartas desde un archivo JSON exportado"
                className={ITEM_MENU}
              >
                📤 Importar cartas (JSON)
              </button>
              {cards.length > 0 && (
                <>
                  <button
                    onClick={() => {
                      cerrarMenuArchivo()
                      void exportCollectionToJson(cards, coleccionActiva?.nombre).catch((err) => {
                        console.error("Error al exportar JSON:", err)
                      })
                    }}
                    title="Descargar todas las cartas CON arte (archivos grandes)"
                    className={ITEM_MENU}
                  >
                    📥 Exportar colección (con arte)
                  </button>
                  <button
                    onClick={() => {
                      cerrarMenuArchivo()
                      exportCollectionSinArte(cards, coleccionActiva?.nombre)
                    }}
                    title="Descargar cartas SIN arte (solo datos, archivo liviano)"
                    className={ITEM_MENU}
                  >
                    📄 Exportar cartas (sin arte)
                  </button>
                  <button
                    onClick={() => {
                      cerrarMenuArchivo()
                      exportCollectionSinArte(cards, FUENTE_EFECTOS)
                    }}
                    title="Descargar las cartas SIN arte con el nombre FuenteEfectos.json (fuente del runtime, derivada de FuenteArte.json; va en seed/)"
                    className={ITEM_MENU_ORO}
                  >
                    ⭐ Exportar FuenteEfectos.json
                  </button>
                  <button
                    onClick={() => {
                      cerrarMenuArchivo()
                      void exportCollectionToJson(cards, FUENTE_ARTE).catch((err) => {
                        console.error("Error al exportar FuenteArte.json:", err)
                      })
                    }}
                    title="Descargar las cartas CON arte con el nombre FuenteArte.json (fuente de verdad aguas arriba, de la que se deriva FuenteEfectos.json; va en seed/; archivo grande)"
                    className={ITEM_MENU_ORO}
                  >
                    ⭐ Exportar FuenteArte.json
                  </button>
                  <hr className="my-1 border-white/10" />
                  <button
                    onClick={() => {
                      cerrarMenuArchivo()
                      setShowClearModal(true)
                    }}
                    title="Eliminar TODAS las cartas de la colección"
                    className={ITEM_MENU_PELIGRO}
                  >
                    🗑️ Limpiar colección
                  </button>
                </>
              )}
            </div>
          </details>
          {onPlegar && (
            <button
              type="button"
              onClick={onPlegar}
              title="Plegar la colección para dar más espacio al formulario"
              aria-label="Plegar la colección"
              className="hidden cursor-pointer rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-xs text-gray-300 transition-colors hover:bg-white/10 xl:block"
            >
              ▶
            </button>
          )}
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>
      {/* Search + Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-2">
        {/* Search bar */}
        <div className="relative flex-1">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm pointer-events-none">
            🔍
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre..."
            className="w-full bg-[#0a0a12] border border-white/10 rounded-lg pl-9 pr-3 py-2 
                       text-sm text-gray-100 placeholder-gray-600
                       focus:outline-none focus:border-ether-400 transition-colors"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 
                         text-sm cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Type filter pills */}
      <div className="flex gap-1.5 flex-wrap mb-2">
        <button
          onClick={() => setTypeFilter('Todas')}
          className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer
            ${typeFilter === 'Todas'
              ? 'bg-ether-600 text-white shadow-[0_0_12px_-3px_rgba(80,80,255,0.8)]'
              : 'bg-white/[0.04] text-gray-400 hover:text-gray-100 hover:bg-white/10'
            }`}
        >
          Todas
        </button>
        {CARD_TYPES.map((type) => (
          <button
            key={type}
            onClick={() => setTypeFilter(type)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer
              ${typeFilter === type
                ? 'bg-ether-600 text-white shadow-[0_0_12px_-3px_rgba(80,80,255,0.8)]'
                : 'bg-white/[0.04] text-gray-400 hover:text-gray-100 hover:bg-white/10'
              }`}
          >
            {type}
          </button>
        ))}
      </div>

      <details className="group mb-2 rounded-xl border border-white/10 bg-white/[0.02]">
        <summary className="cursor-pointer list-none px-3 py-1.5 text-xs text-gray-300 hover:text-gray-100">
          Más filtros y paquetes ▾{filtrosActivos > 0 ? ` · ${filtrosActivos} activo${filtrosActivos === 1 ? "" : "s"}` : ""}
        </summary>
      <div className="p-3 pb-0">
      {/* Coste filter pills */}
      <div className="flex gap-1.5 flex-wrap items-center mb-3">
        <span className="text-[10px] uppercase tracking-wider text-gray-500 mr-1">Coste:</span>
        <button
          onClick={() => setCosteFilter('Todos')}
          className={`px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors cursor-pointer
            ${costeFilter === 'Todos'
              ? 'bg-ether-600 text-white shadow-[0_0_12px_-3px_rgba(80,80,255,0.8)]'
              : 'bg-white/[0.04] text-gray-400 hover:text-gray-100 hover:bg-white/10'
            }`}
        >
          Todos
        </button>
        {[0, 1, 2, 3, 4, 5, 6].map((c) => (
          <button
            key={c}
            onClick={() => setCosteFilter(String(c))}
            className={`px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors cursor-pointer
              ${costeFilter === String(c)
                ? 'bg-ether-600 text-white shadow-[0_0_12px_-3px_rgba(80,80,255,0.8)]'
                : 'bg-white/[0.04] text-gray-400 hover:text-gray-100 hover:bg-white/10'
              }`}
          >
            {c}
          </button>
        ))}
        <button
          onClick={() => setCosteFilter('7+')}
          className={`px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors cursor-pointer
            ${costeFilter === '7+'
              ? 'bg-ether-600 text-white shadow-[0_0_12px_-3px_rgba(80,80,255,0.8)]'
              : 'bg-white/[0.04] text-gray-400 hover:text-gray-100 hover:bg-white/10'
          }`}
        >
          7+
        </button>
      </div>

      {/* Facción + Rareza + Keyword (row) */}
      <div className="flex gap-3 flex-wrap items-center mb-4">
        {/* Facción */}
        <div className="flex gap-1.5 items-center flex-wrap">
          <span className="text-[10px] uppercase tracking-wider text-gray-500 mr-1">Facción:</span>
          <button
            onClick={() => setFaccionFilter('Todas')}
            className={`px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors cursor-pointer
              ${faccionFilter === 'Todas'
                ? 'bg-ether-600 text-white shadow-[0_0_12px_-3px_rgba(80,80,255,0.8)]'
                : 'bg-white/[0.04] text-gray-400 hover:text-gray-100 hover:bg-white/10'
              }`}
          >
            Todas
          </button>
          {FACCIONES.map((f) => (
            <button
              key={f}
              onClick={() => setFaccionFilter(f)}
              className={`px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors cursor-pointer
                ${faccionFilter === f
                  ? 'bg-ether-600 text-white shadow-[0_0_12px_-3px_rgba(80,80,255,0.8)]'
                  : 'bg-white/[0.04] text-gray-400 hover:text-gray-100 hover:bg-white/10'
                }`}
            >
              {f}
            </button>
          ))}
        </div>

        {/* Rareza */}
        <div className="flex gap-1.5 items-center">
          <span className="text-[10px] uppercase tracking-wider text-gray-500 mr-1">Rareza:</span>
          <select
            value={rarityFilter}
            onChange={(e) => setRarityFilter(e.target.value as Rarity | 'Todas')}
            className="bg-surface-2 border border-card-border rounded px-2 py-0.5 text-xs text-gray-200 cursor-pointer"
          >
            <option value="Todas">Todas</option>
            {RARITIES.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>

        {/* Keyword */}
        <div className="flex gap-1.5 items-center">
          <span className="text-[10px] uppercase tracking-wider text-gray-500 mr-1">Keyword:</span>
          <select
            value={keywordFilter}
            onChange={(e) => setKeywordFilter(e.target.value as Keyword | 'Todas')}
            className="bg-surface-2 border border-card-border rounded px-2 py-0.5 text-xs text-gray-200 cursor-pointer"
          >
            <option value="Todas">Todas</option>
            {KEYWORDS.map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Paquete filter pills (oficiales + personalizados) */}
      {paquetesVisibles.length > 0 && (
        <div className="flex gap-1.5 flex-wrap items-center mb-4">
          <span className="text-[10px] uppercase tracking-wider text-gray-500 mr-1">
            Paquete:
          </span>
          <button
            onClick={() => setPaqueteFilter('Todos')}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer
              ${paqueteFilter === 'Todos'
                ? 'bg-ether-600 text-white shadow-[0_0_12px_-3px_rgba(80,80,255,0.8)]'
                : 'bg-white/[0.04] text-gray-400 hover:text-gray-100 hover:bg-white/10'
              }`}
          >
            Todos
          </button>
          {paquetesVisibles.map((paquete) => {
            const esDinamico = !PAQUETES.some((p) => p.id === paquete.id)
            const prog = esDinamico ? null : progresoPorPaquete.get(paquete.id)
            const conteo = conteoCartasPaquete(paquete.id)
            return (
              <span key={paquete.id} className="flex items-center gap-1">
                <button
                  onClick={() => setPaqueteFilter(paquete.id)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer flex items-center gap-1
                    ${paqueteFilter === paquete.id
                      ? 'bg-ether-600 text-white shadow-[0_0_12px_-3px_rgba(80,80,255,0.8)]'
                      : 'bg-white/[0.04] text-gray-400 hover:text-gray-100 hover:bg-white/10'
                    }`}
                  title={paquete.lore}
                >
                  <RuneIcon faccion={paquete.facciones[0]} color={paquete.color} size={12} />
                  {paquete.nombre}
                </button>
                {esDinamico ? (
                  <span
                    title={`Cartas de ${paquete.nombre} en la colección`}
                    className="px-1.5 py-0.5 rounded-full text-[10px] font-mono leading-none shrink-0
                      bg-surface text-gray-400 border border-card-border"
                  >
                    {conteo} carta{conteo === 1 ? '' : 's'}
                  </span>
                ) : prog ? (
                  <span
                    title={`Coleccionado: ${prog.coleccionadas}/${prog.total} copias`}
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono leading-none shrink-0
                      ${prog.completo
                        ? 'bg-emerald-600/30 text-emerald-300'
                        : 'bg-surface text-gray-400 border border-card-border'
                      }`}
                  >
                    {prog.coleccionadas}/{prog.total}
                    {prog.completo && ' ✓'}
                  </span>
                ) : null}
                {esDinamico ? (
                  <>
                    <button
                      onClick={() => {
                        void exportPaqueteToJson(paquete, cards).catch((err) => {
                          console.error('Error al exportar paquete JSON:', err)
                        })
                      }}
                      title={`Descargar paquete "${paquete.nombre}" como archivo .paquete.json`}
                      className="px-2 py-1 rounded-full text-xs bg-ether-600/20 hover:bg-ether-600/40 
                                 text-ether-300 transition-colors cursor-pointer"
                    >
                      📥 Exportar
                    </button>
                    <button
                      onClick={() => {
                        if (
                          confirm(
                            `¿Eliminar el paquete "${paquete.nombre}"? ` +
                              'Las cartas quedarán sin paquete (no se borran).',
                          )
                        ) {
                          eliminarPaquete(paquete.id)
                        }
                      }}
                      title="Quitar paquete (las cartas quedan sin paquete)"
                      className="px-2 py-1 rounded-full text-xs bg-red-600/20 hover:bg-red-600/40 
                                 text-red-300 transition-colors cursor-pointer"
                    >
                      🗑️ Quitar
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => handleImportPaquete(paquete.id)}
                    title={`Agregar cartas de "${paquete.nombre}" a mi colección (sin repetir)`}
                    className="px-2 py-1 rounded-full text-xs bg-ether-600/20 hover:bg-ether-600/40 
                               text-ether-300 transition-colors cursor-pointer"
                  >
                    📤 Agregar a mi colección
                  </button>
                )}
              </span>
            )
          })}
          <div className="ml-auto flex gap-1.5">
            <button
              onClick={() => setShowPaqueteModal(true)}
              title="Crear un paquete nuevo desde cero"
              className="px-3 py-1 rounded-full text-xs bg-ether-600/30 hover:bg-ether-600/50 
                         text-ether-300 transition-colors cursor-pointer"
            >
              + Crear paquete
            </button>
            <button
              onClick={() => paqueteFileInputRef.current?.click()}
              title="Cargar un paquete desde un archivo .paquete.json"
              className="px-3 py-1 rounded-full text-xs bg-surface-2 hover:bg-card-border 
                         text-gray-300 transition-colors cursor-pointer"
            >
              📤 Importar paquete (JSON)
            </button>
            <button
              onClick={() => import('../utils/generar-json').then((m) => m.generarJSONActualizado())}
              title="Generar JSON desde el código paquetes.ts (solo desarrollo)"
              className="px-3 py-1 rounded-full text-xs bg-ether-600/30 hover:bg-ether-600/50 
                         text-ether-300 transition-colors cursor-pointer"
            >
              🔄 Generar desde código
            </button>
          </div>
          <input
            ref={paqueteFileInputRef}
            type="file"
            accept=".json"
            onChange={handleImportPaqueteJson}
            className="hidden"
          />
        </div>
      )}

      </div>
      </details>
      </div>

      <div className="min-h-0 flex-1 xl:overflow-y-auto">
      {/* Empty states */}
      {cards.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.015] text-center py-12 text-gray-500">
          <p className="text-4xl mb-2">📜</p>
          <p className="font-display text-lg">No hay cartas todavía</p>
          <p className="text-sm mt-1">Importa un archivo JSON o crea tu primera carta arriba</p>
        </div>
      ) : filteredCards.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.015] text-center py-12 text-gray-500">
          <p className="text-4xl mb-2">🔍</p>
          <p className="font-display text-lg">No se encontraron cartas</p>
          <p className="text-sm mt-1">
            Prueba con otro término de búsqueda o{' '}
              <button
              onClick={() => {
                setSearch('')
                setTypeFilter('Todas')
                setPaqueteFilter('Todos')
                setCosteFilter('Todos')
                setFaccionFilter('Todas')
                setKeywordFilter('Todas')
                setRarityFilter('Todas')
              }}
              className="text-ether-400 hover:text-ether-300 underline cursor-pointer"
            >
              limpia los filtros
            </button>
          </p>
        </div>
      ) : (
        /* Card grid */
        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${DENSIDADES[densidad]}px, 1fr))` }}>
          {filteredCards.map((card) => (
            <CardGridItem
              key={card.id}
              card={card}
              selected={selectedCardId === card.id}
              onSelect={() => setSelectedCardId(card.id)}
              onEdit={() => handleEdit(card)}
              onBalance={() => setBalanceCardId(card.id)}
              onDelete={() => {
                if (confirm(`¿Eliminar "${card.name}"?`)) {
                  deleteCard(card.id)
                }
              }}
            />
          ))}
        </div>
      )}
      </div>

      {/* Balance de una carta (solo lectura, carga bajo demanda) */}
      {balanceCard && (
        <Suspense fallback={null}>
          <BalanceCartaModal card={balanceCard} onCerrar={() => setBalanceCardId(null)} />
        </Suspense>
      )}

      {/* Clear confirmation modal */}
      <ConfirmModal
        isOpen={showClearModal}
        title="¿Limpiar toda la colección?"
        message="Esta acción va a eliminar TODAS las cartas de la colección local. 
                 No se puede deshacer. Asegúrate de haber exportado los datos antes si quieres conservarlos."
        confirmLabel="Sí, limpiar todo"
        cancelLabel="Cancelar"
        variant="danger"
        onConfirm={() => {
          clearCards()
          setShowClearModal(false)
        }}
        onCancel={() => setShowClearModal(false)}
      />

      {/* Modal crear/renombrar colección */}
      <ColeccionModal
        isOpen={modalModo !== null}
        nombreInicial={modalModo === 'renombrar' ? coleccionActiva?.nombre : undefined}
        faccionInicial={modalModo === 'renombrar' ? coleccionActiva?.faccion : undefined}
        onConfirm={(nombre, faccion) => {
          if (modalModo === 'crear') {
            crearColeccion(nombre, faccion)
          } else if (coleccionActiva) {
            renombrarColeccion(coleccionActiva.id, nombre)
          }
          setModalModo(null)
        }}
        onCancel={() => setModalModo(null)}
      />

      {/* Confirmación eliminar colección */}
      <ConfirmModal
        isOpen={showEliminarModal}
        title="¿Eliminar colección?"
        message={`Se van a eliminar TODAS las cartas de "${coleccionActiva?.nombre ?? ''}"` +
          ` (${coleccionActiva?.cards.length ?? 0} cartas). No se puede deshacer.`}
        confirmLabel="Sí, eliminar"
        cancelLabel="Cancelar"
        variant="danger"
        onConfirm={() => {
          if (coleccionActiva) eliminarColeccion(coleccionActiva.id)
          setShowEliminarModal(false)
        }}
        onCancel={() => setShowEliminarModal(false)}
      />

      {/* Modal crear paquete personalizado */}
      <PaqueteModal
        isOpen={showPaqueteModal}
        onConfirm={(datos) => {
          crearPaquete(datos)
          setShowPaqueteModal(false)
        }}
        onCancel={() => setShowPaqueteModal(false)}
      />

      {/* Modal de variantes (foil/holo, arte alterno, full art) */}
      <VariantesModal isOpen={showVariantesModal} onClose={() => setShowVariantesModal(false)} />
    </div>
  )
}
