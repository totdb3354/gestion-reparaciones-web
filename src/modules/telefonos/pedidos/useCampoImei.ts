import { useEffect, useRef, useState } from 'react'
import type { FilaVista } from '@/shared/api/client'
import { crearClavesIdempotencia } from '@/shared/lib/clavesIdempotencia'
import { StaleDataError, mensajeDeError } from '@/shared/api/errors'
import { usePonerImei, useRecomendados } from '../api'
import { estadoPedidos, type FalloImei } from './estado'
import { marcarNoValido, quitarNoValido, textoNoValido, type MotivoNoValido, type NoValido } from './noValidos'
import { CIFRAS_IMEI, QUIETO_MS, SUSTITUIR_MS, luhnCuadra } from './imei'
import { pedidoVisible } from './filas'

/** Con lo que empieza el texto del 409 del servidor cuando el IMEI ya está en otro pedido. */
const PREFIJO_DUPLICADO = 'Este IMEI ya está'

/** El texto en rojo de una fila (fallo al guardar o lectura no válida) y su explicación larga; sin nada de eso, `null`. */
export function textosRojo(fallo?: FalloImei, noValido?: NoValido): { rojo: string | null; titulo: string | null } {
  const textoFallo = fallo ? (fallo.duplicado ? fallo.mensaje : fallo.imei ? `No se guardó …${fallo.imei.slice(-4)} · pulsa para reintentar` : 'No se quitó el IMEI · pulsa para reintentar') : null
  const textosNoValido = noValido ? textoNoValido(noValido) : null
  return { rojo: textoFallo ?? textosNoValido?.corto ?? null, titulo: textoFallo ?? (textosNoValido ? `${textosNoValido.largo} Pulsa para revisarlo.` : null) }
}

type Opciones = {
  fila: FilaVista
  /** El último guardado de esta fila falló: el campo arranca con ese IMEI y reintenta con la misma clave. */
  fallo?: FalloImei
  /** La última lectura de esta fila no era un IMEI válido: el campo arranca con ella (revisión). */
  noValido?: NoValido
  /** Cerrar el campo (la celda); el móvil no cierra nada y pasa una función vacía. */
  onCerrar: () => void
  /** Tras una lectura (guardada o no válida): abre la siguiente celda vacía y dice si la hay. Solo el escritorio. */
  onSaltar?: () => boolean
  /** Se guardó bien (puesto, cambiado o quitado). Lo usa el móvil para «✓ Guardado». */
  onGuardado?: () => void
}

export type CampoImeiEstado = ReturnType<typeof useCampoImei>

/** La lógica del campo del IMEI de una fila de Pedidos (spec 2026-11-25 §1-§2): solo cifras, comprobación tras `QUIETO_MS` con 15 o
 *  más, cifra de control, guardado con clave de idempotencia y sus fallos (en `estadoPedidos`), «Guardar igual», quitar con el campo
 *  vacío y los recomendados. La usan la celda del escritorio (`CampoImei`) y el detalle del móvil (`CampoImeiMovil`). */
