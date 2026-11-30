import { useEffect, useRef } from 'react'
import { avisosTaller } from '@/shared/api/avisosEnDirecto'
import { useStore } from './store'

/**
 * Recarga con cada aviso del canal del taller, pero solo con `activo` (spec avisos en directo §4.3). Para las vistas que
 * congelan su sondeo (Asignaciones, D4): un aviso con un menú o un diálogo abiertos se guarda y recarga UNA vez al
 * cerrarse. `diferir: false` lo descarta en vez de guardarlo (el contador del lateral dentro de Asignaciones: manda la
 * vista). `recargar` puede cambiar de identidad entre renders: se usa siempre la última.
 */
export function useRecargaPorAviso(recargar: () => void, activo: boolean, { diferir = true }: { diferir?: boolean } = {}) {
  const [avisos] = useStore(avisosTaller)
  const visto = useRef(avisos)
  const pendiente = useRef(false)
  const ultima = useRef(recargar)

  // Antes del efecto de abajo (mismo orden de declaración): así ve siempre la última `recargar`.
  useEffect(() => {
    ultima.current = recargar
  })

  useEffect(() => {
    const nuevo = avisos !== visto.current
    visto.current = avisos
    if (activo) {
      if (nuevo || pendiente.current) {
        pendiente.current = false
        ultima.current()
      }
    } else if (nuevo && diferir) {
      pendiente.current = true
    }
  }, [avisos, activo, diferir])
}
