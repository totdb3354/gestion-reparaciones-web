import { Menu, X } from 'lucide-react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { useSession } from '@/shared/session/SessionProvider'
import { TooltipProvider } from '@/shared/ui/tooltip'
import { gruposNav } from './navegacion'
import { GrupoLateral, useGruposPlegados } from './SubNav'

/** Prefijo de los ids de las listas del menú: la columna sigue en la página (oculta por CSS) con los suyos. */
const ID_MENU = 'menu-movil'
/** Por encima de esta anchura manda la columna (la frontera `md` de Tailwind, 768 px). */
const ESCRITORIO = '(min-width: 768px)'

/**
 * Menú del móvil (1.6.0, spec «Móvil, fase 0»): por debajo de 768 px, el botón ☰ de la barra abre un panel lateral con los mismos
 * grupos y enlaces que la columna (reutiliza `GrupoLateral`, siempre abierto). Por encima de 768 px el botón no se ve (`md:hidden`)
 * y nada de esto se pinta. Se cierra al navegar, al tocar fuera, con la ✕, con Escape y si la pantalla pasa a ser ancha.
 */
export function MenuMovil() {
  const [abierto, setAbierto] = useState(false)
  const { pathname } = useLocation()
  // Al cambiar de ruta (se tocó un enlace), el menú se cierra. Ajuste de estado durante el render, sin efecto.
  const [rutaVista, setRutaVista] = useState(pathname)
  if (rutaVista !== pathname) {
    setRutaVista(pathname)
    setAbierto(false)
  }
  // Si la pantalla pasa a ser ancha con el menú abierto (girar una tableta), se cierra: allí manda la columna.
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const consulta = window.matchMedia(ESCRITORIO)
    const alCambiar = () => {
      if (consulta.matches) setAbierto(false)
    }
    consulta.addEventListener('change', alCambiar)
    return () => consulta.removeEventListener('change', alCambiar)
  }, [])
  return (
    <DialogPrimitive.Root open={abierto} onOpenChange={setAbierto}>
      <DialogPrimitive.Trigger
        aria-label="Abrir el menú"
        className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-crema hover:bg-white/8 md:hidden"
      >
        <Menu aria-hidden className="size-[22px]" />
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 md:hidden" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 left-0 z-50 flex w-[280px] max-w-[85vw] flex-col bg-superficie shadow-[6px_0_24px_rgba(0,18,50,0.25)] md:hidden"
        >
          <div className="flex h-navbar shrink-0 items-center justify-between bg-azul-noche pr-2 pl-4">
            <DialogPrimitive.Title className="text-[14px] font-bold text-crema">Menú</DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Cerrar el menú"
              className="flex size-10 cursor-pointer items-center justify-center rounded-lg text-crema hover:bg-white/8"
            >
              <X aria-hidden className="size-5" />
            </DialogPrimitive.Close>
          </div>
          <nav aria-label="Menú" className="flex-1 overflow-y-auto py-2 pr-[18px] pl-2">
            <GruposMenu />
          </nav>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

/** Los grupos del rol, como en la columna abierta. Se monta al abrir el menú, así que lee los grupos plegados de ese momento. */
function GruposMenu() {
  const { pathname } = useLocation()
  const { sesion } = useSession()
  const { gruposPlegados, alternarGrupo } = useGruposPlegados()
  return (
    <TooltipProvider>
      {gruposNav(sesion).map((g, i) => (
        <GrupoLateral
          key={g.id}
          grupo={g}
          primero={i === 0}
          plegada={false}
          grupoPlegado={gruposPlegados.has(g.id)}
          onAlternar={() => alternarGrupo(g.id)}
          pathname={pathname}
          prefijoId={ID_MENU}
        />
      ))}
    </TooltipProvider>
  )
}
