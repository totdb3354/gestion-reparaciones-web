import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Dias100, FilaDias100 } from '@/shared/api/client'
import { cn } from '@/shared/lib/utils'
import { Popover, PopoverAnchor, PopoverContent } from '@/shared/ui/popover'
import { fechaLarga, mayus } from '../../formato'
import {
  casilla, cuenta, diaDe, diasDelMes, esFinde, etiqueta, explicacion, letraDia, mesMas, mismaCelda, mover, nombreMes, parada, raya, TECLAS, vigente, type Celda,
} from './mesCalendario'
import './calendario.css'

const BOTON = 'inline-flex items-center justify-center rounded-lg border border-borde-input bg-superficie text-[12px] font-semibold text-azul-medio hover:bg-fondo-gestion disabled:cursor-default disabled:text-texto-suave disabled:hover:bg-superficie'

const selector = (c: Celda) => `[data-celda="${c.idTec}|${c.iso}"]`
const total = (t: FilaDias100) => {
  const { al100, medidos } = cuenta(t)
  return medidos > 0 ? `${al100} de ${medidos}` : '—'
}

function Muestra({ clase, texto, children }: { clase: string; texto: string; children: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span aria-hidden="true" className={`cal100-c ${clase}`}>{texto}</span>
      <span>{children}</span>
    </span>
  )
}

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div>
      <dt className="mb-1 text-[11px] font-bold text-azul-gris">{titulo}</dt>
      <dd className="flex flex-wrap items-center gap-x-2 gap-y-1">{children}</dd>
    </div>
  )
}

/** Lo que no sale todos los meses (sin objetivo, sin datos, no trabaja) solo está en la leyenda si está en el calendario. */
function Leyenda({ tecnicos }: { tecnicos: FilaDias100[] }) {
  const vistos = tecnicos.flatMap((t) => t.dias)
  const hay = (resultado: string) => vistos.some((d) => d.resultado === resultado && !esFinde(d.fecha))
  return (
    <dl className="cal100-leyenda mb-3 flex flex-wrap gap-x-4 gap-y-2 text-[11.5px] text-azul-medio max-md:flex-col max-md:gap-2.5">
      <Grupo titulo="No llegó y le quedaba trabajo: corta la racha">
        <Muestra clase="t0" texto="64">menos de 70</Muestra>
        <Muestra clase="t70" texto="82">70-89</Muestra>
        <Muestra clase="t90" texto="95">90-99</Muestra>
      </Grupo>
      <Grupo titulo="Llegó al 100 %: suma">
        <Muestra clase="t100" texto="107">100-119</Muestra>
        <Muestra clase="t120" texto="131">120-149</Muestra>
        <Muestra clase="t150" texto="158">150 o más</Muestra>
      </Grupo>
      <Grupo titulo="Ni suma ni rompe">
        <Muestra clase="terminado" texto="✓78">poca carga, hecha</Muestra>
        <Muestra clase="ausencia" texto="–">no vino</Muestra>
        <Muestra clase="festivo" texto="F">festivo</Muestra>
        <Muestra clase="nolaborable" texto="">{hay('NO_LABORABLE') ? 'fin de semana o no trabaja' : 'fin de semana'}</Muestra>
        {hay('SIN_OBJETIVO') && <Muestra clase="sinobjetivo" texto="○">sin objetivo</Muestra>}
        {hay('SIN_FOTO') && <Muestra clase="sinfoto" texto="·">sin datos</Muestra>}
      </Grupo>
      <Grupo titulo="Racha">
        <span aria-hidden="true" className="cal100-rayita" />
        <span>de 2 días o más</span>
      </Grupo>
    </dl>
  )
}

/** Calendario de «Días al 100 %» (spec 2026-12-29-progreso-tecnicos §7): un cuadro por técnico y día, con las rachas subrayadas. Se entra
 *  con el tabulador una sola vez y se recorre con las flechas; la burbuja sale al pasar, al enfocar y al tocar. En el móvil se desplaza
 *  en su caja, con el nombre fijo. */
