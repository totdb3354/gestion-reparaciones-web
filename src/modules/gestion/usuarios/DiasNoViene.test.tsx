import { QueryClientProvider } from '@tanstack/react-query'
import { render as renderRTL, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalendarioAusencias, UsuarioVista } from '@/shared/api/client'
import { crearQueryClient } from '@/shared/api/queryClient'
import { server } from '@/test/server'
import { DiasNoViene } from './DiasNoViene'

const TEC: UsuarioVista = {
  idUsu: 5, nombre: 'Técnico A', nombreUsuario: 'tec-a', roles: ['TECNICO'], activo: true, idTec: 21, esGlass: false,
  esEstadistica: true, papelEstadistica: 'TALLER', horarioDesde: null, horarioDias: null, ausenteHoy: false, ausenciaDesde: null, ausenciaHasta: null,
}
const FINES_DE_SEMANA_DIC = ['05', '06', '12', '13', '19', '20', '26', '27'].map((d) => `2026-12-${d}`)
const DICIEMBRE: CalendarioAusencias = {
  ausencias: ['2026-12-10'],
  trabajados: [{ fecha: '2026-12-17', primera: '9:15' }],
  festivos: ['2026-12-25'],
  sinHorario: FINES_DE_SEMANA_DIC,
  tramos: [{ desde: '2026-12-10', hasta: '2026-12-10', dias: 1 }],
  desdeHoy: 0,
}
const VACIO: CalendarioAusencias = { ausencias: [], trabajados: [], festivos: [], sinHorario: [], tramos: [], desdeHoy: 0 }

let cuerpo: unknown
let pedidos: string[]
let respuestaPut: () => Response

beforeEach(() => {
  cuerpo = undefined
  pedidos = []
  respuestaPut = () => new HttpResponse(null, { status: 204 })
  server.use(
    http.get('*/api/usuarios/5/ausencias', ({ request }) => {
      const desde = new URL(request.url).searchParams.get('desde')!
      pedidos.push(`${desde}..${new URL(request.url).searchParams.get('hasta')}`)
      return HttpResponse.json(desde.startsWith('2026-12') ? DICIEMBRE : VACIO)
    }),
    http.put('*/api/usuarios/5/ausencias', async ({ request }) => {
      cuerpo = await request.json()
      return respuestaPut()
    }),
  )
})

function render(onPendiente = vi.fn()) {
  const qc = crearQueryClient({ retry: false })
  renderRTL(<QueryClientProvider client={qc}><DiasNoViene usuario={TEC} hoy="2026-12-18" onPendiente={onPendiente} /></QueryClientProvider>)
  return { onPendiente }
}

/** Días que no viene (carga por puntos, spec 2026-12-17 §17; prototipo 2026-12-18-ausencias-prototipo.html, sin el rango
 *  con Mayúsculas ni los campos «desde/hasta»: se marca día a día). Hoy es el viernes 18/12/2026. */
