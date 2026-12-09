import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useStore } from '@/shared/lib/store'
import { cn } from '@/shared/lib/utils'
import { BotonSecundario } from '@/shared/ui/Botones'
import { useIncidencias } from '../api'
import { estadoIncidencias } from './estado'
import { Comprobacion } from './Comprobacion'
import { FichaIncidencia } from './FichaIncidencia'
import { FranjaEspejo } from './FranjaEspejo'
import { TablaIncidencias } from './TablaIncidencias'
import { Tablero } from './Tablero'
import { delSub, dePestana, filtrar, hayMasEn, ordenar, secciones, type Chip, type Pestana, type Sub } from './vista'

const PESTANAS: [Pestana, string][] = [['hacer', 'Por hacer'], ['abiertas', 'Abiertas'], ['tablero', 'Tablero'], ['finalizadas', 'Finalizadas']]
const SUBS: [Sub, string][] = [['toca', 'Me toca'], ['espera', 'Esperando'], ['todo', 'Todo']]
const CHIPS: [Chip, string][] = [['web', 'Comprado en la web'], ['sim', 'En el Simulador'], ['fuera', 'Fuera de garantía']]
const PESTANAS_VALIDAS = new Set<string>(PESTANAS.map(([p]) => p))

const BOTON_ON = 'border-azul-noche bg-azul-noche text-superficie'
const BOTON_OFF = 'border-pill-borde bg-pill-bg text-azul-gris hover:bg-azul-medio/8'