export function Calendario({ datos, onMes, cargando }: { datos: Dias100; onMes: (mes: string) => void; cargando: boolean }) {
  const { mes, mesActual, hoy, desde } = datos
  const marco = useRef<HTMLDivElement>(null)
  const tabla = useRef<HTMLTableElement>(null)
  const nombre = useRef<HTMLSpanElement>(null)
  const ancla = useRef<HTMLElement | null>(null)
  const [ultima, setUltima] = useState<Celda | null>(null)
  const [foco, setFoco] = useState<Celda | null>(null)
  const [raton, setRaton] = useState<Celda | null>(null)

  const isos = diasDelMes(mes)
  const tecnicos = [...datos.tecnicos].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  const rejilla = tecnicos.map((t) => ({ idTec: t.idTec, isos: isos.filter((iso) => diaDe(datos, t, iso) !== null) }))
  const entrada = parada(rejilla, ultima)
  // Manda el ratón; al salir, vuelve la del día elegido con el teclado.
  const abierta = vigente(rejilla, raton) ?? vigente(rejilla, foco)
  const deAbierta = abierta && tecnicos.find((t) => t.idTec === abierta.idTec)
  const diaAbierto = abierta && deAbierta ? diaDe(datos, deAbierta, abierta.iso) : null
  const burbuja = abierta && deAbierta && diaAbierto ? { nombre: deAbierta.nombre, ...explicacion(deAbierta, abierta.iso, diaAbierto) } : null

  // La burbuja se ancla al día abierto; al cerrarse se deja el último.
  useLayoutEffect(() => {
    const el = abierta && tabla.current?.querySelector<HTMLElement>(selector(abierta))
    if (el) ancla.current = el
  })
  // Si no cabe entero, el mes actual se abre con hoy a la vista y los demás, por el día 1.
  useLayoutEffect(() => {
    const caja = marco.current
    if (!caja) return
    const th = caja.querySelector<HTMLElement>('th[data-hoy]')
    caja.scrollLeft = th ? Math.max(0, th.offsetLeft + th.offsetWidth - caja.clientWidth + 4) : 0
  }, [mes])

  const cerrar = () => { setRaton(null); setFoco(null) }
  const primerMes = desde === null ? mesActual : desde.slice(0, 7)
  // En los bordes el botón pulsado desaparece o se desactiva: el foco pasa al nombre del mes para no perderse.
  const ir = (m: string) => { if (cargando) return; onMes(m); if (m === primerMes || m === mesActual) nombre.current?.focus() }
  const alPulsar = (e: KeyboardEvent, c: Celda) => {
    if (!TECLAS.has(e.key) || e.ctrlKey || e.altKey || e.metaKey) return
    e.preventDefault()
    const a = mover(rejilla, c, e.key)
    if (a) tabla.current?.querySelector<HTMLElement>(selector(a))?.focus()
  }

  const celda = (t: FilaDias100, iso: string) => {
    const d = diaDe(datos, t, iso)
    const r = raya(t, iso)
    const clase = cn(esFinde(iso) && 'cal100-finde', r && 'cal100-raya', r?.inicio && 'cal100-raya-ini', r?.fin && 'cal100-raya-fin')
    if (d === null) return <td key={iso} role="gridcell" className={clase} />
    const c: Celda = { idTec: t.idTec, iso }
    const cuadro = casilla(d)
    return (
      <td
        key={iso}
        role="gridcell"
        className={clase}
        data-celda={`${t.idTec}|${iso}`}
        tabIndex={mismaCelda(c, entrada) ? 0 : -1}
        aria-label={etiqueta(t.nombre, explicacion(t, iso, d))}
        onMouseEnter={() => setRaton(c)}
        onMouseLeave={() => setRaton(null)}
        onFocus={() => { setUltima(c); setFoco(c); setRaton(null) }}
        onBlur={() => setFoco(null)}
        onKeyDown={(e) => alPulsar(e, c)}
      >
        <div className={`cal100-c ${cuadro.clase}`}>{cuadro.texto}</div>
      </td>
    )
  }

  return (
    <section className="cal100 rounded-xl bg-superficie p-3 text-azul-medio shadow-sm md:p-4">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h2 className="text-[14px] font-bold">Calendario</h2>
          {desde !== null && mes === primerMes && <span className="text-[12px] text-azul-gris">{`Desde el ${desde.slice(8)}/${desde.slice(5, 7)}`}</span>}
        </div>
        <div className="flex items-center gap-2 max-md:w-full max-md:justify-between">
          {mes !== mesActual && (
            <button type="button" onClick={() => ir(mesActual)} className={cn(BOTON, 'h-8 px-3 max-md:h-11')}>Mes actual</button>
          )}
          <button type="button" aria-label="Mes anterior" disabled={mes <= primerMes} onClick={() => ir(mesMas(mes, -1))} className={cn(BOTON, 'size-8 max-md:size-11')}>
            <ChevronLeft aria-hidden className="size-4" />
          </button>
          <span ref={nombre} tabIndex={-1} aria-live="polite" className="text-center text-[13px] font-bold outline-none md:min-w-[150px]">{`${mayus(nombreMes(mes))} de ${mes.slice(0, 4)}`}</span>
          <button type="button" aria-label="Mes siguiente" disabled={mes >= mesActual} onClick={() => ir(mesMas(mes, 1))} className={cn(BOTON, 'size-8 max-md:size-11')}>
            <ChevronRight aria-hidden className="size-4" />
          </button>
        </div>
      </div>
      <Leyenda tecnicos={tecnicos} />
      <div ref={marco} className="cal100-marco">
        <table ref={tabla} role="grid" aria-label={`Calendario de ${nombreMes(mes)}`} aria-busy={cargando} className={cn('cal100-tabla', cargando && 'opacity-60')}>
          <colgroup>
            <col className="cal100-col-nombre" />
            {isos.map((iso) => <col key={iso} className={esFinde(iso) ? 'cal100-col-finde' : 'cal100-col-dia'} />)}
            <col className="cal100-col-total" />
          </colgroup>
          <thead>
            <tr className="text-azul-gris">
              <th scope="col" className="cal100-fijo">Técnico</th>
              {isos.map((iso) => (
                <th
                  key={iso}
                  scope="col"
                  data-hoy={iso === hoy ? '' : undefined}
                  aria-label={`${fechaLarga(iso).split(' de ')[0]}${datos.festivos.includes(iso) ? ', festivo' : ''}`}
                  className={cn(esFinde(iso) && 'cal100-finde', iso === hoy && 'text-azul-noche')}
                >
                  <span className="block text-[10px] font-normal">{letraDia(iso)}</span>
                  {Number(iso.slice(8))}
                </th>
              ))}
              <th scope="col" className="cal100-total"><span className="block text-right">Al 100 %</span></th>
            </tr>
          </thead>
          <tbody>
            {tecnicos.map((t) => (
              <tr key={t.idTec}>
                <th scope="row" className="cal100-fijo align-middle text-[13px] font-semibold">
                  {t.nombre}
                  <span className="block text-[11px] font-normal text-azul-gris md:hidden">{total(t)}</span>
                </th>
                {isos.map((iso) => celda(t, iso))}
                <td role="gridcell" className="cal100-total text-right text-[13px] font-semibold whitespace-nowrap tabular-nums">{total(t)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Popover open={burbuja !== null} onOpenChange={(v) => { if (!v) cerrar() }}>
        <PopoverAnchor virtualRef={ancla} />
        {burbuja && (
          // Sin puntero, también en la caja de Radix que la envuelve: taparía los días de debajo.
          <PopoverContent
            role="tooltip"
            sideOffset={6}
            collisionPadding={8}
            onOpenAutoFocus={(e) => e.preventDefault()}
            onCloseAutoFocus={(e) => e.preventDefault()}
            onFocusOutside={(e) => e.preventDefault()}
            onPointerDownOutside={(e) => { if (tabla.current?.contains(e.target as Node)) e.preventDefault() }}
            className="pointer-events-none w-max max-w-[280px] rounded-lg border-borde-input px-3 py-2.5 text-[12px] leading-snug text-azul-medio [[data-radix-popper-content-wrapper]:has(>&)]:pointer-events-none"
          >
            <p className="text-[11px] text-azul-gris">{`${burbuja.nombre} · ${burbuja.fecha}`}</p>
            <p className="text-[18px] font-bold text-azul-noche">{burbuja.cifra}{burbuja.sub && <span className="text-[12px] font-normal text-azul-gris">{` ${burbuja.sub}`}</span>}</p>
            {burbuja.detalle && <p>{`${burbuja.detalle}.`}</p>}
            {burbuja.racha && <p className="mt-1.5 border-t border-borde-input pt-1.5 font-semibold">{burbuja.racha}</p>}
          </PopoverContent>
        )}
      </Popover>
    </section>
  )
}
