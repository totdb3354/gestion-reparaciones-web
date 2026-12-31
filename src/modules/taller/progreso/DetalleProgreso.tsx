import type { DiaProgreso, MiProgreso } from '@/shared/api/client'
import { BarraFuego } from './fuego/BarraFuego'
import { MiniLlama } from './fuego/MiniLlama'
import { dias, etiquetaDe, type Mensaje } from './mensajes'
import { Porcentaje } from './Porcentaje'
import { CORTES_NIVEL, escalonDe, nivelDe } from './tramos'

const NB = '\u00a0'
const LETRAS = ['D', 'L', 'M', 'X', 'J', 'V', 'S']
const LEIDO = { SUMA: 'al 100 %', CORTA: 'sin llegar al 100 %', NEUTRO: 'no cuenta' } as const

function Dia({ dia }: { dia: DiaProgreso }) {
  const letra = LETRAS[new Date(`${dia.fecha}T00:00:00Z`).getUTCDay()]
  return (
    <li>
      <span aria-hidden="true" className="pc-marca">
        {dia.resultado === 'SUMA' ? <MiniLlama className="pc-mini" /> : <i className={dia.resultado === 'CORTA' ? 'pc-corta' : 'pc-neutro'} />}
      </span>
      {`${letra}${NB}${Number(dia.fecha.slice(8))}`}
      <span className="sr-only">: {LEIDO[dia.resultado]}</span>
    </li>
  )
}

/** Hoy no tiene resultado todavía: solo puede sumar (spec §4). */
function Hoy({ pct }: { pct: number | null }) {
  const suma = pct !== null && pct >= 100
  return (
    <li className="pc-hoy">
      <span aria-hidden="true" className="pc-marca">
        {suma ? <MiniLlama viva className="pc-mini" /> : <i className={pct === null ? 'pc-neutro' : 'pc-corta'} />}
      </span>
      Hoy
      <span className="sr-only">: {suma ? 'al 100 %' : pct === null ? 'no cuenta' : 'en marcha'}</span>
    </li>
  )
}

/** El detalle del progreso (spec 2026-12-29-progreso-tecnicos §6.2): lo de dentro del panel (escritorio) o de la hoja (móvil). */
export function DetalleProgreso({ progreso: p, mensaje }: { progreso: MiProgreso; mensaje: Mensaje }) {
  const nivel = p.pct === null ? 0 : nivelDe(escalonDe(p.pct))
  return (
    <div className="pc-detalle">
      {p.pct !== null && (
        <>
          <Porcentaje pct={p.pct} className="pc-grande" />
          <BarraFuego pct={p.pct} terminado={p.terminado} tamano="detalle" etiqueta={etiquetaDe(p)} />
          <p data-testid="progreso-mensaje" className="pc-mensaje">
            {mensaje.tipo === 'terminado' && <span aria-hidden="true" className="pc-hecho">✓</span>}
            {mensaje.texto}
            {mensaje.fino && <span className="pc-fino"> {mensaje.fino}</span>}
          </p>
          {nivel >= 2 && (
            <ul aria-label="Llamas de hoy" className="pc-seccion pc-niveles">
              {CORTES_NIVEL.map((c) => (
                <li key={c.nivel} className={nivel >= c.nivel ? 'pc-ya' : undefined}>
                  <MiniLlama nivel={c.nivel} apagada={nivel < c.nivel} className="pc-mini" />
                  {`${c.desde}${NB}%`}
                  <span className="sr-only">: {nivel >= c.nivel ? 'encendida' : 'apagada'}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {p.conObjetivo && (
        <div className="pc-seccion">
          <div className="pc-rachas">
            <div data-testid="progreso-racha" className="pc-racha">
              <MiniLlama viva apagada={p.racha === 0} className="pc-mini" />
              <p><span>Racha</span><b>{dias(p.racha)}</b></p>
            </div>
            <p data-testid="progreso-mejor" className="pc-mejor"><span>{p.esRecord ? 'Nueva mejor racha' : 'Tu mejor racha'}</span><b>{dias(p.mejor)}</b></p>
          </div>
          <ul aria-label="Últimos diez días" className="pc-dias">
            {p.dias.map((d) => <Dia key={d.fecha} dia={d} />)}
            <Hoy pct={p.pct} />
          </ul>
        </div>
      )}
    </div>
  )
}
