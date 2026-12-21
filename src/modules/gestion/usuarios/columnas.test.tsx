import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { UsuarioVista } from '@/shared/api/client'
import { DataTable } from '@/shared/ui/DataTable'
import { columnasUsuarios } from './columnas'

const usuarios: UsuarioVista[] = [
  { idUsu: 11, nombre: 'Persona A', nombreUsuario: 'usuario-a', roles: ['TECNICO'], activo: true, idTec: 21, esGlass: false, papelEstadistica: 'REPARACION', horarioDesde: '2026-09-01', horarioDias: [1, 2, 3, 4, 5].map((dia) => ({ dia, entrada: '08:30', salida: '14:30' })) },
  { idUsu: 12, nombre: 'Persona B', nombreUsuario: 'usuario-b', roles: ['TECNICO', 'LOGISTICA'], activo: false, idTec: 22, esGlass: false, papelEstadistica: 'REPARACION', horarioDesde: null, horarioDias: null },
  { idUsu: 13, nombre: 'Persona C', nombreUsuario: 'usuario-c', roles: ['LOGISTICA'], activo: true, idTec: null, esGlass: null, papelEstadistica: null, horarioDesde: null, horarioDias: null },
]

function montar({ conRestablecer = true }: { conRestablecer?: boolean } = {}) {
  const onCambiarRoles = vi.fn()
  const onToggle = vi.fn()
  const onEliminar = vi.fn()
  const onRestablecer = vi.fn()
  const onHorario = vi.fn()
  const onCambiarPapel = vi.fn()
  const columnas = columnasUsuarios({ onCambiarRoles, onHorario, onCambiarPapel, onToggle, onEliminar, onRestablecer: conRestablecer ? onRestablecer : null })
  const r = render(<DataTable columns={columnas} data={usuarios} vacio="No hay contenido en la tabla" getRowId={(u) => String(u.idUsu)} />)
  return { ...r, onCambiarRoles, onHorario, onCambiarPapel, onToggle, onEliminar, onRestablecer }
}
const celdas = (container: HTMLElement, columna: string) => Array.from(container.querySelectorAll(`[data-columna="${columna}"]`)).map((c) => c.textContent)
const fila = (nombre: string) => screen.getByRole('row', { name: new RegExp(`^${nombre}`) })

/** Calco de RegisterController.configurarTabla (:97-186) y RegisterView.fxml :105-109, con Roles (1.4.0). */
describe('columnas de usuarios', () => {
  it('papel en estadísticas: desplegable con el papel actual; elegir otro avisa; sin rol Técnico no hay desplegable', async () => {
    const { onCambiarPapel } = montar()
    const combo = within(fila('Persona A')).getByRole('combobox', { name: 'Papel en estadísticas de Persona A' })
    expect(combo).toHaveDisplayValue('Reparación')
    await userEvent.selectOptions(combo, 'Posventa')
    expect(onCambiarPapel).toHaveBeenCalledWith(usuarios[0], 'POSVENTA')
    const c = within(fila('Persona C'))
    expect(c.getByText('sin rol Técnico')).toBeInTheDocument()
    expect(c.queryByRole('combobox')).not.toBeInTheDocument()
  })
  it('Nombre, Usuario, Roles, Estado y una de acciones sin cabecera', () => {
    const { container } = montar()
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Nombre', 'Usuario', 'Roles', 'Papel en estadísticas', 'Estado', ''])
    const cols = container.querySelectorAll('col')
    expect(cols[0]).toHaveStyle({ width: '160px' })
    expect(cols[1]).toHaveStyle({ width: '130px' })
    expect(cols[2]).toHaveStyle({ width: '170px' })
    expect(cols[3]).toHaveStyle({ width: '150px' })
    expect(cols[4]).toHaveStyle({ width: '90px' })
  })
  it('con ajuste "ultima" (el de la página) la de acciones absorbe el sobrante (FLEX_LAST_COLUMN) con los iconos centrados', () => {
    const { container } = render(<DataTable columns={columnasUsuarios({ onCambiarRoles: vi.fn(), onHorario: vi.fn(), onCambiarPapel: vi.fn(), onToggle: vi.fn(), onEliminar: vi.fn(), onRestablecer: vi.fn() })} data={usuarios}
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
  it('reloj «Horario» solo en técnicos, y la etiqueta de su horario propio debajo del nombre', async () => {
    const { onHorario } = montar()
    expect(within(fila('Persona A')).getByText('L–V 8:30–14:30')).toBeInTheDocument()
    expect(within(fila('Persona A')).getByTitle('Horario propio desde el 01/09/2026: 30 h a la semana')).toBeInTheDocument()
    expect(within(fila('Persona B')).queryByText(/8:30/)).toBeNull()
    expect(within(fila('Persona C')).queryByRole('button', { name: 'Horario' })).toBeNull()
    await userEvent.click(within(fila('Persona B')).getByRole('button', { name: 'Horario' }))
    expect(onHorario).toHaveBeenCalledWith(expect.objectContaining({ idUsu: 12 }))
  })
})
