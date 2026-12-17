import { useDia } from './api'
import { diasPlural, fechaLarga, fmt, haceCuanto, losMismos, mayus, puntosConExtra, ritmo, telefonosConExtra } from './formato'
import { Celda, CeldaNum, ErrorCarga, FilaGrupo, Nota, Pill, Revisar, Tabla, Tarjeta, Tarjetas, Titulo, Vacio } from './piezas'

/** Hoy/Ayer (spec §4.2; plantilla del programa externo, vistaAyer). Sin colores: un día dice poco de cada uno. */
export function PestanaDia({ fecha, hoyIso }: { fecha?: string; hoyIso?: string }) {
  const { data: d, isPlaceholderData, isError, refetch } = useDia(fecha)
  // Con keepPreviousData, mientras llega otro día `d` es el anterior: no se pinta bajo el título del nuevo.
  const sinDatos = !d || isPlaceholderData
  if (isError && sinDatos) return <ErrorCarga onReintentar={() => void refetch()}>No se pudo cargar este día. Vuelve a intentarlo en un momento.</ErrorCarga>
  if (sinDatos) return <Vacio>Cargando…</Vacio>
  const iso = d.dia.desde
  const min = d.dia.minJornadas
  const ref = losMismos(iso, d.diasReferencia, d.hoy ? d.hasta : null)
  const soloExtra = d.taller.jornadas === 0 && d.taller.telefonosExtra > 0
  const telDiaRef = d.referencia.diasConTrabajo ? d.referencia.telefonosTotal / d.referencia.diasConTrabajo : null
  const pill = d.hoy ? `hoy, hasta las ${d.hasta ?? d.calculadoA}` : haceCuanto(iso, hoyIso ?? iso)
  const hayExtra = d.grupos.some((g) => g.tecnicos.some((t) => t.kpi.horasExtra > 0)) || d.apoyo.some((t) => t.kpi.horasExtra > 0)

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-[17px] font-bold text-azul-medio">
        {mayus(fechaLarga(iso))} <Pill tono={d.hoy ? 'hoy' : 'gris'}>{pill}</Pill>
      </div>
      <Nota>
        Lo que se hizo ese día en el taller, frente a los {diasPlural(iso)} de las 8 semanas anteriores: cada día se compara con los
        suyos, porque no rinden igual (el viernes es de 8:30 a 14:30; el lunes y el martes, hasta las 18:00).
        {d.hoy && <> <b>En vivo:</b> el día aún no ha terminado, así que se compara con los mismos días hasta la misma hora (foto de las {d.calculadoA}).</>}
      </Nota>
      {d.festivosDespues.map((f) => <Nota key={f.fecha}>{mayus(fechaLarga(f.fecha))}: festivo ({f.nombre}), sin trabajo en el taller.</Nota>)}
      <Revisar controles={d.revisar} />
      <Tarjetas>
        {soloExtra ? (
          <>
            <Tarjeta titulo="Teléfonos en horas extra" grande={fmt(d.taller.telefonosExtra, 0)}
              cuenta={`${fmt(d.taller.horasExtra, 1)} horas extra; ese día no hay horario normal`}
              comparaciones={[[`media de ${losMismos(iso, d.referencia.diasConExtra)} con trabajo`,
                d.referencia.diasConExtra ? fmt(d.referencia.telefonosExtra / d.referencia.diasConExtra, 0) : 'ninguno']]} />
            <Tarjeta titulo="Puntos por hora extra" grande={fmt(d.taller.puntosPorHoraExtra, 2)} cuenta={`${fmt(d.taller.puntosExtra, 0)} puntos`}
              comparaciones={[['mismos días anteriores', fmt(d.referencia.puntosPorHoraExtra, 2)]]} />
          </>
        ) : (
          <>
            <Tarjeta titulo="Teléfonos reparados" grande={fmt(d.taller.telefonosTotal, 0)}
              cuenta={`${fmt(d.taller.telefonos, 0)} en horario normal y ${d.taller.telefonosSoloExtra ? fmt(d.taller.telefonosSoloExtra, 0) : 'ninguno'} en horas extra${d.taller.telefonosApoyo ? `; ${fmt(d.taller.telefonosApoyo, 0)} los reparó el apoyo` : ''}`}
              comparaciones={[[`media de ${ref}`, fmt(telDiaRef, 0)], ['por jornada (horario normal)', ritmo(d.taller, min, 'telPorJornada')],
                [`por jornada, ${ref}`, fmt(d.referencia.telPorJornada)]]} />
            <Tarjeta titulo="Puntos por jornada" grande={ritmo(d.taller, min)}
              cuenta={`${fmt(d.taller.puntos, 0)} puntos en ${fmt(d.taller.jornadas, 1)} jornadas de 8 h, solo horario normal`}
              comparaciones={[[ref, fmt(d.referencia.puntosPorJornada)],
                ['horas extra, aparte', d.taller.puntosExtra ? `${fmt(d.taller.puntosExtra, 0)} puntos en ${fmt(d.taller.horasExtra, 1)} h` : 'no hubo'],
                ['puntos por teléfono (dificultad)', fmt(d.taller.puntosPorTelefono, 2)]]} />
          </>
        )}
      </Tarjetas>
      <Titulo>Quién hizo qué ese día</Titulo>
      <Tabla etiqueta="Quién hizo qué ese día" cabeceras={['Técnico', 'Teléfonos', 'Puntos', 'Puntos/jornada', `Sus ${diasPlural(iso)}`, ...(hayExtra ? ['Horas extra'] : [])]}>
        {d.grupos.map((g) => (
          <FilasGrupo key={g.id} nombre={g.nombre} columnas={hayExtra ? 6 : 5}>
            {g.tecnicos.map((t) => {
              const sinRitmo = t.papel === 'POSVENTA'
              return (
                <tr key={t.idTec}>
                  <Celda>{t.nombre}{sinRitmo && <Pill>posventa</Pill>}</Celda>
                  <CeldaNum>{telefonosConExtra(t.kpi)}</CeldaNum>
                  <CeldaNum>{puntosConExtra(t.kpi)}</CeldaNum>
                  <CeldaNum>{sinRitmo ? '–' : ritmo(t.kpi, min)}</CeldaNum>
                  <CeldaNum className="text-azul-gris">{sinRitmo ? '–' : fmt(t.referencia?.puntosPorJornada)}</CeldaNum>
                  {hayExtra && <CeldaNum>{t.kpi.horasExtra ? `${fmt(t.kpi.horasExtra)} h` : '–'}</CeldaNum>}
                </tr>
              )
            })}
          </FilasGrupo>
        ))}
        {d.apoyo.length > 0 && (
          <FilasGrupo nombre="Apoyo: cuenta en los teléfonos del taller, no en sus medias" columnas={hayExtra ? 6 : 5}>
            {d.apoyo.map((t) => (
              <tr key={t.idTec}>
                <Celda>{t.nombre}<Pill>apoyo</Pill></Celda>
                <CeldaNum>{telefonosConExtra(t.kpi)}</CeldaNum><CeldaNum>{puntosConExtra(t.kpi)}</CeldaNum>
                <CeldaNum>–</CeldaNum><CeldaNum className="text-azul-gris">–</CeldaNum>
                {hayExtra && <CeldaNum>{t.kpi.horasExtra ? `${fmt(t.kpi.horasExtra)} h` : '–'}</CeldaNum>}
              </tr>
            ))}
          </FilasGrupo>
        )}
        <tr className="bg-[#f8fafc] font-bold">
          <Celda>Todo el taller</Celda><CeldaNum>{telefonosConExtra(d.taller)}</CeldaNum><CeldaNum>{puntosConExtra(d.taller)}</CeldaNum>
          <CeldaNum>{ritmo(d.taller, min)}</CeldaNum><CeldaNum>{fmt(d.referencia.puntosPorJornada)}</CeldaNum>
          {hayExtra && <CeldaNum>{d.taller.horasExtra ? `${fmt(d.taller.horasExtra)} h` : '–'}</CeldaNum>}
        </tr>
      </Tabla>
      <Nota>
        Sin colores: un solo día dice poco de cada uno; para comparar, Equipo. Teléfonos: todos los que reparó ese día (entre paréntesis, cuántos
        fueron en horas extra). Puntos: los de horario normal, que son los de los puntos por jornada de 8 h (entre paréntesis, los de horas extra,
        aparte); «sus {diasPlural(iso)}», su media en los {diasPlural(iso)} de las 8 semanas anteriores en que trabajó.
        {d.sinTrabajo.length > 0 && <> <b>Sin trabajo cerrado ese día:</b> {d.sinTrabajo.join(', ')}.</>}
      </Nota>
    </>
  )
}

function FilasGrupo({ nombre, columnas, children }: { nombre: string; columnas: number; children: React.ReactNode }) {
  return (
    <>
      <FilaGrupo columnas={columnas}>{nombre}</FilaGrupo>
      {children}
    </>
  )
}
