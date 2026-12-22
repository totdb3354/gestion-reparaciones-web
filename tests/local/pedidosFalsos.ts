import type { Candidato, FilaVista } from '../../src/shared/api/client'

// Pedidos de teléfonos inventados para las pruebas locales (pedidos «W-…» y «402-…», IMEIs sintéticos «3500…» con la cifra de
// control buena, clientes genéricos). El reloj de la API falsa es el 14/12/2026: todas las filas caen en «Último mes».
// Solo tipos de `src/`: Playwright no resuelve el alias `@/` (por eso no sale de src/modules/telefonos/test/fabrica.ts).

/** IMEI sintético con la cifra de control de Luhn válida (14 cifras + dígito de control). No es de ningún móvil real. */
export function imeiValido(n: number): string {
  const base = `3500${String(n).padStart(10, '0')}`
  let suma = 0
  for (let i = 0; i < base.length; i++) {
    let d = Number(base[base.length - 1 - i])
    if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9 }
    suma += d
  }
  return base + String((10 - (suma % 10)) % 10)
}

export const fila = (p: Partial<FilaVista>): FilaVista => ({
  idFila: 1, fecha: '2026-12-10', plataforma: 'Web', sku: 'i13128AzulA', imei: null, pedido: 'W-1001', fechaCompra: '2026-12-10',
  estado: 'PENDIENTE', editable: true, envioFecha: null, impresaEn: null, tieneEtiqueta: false, transportista: null, seguimiento: null,
  nivel: null, motivo: null, skuMovil: null, caja: null, canal: 'PARTICULARES', faltaEnviarEn: null, sincronizadaEn: null,
  marca: null, marcaNota: null, marcaEn: null, marcaPor: null, asociadaEn: null, asociadaOrigen: null, validadaEn: null, validadaPor: null,
  motivoValidado: null, fechaSalida: null, pais: null, salidaDesde: null, detalle: null, imeiReservado: null, reservadaEn: null, ...p,
})

export type PedidosFalsos = { filas: FilaVista[]; recomendados: Candidato[] }

const FILAS: FilaVista[] = [
  fila({ idFila: 1, fecha: '2026-12-01', pedido: 'W-1001', fechaCompra: '2026-12-01', imei: imeiValido(1), nivel: 'OK', caja: 'CAJA LISTOS',
    estado: 'ENVIADA', envioFecha: '2026-12-02T10:30:00', impresaEn: '2026-12-02T11:00:00', tieneEtiqueta: true, transportista: 'UPSv2', seguimiento: '1Z0000000000000001' }),
  fila({ idFila: 2, fecha: '2026-12-05', pedido: 'W-1002', fechaCompra: '2026-12-05', sku: 'i14128NegroA', imei: imeiValido(2), nivel: 'MAL',
    motivo: 'MODELO', skuMovil: 'i14256NegroA', caja: 'Caja 7' }),
  fila({ idFila: 3, fecha: '2026-12-09', pedido: 'W-1003', fechaCompra: '2026-12-09', marca: 'ESPERA_STOCK', marcaNota: 'Llega el lunes',
    marcaEn: '2026-12-09T12:00:00', marcaPor: 'Supertécnico 1' }),
  fila({ idFila: 4, fecha: '2026-12-12', pedido: 'W-1004', fechaCompra: '2026-12-12', fechaSalida: '2026-12-12' }),
  fila({ idFila: 5, fecha: '2026-12-13', pedido: 'W-1005', fechaCompra: '2026-12-13', canal: 'DISTRIBUIDORES', plataforma: 'Cliente Web A',
    fechaSalida: '2026-12-14' }),
  fila({ idFila: 6, fecha: '2026-12-13', pedido: 'W-1005', fechaCompra: '2026-12-13', canal: 'DISTRIBUIDORES', plataforma: 'Cliente Web A',
    sku: 'i13128VerdeB', imeiReservado: imeiValido(6), reservadaEn: '2026-12-13T09:00:00' }),
  fila({ idFila: 7, fecha: '2026-12-14', pedido: '402-0000000-0000007', fechaCompra: '2026-12-14', canal: 'AMAZON', plataforma: 'AMZ',
    asociadaEn: '2026-12-14T09:00:00', asociadaOrigen: 'LIBRO' }),
  fila({ idFila: 8, fecha: '2026-12-14', pedido: 'W-1008', fechaCompra: '2026-12-14', sku: 'i15128RosaA' }),
]

const RECOMENDADOS: Candidato[] = [
  { imei: imeiValido(101), sku: 'i13128AzulA', caja: 'CAJA LISTOS', nivel: 1, reservado: false },
  { imei: imeiValido(102), sku: 'i13128AzulA100', caja: 'Caja 3', nivel: 2, reservado: false },
  { imei: imeiValido(103), sku: 'i13128VerdeA', caja: 'Caja 9', nivel: 3, reservado: false },
]

export const PEDIDOS_FALSOS: PedidosFalsos = { filas: FILAS, recomendados: RECOMENDADOS }

/** `n` filas sin IMEI (para la lista a trozos), de hasta hace un mes. */
export function pedidosMuchos(n: number): PedidosFalsos {
  const filas = Array.from({ length: n }, (_, i) => fila({
    idFila: 1000 + i, pedido: `W-${5000 + i}`, fecha: `2026-12-${String(1 + (i % 14)).padStart(2, '0')}`, fechaCompra: '2026-12-01',
  }))
  return { filas, recomendados: RECOMENDADOS }
}
