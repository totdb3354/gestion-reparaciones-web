import { Fragment, useState } from 'react'
import type { EquipoRendimiento, FilaApoyoRendimiento, FilaTecnicoRendimiento, ObjetivosRendimiento, ProduccionRendimiento, VistaTecnicos } from '@/shared/api/client'
import { useObjetivos, useVistaTecnicos } from './api'
import { CLASE_COLOR, colorCifra, flecha, fmt } from './formato'

const CABECERAS = ['Técnico', 'Nivel', 'Objetivo', 'Este mes', 'Mes anterior', 'Esta semana', 'Semana anterior', 'Horas extra']
const CELDA = 'px-3 py-2 text-right text-[13px] whitespace-nowrap'

function Flecha({ actual, anterior }: { actual: number | null; anterior: number | null }) {
  const f = flecha(actual, anterior)
  if (!f) return null
  return <span className={`ml-1 text-[10px] ${f.sube ? 'text-recibido-text' : 'text-texto-error'}`}>{f.simbolo} {f.texto}</span>
}

/** «(▲ 10,3 frente al anterior)»: entre paréntesis y con lo que compara; sin cifra anterior, nada. */
function Comparacion({ actual, anterior, frente }: { actual: number | null; anterior: number | null; frente?: boolean }) {
  const f = flecha(actual, anterior)
  if (!f) return null
  return <span className={f.sube ? 'text-recibido-text' : 'text-texto-error'}>{' '}({f.simbolo} {f.texto}{frente ? ' frente al anterior' : ''})</span>
}

function Cifra({ valor, clase, anterior }: { valor: number | null; clase: string; anterior?: number | null }) {
  return (
    <td className={CELDA}>
      <span className={`font-semibold ${clase}`}>{fmt(valor)}</span>
      {anterior !== undefined && <Flecha actual={valor} anterior={anterior} />}
    </td>
  )
}

/** Cómo sale el objetivo del técnico (spec §12.2): cada término solo si su referencia existe y supera su nivel. */
function Explicacion({ f, obj }: { f: FilaTecnicoRendimiento; obj: ObjetivosRendimiento }) {
  const lineas: string[] = []
  if (f.usaMediana) {
    lineas.push('Sin jornadas con puntos propias: se usa la mediana del taller')
  } else if (f.objetivo == null) {
    lineas.push(`Con menos de ${obj.minObjetivo} jornadas aún no tiene objetivo`)
  } else {
    const terminos: string[] = []
    if (f.mediaGrupo != null && f.mediaGrupo > f.nivel) terminos.push(`${obj.pesoMedia} % × (${fmt(f.mediaGrupo)} − ${fmt(f.nivel)})`)
    if (f.mejorGrupo != null && f.mejorGrupo > f.nivel) terminos.push(`${obj.pesoMejor} % × (${fmt(f.mejorGrupo)} − ${fmt(f.nivel)})`)
    if (terminos.length === 0) lineas.push('Es el mejor del equipo: su objetivo es su nivel')
    else lineas.push(`${[fmt(f.nivel), ...terminos].join(' + ')} = ${fmt(f.objetivo)}`)
  }
  if (f.jornadas < obj.minEquipo) lineas.push(`Hasta ${obj.minEquipo} jornadas no cuenta en la media, el mejor ni la mediana del equipo`)
  return (
    <div className="flex flex-col gap-1">
      {lineas.map((l) => <p key={l} className="text-[12px] text-azul-medio">{l}</p>)}
      {f.mesPorCategoria.length > 0 && (
        <p className="text-[12px] text-azul-gris">
          Puntos del mes por tipo:{' '}
          {f.mesPorCategoria.map((c, i) => (
            <Fragment key={c.categoria}>
              {i > 0 && ' · '}
              <span>{c.categoria}</span> <span>{fmt(c.puntos)}</span>
            </Fragment>
          ))}
        </p>
      )}
    </div>
  )
}

