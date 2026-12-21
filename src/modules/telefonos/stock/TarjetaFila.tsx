import { Children, type ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'

/** Una columna de una lista de «Por pasar a NSYS»: su cabecera, las clases de su celda en la tabla y su contenido. La tabla del
 *  escritorio la pinta en un `<td>`; la tarjeta del móvil, como «nombre: contenido». Así cada lista da sus columnas una vez. */
export type Columna<T> = { nombre: string; clase?: string; celda: (f: T) => ReactNode }

type Props<T> = { fila: T; columnas: Columna<T>[]; etiqueta: string; gris?: boolean; acciones?: ReactNode }

/** Una fila en el móvil (spec «Stock de teléfonos en el móvil»): la primera columna (el IMEI) arriba y en grande, las demás como
 *  «nombre: contenido» y los botones abajo. Las marcadas, en gris como la fila. */
export function TarjetaFila<T>({ fila, columnas, etiqueta, gris = false, acciones }: Props<T>) {
  const [primera, ...resto] = columnas
  return (
    <article aria-label={etiqueta}
      className={cn('rounded-[10px] border border-fila-sep bg-superficie px-3 py-2.5 text-[13px] text-azul-medio', gris && 'bg-badge-neutro-bg text-texto-suave')}>
      {primera && <div className={cn(primera.clase, 'text-[15px]')}>{primera.celda(fila)}</div>}
      <dl className="mt-1.5 flex flex-col gap-1">
        {resto.map((c) => (
          <div key={c.nombre}>
            <dt className="inline font-semibold text-azul-gris">{`${c.nombre}: `}</dt>
            <dd className="inline">{c.celda(fila)}</dd>
          </div>
        ))}
      </dl>
      {acciones && <div className="mt-2.5 flex flex-wrap items-center gap-2">{acciones}</div>}
    </article>
  )
}

/** Las tarjetas de una lista, con el nombre de su tabla; sin filas, el texto de vacío. */
export function ListaFilas({ nombre, vacio, children }: { nombre: string; vacio: string; children: ReactNode }) {
  return (
    <section aria-label={nombre} className="flex flex-col gap-2">
      {Children.count(children) > 0 ? children : <p className="py-4 text-[13px] text-azul-gris">{vacio}</p>}
    </section>
  )
}
