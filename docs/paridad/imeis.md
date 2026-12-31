# Ficha de paridad — IMEIs (AgrupadoView.fxml / AgrupadoController, apartado "Agrupado por IMEI")

Referencia: línea hotfix 0.16.2 del cliente JavaFX (idéntica a `hotfix/0.16.3` en esta vista). Specs de origen: desagrupar y agrupado (2026-06-11), otros-tecnicos-por-defecto y filtro-tecnico-agrupada (2026-06-22), urgente-cliente-y-filtros (2026-06-24), separar-glass (2026-06-30), entrega-glass (2026-08-28). Spec de este sub-proyecto: raíz `docs/superpowers/specs/2026-09-16-web-taller-design.md`.

Capturas de referencia (documentación privada, fuera del repo): `taller/{imeis-maestro-tecnico,imeis-maestro-supertecnico,imeis-maestro-admin,imeis-filtro-tecnico,imeis-filtro-cliente,imeis-maestro-filtro-incidencias,imeis-maestro-menu-contextual,imeis-maestro-menu-contextual-supertecnico,imeis-maestro-menu-contextual-admin,imeis-maestro-tras-volver,imeis-detalle-tecnico,imeis-detalle-supertecnico,imeis-detalle-admin,imeis-detalle-filtro-incidencias,imeis-detalle-menu-contextual,imeis-detalle-menu-contextual-supertecnico,imeis-detalle-menu-contextual-admin,imeis-dialogo-observacion,imeis-dialogo-cliente,imeis-dialogo-incidencia,imeis-dialogo-borrar}.png`.

## Diferencias deliberadas respecto al JavaFX

- **Diferencia deliberada:** fechas en `dd/MM/yyyy HH:mm`; el JavaFX usa `yyyy/MM/dd HH:mm` (decisión del usuario 2026-09-27, web 0.8.3).
- **Diferencia deliberada (0.9.21):** el «Modelo» del maestro (el del grupo), la columna «Modelo» del detalle, sus «Copiar celda» y la barra «IMEI · modelo» del detalle llevan la descripción completa del móvil, «iPhone 13 128GB Azul»: la capacidad y el color de hoy de NSYS (el que vale; spec raíz `docs/superpowers/specs/2026-10-22-v0921-descripcion-completa-design.md`), para todos los roles. Sin NSYS, el modelo solo. El CSV `agrupado_resumen` gana «Capacidad» y «Color» detrás de «Modelo»; `agrupado_<imei>` no cambia.
- **Diferencia deliberada (0.9.24):** el «Modelo» del maestro y del detalle, sus «Copiar celda», la barra «IMEI · modelo» del detalle y el aviso de los móviles sin trabajos («(iPhone 14 eSIM, vendido el …)») llevan «eSIM» detrás del modelo si NSYS dice que el móvil es eSIM; un IMEI es eSIM si lo es en alguno de sus trabajos (spec raíz `docs/superpowers/specs/2026-11-03-v0924-esim-en-la-descripcion-design.md`). El CSV `agrupado_resumen` dice «iPhone 14 eSIM» en «Modelo». Pruebas: `grupoImei.test.ts`, `csvImeis.test.ts`, `ImeiDetallePage.test.tsx` e `ImeisPage.test.tsx`.
- Anchos: Modelo más ancho y Comentario/Observación más estrechos y expandibles, para que quepa la descripción completa (decisión del usuario, 22/10); difiere de los anchos del FXML. Modelo 150 → 200 y Observación 150 → 100 en el maestro.

## Común a maestro y detalle

