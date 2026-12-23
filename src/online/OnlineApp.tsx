import { useEffect, useMemo, useState } from 'react'
import { useCardStore } from '../forge/store/useCardStore'
import { ALL_CARDS } from '../shared/data/paquetes'
import { registrarCartas, visibleState } from './game'
import type { Dificultad } from './game/bot'
import { MAZOS, mazoParaBot, type MazoJugable, type RivalElegido } from './mazos'
import { MenuPartida } from './MenuPartida'
import type { MazoSeleccionado } from './MenuPartida'
import { MAX_MAZOS, useMazosStore, type MazoPersonalizado } from './useMazosStore'
import { usePartida, type PartidaConfig } from './usePartida'
import { Tablero } from './components/Tablero'
import { MazoEditor } from './components/MazoEditor'
import { EffectPreviewModal } from './components/EffectPreviewModal'
import { ProveedorCosmeticos } from './ProveedorCosmeticos'
import { DorsosContext } from './dorsos/contexto'
import { guardarDorsoBotLocal, leerDorsoBotLocal } from './dorsos/dorsoApi'
import type { DorsoBotElegido } from './dorsos/dorsos'
import { useDorsosContraBot } from './dorsos/useDorsos'

/**
 * Éter Online — modo vs bot (local).
 * Menú: elegir mazo (set preestablecido o personalizado armado en el editor) y
 * seed (reproducibilidad). Los sets juegan SIEMPRE con los diseños originales
 * (efectos keyed por cardId); la colección local de la forja alimenta el
 * editor del mazo personalizado. Cartas custom con id nuevo se registran en
 * el motor vía registrarCartas y resuelven sus efectos[] data-driven.
 * Partida: el humano es SIEMPRE el jugador A; el bot (B) juega solo.
 */
