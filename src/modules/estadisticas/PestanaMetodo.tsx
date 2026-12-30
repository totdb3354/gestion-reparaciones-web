import type { EstMetodo } from '@/shared/api/client'
import { cn } from '@/shared/lib/utils'
import { useMetodo } from './api'
import { fechaLarga, fmt, fmtPct, mayus } from './formato'
import { CLASE_COLOR, FILA_MEDIA, Celda, CeldaNum, Desplegable, Entradilla, ErrorCarga, FilaGrupo, Nota, Pill, Tabla, Titulo, TituloPestana, Vacio } from './piezas'
import { ValoresForm } from './ValoresForm'
import { fmtValor } from './valores'

const minutos = (v: number | null) => (v == null ? '–' : `${fmt(v, 0)} min`)
const SIN_OBJETIVO = 'sin datos suficientes'

/** Datos y método (spec §4.5; plantilla vistaDatos, calibracion y tablaAnotacionTodos). */
export function PestanaMetodo() {
  const { data: m, isError, refetch } = useMetodo()
  if (!m) {
    return isError
      ? <ErrorCarga onReintentar={() => void refetch()}>No se pudieron cargar los datos y el método. Vuelve a intentarlo en un momento.</ErrorCarga>
      : <Vacio>Cargando…</Vacio>
  }
  return (
    <>
      <TituloPestana>Datos y método</TituloPestana>
      <Entradilla>De dónde sale cada dato, qué controles pasa, el objetivo de cada técnico, cuánto vale cada trabajo y cómo se calcula todo.</Entradilla>

      <Titulo>De dónde salen los datos</Titulo>
      <Tabla etiqueta="De dónde salen los datos" cabeceras={['Datos', 'Fuente', 'Hasta']}>
        <tr><Celda>Taller: reparaciones, glass y pulidos</Celda><Celda className="whitespace-normal">ERP: trabajos cerrados desde el {fechaLarga(m.datosDesde)} de {m.datosDesde.slice(0, 4)}, con sus piezas</Celda><Celda>{m.ultimoCierre ?? '–'}</Celda></tr>
        <tr><Celda>Horarios</Celda><Celda className="whitespace-normal">Gestión › Usuarios (horario de cada técnico; sin horario propio, el del taller)</Celda><Celda>—</Celda></tr>
        <tr><Celda>Festivos</Celda><Celda className="whitespace-normal">Calendario de festivos del ERP (el mismo que usa Pedidos)</Celda><Celda>—</Celda></tr>
        <tr><Celda>Cálculo</Celda><Celda className="whitespace-normal">Al abrir la pantalla; se rehace cada 5 minutos o al cambiar valores, papeles, festivos u horarios. Semanas de lunes a domingo</Celda><Celda>{m.calculadoA}</Celda></tr>
      </Tabla>

      <Titulo>Controles de los datos</Titulo>
      <Nota>REVISAR: mirarlo antes de sacar conclusiones.</Nota>
      <Tabla etiqueta="Controles de los datos" cabeceras={['Estado', 'Control', 'Valor', 'Umbral', 'Detalle']}>
        {m.controles.map((c) => (
          <tr key={c.control}>
            <Celda><Pill tono={c.estado === 'REVISAR' ? 'rojo' : 'gris'}>{c.estado}</Pill></Celda>
            <Celda className="min-w-[220px] whitespace-normal max-md:min-w-0">{c.control}</Celda><CeldaNum>{c.valor}</CeldaNum>
            <Celda>{c.umbral}</Celda><Celda className="min-w-[220px] whitespace-normal max-md:min-w-0">{c.detalle}</Celda>
          </tr>
        ))}
      </Tabla>

      <Titulo>Objetivos de cada técnico</Titulo>
      <Nota>Un solo objetivo en todo el ERP: el del mes de Carga por puntos. Sale de su mejor tramo (sus mejores N jornadas seguidas del último año: las que fija Carga por puntos › Objetivos, 20 de partida), un paso hacia la media de los mejores tramos del equipo y otro hacia la referencia del mejor ((su mejor semana + su mejor tramo) ÷ 2, o su mejor tramo si no tiene semana válida o su semana queda por debajo). Se calcula el día 1 de cada mes con los valores de Objetivos de ese día, que quedan guardados para todo el mes: si el mes se rehace (por ejemplo, al cambiar la tabla de puntos) usa esos mismos valores, y lo que se guarde en Objetivos cuenta desde el día 1 del mes siguiente. El apoyo no tiene objetivo de ritmo.</Nota>
      <Tabla etiqueta="Objetivos de cada técnico" cabeceras={['Técnico', 'Nivel del año', 'Mejor tramo', 'Objetivo de puntos/jornada']}>
        {m.objetivos.length > 0 && <FilaGrupo columnas={4}>Taller</FilaGrupo>}
        {m.objetivos.map((o) => (
          <tr key={o.idTec}>
            <Celda>{o.nombre}</Celda>
            {o.objetivo ? (
              <>
                <CeldaNum>{fmt(o.objetivo.nivel)}</CeldaNum><CeldaNum className="text-(--est-slate)">{fmt(o.objetivo.racha)}</CeldaNum>
                <CeldaNum><b>{fmt(o.objetivo.objetivo)}</b></CeldaNum>
              </>
            ) : (
              <td colSpan={3} className="border-b border-(--est-rule) px-2.5 py-2 text-right whitespace-nowrap text-(--est-slate)">{SIN_OBJETIVO}</td>
            )}
          </tr>
        ))}
      </Tabla>

      <Titulo>Cuánto vale cada trabajo</Titulo>
      <Nota>Un punto es lo que cuesta una batería (valoración v7; desde la 1.18.2 el ERP mide cada mes cuánto cuesta cada tarea frente a ella). Al guardar, el cambio queda en el Log y <b>se recalcula todo el histórico</b>, para que las semanas sigan siendo comparables. Guardar aquí marca como «puesto a mano» los valores que calcula el ERP: para devolver uno al valor del ERP, usa el botón <b>«↺ ERP»</b> en Estadísticas › Carga por puntos › Puntos.</Nota>
      <ValoresForm />

      <Calibracion m={m} />
      <ComoAnota m={m} />

      <Titulo>Calendario de festivos</Titulo>
      <Nota>Los de Madrid capital, en el calendario de festivos del ERP (el mismo que usa Pedidos; se mantiene allí). Un festivo no sale como «faltan datos», la semana o el mes con festivo se anuncian, y lo que se trabaje ese día cuenta como horas extra.</Nota>
      {m.proximosFestivos.length === 0 ? <Vacio>No hay festivos próximos en el calendario</Vacio> : (
        <Tabla etiqueta="Calendario de festivos" cabeceras={['Día', 'Festivo']}>
          {m.proximosFestivos.map((f) => (
            <tr key={f.fecha}><Celda>{mayus(fechaLarga(f.fecha))} de {f.fecha.slice(0, 4)}</Celda><Celda>{f.nombre}</Celda></tr>
          ))}
        </Tabla>
      )}

      <Desplegable titulo="Cómo se calcula cada dato (glosario)">
        <div className="mt-2 flex flex-col gap-1.5">
          <Nota><b>Teléfono:</b> una reparación: todo lo que un técnico hace al mismo IMEI con hasta 3 días de hueco (abrir hoy y cerrar mañana es un teléfono). En el taller y en los grupos, la reparación es del teléfono, lo toquen los técnicos que lo toquen.</Nota>
          <Nota><b>Jornada:</b> 8 horas de su horario. Un lunes del taller (9 h) son 1,125 jornadas; un viernes (6 h), 0,75; un día de jornada reducida de 6 h, 0,75. Solo cuentan los días con algún cierre en horario normal.</Nota>
          <Nota><b>Puntos:</b> lo que vale cada trabajo (arriba). Con varias tareas en la misma reparación, la principal de más valor entera y las demás a la mitad; la batería con chasis, +0,25; los «otro», hasta 1,5; el total, hasta 4. Abrir y cerrar solo puntúan si no hay otro trabajo en la reparación.</Nota>
          <Nota><b>Horas extra:</b> lo cerrado después de la salida de cada técnico (más 15 minutos), en sábado, domingo, festivo o en un día que su horario no trabaja. Un cierre antes de la entrada es horario normal.</Nota>
          <Nota><b>Festivos y totales:</b> en un periodo con festivo, los totales salen más bajos sin que nadie trabaje peor; lo que va por jornada no cambia. Por eso los teléfonos se comparan también por día laborable.</Nota>
          <Nota><b>Guion:</b> con menos de 2 jornadas en una semana (4 en un bloque, 8 en un mes, 20 en 6 meses) no se da la cifra ni el color.</Nota>
        </div>
      </Desplegable>
    </>
  )
}

