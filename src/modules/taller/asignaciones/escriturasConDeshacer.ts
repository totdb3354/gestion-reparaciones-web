import { useQueryClient } from '@tanstack/react-query'
import type { ReparacionResumen, Tecnico } from '@/shared/api/client'
import { tipoDe } from '@/shared/lib/tipoTrabajo'
import { useAlerta } from '@/shared/ui/AlertaProvider'
import { CLAVE_ASIGNACIONES_TODAS, tieneReasignacionOptimistaSinConfirmar, useCambiarTipo, useChasis, useReasignar, useUrgente } from './api'
import { useMarcarPantallaRota } from '../api'
import { AVISO_PANTALLA_ROTA, marcaDeOpcion, type ClaveOpcionPantalla } from '../lib/pantallaRota'
import { ETIQUETA_DESTINO, type TipoCambiable } from './cambioTipo'
import type { AccionReversible } from './useAccionConDeshacer'

/**
 * Las escrituras con «Deshacer» de Asignaciones, comunes a la tabla del escritorio y a la vista del móvil: reasignar
 * técnico, cambiar el tipo, los interruptores urgente/chasis y la pantalla rota. Cada hook devuelve una función que recibe la fila.
 */

/** Reasignar: elegir otro técnico reasigna al instante, sin diálogo, con el aviso con «Deshacer» (D2). */
export function useReasignarConDeshacer({ tecnicos, ejecutar }: {
  tecnicos: Tecnico[]
  ejecutar: (accion: AccionReversible) => void
}): (fila: ReparacionResumen, idTecNuevo: number) => void {
  const reasignar = useReasignar()
  const qc = useQueryClient()
  const { mostrarError } = useAlerta()

  /**
   * La fila que debe llevar la escritura inversa, releída de la caché de la lista, y SOLO si confirma que la
   * escritura que se va a deshacer es la mía: exige `idTec === idTecNuevo`, el valor que yo mismo acabo de
   * escribir. `fila` es la de ANTES de reasignar y su `updatedAt` muere con la primera escritura (UPDATED_AT es
   * ON UPDATE CURRENT_TIMESTAMP en Reparacion), así que deshacer con ella daría 409 "Dato modificado por otro
   * usuario" siempre: un "Deshacer" que falla cada vez es peor que no tenerlo.
   *
   * `useReasignar` pinta el `idTec` nuevo en esta misma caché por optimismo, ANTES de que el servidor conteste
   * (D2, "reasigna al instante"): por eso `idTec === idTecNuevo` en la caché ya NO basta para decir "confirmada
   * por el servidor", o esta guarda daría por buena una escritura que a lo mejor ni ha salido todavía —justo la
   * protección que se acaba de añadir. `tieneReasignacionOptimistaSinConfirmar` es la distinción: se marca al
   * pintar por optimismo y solo se borra cuando aterriza una respuesta REAL de la lista (`pedirTodas`), así que
   * "confirmada" exige las dos cosas, `idTec === idTecNuevo` Y que esa marca ya no esté.
   *
   * `onSettled` de la mutación ya invalida la lista; si la recarga aún no ha llegado —la caché no está
   * confirmada— se espera UNA recarga (`refetchQueries` trae `cancelRefetch: true` por defecto: sin eso se
   * engancharía a un GET lanzado ANTES del PATCH y devolvería datos rancios igual). Si tras esperar la caché
   * sigue sin confirmar mi escritura —la fila no está (lista sin montar, o ha salido del listado), el refetch ha
   * fallado (servidor caído: `refetchQueries` resuelve igual sin lanzar, tras el único reintento de las consultas de
   * queryClient.ts, ≈1 s más tarde) o OTRO supertécnico ha movido la fila dentro de los 8 s del aviso— no se manda una escritura
   * condenada al 409, ni se pisa el cambio ajeno: se devuelve `undefined` y quien llama avisa en vez de
   * deshacer.
   */
  async function filaParaDeshacer(fila: ReparacionResumen, idTecNuevo: number): Promise<ReparacionResumen | undefined> {
    const enCache = () => qc.getQueryData<ReparacionResumen[]>(CLAVE_ASIGNACIONES_TODAS)?.find((f) => f.idRep === fila.idRep)
    const confirmadaPorServidor = () => enCache()?.idTec === idTecNuevo && !tieneReasignacionOptimistaSinConfirmar(fila.idRep)
    if (!confirmadaPorServidor()) await qc.refetchQueries({ queryKey: CLAVE_ASIGNACIONES_TODAS })
    return confirmadaPorServidor() ? enCache() : undefined
  }

  return function reasignarConDeshacer(fila: ReparacionResumen, idTecNuevo: number) {
    // El técnico de antes se captura AQUÍ: en cuanto la escritura vuelve, la recarga trae la fila ya con el nuevo.
    const idTecAnterior = fila.idTec
    const nombreNuevo = tecnicos.find((t) => t.idTec === idTecNuevo)?.nombre ?? ''
    ejecutar({
      texto: `${fila.idRep} reasignada a ${nombreNuevo}`,
      hacer: () => reasignar.mutateAsync({ fila, idTec: idTecNuevo }),
      deshacer: async () => {
        const filaConfirmada = await filaParaDeshacer(fila, idTecNuevo)
        if (!filaConfirmada) {
          mostrarError(`No se ha podido deshacer la reasignación de ${fila.idRep}: no se ha confirmado el cambio en el servidor. Recarga la lista y revísalo a mano.`)
          return
        }
        await reasignar.mutateAsync({ fila: filaConfirmada, idTec: idTecAnterior })
      },
    })
  }
}

