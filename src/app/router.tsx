import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'
import { PedidosPage, RedirigirPedidosOtros } from '@/modules/almacen/pedidos/PedidosPage'
import { ProveedoresPage } from '@/modules/almacen/proveedores/ProveedoresPage'
import { RequiereAccesoPedidos } from '@/modules/almacen/rutas'
import { StockPage } from '@/modules/almacen/stock/StockPage'
import { EstadisticasPage } from '@/modules/estadisticas/EstadisticasPage'
import { RendimientoPage } from '@/modules/estadisticas/rendimiento/RendimientoPage'
import { EntradaEstadisticas, RequiereAdminEstadisticas, RequiereRendimiento } from '@/modules/estadisticas/rutas'
import { ClientesPage } from '@/modules/gestion/clientes/ClientesPage'
import { LogsPage } from '@/modules/gestion/logs/LogsPage'
import { RequiereAdmin, RequiereAdminORendimiento } from '@/modules/gestion/rutas'
import { UsuariosPage } from '@/modules/gestion/usuarios/UsuariosPage'
import { AsignacionesPage } from '@/modules/taller/asignaciones/AsignacionesPage'
import { FormularioEditarRuta, FormularioNuevoRuta } from '@/modules/taller/formulario/rutas'
import { HistorialPage } from '@/modules/taller/historial/HistorialPage'
import { HistorialPulidosPage } from '@/modules/taller/historial/HistorialPulidosPage'
import { ImeiDetallePage } from '@/modules/taller/imeis/ImeiDetallePage'
import { ImeisPage } from '@/modules/taller/imeis/ImeisPage'
import { PendientesPage } from '@/modules/taller/pendientes/PendientesPage'
import { PulidosPendientesPage } from '@/modules/taller/pendientes/PulidosPendientesPage'
import { InicioReparaciones, RequiereSupertecnicoOAdmin, RequiereTecnico } from '@/modules/taller/rutas'
import { RequiereAccesoTelefonos } from '@/modules/telefonos/rutas'
import { PedidosPage as PedidosTelefonosPage } from '@/modules/telefonos/pedidos/PedidosPage'
import { StockTelefonosPage } from '@/modules/telefonos/stock/StockTelefonosPage'
import { CambioObligatorioPage } from './cuenta/CambioObligatorioPage'
import { LoginPage } from './login/LoginPage'
import { RequireSesion, RUTA_CAMBIO_OBLIGATORIO } from './session/RequireSesion'
import { AppLayout } from './shell/AppLayout'
import { ErrorRuta } from './shell/ErrorRuta'

