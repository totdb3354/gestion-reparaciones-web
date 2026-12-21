import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, HttpResponse, http } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UsuarioVista } from '@/shared/api/client'
import { crearQueryClient } from '@/shared/api/queryClient'
import { ExportableProvider, useExportable } from '@/shared/ui/exportable'
import type { Sesion } from '@/shared/session/storage'
import { renderConProviders, SESION_ADMIN, SESION_RENDIMIENTO, SESION_SUPER } from '@/test/render'
import { server } from '@/test/server'
import { UsuariosPage } from './UsuariosPage'
import { MSG_RENDIMIENTO_CON_TECNICO, MSG_TECNICO_CON_RENDIMIENTO } from './validacion'

const usuarios: UsuarioVista[] = [
  { idUsu: 11, nombre: 'Persona A', nombreUsuario: 'usuario-a', roles: ['TECNICO'], activo: true, idTec: 21, esGlass: false, papelEstadistica: 'REPARACION', horarioDesde: null, horarioDias: null, ausenteHoy: false, ausenciaDesde: null, ausenciaHasta: null },
  { idUsu: 12, nombre: 'Persona B', nombreUsuario: 'usuario-b', roles: ['TECNICO', 'LOGISTICA'], activo: false, idTec: 22, esGlass: false, papelEstadistica: 'REPARACION', horarioDesde: null, horarioDias: null, ausenteHoy: false, ausenciaDesde: null, ausenciaHasta: null },
]
const cargas = { n: 0 }

// navigator.clipboard no existe en jsdom por defecto: mismo patrón que MenuCopiarCelda.test.tsx (Object.defineProperty
// configurable, restaurado tras cada test a partir del descriptor original).
const descriptorClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
afterEach(() => {
  if (descriptorClipboard) Object.defineProperty(navigator, 'clipboard', descriptorClipboard)
  else Reflect.deleteProperty(navigator, 'clipboard')
})

beforeEach(() => {
  cargas.n = 0
  server.use(http.get('*/api/usuarios', () => { cargas.n += 1; return HttpResponse.json(usuarios) }))
})

const montar = (opciones: { queryClient?: ReturnType<typeof crearQueryClient> } = {}) =>
  renderConProviders(<UsuariosPage />, { sesion: SESION_ADMIN, ruta: '/gestion/usuarios', ...opciones })
const fila = (nombre: string) => screen.getByRole('row', { name: new RegExp(`^${nombre}`) })
const linea = () => screen.getAllByRole('alert')[0]
const botonRegistrar = () => screen.getByRole('button', { name: 'Registrar usuario' })
const casillasAlta = () => screen.getByRole('group', { name: 'Roles del nuevo usuario' })

async function rellenar({ nombre = '', usuario = '', roles = [] as ('Técnico' | 'Logística')[] }) {
  if (nombre) await userEvent.type(screen.getByLabelText('Nombre'), nombre)
  if (usuario) await userEvent.type(screen.getByLabelText('Nombre de usuario'), usuario)
  for (const r of roles) await userEvent.click(within(casillasAlta()).getByRole('checkbox', { name: r }))
}

/** Sonda del menú de usuario: "Descargar CSV" se habilita solo si la vista registra un exportable. */
function SondaCsv() {
  return <p>{useExportable() === null ? 'SIN CSV' : 'CON CSV'}</p>
}

/** Gestión › Usuarios (1.4.0): la página de Técnicos (calco de RegisterView.fxml y RegisterController, spec 6 §6.1) con
 *  roles que se suman. Prototipo aprobado el 04/12: dos casillas, sin atajo y sin administradores en la lista. */
