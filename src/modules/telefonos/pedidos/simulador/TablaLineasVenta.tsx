import { cn } from '@/shared/lib/utils'
import { CampoAutocompletar } from '@/shared/ui/CampoAutocompletar'
import { esComplemento, type LineaFormulario } from './formularioVenta'

const MSG_MOVIL_FIJO = 'Para cambiar el SKU de un móvil, quítalo y añade otro'
const MOTIVO: Record<'ok' | 'imei', { titulo: string; etiqueta: string; corta: string }> = {
  ok: { titulo: 'Tiene el OK: no se quita', etiqueta: '✓ OK', corta: 'OK' },
  imei: { titulo: 'Quita antes el IMEI de la línea', etiqueta: 'IMEI picado', corta: 'IMEI' },
}

/** Campos de la tabla: 30 px en el escritorio; en el móvil 36 px y 16 px de letra (el iPhone no hace zoom al enfocar). */
const CAMPO = 'h-[30px] w-full min-w-0 rounded-md border border-borde-input bg-white px-2 text-[12.5px] text-azul-noche outline-none placeholder:text-texto-sub focus-visible:ring-2 focus-visible:ring-ring/50 max-md:h-9 max-md:text-base'
/** Lo mismo sobre el CampoAutocompletar del ERP (gana a su píldora navy: `cn`). */
const CAMPO_AUTOCOMPLETAR = 'h-[30px] rounded-md border border-borde-input bg-white px-2 py-0 text-[12.5px] font-normal text-azul-noche placeholder:text-texto-sub max-md:h-9 max-md:text-base'
const SOLO_LECTURA = 'border-dashed bg-[#f3f4f6] text-azul-gris'
const ERROR = 'border-texto-error'
const TH = 'border-b border-fila-sep bg-[#F6F7F9] px-2 py-1.5 text-left text-[11.5px] font-semibold text-azul-gris max-md:px-1'
const TD = 'h-10 border-b border-form-fila-brd px-2 py-1 align-middle group-last:border-b-0 max-md:px-1'
const TAG = 'inline-block rounded-full border px-[7px] py-px text-[10.5px] whitespace-nowrap'
const COLOR_TAG = {
  movil: 'border-[#93c5fd] bg-[#eff6ff] text-[#1e3a8a]',
  complemento: 'border-[#fdba74] bg-[#fff7ed] text-[#7c2d12]',
  ok: 'border-[#a5d6a7] bg-recibido-bg text-recibido-text',
  imei: 'border-[#93c5fd] bg-[#eff6ff] text-[#1e3a8a]',
  nueva: 'border-fila-sep text-azul-gris',
}

type Opcion = { clave: string; etiqueta: string }
type Props = {
  lineas: LineaFormulario[]
  /** Editar un pedido ya creado: las líneas sin idVFila son las añadidas ahora («nueva»). */
  editar: boolean
  opcionesSku: Opcion[]
  /** Líneas (por id) con el borde rojo: la del fallo de validación o la del SKU que rechaza el servidor. */
  marcadas: Set<number>
  /** Mientras se guarda. */
  deshabilitado: boolean
  onCambiar: (id: number, cambio: Partial<Pick<LineaFormulario, 'sku' | 'cantidad'>>) => void
  onQuitar: (id: number) => void
  onAnadir: () => void
}

/** Qué es la línea: el bloqueo (OK, IMEI) manda; después «nueva» (al editar) y si no, móvil o complemento. */
function Etiqueta({ linea: l, editar }: { linea: LineaFormulario; editar: boolean }) {
  if (l.bloqueo) return <span className={cn(TAG, COLOR_TAG[l.bloqueo])} title={MOTIVO[l.bloqueo].titulo}>{MOTIVO[l.bloqueo].etiqueta}</span>
  if (editar && l.idVFila === null) return <span className={cn(TAG, COLOR_TAG.nueva)}>nueva</span>
  if (l.sku.trim() === '') return null
  return esComplemento(l.sku)
    ? <span className={cn(TAG, COLOR_TAG.complemento)}>complemento</span>
    : <span className={cn(TAG, COLOR_TAG.movil)}>móvil</span>
}

