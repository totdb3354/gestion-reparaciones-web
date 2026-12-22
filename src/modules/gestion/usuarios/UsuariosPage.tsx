import { useCallback, useId, useMemo, useState } from 'react'
import type { UsuarioVista } from '@/shared/api/client'
import { crearClavesIdempotencia } from '@/shared/lib/clavesIdempotencia'
import { useCerrojoEnvio } from '@/shared/lib/useCerrojoEnvio'
import { useSession } from '@/shared/session/SessionProvider'
import { tiene } from '@/shared/session/roles'
import { useAlerta } from '@/shared/ui/AlertaProvider'
import { Button } from '@/shared/ui/button'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { DataTable } from '@/shared/ui/DataTable'
import { Input } from '@/shared/ui/input'
import { useUsuarios } from '../api'
import { consultarTieneHistorial, entregarPasswordTemporal, useCambiarActivo, useCambiarPapel, useEliminar, useRegistrar } from './api'
import { CambiarRolesDialog } from './CambiarRolesDialog'
import { CasillasRoles } from './CasillasRoles'
import { columnasUsuarios } from './columnas'
import { HorarioDialog } from './HorarioDialog'
import { DialogoPasswordTemporal } from './DialogoPasswordTemporal'
import { mensajeInline } from './errores'
import {
  MSG_ERROR_CARGA, MSG_ERROR_COMPROBAR, MSG_ERROR_ELIMINAR, MSG_ERROR_ESTADO, MSG_ERROR_GRUPO, MSG_ERROR_REGISTRO, MSG_ERROR_RESTABLECER,
  TEXTO_VACIO_TABLA, TITULO_ELIMINAR, TITULO_NO_ELIMINAR, TITULO_RESTABLECER, textoEliminar, textoNoEliminar, textoRestablecer,
} from './textos'
import { cuerpoAlta, duplicadosEnVivo, validarAlta, type DatosAlta } from './validacion'

const FORMULARIO_VACIO: DatosAlta = { nombre: '', nombreUsuario: '', roles: [] }
const SIN_USUARIOS: UsuarioVista[] = []

const OPERACION_ALTA = 'usuarios'

type CampoTexto = 'nombre' | 'nombreUsuario'
/** Fila de campos de RegisterView.fxml :32-77 (etiqueta, prompt y tipo). Las contraseñas no se escriben: la genera el servidor. */
const CAMPOS: { clave: CampoTexto; etiqueta: string; placeholder: string; autoComplete: string }[] = [
  { clave: 'nombre', etiqueta: 'Nombre', placeholder: 'Nombre visible en el ERP', autoComplete: 'off' },
  { clave: 'nombreUsuario', etiqueta: 'Nombre de usuario', placeholder: 'Credencial de login', autoComplete: 'off' },
]
/** Estilo inline común de los campos: blanco, borde #D4D8DE, radio 8, padding 10 12, 13 px, texto #2C3B54,
 *  prompt #A0A8B4. El `md:text-[13px]` pisa el `md:text-sm` del Input de shadcn. */
const CLASE_CAMPO = 'h-auto rounded-lg border-borde-input bg-superficie px-3 py-2.5 text-[13px] md:text-[13px] text-azul-medio placeholder:text-texto-suave'

/** Gestión › Usuarios (1.4.0, roles que se suman; antes «Gestionar técnicos», spec 6 §6.1, calco de RegisterView.fxml y
 *  RegisterController de hotfix/0.16.3). Misma página con dos cambios: el alta lleva las casillas de Técnico y Logística en
 *  vez del combo de rol, y cada fila tiene «Cambiar roles». Los administradores no salen (se gestionan fuera de la
 *  aplicación). La línea de error inline recoge la validación del alta y los fallos de carga, candado y borrado; se vacía
 *  al empezar cada acción y enseña el message del servidor en 404/409/422 (G9). Sin sondeo, sin CSV, sin ordenación.
 *  Carga por puntos (spec 2026-12-17 §9.2 y §12.3): quien tiene RENDIMIENTO sin ser ADMIN ve la misma tabla, pero sin el
 *  alta y con solo el reloj ⏱ de los técnicos (horario y días que no viene). */