describe('UsuariosPage', () => {
  it('el reloj abre el diálogo de horario de esa persona', async () => {
    server.use(
      http.get('*/api/usuarios/11/horario', () => HttpResponse.json([])),
      http.get('*/api/usuarios/11/ausencias', () => HttpResponse.json({ ausencias: [], trabajados: [], festivos: [], sinHorario: [], tramos: [], desdeHoy: 0 })),
    )
    montar()
    await userEvent.click(within(await screen.findByRole('row', { name: /^Persona A/ })).getByRole('button', { name: 'Horario y días que no viene' }))
    expect(await screen.findByRole('heading', { name: 'Persona A' })).toBeInTheDocument()
  })
  it('cabecera con logo, dos campos con sus etiquetas y placeholders, casillas de rol y tabla', async () => {
    const { container } = montar()
    expect(screen.getByRole('heading', { name: 'Gestión de usuarios' })).toHaveClass('text-[18px]', 'font-bold', 'text-azul-medio')
    expect(screen.getByText('Registra accesos al sistema y decide qué puede hacer cada persona')).toHaveClass('text-[12px]', 'text-azul-gris')
    expect(container.querySelector('img[src="/logo_inicio_sesion.png"]')).toHaveClass('h-[46px]', 'w-[46px]')
    const campos = [
      ['Nombre', 'Nombre visible en el ERP'],
      ['Nombre de usuario', 'Credencial de login'],
    ] as const
    for (const [etiqueta, placeholder] of campos) {
      const campo = screen.getByLabelText(etiqueta)
      expect(campo).toHaveAttribute('placeholder', placeholder)
      expect(campo).toHaveValue('')
    }
    expect(screen.queryByPlaceholderText('Contraseña')).toBeNull()
    // Tres casillas, sin marcar; sin Admin ni atajo «Supertécnico».
    expect(within(casillasAlta()).getAllByRole('checkbox').map((c) => c.getAttribute('aria-checked') ?? (c as HTMLInputElement).checked)).toEqual([false, false, false])
    expect(within(casillasAlta()).getByRole('checkbox', { name: 'Técnico' })).toBeInTheDocument()
    expect(within(casillasAlta()).getByRole('checkbox', { name: 'Logística' })).toBeInTheDocument()
    expect(within(casillasAlta()).getByRole('checkbox', { name: 'Rendimiento' })).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Admin' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Supertécnico' })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Rol' })).not.toBeInTheDocument()
    // Sin roles no deja registrar.
    expect(botonRegistrar()).toBeDisabled()
    expect(linea()).toBeEmptyDOMElement()
    expect(screen.getByRole('heading', { name: 'Usuarios registrados' })).toHaveClass('text-[13px]', 'font-bold')
    expect(container.firstChild).toHaveClass('bg-fondo-gestion')
    expect(await screen.findByText('Persona A')).toBeInTheDocument()
  })
  it('la tabla ocupa el ancho y la columna de acciones absorbe el sobrante (CONSTRAINED_RESIZE_POLICY_FLEX_LAST_COLUMN)', async () => {
    const { container } = montar()
    await screen.findByText('Persona A')
    expect(container.querySelector('table')!).toHaveClass('w-full')
    const cols = container.querySelectorAll('col')
    expect(cols[0]).toHaveStyle({ width: '160px' })
    expect(cols[5].style.width).toBe('')
  })
  it('pinta la lista del servidor en su orden, con una etiqueta por rol y sin ordenación por cabecera', async () => {
    const { container } = montar()
    await screen.findByText('Persona A')
    expect(Array.from(container.querySelectorAll('[data-columna="nombre"]')).map((c) => c.textContent)).toEqual(['Persona A', 'Persona B'])
    expect(Array.from(container.querySelectorAll('[data-columna="roles"]')).map((c) => c.textContent)).toEqual(['Técnico', 'TécnicoLogística'])
    expect(screen.getByRole('columnheader', { name: 'Nombre' })).not.toHaveAttribute('aria-sort')
    expect(cargas.n).toBe(1)
  })
  it('no registra exportable: "Descargar CSV" queda deshabilitado en esta ruta (calco)', async () => {
    renderConProviders(
      <ExportableProvider>
        <UsuariosPage />
        <SondaCsv />
      </ExportableProvider>,
      { sesion: SESION_ADMIN, ruta: '/gestion/usuarios' },
    )
    await screen.findByText('Persona A')
    expect(screen.getByText('SIN CSV')).toBeInTheDocument()
  })
  it('duplicados en vivo (sin mayúsculas y con trim) bajo cada campo y "Registrar usuario" deshabilitado; "admin" pasa', async () => {
    montar()
    await screen.findByText('Persona A')
    await rellenar({ roles: ['Técnico'] })
    const nombre = screen.getByLabelText('Nombre')
    const usuario = screen.getByLabelText('Nombre de usuario')
    await userEvent.type(nombre, ' PERSONA A ')
    expect(screen.getByText('Ya existe una persona con ese nombre.')).toHaveClass('text-[10px]', 'text-texto-error')
    expect(botonRegistrar()).toBeDisabled()
    await userEvent.type(usuario, 'Usuario-B')
    expect(screen.getByText('Ese nombre de usuario ya existe.')).toBeInTheDocument()
    await userEvent.clear(nombre)
    expect(screen.queryByText('Ya existe una persona con ese nombre.')).not.toBeInTheDocument()
    expect(botonRegistrar()).toBeDisabled()
    await userEvent.clear(usuario)
    expect(botonRegistrar()).toBeEnabled()
    await userEvent.type(usuario, 'admin')
    expect(screen.queryByText('Ese nombre de usuario ya existe.')).not.toBeInTheDocument()
    expect(botonRegistrar()).toBeEnabled()
    // Los avisos en vivo no van a la línea inline.
    expect(linea()).toBeEmptyDOMElement()
  })
  it('valida los nombres sin llamar al servidor, y Enter no registra', async () => {
    let posts = 0
    server.use(http.post('*/api/usuarios', () => { posts += 1; return HttpResponse.json({ value: 'Temporal23' }, { status: 201 }) }))
    montar()
    await screen.findByText('Persona A')
    await rellenar({ roles: ['Logística'] })
    await userEvent.type(screen.getByLabelText('Nombre de usuario'), 'x{enter}')
    expect(linea()).toBeEmptyDOMElement()
    await userEvent.click(botonRegistrar())
    expect(linea()).toHaveTextContent('Todos los campos son obligatorios.')
    expect(linea()).toHaveClass('text-[11px]', 'text-texto-error')
    expect(posts).toBe(0)
  })
  it('alta: POST con nombres recortados y los roles marcados; vacía el formulario y las casillas y recarga, sin mensaje de éxito', async () => {
    let cuerpo: unknown = null
    server.use(http.post('*/api/usuarios', async ({ request }) => { cuerpo = await request.json(); return HttpResponse.json({ value: 'Temporal23' }, { status: 201 }) }))
    montar()
    await screen.findByText('Persona A')
    await rellenar({ nombre: '  Persona C ', usuario: ' usuario-c ', roles: ['Logística', 'Técnico'] })
    await userEvent.click(botonRegistrar())
    await waitFor(() => expect(cargas.n).toBe(2))
    expect(cuerpo).toEqual({ nombre: 'Persona C', nombreUsuario: 'usuario-c', roles: ['TECNICO', 'LOGISTICA'] })
    for (const etiqueta of ['Nombre', 'Nombre de usuario']) {
      await waitFor(() => expect(screen.getByLabelText(etiqueta)).toHaveValue(''))
    }
    // Sin mensaje de éxito: lo único que se abre es la ventana de la contraseña temporal.
    expect(await screen.findByRole('dialog', { name: 'Contraseña temporal' })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(within(casillasAlta()).getByRole('checkbox', { name: 'Técnico' })).not.toBeChecked()
    expect(within(casillasAlta()).getByRole('checkbox', { name: 'Logística' })).not.toBeChecked()
    expect(linea()).toBeEmptyDOMElement()
  })
  it('tras el alta enseña la temporal una sola vez, con el texto de entrega', async () => {
    server.use(http.post('*/api/usuarios', () => HttpResponse.json({ value: 'Temporal23' }, { status: 201 })))
    const qc = crearQueryClient({ retry: false })
    montar({ queryClient: qc })
    await screen.findByText('Persona A')
    await rellenar({ nombre: 'Nuevo Usuario', usuario: 'usuario-n', roles: ['Técnico'] })
    await userEvent.click(botonRegistrar())
    const dlg = await screen.findByRole('dialog', { name: 'Contraseña temporal' })
    expect(within(dlg).getByLabelText('Contraseña temporal')).toHaveValue('Temporal23')
    expect(dlg).toHaveTextContent('Entrégasela a "Nuevo Usuario" en persona')
    // La temporal nunca se queda en la caché de mutaciones.
    await waitFor(() => expect(qc.getMutationCache().getAll()).toHaveLength(0))
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Contraseña temporal' })).toBeNull()
    expect(screen.queryByDisplayValue('Temporal23')).toBeNull()
  })
  it('tras una validación fallida "Registrar usuario" sigue respondiendo', async () => {
    let altas = 0
    server.use(http.post('*/api/usuarios', () => { altas += 1; return HttpResponse.json({ value: 'Temporal23' }, { status: 201 }) }))
    montar()
    await screen.findByText('Persona A')
    await rellenar({ roles: ['Técnico'] })
    await userEvent.click(botonRegistrar())
    expect(linea()).not.toBeEmptyDOMElement()
    await rellenar({ nombre: 'Persona C', usuario: 'usuario-c' })
    await userEvent.click(botonRegistrar())
    await waitFor(() => expect(altas).toBe(1))
  })
  it.each([
    [409, () => HttpResponse.json({ message: 'Ese nombre de usuario ya existe.' }, { status: 409 }), 'Ese nombre de usuario ya existe.'],
    [422, () => HttpResponse.json({ message: 'El nombre de usuario no puede superar 50 caracteres.' }, { status: 422 }), 'El nombre de usuario no puede superar 50 caracteres.'],
    [400, () => new HttpResponse('boom', { status: 400 }), 'Error al registrar. Inténtalo de nuevo.'],
  ])('alta con %s: la línea inline enseña el texto que toca y el formulario conserva lo escrito', async (_codigo, respuesta, texto) => {
    server.use(http.post('*/api/usuarios', respuesta))
    montar()
    await screen.findByText('Persona A')
    await rellenar({ nombre: 'Persona C', usuario: 'usuario-c', roles: ['Técnico'] })
    await userEvent.click(botonRegistrar())
    expect(await screen.findByText(texto)).toBe(linea())
    expect(screen.getByLabelText('Nombre')).toHaveValue('Persona C')
    expect(within(casillasAlta()).getByRole('checkbox', { name: 'Técnico' })).toBeChecked()
    expect(cargas.n).toBe(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
  it('alta con Idempotency-Key: el reintento del mismo formulario repite la clave; cambiar un campo o un alta correcta la cambian', async () => {
    const envios: { nombre: string; clave: string | null }[] = []
    server.use(http.post('*/api/usuarios', async ({ request }) => {
      const { nombre } = (await request.json()) as { nombre: string }
      envios.push({ nombre, clave: request.headers.get('Idempotency-Key') })
      return envios.length < 3 ? HttpResponse.json({ message: 'Ese nombre de usuario ya existe.' }, { status: 409 }) : HttpResponse.json({ value: 'Temporal23' }, { status: 201 })
    }))
    montar()
    await screen.findByText('Persona A')
    const registrarY = async (n: number) => {
      await userEvent.click(botonRegistrar())
      await waitFor(() => expect(envios).toHaveLength(n))
      if (n < 3) await screen.findByText('Ese nombre de usuario ya existe.')
    }
    await rellenar({ nombre: 'persona-c', usuario: 'usuario-c', roles: ['Técnico'] })
    await registrarY(1)
    await registrarY(2)
    await rellenar({ nombre: 'x' })
    await registrarY(3)
    await screen.findByRole('dialog', { name: 'Contraseña temporal' })
    await userEvent.keyboard('{Escape}') // cierra la ventana de la temporal
    await waitFor(() => expect(screen.getByLabelText('Nombre')).toHaveValue(''))
    await rellenar({ nombre: 'persona-cx', usuario: 'usuario-c', roles: ['Técnico'] })
    await registrarY(4)
    expect(envios.map((e) => e.nombre)).toEqual(['persona-c', 'persona-c', 'persona-cx', 'persona-cx'])
    const [a, b, c, d] = envios.map((e) => e.clave)
    expect(a).toMatch(/^[0-9a-f-]{36}$/)
    expect(b).toBe(a)
    expect(c).not.toBe(a)
    expect(d).not.toBe(c)
  })
  it('papel en estadísticas: envía el papel elegido y recarga la lista', async () => {
    const cuerpos: { ruta: string; cuerpo: unknown }[] = []
    server.use(http.put('*/api/usuarios/:idUsu/papel-estadistica', async ({ request }) => {
      cuerpos.push({ ruta: new URL(request.url).pathname, cuerpo: await request.json() })
      return new HttpResponse(null, { status: 204 })
    }))
    montar()
    await screen.findByText('Persona A')
    await userEvent.selectOptions(within(fila('Persona A')).getByRole('combobox', { name: 'Papel en estadísticas de Persona A' }), 'Apoyo')
    await waitFor(() => expect(cargas.n).toBe(2))
    expect(cuerpos).toEqual([{ ruta: '/api/usuarios/11/papel-estadistica', cuerpo: { papel: 'APOYO' } }])
    expect(linea()).toBeEmptyDOMElement()
  })
  it('papel en estadísticas con error: texto inline y sin recarga', async () => {
    server.use(http.put('*/api/usuarios/:idUsu/papel-estadistica', () => new HttpResponse('boom', { status: 400 })))
    montar()
    await screen.findByText('Persona A')
    await userEvent.selectOptions(within(fila('Persona A')).getByRole('combobox', { name: 'Papel en estadísticas de Persona A' }), 'Apoyo')
    expect(await screen.findByText('No se pudo cambiar el papel en estadísticas.')).toBe(linea())
    expect(cargas.n).toBe(1)
  })
  it('candado sin confirmación: desactiva al activo, activa al inactivo y recarga tras cada uno', async () => {
    const rutas: string[] = []
    server.use(http.patch('*/api/usuarios/:idUsu/:accion', ({ request }) => { rutas.push(new URL(request.url).pathname); return new HttpResponse(null, { status: 204 }) }))
    montar()
    await screen.findByText('Persona A')
    await userEvent.click(within(fila('Persona A')).getByRole('button', { name: 'Desactivar acceso' }))
    await waitFor(() => expect(cargas.n).toBe(2))
    await userEvent.click(within(fila('Persona B')).getByRole('button', { name: 'Activar acceso' }))
    await waitFor(() => expect(cargas.n).toBe(3))
    expect(rutas).toEqual(['/api/usuarios/11/desactivar', '/api/usuarios/12/activar'])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(linea()).toBeEmptyDOMElement()
  })
  it.each([
    [404, () => HttpResponse.json({ message: 'Usuario no encontrado.' }, { status: 404 }), 'Usuario no encontrado.'],
    [409, () => HttpResponse.json({ message: 'Un administrador se gestiona fuera de la aplicación.' }, { status: 409 }), 'Un administrador se gestiona fuera de la aplicación.'],
    [400, () => new HttpResponse('boom', { status: 400 }), 'Error al cambiar el estado del usuario.'],
  ])('candado con %s: texto inline y sin recarga', async (_codigo, respuesta, texto) => {
    server.use(http.patch('*/api/usuarios/:idUsu/:accion', respuesta))
    montar()
    await screen.findByText('Persona A')
    await userEvent.click(within(fila('Persona A')).getByRole('button', { name: 'Desactivar acceso' }))
    expect(await screen.findByText(texto)).toBe(linea())
    expect(cargas.n).toBe(1)
  })
  it('papelera de alguien con historial: aviso "No se puede eliminar" con sus tres líneas y no borra', async () => {
    let borrados = 0
    server.use(
      http.get('*/api/usuarios/:idUsu/tiene-historial', () => HttpResponse.json({ value: true })),
      http.delete('*/api/usuarios/:idUsu', () => { borrados += 1; return new HttpResponse(null, { status: 204 }) }),
    )
    montar()
    await screen.findByText('Persona A')
    await userEvent.click(within(fila('Persona A')).getByRole('button', { name: 'Eliminar' }))
    const aviso = await screen.findByRole('dialog', { name: 'No se puede eliminar' })
    expect(aviso).toHaveTextContent('"Persona A" tiene historial asociado. No es posible eliminarlo para conservarlo. Puedes desactivarlo para bloquear su acceso.')
    await userEvent.click(within(aviso).getByRole('button', { name: 'Aceptar' }))
    expect(borrados).toBe(0)
    expect(cargas.n).toBe(1)
  })
  it('papelera sin historial: confirmación "Eliminar usuario" → DELETE por idUsu → recarga', async () => {
    const borrados: string[] = []
    server.use(
      http.get('*/api/usuarios/:idUsu/tiene-historial', () => HttpResponse.json({ value: false })),
      http.delete('*/api/usuarios/:idUsu', ({ request }) => { const u = new URL(request.url); borrados.push(u.pathname + u.search); return new HttpResponse(null, { status: 204 }) }),
    )
    montar()
    await screen.findByText('Persona A')
    await userEvent.click(within(fila('Persona A')).getByRole('button', { name: 'Eliminar' }))
    const confirmacion = await screen.findByRole('dialog', { name: 'Eliminar usuario' })
    expect(confirmacion).toHaveTextContent('¿Eliminar a "Persona A" definitivamente? Se borrarán sus credenciales de acceso.')
    await userEvent.click(within(confirmacion).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(cargas.n).toBe(2))
    expect(borrados).toEqual(['/api/usuarios/11'])
    expect(screen.queryByRole('dialog', { name: 'Eliminar usuario' })).not.toBeInTheDocument()
  })
  it('"Cancelar" en la confirmación no borra', async () => {
    let borrados = 0
    server.use(
      http.get('*/api/usuarios/:idUsu/tiene-historial', () => HttpResponse.json({ value: false })),
      http.delete('*/api/usuarios/:idUsu', () => { borrados += 1; return new HttpResponse(null, { status: 204 }) }),
    )
    montar()
    await screen.findByText('Persona B')
    await userEvent.click(within(fila('Persona B')).getByRole('button', { name: 'Eliminar' }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Eliminar usuario' })).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Eliminar usuario' })).not.toBeInTheDocument())
    expect(borrados).toBe(0)
    expect(cargas.n).toBe(1)
  })
  it.each([
    [409, () => HttpResponse.json({ message: '"Persona A" tiene reparaciones asociadas.' }, { status: 409 }), '"Persona A" tiene reparaciones asociadas.'],
    [404, () => HttpResponse.json({ message: 'Usuario no encontrado.' }, { status: 404 }), 'Usuario no encontrado.'],
    [400, () => new HttpResponse('boom', { status: 400 }), 'Error al eliminar el usuario.'],
  ])('DELETE con %s (p. ej. la carrera entre la comprobación y el borrado): texto inline y sin recarga', async (_codigo, respuesta, texto) => {
    server.use(
      http.get('*/api/usuarios/:idUsu/tiene-historial', () => HttpResponse.json({ value: false })),
      http.delete('*/api/usuarios/:idUsu', respuesta),
    )
    montar()
    await screen.findByText('Persona A')
    await userEvent.click(within(fila('Persona A')).getByRole('button', { name: 'Eliminar' }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Eliminar usuario' })).getByRole('button', { name: 'Eliminar' }))
    expect(await screen.findByText(texto)).toBe(linea())
    expect(cargas.n).toBe(1)
  })
  it.each([
    [404, () => HttpResponse.json({ message: 'Usuario no encontrado.' }, { status: 404 }), 'Usuario no encontrado.'],
    [400, () => new HttpResponse('boom', { status: 400 }), 'Error al comprobar el historial del usuario.'],
  ])('fallo de la comprobación con %s: texto inline, sin aviso ni confirmación', async (_codigo, respuesta, texto) => {
    server.use(http.get('*/api/usuarios/:idUsu/tiene-historial', respuesta))
    montar()
    await screen.findByText('Persona A')
    await userEvent.click(within(fila('Persona A')).getByRole('button', { name: 'Eliminar' }))
    expect(await screen.findByText(texto)).toBe(linea())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
  it('la línea inline se vacía al empezar cualquier acción (G9)', async () => {
    server.use(
      http.patch('*/api/usuarios/:idUsu/:accion', () => new HttpResponse('boom', { status: 400 })),
      // La comprobación no responde: se ve que la línea ya se ha vaciado antes de saber el resultado.
      http.get('*/api/usuarios/:idUsu/tiene-historial', async () => { await delay('infinite'); return HttpResponse.json({ value: false }) }),
    )
    montar()
    await screen.findByText('Persona A')
    await userEvent.click(within(fila('Persona A')).getByRole('button', { name: 'Desactivar acceso' }))
    expect(await screen.findByText('Error al cambiar el estado del usuario.')).toBe(linea())
    await userEvent.click(within(fila('Persona B')).getByRole('button', { name: 'Eliminar' }))
    expect(linea()).toBeEmptyDOMElement()
    await rellenar({ roles: ['Técnico'] })
    await userEvent.click(botonRegistrar())
    expect(linea()).toHaveTextContent('Todos los campos son obligatorios.')
  })
  it('error de carga: "Error al cargar los usuarios." en la línea, tabla vacía con su placeholder y sin diálogo', async () => {
    server.use(http.get('*/api/usuarios', () => new HttpResponse('boom', { status: 500 })))
    montar()
    expect(await screen.findByText('Error al cargar los usuarios.')).toBe(linea())
    expect(screen.getByText('Tabla sin contenido')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
  it('una escritura con éxito marca como caducados los técnicos del resto de la web', async () => {
    server.use(http.patch('*/api/usuarios/:idUsu/:accion', () => new HttpResponse(null, { status: 204 })))
    const qc = crearQueryClient({ retry: false })
    qc.setQueryData(['tecnicos'], [])
    qc.setQueryData(['tecnicos', 'activos'], [])
    qc.setQueryData(['clientes'], [])
    montar({ queryClient: qc })
    await screen.findByText('Persona A')
    await userEvent.click(within(fila('Persona A')).getByRole('button', { name: 'Desactivar acceso' }))
    await waitFor(() => expect(qc.getQueryState(['tecnicos'])?.isInvalidated).toBe(true))
    expect(qc.getQueryState(['tecnicos', 'activos'])?.isInvalidated).toBe(true)
    expect(qc.getQueryState(['clientes'])?.isInvalidated).toBe(false)
  })
  it('"Restablecer contraseña": confirma, POST con el idUsu de la fila y enseña la contraseña una sola vez', async () => {
    const pedidas: string[] = []
    server.use(http.post('*/api/usuarios/:idUsu/password-temporal', ({ request }) => {
      pedidas.push(new URL(request.url).pathname)
      return HttpResponse.json({ value: 'Tmp-7k2Qw9' })
    }))
    montar()
    await screen.findByText('Persona A')
    await userEvent.click(within(fila('Persona A')).getByRole('button', { name: 'Restablecer contraseña' }))
    const confirmacion = await screen.findByRole('dialog', { name: 'Restablecer contraseña' })
    expect(confirmacion).toHaveTextContent('¿Entregar una contraseña temporal a "Persona A"? Su contraseña actual dejará de servir y tendrá que poner una propia al entrar.')
    expect(pedidas).toEqual([])
    await userEvent.click(within(confirmacion).getByRole('button', { name: 'Restablecer' }))
    const entrega = await screen.findByRole('dialog', { name: 'Contraseña temporal' })
    expect(pedidas).toEqual(['/api/usuarios/11/password-temporal'])
    expect(within(entrega).getByLabelText('Contraseña temporal')).toHaveValue('Tmp-7k2Qw9')
    expect(entrega).toHaveTextContent('Solo se muestra ahora: al cerrar esta ventana no se vuelve a ver.')
    // Copiar deja la contraseña en el portapapeles y el diálogo abierto, para poder comprobarla.
    const escribir = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: escribir }, configurable: true })
    await userEvent.click(within(entrega).getByRole('button', { name: 'Copiar' }))
    await waitFor(() => expect(escribir).toHaveBeenCalledWith('Tmp-7k2Qw9'))
    // Al cerrar no queda en ninguna parte: ni en pantalla, ni en el almacenamiento, ni en la caché de consultas.
    await userEvent.click(within(entrega).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(document.body.textContent).not.toContain('Tmp-7k2Qw9')
    expect(JSON.stringify(localStorage)).not.toContain('Tmp-7k2Qw9')
    expect(cargas.n).toBe(1)
  })
  it('"Cancelar" en la confirmación no entrega ninguna contraseña', async () => {
    let pedidas = 0
    server.use(http.post('*/api/usuarios/:idUsu/password-temporal', () => { pedidas += 1; return HttpResponse.json({ value: 'Tmp-7k2Qw9' }) }))
    montar()
    await screen.findByText('Persona A')
    await userEvent.click(within(fila('Persona A')).getByRole('button', { name: 'Restablecer contraseña' }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Restablecer contraseña' })).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(pedidas).toBe(0)
  })
  it.each([
    [404, () => HttpResponse.json({ message: 'Usuario no encontrado.' }, { status: 404 }), 'Usuario no encontrado.'],
    [400, () => new HttpResponse('boom', { status: 400 }), 'Error al restablecer la contraseña del usuario.'],
  ])('restablecer con %s: texto inline y ninguna contraseña en pantalla', async (_codigo, respuesta, texto) => {
    server.use(http.post('*/api/usuarios/:idUsu/password-temporal', respuesta))
    montar()
    await screen.findByText('Persona A')
    await userEvent.click(within(fila('Persona A')).getByRole('button', { name: 'Restablecer contraseña' }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Restablecer contraseña' })).getByRole('button', { name: 'Restablecer' }))
    expect(await screen.findByText(texto)).toBe(linea())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
  it('quien no es administrador no ve la acción de restablecer', async () => {
    renderConProviders(<UsuariosPage />, { sesion: SESION_SUPER, ruta: '/gestion/usuarios' })
    await screen.findByText('Persona A')
    expect(screen.queryByRole('button', { name: 'Restablecer contraseña' })).not.toBeInTheDocument()
  })
  it('no tiene botón «Cerrar» (0.9.14: es una pestaña de la columna)', async () => {
    montar()
    await screen.findByText('Persona A')
    expect(screen.queryByText('Cerrar', { exact: true })).not.toBeInTheDocument()
  })
})

/** «Cambiar roles» (1.4.0, prototipo aprobado el 04/12). */
describe('UsuariosPage · Cambiar roles', () => {
  const abrirRoles = async (nombre: string) => {
    await screen.findByText(nombre)
    await userEvent.click(within(fila(nombre)).getByRole('button', { name: 'Cambiar roles' }))
    return screen.findByRole('dialog', { name: 'Cambiar roles' })
  }

  it('abre con los roles de la persona, enseña Antes → Después y guarda con PUT; al guardar se cierra y recarga', async () => {
    let cuerpo: unknown = null
    const rutas: string[] = []
    server.use(http.put('*/api/usuarios/:idUsu/roles', async ({ request }) => {
      rutas.push(new URL(request.url).pathname)
      cuerpo = await request.json()
      return new HttpResponse(null, { status: 204 })
    }))
    montar()
    const dlg = await abrirRoles('Persona A')
    expect(dlg).toHaveTextContent('Persona A · usuario-a')
    const tecnico = within(dlg).getByRole('checkbox', { name: 'Técnico' })
    const logistica = within(dlg).getByRole('checkbox', { name: 'Logística' })
    expect(tecnico).toBeChecked()
    expect(logistica).not.toBeChecked()
    const guardar = within(dlg).getByRole('button', { name: 'Guardar' })
    // Sin cambios, no deja guardar.
    expect(guardar).toBeDisabled()
    await userEvent.click(logistica)
    expect(within(dlg).getByTestId('roles-antes')).toHaveTextContent(/^Técnico$/)
    expect(within(dlg).getByTestId('roles-despues')).toHaveTextContent(/^TécnicoLogística$/)
    expect(guardar).toBeEnabled()
    await userEvent.click(guardar)
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Cambiar roles' })).not.toBeInTheDocument())
    expect(rutas).toEqual(['/api/usuarios/11/roles'])
    expect(cuerpo).toEqual({ roles: ['TECNICO', 'LOGISTICA'] })
    await waitFor(() => expect(cargas.n).toBe(2))
  })
  it('sin ningún rol marcado no deja guardar', async () => {
    montar()
    const dlg = await abrirRoles('Persona A')
    await userEvent.click(within(dlg).getByRole('checkbox', { name: 'Técnico' }))
    expect(within(dlg).getByRole('button', { name: 'Guardar' })).toBeDisabled()
  })
  it('un rechazo del servidor (trabajo sin terminar) sale dentro del diálogo, que sigue abierto, y no recarga', async () => {
    server.use(http.put('*/api/usuarios/:idUsu/roles', () =>
      HttpResponse.json({ message: 'Tiene 3 trabajos sin terminar: reasígnalos antes de quitarle Técnico.' }, { status: 409 })))
    montar()
    const dlg = await abrirRoles('Persona B')
    await userEvent.click(within(dlg).getByRole('checkbox', { name: 'Técnico' }))
    await userEvent.click(within(dlg).getByRole('button', { name: 'Guardar' }))
    expect(await within(dlg).findByText('Tiene 3 trabajos sin terminar: reasígnalos antes de quitarle Técnico.')).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Cambiar roles' })).toBeInTheDocument()
    expect(cargas.n).toBe(1)
  })
  const conGrupo = (papel: UsuarioVista['papelEstadistica'] = 'REPARACION') => server.use(http.get('*/api/usuarios', () =>
    HttpResponse.json([{ ...usuarios[0], papelEstadistica: papel }, usuarios[1]])))

  it('Rendimiento desactivada con Técnico marcado, con el motivo; y al revés', async () => {
    conGrupo()
    montar()
    const dlg = await abrirRoles('Persona A')
    const rendimiento = within(dlg).getByRole('checkbox', { name: 'Rendimiento' })
    expect(rendimiento).toBeDisabled()
    expect(rendimiento.closest('label')).toHaveAttribute('title', MSG_RENDIMIENTO_CON_TECNICO)
    await userEvent.click(within(dlg).getByRole('checkbox', { name: 'Técnico' }))
    expect(rendimiento).toBeEnabled()
    await userEvent.click(rendimiento)
    const tecnico = within(dlg).getByRole('checkbox', { name: 'Técnico' })
    expect(tecnico).toBeDisabled()
    expect(tecnico.closest('label')).toHaveAttribute('title', MSG_TECNICO_CON_RENDIMIENTO)
  })
  it('el grupo de un técnico se guarda con su PUT y sin tocar los roles', async () => {
    conGrupo()
    const rutas: string[] = []
    let cuerpo: unknown = null
    server.use(
      http.put('*/api/usuarios/:idUsu/papel-estadistica', async ({ request }) => {
        rutas.push(new URL(request.url).pathname)
        cuerpo = await request.json()
        return new HttpResponse(null, { status: 204 })
      }),
      http.put('*/api/usuarios/:idUsu/roles', ({ request }) => { rutas.push(new URL(request.url).pathname); return new HttpResponse(null, { status: 204 }) }),
    )
    montar()
    const dlg = await abrirRoles('Persona A')
    const grupo = within(dlg).getByRole('combobox', { name: 'Grupo' })
    expect(grupo).toHaveValue('TALLER')
    expect(within(grupo).getAllByRole('option').map((o) => o.textContent)).toEqual(['Taller', 'Apoyo'])
    expect(within(dlg).getByRole('button', { name: 'Guardar' })).toBeDisabled()
    await userEvent.selectOptions(grupo, 'APOYO')
    await userEvent.click(within(dlg).getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Cambiar roles' })).not.toBeInTheDocument())
    expect(rutas).toEqual(['/api/usuarios/11/papel-estadistica'])
    expect(cuerpo).toEqual({ papel: 'APOYO' })
  })
  it.each([
    ['CRISTAL', 'TALLER'], ['NO_CUENTA', 'APOYO'], ['POSVENTA', 'APOYO'], ['APOYO', 'APOYO'],
  ] as const)('puente con los papeles de la 1.15.0: %s sale como grupo %s y sin cambiarlo no se guarda nada', async (papel, grupo) => {
    conGrupo(papel)
    montar()
    const dlg = await abrirRoles('Persona A')
    expect(within(dlg).getByRole('combobox', { name: 'Grupo' })).toHaveValue(grupo)
    expect(within(dlg).getByRole('button', { name: 'Guardar' })).toBeDisabled()
  })
  it('puente: pasar a Taller a quien no cuenta manda TALLER (el servidor lo deja en reparación)', async () => {
    conGrupo('NO_CUENTA')
    let cuerpo: unknown = null
    server.use(http.put('*/api/usuarios/:idUsu/papel-estadistica', async ({ request }) => {
      cuerpo = await request.json()
      return new HttpResponse(null, { status: 204 })
    }))
    montar()
    const dlg = await abrirRoles('Persona A')
    await userEvent.selectOptions(within(dlg).getByRole('combobox', { name: 'Grupo' }), 'TALLER')
    await userEvent.click(within(dlg).getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Cambiar roles' })).not.toBeInTheDocument())
    expect(cuerpo).toEqual({ papel: 'TALLER' })
  })
  it('sin Técnico no hay grupo', async () => {
    server.use(http.get('*/api/usuarios', () =>
      HttpResponse.json([{ ...usuarios[0], roles: ['LOGISTICA'], idTec: null, papelEstadistica: null }, usuarios[1]])))
    montar()
    const dlg = await abrirRoles('Persona A')
    expect(within(dlg).queryByRole('combobox', { name: 'Grupo' })).not.toBeInTheDocument()
  })
  it('«Cancelar» cierra sin guardar', async () => {
    let puts = 0
    server.use(http.put('*/api/usuarios/:idUsu/roles', () => { puts += 1; return new HttpResponse(null, { status: 204 }) }))
    montar()
    const dlg = await abrirRoles('Persona A')
    await userEvent.click(within(dlg).getByRole('checkbox', { name: 'Logística' }))
    await userEvent.click(within(dlg).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Cambiar roles' })).not.toBeInTheDocument())
    expect(puts).toBe(0)
  })
})

/** Carga por puntos (spec 2026-12-17 §9.2 y §12.3; prototipo 2026-12-18-ausencias-prototipo.html): RENDIMIENTO entra en
 *  Usuarios y ve la misma tabla, pero solo con el reloj; las etiquetas del horario y de los días que no viene. */
describe('UsuariosPage · RENDIMIENTO y etiquetas', () => {
  const ejemplo: UsuarioVista[] = [
    {
      idUsu: 31, nombre: 'Técnico A', nombreUsuario: 'tec-a', roles: ['TECNICO'], activo: true, idTec: 41, esGlass: false,
      papelEstadistica: 'REPARACION', horarioDesde: '2026-09-01',
      horarioDias: [
        { dia: 1, entrada: '08:30', salida: '14:30' }, { dia: 2, entrada: '08:30', salida: '14:30' },
        { dia: 3, entrada: '08:30', salida: '13:00' }, { dia: 4, entrada: '10:00', salida: '14:30' },
      ],
      ausenteHoy: true, ausenciaDesde: '2026-12-18', ausenciaHasta: '2026-12-18',
    },
    { idUsu: 32, nombre: 'Logística A', nombreUsuario: 'log-a', roles: ['LOGISTICA'], activo: true, idTec: null, esGlass: null, papelEstadistica: null, horarioDesde: null, horarioDias: null, ausenteHoy: false, ausenciaDesde: null, ausenciaHasta: null },
  ]
  const pedidas: string[] = []
  const apuntar = ({ request }: { request: Request }) => { pedidas.push(`${request.method} ${new URL(request.url).pathname}`) }
  beforeEach(() => {
    pedidas.length = 0
    server.use(http.get('*/api/usuarios', () => HttpResponse.json(ejemplo)))
    server.events.on('request:start', apuntar)
  })
  afterEach(() => { server.events.removeListener('request:start', apuntar) })
  const renderPagina = (sesion: Sesion) => renderConProviders(<UsuariosPage />, { sesion, ruta: '/gestion/usuarios' })

  it('RENDIMIENTO ve la misma tabla con solo el reloj y sin el alta', async () => {
    renderPagina(SESION_RENDIMIENTO)
    const fila = (await screen.findByText('Técnico A')).closest('tr')!
    expect(within(fila).getByRole('button', { name: 'Horario y días que no viene' })).toBeInTheDocument()
    expect(within(fila).queryByRole('button', { name: /Cambiar roles/ })).not.toBeInTheDocument()
    expect(within(fila).queryByRole('button', { name: 'Eliminar' })).not.toBeInTheDocument()
    expect(within(fila).queryByRole('button', { name: /Desactivar|Activar/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Registrar' })).not.toBeInTheDocument()
    expect(within(fila).getByText('No viene hoy')).toBeInTheDocument()
    // Más allá del brief: el botón real se llama «Registrar usuario», y los campos del alta tampoco salen.
    expect(screen.queryByRole('button', { name: 'Registrar usuario' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Nombre de usuario')).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Roles del nuevo usuario' })).not.toBeInTheDocument()
  })

  it('RENDIMIENTO no tiene ninguna acción en quien no es técnico, ni la llave', async () => {
    renderPagina(SESION_RENDIMIENTO)
    const fila = (await screen.findByText('Logística A')).closest('tr')!
    expect(within(fila).queryAllByRole('button')).toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Restablecer contraseña' })).not.toBeInTheDocument()
  })

  it('RENDIMIENTO no llega a «Cambiar roles» ni al grupo Taller/Apoyo, que siguen siendo solo del ADMIN', async () => {
    renderPagina(SESION_RENDIMIENTO)
    await screen.findByText('Técnico A')
    expect(screen.queryAllByRole('button', { name: /Cambiar roles/ })).toHaveLength(0)
    expect(screen.queryByRole('combobox', { name: 'Grupo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('al montar, RENDIMIENTO solo pide la lista (lo de ADMIN, como «tiene-historial», no se pide)', async () => {
    renderPagina(SESION_RENDIMIENTO)
    await screen.findByText('Técnico A')
    expect(pedidas.filter((p) => p.includes('/api/usuarios'))).toEqual(['GET /api/usuarios'])
  })

  it('el reloj de RENDIMIENTO abre la ventana del técnico', async () => {
    server.use(
      http.get('*/api/usuarios/31/horario', () => HttpResponse.json([])),
      http.get('*/api/usuarios/31/ausencias', () => HttpResponse.json({ ausencias: [], trabajados: [], festivos: [], sinHorario: [], tramos: [], desdeHoy: 0 })),
    )
    renderPagina(SESION_RENDIMIENTO)
    const fila = (await screen.findByText('Técnico A')).closest('tr')!
    await userEvent.click(within(fila).getByRole('button', { name: 'Horario y días que no viene' }))
    expect(await screen.findByRole('heading', { name: 'Técnico A' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Días que no viene/ })).toBeInTheDocument()
  })

  it('la etiqueta del horario explica el horario al pasar, al enfocar o al tocar', async () => {
    const user = userEvent.setup()
    renderPagina(SESION_ADMIN)
    const chip = await screen.findByRole('button', { name: /Horario propio/ })
    await user.click(chip)
    expect(await screen.findByText('Horario propio desde el 01/09/2026')).toBeInTheDocument()
    expect(screen.getByText(/Semana: \d+(,\d)? h \(el taller, 40 h\)/)).toBeInTheDocument()
    // Más allá del brief: cada día con sus horas y los que no trabaja, como en el prototipo.
    expect(screen.getByText('Miércoles: 8:30–13:00 · 4,5 h')).toBeInTheDocument()
    expect(screen.getByText('No trabaja: viernes, sábado, domingo')).toBeInTheDocument()
    expect(screen.getByText('Semana: 21 h (el taller, 40 h)')).toBeInTheDocument()
  })

  it('el tooltip se abre con el teclado y se cierra al salir', async () => {
    const user = userEvent.setup()
    renderPagina(SESION_ADMIN)
    const chip = await screen.findByRole('button', { name: /Horario propio/ })
    act(() => chip.focus())
    expect(await screen.findByText('Horario propio desde el 01/09/2026')).toBeInTheDocument()
    await user.tab()
    await waitFor(() => expect(screen.queryByText('Horario propio desde el 01/09/2026')).not.toBeInTheDocument())
  })

  it('el tooltip se abre al pasar el ratón y se cierra al irse', async () => {
    const user = userEvent.setup()
    renderPagina(SESION_ADMIN)
    const chip = await screen.findByRole('button', { name: /Horario propio/ })
    await user.hover(chip)
    expect(await screen.findByText('Horario propio desde el 01/09/2026')).toBeInTheDocument()
    await user.unhover(chip)
    await waitFor(() => expect(screen.queryByText('Horario propio desde el 01/09/2026')).not.toBeInTheDocument())
  })
})