- [x] Roles: los tres. **1.21.0:** solo con LOGISTICA. Entrada "IMEIs" de la columna lateral; pulsarla estando en el detalle vuelve al maestro (equivale a "← Volver").
- [x] Rutas: `/reparaciones/imeis` (maestro) y `/reparaciones/imeis/:imei` (detalle).
- [x] Datos: la unión de `GET /api/reparaciones/historial`, `GET /api/glass/historial` y `GET /api/pulidos/historial` (las mismas consultas que el Historial, compartidas en caché). El TECNICO recibe solo sus trabajos (lo fuerza el servidor), así que solo ve los IMEIs en los que ha trabajado y, en el detalle, solo sus trabajos; SUPERTECNICO y ADMIN ven todo. **1.21.0:** el TECNICO ya no entra; el servidor responde 403 a los tres historiales.
- [x] Título "Agrupado por IMEI" (24 px negrita azul medio). Sin etiqueta "Actualizado" (el JavaFX no la tiene). Refresco cada 60 s (5 s con el banner) y al volver a la pestaña para TECNICO y SUPERTECNICO; ADMIN solo al volver a la pestaña.
- [x] Los filtros Técnico, Desde/Hasta e Incidencias son los mismos controles en maestro y detalle y conservan su valor al entrar y salir del detalle; "Limpiar filtros" los vacía todos (también IMEI y Cliente).
- [x] Filtro "Técnico" (multiselección navy, 130 px; "Técnico" / nombre / "N técnicos"; lista completa de `GET /api/tecnicos`, los tres roles). En el maestro deja los IMEIs en los que **alguno** de los técnicos marcados tiene un trabajo; en el detalle ordena primero los trabajos de los marcados y después los de otros, atenuados (opacidad 0,45).
- [x] "Desde:" / "Hasta:" por fecha de fin de cada trabajo (hora de Madrid, extremos incluidos; sin fecha de fin → fuera si hay rango).
- [x] Menú contextual con "📋  Copiar celda" para los tres roles (maestro: IMEI, Modelo, Fechas ("primera → última"), Trabajos (desde la 1.10.0, «2 Rep · 1 Glass — lcdi14pro, …»), Observación, Cliente; detalle: Tipo, Id, IMEI, Modelo, Reparador, Asignado por, Fechas (la de fin), Componente, Observaciones, Incidencia, Id Rep. Anterior).
- [x] Tablas sin ordenación por clic ni reordenación; fila seleccionada azul medio con el texto en blanco (también el IMEI, las dos fechas y "Reutilizado"; conservan su color las píldoras, "Llegó…", "Sin incidencia", el texto de la incidencia y el enlace "Id Rep. Anterior") y el borde izquierdo transparente; filas de 44 px; el texto que no cabe en su columna no invade la vecina: se corta, con "…" en los textos de una línea.

## Maestro

