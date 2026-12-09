import { Link } from 'react-router'
import type { IncidenciaFicha } from '@/shared/api/client'
import { formatear } from '@/shared/lib/fechas'
import { cn } from '@/shared/lib/utils'
import { dia } from './fechasFicha'
import { Bloque, FilaMini, NumeroInc, Pares, Pildora, Sin, Tecnico } from './fichaPartes'
import { AVISO, COMO_LLEGA, ESTADOS, ESTADO_ATASCADA, SOLUCIONES } from './textos'
import { pasosRecorrido } from './vista'

const MONO = 'font-mono'
const hora = (iso: string | null) => formatear(iso, 'dd/MM/yyyy HH:mm')

export function ColumnaUno({ f, fechaDatos, motivos }: { f: IncidenciaFicha; fechaDatos: string; motivos: Record<string, string> }) {
  const r = f.resumen
  const lista = (r.motivos ?? []).map((m) => motivos[m] ?? m)
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <p className="rounded-lg bg-badge-neutro-bg px-2.5 py-2 text-[12px] text-azul-gris">Copia de solo lectura. Esta incidencia se trabaja en la app externa ({fechaDatos}).</p>
      <Bloque titulo="Datos">
        <Pares filas={[
          ['Cliente', r.cliente],
          ['Pedido', r.pedido || '—'],
          ['Compra', r.compra ? <>{dia(r.compra)}{r.fueraDeGarantia && <span className="text-texto-error"> fuera de garantía</span>}</> : '—'],
          ['Equipo', <>{r.modelo}{r.sku && <div className="text-[11px] text-texto-sub">{r.sku}</div>}</>],
          ['IMEI', r.imei && <span className={MONO}>{r.imei}</span>],
          ['IMEI nuevo', r.imeiNuevo && <span className={MONO}>{r.imeiNuevo}</span>],
          ['Caja', r.caja],
          ['Cómo avisó', r.aviso && <>{AVISO[r.aviso] ?? r.aviso}{f.webCasoId != null && ` · caso web ${f.webCasoId}${f.webEnvio ? ` (envío ${f.webEnvio})` : ''}`}</>],
          ['Documento', f.docNum && `${f.docTipo ?? ''} ${f.docNum}`.trim()],
          ['Teléfono', f.telefono], ['Email', f.email], ['Dirección', f.direccion],
        ]} />
      </Bloque>
      <Bloque titulo="Lo que dice el cliente">
        <div>{lista.map((m) => <Pildora key={m}>{m}</Pildora>)}</div>
        {r.motivoTexto && <div className="text-[12px]">{r.motivoTexto}</div>}
        {f.fotos > 0 && <div className="text-[11px] text-texto-sub">Fotos del cliente: {f.fotos} (se verán en la etapa 2)</div>}
      </Bloque>
      <Bloque titulo="Historial de este IMEI">
        {f.yaVino.length ? <ul className="flex flex-col gap-1">{f.yaVino.map((m) => <FilaMini key={m.id} m={m} con="motivo" />)}</ul> : <Sin>Es la primera vez.</Sin>}
      </Bloque>
    </div>
  )
}

export function ColumnaDos({ f, motivos }: { f: IncidenciaFicha; motivos: Record<string, string> }) {
  const r = f.resumen
  const antes = f.tecnicos.slice(0, -1)
  const trae = [f.llegaCaja && 'la caja', f.llegaComplementos && 'complementos'].filter(Boolean).join(' y ')
  const e = f.erp
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Bloque titulo="En qué punto está">
        <Pares filas={[
          ['Estado', `${r.atascada ? ESTADO_ATASCADA : (ESTADOS[r.estado] ?? r.estado)}${r.estadoDesde ? ` desde ${hora(r.estadoDesde)}` : ''}`],
          ['Cómo llega', r.comoLlega ? `${COMO_LLEGA[r.comoLlega] ?? r.comoLlega}${f.recogidaNum ? ` · ${f.recogidaNum}` : ''}` : '—'],
          ['Llegada', f.llegada ? `${hora(f.llegada)}${f.fechaAprox ? ' (aprox.)' : ''}${f.llegadaQuien?.texto ? ` · ${f.llegadaQuien.texto}` : ''}${trae ? ` · trae ${trae}` : ''}` : '—'],
          ['La repara', <Tecnico key="t" t={f.reparador} />],
          ['Antes', antes.length > 0 && antes.map((t, i) => <div key={i}><Tecnico t={t} /></div>)],
          ['Presupuesto', f.presupuesto != null && `${f.presupuesto} € · ${f.acepta == null ? 'sin respuesta' : f.acepta ? 'acepta' : 'no acepta'}`],
          ['Solución', r.solucion ? `${SOLUCIONES[r.solucion] ?? r.solucion}${f.solucionMotivo ? ` · ${f.solucionMotivo}` : ''}` : '—'],
          ['Vuelta', (f.vueltaTransportista || f.vueltaSeguimiento || f.vueltaFecha) && `${[f.vueltaTransportista, f.vueltaSeguimiento].filter(Boolean).join(' ')}${f.vueltaFecha ? ` · ${dia(f.vueltaFecha)}` : ''}${f.vueltaJunto ? ` · junto con ${f.vueltaJunto}` : ''}`],
          ['Cierre', f.cierreMotivo],
        ]} />
      </Bloque>
      <Bloque titulo="Lo que hemos encontrado">
        {f.encontrado.length ? <div>{f.encontrado.map((m) => <Pildora key={m}>{motivos[m] ?? m}</Pildora>)}</div> : <Sin>Nada apuntado.</Sin>}
        {f.diagnosticoTexto && <div className="text-[12px]">{f.diagnosticoTexto}</div>}
      </Bloque>
      <Bloque titulo="Lo que sabe el ERP de este IMEI">
        <Pares filas={[
          ['NSYS', e.nsys.length ? e.nsys.map((n, i) => <div key={i}>{[n.estado, n.ubicacion, n.grado, n.batch].filter(Boolean).join(' · ')}</div>) : <Sin>no está en el stock de NSYS</Sin>],
          ['NSYS (nuevo)', r.imeiNuevo && (e.nsysNuevo.length ? e.nsysNuevo.map((n, i) => <div key={i}>{[n.estado, n.ubicacion, n.grado, n.batch].filter(Boolean).join(' · ')}</div>) : <Sin>no está en NSYS</Sin>)],
          ['Ventas', e.ventas.length ? e.ventas.map((v, i) => <div key={i}>{[v.pedido, v.canal, v.plataforma, dia(v.fecha)].filter(Boolean).join(' · ')}</div>) : <Sin>el ERP no conoce su venta</Sin>],
          ['Taller', e.taller.length ? e.taller.map((t) => (
            <div key={t.idRep}>{r.imei ? <Link to={`/reparaciones/imeis/${r.imei}`} className="font-bold text-texto-accion underline">{t.idRep}</Link> : <span className="font-bold">{t.idRep}</span>}{' '}{[formatear(t.fechaAsig, 'dd/MM/yyyy'), t.tecnico].filter(Boolean).join(' · ')}</div>
          )) : <Sin>sin reparaciones en el taller</Sin>],
        ]} />
      </Bloque>
    </div>
  )
}

