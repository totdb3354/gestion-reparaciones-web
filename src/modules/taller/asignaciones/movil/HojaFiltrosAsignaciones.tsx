import type { ReactNode } from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import type { Tecnico } from '@/shared/api/client'
import { cn } from '@/shared/lib/utils'
import { FiltroImei } from '@/shared/ui/FiltroImei'
import { HojaInferior } from '@/shared/ui/HojaInferior'
import { contarFiltros, FILTROS_VACIOS, OPCIONES_ESTADO, OPCIONES_TIPO, type EstadoFiltros } from '../filtros'

type Props = { abierta: boolean; onCerrar: () => void; valor: EstadoFiltros; onCambio: (f: EstadoFiltros) => void; tecnicos: Tecnico[]; clientes: string[]; nVisibles: number }

const TITULO = 'mb-1.5 text-[12px] font-bold tracking-wide text-azul-gris uppercase'

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={cn('min-h-11 cursor-pointer rounded-full border px-3.5 text-[14px] font-semibold', on ? 'border-azul-noche bg-azul-noche text-superficie' : 'border-pill-borde bg-pill-bg text-azul-medio')}>
      {children}
    </button>
  )
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return <section aria-label={titulo} className="mb-4"><h3 className={TITULO}>{titulo}</h3><div className="flex flex-wrap gap-1.5">{children}</div></section>
}

const alternar = <T,>(lista: readonly T[], v: T): T[] => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v])

/** La hoja «Filtros» de Asignaciones en el móvil (spec 2026-12-21): los cinco filtros de `BarraFiltros`, con el mismo estado y el mismo
 *  `aplicarFiltros`; aquí como chips (se aplican al tocar). Cliente, como en el escritorio: vacío = todos; quitar uno de «todos» deja
 *  marcados los demás. «Ver N asignaciones» cierra. */
export function HojaFiltrosAsignaciones({ abierta, onCerrar, valor, onCambio, tecnicos, clientes, nVisibles }: Props) {
  const clientesMarcados = valor.clientes.length === 0 ? clientes : valor.clientes
  const tocarCliente = (c: string) => {
    const s = new Set(clientesMarcados)
    if (s.has(c)) s.delete(c)
    else s.add(c)
    const todos = s.size === 0 || clientes.every((x) => s.has(x))
    onCambio({ ...valor, clientes: todos ? [] : [...s] })
  }
  return (
    <HojaInferior abierta={abierta} onCerrar={onCerrar} titulo="Filtros" pie={(
      <>
        <button type="button" disabled={contarFiltros(valor) === 0} onClick={() => onCambio(FILTROS_VACIOS)}
          className="h-11 flex-1 cursor-pointer rounded-lg border border-borde-input bg-superficie text-[14px] font-semibold text-azul-medio disabled:cursor-not-allowed disabled:opacity-40">
          Quitar filtros
        </button>
        <DialogPrimitive.Close className="h-11 flex-[2] cursor-pointer rounded-lg bg-azul-noche text-[14px] font-bold text-superficie">
          {`Ver ${nVisibles} ${nVisibles === 1 ? 'asignación' : 'asignaciones'}`}
        </DialogPrimitive.Close>
      </>
    )}>
      <section aria-label="IMEI" className="mb-4">
        <h3 className={TITULO}>IMEI</h3>
        <FiltroImei valor={valor.imei} onChange={(imei) => onCambio({ ...valor, imei })} className="h-11 w-full" />
      </section>
      <Seccion titulo="Técnico">
        {tecnicos.map((t) => <Chip key={t.idTec} on={valor.tecnicos.includes(t.idTec)} onClick={() => onCambio({ ...valor, tecnicos: alternar(valor.tecnicos, t.idTec) })}>{t.nombre}</Chip>)}
      </Seccion>
      {clientes.length > 0 && (
        <Seccion titulo="Cliente">
          {clientes.map((c) => <Chip key={c} on={clientesMarcados.includes(c)} onClick={() => tocarCliente(c)}>{c}</Chip>)}
        </Seccion>
      )}
      <Seccion titulo="Tipo">
        {OPCIONES_TIPO.map((o) => <Chip key={o.clave} on={valor.tipos.includes(o.clave)} onClick={() => onCambio({ ...valor, tipos: alternar(valor.tipos, o.clave) })}>{o.etiqueta}</Chip>)}
      </Seccion>
      <Seccion titulo="Estado">
        {OPCIONES_ESTADO.map((o) => <Chip key={o.clave} on={valor.estados.includes(o.clave)} onClick={() => onCambio({ ...valor, estados: alternar(valor.estados, o.clave) })}>{o.etiqueta}</Chip>)}
      </Seccion>
    </HojaInferior>
  )
}
