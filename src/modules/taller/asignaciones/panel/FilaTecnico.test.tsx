import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Dialog, DialogContent, DialogTitle } from '@/shared/ui/dialog'
import { simularMovil } from '@/test/movil'
import { desglose, filaCarga } from '../../test/fabrica'
import { FilaTecnico } from './FilaTecnico'

/** Pasa el ratón por la fila y devuelve la burbuja: Radix pone role="tooltip" en el propio contenido visible (sin
 *  `aria-label` no hay copia oculta para los lectores de pantalla). */
async function burbuja(nombre = 'Técnico A') {
  await userEvent.hover(screen.getByText(nombre))
  return screen.findByRole('tooltip')
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('FilaTecnico con horario propio (1.11.0)', () => {
  it('la burbuja añade la jornada de hoy', async () => {
    render(<FilaTecnico fila={filaCarga({ nombre: 'Técnico 3', horarioPropio: true, horasHoy: 6 })} alcance="total" onElegir={() => {}} />)
    expect(await burbuja('Técnico 3')).toHaveTextContent('Jornada de hoy: 6 h (horario propio)')
  })
  it('el día que no trabaja dice «no trabaja hoy»', () => {
    render(<FilaTecnico fila={filaCarga({ sinJornada: true, horarioPropio: true, horasHoy: 0 })} alcance="total" onElegir={() => {}} />)
    expect(screen.getByText('no trabaja hoy')).toBeInTheDocument()
  })
  it('con puntos: «hechos / 100 %» en gris bajo el ✓, solo en escritorio, y sus líneas en la burbuja', async () => {
    render(<FilaTecnico fila={filaCarga({ pctHecho: 50, puntosHecho: 9, puntosPendiente: 3, puntosCien: 18, usaMediana: false })} alcance="total" onElegir={() => {}} />)
    const t = screen.getByText('9,0 / 18,0')
    expect(t).toHaveClass('max-md:hidden')
    expect(await burbuja()).toHaveTextContent('Puntos: 9,0 hechos + 3,0 estimados')
  })
  it('sin puntos no sale la cifra y la columna sigue en 58 px', () => {
    const { container } = render(<FilaTecnico fila={filaCarga({ pctHecho: 50 })} alcance="total" onElegir={() => {}} />)
    expect(screen.queryByText(/ \/ /)).toBeNull()
    expect(container.querySelector('.w-\\[58px\\]')).not.toBeNull()
  })
  it('sin onElegir la fila no se pulsa (RENDIMIENTO sin LOGISTICA) y la burbuja no dice «Click»', async () => {
    render(<FilaTecnico fila={filaCarga()} alcance="total" />)
    expect(screen.queryByRole('button')).toBeNull()
    const b = await burbuja()
    expect(b).toHaveTextContent('Hecho hoy')
    expect(b).not.toHaveTextContent('Click')
  })
})

describe('FilaTecnico con la salida del día (1.20.0)', () => {
  it('con onSalida sale el reloj aparte; pulsar la fila sigue eligiendo y el reloj no', async () => {
    const onElegir = vi.fn(), onSalida = vi.fn()
    render(<FilaTecnico fila={filaCarga({ nombre: 'Técnico 2' })} alcance="total" onElegir={onElegir} onSalida={onSalida} />)
    const reloj = screen.getByRole('button', { name: 'Salida de hoy de Técnico 2' })
    expect(reloj.parentElement?.closest('button')).toBeNull()
    await userEvent.click(reloj)
    expect(onSalida).toHaveBeenCalledTimes(1)
    expect(onElegir).not.toHaveBeenCalled()
    await userEvent.click(screen.getByText('Técnico 2'))
    expect(onElegir).toHaveBeenCalledTimes(1)
    expect(onSalida).toHaveBeenCalledTimes(1)
  })

  it('el reloj mide 44 px en el móvil', () => {
    render(<FilaTecnico fila={filaCarga()} alcance="total" onSalida={vi.fn()} />)
    expect(screen.getByRole('button', { name: /Salida de hoy/ })).toHaveClass('size-6', 'max-md:size-11')
  })

  it('sin reloj si no viene o no trabaja hoy, aunque haya onSalida', () => {
    const { rerender } = render(<FilaTecnico fila={filaCarga({ ausente: true })} alcance="total" onSalida={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /Salida de hoy/ })).toBeNull()
    rerender(<FilaTecnico fila={filaCarga({ sinJornada: true, horasHoy: 0 })} alcance="total" onSalida={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /Salida de hoy/ })).toBeNull()
  })

  it('con salida de hoy, «hasta 18:00» bajo el nombre (también sin onSalida)', () => {
    render(<FilaTecnico fila={filaCarga({ nombre: 'Técnico 2', salidaHoy: '18:00', salidaHoyPor: 'Responsable' })} alcance="total" />)
    expect(screen.getByText('hasta 18:00')).toBeInTheDocument()
  })

  it('sin onSalida y sin salida de hoy, la fila es la de siempre: un solo botón, con el nombre suelto', () => {
    const { container } = render(<FilaTecnico fila={filaCarga({ nombre: 'Técnico 2' })} alcance="total" onElegir={vi.fn()} />)
    const boton = screen.getByRole('button')
    expect(container.firstElementChild).toBe(boton)
    expect(container.childElementCount).toBe(1)
    expect(boton.firstElementChild?.outerHTML).toBe('<span class="w-[100px] shrink-0 truncate text-[13px] font-bold text-azul-medio">Técnico 2</span>')
    expect(screen.queryByText(/^hasta/)).toBeNull()
  })
})

