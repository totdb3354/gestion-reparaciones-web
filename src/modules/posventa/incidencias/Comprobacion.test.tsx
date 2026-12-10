import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/test/server'
import { renderConProviders, SESION_SUPER } from '@/test/render'
import { IMPORTACIONES, LISTA } from '../test/datos'
import { Comprobacion } from './Comprobacion'

afterEach(cleanup)

function abrir(abierto = true) {
  server.use(http.get('*/api/incidencias', () => HttpResponse.json(LISTA)))
  server.use(http.get('*/api/incidencias/importaciones', () => HttpResponse.json(IMPORTACIONES)))
  const onCerrar = vi.fn()
  renderConProviders(<Comprobacion abierto={abierto} onCerrar={onCerrar} />, { sesion: SESION_SUPER, ruta: '/posventa/incidencias' })
  return { onCerrar, u: userEvent.setup() }
}

describe('Comprobacion', () => {
  it('pinta los tres bloques y la rechazada con su motivo', async () => {
    abrir()
    expect(await screen.findByRole('heading', { name: 'Últimas importaciones' })).toBeInTheDocument()
    expect(screen.getByText('copia-2026-12-10.sqlite')).toBeInTheDocument()
    expect(screen.getByText('Rechazada')).toBeInTheDocument()
    expect(screen.getByText('Trae 1204 incidencias frente a 2143 de la anterior')).toBeInTheDocument()
    expect(screen.getByText('Aplicada')).toBeInTheDocument()
    expect(screen.getByText('Error')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Por estado (última aplicada)' })).toBeInTheDocument()
    expect(screen.getByText('Compáralo con la app externa: lo que ves aquí es lo de las 02:00.')).toBeInTheDocument()
    expect(screen.getByText('Enviada de vuelta')).toBeInTheDocument()
    expect(screen.getByText('1.210')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Lo que no se pudo traducir (4)' })).toBeInTheDocument()
    expect(screen.getByText('«Técnico Z»')).toBeInTheDocument()
    expect(screen.getByText('Las firmas automáticas de la app externa no son personas: salen tal cual.')).toBeInTheDocument()
  })

  it('el ejemplo numérico enlaza con ?inc=', async () => {
    abrir()
    await screen.findByRole('heading', { name: 'Últimas importaciones' })
    // el ejemplo es el NÚMERO de la incidencia: se enlaza con su id sacado de la lista
    expect(await screen.findByRole('link', { name: 'R1990' })).toHaveAttribute('href', expect.stringContaining('inc=1990'))
    expect(screen.getByRole('link', { name: 'R2039' })).toHaveAttribute('href', expect.stringContaining('inc=2039'))
    const linea = screen.getByText('«Técnico Z»').closest('li') as HTMLElement
    expect(within(linea).getByText('técnico')).toBeInTheDocument()
    expect(within(linea).getByText('(3)')).toBeInTheDocument()
  })

  it('un ejemplo que no está en la lista sale como texto, sin enlace', async () => {
    server.use(http.get('*/api/incidencias/importaciones', () => HttpResponse.json({
      ...IMPORTACIONES, noTraducido: [{ tipo: 'tecnico', valor: 'Técnico Z', cuantas: 3, ejemplo: 'R9999' }] })))
    server.use(http.get('*/api/incidencias', () => HttpResponse.json(LISTA)))
    renderConProviders(<Comprobacion abierto onCerrar={vi.fn()} />, { sesion: SESION_SUPER, ruta: '/posventa/incidencias' })
    expect(await screen.findByText('R9999')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'R9999' })).not.toBeInTheDocument()
  })

  it('si falla la carga: aviso y «Reintentar», sin quedarse en «Cargando…»', async () => {
    let falla = true
    server.use(http.get('*/api/incidencias', () => HttpResponse.json(LISTA)))
    server.use(http.get('*/api/incidencias/importaciones', () => (falla ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(IMPORTACIONES))))
    renderConProviders(<Comprobacion abierto onCerrar={vi.fn()} />, { sesion: SESION_SUPER, ruta: '/posventa/incidencias' })
    expect(await screen.findByText('No se pudo cargar la comprobación.')).toBeInTheDocument()
    expect(screen.queryByText('Cargando…')).not.toBeInTheDocument()
    falla = false
    await userEvent.setup().click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('heading', { name: 'Últimas importaciones' })).toBeInTheDocument()
  })

  it('sin nada sin traducir: «Nada sin traducir.»', async () => {
    server.use(http.get('*/api/incidencias/importaciones', () => HttpResponse.json({ ...IMPORTACIONES, noTraducido: [] })))
    server.use(http.get('*/api/incidencias', () => HttpResponse.json(LISTA)))
    renderConProviders(<Comprobacion abierto onCerrar={vi.fn()} />, { sesion: SESION_SUPER, ruta: '/posventa/incidencias' })
    expect(await screen.findByRole('heading', { name: 'Lo que no se pudo traducir (0)' })).toBeInTheDocument()
    expect(screen.getByText('Nada sin traducir.')).toBeInTheDocument()
  })

  it('cerrado no pinta nada; Escape y «Cerrar» cierran', async () => {
    const c = abrir(false)
    expect(screen.queryByRole('heading', { name: 'Últimas importaciones' })).not.toBeInTheDocument()
    cleanup()
    const { onCerrar, u } = abrir()
    await screen.findByRole('heading', { name: 'Últimas importaciones' })
    await u.keyboard('{Escape}')
    await u.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(onCerrar).toHaveBeenCalledTimes(2)
    expect(c.onCerrar).not.toHaveBeenCalled()
  })
})