- [x] Píldora contador "N IMEIs" / "1 IMEI" junto al título, con los grupos visibles.
- [x] Filtros, en este orden: IMEI · Técnico · Cliente · Desde · Hasta · Incidencias · Limpiar filtros.
- [x] Filtro "Cliente" (multiselección navy, 150 px; "Cliente" / nombre / "N clientes"): los clientes presentes en los trabajos cargados, ordenados alfabéticamente, con "(Sin cliente)" al principio si hay trabajos sin cliente. Deja los trabajos cuyo cliente está marcado (o sin cliente si se marcó "(Sin cliente)") antes de agrupar.
- [x] Filtro "Incidencias" con solo dos casillas en el maestro: "Incidencia" y "Normal" (la casilla "Cerradas" se oculta y se desmarca al entrar en el maestro); etiqueta "Incidencias" / la única marcada / "2 filtros", nunca "Todas" (solo sale con las tres casillas marcadas, que únicamente hay en el detalle). Incidencia = el grupo tiene alguna incidencia abierta; Normal = ninguna.
- [x] Agrupación: un grupo por IMEI con todos sus trabajos (reparaciones R, glass G y pulidos P que pasan el filtro de IMEI, fechas y cliente); modelo, observación y cliente = primer valor no vacío del grupo; fecha más antigua = mínima fecha de asignación; fecha más reciente = máxima fecha de fin; incidencias abiertas = trabajos con `esIncidencia && !esResuelto`. Un grupo se muestra si algún trabajo pasa el filtro de técnico. Orden: fecha más reciente descendente (los grupos sin fecha al final).
- [x] Columnas: IMEI teléfono (12 px negrita azul medio, con el icono `Historial.png` de 25 px a la derecha que abre el detalle; ancho 180) · Modelo (150) · Fechas (130; dos líneas `dd/MM/yyyy HH:mm`: más antigua en gris pequeño y "→ más reciente"; "—" si falta) · Trabajos (160; "2 Rep · 1 Glass · 1 Pul", omitiendo los tipos a cero; **desde la 1.10.0** cuenta trabajos distintos (con una reparación por pieza, el mismo número que antes) y lleva una segunda línea en gris con las piezas de las reparaciones, tooltip del desglose por trabajo y ventana «Trabajos de <IMEI>» al pulsar: diferencia deliberada, spec raíz `docs/superpowers/specs/2026-12-15-imeis-componentes-design.md`) · Estado (130; badge "Incidencia" con incidencias abiertas, "Normal" si no) · Observación (del teléfono, con elipsis y popup "Observación" al pulsar el texto; 150–300) · Cliente (150–300, con popup "Cliente" al pulsar el texto). **Sin columna "Revisión"** (diferencia aceptada). Los anchos son mínimos: IMEI, Fechas y Estado son fijas y Modelo, Trabajos, Observación y Cliente se reparten el sobrante, sin el tope de 300 (diferencia aceptada, web 0.8.2).
- [x] Filas: fondo #EEF0F5, borde izquierdo de 4 px (`fila-incidencia-brd` con incidencias abiertas, azul medio si no), cursor de mano; seleccionada azul medio con el borde izquierdo de 4 px transparente.
- [x] Doble clic en la fila o clic en el icono → detalle del IMEI.
- [x] Al volver del detalle el maestro vuelve a seleccionar el IMEI y desplaza la tabla hasta él (tres filas por encima).
- [x] Menú contextual SUPERTECNICO: "📋  Copiar celda", separador, "Editar observación", separador, "Editar cliente". TECNICO y ADMIN: solo "Copiar celda".
- [x] "Editar observación": diálogo "Observación del teléfono" con "Observación — IMEI <imei>", área de texto (placeholder "Observación del teléfono...", 4 líneas, precargada) y botón "Guardar" (verde `fila-reparado-ico`) más "Cerrar" → `PATCH /api/telefonos/{imei}/observacion {observacion, updatedAt}` (observación recortada; `updatedAt` = `telefonoUpdatedAt` del grupo). 409 → "El teléfono fue modificado por otro usuario. Se recargan los datos." y recarga; otro error → "No se pudo guardar: <mensaje>". Recarga.
- [x] "Editar cliente": diálogo "Seleccionar cliente" (✕ arriba a la derecha) con campo "Buscar cliente..." que filtra la lista, lista con "— Sin cliente —" primero y después los clientes activos (`GET /api/clientes/activos`) con el actual resaltado, texto "Nada seleccionado" o "Seleccionado: <nombre>", botón "Seleccionar" (deshabilitado sin selección) y "Cancelar" → `PATCH /api/telefonos/{imei}/cliente {idCli, updatedAt}` (`idCli` nulo para "— Sin cliente —"). 409 → mismo aviso y recarga. Recarga.
- [x] CSV `agrupado_resumen` con los grupos visibles: "IMEI" (`="…"`), "Modelo", "Capacidad", "Color" (0.9.21), "Primera", "Última" (`dd/MM/yyyy`), "Reparaciones", "Glass", "Pulidos", "Inc. abiertas", "Observación", "Cliente". **Sin "Revisión logística"** (diferencia aceptada).

## Detalle (`/reparaciones/imeis/:imei`)