function Calibracion({ m }: { m: EstMetodo }) {
  return (
    <>
      <Titulo>Calibración de los puntos</Titulo>
      <Nota>Se comprueba que los puntos siguen valiendo lo que cuestan (últimas 13 semanas). Reparaciones: minutos entre un teléfono y el siguiente del mismo técnico, sin quien cierra por tandas. Cristal: cristales por día de 8 horas en los días de glass (días con el 90 % o más de sus puntos en glass, marco y láser) frente a la referencia de 12.</Nota>
      <Tabla etiqueta="Calibración de los puntos" cabeceras={['Tarea', 'Puntos', 'Estándar', 'Medido', 'Desviación', 'Base']}>
        {m.calibracion.map((c) => {
          const cls = c.desviacionPct == null ? undefined : Math.abs(c.desviacionPct) > 20 ? CLASE_COLOR.malo : CLASE_COLOR.bueno
          return (
            <tr key={c.tarea}>
              <Celda>{c.tarea}{c.tarea === 'otro' && <Pill>corto a propósito</Pill>}</Celda><CeldaNum>{fmtValor(c.puntos)}</CeldaNum>
              <CeldaNum>{minutos(c.estandarMin)}</CeldaNum><CeldaNum>{minutos(c.medidoMin)}</CeldaNum>
              <CeldaNum className={cls}>{fmtPct(c.desviacionPct)}</CeldaNum>
              <Celda className="text-(--est-slate)">{c.base ?? '–'}</Celda>
            </tr>
          )
        })}
      </Tabla>
      <Nota>Verde: dentro del 20 %. Rojo: desviación de más del 20 %, candidata a ajustarse en la próxima revisión trimestral. Los «otro» se pagan por debajo de su tiempo a propósito, porque son lo más fácil de inflar anotando.</Nota>
    </>
  )
}

