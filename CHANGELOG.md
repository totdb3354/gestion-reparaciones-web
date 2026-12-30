# Changelog

Todos los cambios notables de este proyecto se documentan en este fichero.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.0.0/).

## [1.21.0] - Sin publicar — El progreso de cada técnico

- **Tu progreso de hoy.** Cada técnico ve en la cabecera, en todas las pantallas, su «% hecho» del panel de carga como una barra, con una
  chispa desde el 90 %, una llama desde el 100 % (crece y cambia de color hasta el 150 %) y su racha de días al 100 %. Al pulsarla se abre el
  detalle con la mejor racha y los últimos diez días. Es la misma cifra que ve quien reparte: si el panel baja, la barra también. Solo
  porcentajes, sin puntos. El apoyo no la ve.
- **También en el formulario de reparación.** La misma barra va en su cabecera (en el móvil, en la línea del IMEI): sube al guardar cada fila o
  acción, sin cerrar. Al terminar, sube en la cabecera de la web.
- **Historial e IMEIs, solo con LOGISTICA.** Quien no la tiene no los ve en el menú y por la dirección recibe el aviso de permisos. Quien solo
  tiene RENDIMIENTO entra en Carga por puntos.
- **«Mejor tramo».** Es el nombre nuevo de la «racha» de las mejores jornadas seguidas en Carga por puntos y en Datos y método. El cálculo no
  cambia.
- En el móvil, el progreso va entre el logotipo y el usuario y su detalle es una hoja desde abajo.
- Necesita el servidor 1.21.0 y su migración (`sql/migracion-progreso-dia.sql`).

## [1.20.2] - 2026-12-30 — Móvil: desplegables, ✕ y contraseña a tamaño de dedo

- En el móvil, el desplegable de casillas (Tipo, Técnico, Incidencias…) tiene el botón y las filas a 44 px, letra y casilla más
  grandes, la fila marcada en azul suave y una línea entre filas. En Pendientes y Pulidos, «Filtrar por IMEI», «Limpiar filtros»
  y «Seleccionar todo» también miden 44 px.
- La ✕ de las ventanas mide 44 px en el móvil y no tapa ningún título ni campo.
- «Editar descripción de solicitud» y «Cambiar contraseña» tienen en el móvil una cabecera fija con su propia ✕, que hace lo mismo
  que «Cancelar». En «Cambiar contraseña» los campos van a 16 px (el iPhone ya no hace zoom) y los botones a 44 px.
- El ojo de los campos de contraseña se toca en 44 px en el móvil, también en la entrada y en el cambio obligatorio.
- En el ordenador no cambia nada.

## [1.20.1] - 2026-12-30 — Pedidos: a un pedido web de Ms, solo un Ms

- A un pedido web de grado Ms el ERP solo le reserva un Ms de su mismo SKU, nunca un n/a ni otro grado. Así ese Ms deja de estar
  a la venta en cuanto entra el pedido. Si no queda ninguno, la fila sale «sin stock».
- Un IMEI que no es Ms en un pedido de Ms sale como «grado: …» en naranja; se puede validar como los demás.
- Las reservas de otro grado que hubiera en pedidos de Ms se sueltan solas. El historial de la fila dice «su grado no vale para
  este pedido (F, FD o RMA, ID solo con ID o Ms solo con Ms)».
- En el móvil: los mismos textos, sin cambios de tamaño ni de sitio.
- Necesita el servidor 1.20.1, que es quien aplica la regla. No hay migración.

## [1.20.0] - 2026-12-28 — Panel de carga: «Sale hoy a las…» y burbuja nueva

- **Salida del día.** Cada fila del panel de carga tiene un reloj (solo RENDIMIENTO y ADMIN) que abre «Salida de …»: a qué hora
  sale hoy ese técnico, antes o después de lo normal, «Solo hoy» o «Hasta el…» (31 días como mucho). El 100 % de su barra pasa
  a contar esas horas y la fila dice «hasta 18:00» a todos los que ven el panel. Elegir su salida normal, o la ✕ de la lista de
  días marcados, lo deja como estaba.
- Solo cambia el panel de carga de hoy: el nivel, la racha, el objetivo y Estadísticas siguen con el horario de siempre.
- **Burbuja de la fila.** Al pasar el ratón, «Hecho hoy» cuenta lo guardado hoy por pieza o tarea («3 Batería», «1 Otro ·
  altavoz») y «Pendiente», las asignaciones por tipo. Tiene el aspecto de la de «Trabajos» en IMEIs, en vez del cartel negro.
- En el móvil, el reloj mide 44 px y la ventana ocupa la pantalla; la burbuja es solo del ordenador.
- Necesita el servidor 1.20.0 y su migración (`sql/migracion-salida-dia.sql`).

## [1.19.1] - 2026-12-28 — Móvil: la hoja de técnicos separa a los que no vienen hoy

- En el móvil, al tocar el técnico de una tarjeta de Asignaciones, quien hoy no viene sale abajo, tras «No vienen hoy»,
  atenuado y con «Ausente» en vez del %, como en el panel de carga. Se le puede reasignar igual, con «Deshacer».
- En el ordenador no cambia nada (la pastilla «Ausente» y el texto «No vienen hoy» del panel salen ahora de una constante común,
  con las mismas clases).

## [1.19.0] - 2026-12-28 — Móvil: Asignaciones

- En el móvil (pantallas de menos de 768 px), **Asignaciones** es una lista de **tarjetas**, una por asignación: el IMEI, el
  trabajo, los avisos, el cliente, el comentario y quién la asignó. El **técnico se ve en la tarjeta**: un toque abre la lista
  de técnicos con su % de carga y reasigna al momento, con «Deshacer» como en el ordenador.
- El «⋯» de cada tarjeta tiene el resto: cambiar a glass o a reparación, editar comentario, modelo o cliente, marcar urgente o
  chasis, la pantalla rota (poner, cambiar o quitar, como en el ordenador), copiar el IMEI y borrar. La etiqueta lila
  «P.rota glass» / «P.rota taller» sale en la tarjeta con los demás avisos. Los filtros van en una hoja «Filtros» desde abajo,
  con la casilla «Pantalla rota».
- **Asignar trabajos** va por pasos: la lista de IMEIs y, al meter uno o tocar una fila, su detalle a pantalla completa;
  «Asignar →» pasa al siguiente rojo. El gesto de atrás en un detalle vuelve a la lista sin preguntar. En Pulido se escanea de
  seguido. **Técnicos de glass** y los buscadores, a tamaño de dedo (44 px) y con letra de 16 px para que el iPhone no haga zoom.
- Con esto acaba la fase 1 del móvil: las pantallas del día a día (Pendientes, el formulario, Stock, Pedidos y Asignaciones)
  tienen su vista del móvil.
- En el ordenador no cambia nada (la prueba visual de escritorio ahora incluye Asignaciones con filas, «Asignar trabajos» y
  «Técnicos de glass»). Solo cambia el texto de dos avisos de error de «Deshacer»: «Recarga la lista» en vez de «la tabla».

## [1.18.4] - Sin publicar — Objetivo del mes por racha y mejor semana

- Objetivo del mes por racha y mejor semana, medido en el último año: objetivo = racha + 10 % hacia la media de rachas + 25 % hacia la referencia del mejor ((su mejor semana + su racha) ÷ 2). El mejor también tiene algo que subir y a quien hace más siempre se le pide más.
- Un solo objetivo en todo el ERP: Estadísticas (Equipo, Datos y método y los colores) usa el de Carga por puntos.
- Técnicos: columnas Racha y Mejor semana, la referencia del mejor en la cabecera y unidades en los puntos del mes por tipo.
- Objetivos: cuatro campos (peso de la media de rachas, peso de la referencia, jornadas de la racha y jornadas para contar en el equipo).
- La referencia del mejor es su racha cuando su mejor semana no llega a ella o no tiene una semana válida (con 4 días trabajados o más).
- Cada mes se queda con los cuatro valores con que se calculó: lo que se guarde en Objetivos cuenta desde el día 1 del mes siguiente, aunque el mes se rehaga antes. Al desplegar un técnico en Técnicos, la cuenta sale con los valores de su mes.
- El panel de carga mide a cada persona contra su objetivo del mes (a quien no lo tiene, contra su nivel).

## [1.18.3] - Sin publicar — Glass: pantalla rota

- «Pantalla rota» es una **etiqueta del teléfono (IMEI)**, no una línea del formulario. El técnico de glass la pone desde el
  menú de su fila de glass («Pantalla rota en glass» o «Pantalla rota al abrir»).
- La etiqueta («P.rota glass» o «P.rota taller», en lila) sale en todas las asignaciones abiertas del IMEI (glass y reparación), en Pendientes, Asignaciones y la
  cabecera del formulario. Asignaciones tiene el filtro «Pantalla rota» dentro de «Estado».
- Logística puede ponerla, cambiarla o quitarla en cualquier asignación abierta. Borrar la asignación de glass no la quita.
- Al guardar una reparación del IMEI con una pieza de pantalla (nueva o reutilizada), la etiqueta se cierra sola.
- El Rastro del teléfono enseña la pantalla rota: cuándo se puso, a quién se carga, y cuándo se cerró (con la R…) o se quitó.

## [1.18.2] - Sin publicar — La tabla de puntos por fila se calibra sola cada mes

- **Puntos por fila se calibra sola el día 1 de cada mes** con los días mezclados del mes anterior: cada día de un técnico
  de Taller es una cuenta (los minutos que trabajó = la suma de lo que hizo × lo que cuesta cada tarea). La batería es la
  referencia (1 punto) y la velocidad de cada técnico se tiene en cuenta.
- Solo cambian solas las filas que se miden con precisión (al menos 40 casos, margen de ±20 % como mucho y un cambio de 0,05
  o más). Las demás y las que se ponen a mano no se tocan. Después se igualan glass, marco y láser y se rehace el mes.
- La pestaña «Estimación por asignación» se junta con «Puntos por fila» en una sola pestaña, **Puntos**. «Puntos por fila» se
  queda con las columnas Tarea y Puntos. En las dos tablas lo que calcula el ERP sale atenuado y lo puesto a mano, en negrita,
  con el botón «↺ ERP …» para volver al valor del ERP (antes, la «×»).
- Si la calibración falla, se reintenta cada hora, la igualación de glass espera y queda una línea al día en el Log.

## [1.18.0] - 2026-12-22 — Carga por puntos y Estadísticas con un solo equipo

- El panel **Carga de técnicos** cuenta **puntos** en vez de asignaciones. La barra verde son los puntos de lo que cada uno
  ya ha hecho hoy, con la valoración v7. La de arriba son los puntos estimados de lo que tiene asignado y sin cerrar. El
  100 % es el nivel propio de cada técnico: sus últimos 6 meses, escalado a su horario de hoy.
- Rol nuevo **Rendimiento**. Ve **Estadísticas › Carga por puntos**, con el nivel y el **objetivo del mes** de cada técnico,
  la comparación con la semana y el mes anteriores, y las dos tablas de puntos (por tipo de asignación y por fila). En
  **Gestión › Usuarios** solo ve el reloj ⏱ de cada técnico.
- La estimación por tipo de asignación la calcula el ERP cada noche; en la tabla de puntos por fila, glass, marco y láser se
  igualan cada mes y lo demás se cambia a mano. El valor calculado sale en gris; el que se pone a mano sale en negro, con una
  «×» para volver al del ERP.
- La **tapa trasera** que va con un chasis en la misma reparación ya no suma puntos (cambiar el chasis ya incluye la tapa).
- **Días que no viene**: en el reloj ⏱ de Gestión › Usuarios se marcan días enteros. Ese día el técnico sale atenuado y abajo
  en el panel como «Ausente», y la glass automática no le asigna nada. Si registra una reparación ese día, la marca de hoy
  se quita sola.
- **Estadísticas con un solo equipo.** Rendimiento del taller ya no separa Reparación y Cristal: todos están en **Taller**.
  La escala de glass, marco y láser se iguala cada mes para que un día de glass valga lo mismo que uno de reparación. Quien
  está en **Apoyo** queda fuera de las cifras del equipo, pero lo que hace suma en lo que genera el taller.
- En Gestión › Usuarios, la columna **Grupo** (Taller / Apoyo) solo la cambia el administrador. «Cambiar roles» ya no lleva
  el grupo.
- **Rendimiento también para un técnico.** Se puede dar Rendimiento a quien ya es Técnico (desde el 22/12): conserva todo lo
  del técnico y ve además Carga por puntos, los puntos del panel y Gestión › Usuarios con el reloj ⏱, como cualquier
  Rendimiento. Antes «Cambiar roles» lo rechazaba.
- Menú de Estadísticas: «Rendimiento" (la pantalla del taller, solo administrador) y «Carga por puntos».

## [1.17.2] - 2026-12-22 — Arreglos de la revisión del ERP

- **Papelera de una incidencia** (Pendientes y Asignaciones): quita solo esa incidencia y las asignaciones que vienen de ella. Antes
  borraba también las demás reparaciones abiertas del mismo móvil, aunque fueran de otro técnico.
- **Formulario de reparación:** si se corta la conexión al guardar y se cambia la fila antes de reintentar, primero se confirma lo que
  se envió; la fila vuelve a esos datos y avisa. Así una pieza no se descuenta dos veces.
- **Pedidos:** poner un IMEI ya no tapa la pantalla mientras se guarda (el lector puede seguir). La píldora de ShippyPro avisa también
  si fallan las reservas, la fecha de salida o el Simulador, o si no llega ningún pedido. El móvil de una fila cancelada
  queda libre para otro pedido, también con la etiqueta impresa.
- **Mis pulidos pendientes:** la selección ya no se pierde cuando la lista se recarga sola. Solo se pueden completar los propios.
- **Solicitudes de pieza:** una rechazada ya no tapa a la que ya se ha recibido.

## [1.17.1] - 2026-12-21 — Móvil: fechas a 16 px y el panel de carga minimizado

- En el móvil, los campos de fecha «Desde» / «Hasta» (detalle del IMEI, Historial, Historial de pulidos, Compras y Logs) van a
  16 px y con alto de dedo: el iPhone ya no amplía la página al tocarlos.
- El panel «Carga de técnicos», en un móvil que aún no lo ha tocado nunca, sale **minimizado** (la pastilla abajo a la
  derecha) en vez de abierto tapando media pantalla. Lo que cada uno elija después se recuerda como siempre.
- En el ordenador no cambia nada.

## [1.17.0] - 2026-12-21 — Móvil: Pedidos de teléfonos

- En el móvil (pantallas de menos de 768 px), **Pedidos de teléfonos** es una lista de **tarjetas**, una por móvil pedido: su
  n/m, el estado, el SKU y el IMEI. Arriba, el buscador y los contadores; los filtros van en una hoja «Filtros» desde abajo.
  La lista empieza por el final, como en el ordenador.
- Al tocar una tarjeta se abre el **detalle de la fila** a pantalla completa: el campo del IMEI (escribir o pegar, a 16 px
  para que el iPhone no haga zoom), los recomendados, «Guardar igual» y «Siguiente sin IMEI →», y todos los botones del panel
  (marca, falta por enviar, cancelar, validar el SKU, etiqueta). El gesto de atrás del móvil vuelve a la lista.
- En el ordenador no cambia nada (la prueba visual de escritorio ahora incluye Pedidos con datos).

## [1.16.0] - 2026-12-21 — Móvil: Stock de teléfonos y el detalle del IMEI

- En el móvil (pantallas de menos de 768 px), **Stock de teléfonos** va por pasos: la lista de modelos (con sus capacidades y el
  reparto listos / taller / revisión) y, al tocar uno, ese modelo con sus pestañas, la tabla color × grado (la columna del color
  fija), una hoja «Filtros» (lo que se ve, color, grado, batería, ubicación, técnico y el orden) y sus móviles en tarjetas.
- **Por pasar a NSYS** y **Qué revisar** también: las tarjetas de arriba se deslizan, cada fila es una tarjeta con sus datos y sus
  botones (Hecho, Deshacer, Ignorar, Descartar, Revisado, Copiar IMEIs), y en «Qué revisar» cada modelo-color se abre con sus
  móviles. Las descargas de Excel van a Descargas.
- **El detalle del IMEI**: la ficha de NSYS en columna y los trabajos en tarjetas, con «⋯» para las mismas acciones que el clic
  derecho y «Copiar Id».
- Los campos de texto de las ventanas de descartar, «Pegar varios» e incidencia van a 16 px en el móvil (el iPhone no hace zoom).
- En el ordenador no cambia nada (la prueba visual de escritorio ahora incluye Stock de teléfonos con datos y el detalle del IMEI).

## [1.15.0] - 2026-12-21 — Estadísticas › Rendimiento del taller

- Nueva pantalla **Estadísticas › Rendimiento del taller**, solo para administradores, con los datos del ERP desde el
  11/06/2026. Cuatro pestañas:
  - **Hoy / Ayer**: lo que se ha reparado cada día (a elegir entre los últimos días con trabajo), teléfonos y puntos por
    jornada, quién hizo qué y las horas extra aparte. «Hoy» cuenta solo la parte de la jornada que ha pasado.
  - **Equipo**: cada técnico frente a su objetivo, con semáforo, tendencia y lo más destacable; por semanas, bloques de dos
    semanas, meses o los últimos 6 meses.
  - **Productividad**: teléfonos y puntos por jornada, de dónde salen los puntos de cada técnico (por tipo de trabajo),
    rendimiento a lo largo del día, horas extra y evolución del ritmo.
  - **Datos y método**: de dónde salen los datos, controles que pasan, objetivo de cada técnico, calibración de los puntos y
    calendario de festivos.
- Con el **aspecto de la herramienta «Calidad del taller»** que se usaba hasta ahora: fondo color papel, letra Archivo
  (va con la web), títulos grandes, tarjetas grises y pestañas subrayadas. El periodo está arriba a la izquierda y se
  queda fijo al bajar, y los datos a revisar salen en una línea («Hay 2 datos a revisar») con el botón a Datos y método.
  En el móvil, las pestañas se deslizan de lado. El resto del ERP no cambia.
- **Los puntos de cada trabajo se editan ahí mismo** («Cuánto vale cada trabajo»). Al guardar, el cambio queda en el Log y
  se recalcula todo el histórico, para que las semanas sigan siendo comparables.
- Con muy pocas jornadas en el periodo no se da cifra de ritmo (un guion, nunca un 0).
- En **Gestión › Usuarios** hay una columna nueva, **«Papel en estadísticas»** (Reparación, Cristal, Posventa, Apoyo o No
  cuenta), que se cambia desde la misma fila y decide con quién se compara cada técnico.
  Al actualizar, cada técnico empieza con Cristal si tenía la glass automática, No cuenta si estaba fuera de las estadísticas
  y Reparación el resto. Después, la glass automática ya no cambia el papel: a quien pase a la línea de cristal hay que
  ponerle «Cristal» a mano.
- El apartado «Estadísticas» vacío del menú desaparece para quien no es administrador: ya no sale en el menú ni se puede
  abrir por la dirección.