export default function OnlineApp() {
  const [enPartida, setEnPartida] = useState(false)
  const [enEditor, setEnEditor] = useState(false)
  const [mazoHumano, setMazoHumano] = useState<MazoSeleccionado>({ tipo: 'set', id: 'estasis' })
  const [mazoEditando, setMazoEditando] = useState<MazoPersonalizado | undefined>(undefined)
  /** Mazo oficial que se está mirando en solo lectura. */
  const [mazoOficialVer, setMazoOficialVer] = useState<MazoJugable | undefined>(undefined)
  /** Copia de un mazo oficial pendiente de guardar como mazo personalizado NUEVO. */
  const [borrador, setBorrador] = useState<{ nombre: string; cardIds: string[] } | undefined>(undefined)
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 100_000))
  const [dificultad, setDificultad] = useState<Dificultad>('medio')
  const [rivalElegido, setRivalElegido] = useState<RivalElegido>('auto')
  // Reverso del bot: se recuerda en este navegador (el bot no es un jugador de la base)
  const [dorsoBot, setDorsoBot] = useState<DorsoBotElegido>(() => leerDorsoBotLocal())
  const elegirDorsoBot = (d: DorsoBotElegido) => {
    setDorsoBot(d)
    guardarDorsoBotLocal(d)
  }
  const coleccion = useCardStore((s) => s.cards)
  const mazosPersonalizados = useMazosStore((s) => s.mazosPersonalizados)

  // Los mazos de la cuenta (si hay nube) se mezclan con los de este navegador al abrir el menú
  useEffect(() => {
    void useMazosStore.getState().sincronizarConNube()
  }, [])

  // El catálogo del motor debe resolver las cartas custom ANTES de la partida.
  // Solo las custom con id FUERA de ALL_CARDS se registran: los sets quedan
  // puros (un rediseño con id de diseño no debe contaminar el set original).
  useEffect(() => {
    const idsDiseno = new Set(ALL_CARDS.map((c) => c.id))
    registrarCartas(coleccion.filter((c) => !idsDiseno.has(c.id)))
  }, [coleccion])

  const mazoCustomElegido: MazoPersonalizado | undefined =
    mazoHumano.tipo === 'custom'
      ? mazosPersonalizados.find((m) => m.id === mazoHumano.id)
      : undefined

  const empezar = () => setEnPartida(true)
  const salir = () => {
    setEnPartida(false)
    setSeed(Math.floor(Math.random() * 100_000))
  }

  const copiaBloqueada =
    mazosPersonalizados.length >= MAX_MAZOS ? `Ya tienes ${MAX_MAZOS} mazos personalizados: borra uno para copiar este.` : undefined

  /** Abre el editor con una copia del mazo oficial: se nombra y se guarda como un mazo personalizado NUEVO. */
  const copiarOficial = (m: MazoJugable) => {
    setMazoEditando(undefined)
    setBorrador({ nombre: `${m.nombre} (copia)`, cardIds: m.cardIds })
    setMazoOficialVer(undefined)
    setEnEditor(true)
  }

  if (mazoOficialVer) {
    return (
      <MazoEditor
        // `key` distinta a la del editor: si no, React reutiliza la instancia al pasar de ver a copiar y su estado (nombre, cartas) no se reinicia
        key={`ver-${mazoOficialVer.id}`}
        soloLectura
        borrador={{ nombre: mazoOficialVer.nombre, cardIds: mazoOficialVer.cardIds }}
        onCopiar={() => copiarOficial(mazoOficialVer)}
        copiaBloqueada={copiaBloqueada}
        onGuardar={() => undefined}
        onCancelar={() => setMazoOficialVer(undefined)}
      />
    )
  }

  if (enEditor) {
    return (
      <MazoEditor
        key={`editor-${mazoEditando?.id ?? borrador?.nombre ?? 'nuevo'}`}
        inicial={mazoEditando}
        borrador={borrador}
        onGuardar={(mazo) => {
          if (mazoEditando) {
            useMazosStore.getState().actualizarMazo(mazoEditando.id, mazo.cardIds)
            useMazosStore.getState().renombrarMazo(mazoEditando.id, mazo.nombre)
          } else {
            // Si no se pudo guardar (p. ej. ya hay 5 mazos) el editor se queda abierto y muestra el motivo
            const resultado = useMazosStore.getState().agregarMazo(mazo)
            if (!resultado.ok) return resultado
          }
          setMazoEditando(undefined)
          setBorrador(undefined)
          setEnEditor(false)
          return { ok: true }
        }}
        onCancelar={() => {
          setMazoEditando(undefined)
          setBorrador(undefined)
          setEnEditor(false)
        }}
      />
    )
  }

  if (!enPartida) {
    return (
      <MenuPartida
        mazoHumano={mazoHumano}
        onMazo={setMazoHumano}
        mazosPersonalizados={mazosPersonalizados}
        onNuevoMazo={() => {
          setMazoEditando(undefined)
          setBorrador(undefined)
          setEnEditor(true)
        }}
        onVerMazo={setMazoOficialVer}
        onCopiarMazo={copiarOficial}
        onEditarMazo={(m) => {
          setMazoEditando(m)
          setEnEditor(true)
        }}
        seed={seed}
        onSeed={setSeed}
        dificultad={dificultad}
        onDificultad={setDificultad}
        rivalElegido={rivalElegido}
        onRival={setRivalElegido}
        dorsoBot={dorsoBot}
        onDorsoBot={elegirDorsoBot}
        onEmpezar={empezar}
      />
    )
  }

  const deckA =
    mazoCustomElegido?.cardIds ??
    MAZOS.find((m) => m.id === mazoHumano.id)?.cardIds ??
    MAZOS[0].cardIds
  const setHumano = mazoHumano.tipo === 'custom' ? 'custom' : mazoHumano.id
  const deckB = mazoParaBot(seed, setHumano, rivalElegido).cardIds
  const config: PartidaConfig = { deckA, deckB, seed, delayMs: 350, dificultad }
  const keyPartida = `${mazoHumano.tipo}:${mazoHumano.id}-${rivalElegido}-${seed}-${mazoCustomElegido?.cardIds.length ?? 0}`
  return (
    <ProveedorCosmeticos yo="A">
      <Partida key={keyPartida} config={config} dorsoBot={dorsoBot} onAbandonar={salir} />
    </ProveedorCosmeticos>
  )
}

function Partida({ config, dorsoBot, onAbandonar }: { config: PartidaConfig; dorsoBot: DorsoBotElegido; onAbandonar: () => void }) {
  const partida = usePartida(config)
  const dorsos = useDorsosContraBot(dorsoBot, config.seed)
  const vista = useMemo(() => visibleState(partida.estado, 'A'), [partida.estado])
  const previewInst = partida.preview
    ? partida.estado.instances[partida.preview.cardInstanceId]
    : undefined
  return (
    <DorsosContext.Provider value={dorsos}>
      <Tablero
        vista={vista}
        acciones={partida.acciones}
        leTocaA={partida.leTocaA}
        log={partida.log}
        logDetallado={partida.logDetallado}
        onAccion={partida.ejecutar}
        onAbandonar={onAbandonar}
        animaciones={partida.animaciones}
        vistaPrevia={partida.vistaPrevia}
        onCiclarVistaPrevia={partida.ciclarVistaPrevia}
      />
      {partida.preview && (
        <EffectPreviewModal
          preview={partida.preview}
          instancia={previewInst}
          onAceptar={partida.aceptarPreview}
          onCancelar={partida.cancelarPreview}
        />
      )}
    </DorsosContext.Provider>
  )
}