/** Rojo si es 1,5 veces la media del grupo o más (sin media o con media 0, sin color). */
const rojo = (v: number | null, ref: number | null | undefined) => (v != null && ref != null && ref > 0 && v >= 1.5 * ref ? CLASE_COLOR.malo : undefined)
const pct = (v: number | null, d = 0) => (v == null ? '–' : `${fmt(v, d)} %`)

function ComoAnota({ m }: { m: EstMetodo }) {
  const media = m.anotacion.find((a) => a.media)
  return (
    <>
      <Titulo>Cómo anota cada técnico</Titulo>
      <Nota>Grupo de reparación, últimos 6 meses. Separa las diferencias de trabajo de las diferencias de anotación: en rojo, 1,5 veces la media del grupo o más.</Nota>
      <Tabla etiqueta="Cómo anota cada técnico" cabeceras={['Técnico', 'Piezas por teléfono-día', 'Con tarea en «otro»', 'Con lavado de cámara', 'Lavados frente a lo esperado', 'Abrir y cerrar por 100 reparaciones', '«Otro» sin comentario']}>
        {[...m.anotacion.filter((a) => !a.media), ...(media ? [media] : [])].map((a) => (
          <tr key={a.ambitoId} className={cn(a.media && FILA_MEDIA)}>
            <Celda>{a.nombre}</Celda>
            <CeldaNum className={a.media ? undefined : rojo(a.lineasPorTelefono, media?.lineasPorTelefono)}>{fmt(a.lineasPorTelefono, 2)}</CeldaNum>
            <CeldaNum className={a.media ? undefined : rojo(a.pctTareaComentada, media?.pctTareaComentada)}>{pct(a.pctTareaComentada)}</CeldaNum>
            <CeldaNum>{pct(a.pctLavado)}</CeldaNum>
            <CeldaNum className={a.media ? undefined : rojo(a.lavadoFrenteEsperado, media?.lavadoFrenteEsperado)}>{fmt(a.lavadoFrenteEsperado, 1)}</CeldaNum>
            <CeldaNum>{fmt(a.abrirCerrarPor100, 0)}</CeldaNum>
            <CeldaNum className={a.media ? undefined : rojo(a.pctOtroSinComentario, media?.pctOtroSinComentario)}>{pct(a.pctOtroSinComentario, 1)}</CeldaNum>
          </tr>
        ))}
      </Tabla>
    </>
  )
}