- En el móvil, las tarjetas se ponen una debajo de otra y las tablas se desplazan dentro de su marco. En el ordenador, el
  resto de pantallas no cambia.

## [1.14.0] - 2026-12-21 — Móvil: el formulario de reparación

- En el móvil (pantallas de menos de 768 px), el formulario de reparación (el de «Añadir reparación» y «Añadir glass» desde
  Pendientes, y el de «Editar» desde el Historial y los IMEIs) es una **lista de componentes**: cada uno en una línea con su
  cantidad, la marca de la pieza y su estado. Al tocar una línea se abre ahí mismo con «+ Nueva» / «↺ Reutilizada» (o
  «Solicitar pieza»), el SKU, el stock con su previsión, − y +, la observación y «✓ Guardar fila».
- La cabecera (IMEI, ✕ y modelo) queda arriba y «Terminar asignación» / «Guardar cambios» abajo, fijos. Los campos de texto van
  a 16 px para que el iPhone no haga zoom.
- Las opciones de la lista de los combos de modelo y SKU miden 44 px de alto en el móvil, para tocarlas con el dedo.
- En el ordenador no cambia nada (la prueba visual de escritorio ahora incluye el formulario abierto).

## [1.13.1] - 2026-12-21 — Color de la cuenta: el fondo también

- El fondo gris de las pantallas (detrás de las tablas, y en los diálogos grandes de Pedidos y de asignar trabajos) toma un
  gris claro del color de la cuenta: verde, petróleo, granate, berenjena o grafito. Antes era el gris azulado del azul marino
  para todos y desentonaba con los demás colores.
- En azul marino (y sin color elegido) el fondo es el de siempre. El fondo de Gestión, el del login y el de los diálogos
  pequeños no cambian.

## [1.13.0] - 2026-12-19 — Color de la cuenta

- Cada persona elige el color de su cuenta en «Hola, …» › «Color de la cuenta»: azul marino, verde bosque, petróleo,
  granate, berenjena o grafito. Cambia la barra, la pestaña activa de la columna, los botones y la fila seleccionada; los
  colores de estado de las filas no cambian. Sirve para distinguir cuentas en un PC compartido.
- Se guarda en la cuenta (servidor): sale igual en cualquier PC y en el móvil. Sin elegir, azul. El login siempre es azul.
- Servidor: columna `Usuario.COLOR` (`sql/migracion-color-cuenta.sql`, va antes del servidor), `color` en el login y
  `PUT /api/usuarios/yo/color`.

## [1.12.0] - 2026-12-17 — Listas: aviso «Sin actualizar» en la etiqueta del pie

- Cuando el último refresco de una lista falla, la etiqueta del pie deja de decir «Actualizado 10:42» y pasa a ámbar:
  **«⚠ Sin actualizar desde 10:42 · pulsa para reintentar»**. La hora es la del último refresco bueno y se queda parada
  mientras siga fallando; si es de otro día, lleva la fecha («desde 16/12 18:05»), también si la pestaña se queda abierta
  con el aviso toda la noche. Al pulsarla recarga como siempre, y en cuanto un refresco sale bien vuelve sola a
  «Actualizado». El aviso es de esa lista: no depende del banner de conexión.
- Si el PC se queda **sin red del todo** (cable fuera, Wi-Fi caído), la etiqueta no pasa a ámbar: lo avisa el banner
  «Sin conexión con el servidor», y la lista se vuelve a pedir sola al volver la red.
- Marcar «Auto» en Stock o cambiar de técnico en Asignaciones con el aviso puesto lo quita hasta la siguiente recarga, pero
  la hora sigue siendo la del último refresco bueno.
- Va en las 8 pantallas con etiqueta: Pendientes (Reparaciones, Glass y Pulidos), Asignaciones, Historial (y el de pulidos),
  Stock actual, Proveedores y Pedidos (en Pedidos, si falla cualquiera de sus dos listas).
- El lector de pantalla lo anuncia una vez («Lista sin actualizar desde las 10:42.»); los refrescos normales no se leen.
- **Un reintento antes de avisar:** si una lista no llega por un corte (red, tiempo de espera o error del servidor), se
  vuelve a pedir una vez, un segundo después, antes de darla por fallida. Un paquete perdido ya no cuenta como fallo. Los
  demás errores no se reintentan, y las escrituras (guardar, asignar…) tampoco. El diálogo «Sin conexión con el servidor» de
  la carga inicial sigue saliendo una sola vez, tras el reintento. Si el servidor no contesta en absoluto, el aviso puede
  tardar hasta ~31 s (dos esperas de 15 s).
- En el ordenador, el estado normal de la etiqueta no cambia. En el móvil, el aviso cabe a 390 px y, si no cabe, baja de
  línea sin desbordar.

## [1.11.2] - 2026-12-17 — Stock de teléfonos: el grado «N/A» de NSYS es n/a

- NSYS tiene desde el 17/12 un grado **«N/A»** creado a mano, además del «n/a» de siempre. En **Stock de teléfonos** los dos
  son el mismo: una sola opción «n/a» en el filtro de grado, una sola columna en la tabla color × grado, el mismo orden y la
  misma pastilla ámbar con borde discontinuo. El servidor (SKU acabado en NA, reserva de pedidos) ya los trataba igual.

## [1.11.1] - 2026-12-16 — Horario por técnico: sin «Copiar el lunes»

- En el diálogo del horario se quita **«Copiar el lunes a los demás días»**: ponía la salida del lunes (18:00) a todos los
  días y no sirve en el taller. «Horario propio» sale, como antes, con el horario del taller día a día (L–M 8:30–18:00,
  X–J 8:30–17:00, V 8:30–14:30), y cada día se cambia en su fila.

## [1.11.0] - 2026-12-16 — Horario por técnico (jornada reducida)

- En **Gestión › Usuarios**, cada técnico tiene un botón **Horario** (el reloj). Abre su horario por días de la semana
  (entrada y salida), con una fecha **«desde»**: «Como el taller» o un horario propio. Hay «Copiar el lunes a los demás días»,
  las horas de cada día y de la semana, y la lista de periodos con Editar y Borrar. Las horas del día son salida − entrada; si
  pasan de 6 h se resta media hora de comida.
- Debajo del nombre, si hoy tiene horario propio, una etiqueta con el reloj: «L–V 8:30–14:30» (o «Horario propio · N h»).
- En el **panel de carga** de Asignaciones, el % de cada técnico va sobre **sus** horas de hoy. Quien no trabaja hoy sale
  como «no trabaja hoy», y el tooltip dice su jornada. Con el horario del taller, todo da lo mismo que antes.
- El reparto automático de **glass** tiene en cuenta las horas semanales de cada uno.
- En el móvil, la columna de acciones de Usuarios se desplaza como antes y sus botones ya no se encogen. El diálogo del horario
  ocupa la pantalla entera.

## [1.10.0] - 2026-12-16 — IMEIs: los componentes usados, en la celda «Trabajos»

- En **Reparaciones › IMEIs**, la celda **Trabajos** del maestro tiene una segunda línea, en gris pequeño, con los componentes
  que se usaron en sus reparaciones: `lcdi13, bati13`. Las piezas repetidas salen una vez con «×2», y las reutilizadas en
  cursiva con «(reut.)». Si las reparaciones no llevaron piezas, «sin piezas». Si solo hay glass o pulidos, no hay segunda línea.
- Al pasar el ratón sale el desglose: cada trabajo con su fecha, su técnico y sus piezas. Al pulsar la celda se abre en una
  ventana con «Copiar» (en el móvil, al tocarla). «Copiar celda» copia el recuento y las piezas.
- «N Rep» cuenta reparaciones distintas (por su ID). Como el formulario guarda una reparación por pieza, el número es el de
  siempre: «3 Rep» con tres piezas cambiadas.

## [1.9.0] - 2026-12-15 — Móvil: Pendientes de los técnicos

- En el móvil (pantallas de menos de 768 px), las tres pestañas de Pendientes (Reparaciones, Glass y Pulidos) se ven en
  **tarjetas**: tipo, Id y fecha, el IMEI grande, modelo, quién asignó, cliente, comentario y estados, con el borde de color
  de siempre.
- «Añadir reparación» / «Añadir glass» va en la tarjeta, a un toque. El resto de acciones (Copiar IMEI, por cerrar, entrega
  del glass, llegada y, para el supertécnico, Borrar) en el botón «⋯», que abre una hoja desde abajo.
- En Pulidos, tocar la tarjeta la marca; «Completar seleccionados (n)» queda fijo abajo (la pastilla «Carga» se pone encima).
- Pestañas y filtros a todo el ancho; el filtro por IMEI con letra de 16 px para que el iPhone no haga zoom. En el ordenador
  no cambia nada (la prueba visual de escritorio ahora incluye Pendientes con filas).

## [1.8.0] - 2026-12-15 — Pedidos: una reserva cambia sola a un móvil que encaja mejor

- Si un pedido se reservó con un móvil que encaja peor (por ejemplo, un C de otro color) y después queda libre uno de un **puesto
  mejor** (por ejemplo, el SKU exacto), la reserva cambia sola al nuevo en la pasada siguiente (cada 5 minutos). El de antes vuelve
  a stock: si el bot lo había descontado, lo devuelve a su caja.
- Solo cuenta el puesto, no la caja ni el grado dentro del mismo puesto. Las filas sin reserva van primero: una mejora solo coge lo
  que sobra, y nunca el móvil reservado en otra fila.
- El historial de la fila lo cuenta: «Reserva quitada: entró un móvil de un puesto mejor; vuelve a stock» y la reserva nueva con su
  puesto («Puesto 1 · … (antes puesto 3)»).
- Si logística coge el de antes y lo pica, manda el picado, como siempre.

## [1.7.0] - 2026-12-15 — Asignaciones: cambiar el tipo de una asignación (reparación ↔ glass)

- En **Asignaciones**, la columna **Tipo** es un desplegable con la píldora del tipo: una reparación pasa a glass, o al revés,
  sin borrarla y crearla otra vez. Conserva la fecha de asignación (y su sitio en la cola y la carga), el técnico, el
  comentario, el urgente y lo que el técnico tuviera a medias. Sale con un ID nuevo (`A…` ↔ `AG…`) y con el aviso con
  «Deshacer» de 8 s.
- La marca de **chasis** se guarda al pasar a glass, donde no cuenta ni se ve, y vuelve al pasarla otra vez a reparación.
- No se deja si está «por cerrar», si tiene una solicitud de pieza, si es una glass ya entregada, si el móvil ya tiene abierta
  una del otro tipo o si viene de una incidencia: la otra opción sale apagada con el motivo debajo.
- El pulido y quien no tiene Logística siguen viendo la píldora de siempre. En el CSV, «Chasis» solo dice «Sí» en las
  reparaciones. Va con el servidor 1.7.0.
- Tras el cambio, la fila queda seleccionada y la tabla se desplaza hasta ella.

## [1.6.0] - 2026-12-15 — La web se puede usar en el móvil (base común)

- En pantallas de menos de 768 px (el móvil), la columna lateral se esconde y en la barra sale un botón **☰** que abre el mismo
  menú, con los mismos grupos. Se cierra al elegir una pantalla, al tocar fuera, con la ✕ o con Escape.
- En el móvil, las ventanas ocupan la pantalla entera y se desplazan por dentro; la ✕ se queda fija arriba a la derecha al
  desplazar. El panel de carga va abajo a todo el ancho; ni él ni su pastilla se pueden arrastrar (arrastrar no guarda posición) y se
  quedan por debajo de las ventanas abiertas, para no tapar sus botones. Las notificaciones, el rastro
  del IMEI y los avisos caben en la pantalla.
- Las pantallas todavía no adaptadas se desplazan de lado; se irán adaptando una a una.
- En el ordenador **no cambia nada**: lo comprueba una prueba visual nueva (`tests/local/escritorio-intacto.spec.ts`, 45
  capturas: 15 por ancho).

## [1.5.5] - 2026-12-14 — Pedidos y Simulador: un C sin reparar de otro color dice también el color

- Si el móvil picado o reservado es un **C sin reparar** y además **no es del color del pedido**, la celda del IMEI dice los dos:
  «grado: C · color: Negro» (antes solo «grado: C», y el color no se veía). Al pasar el ratón, «otro color (Negro)» va detrás del
  grado. Si es del color del pedido, como siempre. Lo decide el servidor (servidor y web van juntos).

## [1.5.4] - 2026-12-14 — Pedidos y Simulador: la caja sale siempre en la celda del IMEI

- La celda del IMEI enseña siempre la caja del móvil (picado o reservado), también cuando lleva un aviso («color: …», eSIM, N/A,
  reparándose…) o está validada. Antes solo salía cuando no había ningún aviso, así que unas veces se veía y otras no. Va la
  última, en gris. Si falta sitio, se recorta antes la caja que el aviso (el aviso nunca queda tapado por ella). Al pasar el
  ratón, la caja es la última línea.

## [1.5.3] - 2026-12-14 — Pedidos: un pedido que sale sin IMEI espera al IMEI picado

- Si un pedido con un móvil reservado sale **sin picar el IMEI**, la reserva ya no se quita al momento: espera hasta 2 días
  laborables a que se pique (a mano o con el libro de ventas de Amazon). Si se pica el reservado, queda confirmado; si se pica otro,
  el reservado vuelve a stock (el bot lo devuelve a su caja). Si en esos 2 días nadie pica nada, la reserva se quita («salió sin picar
  el IMEI en 2 días laborables; vuelve a stock») y el bot también lo devuelve. Antes el reservado se quedaba en «Pedidos realizados»
  aunque hubiera salido otro móvil.

## [1.5.1] - 2026-12-09 — Stock de teléfonos: el selector SIM sale siempre

- El selector «SIM: Todas · Física · eSIM» sale en todos los modelos, también en los que solo tienen móviles de un tipo: la
  opción que no tiene ninguno sale con 0, en gris y sin poder pulsarse (como una capacidad sin stock). Así el selector está
  siempre en el mismo sitio y se ve de un vistazo si un modelo no tiene eSIM o SIM física.

## [1.5.0] - 2026-12-09 — Stock de teléfonos: selector SIM física / eSIM

- En la cabecera del modelo, detrás de las pestañas de capacidad, «SIM: Todas · Física · eSIM» con su número de stock. Solo sale si
  el modelo tiene móviles de los dos tipos. Se combina con la capacidad (los números de cada uno cuentan con lo elegido en el otro)
  y filtra la tabla color × grado, los filtros, el contador, la tabla y el número de «Ver reservados».
- Cambiar de SIM no borra los filtros; abrir otro modelo vuelve a «Todas»; cambiar de capacidad la mantiene si esa SIM
  tiene algo en la capacidad nueva (si no, vuelve a «Todas»). El buscador de SKU elige también la SIM si todos los móviles del
  SKU son de un tipo. Solo web: el servidor ya mandaba `esEsim`.

## [1.4.0] - 2026-12-04 — Roles que se suman

- Cada persona puede tener varios roles, que se suman: **Técnico** (repara y recibe trabajo) y **Logística** (asigna,
  corrige, pedidos, stock de teléfonos, compras y proveedores). El supertécnico es tener los dos. **ADMIN** incluye
  Logística y deja de estar en solo lectura: asigna, corrige y edita como el supertécnico, y tiene el contador de
  Asignaciones y la campana. Su pantalla de entrada sigue siendo Historial. Para técnicos y supertécnicos no cambia nada.
- Gestión › Usuarios sustituye a Técnicos: alta con las casillas Técnico y Logística, columna Roles y «Cambiar roles» (con
  Antes → Después; no deja quitar Técnico a quien tiene trabajo sin terminar). Los administradores no salen en la lista:
  se gestionan fuera de la aplicación. `/gestion/tecnicos` lleva a `/gestion/usuarios`.
- Si a alguien le cambian los roles con la sesión abierta, en su siguiente acción vuelve al login con «Tus permisos han
  cambiado; vuelve a entrar.». Las sesiones abiertas antes del despliegue siguen valiendo.
- Stock: el menú de una pieza es la suma de lo que da cada rol (Técnico: Solicitar pieza; Logística: Pedir, Editar stock,
  Activar/Desactivar; Admin: además Ajustar mínimo).
- Necesita el servidor 1.4.0 (tabla Usuario_Rol, `sql/migracion-roles-acumulables.sql`).

## [1.3.1] - 2026-12-04 — Grado ID: solo con ID

- A un pedido que pide grado ID solo se le reserva un móvil de grado ID (mismo color y formato). Si no hay, la fila queda en blanco:
  nunca un n/a ni otro grado en su lugar. Un ID nunca va a un pedido que no pide ID.
- La reserva de un ID que no va con su pedido (pasa a ID en un pedido que no lo pide, o deja de ser ID en uno que sí) se suelta
  (motivo NO_VENDIBLE) y el bot lo devuelve a su caja.
- Aviso rojo `GRADO_ID` en la celda del IMEI y en la etiqueta RESERVADO («pedido de ID: es A», «es ID: el pedido no es de ID»), con
  «Validar SKU»; la lista de propuestos solo ofrece lo que corresponde. Si la fila está validada (sin el grado del móvil), el aviso
  dice «grado ID: no va con el pedido». El historial de una reserva soltada por el grado dice «su grado no se vende para este pedido
  (F, FD o RMA, o un ID que no va con su pedido)». Servidor y web, sin migración.

## [1.3.0] - 2026-12-04 — Simulador: «cancelado» en la columna M

- Servidor: una línea de «Registro actividad» con «cancelado» (lo que empiece por «cancel»; «NO» o «anulado» no cuentan) en la
  columna M («Rectifica a factura (si procede)») cuenta como si se hubiera borrado de la hoja: la pendiente se cierra en la segunda lectura y suelta su reserva, y a la
  cerrada se le quita el IMEI. El script de B2B lo escribe cuando el cliente quita un móvil de un pedido. La web solo sube el número.

## [1.2.1] - 2026-12-03 — Stock: el número de reservados es el de lo que se ve

- Stock de teléfonos: se quita la píldora «N reservados», que contaba todo el stock y confundía junto a una tabla sin reservados. El
  número de «Ver reservados (N)» cuenta solo los reservados del modelo abierto, su pestaña de capacidad, el SKU y los filtros, y
  cambia con ellos, esté el interruptor encendido o apagado. Solo web; el servidor sigue en 1.2.0.

## [1.2.0] - 2026-12-03 — Pedidos sin lo que ya no está; RESERVADO con el color de su aviso

- Pedidos y Simulador ocultan las filas «Ya no está en ShippyPro» / «Ya no está en el Simulador» de la tabla y de todos los
  contadores (las del Simulador con IMEI, «IMEI en el Simulador», no se ocultan). Interruptor «Ver las que ya no están (N)»; al
  buscar, salen siempre.
- Stock de teléfonos: la etiqueta «RESERVADO · cliente · pedido», la raya azul, la píldora y «Ver reservados» son solo para los
  reservados que el bot ya pasó a «Pedidos realizados». Un reservado que sigue en stock o en otra caja se ve como cualquier otro.