/** Las líneas del pedido de venta: «SKU × cantidad» con su ✕ y «+ Añadir línea». Un móvil ya creado sale con SKU y cantidad de
 *  solo lectura; uno con OK o IMEI no se quita (✕ desactivada con el motivo; en el móvil, una placa «OK» / «IMEI» en su lugar).
 *  En el móvil (< 768 px) no hay columna de etiqueta: SKU, cantidad y ✕ caben sin desplazar. */
export function TablaLineasVenta({ lineas, editar, opcionesSku, marcadas, deshabilitado, onCambiar, onQuitar, onAnadir }: Props) {
  return (
    <>
      <div className="overflow-x-auto rounded-md border border-borde-input bg-white">
        <table className="w-full min-w-[420px] table-fixed border-separate border-spacing-0 text-[13px] tabular-nums max-md:min-w-0">
          <colgroup>
            <col className="w-[6%] max-md:w-[9%]" />
            <col className="w-[52%] max-md:w-[57%]" />
            <col className="w-[14%] max-md:w-[19%]" />
            <col className="w-[20%] max-md:hidden" />
            <col className="w-[8%] max-md:w-[15%]" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className={TH}>#</th>
              <th scope="col" className={TH}>SKU</th>
              <th scope="col" className={TH}>Cant.</th>
              <th scope="col" className={cn(TH, 'max-md:hidden')}><span className="sr-only">Tipo</span></th>
              <th scope="col" className={TH}><span className="sr-only">Quitar</span></th>
            </tr>
          </thead>
          <tbody>
            {lineas.map((l, i) => {
              const n = i + 1
              const mal = marcadas.has(l.id)
              return (
                <tr key={l.id} className="group" data-error={mal ? '' : undefined}>
                  <td className={cn(TD, 'text-[11.5px] text-texto-sub')}>{n}</td>
                  <td className={TD}>
                    {l.esMovilFijo ? (
                      <input aria-label={`SKU de la línea ${n}`} value={l.sku} readOnly title={MSG_MOVIL_FIJO}
                        className={cn(CAMPO, SOLO_LECTURA, mal && ERROR)} />
                    ) : (
                      <CampoAutocompletar aria-label={`SKU de la línea ${n}`} placeholder="SKU (móvil o complemento)" valor={l.sku}
                        opciones={opcionesSku} textoLibre disabled={deshabilitado} anchoLista={220}
                        onElegir={(sku) => onCambiar(l.id, { sku })} onTextoCambiado={(sku) => onCambiar(l.id, { sku })}
                        className={cn(CAMPO_AUTOCOMPLETAR, mal && ERROR)} />
                    )}
                  </td>
                  <td className={TD}>
                    <input aria-label={`Cantidad de la línea ${n}`} inputMode="numeric" value={l.cantidad} readOnly={l.esMovilFijo}
                      disabled={deshabilitado && !l.esMovilFijo} title={l.esMovilFijo ? MSG_MOVIL_FIJO : undefined}
                      onChange={(e) => onCambiar(l.id, { cantidad: e.target.value })}
                      className={cn(CAMPO, l.esMovilFijo && SOLO_LECTURA, mal && ERROR)} />
                  </td>
                  <td className={cn(TD, 'max-md:hidden')}><Etiqueta linea={l} editar={editar} /></td>
                  <td className={cn(TD, 'text-center')}>
                    <button type="button" aria-label={`Quitar línea ${n}`} title={l.bloqueo ? MOTIVO[l.bloqueo].titulo : `Quitar línea ${n}`}
                      disabled={l.bloqueo !== null || deshabilitado} onClick={() => onQuitar(l.id)}
                      className={cn(
                        'size-7 rounded text-[14px] text-azul-gris hover:bg-[#fde8e8] hover:text-texto-error disabled:cursor-default disabled:bg-transparent disabled:text-[#c5cad3] max-md:size-9',
                        l.bloqueo && 'max-md:hidden',
                      )}>
                      ✕
                    </button>
                    {l.bloqueo && (
                      <span className={cn(TAG, COLOR_TAG[l.bloqueo], 'hidden max-md:inline-block')} title={MOTIVO[l.bloqueo].titulo}>
                        {MOTIVO[l.bloqueo].corta}
                      </span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <button type="button" onClick={onAnadir} disabled={deshabilitado}
        className="justify-self-start rounded-md border border-dashed border-fila-sep bg-white px-3 py-1.5 text-[12.5px] font-semibold text-azul-medio disabled:opacity-50 max-md:h-9">
        + Añadir línea
      </button>
    </>
  )
}
