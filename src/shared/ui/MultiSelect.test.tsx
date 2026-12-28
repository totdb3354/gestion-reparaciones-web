import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { MultiSelect, textoMultiSelect } from './MultiSelect'

describe('textoMultiSelect (calco de actualizarTextoFiltro)', () => {
  it('vacío, uno y varios', () => {
    expect(textoMultiSelect([], 'Cliente', (n) => `${n} clientes`)).toBe('Cliente')
    expect(textoMultiSelect(['WEB'], 'Cliente', (n) => `${n} clientes`)).toBe('WEB')
    expect(textoMultiSelect(['WEB', 'OTRO'], 'Cliente', (n) => `${n} clientes`)).toBe('2 clientes')
  })
})

function Demo({ textoVacio = 'Cliente' }: { textoVacio?: string }) {
  const [sel, setSel] = useState<Set<string>>(new Set())
  return (
    <MultiSelect
      opciones={[{ n: 'WEB' }, { n: 'OTRO' }]}
      clave={(o) => o.n}
      etiqueta={(o) => o.n}
      seleccion={sel}
      onChange={setSel}
      textoVacio={textoVacio}
      textoPlural={(k) => `${k} clientes`}
    />
  )
}

describe('MultiSelect', () => {
  it('con separadorAntes pinta una línea horizontal antes de esa opción', async () => {
    render(<MultiSelect opciones={['OK', 'Bajo', 'Auto', 'Manual']} clave={(o) => o} etiqueta={(o) => o} seleccion={new Set()} onChange={vi.fn()}
      textoVacio="Estado" textoPlural={(n) => `${n} estados`} separadorAntes="Auto" />)
    await userEvent.click(screen.getByRole('button', { name: 'Estado' }))
    const separador = screen.getByRole('separator')
    expect(separador.previousElementSibling).toHaveTextContent('Bajo')
    expect(separador.nextElementSibling).toHaveTextContent('Auto')
  })
  it('marca y desmarca con checkboxes y actualiza la etiqueta', async () => {
    render(<Demo />)
    await userEvent.click(screen.getByRole('button', { name: 'Cliente' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'WEB' }))
    expect(screen.getByRole('button', { name: 'WEB' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'OTRO' }))
    expect(screen.getByRole('button', { name: '2 clientes' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'WEB' }))
    expect(screen.getByRole('button', { name: 'OTRO' })).toBeInTheDocument()
  })

  it('es la píldora navy de los filtros del JavaFX, con flecha que no cambia el nombre accesible', async () => {
    render(<Demo />)
    const boton = screen.getByRole('button', { name: 'Cliente' })
    expect(boton).toHaveClass('rounded-3xl', 'bg-azul-noche', 'text-texto-nav-activo', 'font-bold')
    // la flecha ▾ es decorativa: si contase para el nombre accesible, los tests (y los lectores de
    // pantalla) verían "Cliente" mezclado con el icono
    expect(boton.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    await userEvent.click(boton)
    expect(screen.getByRole('checkbox', { name: 'WEB' }).closest('[data-slot="popover-content"]')).toHaveClass('border-fila-sep', 'bg-superficie')
  })

  it('con varias instancias en la misma página, marcar una opción solo afecta a la instancia clicada', async () => {
    render(
      <>
        <Demo textoVacio="Cliente" />
        <Demo textoVacio="Proveedor" />
      </>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Proveedor' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'WEB' }))
    expect(screen.getByRole('button', { name: 'Cliente' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'WEB' })).toBeInTheDocument()
  })

  it('avisa con onOpenChange al abrir y al cerrar', async () => {
    const abierta = vi.fn()
    render(
      <MultiSelect opciones={[{ n: 'WEB' }]} clave={(o) => o.n} etiqueta={(o) => o.n} seleccion={new Set()} onChange={() => {}}
        textoVacio="Cliente" textoPlural={(k) => `${k} clientes`} onOpenChange={abierta} />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Cliente' }))
    expect(abierta).toHaveBeenLastCalledWith(true)
    await userEvent.keyboard('{Escape}')
    expect(abierta).toHaveBeenLastCalledWith(false)
  })

  it('con textoTodas y todas marcadas muestra "Todas"; con una marcada muestra su etiqueta, no su clave', async () => {
    const opciones = [{ id: 1, nombre: 'Técnico A' }, { id: 2, nombre: 'Técnico F' }]
    const { rerender } = render(<MultiSelect opciones={opciones} clave={(o) => String(o.id)} etiqueta={(o) => o.nombre} seleccion={new Set(['2'])} onChange={() => {}} textoVacio="Técnico" textoPlural={(n) => `${n} técnicos`} textoTodas="Todas" />)
    expect(screen.getByRole('button', { name: 'Técnico F' })).toBeInTheDocument()
    rerender(<MultiSelect opciones={opciones} clave={(o) => String(o.id)} etiqueta={(o) => o.nombre} seleccion={new Set(['1', '2'])} onChange={() => {}} textoVacio="Técnico" textoPlural={(n) => `${n} técnicos`} textoTodas="Todas" />)
    expect(screen.getByRole('button', { name: 'Todas' })).toBeInTheDocument()
    rerender(<MultiSelect opciones={opciones} clave={(o) => String(o.id)} etiqueta={(o) => o.nombre} seleccion={new Set(['1', '2'])} onChange={() => {}} textoVacio="Técnico" textoPlural={(n) => `${n} técnicos`} />)
    expect(screen.getByRole('button', { name: '2 técnicos' })).toBeInTheDocument()
  })

  it('texto fijo, etiqueta accesible y «Todos» arriba que marca todas', async () => {
    const onChange = vi.fn()
    render(<MultiSelect opciones={['12', '13', '14']} clave={(o) => o} etiqueta={(o) => `iPhone ${o}`} seleccion={new Set(['12'])} onChange={onChange}
      textoVacio="No lo vende" textoPlural={(n) => `${n} modelos`} texto="Seleccionados 1 de 3" opcionTodas="Todos los modelos" etiquetaAccesible="Modelos de Batería" />)
    const boton = screen.getByRole('button', { name: 'Modelos de Batería' })
    expect(boton).toHaveTextContent('Seleccionados 1 de 3')
    await userEvent.click(boton)
    const todos = screen.getByRole('checkbox', { name: 'Todos los modelos' })
    expect(todos).not.toBeChecked()
    expect(screen.getByRole('separator').previousElementSibling).toHaveTextContent('Todos los modelos')
    await userEvent.click(todos)
    expect(onChange).toHaveBeenCalledWith(new Set(['12', '13', '14']))
  })

  it('«Todos» sale marcado con todas marcadas', async () => {
    render(<MultiSelect opciones={['12', '13']} clave={(o) => o} etiqueta={(o) => o} seleccion={new Set(['12', '13'])} onChange={vi.fn()}
      textoVacio="x" textoPlural={(n) => `${n}`} opcionTodas="Todos los modelos" />)
    await userEvent.click(screen.getByRole('button'))
    expect(screen.getByRole('checkbox', { name: 'Todos los modelos' })).toBeChecked()
  })

  it('en el móvil, botón, filas y casillas a tamaño de dedo, sin tocar las clases del escritorio (spec 2026-12-28)', async () => {
    render(<MultiSelect opciones={['12', '13']} clave={(o) => o} etiqueta={(o) => o} seleccion={new Set()} onChange={vi.fn()}
      textoVacio="Modelo" textoPlural={(n) => `${n}`} opcionTodas="Todos los modelos" />)
    const boton = screen.getByRole('button', { name: 'Modelo' })
    expect(boton).toHaveClass('h-10', 'text-[12px]', 'max-md:h-11', 'max-md:text-[14px]')
    await userEvent.click(boton)
    const casillas = screen.getAllByRole('checkbox')
    expect(casillas).toHaveLength(3)
    expect(casillas[0].closest('[data-slot="popover-content"]')).toHaveClass(
      'w-56', 'max-h-72', 'p-2', 'max-md:w-auto', 'max-md:min-w-[max(14rem,var(--radix-popover-trigger-width))]',
      'max-md:max-w-[calc(100vw-1rem)]', 'max-md:max-h-[min(24rem,var(--radix-popover-content-available-height))]', 'max-md:p-1')
    for (const casilla of casillas) {
      expect(casilla).toHaveClass('size-4', 'max-md:size-5')
      expect(casilla.closest('label')).toHaveClass('gap-2', 'px-1', 'text-[12px]', 'max-md:min-h-11', 'max-md:gap-3', 'max-md:px-2', 'max-md:text-[14px]',
        'max-md:has-[[data-state=checked]]:bg-seleccion-suave', 'max-md:[label+&]:border-t', 'max-md:[label+&]:border-pill-bg')
    }
  })

  it('deshabilitado no abre y lleva el gris de lo inactivo', async () => {
    render(<MultiSelect opciones={['12']} clave={(o) => o} etiqueta={(o) => o} seleccion={new Set()} onChange={vi.fn()}
      textoVacio="No lo vende" textoPlural={(n) => `${n}`} deshabilitado />)
    const boton = screen.getByRole('button', { name: 'No lo vende' })
    expect(boton).toBeDisabled()
    expect(boton).toHaveClass('disabled:bg-pill-bg', 'disabled:text-texto-sub')
    await userEvent.click(boton)
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })
})