- Stock de teléfonos: la etiqueta RESERVADO coge el color del aviso de su reserva (rojo, naranja o ámbar, como la celda de Pedidos;
  azul si no hay aviso) y su texto al pasar el ratón añade las frases del aviso. El servidor 1.2.0 manda `reserva.aviso`.

## [1.1.0] - 2026-12-03 — Reservados: las mismas ayudas que un IMEI picado y «Ver reservados» en Stock

- Pedidos: la celda de una fila reservada enseña lo mismo que con un IMEI picado (fondo, N/A, quién lo tiene, SIM, caja y su
  explicación al pasar el ratón), con el IMEI tenue. No cuenta en «no cuadran» ni se puede validar el SKU.
- Stock de teléfonos: interruptor «Ver reservados» y píldora «N reservados». Cada reservado sale con «RESERVADO · cliente · pedido»
  (Amazon: «Amazon» y el pedido si está asociado). Es solo una ayuda: los reservados no cuentan como stock.
- Servidor 1.1.0: un reservado al que el taller le pone grado F, FD o RMA suelta su reserva también cuando el bot ya lo pasó a
  «Pedidos realizados» (motivo NO_VENDIBLE) y el pedido se reserva con otro teléfono. El bot lo devuelve a su caja, salvo que en
  NSYS ya tenga ese grado o se haya reparado después del descuento: entonces queda «sin destino» («No se devuelve solo») y una
  persona lo pasa a la caja de su grado.

## [1.0.1] - 2026-12-02 — Pedidos: el plugin de la web ya no recibe los IMEI solo reservados

- Servidor 1.0.1: la lista de vendidos que pide el plugin de la web (con canal) trae solo los IMEI puestos en la fila; los reservados
  que logística aún no ha picado van únicamente al bot de stock. Antes, «Revisar y sincronizar» podía proponer un móvil reservado como
  si fuera el del pedido y acabar en la factura. La web solo cambia el número de versión.

## [1.0.0] - 2026-12-01 — Primera versión estable

- El ERP lleva meses en producción: taller desde octubre, Pedidos desde el 21/11 y el Simulador desde el 30/11. Esta versión es la
  0.9.53 tal cual, sin cambios de código.
- Desde aquí, versionado semántico estricto (MAYOR.MENOR.PARCHE, sin cuarto número): PARCHE para arreglos, MENOR para funciones
  nuevas y MAYOR solo para cambios que rompan lo anterior (por ejemplo, la API del bot o de las webs).

## [0.9.53] - 2026-12-01 — Bot: un móvil que devuelve el cliente vuelve al stock

- Servidor 0.9.53: cuando el cliente devuelve un móvil (venta deshecha en NSYS, después de su venta), el ERP deja de mandárselo
  descontar al bot; si el bot ya lo había vuelto a pasar a «Pedidos realizados», lo devuelve a su caja o a «sin localización»; y la
  fila de esa venta deja de ocuparlo (aviso «IMEI en otro pedido», reservas y recomendados). La web solo cambia el número de versión.

## [0.9.52] - 2026-12-01 — Pedidos: reserva de las webs y el Simulador con C, B y N/A; reserva real del Simulador

- Servidor 0.9.52: la reserva de las webs y del Simulador (siempre del mismo formato) coge, en este orden, el SKU exacto, un C del
  mismo color y de otro color (si la línea pide A o A100), un N/A del mismo color (pida el grado que pida), un B del mismo color y de
  otro color (si pide A o A100) y un N/A de otro color. Con el ajuste nuevo del servidor, las reservas del Simulador pasan a «Pedidos
  realizados» en NSYS como las de Amazon y las webs. La web solo cambia el número de versión.

## [0.9.51.2] - 2026-12-01 — Pedidos · vista Simulador: sin textos de ShippyPro

- Pedidos · vista Simulador: el historial dice «Entró desde el Simulador» y, si la línea se borra de la hoja, «la línea ya no está
  en el Simulador»; el filtro de «Enviado» dice «Cerradas en el Simulador». La vista Pedidos no cambia.

## [0.9.51.1] - 2026-12-01 — Pedidos · vista Simulador: la celda del IMEI y el detalle enseñan los avisos, la caja y el estado igual que en Pedidos (solo lectura)

- Pedidos · vista Simulador: la celda del IMEI y el detalle enseñan los avisos, la caja y el estado igual que en Pedidos
  (solo lectura); en el detalle, la tienda es «Simulador» y una línea pendiente sin IMEI dice «Sin IMEI todavía.».

## [0.9.51] - 2026-11-30 — Pedidos: vista «Simulador»

- Pedidos: nueva vista «Simulador» con las líneas del cliente B2B del Simulador de movimientos y su IMEI reservado; solo lectura,
  el IMEI se sigue tecleando en el Simulador.

## [0.9.50] - 2026-11-30 — Avisos en directo en el taller

- Lo que hace otra persona en el taller (cerrar una asignación, entregar a glass, asignar, solicitudes…) aparece en 1-2 s
  en Pendientes, Asignaciones, Historiales, la campana y el panel de carga, sin pulsar F5.
- Asignaciones sigue sin moverse con un menú, un desplegable o una ventana abiertos: se pone al día al cerrarlos.
- Con los avisos conectados, las listas del taller solo se recargan solas cada 5 min de respaldo (antes, cada minuto).
- El contador de Asignaciones del lateral baja al momento al cerrar o entregar desde Pendientes.

## [0.9.49] - 2026-11-26 — Reserva web: un móvil sin revisar (N/A) vale para un pedido A o A100 (solo servidor)

- En los pedidos de las webs (Distribuidores, Particulares, la tercera web) de grado A o A100, la reserva coge ahora un móvil sin
  revisar (n/a, sin caja o en Devolución) del mismo modelo, capacidad, formato y color si no hay el SKU exacto. Va delante del
  B o C: al revisarlo puede salir A y ahorrarse la reparación.
- Es lo que vende la regla «n/a como A» del ciclo de stock: sin esto, esos pedidos se quedarían sin reserva.
- Para A- y A-100, nunca. Con un trabajo del taller abierto, solo el SKU exacto, como antes.
- Arreglo: un pedido web cuyo SKU A100 agrupa en el maestro A+100, A100 y C100 no contaba como «A o A100» (se miraba el primer
  producto, el A+100), así que no aceptaba ni el N/A ni el B o C. Ahora cuenta lo que acepta el SKU.

## [0.9.48.5] - 2026-11-26 — El buscador de Pedidos encuentra también el IMEI reservado (solo servidor; sale a producción con la 0.9.49)

- Al buscar un IMEI sale también la fila que lo tiene reservado, no solo las filas donde está puesto. Antes, buscando el IMEI
  de un móvil reservado que se había vendido antes y volvió a stock, solo salía la venta antigua.

## [0.9.48.4] - 2026-11-26 — Reserva: el eSIM entra para un pedido de SIM física, y al revés (solo servidor)

- La reserva nunca cogía un eSIM para un pedido de SIM física (ni un físico para un pedido eSIM), porque el maestro escribe
  «eSIM» en el modelo («15 PRO eSIM») y el reparto lo comparaba tal cual. Ahora el modelo se compara sin «eSIM» y en Amazon
  entran los puestos del otro formato: 3 (mismo color y grado), 4 (B/C), 6 (N/A de otro color) y 8 (A/A- de otro color).
- En las webs no cambia nada: siguen sin aceptar el otro formato.
- Las reservas ya hechas no cambian: una fila que reservó otro móvil lo mantiene hasta que se suelte.

## [0.9.48.3] - 2026-11-26 — El bot devuelve también lo que estaba «En revisión» (solo servidor)

- Un móvil que estaba sin caja en NSYS («En revisión») y hay que devolver (se picó otro IMEI, se soltó la reserva o se corrigió
  el IMEI) vuelve a la localización de NSYS «--------------», que el ERP trata igual que «sin localización». Antes quedaba
  como «no se devuelve solo · sin caja» y había que moverlo a mano.
- Con el descuento de reservados encendido, el bot vuelve a descontar todos los reservados, también los «En revisión».

## [0.9.48.2] - 2026-11-26 — Reserva: al bot solo van los reservados que tienen caja en NSYS (solo servidor)

- Cuando se encienda que el bot descuente los IMEI reservados, solo descontará los que en NSYS están en una caja. Los que están
  «En revisión» (sin caja) se quedan apartados solo en el ERP, como hasta ahora: NSYS no deja devolver un móvil a «sin
  localización», así que si se picara otro no se podrían devolver solos. Mientras ese ajuste siga apagado, no cambia nada.

## [0.9.48.1] - 2026-11-25 — Reserva: todos los reservados de pedidos vivos llegan al bot (solo servidor)

- Cuando se encienda que el bot descuente los IMEI reservados, entrarán todos los de pedidos que siguen pendientes, aunque la
  reserva tenga más de 7 días (antes se quedaban fuera y el móvil seguía vendible en NSYS). Mientras ese ajuste siga apagado,
  no cambia nada.

## [0.9.48] - 2026-11-25 — Pedidos: el ERP reserva un IMEI para cada pedido al entrar

- En cada lectura de ShippyPro (cada 5 min), el ERP **aparta un teléfono concreto** para cada fila sin IMEI, con los criterios de
  Amazon (abanico del maestro, sustitutos eSIM/SIM física, B/C para el taller, otros colores; un Ms nunca se reserva: lo decide y lo pica una persona)
  y de las webs (SKU exacto; B/C del mismo color y formato solo para pedidos A). Primero Amazon, después Distribuidores, Particulares y
  la tercera web; dentro, el pedido más antiguo. Dentro de cada puesto, la caja (Listos primero), el grado y el más antiguo en stock.
- En la celda, el IMEI reservado sale **tenue**. La fila sigue contando como **sin IMEI**. Al picar ese IMEI queda **confirmado**; si se
  pica otro, el reservado vuelve a stock.
- Contadores nuevos **«reservadas»** y **«sin stock»**, pulsables.
- Los IMEI recomendados de la celda ponen los **Ms siempre al final**, detrás de todo lo demás, aunque lleven más tiempo en stock.
- En los recomendados (▾), el IMEI reservado para ese pedido sale **el primero**, con «reservado para este pedido»; los reservados
  para **otros** pedidos ya no se proponen (se pueden seguir picando a mano).
- El **historial** de la fila dice por qué se reservó (puesto, caja y grado), quién lo confirmó, si se picó otro y si la reserva se
  quitó (cancelado, enviado sin IMEI, no encontrado en NSYS, ya no disponible), con etiquetas de color.
- Preparado para que el bot de NSYS **descuente también los reservados** (ajuste `pedidos.reserva.al-bot`, **apagado** hasta que
  el bot de producción lleve unos días devolviendo; se enciende a mano). Encendido, los pasa a «Pedidos realizados» para que no se
  vendan dos veces y los **devuelve a stock** cuando la reserva se suelta sin que nadie pique ese móvil: se pica otro encima, se cancela el pedido o se le
  pone una marca. Si el pedido ya no está en ShippyPro, o tenía la etiqueta impresa, no se devuelve solo:
  lo comprueba una persona (como en la 0.9.47). En la lista del bot salen con el motivo `RESERVA_LIBERADA`.
- Servidor, web y migración aditiva (`migracion-pedidos-reserva.sql`).

## [0.9.47] - 2026-11-25 — El bot de NSYS devuelve a stock los móviles que salieron de un pedido

- Cuando se cambia el IMEI de un pedido (o se cancela con «Cancelar móvil») después de que el bot de NSYS haya pasado el móvil
  a «Pedidos realizados», el ERP se lo dice al bot y el bot lo devuelve a la caja donde estaba (si esa caja se vende). Queda en
  el historial de la fila: «Devuelto a stock», «No se pudo devolver» o «No se devuelve solo (lo mueve una persona)» con el motivo
  (sin caja, caja o grado que no se vende, reparado después, pedido que ya no está en ShippyPro).
- La devolución automática empieza cuando el bot de producción se actualice (plan 3); hasta entonces la lista sale vacía.

## [0.9.46.3] - 2026-11-25 — Pedidos: el IMEI se pica en la propia celda y la vista filtrada no se mueve

- El IMEI se lee o se escribe en la propia celda: al pulsarla, la celda es el campo (con el contador y un ▾ para los
  recomendados). Ya no se abre el desplegable que tapaba las filas de debajo. La marca, la nota, «Validar SKU» y «Cancelar móvil»
  están solo en el panel de la fila. Para quitar el IMEI: campo vacío y Enter.
- Una lectura que no es un IMEI válido (cifra de control mala o más de 15 cifras) no se guarda y no frena: la celda queda en rojo
  «IMEI no válido» y el campo sigue a la siguiente fila. Al revisar, se pulsa la roja: trae la lectura; se lee otra o, si fue la
  cifra de control, «Guardar igual». El rojo se recuerda en ese navegador (24 h como mucho) hasta poner un IMEI en la fila.
- Con un filtro puesto (p. ej. «sin IMEI»), las filas que se van picando no desaparecen: la vista se queda como al poner el filtro,
  como en Excel, hasta cambiar el filtro, el periodo o la búsqueda, o volver a pulsar el contador. Los pedidos nuevos que cumplen
  el filtro sí entran.
- Los avisos de Pedidos (IMEI no válido, repetido, no guardado) salen en la barra del buscador y ya no empujan la tabla.
- Escape: con los recomendados abiertos cierra solo la lista; si no, cierra la celda; con la celda cerrada, el panel.

## [0.9.46.2] - 2026-11-24 — Pedidos: el libro de ventas manda siempre; la celda avisa en rojo o naranja

- Amazon: el ERP pone siempre el IMEI que dice el libro de ventas, aunque no cuadre con el pedido, aunque esté en otro pedido o
  aunque el pedido ya estuviera asociado con otro (si corrigen el libro, el ERP también cambia). Lo que no cuadra se ve en la
  celda del pedido. En «para revisar» solo queda lo imposible de reflejar: un pedido cancelado o sin fila libre.
- Celda del IMEI: **rojo** si es otro móvil o no se puede vender (modelo, capacidad, «no se vende», «no está en NSYS», «en otro
  pedido»); **naranja** si el taller lo puede dejar como pide el pedido (color, grado, C sin reparar). Los dos cuentan en
  «no cuadran».
- Los pedidos ya impresos también enseñan el aviso, solo para informar de qué móvil salió: no cuentan en «no cuadran» ni se
  pueden validar.

## [0.9.46.1] - 2026-11-24 — Pedidos: «para revisar» del libro explica qué pasa; la celda dice siempre quién tiene el móvil

- Celda del IMEI: si un técnico tiene el móvil, ahora también se comprueban el color y el grado, y se ve siempre quién lo tiene
  junto a lo que no cuadra (p. ej. «color: Rojo · reparándose · Juan» o «modelo: 14 · reparándose · Juan»). Antes solo salía
  «reparándose · Juan» y el color o el grado que no cuadraba no se veía.

- Un pedido de Amazon con unidades distintas (p. ej. una Plata y otra Oro): el móvil del libro va a la unidad con la que cuadra,
  no siempre a la primera.
- En «para revisar», «no cuadra» dice qué falla, qué es el móvil y dónde está (p. ej. «grado C100 · … · en Esperando pieza»);
  «ya salió» y «cancelado» dicen en qué pedido está el IMEI (p. ej. «está en el pedido 306-… (etiqueta impresa)»).

## [0.9.46] - 2026-11-24 — Pedidos: el libro de ventas manda también con la etiqueta hecha

- Pedidos, Amazon: el libro de ventas corrige también el IMEI de los pedidos con la etiqueta hecha (impresa o no), si el móvil
  cuadra con el pedido. En «para revisar» salen tres motivos nuevos: el libro pone el IMEI en dos pedidos, el IMEI no está en NSYS
  o el móvil no cuadra con el pedido (y qué móvil es).
- Si el móvil que dice el libro estaba puesto en otro pedido con la etiqueta **sin imprimir** (aún no empaquetado), ese pedido
  recibe el móvil que tenía el del libro, con el aviso «comprobar el móvil» en su historial. Así logística ya no busca un móvil
  que salió en otro pedido.
- Un móvil devuelto y vuelto a vender (el libro lo pone en un pedido viejo ya asociado y en uno nuevo) se asocia al nuevo sin
  quitárselo al viejo.
- Arreglo de la 0.9.45: un eSIM en un pedido de SIM física (o al revés) salía en naranja como «modelo: 14 eSIM»; ahora sale como
  «eSIM» (o «SIM física»), sin contar en «no cuadran».

## [0.9.45] - 2026-11-24 — Pedidos: la celda del IMEI dice todo en corto; cajas «Caja · …»

- En **Pedidos**, junto al IMEI salen **todas** las cosas que pasan con el móvil, en corto y separadas por «·»: por ejemplo «eSIM · color: Rosa», «N/A · color: Rosa» o «MS · grado: B». Al pasar el ratón, la explicación larga de cada una.
- El naranja de «no cuadra» ya dice qué falla: **«color: Rosa»**, **«grado: B»**, **«modelo: 14»**, **«capacidad: 256GB»**, **«no se vende: F»**, «SKU desconocido», «no está en NSYS», «en otro pedido». Solo estos ponen la celda en naranja y cuentan en «no cuadran».
- **«eSIM»** (el pedido es de SIM física) y **«SIM física»** (el pedido es de eSIM) salen en naranja pero **sin fondo y sin contar en «no cuadran»**. Antes la celda entera iba en naranja.
- **«N/A»** (sin grado en NSYS) pone la celda en **amarillo claro**; es el único amarillo. Si el pedido acepta n/a, cuadra.
- **«MS»**, **«B por A»** y **«reparándose · Juan»** (antes «en el taller») van en ámbar, sin fondo. «Reparándose» dice quién lo tiene, como «Quién lo tiene» de Stock: «reparándose · Juan · glass Ana».
- Ojo: alguna fila validada antes porque solo cambiaba la SIM, o por ser n/a, deja de salir «validado» y enseña «eSIM» o «N/A»; tampoco cuenta en «no cuadran».
- Entre los recomendados, «en el taller, acabará igual» pasa a **«reparándose, acabará igual»**. Un móvil con otra SIM no se recomienda (como antes).
- En **Stock de teléfonos** y en el **rastro del IMEI**, las cajas de NSYS se llaman **«Caja · Pulir»**, **«Caja · Glass»**, **«Caja · Reparación»**, **«Caja · Pantalla rota»** y **«Caja · Listos»** (antes «Taller · …» y «Listos»), para no confundir la caja con un técnico que lo está reparando.
- Servidor, web y migración de datos (`renombrar-cajas-nsys.sql`).

## [0.9.44] - 2026-11-23 — Pedidos: los pedidos web salen en 24 h laborables

