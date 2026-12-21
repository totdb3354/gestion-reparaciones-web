import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FilaVista } from '@/shared/api/client'
import { server } from '@/test/server'
import { renderConProviders, SESION_SUPER } from '@/test/render'
import { fila } from '../test/fabrica'
import { estadoPedidos } from './estado'
import { useCampoImei } from './useCampoImei'

// El hook del campo del IMEI (sale de `CampoImei`): mismas reglas que la celda. Datos inventados; IMEIs con la cifra de control buena.
const BUENO = '350000000000014'
const MAL_LUHN = '350000000000015'

let puts: { id: string; imei: string | null; imeiAnterior: string }[] = []

beforeEach(() => {
  puts = []
  estadoPedidos.reset()
  server.use(
    http.put('*/api/pedidos/filas/:id/imei', async ({ params, request }) => {
      const c = await request.json() as { imei: string | null; imeiAnterior: string }
      puts.push({ id: String(params.id), ...c })
      return HttpResponse.json(fila({ idFila: Number(params.id), imei: c.imei }))
    }),
    http.get('*/api/pedidos/filas/:id/recomendados', () => HttpResponse.json([])),
  )
})

function Prueba({ f, onGuardado, onCerrar }: { f: FilaVista; onGuardado?: () => void; onCerrar?: () => void }) {
  const c = useCampoImei({ fila: f, onCerrar: onCerrar ?? (() => {}), onGuardado })
  return (
    <>
      <input aria-label="IMEI" value={c.texto} onChange={(e) => c.cambiar(e.target.value)} />
      <button type="button" onClick={c.enviar}>Enviar</button>
      {c.enRojo && <p>en rojo</p>}
      {c.corto && <p>corto</p>}
    </>
  )
}

const pintar = (f: FilaVista, props: { onGuardado?: () => void; onCerrar?: () => void } = {}) =>
  renderConProviders(<Prueba f={f} {...props} />, { sesion: SESION_SUPER })

describe('useCampoImei', () => {
  it('con un IMEI bueno de 15 cifras guarda (imeiAnterior vacío) y avisa con onGuardado', async () => {
    const onGuardado = vi.fn()
    pintar(fila({ idFila: 7 }), { onGuardado })
    await userEvent.type(screen.getByLabelText('IMEI'), BUENO)
    await waitFor(() => expect(puts).toEqual([{ id: '7', imei: BUENO, imeiAnterior: '' }]))
    await waitFor(() => expect(onGuardado).toHaveBeenCalledTimes(1))
  })

  it('con la cifra de control mal no guarda: lectura no válida apuntada y aviso con el pedido', async () => {
    pintar(fila({ idFila: 7, pedido: 'W-7' }))
    await userEvent.type(screen.getByLabelText('IMEI'), MAL_LUHN)
    await waitFor(() => expect(estadoPedidos.get().noValidos[7]?.imei).toBe(MAL_LUHN))
    expect(puts).toEqual([])
    expect(estadoPedidos.get().avisoImei).toMatch(/^Pedido W-7: IMEI no válido/)
  })

  it('con menos de 15 cifras, Enviar no guarda y queda en rojo («corto»)', async () => {
    pintar(fila({ idFila: 7 }))
    await userEvent.type(screen.getByLabelText('IMEI'), '35000')
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(screen.getByText('corto')).toBeInTheDocument()
    expect(screen.getByText('en rojo')).toBeInTheDocument()
    expect(puts).toEqual([])
  })

  it('vacío y Enviar con IMEI puesto lo quita (imei null)', async () => {
    const onCerrar = vi.fn()
    pintar(fila({ idFila: 7, imei: BUENO }), { onCerrar })
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    await waitFor(() => expect(puts).toEqual([{ id: '7', imei: null, imeiAnterior: BUENO }]))
    await waitFor(() => expect(onCerrar).toHaveBeenCalled())
  })
})