- [x] Barra encima de la tabla: botón "← Volver" (`btn-secondary`), separador vertical, "IMEI: <imei>" (13 px negrita), "• <modelo traducido>" (12 px #586376; vacío si no hay) y "• N trabajos" / "• 1 trabajo"; con filtro de técnico: "• X de filtrados + Y de otros" (o solo "• X de filtrados" si Y es 0). Sin píldora contador ni filtro IMEI (ocultos); filtro Cliente oculto.
- [x] Filtros visibles: Técnico · Desde · Hasta · Incidencias (aquí con las tres casillas "Abiertas", "Cerradas", "Sin incidencia") · Limpiar filtros.
- [x] Filas: los trabajos del IMEI que pasan fechas e incidencias, ordenados por fecha de asignación ascendente (sin fecha al final); con filtro de técnico, primero los suyos y después los ajenos atenuados.
- [x] Columnas (ancho mínimo en px, estiradas proporcionalmente): Tipo 100 (máx. 120) · Id 110 · IMEI teléfono 130 · Modelo 100 · Reparador 100 · Asignado por 100 · Fechas 110 · Componente 150 · Observaciones 200 (máx. 320) · Estado 120 (máx. 150) · Incidencia 200 (máx. 360) · Id Rep. Anterior 150.
- [x] Tipo: píldora "Reparación" / "Glass" / "Pulido" (#EDE7F6 / #5E35B1) según el prefijo del ID. Reparador con "Llegó dd/MM HH:mm" debajo en glass con entrega. Asignado por ("—" si no hay). Fechas en dos líneas `dd/MM/yyyy HH:mm` (asignación en gris pequeño, "→ fin"). Componente con "Reutilizado" debajo si procede. Observaciones e Incidencia con elipsis y popup al pulsar el texto. Estado "Incidencia" / "Resuelta" / "Normal". Id Rep. Anterior como enlace que selecciona esa fila, oculto en pulidos (su `idRepAnterior` es un enlace interno a su asignación).
- [x] Filas: borde izquierdo de 8 px `fila-incidencia-brd` con incidencia abierta, `fila-reparado-brd` con resuelta, transparente si no y en la seleccionada; opacidad 0,45 en las ajenas al filtro de técnico.
- [x] Menú contextual SUPERTECNICO: "Editar" (solo R/G), "Borrar", separador, "📋  Copiar celda", separador, "Añadir incidencia" (si no tiene), "Cancelar incidencia" (si está abierta). TECNICO y ADMIN: solo "Copiar celda".
- [x] (sub-proyecto 2) "Editar" abre el formulario en modo edición: navega a `/reparaciones/imeis/<imei>/editar/<idRep>`, diálogo sobre el detalle (ficha `formulario.md`). Al cerrarlo se recarga el detalle, como el `cargar` del JavaFX.
- [x] "Borrar": comprobación de referencia (`GET /api/reparaciones/{id}/referenciadora`; si hay otra, aviso "No se puede borrar" / "Este trabajo está siendo referenciado" / "La reparación <ref> apunta a esta. Bórrala primero.") y después `ConfirmDialog` con motivo "Borrar trabajo" / "Se borrará <id>. Los componentes usados volverán a stock y, si resolvía una incidencia, esta quedará activa de nuevo. Escribe el motivo." / "Borrar trabajo" → `DELETE /api/reparaciones/{id}` con `{motivo}`. Recarga.
- [x] "Añadir incidencia" y "Cancelar incidencia": mismos diálogos y llamadas que en el Historial (`POST /api/reparaciones/{id}/incidencia`, `DELETE /api/reparacion-componentes/{id}/incidencia`).
- [x] CSV `agrupado_<imei>` con los trabajos visibles: "Tipo", "ID", "IMEI" (`="…"`), "Técnico", "Fecha asig.", "Fecha fin" (`dd/MM/yyyy HH:mm`), "Componente", "Reutilizado", "Observaciones", "Incidencia", "Resuelto", "ID Rep. anterior" (vacío en pulidos).

## Diferencias aceptadas

- Las columnas de texto se reparten el ancho sobrante y las de números/fechas/badges/acciones son fijas (`ajuste="fluido"`); el JavaFX deja el sobrante en blanco y recorta el texto (decisión del usuario 2026-09-27, adaptación a web; web 0.8.2). Solo en el maestro; el detalle sigue estirando sus columnas en proporción.
- Sin columna "Revisión" ni "Revisión logística" en el CSV: el servidor de producción ya no envía `revisionLogistica` (hoy siempre "—" / "No").
- El detalle es una ruta: el botón atrás del navegador equivale a "← Volver". Los diálogos son modales con los mismos textos; sin cuenta atrás en los `ConfirmDialog`.
- En el detalle la columna "Asignado por" se estira con las demás; en el JavaFX se queda en su ancho mínimo de 100 px (`aplicarAnchosDetalle` no la toca y reparte el ancho de la tabla entre las otras columnas), así que, salvo en ventanas muy anchas, la tabla muestra barra de scroll horizontal.
- El CSV propone el nombre `<base>_yyyy-MM-dd_HH-mm.csv`: "Guardar como" en Chrome y Edge, descarga del navegador en el resto (ficha `shell.md`, web 0.8.5).
- El resaltado al copiar una celda es un cambio de fondo breve, sin animación.
- "Editar observación" y "Editar cliente" solo se ofrecen cuando el teléfono tiene fila (`telefonoUpdatedAt`); el servidor exige esa fecha para guardar, y en el JavaFX guardar fallaba.

## 0.9.17 — Ficha de NSYS y rastro (sin equivalente en el JavaFX)

Añadido, decidido en la spec `2026-10-16-pieza1-stock-telefonos-design.md` (raíz). Para SUPERTECNICO y ADMIN:

- el detalle lleva la ficha de NSYS y el panel del rastro;
- admite IMEIs sin trabajos («Este móvil no ha pasado por el taller»);
- la lista avisa de los móviles de NSYS sin trabajos.

Pruebas: `ImeiDetallePage.test.tsx`, `ImeisPage.test.tsx` y `stock-telefonos.spec.ts`.

La vista de trabajos, sus filtros, el menú de fila y el CSV no cambian. El TECNICO ve lo mismo que antes.

## 0.9.18 — Revisado en la ficha y en el rastro (sin equivalente en el JavaFX)

Añadido, decidido en la spec `2026-10-19-v0918-stock-telefonos-quien-lo-tiene-design.md` (raíz). Para SUPERTECNICO y ADMIN:

- la ficha de NSYS dice «Revisado el …» o «Pendiente de revisar desde hace N días»;
- en el rastro, el paso de «sin caja» o de «Funcionalidad pendiente» a una caja se rotula «Revisado → …» (o «Revisado (devolución) → …»), con su marca en la leyenda.

Pruebas: `FichaMovil.test.tsx`, `PanelRastro.test.tsx` y `rastro.test.ts`. El TECNICO ve lo mismo que antes.

## 0.9.21 — SKU del taller en la ficha y en el rastro (sin equivalente en el JavaFX)

Añadido, decidido en la spec `2026-10-21-v0921-sku-del-taller-base-design.md` (raíz). Para SUPERTECNICO y ADMIN:

- la ficha de NSYS enseña el color, el grado y el SKU que valen (lo del taller por encima de NSYS), con la marca «taller» y
  «NSYS: …» al lado, y «Por pasar a NSYS: <producto> · grado <grado>» mientras NSYS no lo tenga; con el grado del taller no
  dice «(antes …)»;
- «Corregir color, grado o batería…» abre el diálogo de corrección (motivo obligatorio, vista previa del SKU y de lo que hay
  que poner en NSYS, «Volver a lo de NSYS»);
- el rastro lleva los cambios del taller (fuente «TALLER»): «Taller: …», «Vuelve a lo de NSYS: …», «Pasado a NSYS: …» y
  «Manda NSYS: …».

Desde la pieza 2 (`2026-10-21-v0921-sku-del-taller-automatico-design.md`), el rastro también cuenta lo que hacen las
reparaciones:
- «Taller: color Azul → Rojo (reparación R… · <quién> · chasis chai13red nuevo)» y «Vuelve a lo de NSYS: … (reparación …)»;
- «Se deshace: color Rojo → Azul (se borró la reparación R… · <quién>)» (o «se editó»);
- avisos: «Taller: el color del chasis <SKU> no se puede deducir: …», «Taller: el grado (ID) no se puede calcular: …» y «Se borró
  la reparación R… que cambió el color; corrígelo a mano si hace falta (<quién>)».

Pruebas: `FichaMovil.test.tsx`, `CorregirTallerDialog.test.tsx`, `corregir.test.ts`, `rastro.test.ts`, `PanelRastro.test.tsx`,
`ImeiDetallePage.test.tsx` y `sku-taller.spec.ts`. El TECNICO ve lo mismo que antes. El `PATCH /api/telefonos/{imei}/atributos`
del JavaFX cambiaba `Telefono`, que ya no se enseña: no es este dato.

## 0.9.22 — «Por pasar a NSYS» con cuatro tarjetas (sin equivalente en el JavaFX)

Añadido, decidido en la spec `2026-10-25-v0922-plantillas-nsys-design.md` (raíz). Para SUPERTECNICO y ADMIN:

- **Cuatro tarjetas** en Stock de teléfonos → «Por pasar a NSYS (N)»: Cambio de color, Cambio de grado, No está en NSYS y Revisar a
  mano, con su número («3 móviles · 1 hecho») y su botón; N = lo pendiente;
- **Plantillas** («⬇ Descargar plantilla» de Color y de No está en NSYS): el servidor rellena la plantilla vacía de NSYS desde la
  fila 7: `NSYS_color_AAAA-MM-DD.xlsx` (lote COLOR) y `NSYS_altas_AAAA-MM-DD.xlsx` (lote AJUSTE);
- **«Hecho»** por fila y «✓ Marcar todo»: en gris con quién y cuándo; «deshacer»; la importación la borra o la hace volver;
- **«Revisado»** en Revisar a mano: quién y cuándo en el aviso, registro de actividad `REVISAR_AVISO_TALLER` y «Revisado por …» en
  el rastro;
- **«compruébalo»** en la ficha del IMEI, en «Corregir…» y en la lista.
- **Cajas del cambio de color (0.9.26):** columna «Caja» en Cambio de color (la caja de NSYS tal cual; «sin caja» en gris) y
  «⬇ Descargar cajas»: `Cajas_color_AAAA-MM-DD.xlsx`, hoja «Cajas cambio de color», columnas IMEI, Caja, Modelo y Color nuevo,
  ordenado por caja (sin distinguir mayúsculas, «sin caja» al final) y luego IMEI; los mismos móviles que la plantilla de color más los
  marcados «Hecho»; lo escribe `POST /api/stock-telefonos/que-revisar/excel`.
- **«ignorar» (0.9.27):** en las filas ámbar de Color, Grado y Revisar a mano (vendido o de baja con trabajo del taller después),
  «ignorar» sin ventana las saca de las tres tarjetas hasta que NSYS vuelva a tener el móvil en la empresa o el taller le haga un
  trabajo nuevo («Salió otra vez…»); «Ver ignorados (n)» con «deshacer» al pie de cada una. Tabla `Taller_vuelta_ignorada`; rutas
  `PUT`/`DELETE /api/stock-telefonos/por-pasar/ignorado`.
- **«Fuera de su caja» (0.9.31):** quinta tarjeta con los móviles F, FD y RMA en la empresa que no están en la caja de su grado
  (F → «CF021», FD → «Desguace», RMA → «Funcionalidad pendiente»; sin caja también), sin los de trabajo abierto ni los de
  pedido; en grupos por la caja que toca, con «Copiar IMEIs». Sin «Hecho». Campo `cajas` de `GET
  /api/stock-telefonos/por-pasar/tarjetas`.

## 1.21.0 — Solo con LOGISTICA (diferencia deliberada)

Como el Historial: sin LOGISTICA no está en la columna y por la dirección sale el aviso de permisos y se vuelve a la entrada. Pruebas:
`rutas.test.tsx` y `tests/e2e/progreso.spec.ts`.