/** El árbol, aparte del router, para probar sus guardas (router.test.tsx). */
export const rutas: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireSesion />,
    // Cualquier error no capturado dentro de la app (loader o render de una vista) acaba aquí.
    errorElement: <ErrorRuta />,
    children: [
      // Fuera de AppLayout: mientras la contraseña sea la temporal no hay navegación, ni campana, ni menú de usuario.
      { path: RUTA_CAMBIO_OBLIGATORIO, element: <CambioObligatorioPage /> },
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: <Navigate to="/reparaciones" replace /> },
          { path: '/reparaciones', element: <InicioReparaciones /> },
          {
            // Asignaciones y, desde la 1.21.0, Historial e IMEIs con sus formularios de editar: solo con LOGISTICA.
            element: <RequiereSupertecnicoOAdmin />,
            children: [
              { path: '/reparaciones/asignaciones', element: <AsignacionesPage /> },
              {
                path: '/reparaciones/historial',
                element: <HistorialPage tipo="REPARACION" />,
                children: [{ path: 'editar/:idRep', element: <FormularioEditarRuta origen="historial" /> }],
              },
              {
                path: '/reparaciones/historial/glass',
                element: <HistorialPage tipo="GLASS" />,
                children: [{ path: 'editar/:idRep', element: <FormularioEditarRuta origen="historial-glass" /> }],
              },
              { path: '/reparaciones/historial/pulidos', element: <HistorialPulidosPage /> },
              { path: '/reparaciones/imeis', element: <ImeisPage /> },
              {
                path: '/reparaciones/imeis/:imei',
                element: <ImeiDetallePage />,
                children: [{ path: 'editar/:idRep', element: <FormularioEditarRuta origen="imei" /> }],
              },
            ],
          },
          {
            element: <RequiereTecnico />,
            children: [
              {
                path: '/reparaciones/pendientes',
                element: <PendientesPage tipo="REPARACION" />,
                children: [{ path: 'reparar/:idAsignacion', element: <FormularioNuevoRuta glass={false} /> }],
              },
              {
                path: '/reparaciones/pendientes/glass',
                element: <PendientesPage tipo="GLASS" />,
                children: [{ path: 'reparar/:idAsignacion', element: <FormularioNuevoRuta glass /> }],
              },
              { path: '/reparaciones/pendientes/pulidos', element: <PulidosPendientesPage /> },
            ],
          },
          { path: '/stock', element: <StockPage /> },
          {
            // 0.9.16: Pedidos y Proveedores solo para SUPERTECNICO y ADMIN; el TECNICO por URL recibe el aviso y vuelve a /stock.
            element: <RequiereAccesoPedidos />,
            children: [
              { path: '/stock/pedidos', element: <PedidosPage /> },
              // 0.9.15: la página «Otros» ya no existe; su dirección abre Pedidos (enlaces y marcadores viejos).
              { path: '/stock/pedidos/otros', element: <RedirigirPedidosOtros /> },
              { path: '/stock/proveedores', element: <ProveedoresPage /> },
            ],
          },
          {
            // 0.9.17: el stock de teléfonos solo para SUPERTECNICO y ADMIN; el TECNICO por URL recibe el aviso y vuelve a /reparaciones.
            element: <RequiereAccesoTelefonos />,
            children: [
              { path: '/telefonos/stock', element: <StockTelefonosPage /> },
              { path: '/telefonos/pedidos', element: <PedidosTelefonosPage /> },
            ],
          },
          {
            // Carga por puntos (spec 2026-12-17 §12.2): solo RENDIMIENTO; el resto, por URL, recibe el aviso y vuelve. Ruta
            // fija: gana a la /estadisticas/:pestana de la 1.15.0 (la de abajo), que tiene sus propias redirecciones.
            element: <RequiereRendimiento />,
            children: [{ path: '/estadisticas/rendimiento', element: <RendimientoPage /> }],
          },
          // /estadisticas lleva a cada uno a la suya: el admin a la 1.15.0 y quien solo tiene RENDIMIENTO a la carga por puntos.
          { path: '/estadisticas', element: <EntradaEstadisticas /> },
          {
            // 1.15.0: Estadísticas › Rendimiento, solo ADMIN (el servidor también lo comprueba).
            element: <RequiereAdminEstadisticas />,
            children: [{ path: '/estadisticas/:pestana', element: <EstadisticasPage /> }],
          },
          { path: '/clientes', element: <ClientesPage /> },
          {
            // ADMIN y RENDIMIENTO (carga por puntos, spec 2026-12-17 §9.2): RENDIMIENTO solo ve la lista y el reloj ⏱.
            // El resto, por URL, recibe el aviso genérico y vuelve a /reparaciones.
            element: <RequiereAdminORendimiento />,
            children: [
              { path: '/gestion/usuarios', element: <UsuariosPage /> },
              // 1.4.0: «Técnicos» pasa a ser «Usuarios»; los enlaces guardados siguen funcionando.
              { path: '/gestion/tecnicos', element: <Navigate to="/gestion/usuarios" replace /> },
            ],
          },
          {
            // Solo ADMIN (spec 6): el resto por URL recibe el aviso genérico y vuelve a /reparaciones.
            element: <RequiereAdmin />,
            children: [{ path: '/gestion/logs', element: <LogsPage /> }],
          },
          // Una URL desconocida (enlace viejo, ruta aún sin migrar) vuelve al panel inicial en vez de dar 404.
          { path: '*', element: <Navigate to="/" replace /> },
        ],
      },
    ],
  },
]

export const router = createBrowserRouter(rutas)