export function UsuariosPage() {
  const { mostrarAviso } = useAlerta()
  const { sesion } = useSession()
  const admin = tiene(sesion, 'ADMIN')
  const idBase = useId()
  const { data: usuarios = SIN_USUARIOS, isError, errorUpdatedAt } = useUsuarios()
  const registrar = useRegistrar()
  // Clave de reintento del alta: la misma mientras el formulario no cambie; nueva tras un alta correcta.
  const [claves] = useState(() => crearClavesIdempotencia())
  const { mutate: mutarActivo } = useCambiarActivo()
  const { mutate: mutarEliminar } = useEliminar()
  const { mutate: mutarPapel } = useCambiarPapel()
  const [form, setForm] = useState<DatosAlta>(FORMULARIO_VACIO)
  const [error, setError] = useState<string | null>(null)
  const [errorCargaVisto, setErrorCargaVisto] = useState(0)
  const [seleccionada, setSeleccionada] = useState<string | null>(null)
  const [aEliminar, setAEliminar] = useState<UsuarioVista | null>(null)
  const [aCambiarRoles, setACambiarRoles] = useState<UsuarioVista | null>(null)
  const [aHorario, setAHorario] = useState<UsuarioVista | null>(null)
  // Contraseña temporal: el usuario que se va a restablecer y, después, la contraseña entregada. Las dos viven solo aquí y
  // se olvidan al cerrar el diálogo (nada de almacenamiento ni de caché: no debe poder recuperarse).
  const [aRestablecer, setARestablecer] = useState<UsuarioVista | null>(null)
  const [entregada, setEntregada] = useState<{ nombre: string; password: string } | null>(null)
  // Cerrojo síncrono del alta: `registrar.isPending` llega tarde y un doble clic registraría dos veces.
  const enviarAlta = useCerrojoEnvio({ abierto: true, enviando: registrar.isPending, error })

  // Cada fallo de carga (el inicial o la recarga tras una escritura) trae un errorUpdatedAt nuevo: se pinta
  // "Error al cargar los usuarios." en la línea aunque una acción la hubiera vaciado. Patrón "ajustar estado al cambiar
  // una prop" durante el render (como useErrorServidor), sin useEffect + setState.
  if (isError && errorUpdatedAt !== errorCargaVisto) {
    setErrorCargaVisto(errorUpdatedAt)
    setError(MSG_ERROR_CARGA)
  }

  const dup = duplicadosEnVivo(usuarios, form.nombre, form.nombreUsuario)
  const hayDuplicado = dup.nombre !== null || dup.usuario !== null

  const alternarActivo = useCallback(
    (u: UsuarioVista) => {
      setError(null)
      mutarActivo({ idUsu: u.idUsu, activar: !u.activo }, { onError: (e) => setError(mensajeInline(e, MSG_ERROR_ESTADO, [404, 409])) })
    },
    [mutarActivo],
  )

  /** Papelera (RegisterController :220-248): comprueba en cada clic; con historial solo informa, sin él confirma. */
  const pedirEliminar = useCallback(
    async (u: UsuarioVista) => {
      setError(null)
      let conHistorial: boolean
      try {
        conHistorial = await consultarTieneHistorial(u.idUsu)
      } catch (e) {
        setError(mensajeInline(e, MSG_ERROR_COMPROBAR, [404]))
        return
      }
      if (conHistorial) mostrarAviso(TITULO_NO_ELIMINAR, textoNoEliminar(u.nombre))
      else setAEliminar(u)
    },
    [mostrarAviso],
  )

  const columnas = useMemo(
    () => columnasUsuarios({
      onCambiarRoles: (u) => { setError(null); setACambiarRoles(u) },
      onHorario: (u) => { setError(null); setAHorario(u) },
      onCambiarGrupo: (u, grupo) => {
        setError(null)
        mutarPapel({ idUsu: u.idUsu, papel: grupo }, { onError: () => setError(MSG_ERROR_GRUPO) })
      },
      onToggle: alternarActivo,
      onEliminar: (u) => { void pedirEliminar(u) },
      // Solo el administrador entrega contraseñas temporales (spec sp7b §5.4). Desde la carga por puntos RENDIMIENTO también
      // entra en la página, y aun con soloHorario la condición sigue aquí por si algún día la página se monta en otro sitio.
      onRestablecer: admin ? setARestablecer : null,
      soloHorario: !admin,
    }),
    [alternarActivo, mutarPapel, pedirEliminar, admin],
  )

  function cambiar(clave: CampoTexto, valor: string) {
    setForm((f) => ({ ...f, [clave]: valor }))
  }

  function onRegistrar() {
    setError(null)
    const fallo = validarAlta(form)
    if (fallo !== null) {
      setError(fallo)
      return
    }
    const cuerpo = cuerpoAlta(form)
    registrar.mutate({ cuerpo, clave: claves.para(OPERACION_ALTA, cuerpo) }, {
      onSuccess: (password) => {
        claves.hecha(OPERACION_ALTA)
        setForm(FORMULARIO_VACIO)
        setEntregada({ nombre: cuerpo.nombre, password })
        registrar.reset()
      },
      onError: (e) => setError(mensajeInline(e, MSG_ERROR_REGISTRO, [409, 422])),
    })
  }

  /** Confirmada la entrega: pide la contraseña y la enseña una sola vez. Si falla, la línea inline y nada que enseñar. */
  async function confirmarRestablecer(u: UsuarioVista) {
    setARestablecer(null)
    setError(null)
    try {
      const password = await entregarPasswordTemporal(u.idUsu)
      setEntregada({ nombre: u.nombre, password })
    } catch (e) {
      setError(mensajeInline(e, MSG_ERROR_RESTABLECER, [404]))
    }
  }

  function confirmarEliminar() {
    const u = aEliminar
    setAEliminar(null)
    if (u === null) return
    mutarEliminar({ idUsu: u.idUsu }, { onError: (e) => setError(mensajeInline(e, MSG_ERROR_ELIMINAR, [404, 409])) })
  }

  return (
    <div className="flex min-h-full flex-col bg-fondo-gestion">
      <div className="flex flex-col gap-4 px-12 pt-7 pb-5">
        <div className="flex items-center gap-3.5">
          <img src="/logo_inicio_sesion.png" alt="" className="h-[46px] w-[46px] object-contain" />
          <div className="flex flex-col gap-0.5">
            <h1 className="text-[18px] font-bold text-azul-medio">Gestión de usuarios</h1>
            <p className="text-[12px] text-azul-gris">Registra accesos al sistema y decide qué puede hacer cada persona</p>
          </div>
        </div>

        {admin && <div className="flex gap-3">
          {CAMPOS.map((c) => {
            const id = `${idBase}-${c.clave}`
            const aviso = c.clave === 'nombre' ? dup.nombre : dup.usuario
            return (
              <div key={c.clave} className="flex min-w-0 flex-1 flex-col gap-[5px]">
                <label htmlFor={id} className="text-[11px] font-bold text-azul-gris">
                  {c.etiqueta}
                </label>
                <Input
                  id={id}
                  type="text"
                  autoComplete={c.autoComplete}
                  value={form[c.clave]}
                  onChange={(e) => cambiar(c.clave, e.target.value)}
                  placeholder={c.placeholder}
                  className={CLASE_CAMPO}
                />
                {aviso !== null && <p className="text-[10px] text-texto-error">{aviso}</p>}
              </div>
            )
          })}
        </div>}

        <div className="flex items-center gap-3">
          {/* Ocupa su hueco aunque esté vacía (lblError visible=false pero managed) y empuja las casillas y el botón a la derecha. */}
          <p role="alert" className="min-h-4 min-w-0 flex-1 text-[11px] text-texto-error">
            {error ?? ''}
          </p>
          {admin && (
            <>
              <CasillasRoles etiqueta="Roles del nuevo usuario" valor={form.roles} onCambio={(roles) => setForm((f) => ({ ...f, roles }))} />
              <Button
                type="button"
                disabled={hayDuplicado || registrar.isPending || form.roles.length === 0}
                title={form.roles.length === 0 ? 'Elige al menos un rol.' : undefined}
                onClick={() => enviarAlta(onRegistrar)}
                className="h-auto rounded-3xl bg-azul-noche px-6 py-2.5 text-[13px] font-bold text-crema hover:bg-azul-noche-hover"
              >
                Registrar usuario
              </Button>
            </>
          )}
        </div>
        <hr className="border-borde-input" />
      </div>

      <div className="flex flex-1 flex-col gap-2.5 px-12 pt-4">
        <h2 className="text-[13px] font-bold text-azul-medio">Usuarios registrados</h2>
        <DataTable
          columns={columnas}
          data={usuarios}
          vacio={TEXTO_VACIO_TABLA}
          getRowId={(u) => String(u.idUsu)}
          seleccionada={seleccionada}
          onSeleccionar={setSeleccionada}
          ordenacion={false}
          altoFila={35}
          ajuste="ultima"
        />
      </div>

      {/* Roles y grupo (Taller/Apoyo): solo ADMIN (§9.2). RENDIMIENTO no tiene el botón, y el diálogo ni se monta. */}
      {admin && <CambiarRolesDialog usuario={aCambiarRoles} onCerrar={() => setACambiarRoles(null)} />}
      <HorarioDialog usuario={aHorario} onCerrar={() => setAHorario(null)} />

      <ConfirmDialog
        abierto={aEliminar !== null}
        titulo={TITULO_ELIMINAR}
        descripcion={aEliminar !== null ? textoEliminar(aEliminar.nombre) : ''}
        textoAccion="Eliminar"
        onCancelar={() => setAEliminar(null)}
        onConfirmar={confirmarEliminar}
      />

      <ConfirmDialog
        abierto={aRestablecer !== null}
        titulo={TITULO_RESTABLECER}
        descripcion={aRestablecer !== null ? textoRestablecer(aRestablecer.nombre) : ''}
        textoAccion="Restablecer"
        onCancelar={() => setARestablecer(null)}
        onConfirmar={() => { if (aRestablecer !== null) void confirmarRestablecer(aRestablecer) }}
      />

      <DialogoPasswordTemporal
        password={entregada?.password ?? null}
        nombre={entregada?.nombre ?? ''}
        onCerrar={() => setEntregada(null)}
      />
    </div>
  )
}
