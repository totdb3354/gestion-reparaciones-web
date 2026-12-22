import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { CampoAutocompletar } from './CampoAutocompletar'

const OPCIONES = [
  { clave: '14', etiqueta: 'iPhone 14' }, { clave: '14pro', etiqueta: 'iPhone 14 Pro' },
  { clave: '14promax', etiqueta: 'iPhone 14 Pro Max' }, { clave: '15', etiqueta: 'iPhone 15' },
]

function Envoltorio({ onElegir = vi.fn(), onTextoCambiado = vi.fn(), inicial = null as string | null }) {
  const [valor, setValor] = useState<string | null>(inicial)
  return <>
    <CampoAutocompletar aria-label="Modelo" placeholder="Escribe modelo..." valor={valor} opciones={OPCIONES}
      onElegir={(c) => { setValor(c); onElegir(c) }} onTextoCambiado={onTextoCambiado} />
    <button>fuera</button>
  </>
}

/** Envoltorio para el caso de "cambio externo": el padre cambia `valor` sin pasar por `onElegir` del propio campo
 *  (p. ej. al resetear el modal o al recibir una predicción de otro sitio). El texto mostrado debe seguirlo. */
function EnvoltorioExterno({ inicial = null as string | null }) {
  const [valor, setValor] = useState<string | null>(inicial)
  return <>
    <CampoAutocompletar aria-label="Modelo" placeholder="Escribe modelo..." valor={valor} opciones={OPCIONES}
      onElegir={setValor} />
    <button onClick={() => setValor('14promax')}>elegir desde fuera</button>
  </>
}

/** Envoltorio del caso de DetalleEntrada: al escribir sobre un modelo ya elegido, el padre lo borra (BORRAR_MODELO)
 *  desde `onTextoCambiado`, así que `valor` pasa a null mientras el usuario teclea. */
function EnvoltorioQueBorra({ inicial = null as string | null }) {
  const [valor, setValor] = useState<string | null>(inicial)
  return <CampoAutocompletar aria-label="Modelo" placeholder="Escribe modelo..." valor={valor} opciones={OPCIONES}
    onElegir={setValor} onTextoCambiado={() => setValor(null)} />
}