const PASOS = ['Abierta', 'En camino', 'Ha llegado', 'Solución']

export function ColumnaTres({ f }: { f: IncidenciaFicha }) {
  const r = f.resumen
  const hechos = pasosRecorrido(r)
  const final = r.estado === 'cerrada'
  const fechas = [r.creada, null, f.llegada, r.solucion ? r.estadoDesde : null, f.vueltaFecha ?? (final ? r.estadoDesde : null)]
  const nombres = [...PASOS, final ? 'Cerrada' : 'De vuelta']
  const excel = f.excelEstado || f.excelTecnicos || f.excelCheckImei || f.excelRecepcion
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Bloque titulo="El recorrido">
        <div className="flex flex-col gap-1 text-[12px]">
          {nombres.map((n, i) => (
            <div key={n} className={cn('flex items-center gap-2', hechos[i] ? 'font-semibold text-azul-noche' : 'text-azul-gris')}>
              <i className={cn('size-2.5 flex-none rounded-full', hechos[i] ? 'bg-azul-noche' : 'bg-fila-sep')} />{n}
              <span className="ml-auto font-normal text-azul-gris">{i === 4 && f.vueltaFecha ? dia(f.vueltaFecha) : formatear(fechas[i], 'dd/MM/yyyy')}</span>
            </div>
          ))}
        </div>
      </Bloque>
      {f.mismaCaja.length > 0 && <Bloque titulo={`En la misma caja (${r.caja})`}><ul className="flex flex-col gap-1">{f.mismaCaja.map((m) => <FilaMini key={m.id} m={m} con="modelo" />)}</ul></Bloque>}
      {f.otrasAbiertas.length > 0 && <Bloque titulo="Otras abiertas de este cliente"><ul className="flex flex-col gap-1">{f.otrasAbiertas.map((m) => <FilaMini key={m.id} m={m} con="modelo" />)}</ul></Bloque>}
      {f.origen.length > 0 && (
        <Bloque titulo="De dónde viene este móvil">
          <ul className="flex flex-col gap-1">
            {f.origen.map((m) => (
              <li key={m.id} className="flex items-baseline gap-2 text-[12px]">Reemplazo en <NumeroInc id={m.id}>{m.numero}</NumeroInc><span className="ml-auto text-[11px] text-azul-gris">{formatear(m.creada, 'dd/MM/yyyy')}</span></li>
            ))}
          </ul>
        </Bloque>
      )}
      {excel && <Bloque titulo="Del Excel"><Pares filas={[['Estado', f.excelEstado], ['Técnicos', f.excelTecnicos], ['Check IMEI', f.excelCheckImei], ['Recepción', f.excelRecepcion]]} /></Bloque>}
      <Historial f={f} />
    </div>
  )
}

function frase(c: IncidenciaFicha['historial'][number]) {
  if (c.campo === 'Creada') return 'La crea.'
  if (c.campo === 'importada') return `Importada del Excel (${c.despues ?? ''}).`
  return <>{c.campo}: {c.antes ? `${c.antes} → ` : ''}<b>{c.despues}</b></>
}

function Historial({ f }: { f: IncidenciaFicha }) {
  const grupos = new Map<string, IncidenciaFicha['historial']>()
  for (const c of f.historial) {
    const k = `${c.fecha}|${c.quien?.texto ?? ''}`
    grupos.set(k, [...(grupos.get(k) ?? []), c])
  }
  return (
    <section className="rounded-[10px] border border-form-fila-brd bg-fila-maestro-bg px-3 py-2.5 text-[12px]">
      <details>
        <summary className="cursor-pointer font-semibold text-azul-medio">Historial ({f.historial.length} cambios)</summary>
        {grupos.size === 0 && <Sin>Sin cambios apuntados.</Sin>}
        {[...grupos.entries()].map(([k, cs]) => (
          <div key={k} data-testid="momento" className="mt-1.5 border-l-2 border-form-fila-brd pl-2.5">
            <div className="text-[11px] text-azul-gris">{formatear(cs[0].fecha, 'dd/MM/yyyy HH:mm')} · {cs[0].quien?.texto}</div>
            {cs.map((c, i) => <div key={i}>{frase(c)}</div>)}
          </div>
        ))}
      </details>
    </section>
  )
}