- En **Pedidos**, un pedido de las webs sale **«Sale hoy»** desde el día en que entra y hasta el día laborable siguiente; después pasa a **«Con retraso»**. Antes tenía 48 o 72 h laborables según el envío y se veía «Sale mié 25/11» hasta el último día.
- Si entra en **fin de semana o festivo**, cuenta desde el primer laborable: el sábado y el domingo dice «Sale lun», y no sale «Con retraso» hasta el miércoles. En sábado o domingo nunca sale «Sale hoy».
- Ya no se mira el tipo de envío (24/48 o 24/72): todos los pedidos web igual. Amazon no cambia.

## [0.9.43] - 2026-11-23 — Avisos de NSYS al ritmo del nuevo ciclo (cada 10 min, las 24 h)

- Desde el 23/11, NSYS manda un Items **cada 10 minutos, también de noche y en fin de semana** (antes, cada media hora de 7:00 a 23:00). Los avisos de datos atrasados se ajustan a ese ritmo y **cuentan las 24 horas**: si el ciclo de stock se para de madrugada, por la mañana ya sale el aviso en rojo, en vez de a media mañana.
- La píldora de NSYS pasa a **«con retraso»** cuando el último Items tiene más de **40 minutos** (antes, 1 hora) y a **«sin datos»**, con la banda roja y el aviso «NSYS sin datos» de la barra, a partir de **1 hora** (antes, 3 horas). Lo mismo para ShippyPro en la píldora de fuentes de **Pedidos**.
- En la lista de importaciones de la píldora, **«falta un Items»** sale cuando entre dos seguidos hay más de **15 minutos** (antes, 45), también de noche.
- Con menos de una hora de retraso, la píldora dice «hace 45 min» en vez de «hace 0 h 45 min».
- Servidor y web.

## [0.9.42] - 2026-11-23 — Pedidos: cancelar un móvil pide confirmación

- En **Pedidos**, «Cancelado» ya no está en el desplegable de marcas: se cancela con el botón **«Cancelar móvil»** del panel de la fila, que pide confirmación y admite una nota. Así un clic de más ya no cancela un móvil.
- Una fila cancelada enseña quién la canceló y cuándo, y el botón **«Quitar cancelación»** (también con confirmación). Mientras está cancelada no se le puede poner otra marca ni «Falta por enviar».
- Cancelar un móvil marcado **«Falta por enviar»** le quita esa marca: las dos cosas no pueden ir juntas. Al quitar la cancelación no vuelve.
- Al quitar la cancelación, si su IMEI ya se ha puesto en otro pedido, sale el aviso «Este IMEI ya está en el pedido X» y la fila sigue cancelada.
- Servidor y web.

## [0.9.39] - 2026-11-23 — Ordenar por columna sin tener que adivinarlo

- Las columnas que se pueden ordenar llevan siempre unas **flechas grises ↑↓** junto al nombre. Al pasar el ratón la cabecera se resalta y dice qué hará el clic («Ordenar por Días: de la Z a la A»…). Ordenada, el icono pasa a **A-Z** o **Z-A** en azul. Antes no había ninguna pista hasta haber hecho clic. Vale para la tabla de móviles de **Stock de teléfonos** y las dos de **«Qué revisar»**.
- En **Pedidos**, la columna **SKU** se ordena **por modelo**, como se organiza el almacén, con un clic en su nombre: del más antiguo al más nuevo (6s → 17 Pro Max), al revés y vuelta al orden de siempre (por fecha). Dentro de cada modelo, la capacidad de menor a mayor (64 antes que 128 y 256), sin eSIM antes que con eSIM, y luego el color y el grado. Los SKU escritos a mano que no se entienden van al final. A igual SKU se mantiene el orden por fecha. Ordenada, el lector salta a la siguiente fila vacía en el orden que se ve, así que los del mismo SKU van seguidos. «Quitar filtros» no quita el orden.
- Solo web.

## [0.9.38] - 2026-11-23 — Pedidos: el periodo se respeta

- En **Pedidos**, el periodo (Último mes, 3 meses, Este año, Todo o Rango…) enseña **solo las filas de esas fechas**, como un filtro del Excel. Antes salían también los pedidos pendientes de cualquier otro día, y un rango del 20 al 23/11 enseñaba filas del 2/11.
- Para que no se pierda ningún pendiente, si quedan **pendientes de otras fechas** sale un aviso amarillo encima de la tabla: «Hay 4 pendientes de antes del 20/11 (3 con retraso)». **«Ver»** enseña solo esos, con la etiqueta «Pendientes fuera del periodo» para volver. Los cancelados no cuentan.
- Los contadores (filas, pendientes, sin IMEI, salen hoy, con retraso, no cuadran) y las listas de los filtros de columna cuentan lo que se ve en la tabla.
- No cambia: el buscador sigue mirando en todo el historial, y el Listado sigue contando todos los pendientes. Solo web.

## [0.9.37] - 2026-11-21 — Pedidos sustituye a la hoja PEDIDOS 2026

- En **Pedidos**, las filas de **Amazon y Amazon Stockroom** salen **«sin asociar»** en la columna Pedido: qué móvil va en qué pedido lo decide una persona en los libros de ventas de Amazon. El IMEI se lee como siempre; el número de pedido aparece cuando el libro lo asocia, y las filas de un mismo pedido se juntan con su «1/2, 2/2».
- El panel de la fila dice si está asociada y desde dónde (libro de ventas o histórico de la hoja); el historial apunta las asociaciones y los IMEI que se intercambian entre filas.
- Filtro **«Sin asociar»** y una píldora con la última asociación y la lista **«para revisar»** (el pedido no tiene hueco, el móvil ya salió en otro pedido, el pedido no está en el ERP, solo quedan filas canceladas).
- Las asociaciones salen de la pestaña «Paso 1. Meter IMEI» de los dos libros de ventas de Amazon, que el servidor lee de Google Drive cada 10 minutos cuando cambian (pedidos de los últimos 30 días). La píldora dice qué versión del libro se leyó y se pone en ámbar si no se puede leer.
- El botón «Descargar para buscar» pasa a llamarse **«Listado»** y baja **un solo Excel** con una pestaña por plataforma (AMZ, FNSK y Webs), de un clic y sin menú; el fichero se llama «Listado 20-11 13h25.xlsx» (día y hora de Madrid). Cada pestaña sigue igual y se imprime en A4 ajustada al ancho.
- «Ya no está pendiente» pasa a llamarse **«Ya no está en ShippyPro»** (etiqueta, filtro y ayuda): el pedido ha desaparecido de ShippyPro sin que se viera su envío (juntado con otro en la misma caja, cancelado o con una etiqueta hecha a mano).
- En la tabla de **Pedidos**, dos botones flotantes abajo a la derecha que solo salen cuando hacen falta: **«↓ Al final»** cuando has subido (con cuántos pedidos nuevos han llegado abajo mientras tanto) y **«↑/↓ Fila seleccionada»** cuando la fila en azul (la última que has tocado) queda fuera de la vista; la deja en el centro. La tabla sigue abriendo al final, como antes. Solo web.
- Columna **«Enviado»**: lo pendiente dice cuándo tiene que salir: **«Sale hoy»**, **«Sale mañana»**, **«Sale vie 20/11»** o **«Con retraso»**, con su contador y su filtro. Amazon toma la fecha límite de ShippyPro («Latest ship»); las webs, 48 h (72 h en Particulares) laborables, sin contar fines de semana ni los festivos de la Comunidad de Madrid.
- **IMEI duplicado:** no se puede poner un IMEI que ya está en otro pedido pendiente; sale el aviso «Este IMEI ya está en el pedido X». Sí se puede si la otra fila está cancelada o ya se envió.
- La ayuda de la tabla tiene su propio scroll y se lee entera en pantallas bajas.
- Necesita el servidor de la misma versión y sus tres migraciones (`migracion-pedidos-asociacion.sql`, `migracion-pedidos-validacion.sql` y `migracion-pedidos-salida.sql`), que solo añaden columnas y tablas.

## [0.9.36] - 2026-11-16 — Carga de técnicos: «Por cerrar» cuenta como hecho al marcar

- En el panel **Carga de técnicos**, marcar una asignación **«Por cerrar»** ya cuenta como trabajo hecho: ese día, 11/12 de la asignación suman al **✓ hecho** del técnico y el 1/12 que queda (cerrar el móvil) sigue en pendiente hasta que se cierra. Si se marca y se cierra el mismo día, cuenta entera. Antes, lo hecho antes de marcar no salía como hecho ningún día. Las marcas anteriores a esta versión siguen contando como antes.
- Una reparación normal vuelve a pesar **1/20** de la jornada de 9 h (un 5 %), como se decidió en julio: el servidor contaba 1/25.
- Solo servidor (columna `POR_CERRAR_AT`, migración `migracion-por-cerrar-at.sql`): la web no cambia, solo sube el número de versión. Sale antes que la versión de Pedidos (Validar SKU), que pasa a la 0.9.37.

## [0.9.34] - 2026-11-13 — Marcas de la fila en Pedidos

- En **Pedidos**, una fila puede llevar una **marca** con una **nota** opcional (hasta 200 caracteres): **«En espera de stock»** (no hay ese móvil en el stock de teléfonos), **«En revisión»** (hay algo que aclarar antes de enviarlo), **«Pendiente de color»** y **«Cancelado»** (el cliente anula ese móvil y el resto del pedido sigue). Sustituyen a los textos que se escribían en la celda del IMEI de la hoja.
- Se ponen desde el desplegable de la **celda del IMEI** (debajo del campo, sin quitarle el foco al lector) o desde el **panel de la fila**, donde se ve también quién la puso y cuándo. La celda enseña la marca como etiqueta, con la nota al pasar el ratón.
- «En espera de stock» y «En revisión» cuentan como pendientes, pero **el lector no salta a ellas**; «En espera de stock» **se quita sola al poner el IMEI**. «Cancelado» deja de contar como pendiente (ni en «N pendientes» ni en «N sin IMEI») y la celda de envío dice **«Cancelado»** en gris. «Pendiente de color» solo enseña su etiqueta y su nota.
- **Una fila con marca no va al bot de vendidos** (como en la hoja, donde un texto en la celda del IMEI significaba que no había IMEI); al quitar la marca vuelve como recién puesta.
- Filtros: «Cancelado» en el de «Enviado», y «Con marca» (una casilla por marca, con su recuento) en el del IMEI. El historial apunta cada marca, su nota y quién la quitó (o «al poner el IMEI»). La ayuda «Cómo se lee esta tabla» explica las cuatro.
- Un **filtro de columna** cuyo valor ya no está entre las filas se sigue viendo con su ✕ y se puede quitar; antes quedaba oculto y volvía a aplicarse solo.
- Necesita el servidor de la misma versión y su migración (`migracion-pedidos-marcas.sql`, que solo añade columnas). El servidor web limita a 30 por minuto (ráfaga de 20) las llamadas del bot de vendidos y del plugin de la web.

## [0.9.33] - (pendiente) — Ayuda del envío parcial

- La ayuda «Cómo se lee esta tabla» de **Pedidos** explica el **envío parcial** (la etiqueta ámbar «Falta por enviar»: se marca a mano en el panel de la fila, cuenta como pendiente y se quita sola al sincronizar su IMEI con la web, o a mano con «Ya ha salido») y la marca **«1/3»** junto al SKU de los móviles de un pedido de varios.
- Solo web.

## [0.9.32] - 2026-11-13 — «Pedidos» como la hoja

- En **Teléfonos › Pedidos** hay ahora una tabla como la hoja de pedidos, con las columnas **Fecha, Plataforma, SKU, IMEI, Pedido, Enviado y Fecha compra**: una fila por móvil pedido.
- Las filas **aparecen solas** a partir de los pedidos pendientes de Amazon (AMZ y FNSK) y de las tiendas web. Nadie las teclea.
- El **estado** de cada fila es una **etiqueta con texto** en la columna **«Enviado»**: «Pendiente», «Etiqueta generada dd/mm» (en ámbar: la etiqueta ya existe pero aún no se ha impreso, el móvil sigue en el almacén), verde «Enviado dd/mm» (la etiqueta se ha impreso; lleva la fecha de la impresión), las dos con el transportista y el seguimiento a continuación, azul «Ya no está pendiente» y gris «De la hoja». La fila entera solo va **en gris** si es del histórico de la hoja, que no se puede editar y sale **mezclado por fecha** con el resto. Las fechas son las **reales** que da ShippyPro (la del envío y la de la impresión); al pasar el ratón, el título repite transportista y seguimiento.
- Junto al título hay cuatro **contadores que son botones**: «N filas», «N pendientes», «N sin IMEI» y «N no cuadran». Pulsar uno **sustituye** los filtros de columna por el suyo (el buscador y el periodo no se tocan); «filas» los quita todos.
- Los **filtros puestos se ven como etiquetas** dentro de la caja del buscador, cada una con su ✕ para quitar solo ese; «Quitar filtros» los quita todos y vacía el buscador. El filtro de «Enviado» tiene cinco casillas, cada una con su recuento (Pendientes, Etiqueta generada, Enviados, Ya no pendientes e Histórico de la hoja) y el del IMEI añade «No cuadran» junto a «Solo sin IMEI».
- Los **recomendados** empiezan por **la caja**, resaltada, y el título dice «Recomendados para SKU · dónde buscarlo». La **última fila que tocas** (abriendo su celda de IMEI, se guarde o no un IMEI, o su detalle) queda marcada con un **fondo azul muy suave y una raya azul** a la izquierda: sirve para encontrarla al volver del almacén. Solo hay una marca a la vez; se recuerda mientras la pantalla esté abierta y no va al servidor. Antes había dos marcas azules distintas (la raya y unas líneas finas en la fila del panel).
- El filtro de la columna **Plataforma** ofrece una casilla por **tienda** (AMZ, FNSK, las tres webs e «Histórico (otros)»), solo las que tienen filas, cada una con su recuento; un cliente concreto se busca por su nombre en el buscador.
- Al **pulsar una fila** (en cualquier celda menos la del IMEI, o con el botón del número de pedido) se abre a la derecha el **«Detalle del pedido»**: el pedido (con su estado, tienda, fechas y, si tiene etiqueta, cuándo se generó, cuándo se imprimió o «Etiqueta sin imprimir todavía», transportista y seguimiento), el móvil (IMEI, qué SKU es, su caja y el motivo del aviso) y el **Historial** de la fila, del más reciente al más antiguo: los cambios del IMEI («puso», «cambió A por B», «quitó», con quién y cuándo) mezclados con «Entró desde ShippyPro» (solo el día), «Etiqueta generada» (con el transportista) y «Enviado (etiqueta impresa)». El historial tiene su propio scroll cuando es largo, y al poner, cambiar o quitar un IMEI con el panel abierto la entrada nueva y el IMEI del móvil salen **al momento**, sin esperar a la recarga. Pulsar otra fila lo cambia; pulsar la misma, «Cerrar» o Escape lo cierra. Solo enseña: el IMEI se sigue poniendo en la celda. En las filas del histórico dice que no hay registro. Necesita `GET /api/pedidos/filas/{id}/cambios` del servidor.
- En el panel de una fila **con etiqueta** hay un botón **«Previsualizar etiqueta»**: abre un diálogo con el PDF de la etiqueta, bajo un aviso fijo («Previsualización. Imprimir desde aquí no marca el pedido como enviado: imprime la etiqueta desde ShippyPro.») y con el estado de la fila y el número de pedido. Solo enseña: no imprime ni marca nada. Si no se ve, un enlace lo abre en una pestaña nueva; si falla (la fila no tiene etiqueta o ShippyPro no la da), lo dice dentro del diálogo con «Reintentar». El PDF no se guarda: se descarga al abrir y se olvida al cerrar. Necesita `GET /api/pedidos/filas/{id}/etiqueta` del servidor.
- Las filas se pueden **editar siempre**, también las enviadas y las que ya no están pendientes (menos las del histórico antiguo): poner, cambiar o quitar el IMEI.
- Lo único que se escribe es el **IMEI**, pensado para el **lector de códigos de barras**: el campo solo admite cifras, lleva un contador «n/15» y, al llegar a 15 cifras, **espera un instante (0,12 s) y guarda solo**, sin pulsar Enter; así el Enter y cualquier resto de la lectura se quedan en su celda. Antes de guardar comprueba la **cifra de control** del IMEI: si no cuadra, no guarda y ofrece «Guardar igualmente» (el Enter no lo fuerza). Con **más de 15 cifras** (una cifra suelta antes de leer, un código con dos IMEI) da error y no guarda; una lectura nueva sustituye a la mala. Al guardar, **el foco salta a la siguiente fila sin IMEI** de las que se ven, para leer varios móviles seguidos sin tocar el ratón. Los **recomendados** (con su caja) ya no salen solos: se despliegan con «Ver recomendados». Si un guardado falla después de saltar, no sale un diálogo: la celda de esa fila se queda en rojo («No se guardó … · pulsa para reintentar») y un aviso arriba dice el pedido; si otra persona cambió ese IMEI entre tanto, la fila se recarga. «Quitar el IMEI» deja la celda vacía.
- La celda del IMEI se pinta **con el motivo** cuando el móvil no es el que pide el pedido, o **como aviso** en los casos de cuidado (Ms, B por A, en el taller).
- Filtros: por **fechas** (por defecto, el último mes), una **búsqueda en todo el historial** y **filtros** en las columnas **Plataforma**, **SKU**, **Enviado** e **IMEI**.
- La pantalla de compras de piezas, que se llamaba «Pedidos», pasa a llamarse **«Compras»** (no cambia nada más).
- Solo para **supertécnicos y administradores**; el técnico no la ve.
- Con **muchas filas** (más de 5.000 a la vista tras los filtros de columna; por ejemplo «Este año» o «Todo») la tabla **pinta solo las filas que se ven** y va pintando el resto según haces scroll, así abrirla o cambiar un filtro no tarda segundos. Las filas están todas: la barra de scroll las abarca, los contadores y los filtros cuentan sobre todas, y siguen igual la cabecera fija, abrir al final, la celda del IMEI, la fila marcada y el panel. En ese modo, **Control+F lleva al buscador de la pantalla** (que busca en todo el historial) en vez de abrir el del navegador, y una nota junto a los contadores lo avisa. Hasta 5.000 filas, la tabla es la de siempre y Control+F es el del navegador.
- La **leyenda** de debajo de la tabla pasa a un botón **«?»** junto a los contadores («Ayuda de Pedidos»): abre «Cómo se lee esta tabla», una lista corta con una muestra de cada color y de cada etiqueta (IMEI en ámbar y en naranja, Pendiente, Etiqueta generada, Enviado, Ya no está pendiente, De la hoja, la fila en azul). La tabla gana la altura que ocupaba.
- La **cuadrícula** de la tabla es continua: la celda del IMEI tiene las mismas líneas (derecha e inferior) que las demás en todos sus estados, y la cabecera fija conserva las suyas al hacer scroll.
- El **panel «Detalle del pedido» entra y sale deslizándose** por la derecha (unos 0,2 s) mientras la tabla se estrecha o se ensancha, en vez de aparecer de golpe; igual el panel del **rastro** en el detalle de un IMEI de Taller. Con «reducir movimiento» activado en el sistema, aparecen y desaparecen al momento.
- En la lista de **recomendados** el texto «es <SKU>» de los móviles que hay que transformar sale **entero** (pasa a una segunda línea si no cabe) y el desplegable es algo más ancho.
- En esta pantalla **no se pinta el panel flotante «Carga de técnicos»** (tapaba las cabeceras «Enviado» y «Fecha compra»); lo que recuerda (abierto, minimizado, cerrado y sitio) no se toca, y en las demás pantallas sigue igual.
- Si ShippyPro manda un **aviso**, la píldora de fuentes pone el punto en **ámbar**, dice «ShippyPro: con avisos» y el aviso sale en su detalle. Necesita el campo `aviso` de `GET /api/pedidos/fuentes` del servidor.
- **Envíos parciales de web**: en el panel de la fila, «Falta por enviar» marca el móvil que sale después que el resto del pedido; su fila lleva la etiqueta ámbar «Envío parcial · falta por enviar», cuenta como pendiente (contador, filtro y salto del lector) y su historial apunta quién la marcó. La quita el plugin de la web al sincronizar ese IMEI («Ya ha salido: sincronizado con la web») o una persona con «Ya ha salido». Los móviles de un pedido de varios llevan «1/3», «2/3»… junto al SKU.
- Necesita el servidor de la misma versión y su migración de base de datos, que solo añade tablas.
## [0.9.31] - 2026-11-11 — «Fuera de su caja»: los F, FD y RMA que no están en la caja de su grado

