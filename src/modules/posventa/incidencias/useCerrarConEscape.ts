import { useEffect } from 'react'

/** Escape cierra el panel (lo comparten la ficha y la comprobación). */
export function useCerrarConEscape(activo: boolean, onCerrar: () => void) {
  useEffect(() => {
    if (!activo) return
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar() }
    document.addEventListener('keydown', f)
    return () => document.removeEventListener('keydown', f)
  }, [activo, onCerrar])
}