function FilaTecnico({ f, obj }: { f: FilaTecnicoRendimiento; obj: ObjetivosRendimiento }) {
  const [abierta, setAbierta] = useState(false)
  const color = (v: number | null) => CLASE_COLOR[colorCifra(v, f.nivel, f.objetivo)]
  const etiqueta = f.usaMediana
    ? 'usa la mediana del taller'
    : f.jornadas < obj.minEquipo
      ? `${fmt(f.jornadas, 0)}/${obj.minEquipo} jornadas: aún no cuenta en el equipo`
      : null
  return (
    <>
      <tr className="border-t border-borde-input">
        <td className="sticky left-0 bg-superficie px-3 py-2 text-left">
          <button type="button" aria-expanded={abierta} onClick={() => setAbierta((a) => !a)} className="text-left text-[13px] font-semibold text-azul-medio">
            <span aria-hidden="true">{abierta ? '▼' : '▶'} </span><span>{f.nombre}</span>
          </button>
          {etiqueta && <div className="text-[10px] text-azul-gris">{etiqueta}</div>}
          {f.horarioPropio && <div className="text-[10px] text-azul-gris">jornada reducida</div>}
        </td>
        <td className={CELDA}>{fmt(f.nivel)}</td>
        <td className={CELDA}>{fmt(f.objetivo)}</td>
        <Cifra valor={f.esteMes} clase={color(f.esteMes)} anterior={f.mesAnterior} />
        <Cifra valor={f.mesAnterior} clase={color(f.mesAnterior)} />
        <Cifra valor={f.estaSemana} clase={color(f.estaSemana)} anterior={f.semanaAnterior} />
        <Cifra valor={f.semanaAnterior} clase={color(f.semanaAnterior)} />
        <td className={CELDA}>{f.horasExtraMes ? `${fmt(f.horasExtraMes)} h` : '—'}</td>
      </tr>
      {abierta && (
        <tr className="bg-fondo-gestion">
          <td colSpan={CABECERAS.length} className="px-4 py-2.5">
            <Explicacion f={f} obj={obj} />
          </td>
        </tr>
      )}
    </>
  )
}

function FilaEquipo({ e }: { e: EquipoRendimiento }) {
  return (
    <tr className="border-t-2 border-borde-input italic text-azul-gris">
      <td className="sticky left-0 bg-superficie px-3 py-2 text-left text-[13px]">Media del equipo</td>
      <td className={CELDA}>{fmt(e.nivel)}</td>
      <td className={CELDA}>{fmt(e.objetivo)}</td>
      <td className={CELDA}>{fmt(e.esteMes)}</td>
      <td className={CELDA}>{fmt(e.mesAnterior)}</td>
      <td className={CELDA}>{fmt(e.estaSemana)}</td>
      <td className={CELDA}>{fmt(e.semanaAnterior)}</td>
      <td className={CELDA}>{e.horasExtraMes ? `${fmt(e.horasExtraMes)} h` : '—'}</td>
    </tr>
  )
}

