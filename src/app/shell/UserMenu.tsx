import { Check } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { DropdownMenu as DropdownMenuPrimitive } from 'radix-ui'
import { CambiarPasswordDialog } from '@/modules/gestion/cuenta/CambiarPasswordDialog'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuSeparator, DropdownMenuSub,
  DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'
import { useSession } from '@/shared/session/SessionProvider'
import { leerSesion } from '@/shared/session/storage'
import { guardarColorCuenta } from '@/shared/tema/api'
import { baseDe, COLORES_CUENTA, colorDe, esColorCuenta } from '@/shared/tema/colores'
import { avisar } from '@/shared/ui/avisos'
import { useExportable } from '@/shared/ui/exportable'

// eslint-disable-next-line react-refresh/only-export-components -- texto del aviso, compartido con su test
export const MSG_COLOR_NO_GUARDADO = 'No se ha podido guardar el color. Inténtalo de nuevo.'

/** Muestra redonda de un color de la cuenta. El color va en `style` porque ES el dato que se enseña (la base de cada tema,
 *  de `COLORES_CUENTA`), no un color de la interfaz. */
function Muestra({ base }: { base: string }) {
  return <span aria-hidden className="size-3.5 shrink-0 rounded-full ring-1 ring-gris-borde" style={{ backgroundColor: base }} />
}

export function UserMenu() {
  const { sesion, logout, cambiarColor } = useSession()
  const navigate = useNavigate()
  const exportar = useExportable()
  // "Cambiar contraseña" es un diálogo sobre la vista actual (G6, calco del Stage modal): estado local, sin ruta.
  const [passwordAbierto, setPasswordAbierto] = useState(false)
  if (!sesion) return null
  const actual = colorDe(sesion.color)

  /** Color de la cuenta (spec 2026-12-18-color-cuenta): se aplica al momento y se guarda; si falla, vuelve al anterior (si nada ha cambiado entretanto). */
  const elegirColor = async (valor: string) => {
    if (!esColorCuenta(valor) || valor === actual) return
    const anterior = actual
    const token = sesion.token
    cambiarColor(valor)
    try {
      await guardarColorCuenta(valor)
    } catch {
      // Solo se deshace si la sesión guardada sigue siendo ESTA y con ESTE color: si falla tarde y ya se eligió otro color
      // (o salió y entró otra cuenta en la pestaña), deshacer pisaría lo de después.
      const guardada = leerSesion()
      if (guardada?.token !== token || guardada.color !== valor) return
      cambiarColor(anterior)
      avisar({ texto: MSG_COLOR_NO_GUARDADO, tipo: 'warn' })
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1 hover:bg-white/8">
          <img src="/user.png" alt="" className="h-7 w-7" />
          <span className="text-[12px] font-bold text-crema max-md:sr-only">Hola, {sesion.nombreUsuario}</span>
        </DropdownMenuTrigger>
        {/* Gestión (Técnicos y Logs) está en la columna desde la 0.9.14. */}
        <DropdownMenuContent align="end">
          <DropdownMenuItem disabled={!exportar} onSelect={() => exportar?.()}>Descargar CSV</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setPasswordAbierto(true)}>Cambiar contraseña</DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <Muestra base={baseDe(actual)} />
              Color de la cuenta
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuRadioGroup value={actual} onValueChange={(v) => void elegirColor(v)}>
                {COLORES_CUENTA.map((c) => (
                  <DropdownMenuPrimitive.RadioItem
                    key={c.id}
                    value={c.id}
                    className="relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground"
                  >
                    <Muestra base={c.base} />
                    {c.nombre}
                    <DropdownMenuPrimitive.ItemIndicator className="ml-auto pl-3">
                      <Check aria-hidden className="size-4" />
                    </DropdownMenuPrimitive.ItemIndicator>
                  </DropdownMenuPrimitive.RadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => { logout(); navigate('/login', { replace: true }) }}>Cerrar Sesión</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {/* Fuera del DropdownMenu: el menú se cierra al elegir y el diálogo sigue montado. Portal de Radix: no ocupa sitio en
          la barra (la campana y el botón siguen siendo hermanos directos, TopBar.test). */}
      <CambiarPasswordDialog abierto={passwordAbierto} onCerrar={() => setPasswordAbierto(false)} />
    </>
  )
}
