import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { simularMovil } from '@/test/movil'
import { renderConProviders, SESION_SUPER, SESION_TEC } from '@/test/render'
import { server } from '@/test/server'
import { fichaMovil, resumen, tecnico } from '../test/fabrica'
import { AvisoBreveHost } from '@/shared/ui/AvisoBreve'
import { copiarAlPortapapeles } from '@/shared/ui/copiar'
import { ImeiDetallePage } from './ImeiDetallePage'

vi.mock('@/shared/ui/copiar', () => ({ copiarAlPortapapeles: vi.fn(async () => {}) }))

const A = '351900000000041'
const reps = [resumen({ idRep: 'R20260910_1', imei: A, modelo: '16', idTec: 6, nombreTecnico: 'tecnico_b', nombreTecnicoAsigna: 'Técnico M', fechaAsig: '2026-09-10T10:00:00',
  fechaFin: '2026-09-11T10:00:00', tipoComponente: 'lcdi16negra', esIncidencia: true, incidencia: 'no enciende', observaciones: 'Pantalla con rayas' })]
const glass = [resumen({ idRep: 'G20260912_1', imei: A, modelo: '16', idTec: 5, nombreTecnico: 'tecnico_i', fechaAsig: '2026-09-12T10:00:00', fechaFin: '2026-09-12T11:00:00',
  tipoComponente: 'glassi16', esReutilizado: true, idRepAnterior: 'R20260910_1' })]
const pulidos = [resumen({ idRep: 'P20260913_1', imei: A, modelo: '16', idTec: 5, nombreTecnico: 'tecnico_i', fechaAsig: '2026-09-13T10:00:00', fechaFin: '2026-09-13T11:00:00',
  idRepAnterior: 'AP20260913_1' })]
const TECNICOS = [tecnico({ idTec: 5, nombre: 'tecnico_i' }), tecnico({ idTec: 6, nombre: 'tecnico_b' })]

beforeEach(() => {
  simularMovil()
  server.use(
    http.get('*/api/reparaciones/historial', () => HttpResponse.json(reps)),
    http.get('*/api/glass/historial', () => HttpResponse.json(glass)),
    http.get('*/api/pulidos/historial', () => HttpResponse.json(pulidos)),
    http.get('*/api/tecnicos', () => HttpResponse.json(TECNICOS)),
    http.get('*/api/tecnicos/activos', () => HttpResponse.json(TECNICOS)),
    http.get('*/api/stock-telefonos/:imei', () => HttpResponse.json(fichaMovil({ imeiSn: A }))),
    http.get('*/api/stock-telefonos/:imei/rastro', () => HttpResponse.json([])),
  )
})
afterEach(() => vi.unstubAllGlobals())

const abrir = (sesion = SESION_SUPER) => renderConProviders(<><ImeiDetallePage /><AvisoBreveHost /></>, { sesion, ruta: `/reparaciones/imeis/${A}`, patron: '/reparaciones/imeis/:imei' })
const opcionesDe = async (idRep: string) => {
  await userEvent.click(within(screen.getByRole('article', { name: `Trabajo ${idRep}` })).getByRole('button', { name: 'Más acciones' }))
  return within(await screen.findByRole('dialog', { name: idRep })).getAllByRole('button').map((b) => b.textContent)
}

describe('El detalle del IMEI en el móvil', () => {
  it('sin título ni tabla: «← Volver», los trabajos, la ficha y los trabajos en tarjetas en su orden', async () => {
    abrir()
    const r = await screen.findByRole('article', { name: 'Trabajo R20260910_1' })
    expect(screen.queryByRole('heading', { name: 'Agrupado por IMEI' })).not.toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '← Volver' })).toBeInTheDocument()
    expect(screen.getByText('3 trabajos')).toBeInTheDocument()
    expect(await screen.findByRole('region', { name: 'Ficha de NSYS' })).toBeInTheDocument()
    expect(screen.getAllByRole('article', { name: /^Trabajo / }).map((a) => a.getAttribute('aria-label')))
      .toEqual(['Trabajo R20260910_1', 'Trabajo G20260912_1', 'Trabajo P20260913_1'])
    expect(r).toHaveClass('border-l-fila-incidencia-brd')
    for (const texto of ['lcdi16negra', 'Pantalla con rayas', 'Asignó: Técnico M', 'no enciende']) expect(r).toHaveTextContent(texto)
    expect(screen.getByRole('article', { name: 'Trabajo G20260912_1' })).toHaveTextContent('Reutilizado')
    expect(screen.getByRole('article', { name: 'Trabajo P20260913_1' })).not.toHaveTextContent('Anterior')
  })

  it('«Anterior: R…» lleva a esa tarjeta', async () => {
    abrir()
    await userEvent.click(await screen.findByRole('button', { name: 'Anterior: R20260910_1' }))
    expect(screen.getByRole('article', { name: 'Trabajo R20260910_1' })).toHaveClass('ring-2')
  })

  it('«⋯» abre la hoja con las mismas opciones que el clic derecho, y «Copiar Id»', async () => {
    abrir()
    await screen.findByRole('article', { name: 'Trabajo R20260910_1' })
    expect(await opcionesDe('R20260910_1')).toEqual(['Editar', 'Borrar', 'Corregir cliente', 'Cancelar incidencia', 'Copiar Id', 'Cancelar'])
  })

  it('un pulido no se edita; el técnico solo puede copiar el Id', async () => {
    abrir()
    await screen.findByRole('article', { name: 'Trabajo P20260913_1' })
    expect(await opcionesDe('P20260913_1')).toEqual(['Borrar', 'Corregir cliente', 'Añadir incidencia', 'Copiar Id', 'Cancelar'])
  })

  it('técnico: «Copiar Id» y nada más', async () => {
    abrir(SESION_TEC)
    await screen.findByRole('article', { name: 'Trabajo R20260910_1' })
    expect(await opcionesDe('R20260910_1')).toEqual(['Copiar Id', 'Cancelar'])
  })

  it('«Copiar Id» de la hoja copia el Id y lo avisa', async () => {
    abrir()
    await screen.findByRole('article', { name: 'Trabajo R20260910_1' })
    await opcionesDe('R20260910_1')
    await userEvent.click(screen.getByRole('button', { name: 'Copiar Id' }))
    expect(copiarAlPortapapeles).toHaveBeenCalledWith('R20260910_1')
    expect(await screen.findByTestId('aviso-breve')).toHaveTextContent('Id R20260910_1 copiado')
  })

  it('incidencia abierta o resuelta: «Reparador:» en un div junto al nombre y el botón de la incidencia con 44 px', async () => {
    server.use(http.get('*/api/reparaciones/historial', () => HttpResponse.json([
      ...reps, resumen({ idRep: 'R20260914_1', imei: A, modelo: '16', idTec: 6, nombreTecnico: 'tecnico_b', fechaAsig: '2026-09-14T10:00:00',
        tipoComponente: 'lcdi16negra', esIncidencia: true, esResuelto: true, incidencia: 'arreglada' })])))
    abrir()
    for (const id of ['R20260910_1', 'R20260914_1']) {
      const t = await screen.findByRole('article', { name: `Trabajo ${id}` })
      expect(t.querySelector('p div')).toBeNull()
      expect(within(t).getByTestId('incidencia-tarjeta')).toHaveClass('[&_button]:min-h-11', '[&>div]:m-0')
      expect(within(within(t).getByTestId('incidencia-tarjeta')).getByRole('button')).toBeInTheDocument()
    }
  })
})
