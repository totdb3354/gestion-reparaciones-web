import { useState, type ReactNode } from 'react'
import { ListFilter } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { Checkbox } from '@/shared/ui/checkbox'
import { MARCAS, opcionesEnviado, textoTienda } from './filas'
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover'

/** Con más valores que estos, el desplegable lleva una caja para acortar la lista (el SKU puede tener cientos). */
const MAX_SIN_CAJA = 8

function Marco({ columna, activo, children }: { columna: string; activo: boolean; children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label={`Filtrar ${columna}${activo ? ' (filtro activo)' : ''}`} data-activo={activo || undefined}
          className={cn('ml-1.5 inline-flex size-5 cursor-pointer items-center justify-center rounded align-middle hover:bg-azul-medio/10',
            activo && 'bg-azul-medio text-superficie hover:bg-azul-medio')}>
          <ListFilter className="size-3.5" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={2} collisionPadding={8} aria-label={`Filtro de ${columna}`}
        className="w-64 max-w-[calc(100vw-16px)] p-2 text-[12px] font-normal">
        {children}
      </PopoverContent>
    </Popover>
  )
}

function Casilla({ marcada, onCambio, texto, n }: { marcada: boolean; onCambio: (m: boolean) => void; texto: string; n?: number }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 hover:bg-seleccion-suave max-md:min-h-11 max-md:text-[14px]">
      <Checkbox checked={marcada} onCheckedChange={(m) => onCambio(m === true)} />
      <span className="truncate">{texto}</span>
      {n !== undefined && <span className="ml-auto pl-3 text-[11px] text-azul-gris">{n}</span>}
    </label>
  )
}

export type PropsValores = {
  columna: string; valores: string[]; seleccion: Set<string>; onChange: (s: Set<string>) => void
  /** El texto de «Acortar la lista…»: si se da (con `onTexto`), lo lleva quien llama (la cabecera lo conserva al cerrar el desplegable); si no, el cuerpo lleva el suyo. */
  texto?: string; onTexto?: (t: string) => void
}

/** Lo de dentro del filtro de Plataforma o SKU (lo pinta el desplegable de la cabecera y la hoja «Filtros» del móvil). */
export function CuerpoFiltroColumna({ columna, valores: recibidos, seleccion, onChange, texto: textoFuera, onTexto }: PropsValores) {
  const [textoPropio, setTextoPropio] = useState('')
  const texto = textoFuera ?? textoPropio
  const setTexto = onTexto ?? setTextoPropio
  // Un valor elegido que ya no está entre las filas sigue en la lista, marcado y con recuento 0, para poder desmarcarlo.
  const ausentes = [...seleccion].filter((v) => !recibidos.includes(v)).sort((a, b) => a.localeCompare(b, 'es'))
  const valores = [...recibidos, ...ausentes]
  const vistos = texto.trim() ? valores.filter((v) => v.toLowerCase().includes(texto.trim().toLowerCase())) : valores
  const activo = seleccion.size > 0
  const alternar = (v: string, marcado: boolean) => {
    const s = new Set(seleccion)
    if (marcado) s.add(v)
    else s.delete(v)
    onChange(s)
  }
  return (
    <>
      {valores.length > MAX_SIN_CAJA && (
        <input aria-label={`Buscar en ${columna}`} placeholder="Acortar la lista…" value={texto} autoComplete="off"
          onChange={(e) => setTexto(e.target.value)} className="mb-1.5 h-8 w-full rounded-md border border-borde-input px-2 text-[12px] max-md:h-11 max-md:text-base" />
      )}
      <Casilla marcada={!activo} onCambio={() => onChange(new Set())} texto="Todos" />
      <div className="max-h-64 overflow-y-auto">
        {vistos.map((v) => <Casilla key={v} marcada={seleccion.has(v)} onCambio={(m) => alternar(v, m)} texto={v} n={ausentes.includes(v) ? 0 : undefined} />)}
        {vistos.length === 0 && <p className="px-1.5 py-1 text-azul-gris">Ningún valor coincide.</p>}
      </div>
    </>
  )
}

/** El filtro de Plataforma o SKU en la cabecera: los valores que hay en lo recibido, con casillas y «Todos» (sin ninguna marcada, no filtra). */
export function FiltroColumna(p: PropsValores) {
  // El texto vive aquí (no en el cuerpo, que se desmonta al cerrar el desplegable): al reabrirlo, la lista sigue acortada.
  const [texto, setTexto] = useState('')
  return <Marco columna={p.columna} activo={p.seleccion.size > 0}><CuerpoFiltroColumna {...p} texto={texto} onTexto={setTexto} /></Marco>
}

/** El filtro de Plataforma: una casilla por tienda (no por cliente) que tenga filas entre las recibidas, con su recuento; «Todos» (sin
 *  ninguna marcada, no filtra). Un cliente concreto se busca por su nombre en el buscador. */
