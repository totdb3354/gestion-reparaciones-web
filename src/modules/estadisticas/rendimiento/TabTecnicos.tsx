import { Fragment, useState } from 'react'
import type { EquipoRendimiento, FilaTecnicoRendimiento, GrupoRendimiento, ObjetivosRendimiento } from '@/shared/api/client'
import { useObjetivos, useVistaTecnicos } from './api'
import { CLASE_COLOR, colorCifra, ETIQUETA_GRUPO, flecha, fmt } from './formato'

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
function Explicacion({ f, obj, posventa }: { f: FilaTecnicoRendimiento; obj: ObjetivosRendimiento; posventa: boolean }) {
  const lineas: string[] = []
  if (posventa) {
    // Posventa no tiene objetivo: no hay fórmula que explicar.
  } else if (f.usaMediana) {
    lineas.push('Sin jornadas con puntos propias: se usa la mediana del taller')
  } else if (f.objetivo == null) {
    lineas.push(`Con menos de ${obj.minObjetivo} jornadas aún no tiene objetivo`)
  } else {
    const terminos: string[] = []
    if (f.mediaGrupo != null && f.mediaGrupo > f.nivel) terminos.push(`${obj.pesoMedia} % × (${fmt(f.mediaGrupo)} − ${fmt(f.nivel)})`)
    if (f.mejorGrupo != null && f.mejorGrupo > f.nivel) terminos.push(`${obj.pesoMejor} % × (${fmt(f.mejorGrupo)} − ${fmt(f.nivel)})`)
    if (terminos.length === 0) lineas.push('Es el mejor del grupo: su objetivo es su nivel')
    else lineas.push(`${[fmt(f.nivel), ...terminos].join(' + ')} = ${fmt(f.objetivo)}`)
  }
  if (f.jornadas < obj.minEquipo) lineas.push(`Hasta ${obj.minEquipo} jornadas no cuenta en la media, el mejor ni la mediana del grupo`)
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

function FilaTecnico({ f, obj, posventa }: { f: FilaTecnicoRendimiento; obj: ObjetivosRendimiento; posventa: boolean }) {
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
        {!posventa && <td className={CELDA}>{fmt(f.objetivo)}</td>}
        <Cifra valor={f.esteMes} clase={color(f.esteMes)} anterior={f.mesAnterior} />
        <Cifra valor={f.mesAnterior} clase={color(f.mesAnterior)} />
        <Cifra valor={f.estaSemana} clase={color(f.estaSemana)} anterior={f.semanaAnterior} />
        <Cifra valor={f.semanaAnterior} clase={color(f.semanaAnterior)} />
        <td className={CELDA}>{f.horasExtraMes ? `${fmt(f.horasExtraMes)} h` : '—'}</td>
      </tr>
      {abierta && (
        <tr className="bg-fondo-gestion">
          <td colSpan={posventa ? CABECERAS.length - 1 : CABECERAS.length} className="px-4 py-2.5">
            <Explicacion f={f} obj={obj} posventa={posventa} />
          </td>
        </tr>
      )}
    </>
  )
}

function FilaEquipo({ e, posventa }: { e: EquipoRendimiento; posventa: boolean }) {
  return (
    <tr className="border-t-2 border-borde-input italic text-azul-gris">
      <td className="sticky left-0 bg-superficie px-3 py-2 text-left text-[13px]">Media del grupo</td>
      <td className={CELDA}>{fmt(e.nivel)}</td>
      {!posventa && <td className={CELDA}>{fmt(e.objetivo)}</td>}
      <td className={CELDA}>{fmt(e.esteMes)}</td>
      <td className={CELDA}>{fmt(e.mesAnterior)}</td>
      <td className={CELDA}>{fmt(e.estaSemana)}</td>
      <td className={CELDA}>{fmt(e.semanaAnterior)}</td>
      <td className={CELDA}>{e.horasExtraMes ? `${fmt(e.horasExtraMes)} h` : '—'}</td>
    </tr>
  )
}

function TablaGrupo({ g, obj }: { g: GrupoRendimiento; obj: ObjetivosRendimiento }) {
  const posventa = g.papel === 'POSVENTA'
  const titulo = ETIQUETA_GRUPO[g.papel] ?? g.papel
  const cabeceras = posventa ? CABECERAS.filter((c) => c !== 'Objetivo') : CABECERAS
  return (
    <div className="rounded-xl bg-superficie p-3 shadow-sm md:p-4">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3">
        <h2 className="text-[14px] font-bold text-azul-medio">{titulo}</h2>
        {(g.media != null || g.mejor != null) && <span className="text-[12px] text-azul-gris">{`media ${fmt(g.media)} · mejor ${fmt(g.mejor)}`}</span>}
        {posventa && <span className="text-[12px] text-azul-gris">sin objetivo: no se compara con nadie</span>}
      </div>
      <div className="overflow-x-auto">
        <table aria-label={titulo} className="w-full border-collapse">
          <thead>
            <tr>
              {cabeceras.map((c, i) => (
                <th key={c} className={`px-3 py-2 text-[11px] font-semibold text-azul-gris ${i === 0 ? 'sticky left-0 bg-superficie text-left' : 'text-right'}`}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {g.filas.map((f) => <FilaTecnico key={f.idTec} f={f} obj={obj} posventa={posventa} />)}
            <FilaEquipo e={g.equipo} posventa={posventa} />
          </tbody>
        </table>
      </div>
    </div>
  )
}

/** Pestaña «Técnicos»: el taller arriba y una tabla por grupo (media, mejor y fila «Media del grupo» ya vienen del servidor). */
export function TabTecnicos() {
  const vista = useVistaTecnicos()
  const objetivos = useObjetivos()
  if (vista.isError || objetivos.isError) return <p role="alert" className="text-[13px] text-texto-error">No se pudieron cargar los datos de rendimiento.</p>
  if (!vista.data || !objetivos.data) return <p className="text-[13px] text-azul-gris">Cargando…</p>
  const { taller, grupos } = vista.data
  return (
    <>
      <p className="text-[13px] text-azul-medio">
        <strong>Taller</strong> · <span className="font-semibold">{fmt(taller.esteMes)}</span> puntos al día este mes
        <Comparacion actual={taller.esteMes} anterior={taller.mesAnterior} frente /> ·{' '}
        <span className="font-semibold">{fmt(taller.estaSemana)}</span> esta semana
        <Comparacion actual={taller.estaSemana} anterior={taller.semanaAnterior} />
      </p>
      {grupos.map((g) => <TablaGrupo key={g.papel} g={g} obj={objetivos.data} />)}
    </>
  )
}
