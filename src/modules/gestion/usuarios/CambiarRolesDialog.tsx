import { useState } from 'react'
import type { UsuarioVista } from '@/shared/api/client'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { useCambiarRoles } from './api'
import { CasillasRoles } from './CasillasRoles'
import { EtiquetasRoles } from './EtiquetasRoles'
import { mensajeInline } from './errores'
import { MSG_ERROR_ROLES, TITULO_ROLES } from './textos'
import { rolesDePantalla, type RolPantalla } from './validacion'

type Props = {
  /** La persona a la que se le cambian los roles, o null con el diálogo cerrado. */
  usuario: UsuarioVista | null
  onCerrar: () => void
}

/** «Cambiar roles» (1.4.0, prototipo aprobado el 04/12): las casillas de Técnico, Logística y Rendimiento (esta nunca va
 *  con Técnico: la otra casilla queda desactivada con el motivo) y el resumen «Antes → Después». Solo roles: el grupo del
 *  técnico (Taller o Apoyo) se cambia en la columna «Grupo» de la tabla; a quien se le da Técnico empieza en Taller.
 *  «Guardar» espera a que haya algún rol y algún cambio. Un rechazo del servidor (p. ej. quitar Técnico a quien tiene trabajo sin terminar) sale
 *  dentro del diálogo, que sigue abierto. La persona afectada tendrá que volver a entrar. */
export function CambiarRolesDialog({ usuario, onCerrar }: Props) {
  return (
    <Dialog open={usuario !== null} onOpenChange={(o) => { if (!o) onCerrar() }}>
      {/* Se monta de nuevo con cada persona: el formulario empieza siempre con sus roles. */}
      {usuario !== null && <Contenido key={usuario.idUsu} usuario={usuario} onCerrar={onCerrar} />}
    </Dialog>
  )
}

function Contenido({ usuario, onCerrar }: { usuario: UsuarioVista; onCerrar: () => void }) {
  const antes = rolesDePantalla(usuario.roles)
  const [roles, setRoles] = useState<RolPantalla[]>(antes)
  const [error, setError] = useState<string | null>(null)
  const cambiar = useCambiarRoles()
  const rolesCambian = roles.join() !== antes.join()
  const puedeGuardar = roles.length > 0 && rolesCambian && !cambiar.isPending

  function guardar() {
    setError(null)
    cambiar.mutate({ idUsu: usuario.idUsu, roles }, {
      onSuccess: onCerrar,
      onError: (e) => setError(mensajeInline(e, MSG_ERROR_ROLES, [404, 409, 422])),
    })
  }

  return (
    <DialogContent className="max-w-[min(440px,calc(100%-2rem))] gap-3.5 p-6">
      <DialogHeader>
        <DialogTitle className="text-[16px] font-bold text-azul-medio">{TITULO_ROLES}</DialogTitle>
        <DialogDescription className="text-[12px] text-azul-gris">{`${usuario.nombre} · ${usuario.nombreUsuario}`}</DialogDescription>
      </DialogHeader>
      <CasillasRoles etiqueta="Roles" valor={roles} onCambio={(r) => { setRoles(r); setError(null) }} deshabilitado={cambiar.isPending} />
      <dl aria-label="Resumen del cambio" className="grid grid-cols-[70px_1fr] items-center gap-x-2.5 gap-y-1.5 rounded-lg bg-fondo-gestion p-3">
        <dt className="text-[11px] font-bold text-azul-gris">Antes</dt>
        <dd data-testid="roles-antes"><EtiquetasRoles roles={antes} /></dd>
        <dt className="text-[11px] font-bold text-azul-gris">Después</dt>
        <dd data-testid="roles-despues"><EtiquetasRoles roles={roles} /></dd>
      </dl>
      <p role="alert" className="min-h-4 text-[12px] font-semibold text-texto-error">{error ?? ''}</p>
      <DialogFooter className="gap-2.5">
        <Button variant="outline" className="h-auto rounded border-azul-gris bg-crema px-4 py-2 text-[12px] text-azul-gris shadow-none hover:bg-crema hover:text-azul-gris" onClick={onCerrar}>
          Cancelar
        </Button>
        <Button
          disabled={!puedeGuardar}
          title={roles.length === 0 ? 'Elige al menos un rol.' : undefined}
          className="h-auto rounded bg-azul-noche px-5 py-2 text-[12px] font-bold text-crema hover:bg-azul-noche-hover disabled:opacity-50"
          onClick={guardar}
        >
          Guardar
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}
