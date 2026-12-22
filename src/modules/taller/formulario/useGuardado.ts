import { useRef, useState, type Dispatch } from 'react'
import { ConexionError, esErrorGestionadoGlobalmente, mensajeDeError, StaleDataError } from '@/shared/api/errors'
import { useSession } from '@/shared/session/SessionProvider'
import { useAlerta } from '@/shared/ui/AlertaProvider'
import { useAgotarComponente, useCompleta, useEditarPantallaRota, useEditarReparacion, useGuardarFila, useMarcarPantallaRotaAsignacion } from './api'
import { crearClavesIdempotencia } from '@/shared/lib/clavesIdempotencia'
import { accionEnvioGuardado, cambioTrasElFallo, clasificarFallo, textoCambiosNoGuardados, textoReenvioFallido, type EnvioFila } from './guardadosDudosos'
import {
  accionPideConfirmacion, cuerpoGuardarAccion, cuerpoGuardarFila, pantallaRotaAlTerminar, planGuardarCambios, planTerminar, reducir, avisoAntesDeGuardar,
  type AccionFormulario, type EstadoFormulario,
} from './estado'

type Args = { estado: EstadoFormulario; dispatch: Dispatch<AccionFormulario>; onGuardado: () => void; antesDeCerrar?: () => Promise<void> }
type Guardado = { pulsarGuardar: () => void; guardarFila: (prefijo: string) => void; guardarAccion: (id: number) => void }

/** Fecha de "✓ Guardada": hora LOCAL del navegador como texto dd/MM HH:mm, sin año (no la de Madrid de shared/lib/fechas). */
export function fechaGuardado(d: Date): string {
  const dos = (n: number) => String(n).padStart(2, '0')
  return `${dos(d.getDate())}/${dos(d.getMonth() + 1)} ${dos(d.getHours())}:${dos(d.getMinutes())}`
}

/** Literal del cliente de referencia para el bloqueo optimista en edición. El formulario NO se recarga: solo avisa. */
const MSG_409_EDICION = 'No se pudo guardar: otro usuario modificó esta reparación.\nCierra y vuelve a abrir el formulario para ver los cambios actuales.'

/** Orquesta los guardados del formulario: fila a fila, acción a acción y "Terminar asignación". Qué se envía lo deciden los
 *  constructores de estado.ts; aquí se ejecuta, se despacha el resultado y se pone el literal de error de la ficha. Las mutaciones
 *  van con meta.silenciarError: si el error ya lo gestiona el shell (401 → login; corte de conexión → banner y su aviso) no se
 *  añade literal, pero el estado se rehabilita igual. Se usa mutateAsync: los callbacks por llamada de `mutate` solo se disparan
 *  para la última, y dos filas pueden guardarse a la vez. */
