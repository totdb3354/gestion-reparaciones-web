import { Fragment, useState } from 'react'
import type { EquipoRendimiento, FilaApoyoRendimiento, FilaTecnicoRendimiento, ObjetivosRendimiento, ProduccionRendimiento, VistaTecnicos } from '@/shared/api/client'
import { useObjetivos, useVistaTecnicos } from './api'
import { CLASE_COLOR, colorCifra, flecha, fmt } from './formato'

const CABECERAS = ['Técnico', 'Nivel', 'Mejor tramo', 'Mejor semana', 'Objetivo', 'Este mes', 'Mes anterior', 'Esta semana', 'Semana anterior', 'Horas extra']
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

/** «2026-10-06» → «06/10». */
const dm = (iso: string | null | undefined) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '')

function CeldaTramo({ valor, debajo }: { valor: number | null | undefined; debajo: string }) {
  return (
    <td className={CELDA}>
      {fmt(valor)}
      {valor != null && <span className="block text-[10px] text-azul-gris">{debajo}</span>}
    </td>
  )
}

/** Cómo sale el objetivo del técnico (spec §8): su mejor tramo (`racha` en la API), más una parte de lo que la media y la referencia lo superan. */
function Explicacion({ f, obj, v }: { f: FilaTecnicoRendimiento; obj: ObjetivosRendimiento; v: VistaTecnicos }) {
  const lineas: { texto: string; cuenta?: boolean }[] = []
  if (f.usaMediana) {
    lineas.push({ texto: 'Sin jornadas con puntos propias: se usa la mediana del taller' })
  } else if (f.racha == null || f.objetivo == null) {
    lineas.push({ texto: `Con menos de ${obj.minObjetivo} jornadas aún no tiene mejor tramo ni objetivo` })
  } else {
    if (f.idTec === v.idMejor && v.referencia != null) {
      const promedia = v.semanaMejor != null && v.mejor != null && (v.semanaMejor + v.mejor) / 2 >= v.mejor
      lineas.push({ cuenta: true, texto: promedia
        ? `Es el mejor del equipo: referencia = (mejor semana ${fmt(v.semanaMejor)} + mejor tramo ${fmt(v.mejor)}) ÷ 2 = ${fmt(v.referencia)}`
        : `Es el mejor del equipo: referencia = su mejor tramo (${fmt(v.referencia)})` })
    }
    const terminos: string[] = []
    if (v.media != null && v.media > f.racha) terminos.push(`${obj.pesoMedia} % × (${fmt(v.media)} − ${fmt(f.racha)})`)
    if (v.referencia != null && v.referencia > f.racha) terminos.push(`${obj.pesoMejor} % × (${fmt(v.referencia)} − ${fmt(f.racha)})`)
    lineas.push({ cuenta: true, texto: terminos.length === 0 ? `Su objetivo es su mejor tramo: ${fmt(f.objetivo)}` : `${[fmt(f.racha), ...terminos].join(' + ')} = ${fmt(f.objetivo)}` })
    const semana = f.semana != null ? ` · Mejor semana: ${fmt(f.semana)} la del ${dm(f.semanaDesde)} (${f.semanaDias} días)` : ''
    lineas.push({ texto: `Mejor tramo: ${obj.minObjetivo} jornadas seguidas del ${dm(f.rachaDesde)} al ${dm(f.rachaHasta)} (${f.rachaDias} días)${semana} · Nivel: ${fmt(f.nivel)} en ${fmt(f.jornadas, 0)} jornadas del año` })
  }
  if (f.jornadas < obj.minEquipo) lineas.push({ texto: `Hasta ${obj.minEquipo} jornadas no cuenta en la media, el mejor ni la mediana del equipo` })
  return (
    <div className="sticky left-4 flex max-w-[calc(100vw-4rem)] flex-col max-md:max-w-[calc(100vw-5.5rem)] gap-1">
      {lineas.map((l) => <p key={l.texto} className={`text-[12px] text-azul-medio ${l.cuenta ? 'font-semibold' : ''}`}>{l.texto}</p>)}
      {f.mesPorCategoria.length > 0 && (
        <p className="text-[12px] text-azul-gris">
          Puntos del mes por tipo:{' '}
          {f.mesPorCategoria.map((c, i) => (
            <Fragment key={c.categoria}>
              {i > 0 && ' · '}
              <span>{c.categoria}</span> <span>{fmt(c.puntos)}</span> <span>({c.unidades} u.)</span>
            </Fragment>
          ))}
        </p>
      )}
    </div>
  )
}