/** Cambiar el tipo (1.7.0): A… ↔ AG…, con «Deshacer». */
export function useCambiarTipoConDeshacer({ ejecutar, onCambiado }: {
  ejecutar: (accion: AccionReversible) => void
  /** Tras un cambio que ha salido bien (y tras su Deshacer), con el ID que tiene ahora la asignación. */
  onCambiado?: (idNuevo: string) => void
}): (fila: ReparacionResumen, destino: TipoCambiable) => void {
  const cambiar = useCambiarTipo()
  const qc = useQueryClient()
  const { mostrarError } = useAlerta()

  return function cambiarTipoConDeshacer(fila: ReparacionResumen, destino: TipoCambiable) {
    const origen = tipoDe(fila.idRep) as TipoCambiable
    let idNuevo = ''
    ejecutar({
      texto: () => `${fila.idRep} pasada a ${ETIQUETA_DESTINO[destino]}: ahora es ${idNuevo}`,
      hacer: async () => {
        idNuevo = await cambiar.mutateAsync({ fila, tipo: destino })
        onCambiado?.(idNuevo)
      },
      deshacer: async () => {
        // La fila nueva, con el updatedAt que le puso el servidor: `fila` es la de antes y su ID ya no existe.
        await qc.refetchQueries({ queryKey: CLAVE_ASIGNACIONES_TODAS })
        const nueva = qc.getQueryData<ReparacionResumen[]>(CLAVE_ASIGNACIONES_TODAS)?.find((f) => f.idRep === idNuevo)
        if (!nueva) {
          mostrarError(`No se ha podido deshacer: ${idNuevo} ya no está en la lista. Recarga la lista y revísalo a mano.`)
          return
        }
        const idVuelta = await cambiar.mutateAsync({ fila: nueva, tipo: origen })
        onCambiado?.(idVuelta)
      },
    })
  }
}

/** Urgente y chasis, con «Deshacer». */
export function useInterruptoresAsignacion(ejecutar: (accion: AccionReversible) => void): {
  alternarUrgente: (fila: ReparacionResumen) => void
  alternarChasis: (fila: ReparacionResumen) => void
  ponerPantallaRota: (fila: ReparacionResumen, clave: ClaveOpcionPantalla) => void
} {
  const urgente = useUrgente()
  const chasis = useChasis()
  const pantallaRota = useMarcarPantallaRota()

  function alternarUrgente(fila: ReparacionResumen) {
    const nuevo = !fila.urgente
    // El servidor propaga el urgente a todas las asignaciones abiertas del IMEI (una A… y su AG… hermana cambian a la
    // vez), así que el aviso nombra el teléfono y no la fila: el usuario ve cambiar dos filas y el texto debe decir
    // por qué. La inversa deshace las dos, porque es la misma escritura con el valor contrario. El chasis no se
    // propaga (el servidor actualiza solo esa fila) y por eso su aviso sí nombra la fila.
    ejecutar({
      texto: nuevo ? `IMEI ${fila.imei} marcado como urgente` : `IMEI ${fila.imei} ya no es urgente`,
      hacer: () => urgente.mutateAsync({ idRep: fila.idRep, urgente: nuevo }),
      deshacer: () => urgente.mutateAsync({ idRep: fila.idRep, urgente: !nuevo }),
    })
  }

  function alternarChasis(fila: ReparacionResumen) {
    const nuevo = !fila.esChasis
    ejecutar({
      texto: nuevo ? `${fila.idRep} marcada como chasis` : `${fila.idRep} ya no es chasis`,
      hacer: () => chasis.mutateAsync({ idRep: fila.idRep, esChasis: nuevo }),
      deshacer: () => chasis.mutateAsync({ idRep: fila.idRep, esChasis: !nuevo }),
    })
  }

  /** Como el urgente, la marca es del IMEI y se ve en todas sus filas abiertas; la inversa devuelve la marca que tenía la fila. */
  function ponerPantallaRota(fila: ReparacionResumen, clave: ClaveOpcionPantalla) {
    const nueva = marcaDeOpcion(clave)
    const anterior = fila.pantallaRota ?? null
    ejecutar({
      texto: `IMEI ${fila.imei}: pantalla rota ${nueva ? AVISO_PANTALLA_ROTA[nueva] : 'quitada'}`,
      hacer: () => pantallaRota.mutateAsync({ idRep: fila.idRep, tipo: nueva }),
      deshacer: () => pantallaRota.mutateAsync({ idRep: fila.idRep, tipo: anterior }),
    })
  }

  return { alternarUrgente, alternarChasis, ponerPantallaRota }
}
