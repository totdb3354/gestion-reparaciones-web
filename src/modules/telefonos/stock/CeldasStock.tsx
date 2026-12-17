import { clasesUbicacion, SIN_SKU_MAESTRO, textoEstadoMovil } from '@/shared/lib/telefonoNsys'
import { cn } from '@/shared/lib/utils'
import { MarcaTaller } from '@/shared/ui/MarcaTaller'
import { CLASES_PILDORA } from '@/shared/ui/pildora'
import { FONDO, TONO_PARTE } from '../pedidos/filas'
import { esReservado, frasesReserva, muestraColor, partesSku, textoReserva, tituloReserva, tonoReserva, type FiltroSku, type Movil } from './modelo'
import { PildoraGrado } from './PildoraGrado'

/** Lo de un móvil del stock que pintan igual la tabla del escritorio (columnas.tsx, 0.9.18) y la tarjeta del móvil. Desde la 0.9.21
 *  (spec «SKU del taller» §2.4), color, grado y SKU son los que valen: si el taller los cambia, llevan la marca «taller» y, debajo,
 *  lo de NSYS. */

const MARCA = 'ml-1 inline-block rounded border px-1 align-[1px] text-[10px] font-bold'

/** Etiqueta RESERVADO: azul sin aviso; con aviso, el texto y el fondo de la celda del IMEI de Pedidos (1.2.0). */
const CLASES_RESERVA = {
  azul: 'border-[#90CAF9] bg-[#E3F2FD] text-[#1565C0]',
  rojo: cn('border-[#B42318]/30', FONDO.rojo, TONO_PARTE.rojo),
  naranja: cn('border-[#B45309]/30', FONDO.mal, TONO_PARTE.naranja),
  ambar: cn('border-[#B45309]/30', FONDO.na, TONO_PARTE.ambar),
}

/** En línea (no flex), para que la celda corte con «…» un color largo a 1366; el nombre entero, al pasar el ratón. */
export function ColorMovil({ m }: { m: Movil }) {
  return (
    <MarcaTaller nsys={m.colorNsys}>
      <span title={m.color ?? undefined}>
        <span aria-hidden className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full border border-pill-borde align-[-1px]" style={{ background: muestraColor(m.color) }} />
        {m.color ?? '—'}
      </span>
    </MarcaTaller>
  )
}

/** El grado con «100» si la batería es nueva y «eSIM». Si no caben las marcas, la celda las corta con «…»: al pasar el ratón se leen todas. */
export function GradoMovil({ m }: { m: Movil }) {
  return (
    <MarcaTaller nsys={m.gradoNsys}>
      <span title={[m.grado ?? '—', m.bateriaNueva && 'batería nueva', m.esEsim && 'eSIM'].filter(Boolean).join(' · ')}>
        <PildoraGrado grado={m.grado} />
        {m.bateriaNueva && <span title="Batería nueva" className={cn(MARCA, 'border-fila-recibido-brd text-fila-recibido-brd')}>100</span>}
        {m.esEsim && <span className={cn(MARCA, 'border-pill-borde text-azul-gris')}>eSIM</span>}
      </span>
    </MarcaTaller>
  )
}

/** El SKU, con la parte buscada resaltada (`sku`, spec §4.2). Sin SKU por un cambio del taller (el maestro no lo da): «sin SKU en el
 *  maestro»; sin SKU de NSYS, la raya de siempre. */
export function SkuMovil({ m, sku }: { m: Movil; sku: FiltroSku | null }) {
  const valor = m.sku
  const partes = valor ? partesSku(valor, sku) : null
  const vacio = m.skuNsys != null ? <i className="font-sans text-fila-solicitud-brd">{SIN_SKU_MAESTRO}</i> : '—'
  return (
    <MarcaTaller nsys={m.skuNsys}>
      <span className="font-mono text-[11.5px]" title={valor ?? undefined}>
        {partes ? <><mark className="bg-amarillo/60 text-azul-noche">{partes[0]}</mark>{partes[1]}</> : (valor ?? vacio)}
      </span>
    </MarcaTaller>
  )
}

/** La ubicación, con la etiqueta de la reserva o «NO CUENTA · …» si no cuenta como stock. */
export function UbicacionMovil({ m }: { m: Movil }) {
  return (
    <span className="whitespace-normal">
      <span className={cn(CLASES_PILDORA, clasesUbicacion(m.ubicacion))}>{m.ubicacion ?? '—'}</span>
      {m.reserva && esReservado(m) ? (
        <span data-reserva title={tituloReserva(m.reserva, true, frasesReserva(m))}
          className={cn('ml-1 inline-block max-w-[290px] truncate rounded-md border px-1.5 align-[1px] text-[10.5px] font-bold', CLASES_RESERVA[tonoReserva(m) ?? 'azul'])}>
          {textoReserva(m.reserva)}
        </span>
      ) : (m.estado === 'NO_CUENTA' || m.estado === 'DE_PEDIDO') && (
        <span className={cn(MARCA, 'border-pill-borde text-azul-gris')}>{`NO CUENTA · ${textoEstadoMovil(m.estado)}`}</span>
      )}
    </span>
  )
}
