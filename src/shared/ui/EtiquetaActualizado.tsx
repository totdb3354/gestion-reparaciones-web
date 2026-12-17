import { useEffect, useReducer } from 'react'
import { isCancelledError } from '@tanstack/react-query'
import { ConexionError, esErrorGestionadoGlobalmente, mensajeDeError, mensajeSinConexion } from '@/shared/api/errors'
import { horaLocal } from '@/shared/lib/fechas'
import { cn } from '@/shared/lib/utils'
import { useAlerta } from './AlertaProvider'

type Props = {
  /** `dataUpdatedAt` de la consulta (ms); 0 = todavía sin datos. */
  actualizadoEn: number
  /** Recarga manual; debe rechazar si falla (`() => refetch({ throwOnError: true })`). */
  onRecargar: () => Promise<unknown>
  /** `isRefetchError` de la consulta: falló su último refresco y en pantalla siguen los datos de antes (aviso ámbar). */
  sinActualizar?: boolean
  /** Clases extra para colocarla junto a otro texto del pie (p. ej. en una fila flex); por defecto ocupa todo el ancho. */
  className?: string
}

const TOOLTIP_SIN_ACTUALIZAR = 'El último refresco de esta lista ha fallado: lo que ves puede estar atrasado.'

/** Cada cuánto se vuelve a pintar el aviso mientras dura: la fecha («desde 16/12 18:05») depende del reloj del PC, y con
 *  el ámbar puesto toda la noche nada más la haría aparecer al cruzar la medianoche. */
const REPINTAR_AVISO_MS = 60_000

const dos = (n: number) => String(n).padStart(2, '0')

/** Fecha «dd/MM» del reloj del PC si `d` no es de hoy (pestaña abierta de un día para otro); null si es de hoy. */
function fechaSiNoEsHoy(d: Date): string | null {
  const hoy = new Date()
  const mismoDia = d.getFullYear() === hoy.getFullYear() && d.getMonth() === hoy.getMonth() && d.getDate() === hoy.getDate()
  return mismoDia ? null : `${dos(d.getDate())}/${dos(d.getMonth() + 1)}`
}

/** Calco de lblUltimaActualizacion: "Actualizado HH:mm" (10 px, gris, hora local del PC) abajo a la derecha, con
 *  subrayado al pasar y recarga al pulsar. La recarga la pide el usuario, así que un fallo de conexión abre el
 *  diálogo (en el JavaFX el catch de cargar() muestra el Alert porque no es un refresco de fondo).
 *  Spec aviso «Sin actualizar» (17/12): con `sinActualizar`, el texto de dentro pasa a ámbar (los colores del banner de
 *  conexión) y dice «⚠ Sin actualizar desde HH:mm · pulsa para reintentar», con la hora del último refresco bueno, parada
 *  mientras siga fallando. El botón conserva sus clases: el estado normal no cambia ni un píxel. Al lado, una región viva
 *  montada siempre (como ConnectionBanner): vacía si todo va bien, y con el aviso al fallar, que se lee una vez porque
 *  el texto no cambia mientras la hora siga parada. Va fuera del botón: dentro de un botón se anuncia mal. */
export function EtiquetaActualizado({ actualizadoEn, onRecargar, sinActualizar = false, className }: Props) {
  const { mostrarError } = useAlerta()
  // Sin hora que enseñar (nunca hubo datos) no hay aviso: esa es la carga inicial fallida, con su diálogo.
  const aviso = sinActualizar && actualizadoEn > 0
  // Solo mientras hay aviso: un repintado por minuto para que la fecha aparezca al cambiar de día. La región viva no se
  // vuelve a anunciar: React no toca su texto mientras no cambie (solo cambia cuando aparece la fecha).
  const [, repintar] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    if (!aviso) return
    const id = setInterval(repintar, REPINTAR_AVISO_MS)
    return () => clearInterval(id)
  }, [aviso])
  async function recargar() {
    try {
      await onRecargar()
    } catch (e) {
      // Pulsar otra vez antes de que acabe cancela la recarga en curso (cancelRefetch de TanStack) y desde el tercer
      // clic la primera rechaza con CancelledError: no es un fallo, la última recarga sigue y trae los datos.
      if (isCancelledError(e)) return
      if (e instanceof ConexionError) mostrarError(mensajeSinConexion(e))
      else if (!esErrorGestionadoGlobalmente(e)) mostrarError(mensajeDeError(e))
    }
  }
  const cuando = new Date(actualizadoEn)
  const hora = horaLocal(cuando)
  const fecha = fechaSiNoEsHoy(cuando)
  return (
    <>
      <button
        type="button"
        onClick={recargar}
        title={aviso ? TOOLTIP_SIN_ACTUALIZAR : undefined}
        className={cn('mt-1 block w-full cursor-pointer text-right text-[10px] text-texto-vacio hover:underline', className)}
      >
        {aviso ? (
          <span className="rounded-[2px] bg-banner-bg px-1.5 text-[12px] font-bold text-banner-text box-decoration-clone">
            <span aria-hidden="true">⚠ </span>
            {`Sin actualizar desde ${fecha ? `${fecha} ${hora}` : hora} · pulsa para reintentar`}
          </span>
        ) : actualizadoEn > 0 ? (
          `Actualizado ${hora}`
        ) : (
          ''
        )}
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {aviso ? `Lista sin actualizar desde ${fecha ? `el ${fecha} a las ${hora}` : `las ${hora}`}.` : ''}
      </span>
    </>
  )
}