describe('burbuja de la fila (1.20.0)', () => {
  it('cabecera con el alcance, hecho hoy por pieza o tarea y pendiente por tipo; la fila ya no lleva title', async () => {
    const fila = filaCarga({
      pctHecho: 37, pctPendiente: 28, pendiente: desglose({ normales: 2, enEsperaPieza: 1 }),
      hechoPorTarea: [
        { tarea: 'Batería', cantidad: 3, detalle: null },
        { tarea: 'Chasis', cantidad: 4, detalle: null },
        { tarea: 'Otro', cantidad: 1, detalle: 'altavoz' },
      ],
    })
    render(<FilaTecnico fila={fila} alcance="total" onElegir={() => {}} />)
    expect(screen.getByRole('button')).not.toHaveAttribute('title')
    const b = await burbuja()
    expect(b).toHaveTextContent('Técnico A')
    expect(b).toHaveTextContent('Total 65 % · 37 % hecho')
    expect(b).toHaveTextContent(/Hecho hoy\s*3\s*Batería\s*4\s*Chasis\s*1\s*Otro · altavoz\s*Pendiente\s*2\s*normales\s*1\s*en espera de pieza/)
    expect(b).toHaveTextContent('Click: ver sus asignaciones')
  })

  it('no coge el puntero (ni su envoltorio): con el panel a la izquierda sale encima del reloj', async () => {
    render(<FilaTecnico fila={filaCarga()} alcance="total" onSalida={vi.fn()} />)
    // El estilo y la clase; que el clic llega al reloj, en tests/local/carga-puntos-visual.spec.ts.
    const b = await burbuja()
    expect(b).toHaveStyle({ pointerEvents: 'none' })
    expect(b).toHaveClass('[[data-radix-popper-content-wrapper]:has(>&)]:pointer-events-none')
  })

  it('tampoco coge el puntero con otra ventana abierta (Radix le pone entonces `pointer-events: auto`)', async () => {
    render(
      <>
        <Dialog open>
          <DialogContent aria-describedby={undefined}><DialogTitle>Asignar trabajos</DialogTitle></DialogContent>
        </Dialog>
        {/* Como el panel, que sigue cogiendo el puntero con una ventana abierta. */}
        <div style={{ pointerEvents: 'auto' }}><FilaTecnico fila={filaCarga()} alcance="total" onSalida={vi.fn()} /></div>
      </>,
    )
    expect(document.body).toHaveStyle({ pointerEvents: 'none' })
    expect(await burbuja()).toHaveStyle({ pointerEvents: 'none' })
  })

  it('vacíos: «nada todavía» y «nada asignado»; sin recuentos del servidor, «no se pudo contar ahora»', async () => {
    const { unmount } = render(<FilaTecnico fila={filaCarga()} alcance="pedidos" />)
    const vacia = await burbuja()
    expect(vacia).toHaveTextContent('Pedidos 0 % · 0 % hecho')
    expect(vacia).toHaveTextContent('nada todavía')
    expect(vacia).toHaveTextContent('nada asignado')
    unmount()
    render(<FilaTecnico fila={filaCarga({ hechoPorTarea: null })} alcance="total" />)
    const sinContar = await burbuja()
    expect(sinContar).toHaveTextContent('no se pudo contar ahora')
    expect(sinContar).not.toHaveTextContent('nada todavía')
  })

  it('con un servidor anterior, que no manda hechoPorTarea: «no se pudo contar ahora», no «nada todavía»', async () => {
    render(<FilaTecnico fila={filaCarga({ hechoPorTarea: undefined as unknown as null })} alcance="total" />)
    const b = await burbuja()
    expect(b).toHaveTextContent('no se pudo contar ahora')
    expect(b).not.toHaveTextContent('nada todavía')
  })

  /** Da el foco a la fila por código, con `:focus-visible` a mano (jsdom no distingue el foco de teclado). */
  function enfocar(conTeclado: boolean) {
    render(<FilaTecnico fila={filaCarga()} alcance="total" onElegir={() => {}} />)
    const boton = screen.getByRole('button')
    const matches = vi.spyOn(boton, 'matches')
      .mockImplementation((sel) => (sel === ':focus-visible' ? conTeclado : Element.prototype.matches.call(boton, sel)))
    act(() => boton.focus())
    expect(boton).toHaveFocus()
    return matches
  }

  it('el foco de teclado abre la burbuja', async () => {
    const matches = enfocar(true)
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Hecho hoy')
    expect(matches).toHaveBeenCalledWith(':focus-visible')   // se abre por la regla, no por falta de ella
  })

  it('el foco que no es de teclado (el que devuelve una ventana al cerrarse) no la abre', async () => {
    const matches = enfocar(false)
    await act(() => new Promise((r) => setTimeout(r, 600)))
    expect(screen.queryByRole('tooltip')).toBeNull()
    expect(matches).toHaveBeenCalledWith(':focus-visible')
  })

  it('ausente: «no viene hoy» y lo del reparto de glass, sin secciones', async () => {
    render(<FilaTecnico fila={filaCarga({ ausente: true, hechoPorTarea: [{ tarea: 'Batería', cantidad: 1, detalle: null }] })} alcance="total" onElegir={() => {}} />)
    const b = await burbuja()
    expect(b).toHaveTextContent('no viene hoy')
    expect(b).toHaveTextContent('El reparto automático de glass no le da nada hoy.')
    expect(b).toHaveTextContent('Se le puede asignar a mano.')
    expect(b).not.toHaveTextContent('Hecho hoy')
    expect(b).toHaveTextContent('Click: ver sus asignaciones')
  })

  it('sin jornada: lo dice la cabecera, sin secciones', async () => {
    render(<FilaTecnico fila={filaCarga({ sinJornada: true, horarioPropio: true, horasHoy: 0 })} alcance="total" />)
    const b = await burbuja()
    expect(b).toHaveTextContent('no trabaja hoy')
    expect(b).not.toHaveTextContent('Pendiente')
  })

  it('en el móvil no hay burbuja (como antes) y tocar la fila sigue eligiendo', async () => {
    simularMovil()
    const onElegir = vi.fn()
    render(<FilaTecnico fila={filaCarga()} alcance="total" onElegir={onElegir} />)
    const fila = screen.getByRole('button')
    expect(fila).not.toHaveAttribute('title')
    expect(fila).not.toHaveAttribute('data-state')   // sin TooltipTrigger
    await userEvent.click(screen.getByText('Técnico A'))
    expect(onElegir).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('tooltip')).toBeNull()
  })
})
