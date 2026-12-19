import { useEquipo, type Agrupacion } from './api'
import { avisoPeriodo, fmt, ritmo, telefonosConExtra } from './formato'
import { Chispa, Lineas, SelectorAgrupacion } from './graficos'
import { CLASE_COLOR, FILA_MEDIA, Aviso, Celda, CeldaNum, Desplegable, Entradilla, ErrorCarga, FilaGrupo, Nota, Pill, Revisar, Tabla, Tarjeta, Tarjetas, Titulo, TituloPestana, Vacio } from './piezas'

/** Equipo (spec §4.3; plantilla vistaEquipo): cada técnico frente a su objetivo. */
export function PestanaEquipo({ periodo, agrupacion, onAgrupacion }: { periodo: string; agrupacion: Agrupacion; onAgrupacion: (a: Agrupacion) => void }) {
  const { data: e, isPlaceholderData, isError, refetch } = useEquipo(periodo, agrupacion)
  // Con keepPreviousData, mientras llega otro periodo `e` es el anterior: no se pinta bajo el nuevo. Si solo cambia la
  // agrupación, el periodo es el mismo y se deja lo que hay (la evolución avisa de que se está recargando).
  const sinDatos = !e || e.periodo.id !== periodo
  if (isError && sinDatos) return <ErrorCarga onReintentar={() => void refetch()}>No se pudo cargar este periodo. Vuelve a intentarlo en un momento.</ErrorCarga>
  if (sinDatos) return <Vacio>Cargando…</Vacio>
  const p = e.periodo, min = p.minJornadas, t = e.taller, ta = e.tallerAnterior
  // Días laborables de cada periodo (spec §5.6), no los días con trabajo: un festivo es lo que los distingue.
  const dT = p.laborables, dA = e.anterior?.laborables ?? 0
  const porDia = ta != null && dT > 0 && dA > 0 && dT !== dA
  const aviso = avisoPeriodo(p)

  return (
    <>
      <TituloPestana>Equipo</TituloPestana>
      <Entradilla>{p.etiqueta}. El taller entero y cada técnico, frente a su objetivo.</Entradilla>
      <Revisar controles={e.revisar} />
      {aviso && <Aviso><b>{aviso}</b> Los totales salen más bajos sin que nadie haya trabajado peor; lo que va por jornada no cambia. Los teléfonos se comparan también por día laborable.</Aviso>}
      <Tarjetas>
        <Tarjeta titulo="Teléfonos reparados" grande={fmt(t.telefonosTotal, 0)}
          cuenta={`${fmt(t.telefonos, 0)} en horario normal, ${fmt(t.telefonosSoloExtra, 0)} en horas extra${t.telefonosApoyo ? `; ${fmt(t.telefonosApoyo, 0)} los reparó el apoyo` : ''} · en ${p.laborables} días laborables, ${fmt(t.jornadas, 1)} jornadas de 8 h`}
          comparaciones={[
            ...(ta ? [[`periodo anterior (${dA} días)`, fmt(ta.telefonosTotal, 0)] as [string, string]] : []),
            ...(ta && porDia ? [['por día laborable', fmt(t.telefonosTotal / dT, 0)], ['periodo anterior, por día', fmt(ta.telefonosTotal / dA, 0)]] as [string, string][] : []),
            ['por jornada (horario normal)', ritmo(t, min, 'telPorJornada')],
          ]} />
        <Tarjeta titulo="Puntos por jornada" grande={ritmo(t, min)} cuenta={`${fmt(t.puntos, 0)} puntos, solo horario normal`}
          comparaciones={[...(ta ? [['periodo anterior', fmt(ta.puntosPorJornada)] as [string, string]] : []), ['6 meses', fmt(e.taller6m.puntosPorJornada)]]} />
      </Tarjetas>
      {e.destacable.length > 0 && (
        <>
          <Titulo>Lo más destacable</Titulo>
          <ul className="grid gap-2">
            {e.destacable.map((f, i) => (
              <li key={i} className={`max-w-[90ch] rounded-lg border-l-[5px] bg-(--est-panel) px-3.5 py-3 ${f.tono === 'mal' ? 'border-(--est-amber)' : 'border-(--est-teal)'}`}>
                {f.nombre && <><b>{f.nombre}</b>: </>}{f.texto}
              </li>
            ))}
          </ul>
        </>
      )}
      <Titulo>Cada técnico, frente a su objetivo</Titulo>
      <Tabla etiqueta="Cada técnico, frente a su objetivo" cabeceras={['Técnico', 'Teléfonos', 'Puntos/jornada', 'Tendencia (8 semanas)', 'Objetivo']}>
        {e.grupos.map((g) => (
          <GrupoFilas key={g.id} nombre={g.nombre}>
            {g.tecnicos.map((f) => {
              const sinRitmo = f.papel === 'POSVENTA'
              const poco = f.kpi.jornadas < min
              const textoObj = sinRitmo ? 'sin objetivo de ritmo' : !f.objetivo ? 'sin datos suficientes' : poco ? 'pocas jornadas' : f.cumple == null ? 'sin datos suficientes' : f.cumple ? 'cumple' : 'no cumple'
              // Sin objetivo, sin color; por debajo del volumen mínimo hay guion y tampoco color.
              const colorCelda = !sinRitmo && !poco && f.objetivo && (f.color === 'bueno' || f.color === 'malo') ? CLASE_COLOR[f.color] : undefined
              return (
                <tr key={f.idTec}>
                  <Celda>{f.nombre}{sinRitmo && <Pill>posventa</Pill>}</Celda>
                  <CeldaNum>{telefonosConExtra(f.kpi)}</CeldaNum>
                  <CeldaNum className={colorCelda}>
                    {ritmo(f.kpi, min)}
                    {!sinRitmo && f.objetivo && <span className="block text-[11.5px] leading-tight font-medium text-(--est-slate)">obj. {fmt(f.objetivo.objetivo)}</span>}
                  </CeldaNum>
                  <CeldaNum>{f.tendencia ? <Chispa valores={f.tendencia} /> : '–'}</CeldaNum>
                  <CeldaNum className="text-(--est-slate)">{textoObj}</CeldaNum>
                </tr>
              )
            })}
            <tr className={FILA_MEDIA}>
              <Celda>Todo el grupo</Celda><CeldaNum>{telefonosConExtra(g.total)}</CeldaNum><CeldaNum>{ritmo(g.total, min)}</CeldaNum>
              <CeldaNum>{g.tendencia ? <Chispa valores={g.tendencia} /> : '–'}</CeldaNum><CeldaNum>{null}</CeldaNum>
            </tr>
          </GrupoFilas>
        ))}
        {e.apoyo.length > 0 && (
          <GrupoFilas nombre="Apoyo: cuenta en los teléfonos del taller, no en sus medias">
            {e.apoyo.map((f) => (
              <tr key={f.idTec}><Celda>{f.nombre}<Pill>apoyo</Pill></Celda><CeldaNum>{telefonosConExtra(f.kpi)}</CeldaNum>
                <CeldaNum>–</CeldaNum><CeldaNum>–</CeldaNum><CeldaNum>–</CeldaNum></tr>
            ))}
          </GrupoFilas>
        )}
      </Tabla>
      <Nota>
        Teléfonos: en total (entre paréntesis, los de horas extra); puntos por jornada, solo horario normal. <b>Verde</b>: cumple su objetivo.{' '}
        <b>Rojo</b>: va claramente peor que su propio nivel de los últimos 6 meses (puntos por jornada un 15 % por debajo). Sin color: entre los dos.
        El objetivo se recalcula cada día (en Datos y método, el de cada uno). La posventa no tiene objetivo de ritmo y no entra en «Todo el grupo».
        Con menos de {fmt(min, min % 1 ? 1 : 0)} jornadas en el periodo, guion.
      </Nota>
      <Desplegable titulo="Evolución por técnico">
        <div className="flex flex-col gap-2">
          <SelectorAgrupacion valor={agrupacion} onCambio={onAgrupacion} />
          {isPlaceholderData && <p role="status" className="text-[13px] text-(--est-slate)">Cargando la evolución…</p>}
          <Lineas etiquetas={e.evolucion.etiquetas} series={e.evolucion.series} alto={260} />
          <Nota>Puntos por jornada (horario normal).</Nota>
        </div>
      </Desplegable>
    </>
  )
}

function GrupoFilas({ nombre, children }: { nombre: string; children: React.ReactNode }) {
  return (
    <>
      <FilaGrupo columnas={5}>{nombre}</FilaGrupo>
      {children}
    </>
  )
}
