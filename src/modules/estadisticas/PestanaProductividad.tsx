import type { BarraPuntos } from '@/shared/api/client'
import { useProductividad, type Agrupacion } from './api'
import { avisoPeriodo, fmt, fmtPct, ritmo } from './formato'
import { Lineas, SelectorAgrupacion } from './graficos'
import { Aviso, CLASE_COLOR, Celda, CeldaNum, ErrorCarga, FilaGrupo, Nota, Pill, Revisar, Tabla, Tarjeta, Tarjetas, Titulo, Vacio } from './piezas'

const CATEGORIAS: [string, string][] = [['Chasis', '#a15c07'], ['Batería', '#1d4ed8'], ['Cristal', '#0f766e'], ['Pantalla', '#7c3aed'],
  ['Otras piezas', '#be185d'], ['Tareas con comentario', '#475569'], ['Pulido', '#65a30d'], ['Abrir y cerrar', '#0891b2'], ['Láser', '#94a3b8']]

/** Productividad (spec §4.4; plantilla vistaProductividad, ritmoDia, ultimaHora, tablaHorasExtra, barrasPuntos). Sin colores
 *  salvo en horas extra y ritmo del día, como el programa externo. */
export function PestanaProductividad({ periodo, agrupacion, onAgrupacion }: { periodo: string; agrupacion: Agrupacion; onAgrupacion: (a: Agrupacion) => void }) {
  const { data: d, isPlaceholderData, isError, refetch } = useProductividad(periodo, agrupacion)
  // Con keepPreviousData, mientras llega otro periodo `d` es el anterior: no se pinta bajo el nuevo. Si solo cambia la
  // agrupación, el periodo es el mismo y se deja lo que hay (la evolución avisa de que se está recargando).
  const sinDatos = !d || d.periodo.id !== periodo
  if (isError && sinDatos) return <ErrorCarga onReintentar={() => void refetch()}>No se pudo cargar este periodo. Vuelve a intentarlo en un momento.</ErrorCarga>
  if (sinDatos) return <Vacio>Cargando…</Vacio>
  const p = d.periodo, min = p.minJornadas, t = d.taller, ta = d.tallerAnterior
  // Contra el periodo anterior, con el mismo volumen mínimo: por debajo, guion (nunca 0).
  const ant = (campo: 'puntosPorJornada' | 'telPorJornada'): [string, string][] => (ta ? [['periodo anterior', ritmo(ta, min, campo)]] : [])
  const aviso = avisoPeriodo(p)
  const r = d.ritmo
  const maxPres = Math.max(0, ...r.curva.map((c) => c.horasPresencia))
  const curva = r.curva.filter((c) => c.horasPresencia >= 0.6 * maxPres)
  // Cada barra con su cifra de la tabla: por debajo del volumen mínimo no hay barra (la tabla da un guion), y la media del grupo, un guion.
  const kpiDe = (id: string) => (id.startsWith('tec:') ? d.grupos.flatMap((g) => g.tecnicos).find((f) => `tec:${f.idTec}` === id)?.kpi : d.grupos.find((g) => g.id === id)?.total)
  const barras = d.composicion.map((b) => ({ b, ok: (kpiDe(b.ambitoId)?.jornadas ?? 0) >= min && b.total > 0 })).filter((x) => x.ok || x.b.media)
  const maxTotal = Math.max(0, ...barras.filter((x) => x.ok).map((x) => x.b.total))
  const ev = d.evolucionRitmo
  // Dificultad del último punto de la serie con puntos y teléfonos por jornada (sigue la agrupación del gráfico).
  const sPuntos = ev.series.find((s) => s.nombre.startsWith('Puntos'))?.valores ?? []
  const sTel = ev.series.find((s) => s.nombre.startsWith('Teléfonos'))?.valores ?? []
  let dificultad: { etiqueta: string; v: number } | null = null
  for (let i = Math.min(sPuntos.length, sTel.length) - 1; i >= 0; i--) {
    const pp = sPuntos[i], tt = sTel[i]
    if (pp != null && tt != null && tt > 0) { dificultad = { etiqueta: ev.etiquetas[i] ?? '', v: pp / tt }; break }
  }
  const ult = r.ultimaTaller
  const ultTecnicos = r.ultimaTecnicos.filter((u) => u.dias >= 4 && u.ultimaMediana)
  const fiableDe = (id: number | null) => r.tecnicos.find((x) => x.idTec === id)?.fiable ?? true

  return (
    <>
      <div className="text-[17px] font-bold text-azul-medio">Productividad</div>
      <Nota>{p.etiqueta}. Teléfonos y puntos por jornada de 8 horas, en horario normal (un punto son 15 minutos de trabajo estándar); las horas extra, aparte.</Nota>
      <Revisar controles={d.revisar} />
      {aviso && <Aviso><b>{aviso}</b> Los totales no se comparan tal cual con un periodo completo; lo que va por jornada, como estas tarjetas, no cambia con un festivo.</Aviso>}
      <Tarjetas>
        <Tarjeta titulo="Teléfonos por jornada" grande={ritmo(t, min, 'telPorJornada')} cuenta={`${fmt(t.telefonos, 0)} teléfonos en ${fmt(t.jornadas, 1)} jornadas de 8 h`}
          comparaciones={[...ant('telPorJornada'), ['6 meses', fmt(d.taller6m.telPorJornada)]]} />
        <Tarjeta titulo="Puntos por jornada" grande={ritmo(t, min)} cuenta={`${fmt(t.puntos, 0)} puntos`}
          comparaciones={[...ant('puntosPorJornada'), ['6 meses', fmt(d.taller6m.puntosPorJornada)]]} />
        <Tarjeta titulo="Puntos por teléfono (dificultad)" grande={fmt(t.puntosPorTelefono, 2)}
          comparaciones={[...(ta ? [['periodo anterior', fmt(ta.puntosPorTelefono, 2)] as [string, string]] : []), ['6 meses', fmt(d.taller6m.puntosPorTelefono, 2)]]} />
        {t.horasExtra > 0 && (
          <Tarjeta titulo="Horas extra" grande={`${fmt(t.horasExtra, 0)} h`} cuenta={`${fmt(t.pctPuntosExtra, 0)} % de los puntos`}
            comparaciones={[['puntos por hora extra', fmt(t.puntosPorHoraExtra, 2)], ['puntos por hora normal', fmt(t.puntosPorHora, 2)], ['teléfonos en extras', fmt(t.telefonosExtra, 0)]]} />
        )}
      </Tarjetas>

      <Titulo>Por técnico</Titulo>
      <Tabla etiqueta="Por técnico" cabeceras={['Técnico', 'Teléfonos en horario normal', 'Jornadas', 'Tel./jornada', 'Puntos/jornada', 'Puntos/teléfono', 'Puntos/jornada 6 m.']}>
        {d.grupos.map((g) => (
          <GrupoFilas key={g.id} nombre={g.nombre} columnas={7}>
            {g.tecnicos.filter((f) => f.kpi.telefonos || f.kpi.puntos).map((f) => (
              <tr key={f.idTec}>
                <Celda>{f.nombre}{f.papel === 'POSVENTA' && <Pill>posventa</Pill>}</Celda>
                <CeldaNum>{fmt(f.kpi.telefonos, 0)}</CeldaNum><CeldaNum>{fmt(f.kpi.jornadas, 1)}</CeldaNum>
                <CeldaNum>{ritmo(f.kpi, min, 'telPorJornada')}</CeldaNum><CeldaNum className="font-bold">{ritmo(f.kpi, min)}</CeldaNum>
                <CeldaNum>{fmt(f.kpi.puntosPorTelefono, 2)}</CeldaNum><CeldaNum className="text-azul-gris">{fmt(f.referencia?.puntosPorJornada)}</CeldaNum>
              </tr>
            ))}
            <tr className="bg-[#f8fafc] font-bold">
              <Celda>Todo el grupo</Celda><CeldaNum>{fmt(g.total.telefonos, 0)}</CeldaNum><CeldaNum>{fmt(g.total.jornadas, 1)}</CeldaNum>
              <CeldaNum>{ritmo(g.total, min, 'telPorJornada')}</CeldaNum><CeldaNum>{ritmo(g.total, min)}</CeldaNum>
              <CeldaNum>{fmt(g.total.puntosPorTelefono, 2)}</CeldaNum><CeldaNum className="text-azul-gris">{fmt(g.referencia.puntosPorJornada)}</CeldaNum>
            </tr>
          </GrupoFilas>
        ))}
      </Tabla>
      <Nota>Sin colores: el seguimiento de cada uno frente a su objetivo está en Equipo. Puntos por jornada = teléfonos por jornada × puntos por teléfono: quien hace más chasis o anota más tareas por teléfono hace más puntos con menos teléfonos. La posventa no entra en «Todo el grupo». Con menos de {fmt(min, min % 1 ? 1 : 0)} jornadas en el periodo, guion.</Nota>

      <Titulo>De dónde salen los puntos de cada técnico</Titulo>
      <Nota>Puntos por jornada separados por tipo de trabajo, en el periodo elegido. Explica por qué alguien hace más puntos con menos teléfonos: más chasis, más tareas anotadas o menos trabajos ligeros (abrir y cerrar, pulido).</Nota>
      <div className="flex flex-col gap-1.5 rounded-xl border border-borde-input bg-white px-3.5 py-3">
        {barras.map(({ b, ok }) => <Barra key={b.ambitoId} b={b} maxTotal={maxTotal} ok={ok} />)}
        <div className="mt-1.5 flex flex-wrap gap-3 text-[11.5px] text-azul-gris">
          {CATEGORIAS.map(([n, c]) => <span key={n}><i className="mr-1.5 inline-block h-2.5 w-2.5 align-middle" style={{ background: c }} />{n}</span>)}
        </div>
      </div>
      <Nota>La suma de los tramos es exactamente los puntos por jornada de la tabla.</Nota>

      {d.horasExtra.length > 0 && (
        <>
          <Titulo>Horas extra</Titulo>
          <Nota>Lo cerrado después de la salida de cada técnico (más 15 minutos), sábados, domingos, festivos y días que su horario no trabaja. Las horas se estiman desde su hora de salida (el sábado, desde las 8:30) hasta su último cierre.</Nota>
          <Tabla etiqueta="Horas extra" cabeceras={['Técnico', 'Horas extra', 'Teléfonos', 'Puntos', 'Puntos por hora extra', 'Puntos por hora normal']}>
            {d.horasExtra.map((h) => {
              const x = h.kpi.puntosPorHoraExtra, n = h.kpi.puntosPorHora
              const cls = x != null && n ? (x >= n * 1.15 ? CLASE_COLOR.bueno : x <= n * 0.85 ? CLASE_COLOR.malo : undefined) : undefined
              return (
                <tr key={h.idTec}>
                  <Celda>{h.nombre}{h.apoyo && <Pill>apoyo</Pill>}</Celda><CeldaNum>{fmt(h.kpi.horasExtra)}</CeldaNum>
                  <CeldaNum>{fmt(h.kpi.telefonosExtra, 0)}</CeldaNum><CeldaNum>{fmt(h.kpi.puntosExtra)}</CeldaNum>
                  <CeldaNum className={cls}>{fmt(x, 2)}</CeldaNum><CeldaNum>{fmt(n, 2)}</CeldaNum>
                </tr>
              )
            })}
          </Tabla>
          <Nota>En verde, quien rinde un 15 % o más por hora en extras que en su horario normal; en rojo, un 15 % o más menos. Con pocas horas, mejor mirar el mes.</Nota>
        </>
      )}

      <Titulo>Rendimiento a lo largo del día</Titulo>
      <Nota>
        Últimas 8 semanas, de lunes a jueves y en horario normal: puntos por hora y técnico en cada media hora.{' '}
        {r.taller.tardeFrenteManana == null
          ? 'Todavía no hay datos suficientes para comparar la tarde con la mañana.'
          : <>Por la tarde (desde las 15:00) el taller rinde <b>{fmtPct(r.taller.tardeFrenteManana)}</b> frente a la mañana: {fmt(r.taller.tarde, 2)} puntos por hora, frente a {fmt(r.taller.manana, 2)}.</>}
      </Nota>
      {curva.length > 1 && <Lineas etiquetas={curva.map((c) => c.hora)} formatoEje={(h) => (h.endsWith(':00') ? `${Number(h.slice(0, 2))} h` : '')} series={[{ nombre: 'Taller', valores: curva.map((c) => c.puntosPorHora) }]} />}
      <Tabla etiqueta="Rendimiento a lo largo del día" cabeceras={['Técnico', 'Mañana', '14-15 h', 'Tarde', 'Tarde frente a mañana', 'Jornadas usadas']}>
        {r.tecnicos.map((f) => (
          <tr key={f.idTec ?? f.nombre} className={f.fiable ? undefined : 'text-texto-suave'}>
            <Celda>{f.nombre}{!f.fiable && <Pill>{f.motivo || 'no fiable'}</Pill>}{f.fiable && f.tarde == null && <Pill>sin tarde</Pill>}</Celda>
            <CeldaNum>{f.fiable ? fmt(f.manana, 2) : '–'}</CeldaNum><CeldaNum>{f.fiable ? fmt(f.mediodia, 2) : '–'}</CeldaNum>
            <CeldaNum>{f.fiable ? fmt(f.tarde, 2) : '–'}</CeldaNum>
            <CeldaNum className={f.fiable && f.tardeFrenteManana != null ? (f.tardeFrenteManana <= -30 ? CLASE_COLOR.malo : f.tardeFrenteManana >= -10 ? CLASE_COLOR.bueno : undefined) : undefined}>
              {f.fiable ? fmtPct(f.tardeFrenteManana) : '–'}
            </CeldaNum>
            <CeldaNum>{f.dias}</CeldaNum>
          </tr>
        ))}
      </Tabla>
      {r.meses.length > 0 && (
        <>
          <h3 className="mt-2 text-[13px] font-bold text-azul-medio">Mes a mes, taller</h3>
          <Tabla etiqueta="Mes a mes, taller" cabeceras={['Mes', 'Mañana', 'Tarde', 'Tarde frente a mañana', 'Jornadas usadas']}>
            {r.meses.map((m) => (
              <tr key={m.mes}><Celda>{m.mes}</Celda><CeldaNum>{fmt(m.manana, 2)}</CeldaNum><CeldaNum>{fmt(m.tarde, 2)}</CeldaNum>
                <CeldaNum>{fmtPct(m.tardeFrenteManana)}</CeldaNum><CeldaNum>{m.dias}</CeldaNum></tr>
            ))}
          </Tabla>
        </>
      )}
      {ult.ultimaMediana && (
        <>
          <h3 className="mt-2 text-[13px] font-bold text-azul-medio">La última hora: de 17:00 a 18:00 (lunes y martes)</h3>
          <Nota>
            Ya no salen envíos, pero la jornada sigue hasta las 18:00. En las últimas 8 semanas, el taller produce <b>{fmt(ult.puntosHora1718, 2)} puntos por hora</b> de 17:00 a 18:00 ({fmtPct(ult.frenteManana)} frente a la mañana) y {fmt(ult.puntosHora173018, 2)} de 17:30 a 18:00.
            {' '}El último cierre del día suele ser a las <b>{ult.ultimaMediana}</b>: en el {fmt(ult.pctSinCierreDesde1700, 0)} % de las jornadas no hay ningún cierre después de las 17:00, y en el {fmt(ult.pctSinCierreDesde1730, 0)} %, ninguno después de las 17:30.
          </Nota>
          {ultTecnicos.length > 0 && (
            <Tabla etiqueta="La última hora por técnico" cabeceras={['Técnico', 'Último cierre (mediana)', 'Días sin cierre desde las 17:00', 'Desde las 17:30', 'Puntos por hora 17-18 h', '17:30-18 h', 'Frente a su mañana', 'Días']}>
              {ultTecnicos.map((u) => {
                const fi = fiableDe(u.idTec)
                const x = (s: string) => (fi ? s : '–')
                return (
                  <tr key={u.idTec ?? u.nombre} className={fi ? undefined : 'text-texto-suave'}>
                    <Celda>{u.nombre}{!fi && <Pill>no fiable</Pill>}</Celda><CeldaNum>{x(u.ultimaMediana ?? '–')}</CeldaNum>
                    <CeldaNum className={fi && u.pctSinCierreDesde1700 != null && u.pctSinCierreDesde1700 >= 40 ? CLASE_COLOR.malo : undefined}>{x(fmtPctSimple(u.pctSinCierreDesde1700))}</CeldaNum>
                    <CeldaNum className={!fi || u.pctSinCierreDesde1730 == null ? undefined : u.pctSinCierreDesde1730 >= 75 ? CLASE_COLOR.malo : u.pctSinCierreDesde1730 <= 35 ? CLASE_COLOR.bueno : undefined}>{x(fmtPctSimple(u.pctSinCierreDesde1730))}</CeldaNum>
                    <CeldaNum>{x(fmt(u.puntosHora1718, 2))}</CeldaNum><CeldaNum>{x(fmt(u.puntosHora173018, 2))}</CeldaNum>
                    <CeldaNum className={fi && u.frenteManana != null && u.frenteManana <= -50 ? CLASE_COLOR.malo : undefined}>{x(fmtPct(u.frenteManana))}</CeldaNum><CeldaNum>{u.dias}</CeldaNum>
                  </tr>
                )
              })}
            </Tabla>
          )}
        </>
      )}
      <Nota>Cómo se calcula: los puntos de cada teléfono se reparten por el tiempo desde el cierre anterior del técnico (lo que se cierra de golpe no se hizo todo a esa hora); la presencia es su horario del día menos la comida, que se detecta cada día (el hueco más largo entre cierres de 12:30 a 16:30); solo cuentan jornadas completas (cierre antes de las 10:00 y en su última hora y cuarto). No sale para quien cierra casi todo por tandas. Es un dato para hablarlo en el taller, no una sanción.</Nota>

      <Titulo>Evolución del ritmo</Titulo>
      <div className="flex flex-col gap-2">
        <SelectorAgrupacion valor={agrupacion} onCambio={onAgrupacion} />
        {isPlaceholderData && <p role="status" className="text-xs text-azul-gris">Cargando la evolución…</p>}
        <Lineas etiquetas={ev.etiquetas} series={ev.series} />
        <Nota>Si los puntos suben más que los teléfonos, el trabajo es más difícil (más chasis, más baterías). {dificultad ? <>Dificultad en el último punto del gráfico ({dificultad.etiqueta}): {fmt(dificultad.v, 2)} puntos por teléfono.</> : 'Sin dificultad en ningún punto del gráfico.'}</Nota>
      </div>
    </>
  )
}