export type PropsTienda = { tiendas: { valor: string; texto: string; n: number }[]; seleccion: Set<string>; onChange: (s: Set<string>) => void }

export function CuerpoFiltroTienda({ tiendas: presentes, seleccion, onChange }: PropsTienda) {
  // Una tienda elegida que ya no tiene filas sigue en la lista, marcada y con recuento 0, para poder desmarcarla.
  const tiendas = [...presentes, ...[...seleccion].filter((v) => !presentes.some((t) => t.valor === v)).map((v) => ({ valor: v, texto: textoTienda(v), n: 0 }))]
  const activo = seleccion.size > 0
  return (
    <>
      <Casilla marcada={!activo} onCambio={() => onChange(new Set())} texto="Todos" />
      {tiendas.map((t) => (
        <Casilla key={t.valor} marcada={seleccion.has(t.valor)} texto={t.texto} n={t.n}
          onCambio={(m) => { const s = new Set(seleccion); if (m) s.add(t.valor); else s.delete(t.valor); onChange(s) }} />
      ))}
    </>
  )
}

export function FiltroTienda(p: PropsTienda) {
  return <Marco columna="Plataforma" activo={p.seleccion.size > 0}><CuerpoFiltroTienda {...p} /></Marco>
}

/** El filtro de «Enviado»: Pendientes, Etiqueta generada, Enviados, Ya no están en ShippyPro e Histórico de la hoja, cada uno con su
 *  recuento (sin ninguna marcada, no filtra). */
export type PropsEnviado = { seleccion: Set<string>; onChange: (s: Set<string>) => void; recuentos: Record<string, number>; simulador?: boolean }

export function CuerpoFiltroEnviado({ seleccion, onChange, recuentos, simulador = false }: PropsEnviado) {
  return (
    <>
      {opcionesEnviado(simulador).map((o) => (
        <Casilla key={o.valor} marcada={seleccion.has(o.valor)} texto={o.texto} n={recuentos[o.valor] ?? 0}
          onCambio={(m) => { const s = new Set(seleccion); if (m) s.add(o.valor); else s.delete(o.valor); onChange(s) }} />
      ))}
    </>
  )
}

export function FiltroEnviado(p: PropsEnviado) {
  return <Marco columna="Enviado" activo={p.seleccion.size > 0}><CuerpoFiltroEnviado {...p} /></Marco>
}

/** El filtro de IMEI: «Solo sin IMEI» deja las filas editables sin IMEI (las enviadas también), «No cuadran», las del IMEI en naranja,
 *  «Sin asociar» (filas de Amazon que el libro de ventas aún no asocia) y «Con marca», una casilla por marca (En espera de stock, En revisión, Pendiente de color, Cancelado) con su recuento. */
export type PropsImei = {
  sinImei: boolean; noCuadran: boolean; onSinImei: (a: boolean) => void; onNoCuadran: (a: boolean) => void
  marcas: Set<string>; onMarcas: (s: Set<string>) => void; recuentoMarcas: Record<string, number>
  sinAsociar: boolean; onSinAsociar: (a: boolean) => void; recuentoSinAsociar: number
}

export function CuerpoFiltroImei({ sinImei, noCuadran, onSinImei, onNoCuadran, marcas, onMarcas, recuentoMarcas, sinAsociar, onSinAsociar, recuentoSinAsociar }: PropsImei) {
  return (
    <>
      <Casilla marcada={sinImei} onCambio={onSinImei} texto="Solo sin IMEI" />
      <Casilla marcada={noCuadran} onCambio={onNoCuadran} texto="No cuadran" />
      <div role="group" aria-label="Amazon">
        <p className="mt-1.5 mb-0.5 border-t border-form-fila-brd px-1.5 pt-1.5 text-[11px] font-bold tracking-wide text-azul-gris uppercase">Amazon</p>
        <Casilla marcada={sinAsociar} onCambio={onSinAsociar} texto="Sin asociar" n={recuentoSinAsociar} />
      </div>
      <div role="group" aria-label="Con marca">
        <p className="mt-1.5 mb-0.5 border-t border-form-fila-brd px-1.5 pt-1.5 text-[11px] font-bold tracking-wide text-azul-gris uppercase">Con marca</p>
        {MARCAS.map((m) => (
          <Casilla key={m.valor} marcada={marcas.has(m.valor)} texto={m.texto} n={recuentoMarcas[m.valor] ?? 0}
            onCambio={(a) => { const s = new Set(marcas); if (a) s.add(m.valor); else s.delete(m.valor); onMarcas(s) }} />
        ))}
      </div>
    </>
  )
}

export function FiltroImei(p: PropsImei) {
  return <Marco columna="IMEI" activo={p.sinImei || p.noCuadran || p.marcas.size > 0 || p.sinAsociar}><CuerpoFiltroImei {...p} /></Marco>
}