function TablaEquipo({ v, obj }: { v: VistaTecnicos; obj: ObjetivosRendimiento }) {
  return (
    <div className="rounded-xl bg-superficie p-3 shadow-sm md:p-4">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3">
        <h2 className="text-[14px] font-bold text-azul-medio">Equipo</h2>
        {(v.media != null || v.mejor != null) && <span className="text-[12px] text-azul-gris">{`media ${fmt(v.media)} · mejor ${fmt(v.mejor)}`}</span>}
      </div>
      <div className="overflow-x-auto">
        <table aria-label="Equipo" className="w-full border-collapse">
          <thead>
            <tr>
              {CABECERAS.map((c, i) => (
                <th key={c} className={`px-3 py-2 text-[11px] font-semibold text-azul-gris ${i === 0 ? 'sticky left-0 bg-superficie text-left' : 'text-right'}`}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {v.filas.map((f) => <FilaTecnico key={f.idTec} f={f} obj={obj} />)}
            <FilaEquipo e={v.equipo} />
          </tbody>
        </table>
      </div>
    </div>
  )
}

const CABECERAS_APOYO = ['Técnico', 'Este mes', 'Mes anterior', 'Esta semana', 'Semana anterior']

/** El apoyo no tiene nivel ni objetivo ni entra en la media: solo «puntos (teléfonos)». */
function TablaApoyo({ filas }: { filas: FilaApoyoRendimiento[] }) {
  if (filas.length === 0) return null
  const cifra = (puntos: number, telefonos: number) => `${fmt(puntos)} (${telefonos})`
  return (
    <div className="rounded-xl bg-superficie p-3 shadow-sm md:p-4">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3">
        <h2 className="text-[14px] font-bold text-azul-medio">Apoyo</h2>
        <span className="text-[12px] text-azul-gris">no cuenta en el rendimiento del equipo; sí en lo que genera el taller</span>
      </div>
      <div className="overflow-x-auto">
        <table aria-label="Apoyo" className="w-full border-collapse">
          <thead>
            <tr>
              {CABECERAS_APOYO.map((c, i) => (
                <th key={c} className={`px-3 py-2 text-[11px] font-semibold text-azul-gris ${i === 0 ? 'sticky left-0 bg-superficie text-left' : 'text-right'}`}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.idTec} className="border-t border-borde-input">
                <td className="sticky left-0 bg-superficie px-3 py-2 text-left text-[13px] font-semibold text-azul-medio">{f.nombre}</td>
                <td className={CELDA}>{cifra(f.puntosMes, f.telefonosMes)}</td>
                <td className={CELDA}>{cifra(f.puntosMesAnterior, f.telefonosMesAnterior)}</td>
                <td className={CELDA}>{cifra(f.puntosSemana, f.telefonosSemana)}</td>
                <td className={CELDA}>{cifra(f.puntosSemanaAnterior, f.telefonosSemanaAnterior)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-1 text-[11px] text-azul-gris">puntos (teléfonos)</p>
    </div>
  )
}

function Produccion({ p }: { p: ProduccionRendimiento }) {
  return (
    <p className="text-[13px] text-azul-medio">
      {`Lo que genera el taller este mes: ${fmt(p.puntos)} puntos y ${p.telefonos} teléfonos`}
      {` · + ${fmt(p.puntosExtra)} de horas extra (${p.telefonosExtra} teléfonos)`}
      {` · + ${fmt(p.puntosApoyo)} de apoyo (${p.telefonosApoyo} teléfonos)`}
    </p>
  )
}

/** Pestaña «Técnicos»: un solo equipo (Taller) con su media, su mejor y la fila «Media del equipo», y el apoyo aparte. */
export function TabTecnicos() {
  const vista = useVistaTecnicos()
  const objetivos = useObjetivos()
  if (vista.isError || objetivos.isError) return <p role="alert" className="text-[13px] text-texto-error">No se pudieron cargar los datos de rendimiento.</p>
  if (!vista.data || !objetivos.data) return <p className="text-[13px] text-azul-gris">Cargando…</p>
  const { taller, produccion, apoyo } = vista.data
  return (
    <>
      <p className="text-[13px] text-azul-medio">
        <strong>Taller</strong> · <span className="font-semibold">{fmt(taller.esteMes)}</span> puntos al día este mes
        <Comparacion actual={taller.esteMes} anterior={taller.mesAnterior} frente /> ·{' '}
        <span className="font-semibold">{fmt(taller.estaSemana)}</span> esta semana
        <Comparacion actual={taller.estaSemana} anterior={taller.semanaAnterior} />
      </p>
      <Produccion p={produccion} />
      <TablaEquipo v={vista.data} obj={objetivos.data} />
      <TablaApoyo filas={apoyo} />
    </>
  )
}