- En «Por pasar a NSYS» hay una **quinta tarjeta, «Fuera de su caja»**: los móviles con grado **F**, **FD** o **RMA** que NSYS tiene en la empresa y en una caja que no es la de su grado (los F van en «CF021», los FD en «Desguace» y los RMA en «Funcionalidad pendiente»). Un móvil sin caja también sale.
- La lista va **agrupada por la caja que toca** («Llevar a «CF021»») y cada grupo tiene **«Copiar IMEIs (n)»**, que los copia uno por línea para buscarlos en NSYS y cambiarles la «Location».
- Cada fila enseña la caja de hoy como la escribe NSYS y cómo la llama el ERP. Si el taller ha puesto el grado y NSYS aún tiene otro, lo dice: «también en «Cambio de grado»».
- No lleva «Hecho»: la fila se va sola cuando la importación ve la caja nueva. No salen los móviles con un trabajo abierto del taller ni los de pedido.
- Servidor y web, sin base de datos: `cajas` en las tarjetas de «Por pasar a NSYS». Con el servidor anterior la tarjeta sale a 0.

## [0.9.30] - 2026-11-10 — Los grados F, FD y RMA no cuentan como stock

- En **Stock de teléfonos**, los móviles con grado **F**, **FD** o **RMA** ya **no cuentan como stock**, estén en la caja que estén: dejan de sumar en el total de la cabecera, en el de cada modelo y en la tabla de color y grado. Antes contaban si su caja era de las que cuentan (un RMA en «Devolución»).
- Se siguen viendo con **«Ver también lo que no cuenta como stock»**, en gris y con la marca «NO CUENTA». Los grados **ID** y **n/a** siguen contando.
- Solo servidor (`EstadoMovil.conGrado`, con el grado que vale: si se corrige en el ERP, cuenta o deja de contar al momento): la web no cambia, solo sube el número de versión.

## [0.9.29] - 2026-11-10 — SKU para los móviles sin grado

- En **Stock de teléfonos**, los móviles **sin grado** (grado «n/a» en NSYS) ya tienen **SKU**: el de su modelo, capacidad y color acabado en **NA** (`i13128AzulNA`; en un eSIM, `i14eSIM128MedianocheNA`). Antes salían con una raya. Al buscar por SKU salen junto a los demás grados de su modelo, o solos con el SKU entero.
- Siguen sin SKU los móviles cuyo producto no está en el maestro, o cuya fila no trae «SKU sin grado». Si el maestro trae un SKU propio para un n/a, se usa ese.
- Solo servidor (`SkuNa`; lo cogen en la primera importación de Items): la web no cambia, solo sube el número de versión. De paso, la fecha con la que se decide si un móvil de baja ha vuelto al taller (los ámbar de «Por pasar a NSYS») ya solo se mueve cuando NSYS cambia el móvil, no al completar el maestro.

## [0.9.28] - 2026-11-10 — Ordenar por columna en Stock de teléfonos

- En **Stock de teléfonos**, un clic en la cabecera de una columna ordena la tabla por ella, con una flecha (▲ o ▼) en la cabecera: el primer clic ordena (el texto de la A a la Z; los números, de mayor a menor), el segundo invierte y el tercero vuelve al orden de siempre. Una columna a la vez; las filas que empatan conservan el orden de siempre y lo vacío («—») va siempre al final.
- En la tabla de **móviles**, las ocho columnas: IMEI, Cap. (como número), Color, Grado (en su orden: A+, A, A-, B…), SKU, Ubicación (con los números como números), Quién lo tiene y Días. Con «Ver también lo que no cuenta como stock», al ordenar se mezclan con los demás.
- En **«Qué revisar»**, las dos tablas: «Revisar sin grado» (dentro de cada bloque) y «Subir B a A», cada una con su orden. **«⬇ Descargar Excel»** lleva las filas en el orden de la pantalla.
- El orden se recuerda al cambiar de modelo, de vista o de tarjeta y al volver del detalle de un IMEI; se pierde al cerrar sesión. Un orden por «Cap.» se quita al elegir una capacidad (la columna solo está con «Todas»).
- Solo web. `DataTable` gana la flecha (`CabeceraOrden`) y `orden`/`onOrden` para que la página guarde el orden; la ordenación sigue apagada por defecto, así que las demás pantallas no cambian.

## [0.9.27] - 2026-11-10 — «ignorar» en los vendidos que salen en ámbar

- En «Por pasar a NSYS», las filas **ámbar** de «Cambio de color», «Cambio de grado» y «Revisar a mano» (un móvil que NSYS da por vendido o de baja y que el taller ha tenido después) ganan un enlace **«ignorar»**, al lado de «Hecho» como «descartar» (en «Revisar a mano», al lado de «Corregir…»), sin ventana: es para cuando el móvil no ha vuelto (por ejemplo, se reparó antes de enviarlo). Saca el móvil de las tres tarjetas y de sus números.
- **«Ver ignorados (n)»** al pie de cada una de esas tablas: IMEI, modelo, qué dice NSYS («Vendido en NSYS el …» o «De baja en NSYS desde el …»), quién y cuándo, y **«deshacer»**.
- Un ignorado vuelve a salir **sin ámbar** cuando NSYS lo vuelve a tener en la empresa (al apuntar la devolución), con su cambio de color o de grado pendiente, y **en ámbar** con «Salió otra vez: trabajo nuevo después de que … lo ignorara el …» si el taller le hace un trabajo nuevo.
- La ayuda de las tres tarjetas lo explica.
- Base, servidor y web: tabla nueva `Taller_vuelta_ignorada` (migración `migracion-ignorar-vuelta-nsys.sql`), rutas `PUT`/`DELETE /api/stock-telefonos/por-pasar/ignorado` y `ignorados` en las tarjetas. Con el servidor de la 0.9.26 no salen ni «ignorar» funciona: la web va después del servidor.

## [0.9.26] - 2026-11-06 — Las cajas del cambio de color

- **«⬇ Descargar cajas (N)»** en la tarjeta «Cambio de color» de «Por pasar a NSYS», detrás de «⬇ Descargar plantilla»: un Excel aparte (la plantilla no cambia) con el IMEI, la caja de NSYS («CAJA LISTOS»), el modelo («iPhone 14 eSIM 256GB») y el color nuevo de cada móvil, ordenado por caja (sin mirar mayúsculas, «sin caja» al final) y luego por IMEI, para devolverlos a su caja en NSYS por bloques. La plantilla de NSYS no lleva la caja: al subirla, el móvil entra sin caja. Lleva los mismos móviles que la plantilla y también los marcados «Hecho». Abre «Guardar como» con el nombre ya puesto (`Cajas_color_2026-11-06.xlsx`) y avisa de cuántos móviles y cajas lleva.
- Columna **«Caja»** en la lista de «Cambio de color», entre «En NSYS hoy» y «Poner en NSYS»: la caja tal cual la escribe NSYS, o «sin caja» en gris.
- La ayuda de «Cambio de color» dice el orden: descargar las cajas antes de tocar NSYS, borrar (se pueden borrar todos de una vez), subir la plantilla y devolverlos a su caja con «Location».
- Servidor y web, sin migración: el servidor manda la `caja` en cada fila de «Cambio de color» y el Excel lo escribe la ruta de «Qué revisar» (`POST /api/stock-telefonos/que-revisar/excel`). Con el servidor de la 0.9.25, la columna y el Excel dicen «—».

## [0.9.25] - 2026-11-05 — «Qué revisar» en Stock de teléfonos

- **«Qué revisar»**, pestaña nueva de Stock de teléfonos (supertécnicos y administrador), al lado de «Por pasar a NSYS». Hace lo que hacía la hoja «PriorizarRevision» del Apps Script, con el último Items de NSYS y lo que ha corregido el taller. Dos tarjetas, con una fila por modelo-color (modelo, capacidad y color; el eSIM aparte):
  - **Revisar sin grado**: los modelos-color en los que todo está sin grado (`n/a`), como la tabla «Solo n/a» de la hoja. Primero **lo que más queda sin revisar** y, a igualdad, por modelo, capacidad y color. En cuanto NSYS o el taller le ponen grado a uno de sus móviles, el modelo-color sale de la lista; F, FD y RMA no cuentan como grado. Columnas: Modelo, Cap., Color y Sin grado (con «+1 con técnico» si hay). La tabla se parte en dos bloques, «3 o más sin revisar» y «Menos de 3 sin revisar» (cada uno con sus modelos-color y móviles), y las dos tablas son compactas: «Sin grado» queda pegado al color.
  - **Subir B a A**: los modelos-color con B o B100 y ningún A (como la hoja): candidatos a chasis (B → A; con batería nueva, B100 → A100). Columnas: Modelo, Cap., Color, B y B100.
- **Los móviles del modelo-color, en un panel a la derecha**: al pulsar una fila, queda marcada y sus IMEI salen en el panel, con la ubicación, los días en stock y quién lo tiene (en «Subir B a A», también el paso, B → A o B100 → A100); el título dice el modelo-color y su cuenta («iPhone 14 128 GB Medianoche · 20 sin grado»). Ya no se despliegan dentro de la tabla, así que la lista no se mueve. Lo elegido se queda al volver del detalle del IMEI y al cambiar de tarjeta. Por debajo de 1280 px de ancho de ventana, el panel va debajo de la tabla. Un móvil con un trabajo abierto sale en gris y no cuenta.
- **«⬇ Descargar Excel (N)»**, encima de la tabla: un Excel para imprimir, con una fila por modelo-color (lo que se ve, sin los móviles del técnico), como las tablas de la hoja: «Sin grado» y «Revisado» en «Revisar sin grado», «B», «B100» y «Hecho» en «Subir B a A», con la última columna vacía para marcar a boli. «Sin grado», «B» y «B100» van como número (se pueden ordenar y filtrar en Excel, «≥ 3» como en la hoja) y la página sale en vertical, a una página de ancho y con la cabecera en cada página. Abre «Guardar como» con el nombre ya puesto (`Que_revisar_sin_grado_2026-11-04.xlsx`).
- En esa pestaña, la caja de arriba **busca por palabras clave**: «13 pro 256», «14 esim», un color, un SKU («i13128Azul») o un trozo de 6 cifras o más del IMEI (elige su modelo-color y resalta el móvil en el panel). Deja solo las filas que coinciden, también en el Excel; las tarjetas siguen con todo. En «Móviles» y «Por pasar a NSYS» la caja sigue buscando IMEI.
- «A» es A+, A o A-.
- Servidor y web, sin migración: el servidor solo escribe el Excel (`POST /api/stock-telefonos/que-revisar/excel`). Con el servidor de la 0.9.24, el Excel no se puede descargar y lo demás funciona.

## [0.9.24] - 2026-11-03 — La descripción del móvil dice si es eSIM

- **«iPhone 14 eSIM 256GB Azul»**: si NSYS dice que el móvil es eSIM (lo escribe en el producto), la descripción lleva «eSIM» detrás del modelo. En las listas del taller (Asignaciones, Pendientes, Pulidos pendientes con su confirmación, el Historial de trabajos y de pulidos, IMEIs, la barra del detalle del IMEI y el aviso de los móviles sin trabajos) y en las de NSYS (la ficha del IMEI, el buscador de IMEI, las tarjetas de «Por pasar a NSYS» y «Pegar varios IMEIs» con su copia para Excel), también al copiar la celda. Un móvil con SIM física, o que no está en NSYS, sigue como antes. La tabla del stock ya tenía su marca «eSIM» y no cambia.
- Los CSV `reparaciones_pendientes`, `pulidos_pendientes`, `historial_pulidos` y `agrupado_resumen` dicen «iPhone 14 eSIM» en «Modelo»; las columnas no cambian.
- Requiere el servidor de la 0.9.24 (con uno anterior, la descripción sale como antes, sin la eSIM). Servidor y web, sin migración.

## [0.9.23] - 2026-11-03 — El modal de asignación avisa si el IMEI no está en NSYS

- **«Asignar trabajos»** (supertécnicos y administrador): al picar o pegar un IMEI en Reparación, Glass o Pulido, si NSYS no lo tiene en ningún lote, la fila dice **«no está en NSYS»** en rojo y el detalle, bajo el IMEI, **«No está en NSYS · último Items: hoy 13:40»**. Así se puede dar de alta en NSYS en el momento, con el móvil en la mano. Solo informa: no bloquea ni cambia lo que se guarda, y al guardar el móvil sale en la tarjeta «No está en NSYS» como hasta ahora. Un vendido o de baja no avisa (NSYS lo conoce). Si la consulta falla, no se enseña nada.
- Solo web: el servidor sigue en la 0.9.22. Sin migración.

## [0.9.22.1] - (pendiente) — Las plantillas de NSYS se descargan

- **«⬇ Descargar plantilla»** (Cambio de color y No está en NSYS) abre la ventana **«Guardar como»** al pulsarlo, como «Descargar CSV», con el nombre ya puesto (`NSYS_color_2026-11-03.xlsx`), y después pide el Excel y lo guarda donde se elija. En la 0.9.22 la descarga salía después de esperar al servidor y el navegador la perdía sin avisar: no bajaba nada. Si se cancela la ventana, no se pide nada. En un navegador sin esa ventana (Firefox) se descarga como antes, a la carpeta de descargas.
- Solo web: el servidor sigue en la 0.9.22. Sin migración.

## [0.9.22] - 2026-11-03 — Lo que no cuadra con NSYS: cuatro tarjetas, «Hecho» y plantillas para subir a NSYS

- **«Por pasar a NSYS» con cuatro tarjetas** (supertécnicos y administrador): **Cambio de color** (con la plantilla de NSYS para borrar y volver a subir el móvil, con el grado que tiene hoy en NSYS y su mismo precio de compra), **Cambio de grado** («Copiar lista»: en NSYS se cambia uno a uno, después del color), **No está en NSYS** (móviles que han pasado por el taller y NSYS no conoce, con su plantilla de altas: lo que falta va en rojo) y **Revisar a mano** (lo que el ERP no supo calcular al guardar una reparación: «✓ Revisado» si ya estaba bien, o «Corregir…»). Cada tarjeta dice cuántos hay y cuántos hechos; la pestaña cuenta lo pendiente.
- **«Hecho»** por fila y **«✓ Marcar todo»**: la fila se queda en gris con quién y cuándo, y las plantillas y «Copiar lista» ya no la llevan. Se va sola cuando la importación ve NSYS al día; si NSYS sigue igual, vuelve a salir con «Marcado «Hecho» a las …, pero NSYS sigue igual».
- **«compruébalo»**: si NSYS nunca ha escrito un color, el producto sale del nombre del maestro tal cual, avisado en la ficha, en «Corregir…» y en la lista (en amarillo en la plantilla).
- **«descartar»** en «No está en NSYS» (pieza 3): un enlace discreto junto a «Hecho» quita una fila que no va a NSYS (no es un móvil, es de un cliente…) con un **motivo obligatorio**. No vuelve con las importaciones; solo si el taller le hace un trabajo nuevo (con el aviso de quién lo descartó). **«Ver descartados»** al pie, con «deshacer». Queda en el registro de actividad.
- **Avisos de abajo:** todos los temporales con la **barra que se consume** y una **×** para cerrarlos antes (también el de «Deshacer» de Asignaciones, que no tenía barra).
- **Rastro:** «Revisado por …» cuando alguien da un aviso por bueno.
- **«Revisar a mano», rehecho** (pieza 4): cada móvil sin grado («n/a») que ha pasado por el taller desde el 22/10 sale una vez como **«Sin grado en NSYS»**, con su último trabajo y la batería que se le puso; se va solo cuando NSYS lo gradúa (o con «Corregir…»), sin «Revisado». Ya no salen los avisos «Grado sin calcular».
- **Batería recordada:** una batería puesta en un móvil sin grado se recuerda; cuando el móvil tiene letra (NSYS lo gradúa o se le pone un chasis), el ERP le pone el 100 —o se lo quita, si era reutilizada— y sale en «Cambio de grado». Arregla el chasis guardado después de la batería, que dejaba «A» en vez de «A100». Con «Corregir…» manda lo que se escribe: la ventana recuerda la batería.
- **Vendidos y bajas:** fuera de «Revisar a mano»; uno que el taller trabaja después de la venta (ha vuelto) sale con una línea ámbar en «Revisar a mano», Color y Grado y no va en la plantilla de color.
- **Grados:** F, Fd, RMA e ID no cambian con ninguna pieza ni avisan; A+ cuenta como A; los grados que ya no se usan (P, G, P+…) cuentan como «n/a». Rastro: «Batería resuelta por el ERP».
- **«Poner en NSYS» y la deducción del color del chasis** saben cómo se llama cada color en NSYS aunque ningún móvil de ese modelo y capacidad lo tenga (pieza 1): el nombre en inglés sale del «Product Name» del maestro (el Excel no se toca) y se escribe con la grafía que ya usa NSYS en otra capacidad u otro modelo.
- **Coste de NSYS** (pieza 1): al importar se guarda el «Total cost» de cada móvil; solo lo usa la plantilla de color.
- Servidor con tres migraciones aditivas: `migracion-nombres-y-coste-nsys.sql` (pieza 1), `migracion-plantillas-nsys.sql` (tabla `Taller_hecho` y «Revisado» en `Taller_aviso`) y `migracion-descartar-nsys.sql` (tabla `Taller_descarte`, pieza 3).

## [0.9.21.1] - 2026-10-23 — La tapa trasera no cambia el grado y el chasis sobre «n/a» pone la A