function FilaTecnico({ f, obj, v }: { f: FilaTecnicoRendimiento; obj: ObjetivosRendimiento; v: VistaTecnicos }) {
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
        <CeldaTramo valor={f.racha} debajo={`${dm(f.rachaDesde)} – ${dm(f.rachaHasta)}`} />
        <CeldaTramo valor={f.semana} debajo={`sem. del ${dm(f.semanaDesde)}`} />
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
            <Explicacion f={f} obj={obj} v={v} />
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
      <td className={CELDA}>{fmt(e.racha)}</td>
      <td className={CELDA}>—</td>
      <td className={CELDA}>{fmt(e.objetivo)}</td>
      <td className={CELDA}>{fmt(e.esteMes)}</td>
      <td className={CELDA}>{fmt(e.mesAnterior)}</td>
      <td className={CELDA}>{fmt(e.estaSemana)}</td>
      <td className={CELDA}>{fmt(e.semanaAnterior)}</td>
      <td className={CELDA}>{e.horasExtraMes ? `${fmt(e.horasExtraMes)} h` : '—'}</td>
    </tr>
  )
}

function textoEquipo(v: VistaTecnicos): string | null {
  if (v.media == null) return null
  const mejor = v.filas.find((f) => f.idTec === v.idMejor)
  const partes = [`media de los mejores tramos ${fmt(v.media)}`]
  if (mejor) partes.push(`mejor: ${mejor.nombre} (mejor tramo ${fmt(v.mejor)} · mejor semana ${fmt(v.semanaMejor)})`)
  else if (v.mejor != null) partes.push(`mejor: ${fmt(v.mejor)} · mejor semana ${fmt(v.semanaMejor)}`)
  if (v.referencia != null) partes.push(`referencia ${fmt(v.referencia)}`)
  return partes.join(' · ')
}

function TablaEquipo({ v, obj }: { v: VistaTecnicos; obj: ObjetivosRendimiento }) {
  return (
    <div className="rounded-xl bg-superficie p-3 shadow-sm md:p-4">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3">
        <h2 className="text-[14px] font-bold text-azul-medio">Equipo</h2>
        {textoEquipo(v) && <span className="text-[12px] text-azul-gris">{textoEquipo(v)}</span>}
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
            {v.filas.map((f) => <FilaTecnico key={f.idTec} f={f} obj={obj} v={v} />)}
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

/** Pestaña «Técnicos»: un solo equipo (Taller) con su media, su mejor y la fila «Media del equipo», y el apoyo aparte.
 *  La explicación usa los valores con que se calculó el mes (`parametros`, spec §6 «el día 1 de verdad»), así la cuenta
 *  cuadra aunque se haya guardado otra cosa en Objetivos; solo un mes sin ellos guardados cae en los de Objetivos. */
export function TabTecnicos() {
  const vista = useVistaTecnicos()
  // Objetivos solo hace falta si el mes no trae sus valores: así no se pide nada que no se usa.
  const objetivos = useObjetivos({ enabled: vista.data != null && vista.data.parametros == null })
  const error = <p role="alert" className="text-[13px] text-texto-error">No se pudieron cargar los datos de rendimiento.</p>
  const cargando = <p className="text-[13px] text-azul-gris">Cargando…</p>
  if (vista.isError) return error
  if (!vista.data) return cargando
  const obj = vista.data.parametros ?? objetivos.data
  if (!obj) return objetivos.isError ? error : cargando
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
      <TablaEquipo v={vista.data} obj={obj} />
      <TablaApoyo filas={apoyo} />
    </>
  )
}
