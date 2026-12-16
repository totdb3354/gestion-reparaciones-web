import type { EstadoFormulario } from './estado'

/** Móvil: las líneas que salen abiertas al abrir el formulario (spec 2026-12-15 §3): las que tienen algo en marcha sin guardar
 *  (una elección, una observación o una solicitud local) y, en «Editar», la fila editada. Las guardadas, las ya reparadas y las
 *  intactas, cerradas. */
export function lineasAbiertasIniciales(e: EstadoFormulario): Set<string> {
  const abiertas = new Set<string>()
  for (const f of e.filas) {
    const enMarcha = f.guardada === null && f.rol !== 'yaReparado' && (f.eleccion !== null || f.observacion !== null || f.agotado !== null)
    if (f.rol === 'editada' || enMarcha) abiertas.add(f.prefijo)
  }
  return abiertas
}