- **Reparaciones con tapa trasera:** la tapa trasera sola cambia el color del móvil, pero **ya no le pone grado A** ni avisa de un grado que no se puede calcular: el grado lo cambian el chasis (letra A) y la batería («100»). En la 0.9.21, una tapa sola pasaba el móvil a A.
- **Chasis sobre un móvil sin grado** («n/a» o vacío en NSYS): el chasis lo deja en **A** y, con batería nueva en el mismo guardado, en **A100** (en la 0.9.21 no cambiaba y avisaba). Dentro de un guardado, el chasis se aplica antes que la batería sea cual sea el orden de las filas, así que «n/a» + batería nueva + chasis queda en A100 sin aviso. La batería sola sobre «n/a» sigue sin cambiarlo y con el aviso; los grados ID, F, A+, G y P tampoco cambian con ninguna pieza y siguen avisando.
- Solo servidor: la web sigue en la 0.9.21. Sin migración.

## [0.9.21] - 2026-10-22 — Corrección en NSYS, SKU del taller y descripción completa

- **Correcciones de NSYS** (supertécnico y administrador): cuando NSYS corrige un móvil dándolo de baja y dándolo de alta en otro lote (por ejemplo, tras cambiarle el chasis de color en el taller), el ERP lo trata como el mismo móvil.
  - En el rastro, una sola línea «Corrección en NSYS (lote … → …)» con el móvil antes y después, en vez de «Estado en NSYS: Removed» y «Vuelve a entrar».
  - En la ficha del IMEI y en la tabla de Stock de teléfonos, los días cuentan desde que entró el primer lote; la ficha cuenta solo las entradas de verdad, conserva la revisión y la espera de antes de la corrección y, si es de pedido, su última caja.
- **Carga de técnicos:** el panel flotante es un poco más grande (440 px de ancho en vez de 340), con más sitio para el nombre del técnico, la letra algo mayor y la lista más alta. Si tapa algo, se minimiza como antes.
- Corrección en NSYS: servidor y web, sin migración. Panel de carga: solo web.
- **SKU del taller: lo del taller por encima de NSYS.**
  - **Stock de teléfonos, ficha del IMEI, «Pegar varios IMEIs» y buscador de IMEI** (supertécnico y administrador): el color, el grado y el SKU que se ven son **los que valen**: lo que el taller ha cambiado manda sobre NSYS hasta que NSYS lo alcance. Las celdas cambiadas llevan la marca «taller» y, debajo, lo que dice NSYS («NSYS: Azul»). Los filtros y la tabla color × grado cuentan lo que vale.
  - **«Corregir color, grado o batería…»** en la ficha de NSYS del IMEI: color (los del maestro para ese modelo, capacidad y eSIM), grado (A, A-, B o C, con «Batería nueva (100)» y «Mensaje de pieza (Ms)») y motivo obligatorio, con la vista previa del SKU nuevo (o «sin SKU en el maestro», que se guarda igual) y de lo que habrá que poner en NSYS. «Volver a lo de NSYS» quita lo del taller. Queda en el registro de actividad (`CORREGIR_MOVIL_TALLER`) y en el rastro.
  - **Pestaña «Por pasar a NSYS (N)»** en el stock de teléfonos: lo que hay que cambiar a mano en NSYS (producto y grado), con el SKU nuevo, quién y por qué; «Exportar a Excel» la copia para pegarla. Se vacía sola cuando la importación ve NSYS igual; si después NSYS pone otra cosa, manda NSYS.
  - **Rastro:** los cambios del taller, «Pasado a NSYS», «Manda NSYS» y «Vuelve a lo de NSYS».
- **Las reparaciones cambian solas el color y el grado del móvil** (pieza 2 del SKU del taller): al guardar una reparación con **chasis** o **tapa trasera** (nueva o reutilizada), el móvil pasa al color de la pieza (deducido del maestro) y a grado **A**, conservando «Ms» y «100»; con **batería nueva**, el grado lleva «100»; con batería reutilizada, se le quita. Solo en los móviles que están en NSYS; glass y marco no cambian nada. Si el color no se puede deducir, o el grado no es de la forma de NSYS (ID, F, n/a…), ese dato no cambia y el rastro lo avisa para corregirlo a mano.
- **Editar o borrar una reparación** deshace lo suyo si nadie lo ha cambiado después ni ha pasado ya a NSYS; si no, el rastro avisa para corregirlo a mano.
- **Rastro y «Por pasar a NSYS»:** «Taller: color Azul → Rojo (reparación R… · quién · chasis chai13red nuevo)», «Se deshace: …» y los avisos; en «Por qué», «Color: reparación R… · quién · pieza».
- **Listas del taller: el móvil entero donde ponía el modelo** (todos los roles, también el técnico): Asignaciones, Pendientes, Pulidos pendientes (también su confirmación), el Historial de trabajos y de pulidos, IMEIs y la barra del detalle del IMEI pasan de «iPhone 13» a **«iPhone 13 128GB Azul»**: la capacidad y el color de NSYS (el color que vale, con lo del taller encima), también en «Copiar celda». La columna «Modelo» es más ancha y se abre con un clic, como «Comentario» (salvo en IMEIs, donde el doble clic abre el detalle y cabe entera), que cede sitio y también se abre con un clic en Pendientes, Pulidos pendientes e Historial de pulidos. Sin grado ni marca «taller». Un móvil que no está en NSYS sigue con el modelo solo; en el historial sale el color de hoy. Los CSV `reparaciones_pendientes`, `pulidos_pendientes`, `historial_pulidos` y `agrupado_resumen` ganan «Capacidad» y «Color» detrás de «Modelo». Servidor y web, sin migración.
- Requiere el servidor de la 0.9.21 y la migración `migracion-sku-taller.sql` (tablas `Taller_cambio` y `Taller_aviso`). La web 0.9.20 funciona con ese servidor.

## [0.9.20] - 2026-10-21 — Carga de técnicos: panel flotante en directo

- **Carga de técnicos** (supertécnico y administrador): la ventana que bloqueaba la pantalla pasa a ser un **panel flotante** que se ve en cualquier pantalla mientras se trabaja.
  - Sale abierto de fábrica arriba a la derecha, bajo la barra superior; si se cierra, se vuelve a abrir con «Carga técnicos» de Asignaciones.
  - Queda por encima de cualquier ventana abierta (por ejemplo «Asignar trabajos») y se puede usar mientras tanto; tocarlo no cierra la ventana.
  - Se arrastra por la cabecera y se queda en la esquina más cercana; «–» lo minimiza a una pastilla con mini-barras y cuántos técnicos están al 90 % o más.
  - Se actualiza solo: lo que hace el usuario, al momento (cualquier escritura vuelve a pedir la carga); lo demás, cada 30 s (5 s sin conexión). Con el ratón encima no cambia.
  - Pulsar un técnico lleva a Asignaciones con su filtro, y el panel sigue abierto.
  - El navegador recuerda si estaba abierto, minimizado o cerrado, dónde y en qué alcance (Pedidos/Total).
  - Ya no congela el refresco de la tabla de Asignaciones.
- Solo web: funciona con el servidor 0.9.18. Sin migración.
- La 0.9.19 no salió sola: llegó a producción dentro de esta versión.

## [0.9.19] - 2026-10-21 — Completar pulidos: solo lo que se ve, con confirmación

- **Mis pulidos pendientes:** con el filtro por IMEI, «Seleccionar todo» marcaba también los pulidos que el filtro ocultaba, y «Completar seleccionados» los completaba todos. Ahora «Seleccionar todo» y «Completar seleccionados» solo cuentan las filas que se ven; una casilla marcada que el filtro oculta ni se cuenta ni se completa.
- «Completar seleccionados» pide confirmación: «Completar N pulidos», con los IMEIs (los cinco primeros y cuántos más). Cancelar no completa nada y deja la selección.
- **Formulario de reparación: «Nueva» o «Reutilizada» en la celda del SKU.** Cada pieza empieza eligiendo, donde estaba el desplegable, si es **nueva** (gasta del stock) o **reutilizada** (no gasta); después sale el desplegable. Con «Nueva» el contador se pone en 1 y Stock enseña lo que quedará («5 → 4»); con «Reutilizada» el contador enseña «—». La columna «¿Reutilizado?» pasa a «Pieza», con la marca «+ Nueva», «↺ Reutilizada» o «Solicitada» y una «×» para volver atrás («−» hasta 0 también). Si ningún SKU de la pieza tiene stock, el botón ya dice «Solicitar pieza». La banda «Sin stock… Solicitar pieza» solo sale con «Nueva». Con una pieza elegida sin SKU (chasis o tapa sin color), «Terminar» avisa «Falta elegir el SKU de: …». Al editar una reparación, la «×» permite pasar una pieza de nueva a reutilizada y al revés (el servidor ya ajusta el stock). Una pieza «Nueva» sin stock y sin pedir tampoco deja terminar («Sin stock: …»), y con una solicitud la marca dice «Solicitada».
- Solo web: funciona con el servidor 0.9.18. Sin migración.

## [0.9.18.1] - 2026-10-20 — Stock de teléfonos: el descuadre no cuenta los de pedido

- **Stock de teléfonos** (supertécnico y administrador): un móvil de pedido («Pedidos realizados») con un trabajo abierto ya no sale como descuadre. Tiene dueño, pero se repara ahí hasta que NSYS lo pone Released: sale el técnico, como en cualquier otro trabajo. El descuadre queda para un trabajo abierto de hace más de una hora con el móvil en Listos. Cambia en la tabla, en el aviso «con descuadre», en el filtro «Técnico» y en «Pegar varios IMEIs».
- Solo web: funciona con el servidor 0.9.18. Sin migración.

## [0.9.18] - 2026-10-20 — Stock de teléfonos: quién lo tiene, SKU y revisado

- **Stock de teléfonos** (supertécnico y administrador):
  - la columna de la izquierda tiene una fila por modelo, con sus capacidades en pastillas y la barra listos / taller / revisión; el buscador acepta un modelo o un SKU, entero o el principio;
  - el modelo se abre con pestañas de capacidad, y una tabla color × grado sustituye a los chips de color y de grado;
  - la tabla de móviles dice **quién tiene cada móvil** (las asignaciones abiertas de reparación, glass y pulido, con la llegada de la glass), avisa de los móviles en caja de taller sin asignar y de los descuadres (un trabajo abierto de hace más de una hora con el móvil en Listos o de pedido) y tiene un filtro «Técnico»;
  - el grado lleva color por familias;
  - «Pegar varios IMEIs» comprueba una lista de hasta 500 IMEIs, también los vendidos, y copia el resultado para Excel; si la comprobación falla, lo dice y se puede reintentar;
  - la píldora de NSYS abre la lista de las últimas importaciones, con los huecos y el progreso del histórico.
- **Barra superior** (supertécnico y administrador): un aviso rojo «NSYS sin datos» en cualquier página cuando no llegan datos de NSYS.
- **IMEIs** (supertécnico y administrador): la ficha de NSYS dice cuándo se revisó el móvil o desde cuándo espera la revisión, y el rastro rotula «Revisado →». Un móvil en «Funcionalidad pendiente» también sale como pendiente de revisar, y su revisión es el paso a una caja.
- Requiere el servidor 0.9.18. Sin migración.

## [0.9.17] - 2026-10-20 — Stock de teléfonos y rastro

- **Stock de teléfonos** (grupo nuevo «Teléfonos», solo supertécnico y administrador): los móviles que hay en la empresa según NSYS, por modelo y capacidad, con sus totales (listos, taller, revisión y libres; lo que está en «Pedidos realizados» no cuenta como stock vendible, como en el Excel) y filtros de un clic por color, grado, batería, ubicación y estado. Busca cualquier IMEI, también los vendidos, y avisa de la hora de los datos de NSYS (en ámbar con retraso; banda roja si no llegan). Es de solo lectura.
- **IMEIs** (supertécnico y administrador): el detalle lleva encima la ficha de NSYS y «Ver rastro», que abre en un panel lateral la línea de tiempo del teléfono (cajas, grados, venta y trabajos del taller). Un IMEI sin trabajos del taller también tiene detalle, y la lista avisa de los móviles de NSYS sin trabajos al filtrar por IMEI. El técnico ve IMEIs como hasta ahora.
- El modelo que se rellena al escribir un IMEI sale del espejo de NSYS en vez de IMEIcheck. Si NSYS no conoce el IMEI, se escribe a mano, como cuando IMEIcheck fallaba.
- Requiere el servidor 0.9.17 y la migración `migracion-nsys-espejo.sql`.

## [0.9.16] - 2026-10-15 — El técnico sin Pedidos ni Proveedores

- **Pedidos y Proveedores son del supertécnico y del administrador.** El técnico ya no los tiene en la columna: el grupo Stock le queda con «Stock actual». Si entra por la dirección, ve «No tienes permisos para realizar esta acción.» y vuelve a Stock actual. El administrador sigue viéndolos en solo lectura.
- **Stock actual del técnico:** «En Camino» es el número, sin enlace a Pedidos, y la barra «Pedido» del gráfico de la pieza enseña lo que está en camino (antes marcaba 0).
- Requiere el servidor 0.9.16: las lecturas de pedidos y proveedores (`GET /api/compras`, `/api/compras-otros` y `/api/proveedores`) dan 403 al técnico.

## [0.9.15] - 2026-10-15 — «Añadir otro»: los otros pedidos dentro del bloque de su proveedor

- **Una sola lista en Pedidos.** Los otros pedidos (conceptos libres) van dentro del bloque de su proveedor, junto a las piezas. Cada línea lleva delante una píldora «pieza» u «otro» (las dos del mismo ancho), y el ID de un otro se ve como «O-88». Desaparecen el toggle «Componentes | Otros», la página «Otros» y «Nuevo otro pedido»; la dirección antigua simplemente abre Pedidos, y el buscador encuentra un otro por su concepto.
- **Cabecera del bloque con los otros.** La cabecera del bloque cuenta los otros («3 líneas (1 otro)»), y el total, los estados y las acciones del bloque (confirmar, recibir, cancelar, borrar, separar y juntar) cuentan las dos cosas. Recibir un otro no toca el stock.
- **«+ Añadir otro»** en «Nuevo pedido», junto a «+ Añadir línea»: una línea con un concepto de texto libre que no entra en la previsión ni en «lo que falta» y que se puede repetir. En el menú del bloque, **«Añadir otro…»**.
- Un otro tiene «Mover a bloque», y al cambiarle el proveedor en «Editar» pasa a un bloque de ese proveedor.
- **CSV** (general y «Exportar bloque en CSV»): incluye los otros, con la columna nueva «Tipo» tras «ID».
- Los otros pedidos que ya existían pasan a bloques antiguos (mismo proveedor y día).
- Requiere el servidor 0.9.15 con `migracion-otros-en-bloques.sql` y `reconstruir-bloques-otros.sql`.

## [0.9.14] - 2026-10-14 — Navegación por grupos

- **Toda la navegación en la columna de la izquierda.** Cada sección es un grupo con su cabecera, que se pliega y se despliega: Reparaciones, Stock, Estadísticas (Rendimiento), Clientes (Listado) y, para el administrador, Gestión (Técnicos y Logs). Cualquier pestaña está a un clic desde cualquier sitio.
- **La barra de arriba ya no tiene botones de sección**: se queda con el logo, la versión, la campana y el usuario. Gestionar técnicos y Ver logs salen del menú de usuario y pasan al grupo Gestión. Técnicos y Logs ya no tienen «Cerrar»: son pestañas como las demás.
- **Los números de Pendientes y Asignaciones se ven siempre**, también desde Stock o Clientes. Con su grupo plegado, la cabecera enseña la suma.
- Con la columna plegada se ven todos los iconos, separados por grupos, y al pasar el ratón sale «Grupo · Pestaña». El navegador recuerda qué grupos se dejaron plegados.
- Solo web: sin cambios en el servidor, la base ni nginx.

## [0.9.13] - 2026-10-14 — Casillas en las acciones de bloque y «Exportar bloque en CSV»

- **Casillas en «Confirmar bloque», «Recibir todo» y «Cancelar bloque».** Al abrir, todas las líneas que cambian salen marcadas; se desmarcan las que no deben cambiar (por ejemplo, las que no han llegado) y «Marcar todas» marca o desmarca todas. El título y el botón cuentan las marcadas («Se reciben (suman al stock) (36 de 39)», «Recibir (36)»); una desmarcada sale en gris y tachada con «se queda en camino» («se queda pendiente» al confirmar), y debajo se avisa de cuántas no cambian. Las parciales siguen fuera, en «No cambian», y «Borrar bloque» sigue sin casillas.
- **«Exportar bloque en CSV»** en el menú del bloque (⋮ o clic derecho en su cabecera): descarga todas las líneas de ese bloque, aunque haya filtros, con las columnas del CSV de Pedidos, en `pedidos_bloque_<n>_<fecha>.csv`. El administrador y el técnico también ven el ⋮, solo con esta entrada.
- Solo web: sin cambios en el servidor, la base ni nginx.

## [0.9.11] - 2026-10-14 — «Abrir» automático al entregar a glass

- **«Abrir» automático.** «Entregar a …» (Mis pendientes, Reparación) apunta sola una acción «otro» «Abrir» a quien entrega, en su reparación. Si la llegada la marca el de glass («Marcar que llegó»), el «Abrir» va al dueño de la reparación normal. «Deshacer entrega» y «Deshacer llegada» lo borran. Si ya había un «abrir» apuntado a mano no se duplica; si el modelo no tiene pieza «otro», la entrega se hace igual, sin «Abrir».
- **Aviso breve** abajo al centro tras entregar, marcar la llegada o deshacer («Entregado a … · Abierto», …): no es un diálogo; una barra amarilla encoge en 4 s y se cierra solo, o con un clic.
- **Atajo «+ Cerrar»** en Otras acciones del formulario de **reparación** (al completar): añade la línea «Cerrar» lista para «✓ Guardar». Solo sale si desde que se asignó la reparación hay más «Abrir» que «Cerrar» y el teléfono ya ha vuelto de glass: con una glass abierta en el IMEI no sale; cuando se completa o se elimina, sí. Cada bajada a glass apunta su propio «Abrir».
- **«Actualizado» sin diálogo de error al pulsar varias veces.** Pulsar «Actualizado HH:mm» tres o más veces mientras la recarga seguía en curso abría el diálogo «Error: CancelledError»; ahora cuenta la última recarga, sin diálogo.
- Requiere el servidor con `migracion-abrir-glass.sql` (columna `ID_REP_ABRIR` y puntos `abrir` 0,25 / `cerrar` 0,17).

## [0.9.10] - 2026-10-14 — Columna lateral plegable

