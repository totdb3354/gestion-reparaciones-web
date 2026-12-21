import { useState } from 'react'
import type { UsuarioVista } from '@/shared/api/client'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { useCambiarPapel, useCambiarRoles } from './api'
import { CasillasRoles } from './CasillasRoles'
import { EtiquetasRoles } from './EtiquetasRoles'
import { mensajeInline } from './errores'
import { MSG_ERROR_ROLES, TITULO_ROLES } from './textos'
import { ETIQUETA_GRUPO, GRUPOS, grupoDePapel, rolesDePantalla, type Grupo, type RolPantalla } from './validacion'

type Props = {
  /** La persona a la que se le cambian los roles, o null con el diálogo cerrado. */
  usuario: UsuarioVista | null
  onCerrar: () => void
}

/** «Cambiar roles» (1.4.0, prototipo aprobado el 04/12): las casillas de Técnico, Logística y Rendimiento (esta nunca va
 *  con Técnico: la otra casilla queda desactivada con el motivo) y el resumen «Antes → Después». Si la persona es técnico y
 *  lo sigue siendo, el desplegable «Grupo» elige Apoyo: no cuenta en el rendimiento del equipo, sí en lo que genera el taller (su propio PUT). «Guardar» espera a que
 *  haya algún rol y algún cambio. Un rechazo del servidor (p. ej. quitar Técnico a quien tiene trabajo sin terminar) sale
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
  // El grupo sale del papel de la 1.15.0 (grupoDePapel); solo se manda si cambia, así que abrir y guardar sin tocarlo no
  // pisa el papel (un «no cuenta» sigue siéndolo).
  const papelAntes = grupoDePapel(usuario.papelEstadistica)
  const [papel, setPapel] = useState<Grupo>(papelAntes)
  const cambiarPapel = useCambiarPapel()
  // El grupo es de la ficha de técnico: solo si ya era técnico y lo sigue siendo (al darle Técnico, se elige después).
  const conGrupo = usuario.idTec != null && antes.includes('TECNICO') && roles.includes('TECNICO')
  const papelCambia = conGrupo && papel !== papelAntes
  const rolesCambian = roles.join() !== antes.join()
  const ocupado = cambiar.isPending || cambiarPapel.isPending
  const puedeGuardar = roles.length > 0 && (rolesCambian || papelCambia) && !ocupado

  function guardar() {
    setError(null)
    const alError = (e: Error) => setError(mensajeInline(e, MSG_ERROR_ROLES, [404, 409, 422]))
    const guardarRoles = () => (rolesCambian ? cambiar.mutate({ idUsu: usuario.idUsu, roles }, { onSuccess: onCerrar, onError: alError }) : onCerrar())
    if (papelCambia) cambiarPapel.mutate({ idUsu: usuario.idUsu, papel }, { onSuccess: guardarRoles, onError: alError })
    else guardarRoles()
  }

  return (
    <DialogContent className="max-w-[min(440px,calc(100%-2rem))] gap-3.5 p-6">
      <DialogHeader>
        <DialogTitle className="text-[16px] font-bold text-azul-medio">{TITULO_ROLES}</DialogTitle>
        <DialogDescription className="text-[12px] text-azul-gris">{`${usuario.nombre} · ${usuario.nombreUsuario}`}</DialogDescription>
      </DialogHeader>
      <CasillasRoles etiqueta="Roles" valor={roles} onCambio={(r) => { setRoles(r); setError(null) }} deshabilitado={ocupado} />
      {conGrupo && (
        <label className="flex items-center gap-2 text-[12px] font-semibold text-azul-medio">
          Grupo
          <select
            aria-label="Grupo"
            value={papel}
            disabled={ocupado}
            onChange={(e) => { setPapel(e.target.value as Grupo); setError(null) }}
            className="rounded border border-borde px-2 py-1 text-[12px]"
          >
            {GRUPOS.map((p) => <option key={p} value={p}>{ETIQUETA_GRUPO[p]}</option>)}
          </select>
          <span className="text-[11px] font-normal text-azul-gris max-md:hidden">Apoyo: no cuenta en el rendimiento del equipo, sí en lo que genera el taller</span>
        </label>
      )}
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
