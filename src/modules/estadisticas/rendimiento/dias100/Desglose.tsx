import { useState, type CSSProperties } from 'react'
import type { Dias100, FilaDias100, MesDias100 } from '@/shared/api/client'
import { useEsMovil } from '@/shared/lib/movil'
import { Popover, PopoverAnchor, PopoverContent } from '@/shared/ui/popover'
import { mayus } from '../../formato'
import { fmt } from '../formato'
import { dma, dm, escala, esRecord, fechasTramo, lecturaTramo, nombreMes, textoCorte } from './dias100'

/** Rachas que se ven sin pulsar «Ver las N». */
const RACHAS_VISIBLES = 6
/** Meses que caben sin que se pisen las cifras. */
const MESES_VISIBLES = 12
const MESES_VISIBLES_MOVIL = 6

const CAJA = 'min-w-0 rounded-[10px] bg-superficie px-3.5 py-3 text-azul-medio max-md:px-2.5'
const TITULO = 'text-[13px] font-bold'
const CELDA = 'px-2 py-1.5 text-left align-top text-[12px]'

function CajaRachas({ t, desde }: { t: FilaDias100; desde: string | null }) {
  const [todas, setTodas] = useState(false)
  const n = t.rachas.length
  if (n === 0) {
    return (
      <section className={CAJA}>
        <h3 className={TITULO}>Rachas</h3>
        <p className="mt-0.5 text-[12px] text-azul-gris">Sin rachas aún</p>
      </section>
    )
  }
  const deUnDia = t.rachas.filter((r) => r.dias === 1).length
  return (
    <section className={CAJA}>
      <h3 className={TITULO}>Rachas</h3>
      {desde !== null && <p className="mt-0.5 text-[12px] text-azul-gris">{`${n} desde el ${dma(desde)}${deUnDia > 0 ? `, ${deUnDia} de un solo día` : ''}`}</p>}
      <table aria-label={`Rachas de ${t.nombre}`} className="mt-2 w-full border-collapse">
        <thead>
          <tr className="text-[11px] text-azul-gris">
            <th scope="col" className="py-1 pr-2 text-left font-semibold whitespace-nowrap">Del – al</th>
            <th scope="col" className="px-2 py-1 text-right font-semibold">Días</th>
            <th scope="col" className="px-2 py-1 text-left font-semibold">Qué la cortó</th>
          </tr>
        </thead>
        <tbody>
          {(todas ? t.rachas : t.rachas.slice(0, RACHAS_VISIBLES)).map((r) => (
            <tr key={r.desde} className="border-t border-borde-input">
              <td className={`${CELDA} pl-0 whitespace-nowrap tabular-nums`}>{fechasTramo(r)}</td>
              <td className={`${CELDA} text-right font-semibold tabular-nums`}>{r.dias}</td>
              <td className={CELDA}>{textoCorte(r)}{esRecord(r, t) && <>{' '}<span className="d100-record">récord</span></>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {n > RACHAS_VISIBLES && (
        <button type="button" onClick={() => setTodas((v) => !v)} className="mt-2 text-[12px] font-semibold text-texto-accion underline underline-offset-2 max-md:min-h-11">
          {todas ? `Ver solo las ${RACHAS_VISIBLES} últimas` : `Ver las ${n}`}
        </button>
      )}
    </section>
  )
}

/** Un mes del dibujo: al pasar, enfocar o tocar, de qué fechas es su mejor tramo. */
function Zona({ m, abierta, onRaton, onFoco, onCerrar }: {
  m: MesDias100; abierta: boolean; onRaton: (dentro: boolean) => void; onFoco: (dentro: boolean) => void; onCerrar: () => void
}) {
  const mes = nombreMes(m.mes)
  return (
    <Popover open={abierta} onOpenChange={(v) => { if (!v) onCerrar() }}>
      <PopoverAnchor asChild>
        <button
          type="button"
          data-zona
          aria-label={`${mayus(mes)}: mejor tramo ${fmt(m.mejorTramo)}, del ${dm(m.desde)} al ${dm(m.hasta)}; objetivo ${fmt(m.objetivo)}`}
          onMouseEnter={() => onRaton(true)}
          onMouseLeave={() => onRaton(false)}
          onFocus={() => onFoco(true)}
          onBlur={() => onFoco(false)}
        />
      </PopoverAnchor>
      {abierta && (
        <PopoverContent
          role="tooltip"
          collisionPadding={8}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onFocusOutside={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => { if ((e.target as HTMLElement).closest('[data-zona]')) e.preventDefault() }}
          className="pointer-events-none w-max max-w-[280px] rounded-lg border-borde-input px-3 py-2.5 text-[12px] text-azul-medio [[data-radix-popper-content-wrapper]:has(>&)]:pointer-events-none"
        >
          <p className="text-[11px] text-azul-gris">{mayus(mes)}</p>
          <p className="text-[18px] leading-snug font-bold text-azul-noche">{fmt(m.mejorTramo)} <span className="text-[12px] font-normal text-azul-gris">mejor tramo</span></p>
          <p>{`Del ${dm(m.desde)} al ${dm(m.hasta)}`}</p>
          <p className="mt-1.5 border-t border-borde-input pt-1.5 font-semibold">{`Objetivo de ${mes}: ${fmt(m.objetivo)}`}</p>
        </PopoverContent>
      )}
    </Popover>
  )
}

function Dibujo({ meses }: { meses: MesDias100[] }) {
  const { marcas, y } = escala(meses)
  const [raton, setRaton] = useState<string | null>(null)
  const [foco, setFoco] = useState<string | null>(null)
  // Una sola burbuja: manda el ratón; al salir, vuelve la del mes con el foco.
  const abierto = raton ?? foco
  const cerrar = () => { setRaton(null); setFoco(null) }
  const x = (i: number) => `${(100 * (i + 0.5)) / meses.length}%`
  const alto = (v: number) => `${y(v)}%`
  const linea = (valor: (m: MesDias100) => number, clase: string) => meses.slice(1).map((m, i) => (
    <line key={m.mes} className={clase} x1={x(i)} y1={alto(valor(meses[i]))} x2={x(i + 1)} y2={alto(valor(m))} />
  ))
  return (
    <div className="d100-lienzo">
      {marcas.map((k) => <span key={k} aria-hidden="true" className="d100-marca text-azul-gris" style={{ top: alto(k) }}>{k}</span>)}
      <svg aria-hidden="true">
        {marcas.map((k) => <line key={k} className="d100-linea-rejilla" x1="0" x2="100%" y1={alto(k)} y2={alto(k)} />)}
        {linea((m) => m.objetivo, 'd100-linea-objetivo')}
        {linea((m) => m.mejorTramo, 'd100-linea-tramo')}
        {meses.map((m, i) => <circle key={m.mes} className="d100-punto" cx={x(i)} cy={alto(m.mejorTramo)} r="4.5" />)}
      </svg>
      <div className="d100-zonas">
        {meses.map((m) => (
          <Zona
            key={m.mes}
            m={m}
            abierta={m.mes === abierto}
            onRaton={(dentro) => setRaton(dentro ? m.mes : null)}
            onFoco={(dentro) => { setFoco(dentro ? m.mes : null); if (dentro) setRaton(null) }}
            onCerrar={cerrar}
          />
        ))}
      </div>
    </div>
  )
}

function SinObjetivo({ jornadas, hacenFalta }: { jornadas: number; hacenFalta: number }) {
  // Enteras: con 19,6 aún no tiene las 20.
  const lleva = Math.min(Math.floor(jornadas), hacenFalta)
  return (
    <>
      <p className="mt-0.5 text-[12px]">
        {lleva < hacenFalta
          ? `Aún no tiene objetivo: lleva ${lleva} de las ${hacenFalta} jornadas que hacen falta.`
          : `Aún no tiene objetivo. Ya lleva las ${hacenFalta} jornadas que hacen falta.`}
      </p>
      <div role="img" aria-label={`${lleva} de ${hacenFalta} jornadas`} className="d100-avance">
        <span style={{ width: `${(100 * lleva) / hacenFalta}%` }} />
      </div>
    </>
  )
}

function CajaTramo({ t, jornadasTramo }: { t: FilaDias100; jornadasTramo: number }) {
  const movil = useEsMovil()
  const meses = [...t.meses].sort((a, b) => a.mes.localeCompare(b.mes)).slice(movil ? -MESES_VISIBLES_MOVIL : -MESES_VISIBLES)
  if (meses.length === 0) {
    return (
      <section className={CAJA}>
        <h3 className={TITULO}>Mejor tramo y objetivo</h3>
        {t.conObjetivo ? <p className="mt-0.5 text-[12px] text-azul-gris">Sin datos todavía</p> : <SinObjetivo jornadas={t.jornadas} hacenFalta={jornadasTramo} />}
      </section>
    )
  }
  const lectura = lecturaTramo(meses)
  return (
    <section className={CAJA}>
      <h3 className={TITULO}>Mejor tramo y objetivo, mes a mes</h3>
      <p className="mt-0.5 text-[12px]">{lectura ?? `Del ${dm(meses[0].desde)} al ${dm(meses[0].hasta)}`}</p>
      <div className="d100-evo" style={{ '--d100-n': meses.length } as CSSProperties}>
        {meses.length > 1 && <Dibujo meses={meses} />}
        <table aria-label={`Mejor tramo y objetivo de ${t.nombre} por mes`}>
          <thead>
            <tr className="text-azul-gris">
              <td />
              {meses.map((m) => <th key={m.mes} scope="col">{nombreMes(m.mes).slice(0, 3)}</th>)}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row"><span aria-hidden="true" className="d100-muestra" />Mejor tramo</th>
              {meses.map((m) => <td key={m.mes}>{fmt(m.mejorTramo)}</td>)}
            </tr>
            <tr>
              <th scope="row"><span aria-hidden="true" className="d100-muestra d100-muestra-objetivo" />Objetivo</th>
              {meses.map((m) => <td key={m.mes}>{fmt(m.objetivo)}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  )
}

/** Lo que sale al desplegar un técnico (spec 2026-12-29-progreso-tecnicos §7): sus rachas y su mejor tramo mes a mes. */
export function Desglose({ t, datos }: { t: FilaDias100; datos: Dias100 }) {
  return (
    <div className="grid grid-cols-1 items-start gap-3 whitespace-normal max-md:gap-2 xl:grid-cols-2">
      <CajaRachas t={t} desde={datos.desde} />
      <CajaTramo t={t} jornadasTramo={datos.jornadasTramo} />
    </div>
  )
}