- **Iconos en la columna lateral.** Cada pestaña de la columna de la izquierda lleva su icono delante del nombre: Asignaciones, Pendientes, Historial, IMEIs, Stock actual, Pedidos, Proveedores y Clientes.
- **La columna se pliega.** El botón redondo de su borde la deja en una franja de 56 px con solo los iconos, y el contenido gana 144 px; el mismo botón la despliega. Plegada, al pasar el ratón por un icono sale su nombre, y los números de Pendientes y Asignaciones siguen cada uno en su icono. El navegador recuerda cómo se dejó (es del ordenador, no del usuario).
- **Sin columna vacía.** En Estadísticas, Gestionar técnicos y Ver logs ya no sale la columna en blanco: el contenido usa todo el ancho.
- Solo web: sin cambios en el servidor, la base ni nginx.

## [0.9.9] - 2026-10-14 — Pedidos por bloques

- **Bloques de pedido.** Cada pedido de componentes pertenece a un **bloque**: lo que se le pide de una vez a un proveedor. Al guardar «Nuevo pedido», las líneas de cada proveedor se suman a su bloque abierto (sin nada confirmado) o van a uno nuevo; la cabecera del recuadro de cada proveedor enseña y deja elegir el destino.
- **Pedidos agrupada por bloques** (Componentes): cabeceras plegables con número, proveedor, fecha, líneas, total, ⚠, resumen de estados y nota. Los bloques con algo por hacer salen desplegados; los terminados, plegados; con filtros, solo las líneas que cumplen («mostrando k de n»). El interruptor **«Agrupar por bloque»** vuelve a la vista plana de siempre (con columna «Bloque»), y el navegador lo recuerda.
- **Menú del bloque** (⋮ o clic derecho en la cabecera, supertécnicos): Confirmar bloque, Recibir todo, Añadir líneas…, Separar líneas…, Juntar con…, Nota, Cancelar bloque y Borrar bloque. Cada acción se aplica a las líneas que pueden recibirla y la confirmación lista lo que cambia y lo que no. Si otra persona cambia el bloque a la vez, no se aplica nada y se avisa.
- **Mover a bloque** en el menú de cada línea (solo en líneas vivas): una pendiente se mueve sin preguntar; una ya pedida pide confirmación y queda en el registro. «Editar» con otro proveedor lleva la línea a un bloque de ese proveedor.
- **Varios proveedores en un mismo «Nuevo pedido».** Cada proveedor va en su recuadro, que es su bloque: en la cabecera se ve a qué bloque va («Añadir a Bloque N» o «Bloque nuevo»), su «Añadir previsión (n)», ▼ para plegarlo y × para quitarlo. «+ Otro proveedor» añade otro y «Confirmar pedido (n bloques)» lo guarda todo de una vez. Lo que llega de la campana, de Stock o de las solicitudes va solo al proveedor que vende cada pieza; si la venden varios o ninguno, espera en «⚠ Por repartir» con «Pasar a…». Al elegir una pieza sale lo que falta: su «Pedir 60 d» menos lo que ya va a otros proveedores en el pedido. Ya no hay «Proveedor general» ni el recuadro «Bloques» del pie. Al abrir vacío ya hay un primer recuadro con el proveedor por elegir; «+ Otro proveedor» está en el pie, junto a «Cancelar» y «Confirmar pedido».
- **Cantidad prevista en «Nuevo pedido».** Al elegir la pieza de una línea, la cantidad pasa a su «Pedir 60 d» (o a 1 si no tiene) si la línea seguía con la cantidad automática (1, o la prevista de la pieza anterior); si se cambió a mano, no se toca. «Pedir» desde Stock y «Pedir todas las piezas» desde la campana entran con esa cantidad, leída de la lista recién cargada. Una pieza no se repite dentro de un mismo proveedor (en dos proveedores sí, con el aviso «… también va a X (n).»): si se elige una que ya estaba, se queda la que ya la tenía, seleccionada, con el aviso «… ya está en el pedido a X (línea n).».
- **Cabecera del bloque:** chip ámbar «! N sin precio» si hay líneas recibidas sin precio (las del «!» de su fila), y la nota con un icono de bocadillo en lugar del emoji.
- **Solo se mueve lo vivo.** «Mover a bloque» solo sale en líneas pendientes, en camino o parciales, y ofrece los bloques vivos (abiertos o en curso) del mismo proveedor, sin tope, y «Bloque nuevo». «Juntar con…» y el «Bloque» de «Editar», igual. Un bloque terminado (todo recibido o cancelado) queda cerrado: sin añadir líneas ni previsión, separar ni juntar. «Separar líneas…» solo deja marcar líneas vivas.
- **Piezas que vende cada proveedor** (Proveedores → clic derecho → «Piezas que vende…», supertécnicos): un renglón por **tipo de pieza** (Batería, Chasis, Tapa trasera, Glass, Marco, Pantalla, Cámara) con su casilla. Un tipo marcado se vende de **todos los modelos**, también los que salgan más adelante; en su desplegable se desmarcan los modelos que no vende («Seleccionados K de M», con los que faltan al lado). Arranca rellenada con los tipos que se le han pedido a cada proveedor.
- **Previsión por proveedor** en «Nuevo pedido»: cada recuadro de proveedor lleva su «Añadir previsión (N)», que añade las piezas en Auto que vende ese proveedor con lo que falta. Avisa de las piezas en Auto con algo que pedir que no están en la lista de ningún proveedor. También desde el menú del bloque: «Añadir previsión…».
- **«Pedir 60 d» descuenta lo pendiente** (lo apuntado en cualquier bloque y aún sin pedir), y Stock tiene la columna **«Pendiente»** (también en el CSV).
- **Buscar un bloque por su número**: en Pedidos (Componentes), escribir solo cifras en el buscador enseña ese bloque.
- **«En camino» en azul** en Pedidos y Otros pedidos (badge de la línea y chip de la cabecera del bloque): el gris de antes se confundía con «cancelado». El urgente sigue en naranja con ⚠.
- CSV de pedidos con las columnas «Bloque» y «Nota del bloque». Los pedidos anteriores se agrupan en bloques «antiguos» (mismo proveedor y día).
- Requiere el servidor 0.9.9 y las migraciones `migracion-bloques-compra.sql`, `reconstruir-bloques-compra.sql`, `migracion-catalogo-proveedores.sql` y `rellenar-catalogo-proveedores.sql`. Sin cambios en nginx.

## [0.9.8] - 2026-10-09 — Cliente guardado en cada trabajo

- **Cada trabajo recuerda para qué cliente se hizo.** Al terminar una reparación, un glass o un pulido se guarda el cliente que tenía el teléfono en ese momento. Si después se cambia el cliente del teléfono (por ejemplo, porque se vende a otro), los trabajos ya hechos no cambian: el Historial, sus filtros y sus CSV siguen mostrando el cliente con el que se hicieron. Los trabajos pendientes siguen al cliente del teléfono, como siempre (urgente, orden de la cola, barra de Pedidos y predicción de glass sin cambios).
- **Vista IMEIs:** la columna Cliente, su filtro y su CSV muestran el cliente **actual** del teléfono (el que cambia «Editar cliente»).
- **Historial con el cliente de cada trabajo:** columna **Cliente** (también en el detalle de un IMEI), filtro «Cliente» y columna en el CSV.
- **Corregir cliente** (supertécnicos y administrador): clic derecho en un trabajo cerrado → «Corregir cliente». Se elige el cliente correcto y qué trabajos cerrados del mismo IMEI con ese cliente se corrigen (de entrada, los del mismo día). El cliente actual del teléfono no cambia. Queda en el registro.
- **Clientes:** un cliente que aparece en trabajos ya no ofrece «Borrar»; se desactiva.
- Requiere el servidor 0.9.8, la migración `migracion-cliente-por-trabajo.sql` (columna `ID_CLI` en `Reparacion`) antes de desplegar y, después, el relleno `relleno-cliente-por-trabajo.sql` en consola (los trabajos anteriores se completan con el registro de cambios de cliente). Sin cambios en nginx.

## [0.9.7] - 2026-10-09 — Tapa trasera

- **Tapa trasera como pieza propia.** Nueva fila **"Tapa trasera"** en el formulario de reparación, justo después de Chasis, con un SKU por modelo y color (los mismos colores que el chasis) para el 14, el 14 Plus, toda la serie 15, toda la serie 16, el 17, el Air, el 17 Pro y el 17 Pro Max. Descuenta stock y sale en Stock, en la previsión, en los pedidos y en el filtro "Pieza" del historial como el resto de piezas. Puntúa 1 punto en las estadísticas (hasta ahora se apuntaba como "otro" y valía 0,5).
- **Formulario más limpio:** con el modelo elegido, la fila de un tipo de pieza que no existe para ese modelo ya no se pinta (por ejemplo, "Tapa trasera" en un iPhone 13). Si el tipo existe pero todos sus SKU de ese modelo están desactivados, la fila sigue saliendo en gris.
- **Chasis y tapa trasera se eligen a mano y con color.** Ya no vienen con un SKU preseleccionado: el desplegable dice "— Elige color —" y "+", "-", "Reutilizado" y "Añadir observación" se activan al elegirlo. En la lista, cada opción lleva un círculo con su color y el nombre oficial (Ultramarine, Black Titanium…); en el botón, el SKU completo (la columna SKU del formulario es ahora más ancha, 240 px, para que se vea entero, con su "esim"). El chasis separa las opciones en **SIM** y **eSIM**. Chasis y tapa van enlazados: al elegir el chasis, la tapa pasa a su color; al elegir la tapa, el chasis cambia de color conservando su SIM/eSIM (si aún no está elegido, se resaltan las opciones de ese color).
- Requiere el servidor 0.9.7 y el script `datos-tapa-trasera.sql` (puntos de la tapa y las tapas), que se aplica después de desplegar. Sin cambios en el esquema de la base ni en nginx.

## [0.9.6] - 2026-10-08 — Pedir para 60 días y pedido automático

- **Previsión de pedidos: una sola columna "Pedir 60 d"** en lugar de "Pedir 15 d" y "Pedir 30 d": cuánto pedir para cubrir 60 días, con la misma regla (contando el stock y lo que ya está en camino, sin bajar nunca del stock mínimo). También en el CSV.
- **Pedido automático** (supertécnicos y administrador). En Stock, columna **Modo** con un interruptor por pieza: **Auto** (en verde) o **Manual** (en gris); en un grupo de stock compartido, uno para todo el grupo. Se cambia con un clic, se guarda al momento y lo ven igual todos los supertécnicos y el administrador. En el filtro **Estado**, bajo una línea, **Auto** y **Manual** (se combinan con los estados: "Bajo" + "Auto" = las bajas en Auto). También va en el CSV (columna "Modo").
- En **"Nuevo pedido"**, arriba: **Proveedor** general, **"Aplicar a todas"** (pone ese proveedor en todas las líneas) y **"Añadir previsión (N)"**, que añade las piezas marcadas con la cantidad de "Pedir 60 d". El proveedor general es opcional: al elegirlo se pone en las líneas que aún no tienen proveedor (las que ya tienen uno no cambian) y lo llevan las líneas que se añadan después; sin él, las líneas quedan sin proveedor para elegirlo en cada línea o con "Aplicar a todas". La ventana es más grande (880 px de ancho y hasta unas 12 líneas a la vista). Las marcadas que no necesitan pedido no se añaden y se avisa cuántas son. Si una pieza ya estaba en el pedido no se repite: se sube su cantidad a la de la previsión si es mayor, y el proveedor solo se pone si no tenía. El precio se puede dejar en 0 y ponerlo después con "Editar pedido".
- Requiere el servidor 0.9.6 y la migración `migracion-auto-pedido.sql` (columna `AUTO_PEDIDO` en `Componente`). Sin cambios en la configuración de nginx.
- **Pedidos**: columna estrecha **ID** a la izquierda con el número del pedido (en Componentes y en Otros), también al principio del CSV.
- Los desplegables que se abren dentro de una ventana ("Nuevo pedido", "Asignar"…) vuelven a desplazarse con la rueda del ratón y con el trackpad. Antes la ventana bloqueaba ese desplazamiento y, en los Mac que ocultan la barra de scroll, no había forma de llegar a las opciones de abajo.

## [0.9.5] - 2026-10-07 — Previsión de pedidos

- **Previsión de pedidos en Stock** (supertécnicos y administrador). Tres columnas nuevas: **Consumo/día** (lo que se gasta al día de cada pieza, con más peso lo de los últimos 30 días: 50 %, 30 % y 20 % para los días 1-30, 31-60 y 61-90) y **Pedir 15 d** / **Pedir 30 d** (cuánto pedir para cubrir 15 o 30 días, contando el stock y lo que ya está en camino, sin bajar nunca del stock mínimo). Un 0 sale en gris. También van en el CSV.
- **El stock mínimo es el suelo y solo lo cambia el administrador** (clic derecho → "Ajustar mínimo"). Los supertécnicos ya no tienen esa opción; "Editar stock" no toca el mínimo.
- **Parámetros de previsión** (solo administrador): botón en Stock para cambiar los tres pesos; tienen que sumar 100.
- **Stock compartido en una sola fila**: los SKU que comparten stock (p. ej. `cami13 / cami13pro`) salen en una fila con «stock compartido», el buscador los encuentra por cualquier nombre, «Solicitar pieza» pide elegir el modelo y «Nuevo pedido» los ofrece una vez.
- Al cerrarse la sesión por dos horas sin uso, el login lo dice: "Se cerró la sesión tras dos horas sin uso."
- En "Cambiar contraseña" y "Cambia tu contraseña", un Enter pulsado justo después de escribir ya guarda (decide el servidor).
- Requiere el servidor 0.9.5 y la migración `migracion-parametros-prevision.sql` (tabla `Parametro`). Sin cambios en la configuración de nginx.

## [0.9.4] - 2026-10-06 — Letrero de preproducción

- La web construida para la máquina de pruebas (argumento `VITE_ENTORNO=preproduccion`) enseña arriba una franja «PREPRODUCCIÓN · datos de prueba» y pone «[PRE]» delante del título de la pestaña, para no confundirla con la de producción.
- En producción no cambia nada: sin ese argumento no hay letrero ni cambia el título.
- La plantilla `deploy/docker-compose.prod.yml` recoge la variable de las palabras propias de la regla de contraseñas (con marcador).
- Solo cambia la web; el servidor sigue en la 0.9.2. Sin cambios en la base de datos ni en la configuración de nginx.

## [0.9.3] - 2026-10-05 — Barra de seguridad siempre visible

- La barra de seguridad de la contraseña ("Cambiar contraseña" y "Cambia tu contraseña") se ve desde el principio, con los cinco tramos en gris, y se va coloreando según se escribe.
- Ya no parpadea al escribir: mientras se comprueba lo último que se ha tecleado, sigue enseñando la nota anterior.
- Solo cambia la web; el servidor sigue en la 0.9.2. Sin cambios en la base de datos ni en la configuración de nginx.

## [0.9.2] - 2026-10-05 — Contraseñas seguras

- **Barra de seguridad.** Al elegir una contraseña nueva (menú de usuario → "Cambiar contraseña" y la pantalla "Cambia tu contraseña"), una barra dice lo fácil que es adivinarla: Muy débil, Débil, Poco segura, Segura o Muy segura. "Guardar" se activa a partir de "Segura"; para el administrador, solo con "Muy segura". Debajo sale el motivo cuando no vale ("La contraseña es poco segura. Añade otra palabra.").
- **Reglas nuevas.** Mínimo 10 caracteres, máximo 64, distinta de la actual. No hace falta poner mayúsculas, números ni símbolos: una frase de varias palabras sueltas es de lo más seguro.
- **Alta de técnicos sin contraseña.** El programa genera una contraseña temporal y la enseña una sola vez, como "Restablecer contraseña". Al entrar con ella hay que elegir una propia.
- Requiere el servidor 0.9.2. Sin cambios en la base de datos ni en la configuración de nginx.

## [0.9.1] - 2026-10-04 — Arreglos de sesión

- Si dos pestañas estaban en la pantalla "Cambia tu contraseña" y se cambia en una, la otra sale sola al programa en vez de seguir pidiendo el cambio. Llegar a esa pantalla por su dirección sin tener que cambiar la contraseña también lleva al inicio.
- Con el servidor 0.9.1, activar, desactivar o eliminar a un usuario y restablecer su contraseña surten efecto en su siguiente acción, sin esperar hasta medio minuto. Quien acaba de ser reactivado puede entrar y trabajar enseguida.
- Es la primera versión que llega a una web 0.9.0 abierta: las pestañas avisan con "Hay una versión nueva del programa." y el botón "Recargar".
- Sin cambios en la base de datos ni en la configuración de nginx.

## [0.9.0] - 2026-09-29 — Sesiones y contraseñas

- **Cierre por inactividad.** Tras dos horas sin usar el programa, la sesión se cierra sola. Un minuto antes sale el aviso "Vas a salir por inactividad" con el botón "Seguir trabajando". Cuenta como uso el ratón y el teclado en cualquier pestaña de la web; volver a la ventana y el refresco automático de las tablas no cuentan. Lo que esté sin guardar en un pedido o en el reparto de trabajos se pierde; las reparaciones a medias se guardan solas. Un PC suspendido con la web abierta más de dos horas vuelve a pedir usuario y contraseña al despertar.
- **Aviso de versión nueva.** Cuando se publica una versión, las pestañas abiertas lo avisan abajo ("Hay una versión nueva del programa.") con un botón "Recargar". Nunca recarga sola, para no perder lo que haya escrito. Se comprueba al abrir la web y cada cinco minutos.
- **Contraseña temporal.** En Técnicos, el administrador tiene "Restablecer contraseña" en cada fila: el programa genera una contraseña temporal y la muestra una sola vez, con un botón para copiarla. Al entrar con ella, la persona pasa a una pantalla en la que tiene que elegir una contraseña propia antes de seguir; desde ahí puede cerrar sesión. Los usuarios nuevos también entran con la contraseña del alta como temporal. Si se restablece la contraseña de alguien con la web abierta, su siguiente acción lo lleva a esa pantalla, y cambiarla en una pestaña vale para todas.
- Requiere el servidor 0.9.0 y su migración (`sql/migracion-sp7b-auditoria-password.sql`).
- Cambia la configuración del servidor web (`deploy/nginx/default.conf`, nueva ruta `/version.json` sin caché): hay que copiarla a la máquina y reiniciar nginx.

## [0.8.5] - 2026-09-27 — Arreglos de la verificación