describe('DiasNoViene', () => {
  it('marca días uno a uno, enseña lo pendiente y guarda con Guardar', async () => {
    const user = userEvent.setup()
    render()
    await user.click(await screen.findByRole('button', { name: /22 de diciembre/ }))
    await user.click(screen.getByRole('button', { name: /23 de diciembre/ }))
    await user.click(screen.getByRole('button', { name: /10 de diciembre/ }))   // estaba marcado: quitar
    expect(screen.getByText('marcar 2 días · quitar 1')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(cuerpo).toEqual({ marcar: ['2026-12-22', '2026-12-23'], quitar: ['2026-12-10'] }))
    expect(await screen.findByText('Guardado. El panel y el reparto de glass ya lo tienen en cuenta.')).toBeInTheDocument()
  })

  it('Descartar deshace lo no guardado', async () => {
    const user = userEvent.setup()
    render()
    await user.click(await screen.findByRole('button', { name: /22 de diciembre/ }))
    await user.click(screen.getByRole('button', { name: 'Descartar' }))
    expect(screen.getByText('Sin cambios')).toBeInTheDocument()
  })

  it('los festivos y los días sin horario no se pueden pulsar', async () => {
    render()
    expect(await screen.findByRole('button', { name: /25 de diciembre/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /19 de diciembre/ })).toBeDisabled()
  })

  it('un día con trabajo avisa y no se marca', async () => {
    const user = userEvent.setup()
    render()
    await user.click(await screen.findByRole('button', { name: /17 de diciembre/ }))
    expect(screen.getByRole('alert')).toHaveTextContent('Ya ha registrado una reparación el 17/12 a las 9:15: ese día sí vino.')
    expect(screen.getByText('Sin cambios')).toBeInTheDocument()
  })

  it('«Hoy no viene» guarda hoy al momento', async () => {
    const user = userEvent.setup()
    render()
    await user.click(await screen.findByRole('button', { name: 'Hoy no viene' }))
    await waitFor(() => expect(cuerpo).toEqual({ marcar: ['2026-12-18'], quitar: [] }))
    expect(await screen.findByText('Técnico A no viene hoy: sale del reparto de glass y en el panel como «Ausente».')).toBeInTheDocument()
  })

  describe('mientras recarga el calendario después de guardar', () => {
    let abrir: () => void
    let recargas: number

    beforeEach(() => {
      recargas = 0
      let guardadoEnServidor = false
      const puerta = new Promise<void>((r) => { abrir = r })
      server.use(
        http.get('*/api/usuarios/5/ausencias', async () => {
          if (!guardadoEnServidor) return HttpResponse.json(DICIEMBRE)
          recargas++
          await puerta
          return HttpResponse.json({ ...DICIEMBRE, ausencias: ['2026-12-10', '2026-12-18', '2026-12-22'] })
        }),
        http.put('*/api/usuarios/5/ausencias', () => {
          guardadoEnServidor = true
          return new HttpResponse(null, { status: 204 })
        }),
      )
    })

    it('lo guardado no sale sin marcar', async () => {
      const user = userEvent.setup()
      render()
      await user.click(await screen.findByRole('button', { name: /22 de diciembre/ }))
      await user.click(screen.getByRole('button', { name: 'Guardar' }))
      await waitFor(() => expect(recargas).toBeGreaterThan(0))
      expect(screen.getByRole('button', { name: '22 de diciembre, no viene (sin guardar)' })).toBeInTheDocument()
      expect(screen.queryByText('Guardado. El panel y el reparto de glass ya lo tienen en cuenta.')).not.toBeInTheDocument()
      abrir()
      expect(await screen.findByRole('button', { name: '22 de diciembre, no viene' })).toBeInTheDocument()
      expect(screen.getByText('Guardado. El panel y el reparto de glass ya lo tienen en cuenta.')).toBeInTheDocument()
    })

    it('«Hoy no viene» no se puede volver a pulsar', async () => {
      const user = userEvent.setup()
      render()
      await user.click(await screen.findByRole('button', { name: 'Hoy no viene' }))
      await waitFor(() => expect(recargas).toBeGreaterThan(0))
      expect(screen.getByRole('button', { name: 'Hoy no viene' })).toBeDisabled()
      abrir()
      expect(await screen.findByText('Técnico A no viene hoy: sale del reparto de glass y en el panel como «Ausente».')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Hoy no viene' })).toBeDisabled()
    })
  })

  it('el error del servidor sale en la línea roja', async () => {
    const user = userEvent.setup()
    respuestaPut = () => HttpResponse.json({ message: 'El 22/12 es festivo.' }, { status: 422 })
    render()
    await user.click(await screen.findByRole('button', { name: /22 de diciembre/ }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('El 22/12 es festivo.'))
    // Lo pendiente se queda para corregirlo o descartarlo.
    expect(screen.getByText('marcar 1 día')).toBeInTheDocument()
  })

  // ── Más allá del brief ──────────────────────────────────────────────────────────────────────────────────────────────

  it('cada día dice su estado: no viene, trabajó, festivo, sin horario; los fines de semana sin texto', async () => {
    render()
    const diez = await screen.findByRole('button', { name: '10 de diciembre, no viene' })
    expect(diez).toHaveTextContent('no viene')
    expect(diez).toHaveClass('bg-[#fde4d3]', 'border-[#f4b48c]', 'text-[#9a3412]')
    expect(screen.getByRole('button', { name: '17 de diciembre, trabajó a las 9:15' })).toHaveTextContent('● 9:15')
    expect(screen.getByRole('button', { name: '25 de diciembre, festivo' })).toHaveTextContent('festivo')
    expect(screen.getByRole('button', { name: '19 de diciembre, sin horario' })).toHaveTextContent(/^19$/)
    expect(screen.getByRole('button', { name: /^18 de diciembre, hoy/ })).toHaveClass('outline-2')
  })

  it('lo pendiente lleva borde discontinuo y «no viene» o «quitar»', async () => {
    const user = userEvent.setup()
    render()
    await user.click(await screen.findByRole('button', { name: /22 de diciembre/ }))
    await user.click(screen.getByRole('button', { name: /10 de diciembre/ }))
    const marcar = screen.getByRole('button', { name: '22 de diciembre, no viene (sin guardar)' })
    expect(marcar).toHaveClass('border-dashed')
    expect(marcar).toHaveTextContent('no viene')
    const quitar = screen.getByRole('button', { name: '10 de diciembre, quitar (sin guardar)' })
    expect(quitar).toHaveClass('border-dashed', 'line-through')
    expect(quitar).toHaveTextContent('quitar')
    // Volver a pulsar lo deja como estaba.
    await user.click(marcar)
    expect(screen.getByText('quitar 1')).toBeInTheDocument()
  })

  it('avisa a la ventana de si hay algo sin guardar', async () => {
    const user = userEvent.setup()
    const { onPendiente } = render()
    await user.click(await screen.findByRole('button', { name: /22 de diciembre/ }))
    expect(onPendiente).toHaveBeenLastCalledWith(true)
    await user.click(screen.getByRole('button', { name: 'Descartar' }))
    expect(onPendiente).toHaveBeenLastCalledWith(false)
  })

  it('el mes se cambia con ‹ y ›, pide su rango y lo pendiente se queda', async () => {
    const user = userEvent.setup()
    render()
    expect(await screen.findByText('diciembre de 2026')).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: /22 de diciembre/ }))
    await user.click(screen.getByRole('button', { name: 'Mes siguiente' }))
    expect(screen.getByText('enero de 2027')).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: /^5 de enero/ }))
    expect(screen.getByText('marcar 2 días')).toBeInTheDocument()
    expect(pedidos).toContain('2027-01-01..2027-01-31')
    await user.click(screen.getByRole('button', { name: 'Mes anterior' }))
    expect(await screen.findByRole('button', { name: '22 de diciembre, no viene (sin guardar)' })).toBeInTheDocument()
  })

  it('«Días marcados»: los tramos con sus días; «Ninguno» si no hay', async () => {
    render()
    const lista = await screen.findByRole('list', { name: 'Días marcados' })
    expect(within(lista).getByRole('listitem')).toHaveTextContent('10/12 · 1 día · pasado')
  })

  it('«Hoy no viene» desactivado con el motivo cuando hoy ya está marcado', async () => {
    server.use(http.get('*/api/usuarios/5/ausencias', () => HttpResponse.json({ ...DICIEMBRE, ausencias: ['2026-12-18'] })))
    render()
    expect(await screen.findByText('Hoy no viene. Para quitarlo, pulsa el 18 y guarda.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hoy no viene' })).toBeDisabled()
  })

  it('no hay rango con Mayúsculas ni campos «desde/hasta»: se marca día a día', async () => {
    const user = userEvent.setup()
    render()
    await user.click(await screen.findByRole('button', { name: /21 de diciembre/ }))
    await user.keyboard('{Shift>}')
    await user.click(screen.getByRole('button', { name: /23 de diciembre/ }))
    await user.keyboard('{/Shift}')
    expect(screen.getByText('marcar 2 días')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /22 de diciembre/ })).toHaveAccessibleName('22 de diciembre')
    expect(document.querySelector('input')).toBeNull()
  })
})