/** Un porcentaje ya en tanto por ciento (sin signo), con guion si falta. */
function fmtPctSimple(v: number | null): string {
  return v == null ? '–' : `${fmt(v, 0)} %`
}

function GrupoFilas({ nombre, columnas, children }: { nombre: string; columnas: number; children: React.ReactNode }) {
  return (
    <>
      <FilaGrupo columnas={columnas}>{nombre}</FilaGrupo>
      {children}
    </>
  )
}

function Barra({ b, maxTotal, ok }: { b: BarraPuntos; maxTotal: number; ok: boolean }) {
  const partes = CATEGORIAS.map(([c, color]) => ({ c, color, v: b.porCategoria[c] ?? 0 })).filter((x) => x.v > 0)
  const resumen = ok ? `${b.nombre}: ${fmt(b.total)} puntos por jornada (${partes.map((x) => `${x.c} ${fmt(x.v, 2)}`).join(', ')})` : `${b.nombre}: sin datos suficientes`
  const etiqueta = b.media ? `Media · ${b.ambitoId === 'grupo:cristal' ? 'cristal' : 'reparación'}` : b.nombre
  return (
    <div className={`grid grid-cols-[150px_1fr_48px] items-center gap-2.5 max-md:grid-cols-[90px_1fr_40px] ${b.media ? 'mb-2' : ''}`}>
      <span className={`truncate ${b.media ? 'font-bold text-azul-medio' : 'font-semibold'}`}>{etiqueta}</span>
      {ok ? (
        <span role="img" aria-label={resumen} className="flex h-3.5 overflow-hidden rounded bg-[#eef1f6]" style={{ width: `${(b.total / maxTotal) * 100}%` }}>
          {partes.map((x) => <span key={x.c} style={{ width: `${(x.v / b.total) * 100}%`, background: x.color }} />)}
        </span>
      ) : <span aria-label={resumen} />}
      <span className="text-right font-bold tabular-nums">{ok ? fmt(b.total) : '–'}</span>
    </div>
  )
}
