import type { ReactNode } from 'react'
import { ArrowUpDown } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover'
import { FONDO } from './CeldaImei'
import { CLASE_TONO, colorMarca } from './filas'
import { COLOR_ETIQUETA, ETIQUETA } from './TablaFilas'

/** Una línea de la ayuda: la muestra (con el estilo real de la tabla, si la hay) y la idea en una frase. */
function Linea({ muestra, children }: { muestra?: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <span className="flex w-40 shrink-0 items-center">{muestra}</span>
      <span className="min-w-0">{children}</span>
    </li>
  )
}

const celda = (clase: string | undefined, texto: string) => (
  <span className={cn('inline-block rounded-sm border border-form-fila-brd px-2 py-px font-mono text-[11.5px]', clase)}>{texto}</span>
)

/** Botón «?» discreto del encabezado de «Pedidos»: abre «Cómo se lee esta tabla», con los colores y las etiquetas reales. */
export function AyudaPedidos() {
  return (
    <Popover>
      <PopoverTrigger aria-label="Ayuda de Pedidos" title="Cómo se lee esta tabla"
        className="inline-flex size-6 cursor-pointer items-center justify-center rounded-full border border-borde-input bg-superficie text-[12px] font-bold text-azul-gris hover:border-[#9db8e8] hover:bg-seleccion-suave max-md:size-11">?</PopoverTrigger>
      <PopoverContent align="start" aria-label="Cómo se lee esta tabla" className="max-h-[calc(100vh-80px)] w-[540px] max-w-[calc(100vw-16px)] overflow-y-auto rounded-lg border border-fila-sep bg-superficie p-3 text-[12px] shadow-md">
        <h2 className="mb-2 text-[13px] font-bold text-azul-medio">Cómo se lee esta tabla</h2>
        <ul className="flex flex-col gap-1.5">
          <Linea>Las filas las crea el ERP desde ShippyPro. Solo se teclea el IMEI.</Linea>
          <Linea>El IMEI se lee o se escribe en la propia celda: púlsala y lee. Al guardarlo, pasa sola a la siguiente fila sin IMEI. Para quitarlo, deja el campo vacío y pulsa Enter. El ▾ enseña los recomendados.</Linea>
          <Linea muestra={<span className="rounded-sm bg-[#FDE2E2] px-1.5 py-px text-[11px] font-bold text-texto-error">IMEI no válido · …6537</span>}>
            IMEI no válido (cifra de control mala o más de 15 cifras): no se guarda y sigue a la siguiente. Al revisar, pulsa la celda roja:
            lee otro o, si estás seguro, «Guardar igual». Se queda en rojo en este navegador hasta poner un IMEI en esa fila (24 h como mucho).
          </Linea>
          <Linea>Con un filtro puesto, las filas que vas picando no se van: la vista se queda como al poner el filtro hasta que lo cambias o vuelves a pulsar el contador.</Linea>
          <Linea muestra={<span className="inline-flex items-center gap-1 text-[12px] font-bold">SKU<ArrowUpDown aria-hidden className="size-3.5 text-[#8f99a8]" /></span>}>
            La columna SKU se ordena por modelo con un clic en su nombre, como se organiza el almacén: del más antiguo al más nuevo, al revés
            y vuelta al orden de siempre. Dentro de cada modelo, la capacidad de menor a mayor. Ordenada, el lector salta a la siguiente
            fila vacía en el orden que se ve.
          </Linea>
          <Linea muestra={<span className="rounded-sm border border-[#f0d58a] bg-[#fff8e1] px-1.5 py-px text-[11px] text-[#6b4e00]">⚠ Hay 2 pendientes…</span>}>
            El periodo enseña solo las filas de esas fechas, como un filtro del Excel. Si quedan pendientes de otros días, lo dice el aviso
            amarillo y «Ver» los enseña.
          </Linea>
          <Linea>Las filas que ya no están en ShippyPro o en el Simulador (sin IMEI) no salen ni cuentan: «Ver las que ya no están» las enseña. Buscando, salen siempre.</Linea>
          <Linea>«Descargar CSV», en el menú de tu usuario (arriba a la derecha), baja lo que se ve: el periodo o la búsqueda, con los filtros y el orden puestos.</Linea>
          <Linea muestra={celda(FONDO.rojo, '350000000000003')}>IMEI en rojo: es otro móvil o no se puede vender («modelo: 14», «capacidad: 256GB», «no se vende: F», «pedido de ID: es A», «no está en NSYS», «en otro pedido»). Cuenta en «no cuadran».</Linea>
          <Linea muestra={celda(FONDO.mal, '350000000000002')}>IMEI en naranja: no cuadra, pero el taller lo puede dejar como pide el pedido («color: Rosa», «grado: B», «grado: C»). Cuenta en «no cuadran».</Linea>
          <Linea>En un pedido ya impreso el color solo informa de qué móvil salió: no cuenta en «no cuadran» ni se puede validar. El IMEI de los pedidos de Amazon lo pone el libro de ventas, aunque no cuadre.</Linea>
          <Linea muestra={celda(FONDO.na, '350000000000001')}>IMEI en amarillo claro: grado N/A (NSYS no le da grado). Vale, no cuenta en «no cuadran».</Linea>
          <Linea>Sin fondo pero con una palabra al lado: «eSIM» o «SIM física» en naranja (la SIM no es la del pedido) o, en ámbar, «MS», «B por A» o «reparándose · técnico». Ninguna cuenta en «no cuadran». Si pasan varias cosas, salen todas separadas por «·».</Linea>
          <Linea muestra={<span className={cn(ETIQUETA, 'bg-fila-reparado-bg text-[#2f7d3b]')}>validado</span>}>
            IMEI con el aviso de SKU dado por bueno a mano («Validar SKU», en el panel de la fila). Ya no cuenta en «no cuadran» y vale solo para ese IMEI en esa fila.
          </Linea>
          <Linea muestra={<span className={cn(ETIQUETA, COLOR_ETIQUETA.PENDIENTE)}>Pendiente</span>}>Aún no se ha preparado el envío.</Linea>
          <Linea muestra={<span className={cn(ETIQUETA, 'bg-[#fde2e1] text-[#b42318]')}>Sale hoy</span>}>
            Pendiente (o envío parcial que falta por enviar, con «· sale hoy») que tiene que salir hoy. Amazon: el último día que da Amazon. Webs: desde el día en que entra (o el primer laborable, si entra en fin de semana o festivo) hasta el laborable siguiente, festivos de Madrid incluidos.
          </Linea>
          <Linea muestra={<span className={cn(ETIQUETA, COLOR_ETIQUETA.PENDIENTE)}>Sale mañana</span>}>
            Pendiente con más plazo: «Sale mañana» o el día, por ejemplo «Sale vie 20/11».
          </Linea>
          <Linea muestra={<span className={cn(ETIQUETA, 'bg-[#b42318] text-white')}>Con retraso</span>}>
            Pendiente (o envío parcial que falta por enviar) que ya pasó su día de salida.
          </Linea>
          <Linea muestra={<span className={cn(ETIQUETA, COLOR_ETIQUETA.GENERADA)}>Etiqueta generada</span>}>La etiqueta existe pero no se ha impreso: el móvil sigue en el almacén.</Linea>
          <Linea muestra={<span className={cn(ETIQUETA, COLOR_ETIQUETA.ENVIADO)}>Enviado</span>}>La etiqueta se imprimió.</Linea>
          <Linea muestra={<span className={cn(ETIQUETA, COLOR_ETIQUETA.FALTA_ENVIAR)}>Falta por enviar</span>}>
            Envío parcial de una web: este móvil sale después que el resto del pedido. Se marca a mano en el panel de la fila y cuenta
            como pendiente. Se quita sola al sincronizar su IMEI con la web (Fonestockroom) o a mano con «Ya ha salido».
          </Linea>
          <Linea muestra={<span className={cn(ETIQUETA, colorMarca('ESPERA_STOCK'))}>En espera de stock</span>}>
            Marca: no hay ese móvil en el stock. Cuenta como pendiente y el lector no salta a ella; se quita sola al poner un IMEI.
          </Linea>
          <Linea muestra={<span className={cn(ETIQUETA, colorMarca('EN_REVISION'))}>En revisión</span>}>
            Marca: hay algo que aclarar antes de enviarlo. Cuenta como pendiente y el lector no salta a ella; se quita a mano.
          </Linea>
          <Linea muestra={<span className={cn(ETIQUETA, colorMarca('PENDIENTE_COLOR'))}>Pendiente de color</span>}>
            Marca: solo enseña su etiqueta y su nota; no cambia los contadores ni el lector.
          </Linea>
          <Linea muestra={<span className={cn(ETIQUETA, COLOR_ETIQUETA.CANCELADO)}>Cancelado</span>}>
            El cliente anula ese móvil y el resto del pedido sigue. Se pone con «Cancelar móvil» en el panel de la fila (pide confirmación) y se
            quita con «Quitar cancelación». Quita «Falta por enviar». No cuenta como pendiente, el lector no salta a ella y su IMEI queda libre.
          </Linea>
          <Linea>Las otras marcas se eligen en el panel de la fila y se guardan al elegirlas; la nota, con Enter o al salir de su campo. Se ven junto al estado de envío. Una fila con marca no va al bot de vendidos.</Linea>
          <Linea muestra={
            <span className="flex items-baseline gap-1.5 text-[12px]">i13128AzulA<span className="font-sans text-[10px] text-azul-gris">1/3</span></span>
          }>El móvil es uno de los de un pedido de varios.</Linea>
          <Linea muestra={<span className="text-[12px] text-azul-gris italic">sin asociar</span>}>
            Amazon: el pedido sale cuando lo asocia el libro de ventas. Hasta entonces el móvil se lee y se pone igual, sin número de pedido.
          </Linea>
          <Linea muestra={<span className={cn(ETIQUETA, COLOR_ETIQUETA.NO_PENDIENTE)}>Ya no está en ShippyPro</span>}>
            El pedido ha desaparecido de ShippyPro sin que se viera su envío: se juntó con otro pedido en la misma caja, se canceló o salió con una etiqueta hecha a mano.
          </Linea>
          <Linea muestra={<span className={cn(ETIQUETA, COLOR_ETIQUETA.HISTORICO)}>De la hoja</span>}>
            <span className={cn('mr-1.5 rounded-sm px-1.5 py-px text-[11px]', CLASE_TONO.gris)}>Fila en gris</span>
            Histórico de la hoja: no se edita.
          </Linea>
          <Linea>El IMEI se puede poner, cambiar o quitar también en las filas enviadas.</Linea>
          <Linea muestra={<span className="inline-block rounded-sm border border-form-fila-brd px-2 py-px font-mono text-[11.5px] opacity-45">350000000000003</span>}>
            IMEI tenue: reservado. El ERP ya eligió un teléfono para esa fila sin IMEI. Lleva las mismas ayudas que un IMEI picado (n/a, quién lo tiene, SIM, caja), pero no cuenta en «no cuadran». Para confirmarlo, pica ese IMEI; si logística coge otro, pon el que cojan y el reservado vuelve a stock. Si el pedido sale sin picar, la reserva espera hasta 2 días laborables a que se pique (o a que lo traiga el libro de Amazon); si nadie lo pica, el reservado vuelve a stock. Se quita sola si el pedido se cancela, el teléfono ya no está disponible o su grado pasa a F, FD o RMA. Si entra un móvil que encaja mejor (un puesto mejor), la reserva cambia sola al nuevo y el de antes vuelve a stock; las filas sin reserva van primero.
          </Linea>
          <Linea>«N reservadas» cuenta las filas sin IMEI con teléfono reservado; «N sin stock», las pendientes sin IMEI y sin reserva ni marca (ningún teléfono cumplía los criterios: el ERP lo reintenta cada 5 minutos). Las dos cuentan solo filas pendientes; las reservadas también cuentan en «sin IMEI».</Linea>
          <Linea muestra={<span aria-hidden className="inline-block h-5 w-full max-w-24 rounded-sm bg-seleccion-suave shadow-[inset_4px_0_0_#2f6fe0]" />}>La fila seleccionada (en azul) es la última que has tocado. Si te alejas de ella, el botón «Fila seleccionada» te devuelve; «↓ Al final» baja a lo más reciente.</Linea>
        </ul>
      </PopoverContent>
    </Popover>
  )
}
