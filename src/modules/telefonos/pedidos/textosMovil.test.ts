import { describe, expect, it } from 'vitest'
import { avisoImeiMovil, textoFalloMovil } from './textosMovil'

// Los textos del móvil reescriben los del escritorio (`useCampoImei`): si el escritorio cambia su final, estas pruebas avisan.
describe('textosMovil', () => {
  it('avisoImeiMovil cambia el final «Vuelve a abrir su celda.» del fallo de guardado, tal como lo arma useCampoImei', () => {
    // Igual que en `useCampoImei`: `No se guardó el IMEI del pedido ${pedido}. Vuelve a abrir su celda.`
    const escritorio = 'No se guardó el IMEI del pedido W-1. Vuelve a abrir su celda.'
    expect(avisoImeiMovil(escritorio)).toBe('No se guardó el IMEI del pedido W-1. Vuelve a pulsar Guardar en su detalle.')
  })

  it('avisoImeiMovil deja igual los avisos sin ese final', () => {
    expect(avisoImeiMovil('Pedido W-1: Este IMEI ya está en el pedido W-9')).toBe('Pedido W-1: Este IMEI ya está en el pedido W-9')
  })

  it('textoFalloMovil: sin fallo, nada', () => {
    expect(textoFalloMovil(undefined)).toBeNull()
  })

  it('textoFalloMovil: el duplicado es el texto del servidor', () => {
    expect(textoFalloMovil({ imei: '350000000000014', clave: 'k', mensaje: 'Este IMEI ya está en el pedido W-9', duplicado: true })).toBe('Este IMEI ya está en el pedido W-9')
  })

  it('textoFalloMovil: guardado fallido con IMEI pide «Guardar» con sus 4 últimas cifras', () => {
    expect(textoFalloMovil({ imei: '350000000000014', clave: 'k', mensaje: 'x' })).toBe('No se guardó …0014. Vuelve a pulsar Guardar.')
  })

  it('textoFalloMovil: quitar fallido (sin IMEI) dice «No se quitó el IMEI»', () => {
    expect(textoFalloMovil({ imei: null, clave: 'k', mensaje: 'x' })).toBe('No se quitó el IMEI. Vuelve a pulsar Guardar.')
  })
})
