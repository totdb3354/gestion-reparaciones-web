import { useIsFetching, useIsMutating, type Mutation, type Query } from '@tanstack/react-query'
import { Outlet } from 'react-router'
import { FormulariosPedido } from '@/modules/almacen/pedidos/formulario/FormulariosPedido'
import { AvisosTaller } from '@/modules/taller/avisos/AvisosTaller'
import { PanelCarga } from '@/modules/taller/asignaciones/panel/PanelCarga'
import { VigilanciaInactividad } from '@/shared/session/VigilanciaInactividad'
import { CapaCarga } from '@/shared/ui/CapaCarga'
import { AvisoVersion } from '@/shared/version/AvisoVersion'
import { ExportableProvider } from '@/shared/ui/exportable'
import { TopBar } from './TopBar'
import { ConnectionBanner } from './ConnectionBanner'
import { SubNav } from './SubNav'

/** Carga INICIAL de una consulta (`pending`: aún sin datos ni error), no los refrescos de fondo ni los sondeos, que ya tienen
 *  datos. Las consultas marcadas `sinCapa` (sondeos del propio shell: campana y badges del lateral) no cuentan. */
const esCargaInicial = (q: Query) => q.state.status === 'pending' && q.meta?.sinCapa !== true

/** Escritura que enciende la capa: todas menos las marcadas `sinCapa` (el IMEI de Pedidos, que se guarda mientras se lee el siguiente). */
const esEscrituraConCapa = (m: Mutation) => m.meta?.sinCapa !== true

/** Overlay de carga (CapaCarga) activo mientras alguna vista hace su carga inicial o hay una escritura en curso. */
function useCapaActiva(): boolean {
  const cargando = useIsFetching({ predicate: esCargaInicial }) > 0
  const escribiendo = useIsMutating({ predicate: esEscrituraConCapa }) > 0
  return cargando || escribiendo
}

export function AppLayout() {
  const capaActiva = useCapaActiva()
  return (
    <ExportableProvider>
      <div aria-busy={capaActiva || undefined} className="flex min-h-screen flex-col bg-fondo-vista">
        <TopBar />
        <ConnectionBanner />
        <div className="flex flex-1">
          <SubNav />
          {/* min-w-0: sin él, el ancho mínimo del contenido (una tabla ancha) ensancha la página en vez de desplazarse en su contenedor.
              1.6.0: en el móvil, lo que aún no está adaptado se desplaza de lado dentro de `main`; la barra no se mueve. */}
          <main className="min-w-0 flex-1 max-md:overflow-x-auto">
            <Outlet />
          </main>
        </div>
      </div>
      {/* Formularios de alta de pedido (P1): modal sobre la vista actual, abierto desde el store compartido. */}
      <FormulariosPedido />
      {/* 0.9.20: el panel de carga de técnicos flota sobre cualquier vista (solo supertécnico y admin; lo decide él). */}
      <PanelCarga />
      <CapaCarga activa={capaActiva} />
      {/* Aquí y no en main.tsx: solo existe con sesión abierta, que es justo cuando hay algo que vigilar. */}
      <VigilanciaInactividad />
      {/* 0.9.50: el canal de avisos en directo del taller (solo con sesión, como la vigilancia). */}
      <AvisosTaller />
      <AvisoVersion />
    </ExportableProvider>
  )
}
