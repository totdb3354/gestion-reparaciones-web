import { NavLink } from 'react-router'
import { IndicadorNsys } from '@/modules/telefonos/IndicadorNsys'
import { Campana } from '@/modules/taller/notificaciones/Campana'
import { ProgresoCabecera } from '@/modules/taller/progreso/ProgresoCabecera'
import { APP_VERSION } from '@/shared/lib/version'
import { MenuMovil } from './MenuMovil'
import { UserMenu } from './UserMenu'

/** Barra superior navy de 64 px (calco de la navbar de MainView.fxml): logo, título con la versión, campana y usuario. Desde
 *  la 0.9.14 (spec «Navegación por grupos») ya no lleva los botones de sección: toda la navegación va en la columna.
 *  Desde la 0.9.18, el aviso «NSYS sin datos» para el supertécnico y el admin.
 *  1.6.0: en el móvil (< 768 px), el ☰ de `MenuMovil` y menos margen; en el escritorio, igual que antes.
 *  1.21.0: el progreso del técnico. Solo cuando se ve, el título le hace sitio: en el móvil se quita «FSGR:» y, si no cabe todo, es el
 *  título el que pasa a dos líneas. */
export function TopBar() {
  return (
    <header className="group/barra flex h-navbar items-center gap-2.5 bg-azul-noche px-5 max-md:gap-1.5 max-md:px-3">
      <MenuMovil />
      <NavLink to="/" className="rounded-lg px-2 py-1.5 hover:bg-white/8">
        <img src="/logoNavBar.png" alt="Inicio" className="h-[38px] max-md:h-[30px]" />
      </NavLink>
      <span className="text-[13px] font-bold text-crema max-md:group-has-[.progreso-cabecera]/barra:hidden">FSGR:</span>
      <span className="hidden text-[13px] text-crema group-has-[.progreso-cabecera]/barra:shrink-[9999] group-has-[.progreso-cabecera]/barra:leading-tight md:inline">Gestión de Stock y Reparaciones V.{APP_VERSION}</span>
      <div className="flex-1" />
      <IndicadorNsys />
      <ProgresoCabecera />
      <Campana />
      <UserMenu />
    </header>
  )
}