export function useGuardado({ estado, dispatch, onGuardado, antesDeCerrar }: Args): Guardado {
  const { sesion } = useSession()
  const { mostrarError } = useAlerta()
  const guardarFilaMut = useGuardarFila()
  const agotarMut = useAgotarComponente()
  const completaMut = useCompleta()
  const editarMut = useEditarReparacion()
  const marcarPantallaMut = useMarcarPantallaRotaAsignacion()
  const editarPantallaMut = useEditarPantallaRota()
  // En flujo nuevo y glass el servidor toma el técnico del token; el contrato exige el campo y se envía el de la sesión.
  const idTecSesion = sesion?.idTec ?? 0
  // Re-entrada en "terminar": el JavaFX llamaba al servidor en el hilo de la interfaz (nunca dos veces a la vez); aquí
  // un doble clic muy rápido podría invocar `terminar` dos veces antes de que `INICIO_GUARDADO` se refleje en `estado`.
  const enVuelo = useRef(false)
  // Una instancia por formulario abierto: el inicializador perezoso solo se evalúa una vez, en el primer render
  // (no se recrea en cada render como pasaría pasándole `crearClavesIdempotencia()` directamente).
  const [claves] = useState(() => crearClavesIdempotencia())
  // Guardados por separado que fallaron sin saber si el servidor los escribió, por operación. Viven lo que el formulario abierto.
  const dudosos = useRef(new Map<string, EnvioFila>())

  function avisar(e: unknown, literal: string) {
    if (!esErrorGestionadoGlobalmente(e)) mostrarError(literal)
  }

  /** POST /filas de una fila o una acción. Anota si el fallo deja la duda de si se guardó; un rechazo del servidor la resuelve
   *  (no se escribió) y uno de sesión o permisos la deja como estaba. */
  async function enviar(envio: EnvioFila): Promise<string> {
    try {
      const idRep = await guardarFilaMut.mutateAsync({ idAsignacion: envio.idAsignacion, cuerpo: envio.cuerpo, clave: envio.clave })
      claves.hecha(envio.operacion)
      dudosos.current.delete(envio.operacion)
      return idRep
    } catch (e) {
      const fallo = clasificarFallo(e)
      if (fallo === 'dudoso') dudosos.current.set(envio.operacion, envio)
      else if (fallo === 'rechazado') dudosos.current.delete(envio.operacion)
      throw e
    }
  }

  /** Envía lo de ahora o, si el intento anterior quedó en duda, repite aquel; si entretanto se cambió, avisa de que lo guardado
   *  es lo primero. */
  async function guardarPorSeparado(nuevo: EnvioFila) {
    const dudoso = dudosos.current.get(nuevo.operacion)
    const envio = dudoso ?? nuevo
    const cambiada = dudoso !== undefined && cambioTrasElFallo(estado, dudoso)
    const idRep = await enviar(envio)
    dispatch(accionEnvioGuardado(envio, idRep, fechaGuardado(new Date()), cambiada))
    if (cambiada) mostrarError(textoCambiosNoGuardados([envio.nombre]))
  }

  async function ejecutarGuardarFila(idAsignacion: string, prefijo: string) {
    dispatch({ tipo: 'INICIO_GUARDAR_FILA', prefijo })
    try {
      const cuerpo = cuerpoGuardarFila(estado, prefijo, idTecSesion)
      const operacion = `fila:${prefijo}`
      const nombre = `«${estado.filas.find((f) => f.prefijo === prefijo)?.nombre ?? prefijo}»`
      await guardarPorSeparado({ operacion, destino: { tipo: 'fila', prefijo }, nombre, idAsignacion, cuerpo, clave: claves.para(operacion, cuerpo) })
    } catch (e) {
      dispatch({ tipo: 'FALLO_GUARDAR_FILA', prefijo })
      avisar(e, `No se pudo guardar la fila: ${mensajeDeError(e)}`)
    }
  }

  function guardarFila(prefijo: string) {
    // Mientras "Terminar asignación" está en curso, la fila activa ya viaja dentro de su `completa`: guardarla aparte
    // aquí duplicaría la escritura en el servidor (el JavaFX no podía solaparlas: llamaba en el hilo de la interfaz).
    if (estado.guardado.enCurso) return
    const fila = estado.filas.find((f) => f.prefijo === prefijo)
    if (!fila || fila.guardando || fila.guardada !== null || estado.idAsignacion === null) return
    if (!fila.confirmandoGuardar) {
      dispatch({ tipo: 'PEDIR_CONFIRMACION_FILA', prefijo })
      return
    }
    void ejecutarGuardarFila(estado.idAsignacion, prefijo)
  }

  async function ejecutarGuardarAccion(idAsignacion: string, id: number) {
    const cuerpo = cuerpoGuardarAccion(estado, id, idTecSesion)
    if (cuerpo === null) return
    dispatch({ tipo: 'INICIO_GUARDAR_ACCION', id })
    try {
      const operacion = `accion:${id}`
      const nombre = `la acción «${cuerpo.filas[0].observacion ?? ''}»`
      await guardarPorSeparado({ operacion, destino: { tipo: 'accion', id }, nombre, idAsignacion, cuerpo, clave: claves.para(operacion, cuerpo) })
    } catch (e) {
      dispatch({ tipo: 'FALLO_GUARDAR_ACCION', id })
      avisar(e, `No se pudo guardar la acción: ${mensajeDeError(e)}`)
    }
  }

  function guardarAccion(id: number) {
    // Mismo motivo que en guardarFila: la acción pendiente ya viaja dentro del `completa` de "Terminar asignación".
    if (estado.guardado.enCurso) return
    const accion = estado.otros.find((a) => a.id === id)
    if (!accion || accion.guardando || accion.guardada !== null || estado.idAsignacion === null) return
    // Lo decide el estado: primer clic, o primer clic tras un fallo (el texto sigue en "✓ Confirmar" pero `pideOtroClic`
    // obliga a confirmar otra vez). FALLO_GUARDAR_ACCION lo enciende; PEDIR_CONFIRMACION_ACCION y ESCRIBIR_ACCION lo apagan.
    if (accionPideConfirmacion(accion)) {
      dispatch({ tipo: 'PEDIR_CONFIRMACION_ACCION', id })
      return
    }
    void ejecutarGuardarAccion(estado.idAsignacion, id)
  }

  /** Antes de terminar, sale de dudas con cada guardado dudoso repitiéndolo tal cual (misma clave y mismo cuerpo): el servidor
   *  devuelve el resultado de la primera vez o lo hace ahora. Sin esto la pieza viajaría otra vez dentro de `completa` y se
   *  descontaría dos veces. Devuelve el estado con lo guardado, o null si no se puede terminar todavía (ya avisado). */
  async function resolverDudosos(): Promise<EstadoFormulario | null> {
    let actual = estado
    const cambiadas: string[] = []
    for (const envio of [...dudosos.current.values()]) {
      const cambiada = cambioTrasElFallo(actual, envio)
      try {
        const guardado = accionEnvioGuardado(envio, await enviar(envio), fechaGuardado(new Date()), cambiada)
        dispatch(guardado)
        actual = reducir(actual, guardado)
        if (cambiada) cambiadas.push(envio.nombre)
      } catch (e) {
        dispatch({ tipo: 'FALLO_GUARDADO' })
        const avisos = cambiadas.length > 0 ? [textoCambiosNoGuardados(cambiadas)] : []
        // El corte de conexión ya abre su diálogo, pero no dice qué ha quedado en duda: este aviso lo sustituye.
        if (e instanceof ConexionError || !esErrorGestionadoGlobalmente(e)) avisos.push(textoReenvioFallido(envio, e))
        if (avisos.length > 0) mostrarError(avisos.join('\n\n'))
        return null
      }
    }
    if (cambiadas.length === 0) return actual
    // Se guardó lo primero, no lo que hay ahora en pantalla: que el técnico lo vea antes de cerrar la asignación.
    dispatch({ tipo: 'FALLO_GUARDADO' })
    mostrarError(`${textoCambiosNoGuardados(cambiadas)}\n\nLa asignación no se ha terminado: revísala y vuelve a terminar.`)
    return null
  }

  /** "Terminar asignación": primero los guardados dudosos (resolverDudosos); después un agotar-componente por
   *  cada agotado local AÚN NO registrado, en orden de filas y uno a uno;
   *  cada éxito se anota con AGOTADO_REGISTRADO y el plan se RECALCULA con el estado resultante (no se guarda una copia del plan
   *  del clic): `actual` avanza con el mismo reductor que el estado de la vista, así que un fallo a mitad y su reintento parten
   *  siempre de lo ya registrado. Después `completa`, salvo que el plan diga que no hay nada que completar (solo agotados:
   *  `completa: null`, estén registrados o no). Lo ya hecho no se deshace. */
  async function terminar(idAsignacion: string) {
    dispatch({ tipo: 'INICIO_GUARDADO' })
    const resuelto = await resolverDudosos()
    if (resuelto === null) return
    let actual = resuelto
    // «Pantalla rota» (spec 2026-12-21): tras salir de dudas y antes de agotados y `completa`, para que se guarde aunque luego
    // `completa` no se llame (solo agotados). Solo
    // si cambió respecto a la guardada (null = quitarla); con éxito pasa a ser la guardada, así un reintento no la repite.
    const marca = pantallaRotaAlTerminar(actual)
    if (marca !== null) {
      try {
        await marcarPantallaMut.mutateAsync({ idAsignacion, valor: marca.valor })
      } catch (e) {
        dispatch({ tipo: 'FALLO_GUARDADO' })
        avisar(e, `No se pudo guardar la pantalla rota: ${mensajeDeError(e)}`)
        return
      }
      const guardada = { tipo: 'PANTALLA_ROTA_GUARDADA', valor: marca.valor } as const
      dispatch(guardada)
      actual = reducir(actual, guardada)
    }
    for (;;) {
      const agotado = planTerminar(actual, idTecSesion).agotados[0]
      if (agotado === undefined) break
      const operacionAgotado = `agotar:${agotado.prefijo}`
      const claveAgotado = claves.para(operacionAgotado, agotado.cuerpo)
      try {
        await agotarMut.mutateAsync({ idAsignacion, cuerpo: agotado.cuerpo, clave: claveAgotado })
        claves.hecha(operacionAgotado)
      } catch (e) {
        dispatch({ tipo: 'FALLO_GUARDADO' })
        const inicio = e instanceof StaleDataError ? 'No se pudo registrar componente agotado' : 'Error al registrar componente agotado'
        avisar(e, `${inicio}: ${mensajeDeError(e)}`)
        return
      }
      const registrado = { tipo: 'AGOTADO_REGISTRADO', prefijo: agotado.prefijo } as const
      dispatch(registrado)
      const siguiente = reducir(actual, registrado)
      if (siguiente === actual) break // no debería ocurrir: evita repetir la misma llamada sin fin
      actual = siguiente
    }
    const completa = planTerminar(actual, idTecSesion).completa
    if (completa !== null) {
      const claveCompleta = claves.para('completa', completa)
      try {
        await completaMut.mutateAsync({ cuerpo: completa, clave: claveCompleta })
        claves.hecha('completa')
      } catch (e) {
        dispatch({ tipo: 'FALLO_GUARDADO' })
        const base = `No se pudo guardar: ${mensajeDeError(e)}`
        avisar(e, e instanceof StaleDataError ? `${base}\nCierra el formulario y comprueba el estado de la asignación.` : base)
        return
      }
    }
    dispatch({ tipo: 'GUARDADO_COMPLETADO' })
    try {
      await antesDeCerrar?.()
    } catch {
      // Descartar el borrador es silencioso: su fallo no impide cerrar.
    }
    onGuardado()
  }

  /** "Guardar cambios", en el orden de la referencia: (0) acción editada, (1) fila editada, (2) filas nuevas, (3) acciones
   *  nuevas, (4) cerrar. Lo ya hecho no se deshace si un paso posterior falla. Los cuerpos salen de planGuardarCambios:
   *  las filas y acciones nuevas conservan el técnico ORIGINAL (idTec del detalle) y van sin idAsignacion.
   *  `claves.hecha` de los cuatro pasos se retrasa hasta que la llamada ENTERA sale bien: el plan se recalcula desde
   *  cero en cada intento y, si un paso posterior falla, el reintento reenvía TODOS los pasos del plan (no hay marca de
   *  "paso ya hecho" fuera de las claves) — así que un paso que ya tuvo éxito debe conservar su clave para el reenvío;
   *  olvidarla en el momento del éxito le daría una clave nueva y duplicaría su escritura en el servidor. */
  async function guardarCambios(idRep: string) {
    dispatch({ tipo: 'INICIO_GUARDADO' })
    const plan = planGuardarCambios(estado)
    try {
      if (plan.editarAccion) await editarMut.mutateAsync({ idRep, cuerpo: plan.editarAccion, clave: claves.para('editarAccion', plan.editarAccion) })
      if (plan.editarFila) await editarMut.mutateAsync({ idRep, cuerpo: plan.editarFila, clave: claves.para('editarFila', plan.editarFila) })
      if (plan.completaFilas) await completaMut.mutateAsync({ cuerpo: plan.completaFilas, clave: claves.para('completaFilas', plan.completaFilas) })
      if (plan.completaAcciones) await completaMut.mutateAsync({ cuerpo: plan.completaAcciones, clave: claves.para('completaAcciones', plan.completaAcciones) })
      if (plan.pantallaRota) await editarPantallaMut.mutateAsync({ idRep, valor: plan.pantallaRota.valor })
    } catch (e) {
      // clics = 0 y enCurso = false; el texto sigue en "✓  Confirmar terminar" y hacen falta otros dos clics.
      dispatch({ tipo: 'FALLO_GUARDADO' })
      avisar(e, e instanceof StaleDataError ? MSG_409_EDICION : `No se pudo guardar: ${mensajeDeError(e)}`)
      return
    }
    if (plan.editarAccion) claves.hecha('editarAccion')
    if (plan.editarFila) claves.hecha('editarFila')
    if (plan.completaFilas) claves.hecha('completaFilas')
    if (plan.completaAcciones) claves.hecha('completaAcciones')
    dispatch({ tipo: 'GUARDADO_COMPLETADO' })
    try {
      await antesDeCerrar?.()
    } catch {
      // En edición no hay borrador que descartar; se mantiene la misma tolerancia que en "Terminar asignación".
    }
    onGuardado()
  }

  function pulsarGuardar() {
    if (estado.guardado.enCurso) return
    // No deja seguir una fila elegida sin SKU (chasis o tapa sin color) ni una «Nueva» sin stock y sin pedir (spec 0.9.19 §2).
    const falta = avisoAntesDeGuardar(estado)
    if (falta !== null) {
      mostrarError(falta)
      return
    }
    if (estado.guardado.clics === 0) {
      dispatch({ tipo: 'PEDIR_CONFIRMACION_GUARDAR' })
      return
    }
    // Cinturón además de estado.guardado.enCurso: protege el intervalo entre el clic y el primer re-render con
    // INICIO_GUARDADO ya reflejado (un doble clic no debe lanzar `terminar`/`guardarCambios` dos veces en paralelo).
    if (enVuelo.current) return
    // Mientras una fila o una acción se guarda por separado (guardando = true, aún no guardada), viaja dentro de su
    // propio POST /filas: lanzar `terminar` ahora la incluiría también en `completa` y duplicaría la escritura en el
    // servidor. En edición no hay guardado por fila, así que esta comprobación no afecta a `guardarCambios`.
    if (estado.filas.some((f) => f.guardando) || estado.otros.some((a) => a.guardando)) return
    if (estado.modo === 'editar') {
      if (estado.edicion === null) return
      enVuelo.current = true
      void guardarCambios(estado.edicion.idRep).finally(() => {
        enVuelo.current = false
      })
      return
    }
    if (estado.idAsignacion === null) return
    enVuelo.current = true
    void terminar(estado.idAsignacion).finally(() => {
      enVuelo.current = false
    })
  }

  return { pulsarGuardar, guardarFila, guardarAccion }
}
