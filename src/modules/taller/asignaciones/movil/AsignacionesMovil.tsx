import { useEffect, useState } from 'react'
import type { ReparacionResumen, Tecnico } from '@/shared/api/client'
import { tipoDe } from '@/shared/lib/tipoTrabajo'
import { useAlerta } from '@/shared/ui/AlertaProvider'
import { avisar } from '@/shared/ui/avisos'
import { copiarAlPortapapeles } from '@/shared/ui/copiar'
import { HojaAcciones } from '@/shared/ui/HojaAcciones'
import { descripcionTrabajo } from '../../lib/modelos'
import { ListaTarjetas } from '../../pendientes/PartesTarjeta'
import { motivoNoCambiaTipo, type TipoCambiable } from '../cambioTipo'
import { useCambiarTipoConDeshacer, useInterruptoresAsignacion, useReasignarConDeshacer } from '../escriturasConDeshacer'
import type { AccionReversible } from '../useAccionConDeshacer'
import { HojaTecnicos } from './HojaTecnicos'
import { opcionesHojaAsignacion, type ClaveHojaAsignacion } from './opcionesHoja'
import { TarjetaAsignacion } from './TarjetaAsignacion'

type Props = {
  filas: ReparacionResumen[]; hoy: string; asignadosPorImei: Map<string, number>; soloLectura: boolean; tecnicos: Tecnico[]
  seleccionada: string | null; onSeleccionar: (id: string) => void
  ejecutar: (a: AccionReversible) => void; onInteraccion: (abierto: boolean) => void
  onBorrar: (f: ReparacionResumen) => void; onTipoCambiado: (idNuevo: string) => void
  editores: { editarComentario: (f: ReparacionResumen) => void; editarModelo: (f: ReparacionResumen) => void; editarCliente: (f: ReparacionResumen) => void }
}

/** La lista de Asignaciones en el móvil (spec 2026-12-21): una tarjeta por fila en el orden de la tabla, la hoja de técnicos y la hoja
 *  «⋯». Escribe con los mismos hooks que la tabla (técnico, tipo, urgente, chasis con «Deshacer») y los mismos editores. Con una hoja
 *  abierta, el sondeo se congela (D4), como con un menú del escritorio. */
export function AsignacionesMovil({ filas, hoy, asignadosPorImei, soloLectura, tecnicos, seleccionada, onSeleccionar, ejecutar, onInteraccion, onBorrar, onTipoCambiado, editores }: Props) {
  const [tecnicoDe, setTecnicoDe] = useState<ReparacionResumen | null>(null)
  const [hojaDe, setHojaDe] = useState<ReparacionResumen | null>(null)
  const [boton, setBoton] = useState<HTMLElement | null>(null)
  const reasignar = useReasignarConDeshacer({ tecnicos, ejecutar })
  const cambiarTipo = useCambiarTipoConDeshacer({ ejecutar, onCambiado: onTipoCambiado })
  const { alternarUrgente, alternarChasis, ponerPantallaRota } = useInterruptoresAsignacion(ejecutar)
  const { mostrarAviso } = useAlerta()
  const abierta = tecnicoDe !== null || hojaDe !== null
  useEffect(() => {
    if (!abierta) return
    onInteraccion(true)
    return () => onInteraccion(false)
  }, [abierta, onInteraccion])

  function elegir(f: ReparacionResumen, clave: ClaveHojaAsignacion) {
    switch (clave) {
      case 'tipo': {
        const motivo = motivoNoCambiaTipo(f)
        if (motivo) { mostrarAviso('No se puede cambiar el tipo', motivo); return }
        cambiarTipo(f, (tipoDe(f.idRep) === 'REPARACION' ? 'GLASS' : 'REPARACION') as TipoCambiable)
        return
      }
      case 'comentario': editores.editarComentario(f); return
      case 'modelo': editores.editarModelo(f); return
      case 'cliente': editores.editarCliente(f); return
      case 'urgente': alternarUrgente(f); return
      case 'chasis': alternarChasis(f); return
      case 'pantallaGlass': case 'pantallaAbrir': case 'quitarPantalla': ponerPantallaRota(f, clave); return
      case 'copiar': void copiarAlPortapapeles(f.imei); avisar({ texto: `IMEI ${f.imei} copiado`, tipo: 'ok' }); return
      case 'borrar': onBorrar(f); return
    }
  }

  return (
    <>
      <ListaTarjetas vacio="No hay asignaciones pendientes">
        {filas.map((f) => (
          <TarjetaAsignacion key={f.idRep} fila={f} hoy={hoy} asignados={asignadosPorImei.get(f.imei) ?? 1} soloLectura={soloLectura}
            seleccionada={f.idRep === seleccionada} onSeleccionar={() => onSeleccionar(f.idRep)}
            onTecnico={(b) => { setBoton(b); setTecnicoDe(f) }} onMas={(b) => { setBoton(b); setHojaDe(f) }} />
        ))}
      </ListaTarjetas>
      {tecnicoDe && <HojaTecnicos fila={tecnicoDe} tecnicos={tecnicos} onElegir={(id) => reasignar(tecnicoDe, id)} onCerrar={() => { setTecnicoDe(null); boton?.focus() }} />}
      <HojaAcciones abierta={hojaDe !== null} titulo={hojaDe?.imei ?? ''} subtitulo={hojaDe ? `${hojaDe.idRep} · ${descripcionTrabajo(hojaDe)}` : undefined}
        opciones={hojaDe ? opcionesHojaAsignacion(hojaDe, soloLectura) : []}
        onElegir={(clave) => { if (hojaDe) elegir(hojaDe, clave as ClaveHojaAsignacion) }}
        onCerrar={() => setHojaDe(null)} devolverFocoA={boton} />
    </>
  )
}