export function useCampoImei({ fila, fallo, noValido, onCerrar, onSaltar, onGuardado }: Opciones) {
  // Reabrir una celda en rojo trae lo que falló: la lectura no válida (para sustituirla o «Guardar igual») o el IMEI cuyo guardado
  // falló (Enter reintenta con la misma clave).
  const [texto, setTexto] = useState(noValido?.imei ?? (fallo && !fallo.duplicado ? fallo.imei ?? '' : ''))
  const [corto, setCorto] = useState(false)
  const [ver, setVer] = useState(false)
  const recomendados = useRecomendados(fila.idFila, ver)
  const poner = usePonerImei()
  const [claves] = useState(() => crearClavesIdempotencia())
  const [anterior] = useState(() => fila.imei ?? '')
  // Abierta sobre una lectura no válida: es revisión; otra lectura no válida aquí no salta.
  const [revision] = useState(() => !!noValido)
  // Guardado en vuelo (referencia y no `poner.isPending`: el Enter del lector llega antes de que React pinte «pendiente»).
  const enCurso = useRef(false)
  const ultimaEntrada = useRef(0)
  const quieto = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(quieto.current), [])
  // Si falla, NO sale el diálogo global (es modal, roba el foco en mitad de una lectura y no dice de qué pedido es): el fallo se apunta en
  // `estadoPedidos` (celda en rojo + aviso con el pedido) con la clave de idempotencia, para reintentar con la misma. Con `salto` (IMEI
  // tecleado o leído) la celda siguiente vacía se abre al momento, sin esperar al servidor, y esta se desmonta con el guardado en vuelo:
  // por eso todo va en la promesa (`mutateAsync`) y no en los callbacks de `mutate`, que un componente desmontado no recibe. Sin celda a
  // la que saltar (o si se eligió un recomendado, «Guardar igual» o quitar), se cierra al guardar y, si falla, se queda abierta para
  // reintentar con Enter. Guardar bien quita también la marca de lectura no válida de la fila.
  const guardar = (imei: string | null, salto = false) => {
    if (enCurso.current || poner.isPending) return
    enCurso.current = true
    const idFila = fila.idFila
    const operacion = `imei:${idFila}`
    const clave = fallo && !fallo.duplicado && fallo.imei === imei ? fallo.clave : claves.para(operacion, { imei })
    const salta = salto && !!onSaltar && onSaltar()
    poner.mutateAsync({ idFila, imei, imeiAnterior: anterior, clave }).then(
      () => {
        claves.hecha(operacion); enCurso.current = false
        quitarNoValido(idFila)
        estadoPedidos.set((s) => {
          if (!(idFila in s.fallosImei)) return s
          const resto = { ...s.fallosImei }
          delete resto[idFila]
          return { ...s, fallosImei: resto }
        })
        onGuardado?.()
        if (!salta) onCerrar()
      },
      (e: unknown) => {
        enCurso.current = false
        if (e instanceof StaleDataError && e.message.startsWith(PREFIJO_DUPLICADO)) {
          // 409 por IMEI duplicado: el servidor dice en qué pedido (o fila sin asociar) está ya. La celda queda en rojo con ese texto tal
          // cual; no se reintenta (volvería a fallar) y no hay nada que recargar.
          const mensaje = e.message
          estadoPedidos.set((s) => ({ ...s, fallosImei: { ...s.fallosImei, [idFila]: { imei, clave, mensaje, duplicado: true } }, avisoImei: `Pedido ${pedidoVisible(fila) ?? idFila}: ${mensaje}` }))
          return
        }
        if (e instanceof StaleDataError) {
          // 409: otra persona cambió el IMEI. Reintentar mandaría el mismo `imeiAnterior` y volvería a fallar: no queda estado de fallo
          // (el hook ya recarga las filas en el acto) y solo sale el aviso. La celda se cierra; al reabrirla toma el IMEI de ahora.
          const aviso = `Pedido ${pedidoVisible(fila) ?? idFila}: ${mensajeDeError(e)}`
          estadoPedidos.set((s) => {
            const resto = { ...s.fallosImei }
            delete resto[idFila]
            return { ...s, fallosImei: resto, avisoImei: aviso }
          })
          if (!salta) onCerrar()
          return
        }
        const mensaje = `No se guardó el IMEI del pedido ${pedidoVisible(fila) ?? idFila}. Vuelve a abrir su celda.`
        estadoPedidos.set((s) => ({ ...s, fallosImei: { ...s.fallosImei, [idFila]: { imei, clave, mensaje } }, avisoImei: mensaje }))
      },
    )
  }
  // Una lectura que no es un IMEI válido no se guarda ni frena: rojo, aviso arriba y a la siguiente (spec §2). En revisión, se cierra.
  const noValida = (cifras: string, motivo: MotivoNoValido) => {
    const nv = { imei: cifras, motivo, imeiFila: fila.imei ?? null }
    marcarNoValido(fila.idFila, nv)
    const { largo } = textoNoValido({ ...nv, en: 0 })
    estadoPedidos.set((s) => ({ ...s, avisoImei: `Pedido ${pedidoVisible(fila) ?? fila.idFila}: ${largo}` }))
    const salta = !revision && !!onSaltar && onSaltar()
    if (!salta) onCerrar()
  }
  const comprobar = (cifras: string) => {
    if (enCurso.current) return
    // La lectura no válida que se está revisando: se decide con «Guardar igual» o leyendo otra.
    if (noValido && cifras === noValido.imei) return
    if (cifras.length > CIFRAS_IMEI) { noValida(cifras, 'mas'); return }
    // Un IMEI cuyo guardado falló ya pasó la comprobación (o se guardó igual): Enter lo reintenta sin volver a mirarla.
    const reintento = !!fallo && !fallo.duplicado && fallo.imei === cifras
    if (!reintento && !luhnCuadra(cifras)) { noValida(cifras, 'luhn'); return }
    guardar(cifras, true)
  }
  const enviar = () => {
    if (enCurso.current) return
    clearTimeout(quieto.current)
    // Vacío: quita el IMEI si lo hay; sin IMEI es el Enter del lector en la celda recién abierta y no hace nada.
    if (texto.length === 0) { if (fila.imei) guardar(null); return }
    if (texto.length < CIFRAS_IMEI) { setCorto(true); return }
    comprobar(texto)
  }
  // Solo cifras (también al pegar). Con 15 o más se espera un momento quieto (QUIETO_MS) y se comprueba, para que toda la ráfaga del
  // lector (y su Enter) caiga aquí. Con la lectura no válida en el campo, lo que llega tras una pausa (SUSTITUIR_MS) es otra lectura.
  const cambiar = (valor: string) => {
    if (enCurso.current) return
    const ahora = Date.now()
    const pausa = ahora - ultimaEntrada.current
    ultimaEntrada.current = ahora
    clearTimeout(quieto.current)
    let cifras = valor.replace(/\D/g, '')
    if (noValido && texto === noValido.imei && pausa >= SUSTITUIR_MS && valor.startsWith(texto)) {
      const nuevas = valor.slice(texto.length).replace(/\D/g, '')
      if (nuevas !== '') cifras = nuevas
    }
    setTexto(cifras)
    setCorto(false)
    if (cifras.length >= CIFRAS_IMEI) quieto.current = setTimeout(() => comprobar(cifras), QUIETO_MS)
  }
  const lecturaMala = !!noValido && texto === noValido.imei
  const enRojo = corto || lecturaMala || texto.length > CIFRAS_IMEI
  return { texto, cambiar, enviar, guardar: (imei: string | null) => guardar(imei), corto, lecturaMala, enRojo, guardando: poner.isPending, ver, setVer, recomendados }
}