describe('CampoAutocompletar', () => {
  it('filtra por "contiene" y elige con clic', async () => {
    const onElegir = vi.fn()
    render(<Envoltorio onElegir={onElegir} />)
    await userEvent.type(screen.getByRole('combobox', { name: 'Modelo' }), '14 pro')
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['iPhone 14 Pro', 'iPhone 14 Pro Max'])
    await userEvent.click(screen.getByRole('option', { name: 'iPhone 14 Pro Max' }))
    expect(onElegir).toHaveBeenCalledWith('14promax')
    expect(screen.getByRole('combobox')).toHaveValue('iPhone 14 Pro Max')
    expect(screen.queryByRole('listbox')).toBeNull()
  })
  it('Enter elige la primera filtrada, pero no con el campo vacío ni con lo ya elegido', async () => {
    const onElegir = vi.fn()
    render(<Envoltorio onElegir={onElegir} inicial="15" />)
    const campo = screen.getByRole('combobox')
    await userEvent.type(campo, '{Enter}')
    expect(onElegir).not.toHaveBeenCalled()
    await userEvent.clear(campo)
    await userEvent.type(campo, '{Enter}')
    expect(onElegir).not.toHaveBeenCalled()
    await userEvent.type(campo, 'pro{Enter}')
    expect(onElegir).toHaveBeenCalledWith('14pro')
  })
  it('al salir: coincidencia exacta decide; si no, restaura', async () => {
    const onElegir = vi.fn()
    render(<Envoltorio onElegir={onElegir} inicial="15" />)
    const campo = screen.getByRole('combobox')
    await userEvent.clear(campo)
    await userEvent.type(campo, 'iphone 14')
    await userEvent.click(screen.getByRole('button', { name: 'fuera' }))
    expect(onElegir).toHaveBeenCalledWith('14')
    await userEvent.clear(campo)
    await userEvent.type(campo, 'iph')
    await userEvent.click(screen.getByRole('button', { name: 'fuera' }))
    expect(campo).toHaveValue('iPhone 14')
  })
  it('avisa cuando el texto deja de coincidir con lo elegido', async () => {
    const onTextoCambiado = vi.fn()
    render(<Envoltorio onTextoCambiado={onTextoCambiado} inicial="15" />)
    await userEvent.type(screen.getByRole('combobox'), 'x')
    expect(onTextoCambiado).toHaveBeenCalledWith('iPhone 15x')
  })
  it('muestra como mucho 6 filas a la vez (alto del popup)', async () => {
    render(<CampoAutocompletar aria-label="C" placeholder="" valor={null} onElegir={vi.fn()}
      opciones={Array.from({ length: 10 }, (_, i) => ({ clave: String(i), etiqueta: `Cliente ${i}` }))} />)
    await userEvent.type(screen.getByRole('combobox'), 'cliente')
    expect(screen.getByRole('listbox')).toHaveStyle({ maxHeight: '180px' })
  })
  it('la lista va en un portal: no queda anidada dentro de un contenedor con scroll propio (C24, tabla de «Nuevo pedido»)', async () => {
    const contenedor = document.createElement('div')
    contenedor.setAttribute('data-testid', 'contenedor-scroll')
    document.body.appendChild(contenedor)
    render(<Envoltorio />, { container: contenedor })
    await userEvent.type(screen.getByRole('combobox', { name: 'Modelo' }), '14')
    const lista = screen.getByRole('listbox')
    expect(contenedor.contains(lista)).toBe(false)
    expect(document.body.contains(lista)).toBe(true)
  })
  it('sigue el valor cuando el padre lo cambia desde fuera (sin pasar por onElegir del propio campo)', async () => {
    render(<EnvoltorioExterno inicial="14" />)
    const campo = screen.getByRole('combobox')
    expect(campo).toHaveValue('iPhone 14')
    await userEvent.click(screen.getByRole('button', { name: 'elegir desde fuera' }))
    expect(campo).toHaveValue('iPhone 14 Pro Max')
  })
  it('escribir sobre lo elegido conserva el texto aunque el padre borre el valor en onTextoCambiado', async () => {
    render(<EnvoltorioQueBorra inicial="15" />)
    const campo = screen.getByRole('combobox')
    await userEvent.type(campo, 'x')
    expect(campo).toHaveValue('iPhone 15x')
    await userEvent.type(campo, 'y')
    expect(campo).toHaveValue('iPhone 15xy')
  })
  it('por defecto, enfocar o pulsar el campo no abre la lista (solo teclear)', async () => {
    render(<Envoltorio />)
    const campo = screen.getByRole('combobox', { name: 'Modelo' })
    campo.focus()
    await userEvent.click(campo)
    expect(screen.queryByRole('option')).toBeNull()
    expect(campo).toHaveAttribute('aria-expanded', 'false')
  })
  it('con `abrirAlEnfocar`, el foco abre la lista completa sin teclear; elegir la cierra y un clic la reabre', async () => {
    const onElegir = vi.fn()
    render(<>
      <CampoAutocompletar aria-label="Modelo" placeholder="Escribe modelo..." valor={null} opciones={OPCIONES}
        onElegir={onElegir} abrirAlEnfocar />
      <button>fuera</button>
    </>)
    const campo = screen.getByRole('combobox', { name: 'Modelo' })
    await userEvent.tab()
    expect(campo).toHaveFocus()
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(OPCIONES.map((o) => o.etiqueta))
    await userEvent.click(screen.getByRole('option', { name: 'iPhone 15' }))
    expect(onElegir).toHaveBeenCalledWith('15')
    expect(screen.queryByRole('option')).toBeNull()
    await userEvent.click(campo)
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['iPhone 15'])
    await userEvent.tab()
    expect(screen.queryByRole('option')).toBeNull()
  })
  it('con `anchoLista`, la lista tiene ese ancho mínimo; sin él, el ancho del campo', async () => {
    const { unmount } = render(<CampoAutocompletar aria-label="Acción" placeholder="Acción..." valor={null} opciones={OPCIONES}
      onElegir={vi.fn()} anchoLista={250} />)
    await userEvent.type(screen.getByRole('combobox'), 'iphone')
    const contenido = screen.getByRole('listbox').parentElement!
    expect(contenido).toHaveStyle({ minWidth: '250px' })
    expect(contenido).not.toHaveClass('w-[var(--radix-popover-trigger-width)]')
    unmount()
    render(<Envoltorio />)
    await userEvent.type(screen.getByRole('combobox'), 'iphone')
    const porDefecto = screen.getByRole('listbox').parentElement!
    expect(porDefecto).toHaveClass('w-[var(--radix-popover-trigger-width)]')
    expect(porDefecto.style.minWidth).toBe('')
  })
  it('con `anchoLista` la lista también tiene un ancho máximo (un código largo no la ensancha sin límite); sin él, no', async () => {
    const { unmount } = render(<CampoAutocompletar aria-label="Acción" placeholder="Acción..." valor={null} opciones={OPCIONES}
      onElegir={vi.fn()} anchoLista={250} />)
    await userEvent.type(screen.getByRole('combobox'), 'iphone')
    const conAncho = screen.getByRole('listbox').parentElement!
    expect(conAncho).toHaveClass('max-w-[min(480px,calc(100vw-32px))]')
    unmount()
    render(<Envoltorio />)
    await userEvent.type(screen.getByRole('combobox'), 'iphone')
    const sinAncho = screen.getByRole('listbox').parentElement!
    expect(sinAncho).not.toHaveClass('max-w-[min(480px,calc(100vw-32px))]')
  })
  describe('con `textoLibre` (formulario del pedido de venta: SKU y cliente se pueden escribir aunque no estén en la lista)', () => {
    function Libre({ inicial = '', onCambio = vi.fn() }: { inicial?: string; onCambio?: (t: string) => void }) {
      const [valor, setValor] = useState(inicial)
      const poner = (t: string) => { setValor(t); onCambio(t) }
      return <>
        <CampoAutocompletar aria-label="Cliente" placeholder="Cliente" valor={valor} opciones={OPCIONES} textoLibre
          onElegir={poner} onTextoCambiado={poner} />
        <button>fuera</button>
      </>
    }
    it('al salir conserva lo escrito aunque no sea una opción', async () => {
      const onCambio = vi.fn()
      render(<Libre onCambio={onCambio} />)
      const campo = screen.getByRole('combobox', { name: 'Cliente' })
      await userEvent.type(campo, 'Tienda Nueva')
      await userEvent.click(screen.getByRole('button', { name: 'fuera' }))
      expect(campo).toHaveValue('Tienda Nueva')
      expect(onCambio).toHaveBeenLastCalledWith('Tienda Nueva')
    })
    it('enseña el valor del padre aunque no sea una opción', () => {
      render(<Libre inicial="Otro SKU" />)
      expect(screen.getByRole('combobox', { name: 'Cliente' })).toHaveValue('Otro SKU')
    })
    it('al salir, una coincidencia exacta sin distinguir mayúsculas se pasa a la opción (onElegir recibe su etiqueta)', async () => {
      const onCambio = vi.fn()
      render(<Libre onCambio={onCambio} />)
      const campo = screen.getByRole('combobox', { name: 'Cliente' })
      await userEvent.type(campo, 'IPHONE 15')
      await userEvent.click(screen.getByRole('button', { name: 'fuera' }))
      expect(campo).toHaveValue('iPhone 15')
      expect(onCambio).toHaveBeenLastCalledWith('iPhone 15')
    })
    it('Enter sin haber movido el resaltado con las flechas cierra la lista y deja lo escrito (no elige la primera)', async () => {
      const onCambio = vi.fn()
      render(<Libre onCambio={onCambio} />)
      const campo = screen.getByRole('combobox', { name: 'Cliente' })
      await userEvent.type(campo, 'iphone 14')
      expect(screen.getAllByRole('option')).toHaveLength(3)
      await userEvent.type(campo, '{Enter}')
      expect(campo).toHaveValue('iphone 14')
      expect(screen.queryByRole('listbox')).toBeNull()
      expect(onCambio).toHaveBeenLastCalledWith('iphone 14')
    })
    it('con las flechas se resalta una opción y Enter elige la resaltada', async () => {
      const onCambio = vi.fn()
      render(<Libre onCambio={onCambio} />)
      const campo = screen.getByRole('combobox', { name: 'Cliente' })
      await userEvent.type(campo, 'iphone 14{ArrowDown}')
      expect(screen.getByRole('option', { name: 'iPhone 14' })).toHaveAttribute('aria-selected', 'true')
      expect(campo).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: 'iPhone 14' }).id)
      await userEvent.type(campo, '{ArrowDown}{ArrowDown}{ArrowDown}{ArrowUp}')
      expect(screen.getByRole('option', { name: 'iPhone 14 Pro' })).toHaveAttribute('aria-selected', 'true')
      await userEvent.type(campo, '{Enter}')
      expect(campo).toHaveValue('iPhone 14 Pro')
      expect(onCambio).toHaveBeenLastCalledWith('iPhone 14 Pro')
    })
    it('escribir después de mover el resaltado lo suelta: Enter vuelve a dejar lo escrito', async () => {
      render(<Libre />)
      const campo = screen.getByRole('combobox', { name: 'Cliente' })
      await userEvent.type(campo, 'iphone{ArrowDown} 15{Enter}')
      expect(campo).toHaveValue('iphone 15')
    })
    it('con la lista cerrada, la flecha abajo la abre con la primera resaltada', async () => {
      render(<Libre />)
      const campo = screen.getByRole('combobox', { name: 'Cliente' })
      await userEvent.type(campo, 'iphone 15{Escape}')
      expect(screen.queryByRole('listbox')).toBeNull()
      await userEvent.type(campo, '{ArrowDown}{Enter}')
      expect(campo).toHaveValue('iPhone 15')
    })
  })
  it('`className` se suma a las clases del campo y gana a las de por defecto', () => {
    render(<CampoAutocompletar aria-label="C" placeholder="" valor={null} opciones={OPCIONES} onElegir={vi.fn()}
      className="bg-white text-[12.5px] max-md:text-base" />)
    const campo = screen.getByRole('combobox')
    expect(campo).toHaveClass('bg-white', 'text-[12.5px]', 'max-md:text-base')
    expect(campo).not.toHaveClass('bg-azul-noche')
    expect(campo).not.toHaveClass('text-[12px]')
  })
})
