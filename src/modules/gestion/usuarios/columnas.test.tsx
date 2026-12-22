import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { UsuarioVista } from '@/shared/api/client'
import { DataTable } from '@/shared/ui/DataTable'
import { columnasUsuarios } from './columnas'

const usuarios: UsuarioVista[] = [
  { idUsu: 11, nombre: 'Persona A', nombreUsuario: 'usuario-a', roles: ['TECNICO'], activo: true, idTec: 21, esGlass: false, papelEstadistica: 'TALLER', horarioDesde: '2026-09-01', horarioDias: [1, 2, 3, 4, 5].map((dia) => ({ dia, entrada: '08:30', salida: '14:30' })), ausenteHoy: false, ausenciaDesde: null, ausenciaHasta: null },
  { idUsu: 12, nombre: 'Persona B', nombreUsuario: 'usuario-b', roles: ['TECNICO', 'LOGISTICA'], activo: false, idTec: 22, esGlass: false, papelEstadistica: 'TALLER', horarioDesde: null, horarioDias: null, ausenteHoy: false, ausenciaDesde: null, ausenciaHasta: null },
  { idUsu: 13, nombre: 'Persona C', nombreUsuario: 'usuario-c', roles: ['LOGISTICA'], activo: true, idTec: null, esGlass: null, papelEstadistica: null, horarioDesde: null, horarioDias: null, ausenteHoy: false, ausenciaDesde: null, ausenciaHasta: null },
]
/** Carga por puntos (§12.3): días que no viene bajo el nombre. */
const ausentes: UsuarioVista[] = [
  { ...usuarios[0], idUsu: 14, nombre: 'Persona D', ausenteHoy: true, ausenciaDesde: '2026-12-18', ausenciaHasta: '2026-12-18' },
  { ...usuarios[1], idUsu: 15, nombre: 'Persona E', ausenteHoy: false, ausenciaDesde: '2026-12-22', ausenciaHasta: '2027-01-05' },
]

function montar({ conRestablecer = true, soloHorario, datos = usuarios }: { conRestablecer?: boolean; soloHorario?: boolean; datos?: UsuarioVista[] } = {}) {
  const onCambiarRoles = vi.fn()
  const onToggle = vi.fn()
  const onEliminar = vi.fn()
  const onRestablecer = vi.fn()
  const onHorario = vi.fn()
  const onCambiarGrupo = vi.fn()
  const columnas = columnasUsuarios({ onCambiarRoles, onHorario, onCambiarGrupo, onToggle, onEliminar, onRestablecer: conRestablecer ? onRestablecer : null, soloHorario })
  const r = render(<DataTable columns={columnas} data={datos} vacio="No hay contenido en la tabla" getRowId={(u) => String(u.idUsu)} />)
  return { ...r, onCambiarRoles, onHorario, onCambiarGrupo, onToggle, onEliminar, onRestablecer }
}
const celdas = (container: HTMLElement, columna: string) => Array.from(container.querySelectorAll(`[data-columna="${columna}"]`)).map((c) => c.textContent)
const fila = (nombre: string) => screen.getByRole('row', { name: new RegExp(`^${nombre}`) })