- Un doble clic en "Aceptar", "Guardar", "Registrar técnico" o "Añadir incidencia y asignar" de los diálogos de alta ya no crea el registro dos veces: el segundo clic se ignora mientras el primero se envía. Si el envío falla, o si falta un dato, se puede volver a pulsar.
- Las altas de solicitud de pieza (Stock), proveedor, cliente, técnico e incidencia llevan una clave de reintento: si se repite el mismo envío tras un fallo o un corte, el servidor lo registra una sola vez. Con el servidor anterior todo funciona igual que antes.
- El formulario de reparación cabe en pantallas bajas: la cabecera con el IMEI y la ✕ y la zona de "Terminar asignación" / "Guardar cambios" quedan siempre a la vista, y lo que se desplaza son las filas. En pantallas estrechas el formulario se desplaza en horizontal en vez de cortarse.
- Antes de recargar, cerrar la pestaña o salir de la web con trabajo sin guardar (editando una reparación, en un formulario nuevo aún sin autoguardar, en "Asignar trabajos" con IMEIs en las colas o en "Nuevo pedido" / "Nuevo otro pedido" con líneas), el navegador pregunta. En un formulario de reparación nuevo, el botón Atrás del navegador guarda el borrador igual que la ✕.
- En "Asignar trabajos" con IMEIs en las colas, el botón Atrás del navegador pide la misma confirmación "Descartar" que cerrar el modal: "Cancelar" deja todo como estaba y "Descartar" cierra el modal y vuelve atrás.
- En "Nuevo pedido" y "Nuevo otro pedido" con líneas, el botón Atrás del navegador pide confirmación antes de descartarlas ("Descartar", con "Cancelar" para seguir en el formulario). La ✕ y el "Cancelar" del formulario siguen cerrando sin preguntar, como en el programa de escritorio.
- "Añadir incidencia", "Observación del teléfono" y "Editar modelo" ya no se cierran hasta que el guardado sale bien: si falla, el diálogo sigue abierto con lo escrito. Excepción, como en el programa de escritorio: si otro usuario ha modificado el teléfono mientras tanto, "Observación del teléfono" avisa, se cierra y recarga la lista para que se vuelva a escribir sobre los datos nuevos.
- En "Nuevo pedido", "+ Añadir línea" añade siempre una línea vacía, también cuando el formulario se abrió con "Pedir" sobre un componente (antes repetía ese componente), como en el programa de escritorio. La primera línea sigue llegando con el componente elegido.
- En Asignaciones, un cliente que aparece en una recarga entra marcado en el filtro Cliente aunque el filtro esté aplicado a medias, como en el programa de escritorio: sus trabajos ya no quedan ocultos sin avisar.
- Si se supera el límite de intentos de inicio de sesión, la pantalla de entrada lo dice ("Demasiados intentos de inicio de sesión. Espera unos segundos y vuelve a intentarlo.") y no reintenta sola, en vez de mostrar "Sin conexión con el servidor.".
- El supertécnico entra en Asignaciones al iniciar sesión y al pulsar "Reparaciones", como en el programa de escritorio (antes entraba en el Historial). Técnico y administrador siguen igual: Pendientes e Historial.
- "Descargar CSV" abre la ventana "Guardar como" con el nombre del fichero ya propuesto, como el programa de escritorio, para elegir dónde guardarlo (en Chrome y Edge; en otros navegadores se descarga a la carpeta de descargas, como hasta ahora). Si se cancela, no se guarda nada.
- Una sola sesión para todas las pestañas del navegador: abrir la web en otra pestaña, o un enlace en una pestaña nueva, entra sin volver a pedir usuario y contraseña. "Cerrar Sesión" en una pestaña la cierra en todas. Al cerrar el navegador la sesión se cierra, aunque el navegador vuelva a abrir las pestañas: se conserva mientras haya alguna pestaña de la web abierta o durante los dos minutos y medio siguientes a cerrar la última; un PC suspendido con la web abierta sigue con la sesión al despertar. En un puesto compartido, al dejarlo, pulsa "Cerrar Sesión".
- Documentación: fichas de paridad corregidas donde afirmaban un calco que no lo es ("+ Añadir línea" tras "Pedir", CSV del administrador en Asignaciones, vista de entrada del supertécnico, orden de botones de Clientes), nueva regla para marcar las casillas de comportamiento, y el smoke del formulario crea y borra su propia asignación de prueba.

## [0.8.4] - 2026-09-27 — Respuestas comprimidas

- El servidor web envía comprimidos los datos de la API y los ficheros de la propia web. Los historiales, que eran las descargas más pesadas, ocupan entre 27 y 39 veces menos, así que las vistas cargan antes y deja de aparecer el aviso de "sin conexión" cuando una descarga grande tardaba demasiado. No cambia nada de lo que se ve ni de cómo se refresca.
- Solo cambia la configuración del servidor web (`deploy/nginx/default.conf`): hay que copiarla a la máquina y reiniciar nginx.

## [0.8.3] - 2026-09-27 — Fechas, carga y modal

- Asignaciones, Mis asignaciones pendientes, Pulidos pendientes, Historial, Historial de pulidos y Agrupado por IMEI muestran las fechas como día/mes/año (`dd/MM/yyyy HH:mm`; `dd/MM/yyyy` en el Historial de técnico). Los CSV, Pedidos y los logs no cambian.
- Mientras una vista hace su primera carga o se guarda un cambio, un círculo girando sobre la pantalla atenuada indica que el programa está trabajando y evita clics dobles; solo aparece si la espera pasa de 200 ms. Los refrescos automáticos no lo muestran.
- "Asignar trabajos" abre a 720 px de ancho, como la ventana del programa de escritorio (antes, más ancho); en Pulido la lista mide 280 px para que el detalle quepa al lado.
- La lista de sugerencias de los campos de autocompletar que se ensanchan con su contenido tiene un ancho máximo; las opciones largas se recortan con puntos suspensivos y se leen enteras al pasar el ratón.
- Con una conexión lenta, si una respuesta del servidor tarda más de 15 segundos en llegar entera, el programa lo trata como "sin conexión" (aviso amarillo y reintento) en lugar de mostrar el error genérico del navegador.
- Interno: pruebas de la tabla fluida al pasar de vacía a llena, restauración de los simulacros aunque falle una prueba y un comentario de Técnicos al día.
- Diferencias decididas respecto al programa de escritorio (fechas e indicador de carga): anotadas en las fichas de `docs/paridad/`.

## [0.8.2] - 2026-09-27 — Tablas fluidas

- Almacén (Stock actual, Pedidos y Proveedores): el componente, el concepto, el proveedor y el comentario se quedan con el ancho que sobra en pantallas grandes; las cantidades, las fechas, los importes y el estado mantienen su ancho.
- Clientes: el nombre se queda con el ancho que sobra; el estado mantiene su ancho.
- Agrupado por IMEI: el modelo, los trabajos, la observación y el cliente se quedan con el ancho que sobra; el IMEI, las fechas y el estado mantienen su ancho.
- Mis asignaciones pendientes (Reparaciones/Glass), Pulidos pendientes e Historial de pulidos: el modelo, el técnico, el comentario, el cliente y "Asignado por" se quedan con el ancho que sobra; el identificador, el IMEI, las fechas, las etiquetas y los botones mantienen su ancho.
- En pantallas pequeñas las columnas no bajan de su ancho de siempre y la tabla se desplaza en horizontal. Diferencia decidida respecto al programa de escritorio, que deja el sobrante en blanco y recorta el texto: anotada en las fichas de `docs/paridad/`.

## [0.8.1] - 2026-09-27 — Dimensionado

- El ojo de los campos de contraseña se ve al tamaño del programa de escritorio: encajado en 18 × 18 sin deformarse (antes el ojo abierto salía más ancho).
- Cada ventana emergente mide lo que le corresponde: "Carga de técnicos" 680 px, "Técnicos de glass" y los avisos 420 px, las listas de selección 440 px y los comentarios, observaciones e incidencias 520 px, en vez de quedarse todas en 512 px.
- En las tablas de columnas fijas (Stock, Pedidos, Proveedores, Clientes, IMEIs, Mis asignaciones pendientes (Reparaciones/Glass), Pulidos pendientes e Historial de pulidos) la banda gris de la cabecera y las líneas de cada fila llegan hasta el borde derecho, como el programa de escritorio.
- Una tabla vacía ocupa el mismo alto que llena, en todas las vistas (por ejemplo, Mis asignaciones pendientes sin asignaciones).

## [0.8.0] - 2026-09-26 — Gestión

- "Gestionar técnicos" en `/gestion/tecnicos` (solo administrador): alta de usuario y técnico con rol TECNICO o SUPERTECNICO, aviso mientras se escribe si el nombre ya existe, tabla de técnicos registrados con su estado, candado para activar o desactivar el acceso y papelera con confirmación, o con aviso si el técnico tiene historial.
- "Ver logs" en `/gestion/logs` (solo administrador): registro de actividad con buscador, filtros de acción, técnico y fechas, las 1.000 entradas más recientes con aviso al llegar al tope y el detalle completo con doble clic.
- "Cambiar contraseña" se abre encima de la vista en la que estás, con un ojo en cada campo para ver lo escrito.
- El inicio de sesión dice "Rellena usuario y contraseña." con los campos vacíos, como el programa de escritorio.
- Asignaciones: "Descargar CSV" exporta las asignaciones visibles con 14 columnas, incluida "Entregado".
- Servidor: el alta de usuarios y el cambio de contraseña se validan también en el servidor; un técnico con historial (reparaciones, asignaciones, entregas, solicitudes o movimientos) no se puede borrar y se explica por qué; un técnico inexistente responde "no encontrado"; el filtro de fechas del registro de actividad usa la hora de Madrid, también para el programa de escritorio; solo el administrador puede crear o borrar técnicos.
- Diferencias aceptadas respecto al programa de escritorio: `docs/paridad/tecnicos.md`, `docs/paridad/logs.md` y `docs/paridad/cuenta.md`.

## [0.7.0] - 2026-09-25 — Pedidos

- Pestaña Pedidos en `/stock/pedidos` con el conmutador Componentes | Otros: tablas con fecha, componente o concepto, proveedor, cantidad, precio por unidad, total en euros y estado, con sus colores, "!" en los recibidos a precio cero y "⚠" en los urgentes en camino; filtros de estado, proveedor, buscador y fechas compartidos por las dos tablas, "Limpiar filtros" y CSV de cada tabla.
- Menú del supertécnico según el estado del pedido: confirmar pedido, recepción parcial, confirmar recibido, recibir resto, cerrar sin resto, cancelar, borrar, revertir a En camino y editar, con sus diálogos y confirmaciones.
- Formularios "Nuevo pedido" y "Nuevo otro pedido" como ventana encima de la vista en la que estás, con varias líneas y el total en euros de cada una; "Editar pedido" para pedidos de componentes y de otros.
- Stock actual: "Pedir" abre el formulario sin salir de Stock; el componente de un pedido lleva a su fila de Stock actual y "En Camino" lleva a sus pedidos.
- La campana: "Pedir" de una alerta, "Pedir todas las piezas" y "Pedir piezas" abren el formulario; al confirmar, las solicitudes pedidas quedan gestionadas en el mismo guardado y las de componentes desactivados se avisan y siguen pendientes.
- Servidor: los cambios de estado y las cantidades de recepción se validan también en el servidor; el importe en euros lo calcula el servidor con el tipo de cambio en el sentido correcto, también para el programa de escritorio; el alta de varios pedidos se guarda de una vez, sin quedar a medias ni duplicarse al reintentar.
- Diferencias aceptadas respecto al programa de escritorio: `docs/paridad/pedidos.md`.

## [0.6.0] - 2026-09-24 — Stock actual y Proveedores

- Vista Stock en `/stock` con la columna lateral Stock actual · Pedidos · Proveedores (Pedidos llega en la siguiente entrega).
- Stock actual: tabla con componente, en stock, en camino (enlace a Pedidos), mínimo, último pedido y el semáforo OK / Bajo / Sin stock / Desactivado; filtro de estado, buscador y "Limpiar filtros"; donut "Estado del stock" y gráfico por SKU al seleccionar una fila; menú por rol con Pedir, Editar stock, Ajustar mínimo, Desactivar/Activar y Solicitar pieza.
- Proveedores: tabla, filtro de activos, alta, edición (divisa y comentario), activar/desactivar y borrado con confirmación.
- La campana: "Ver Stock Completo" e "→ Ir a pedidos" abren la vista de Stock.
- Servidor: cantidad en camino resuelta al SKU master, 409 al borrar un proveedor con pedidos y 422 en cantidades negativas, nombre vacío o de más de 100 caracteres o divisa desconocida.
- Diferencias aceptadas respecto al programa de escritorio: `docs/paridad/stock.md`.
- Ajustes de paridad tras comparar capturas con el programa de escritorio (bordes de fila, fila desactivada seleccionada, donut, tooltip y eje del gráfico, pie y pestaña de Stock al volver).

## [0.5.0] - 2026-09-24 — Asignar trabajos

- El botón "Asignar" abre el modal de asignación: colas de Reparación, Glass y Pulido, escaneo y pegado de IMEIs, modelo y cliente por IMEI, técnicos que se mantienen entre IMEIs, chasis y "Lleva glass" con la glass automática.
- Todo el lote se guarda de una vez al final; si algo falla no queda nada a medias y reintentar no duplica. Las asignaciones que ya existían se saltan y se avisan.
- Compartidos: campo con autocompletado en línea y troceado del pegado de IMEIs.
- Servidor: predicción de la glass automática y guardado por lotes con clave de idempotencia.
- Diferencias aceptadas respecto al programa de escritorio: `docs/paridad/asignar-trabajos.md`.

## [0.4.0] - 2026-09-22 — Asignaciones del supertécnico

- Vista "Asignaciones pendientes" del supertécnico en `/reparaciones/asignaciones`: una sola tabla con reparación, glass y pulido, en orden fijo (urgente, con cliente, resto) y sin orden por columna, que ocupa todo el ancho.
- Once columnas con el técnico editable en la celda, la píldora de enlace cruzado y el contador "N asignados" bajo el IMEI, y la columna Estado con sus badges apilados; franja de color por solicitud o incidencia.
- Cinco filtros en memoria (IMEI múltiple, técnico, cliente con "(Sin cliente)", tipo y estado combinado con O) y "Limpiar filtros".
- Menú contextual por categoría: copiar celda, editar comentario, modelo (pulido) y cliente, y marcar o quitar urgente y chasis.
- Reasignar, urgente y chasis escriben al instante, como en el cliente de escritorio, con un aviso "Deshacer" de 8 s; el aviso de urgente nombra el IMEI porque el servidor lo propaga al teléfono entero.
- Borrado con confirmación y sin motivo, con su texto propio para las incidencias.
- Ventana "Carga de técnicos" con los alcances Pedidos y Total, barras de total y de hecho, desglose y filtro por técnico al pulsar una fila; diálogo "Técnicos de glass".
- El refresco periódico se congela mientras hay un menú, desplegable o diálogo abiertos, también ante el foco de la ventana.
- Contador del total de asignaciones en la columna lateral del supertécnico.
- Modo solo lectura del ADMIN: sin "Asignar", sin papelera, técnico como texto y menú reducido a "Copiar celda".
- El botón "Asignar" queda visible y deshabilitado hasta el modal de asignación (siguiente entrega).
- Compartidos: `ComboNavy` y `MultiSelect` avisan de apertura y cierre; literal `MSG_TELEFONO_MODIFICADO` y patrón de fecha de asignación únicos.
- Servidor: la carga diaria por técnico pasa del cliente al servidor (`GET /api/reparaciones/carga-tecnicos`, los dos alcances en una respuesta, día resuelto en Europe/Madrid, rol supertécnico o ADMIN).
- Diferencias aceptadas y comportamientos calcados: `docs/paridad/asignaciones.md`.

## [0.3.0] - 2026-09-21 — Formulario de reparación y campana

- Formulario de reparación como diálogo gobernado por la URL, en tres modos: nueva reparación y glass desde Pendientes ("Añadir reparación" / "Añadir glass") y edición desde Historial e IMEIs ("Editar", solo supertécnico).
- Filas por tipo de componente con filtro por modelo, SKU coloreado por stock, cantidad, "Reutilizado" y observación; "✓ Guardar fila" en dos clics.
- Solicitud de pieza desde la fila (sin stock y stock al límite), solicitudes ya guardadas con sus estados (pendiente, en camino, recibido, rechazada) y "Otras acciones".
- "Terminar asignación" y "Guardar cambios" en dos clics; en edición, previsión de stock, "Salir sin guardar" y aviso de modificación concurrente sin recarga automática.
- Borrador persistente por asignación, compatible con el del cliente de escritorio: autoguardado a los 2 s, volcado al cerrar y banda "✓ Borrador recuperado".
- Campana de notificaciones del supertécnico: contador de solicitudes pendientes, pulso de alertas de stock y panel con Solicitudes (rechazar, recuperar, quitar, "Rechazar todo") y Alertas; refresco cada 60 s sin parpadeo. Las acciones de Almacén quedan visibles y deshabilitadas hasta esa entrega.
- Compartidos: `ComboNavy`, avisos multilínea que devuelven el foco al cerrar, `renderConRouter` para tests con data router y consultas con `meta.silenciarError`.
- Servidor: el técnico de las escrituras del formulario se toma del token y la asignación debe ser propia; la edición de reparaciones y el ajuste de stock son del supertécnico; roles por método en las solicitudes de stock; la asignación pasa a chasis al usar o pedir una pieza `cha`; contrato con nullabilidad y respuestas tipadas para lo que la web consume.
- Diferencias aceptadas, correcciones deliberadas y comportamientos calcados: secciones del mismo nombre en `docs/paridad/formulario.md` y `docs/paridad/notificaciones.md`.
- Reintentos seguros: las escrituras del formulario llevan clave de idempotencia; reintentar tras un fallo no repite el trabajo ya registrado.

## [0.2.0] - 2026-09-16 — Taller técnico

- Pendientes del técnico: reparaciones, glass y pulidos (filtros, badges de estado, entrega a glass y llegada, papelera del supertécnico, completar pulidos en lote, CSV).
- Historial: reparaciones, glass y pulidos (filtros por rol, borrado con motivo, incidencias, editar modelo, CSV).
- IMEIs: maestro agrupado por IMEI (observación y cliente del teléfono) y detalle por IMEI.
- Columna lateral de Reparaciones por rol con contador de pendientes; entrada por rol.
- Refresco periódico (60 s, 5 s sin conexión) con etiqueta "Actualizado HH:mm".
- `DataTable` con anchos fijos (`colgroup`), selección, teclado y virtualización.
- Contrato OpenAPI con `required`/`nullable` explícitos (sin `Required<>` en el cliente).
- Servidor: `?tecnico=` verificado contra el token y `GET /api/reparaciones/pendientes/contadores`.
- Diferencias aceptadas respecto al JavaFX: las recoge la sección "Diferencias aceptadas" de cada ficha de paridad del taller (`docs/paridad/`).

## [0.1.0] - 2026-09-16 — Cimientos

Fecha del tag; la verificación de paridad contra producción y las capturas del JavaFX son del 2026-09-15 y el lote de cierre del 2026-09-16.

- Shell (barra superior, columna lateral, menú de usuario, banner de conexión, refresco al volver).
- Login y sesión (JWT, expiración, guard de rutas).
- API tipada desde OpenAPI (`npm run api:types`, snapshot `api/openapi.json`).
- Componentes compartidos (DataTable, MultiSelect, StatusBadge, ConfirmDialog, AlertaProvider).
- Módulo Clientes (CRUD con bloqueo optimista y menú contextual).
- CI.
- Dockerfile + `deploy/`.
- Smoke e2e con Playwright.