/** Posventa › Incidencias: el espejo de solo lectura de la app externa. */
export function IncidenciasPage() {
  const { data, isError, isPending, refetch } = useIncidencias()
  const [estado, setEstado] = useStore(estadoIncidencias)
  const [params, setParams] = useSearchParams()
  const [verComprobacion, setVerComprobacion] = useState(false)
  const [hoy] = useState(() => new Date())
  const pestanaUrl = params.get('pestana')

  // ?pestana= (opcional) elige la pestaña al entrar.
  useEffect(() => {
    if (pestanaUrl && PESTANAS_VALIDAS.has(pestanaUrl)) estadoIncidencias.set((e) => ({ ...e, pestana: pestanaUrl as Pestana }))
  }, [pestanaUrl])

  const hayInc = params.has('inc')
  // La ficha y la comprobación ocupan el mismo sitio: si entra ?inc=, la comprobación se cierra.
  const [hayIncAntes, setHayIncAntes] = useState(hayInc)
  if (hayInc !== hayIncAntes) {
    setHayIncAntes(hayInc)
    if (hayInc) setVerComprobacion(false)
  }

  if (isError) {
    return (
      <div className="p-6 text-center">
        <p className="mb-3 text-[13px] text-texto-error">No se pudieron cargar las incidencias.</p>
        <BotonSecundario onClick={() => void refetch()}>Reintentar</BotonSecundario>
      </div>
    )
  }
  if (isPending || !data) return null

  const { pestana, sub, q, chips } = estado
  const filtros = { q, chips }
  const todas = data.incidencias
  const cuenta = (p: Pestana) => filtrar(dePestana(todas, p, hoy), filtros).length
  const avisos = todas.filter((r) => r.avisoTarde).length
  const filas = filtrar(dePestana(todas, pestana, hoy), filtros)
  const incParam = Number(params.get('inc'))
  const seleccionada = Number.isInteger(incParam) && incParam > 0 ? incParam : null
  const abrir = (id: number) => setParams((p) => { const n = new URLSearchParams(p); n.set('inc', String(id)); return n })
  const cerrarFicha = () => setParams((p) => { const n = new URLSearchParams(p); n.delete('inc'); return n })
  const alternarComprobacion = () => {
    if (!verComprobacion) cerrarFicha()
    setVerComprobacion(!verComprobacion)
  }
  const cambiar = (p: Partial<typeof estado>) => setEstado({ ...estado, ...p })
  const otras = hayMasEn(todas, pestana, filtros, hoy)

  let cuerpo
  if (pestana === 'tablero') cuerpo = <Tablero filas={filas} seleccionada={seleccionada} onAbrir={abrir} />
  else if (pestana === 'hacer') {
    const secs = secciones(delSub(filas, sub))
    cuerpo = secs.length === 0
      ? <TablaIncidencias filas={[]} motivos={data.motivos} seleccionada={null} onAbrir={abrir} />
      : secs.map((s) => (
        <section key={s.titulo} className="mb-4">
          <h2 className="mb-1.5 text-[14px] font-bold text-azul-noche">{s.titulo} <span className="ml-1 rounded-xl bg-badge-neutro-bg px-2 py-px text-[11px] text-azul-gris">{s.filas.length}</span></h2>
          <TablaIncidencias filas={s.filas} motivos={data.motivos} seleccionada={seleccionada} onAbrir={abrir} />
        </section>
      ))
  } else cuerpo = <TablaIncidencias filas={ordenar(filas, pestana)} motivos={data.motivos} seleccionada={seleccionada} onAbrir={abrir} />

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <FranjaEspejo espejo={data.espejo} onComprobacion={alternarComprobacion} />
      <div className="px-6 pt-4">
        <h1 className="text-[20px] font-bold text-azul-noche">Incidencias</h1>
        <p className="mb-3 text-[12px] text-texto-sub">Incidencias de los revendedores · copia de la app externa, solo lectura</p>
        <div role="tablist" className="mb-3 flex gap-1 border-b border-form-fila-brd">
          {PESTANAS.map(([p, t]) => (
            <button
              key={p} type="button" role="tab" aria-selected={pestana === p} onClick={() => cambiar({ pestana: p })}
              className={cn('-mb-px cursor-pointer border-b-2 px-3.5 py-2 text-[13px] font-bold', pestana === p ? 'border-azul-noche text-azul-noche' : 'border-transparent text-azul-gris')}
            >
              {t}
              {p === 'hacer' && avisos > 0 && <span className="ml-1.5 rounded-lg bg-cola-roja px-1.5 py-px text-[10px] text-superficie">{avisos}</span>}
              {p !== 'hacer' && p !== 'tablero' && <span className="ml-1.5 rounded-lg bg-badge-neutro-bg px-1.5 py-px text-[10px] text-azul-gris">{cuenta(p)}</span>}
            </button>
          ))}
        </div>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {pestana === 'hacer' && (
            <span className="inline-flex" role="group">
              {SUBS.map(([k, t], i) => (
                <button
                  key={k} type="button" aria-pressed={sub === k} onClick={() => cambiar({ sub: k })}
                  className={cn('cursor-pointer border px-3.5 py-[5px] text-[12px] font-bold', i === 0 && 'rounded-l-3xl', i === SUBS.length - 1 && 'rounded-r-3xl', i > 0 && '-ml-px', sub === k ? BOTON_ON : BOTON_OFF)}
                >{t}</button>
              ))}
            </span>
          )}
          <input
            type="search" value={q} onChange={(e) => cambiar({ q: e.target.value })} placeholder="Buscar por número, cliente, pedido o IMEI"
            className="h-[30px] w-[300px] rounded-lg border border-borde-input bg-fondo-input px-2.5 text-[12px]"
          />
          {CHIPS.map(([k, t]) => (
            <button
              key={k} type="button" aria-pressed={chips.has(k)} className={cn('h-[30px] cursor-pointer rounded-full border px-3 text-[12px] font-semibold', chips.has(k) ? BOTON_ON : BOTON_OFF)}
              onClick={() => { const n = new Set(chips); if (n.has(k)) n.delete(k); else n.add(k); cambiar({ chips: n }) }}
            >{t}</button>
          ))}
          {otras.length > 0 && (
            <span className="text-[12px] text-azul-gris">
              Hay más en{' '}
              {otras.map((o, i) => (
                <span key={o.pestana}>
                  {i > 0 && ', '}
                  <button type="button" onClick={() => cambiar({ pestana: o.pestana })} className="cursor-pointer font-bold text-texto-accion underline">{`${o.titulo} (${o.n})`}</button>
                </span>
              ))}
            </span>
          )}
        </div>
      </div>
      <div className="flex-1 overflow-auto px-6 pb-6">{cuerpo}</div>
      {seleccionada != null && <FichaIncidencia id={seleccionada} onCerrar={cerrarFicha} />}
      <Comprobacion abierto={verComprobacion} onCerrar={() => setVerComprobacion(false)} />
    </div>
  )
}