/** Calco de RegisterController.configurarTabla (:97-186) y RegisterView.fxml :105-109, con Roles (1.4.0). */
describe('columnas de usuarios', () => {
  it('grupo: desplegable Taller/Apoyo con el actual; elegir otro avisa; sin rol Técnico no hay desplegable', async () => {
    const { onCambiarGrupo } = montar()
    const combo = within(fila('Persona A')).getByRole('combobox', { name: 'Grupo de Persona A' })
    // El desplegable del ERP (ComboNavy, como el Técnico de Asignaciones): el botón enseña el grupo actual.
    expect(combo).toHaveTextContent('Taller')
    await userEvent.click(combo)
    expect(within(screen.getByRole('listbox', { name: 'Grupo de Persona A' })).getAllByRole('option').map((o) => o.textContent)).toEqual(['Taller', 'Apoyo'])
    await userEvent.click(screen.getByRole('button', { name: 'Apoyo' }))
    expect(onCambiarGrupo).toHaveBeenCalledTimes(1)
    expect(onCambiarGrupo).toHaveBeenCalledWith(usuarios[0], 'APOYO')
    const c = within(fila('Persona C'))
    expect(c.getByText('sin rol Técnico')).toBeInTheDocument()
    expect(c.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it('grupo: elegir el que ya está puesto no avisa; con el teclado se abre y se elige', async () => {
    const { onCambiarGrupo } = montar()
    const combo = within(fila('Persona A')).getByRole('combobox', { name: 'Grupo de Persona A' })
    await userEvent.click(combo)
    await userEvent.click(screen.getByRole('button', { name: 'Taller' }))
    expect(onCambiarGrupo).not.toHaveBeenCalled()
    combo.focus()
    await userEvent.keyboard('{Enter}')
    await userEvent.tab()
    await userEvent.keyboard('{Enter}')
    expect(onCambiarGrupo).toHaveBeenCalledWith(usuarios[0], 'APOYO')
  })

  it('una sola columna de grupo, «Grupo»; con soloHorario se lee y no se cambia', () => {
    montar({ soloHorario: true })
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).not.toContain('Papel en estadísticas')
    expect(screen.getByRole('columnheader', { name: 'Grupo' })).toBeInTheDocument()
    expect(within(fila('Persona A')).getByText('Taller')).toBeInTheDocument()
    expect(within(fila('Persona A')).queryByRole('combobox')).not.toBeInTheDocument()
  })
  it('Nombre, Usuario, Roles, Estado y una de acciones sin cabecera', () => {
    const { container } = montar()
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Nombre', 'Usuario', 'Roles', 'Grupo', 'Estado', ''])
    const cols = container.querySelectorAll('col')
    expect(cols[0]).toHaveStyle({ width: '160px' })
    expect(cols[1]).toHaveStyle({ width: '130px' })
    expect(cols[2]).toHaveStyle({ width: '170px' })
    expect(cols[3]).toHaveStyle({ width: '110px' })
    expect(cols[4]).toHaveStyle({ width: '90px' })
  })
  it('con ajuste "ultima" (el de la página) la de acciones absorbe el sobrante (FLEX_LAST_COLUMN) con los iconos centrados', () => {
    const { container } = render(<DataTable columns={columnasUsuarios({ onCambiarRoles: vi.fn(), onHorario: vi.fn(), onCambiarGrupo: vi.fn(), onToggle: vi.fn(), onEliminar: vi.fn(), onRestablecer: vi.fn() })} data={usuarios}
      vacio="" getRowId={(u) => String(u.idUsu)} ajuste="ultima" />)
    const cols = container.querySelectorAll('col')
    expect(cols[5].style.width).toBe('')
    const celda = container.querySelector('[data-columna="acciones"]')!
    expect(celda.firstElementChild).toHaveClass('flex', 'justify-center')
  })
  it('nombre, usuario y una etiqueta por rol, en el orden recibido', () => {
    const { container } = montar()
    expect(celdas(container, 'nombre')).toEqual(['Persona AL–V 8:30–14:30', 'Persona B', 'Persona C'])
    expect(celdas(container, 'usuario')).toEqual(['usuario-a', 'usuario-b', 'usuario-c'])
    expect(celdas(container, 'roles')).toEqual(['Técnico', 'TécnicoLogística', 'Logística'])
    expect(within(fila('Persona B')).getByText('Logística')).toHaveClass('rounded-[10px]', 'text-[11px]', 'font-bold')
  })
  it('badge "Activo" (#2E7D32 sobre #D4EDDA) e "Inactivo" (#B03040 sobre #F5E6E6), radio 10, 11 px negrita', () => {
    montar()
    expect(screen.getAllByText('Activo')[0]).toHaveClass('bg-badge-usuario-activo-bg', 'text-badge-usuario-activo-text', 'rounded-[10px]', 'px-2.5', 'py-[3px]', 'text-[11px]', 'font-bold')
    expect(screen.getByText('Inactivo')).toHaveClass('bg-badge-usuario-inactivo-bg', 'text-badge-usuario-inactivo-text')
  })
  it('candado: abierto (Unlock.png) con "Desactivar acceso" si activo, cerrado (Lock.png) con "Activar acceso" si no; papelera sin tooltip en todas las filas', () => {
    montar()
    const desactivar = within(fila('Persona A')).getByRole('button', { name: 'Desactivar acceso' })
    expect(desactivar).toHaveAttribute('title', 'Desactivar acceso')
    expect(desactivar.querySelector('img')).toHaveAttribute('src', '/Unlock.png')
    const activar = within(fila('Persona B')).getByRole('button', { name: 'Activar acceso' })
    expect(activar.querySelector('img')).toHaveAttribute('src', '/Lock.png')
    const papeleras = screen.getAllByRole('button', { name: 'Eliminar' })
    expect(papeleras).toHaveLength(3)
    for (const p of papeleras) {
      expect(p).not.toHaveAttribute('title')
      expect(p.querySelector('img')).toHaveAttribute('src', '/borrar.png')
    }
  })
  it('«Cambiar roles», el candado y la papelera llaman a su acción con su fila', async () => {
    const { onCambiarRoles, onToggle, onEliminar } = montar()
    await userEvent.click(within(fila('Persona A')).getByRole('button', { name: 'Cambiar roles' }))
    expect(onCambiarRoles).toHaveBeenCalledWith(usuarios[0])
    await userEvent.click(within(fila('Persona B')).getByRole('button', { name: 'Activar acceso' }))
    expect(onToggle).toHaveBeenCalledWith(usuarios[1])
    await userEvent.click(within(fila('Persona A')).getByRole('button', { name: 'Eliminar' }))
    expect(onEliminar).toHaveBeenCalledWith(usuarios[0])
    expect(within(fila('Persona A')).getByRole('button', { name: 'Cambiar roles' })).toHaveAttribute('title', 'Cambiar roles')
  })
  it('la llave de la contraseña temporal llama a onRestablecer con su fila; sin la acción (quien no es administrador) no se pinta', async () => {
    const { onRestablecer, unmount } = montar()
    await userEvent.click(within(fila('Persona B')).getByRole('button', { name: 'Restablecer contraseña' }))
    expect(onRestablecer).toHaveBeenCalledWith(usuarios[1])
    unmount()
    montar({ conRestablecer: false })
    expect(screen.queryByRole('button', { name: 'Restablecer contraseña' })).not.toBeInTheDocument()
  })
  it('reloj «Horario y días que no viene» solo en técnicos, y la etiqueta de su horario propio debajo del nombre', async () => {
    const { onHorario } = montar()
    expect(within(fila('Persona A')).getByText('L–V 8:30–14:30')).toBeInTheDocument()
    // La etiqueta es un botón con su tooltip (carga por puntos, §12.3): ratón, teclado o toque.
    expect(within(fila('Persona A')).getByRole('button', { name: 'Horario propio: L–V 8:30–14:30' })).toHaveClass('bg-[#d5f3ef]', 'text-[#0f766e]')
    expect(within(fila('Persona B')).queryByText(/8:30/)).toBeNull()
    expect(within(fila('Persona C')).queryByRole('button', { name: 'Horario y días que no viene' })).toBeNull()
    await userEvent.click(within(fila('Persona B')).getByRole('button', { name: 'Horario y días que no viene' }))
    expect(onHorario).toHaveBeenCalledWith(expect.objectContaining({ idUsu: 12 }))
  })

  it('«No viene hoy» o el próximo tramo bajo el nombre, en los colores de ausencia', () => {
    montar({ datos: ausentes })
    const hoy = within(fila('Persona D')).getByText('No viene hoy')
    expect(hoy).toHaveClass('rounded-full', 'px-2', 'text-[10.5px]', 'font-bold', 'text-[#9a3412]', 'bg-[#fde4d3]')
    expect(hoy.querySelector('svg')).not.toBeNull()
    expect(within(fila('Persona E')).getByText('No viene 22/12 – 05/01')).toBeInTheDocument()
    // Con horario propio, las dos etiquetas van en la misma fila, que se parte si no caben.
    expect(hoy.parentElement).toHaveClass('flex', 'flex-wrap', 'gap-1')
    expect(within(hoy.parentElement!).getByRole('button', { name: /Horario propio/ })).toBeInTheDocument()
  })

  it('con soloHorario (RENDIMIENTO sin ADMIN): solo el reloj en los técnicos y nada en el resto', async () => {
    const { onHorario } = montar({ soloHorario: true })
    for (const nombre of ['Persona A', 'Persona B']) {
      const acciones = fila(nombre).querySelector('[data-columna="acciones"]')!
      expect(within(acciones as HTMLElement).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Horario y días que no viene'])
    }
    expect(within(fila('Persona C').querySelector('[data-columna="acciones"]') as HTMLElement).queryAllByRole('button')).toHaveLength(0)
    await userEvent.click(within(fila('Persona A')).getByRole('button', { name: 'Horario y días que no viene' }))
    expect(onHorario).toHaveBeenCalledWith(usuarios[0])
  })

  it('con soloHorario el grupo se lee pero no se cambia (el PUT es del admin)', () => {
    const { container } = montar({ soloHorario: true })
    expect(screen.queryAllByRole('combobox')).toHaveLength(0)
    expect(celdas(container, 'grupo')).toEqual(['Taller', 'Taller', 'sin rol Técnico'])
  })
})
