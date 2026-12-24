---
title: "Herramientas"
sidebar_position: 12.5
---

La pestaña **Herramientas** reúne respuestas rápidas que no necesitan un diseño: cuánta pólvora negra necesita una carga de eyección, a qué velocidad pueden volar las aletas de un cohete, dónde aterriza, cómo se comparan los motores del catálogo y qué tamaño de paracaídas necesita. Sirven para un cohete que no has modelado o para una comprobación rápida en el campo. En un teléfono es **🧰 Herramientas** en la barra inferior. Elige una herramienta en la fila de pestañas de arriba. Cada una conserva sus datos y su último resultado al cambiar de herramienta o de pestaña, hasta que se recarga la página.

Todas las herramientas de aquí son estimaciones, y lo indican. Un cohete diseñado aquí obtiene mejores respuestas de su propia simulación.

## Carga de eyección {#ejection-charge}

La pólvora negra que presuriza una bahía de recuperación lo suficiente para separarla.

- **Bahía de recuperación.** El diámetro interior del fuselaje, la longitud libre de la bahía (de mampara a mampara, menos el acoplador) y la presión objetivo sobre el aire exterior. Empieza en 15 psi, donde suele empezar la práctica de los aficionados.
- **Pasadores de corte** (opcional). El número de pasadores y la resistencia al corte de uno, según el fabricante del pasador o tu propia prueba. Los pasadores de nailon varían según el tamaño, la marca y el lote, así que no hay un valor incorporado.

El resultado da la **pólvora negra** para la presión objetivo. Con pasadores, también da la **presión para cortar los pasadores** (su resistencia total repartida sobre el diámetro interior) y la pólvora que la alcanza, y avisa cuando la presión objetivo está por debajo, porque la bahía no se separaría.

La carga sale de la ley de los gases ideales para el gas de combustión de la pólvora FFFFg, lo que da un resultado cercano a la conocida regla de 0,006 × D² × L gramos a 15 psi, con D y L en pulgadas. No cuenta el calor que se pierde en el fuselaje, el gas que escapa por el acoplador, la pólvora que arde tarde ni el volumen que ocupa el equipo de recuperación. **Prueba en tierra cada carga antes de volarla**, y añade el margen que la prueba indique.

## Flameo de aletas {#fin-flutter}

La velocidad a la que una aleta empieza a flamear: una oscilación de torsión que crece hasta que la aleta se rompe. Compárala con lo rápido que va el vuelo.

- **Aleta.** La cuerda de raíz, la cuerda de punta (en blanco o 0 para una aleta en punta), la altura de la raíz a la punta y el espesor.
- **Material.** Elige el material de la aleta para un módulo de corte típico, o escribe uno medido o publicado; al escribir un valor el material pasa a **Personalizado**. Los valores de cada material son un punto de partida: el material real varía según el fabricante, el laminado y la veta, y una aleta impresa según el relleno y la dirección de impresión.
- **Punto más rápido del vuelo.** La velocidad máxima, normalmente al apagado del motor (la velocidad máxima de una simulación), y la altitud sobre la plataforma donde se alcanza, con la elevación del lugar. El aire más fino eleva la velocidad de flameo, así que dejar la altitud en blanco da la respuesta prudente.

El resultado da la **velocidad de flameo** y su número de Mach allí. Con una velocidad máxima introducida, también da el **margen**, la velocidad de flameo dividida entre la velocidad máxima:

- **Por debajo de 1**: el vuelo supera la velocidad de flameo de las aletas.
- **De 1 a 1,25**: por debajo, pero demasiado justo para una estimación tan aproximada.
- **1,25 o más**: por debajo, con holgura.

La velocidad sale de la nota técnica 4197 de NACA, la estimación que usan las calculadoras de flameo para aficionados. Trata la aleta como una placa plana de espesor uniforme empotrada en la raíz, así que no cuenta los bordes perfilados, los filetes, los laminados de punta a punta ni las pestañas que atraviesan el tubo, que hacen más rígida una aleta real. Toma el margen como uno que conservar, no como un límite al que acercarse.

## Estimador de aterrizaje {#landing-estimator}

Dónde baja un cohete a partir de un sitio de lanzamiento, una hora del pronóstico, un apogeo y unas velocidades de descenso. La simulación de un cohete diseñado vuela el vuelo completo, incluida la subida; consulta [dónde aterrizó](./views-and-analysis.md#where-it-landed) en la vista Aterrizaje.

### Introduce el vuelo {#enter-the-flight}

- **Sitio de lanzamiento.** Elige una [ubicación guardada](./running-a-simulation.md#saved-locations), escribe la latitud y la longitud, o usa **Ver en el mapa** para elegir el punto. Deja **Altitud del sitio** en blanco para usar la altura del modelo de terreno en el sitio.
- **Cuándo.** La fecha y la hora, en la hora local del sitio. Las fechas desde unos tres meses atrás hasta 15 días adelante usan el pronóstico, que tiene el viento a varias alturas. Las fechas anteriores, hasta 1940, usan el registro histórico de Open-Meteo, que solo tiene el viento cerca del suelo, así que todo el descenso deriva con ese viento y el resultado lo indica.
- **Vuelo.** El apogeo sobre la plataforma y luego la recuperación:
  - **Simple**: una sola velocidad de descenso desde el apogeo hasta el suelo.
  - **Doble**: la velocidad del piloto desde el apogeo hasta la altura a la que se abre el principal, y luego la velocidad del principal hasta el suelo. El principal tiene que abrirse por debajo del apogeo, y **Estimar aterrizaje** sigue desactivado hasta que así sea.

Pulsa **Estimar aterrizaje**. Antes pregunta e indica el límite, porque parte de los datos viene de un [servicio gratuito de uso limitado](./settings.md#altimetercloud-key). Los datos y el último resultado se mantienen al cambiar de pestaña, hasta que se recarga la página.

### Cómo funciona {#how-it-works}

El estimador obtiene el pronóstico de [Open-Meteo](./running-a-simulation.md#weather) para el sitio, mediante el servicio gratuito o [tu clave](./settings.md#open-meteo-key) si tienes una. El descenso empieza en el apogeo, justo encima de la plataforma, y cae a las velocidades que introdujiste. A cada altura deriva con el viento pronosticado allí, tomado entre los niveles de presión del pronóstico.

La subida no se modela: ni veleteo ni deriva en el ascenso. Las velocidades son las que escribes, no las calculadas a partir de un paracaídas.

**Terreno.** El estimador también obtiene las alturas del suelo en una zona alrededor de la deriva, hasta 30 km a cada lado de la plataforma, y termina el descenso donde se encuentra con el suelo. Un aterrizaje en un valle cae más tiempo y deriva más lejos; uno en una ladera se detiene antes. Si no se pueden obtener las alturas del suelo, el aterrizaje es sobre suelo llano a la altura de la plataforma, y el resultado lo indica.

**La zona de aterrizaje.** Además de la estimación principal, el estimador vuela muchos descensos más para ver cuánto puede moverse el aterrizaje. Donde el pronóstico por conjuntos de la NOAA cubre el sitio y la fecha, usa ese: 31 ejecuciones del modelo meteorológico, cada una una versión igual de probable del viento del día. Reparte **Vuelos** entre los vientos, cada uno con velocidades de descenso hasta un 10% hacia cada lado de la tuya, redondeando hacia arriba si no se reparten por igual. **Vuelos** es el mismo número guardado que en la vista de aterrizaje, y empieza en 124, 4 por viento. Luego dibuja líneas que contienen el 50%, el 70% y el 90% de los aterrizajes. El conjunto tiene una hora cada 3, así que usa la más cercana a la tuya, y el resultado dice cuál. Cubre Europa, Norteamérica, Australia y Nueva Zelanda, desde unos meses atrás hasta unos diez días por delante.

En otros sitios, o cuando no se puede obtener el conjunto, el estimador vuela 135 descensos con sus propias variaciones:

- cada hora del pronóstico desde dos antes hasta dos después de la elegida,
- la velocidad del viento un 20% hacia cada lado,
- la dirección del viento 15° hacia cada lado,
- las velocidades de descenso un 10% hacia cada lado.

La zona de aterrizaje es entonces la elipse 2σ alrededor de donde aterrizan. Es una dispersión, no una probabilidad. Una hora cerca del principio o del final del pronóstico tiene menos horas alrededor, así que vuela menos descensos.

**Aterrizajes por hora.** El estimador también vuela el descenso principal con el pronóstico de cada hora desde dos antes hasta dos después de la elegida, sin cambiar nada más, para mostrar qué cambia al lanzar antes o después.

**2D y 3D.** **2D** y **3D**, en la esquina del mapa, cambian entre el plano visto desde arriba y el descenso sobre el [paisaje](./views-and-analysis.md#landscape): las colinas alrededor del sitio, el descenso como una línea, una línea discontinua para el ascenso que supone recto desde la plataforma, marcadores en la plataforma y en el aterrizaje, y la misma zona, banderas de las horas y colores de los peligros. Arrastra para orbitar y usa la rueda para acercar. Al elegir **3D** se activan **Satélite** (salvo que ya hayas elegido una capa) y **Terreno**, y puedes volver a desactivar cualquiera de los dos. Aquí no hay cohete, reproducción ni flechas de viento; para eso, diseña el cohete y usa la vista [Aterrizaje](./views-and-analysis.md#where-it-landed).

El suelo 3D viene de datos de altura más finos que los de la estimación, así que la línea puede terminar un poco a un lado de la bandera de la hora elegida. Con las alturas dibujadas 2, 5 o 10 veces más altas puede terminar bastante lejos de ella. Los números de la estimación no cambian.

**Bajo los aterrizajes.** Después, el estimador consulta qué hay en el suelo donde puede aterrizar el cohete, y da la parte de los aterrizajes que cae sobre cada cosa: agua, carreteras, vías férreas, líneas eléctricas, árboles de 3 m o más, aerogeneradores (dentro del alcance del rotor) y terreno de más de 20° de pendiente. Los datos vienen de [AltimeterCloud](https://www.altimetercloud.com/), sobre un cuadrado de hasta 10 km alrededor de los aterrizajes. Es un servicio gratuito de uso limitado, y [tu propia clave gratuita](./settings.md#altimetercloud-key) aumenta el límite.

- No es una comprobación de seguridad. Los mapas pueden estar desactualizados o no incluir algo, así que mira el sitio tú mismo.
- Los mapas están hechos de celdas de unos 9 m, y una celda con algo de agua, carretera o línea cuenta entera, así que lo estrecho sale más alto de lo real.
- Un tipo del que el servicio no tiene datos completos aquí muestra **sin datos**, no cero.
- Cuando algunos aterrizajes quedan fuera del cuadrado, el resultado dice cuántos cubre.

El aterrizaje principal, marcado con un anillo, vuela con el pronóstico de Open-Meteo, y la zona con el conjunto de la NOAA. Cuando los dos discrepan tanto que el anillo queda fuera de la línea del 90%, el resultado lo dice: cuenta con ambos.

### Leer el resultado {#read-the-result}

El mapa se ve desde arriba, con la plataforma en el centro, el norte arriba y anillos de distancia como escala. Muestra la trayectoria del descenso, un anillo donde aterriza, un punto por cada descenso y la zona de aterrizaje alrededor. El aterrizaje de cada hora lleva su hora al lado, en blanco y con la hora elegida en azul, dentro de un contorno discontinuo de dos desviaciones estándar. **Zona de aterrizaje** y **Aterrizajes por hora**, debajo del mapa, muestran u ocultan cada cosa, y **Mostrar los peligros en el mapa** colorea el suelo según lo que hay, con los colores de la lista de peligros. Tus elecciones se recuerdan, y el mapa de la vista **Aterrizaje** las comparte. Los botones **Ninguno**, **Satélite** y **Callejero** eligen lo que se dibuja debajo, igual que en la [traza en tierra](./views-and-analysis.md#ground-track-after-a-simulation).

Al lado del mapa, o debajo en una pantalla más pequeña:

- **Aterriza en**: latitud y longitud.
- **Distancia** y **Rumbo desde la plataforma**.
- **Tiempo de descenso**: desde el apogeo hasta el suelo.
- **El 90% aterriza a menos de**: con el conjunto, la distancia desde el centro de los aterrizajes que contiene el 90% de ellos.
- **Zona de aterrizaje (2σ)**: sin él, el tamaño de la elipse. Con una dispersión muy pequeña no se dibuja.
- **Suelo en el aterrizaje**: la altura del suelo allí.
- **Fecha / hora**: la hora del pronóstico, en la zona horaria del sitio.
- **Hora**: el aterrizaje de cada hora, como distancia y rumbo desde la plataforma.
- **Bajo los aterrizajes**: la parte sobre cada peligro, y sobre cualquiera de ellos.

Debajo se muestran los créditos de Open-Meteo, de AltimeterCloud y de sus fuentes.

## Panel de motores {#motor-dashboard}

La misma tabla que **Panel de motores** en el menú: todos los motores del catálogo, para ordenar y filtrar, con **Comparar** y **Combinar** para dos o más motores seleccionados. [Motores](./motors.md) explica sus filtros. Aquí conserva sus filtros y su selección al cambiar de herramienta o de pestaña; la del menú empieza de cero cada vez que se abre.

### Estilos de escape {#exhaust-styles}

**Estilos de escape**, en la barra de título del panel, aquí y en el menú, muestra cómo dibuja la [trayectoria 3D](./features.md) la llama y el humo de cada motor, con una ficha por estilo: una vista previa animada, lo que representa el estilo y cada propelente del catálogo de motores que lo usa. **Volver a la lista** regresa a la tabla. El estilo se elige a partir del nombre del propelente tal como lo da el catálogo:

- **Humo oscuro**: Blackjack, Black Max, Dark Matter, Smoky Sam y similares.
- **Humo blanco**: White Lightning y los demás propelentes blancos.
- **Llama azul**, **Llama roja** y **Llama verde**: Blue Thunder, Redline, Mojave Green y los demás azules, rojos y verdes.
- **Rápido y limpio**: Warp 9, Vmax, Imax y otros propelentes rápidos.
- **Con chispas**: propelentes con sales metálicas como Skidmark y Metalstorm, que lanzan chispas.
- **Pólvora negra**: motores de pólvora negra, con una estela espesa y algunas chispas.
- **Híbrido**: una llama pálida y casi nada de humo.
- **Composite clásico**: la llama naranja para cualquier otro propelente, y para un motor cuyo propelente el catálogo no indica.

Un motor que el catálogo considera de chispas añade chispas al estilo que use. El detalle de cada motor muestra la misma vista previa y nombra su estilo, y en el panel ese nombre abre esta vista. Es una imagen, no una medición: el escape real varía con el motor, el tiempo y la luz.

## Dimensionado de paracaídas {#parachute-sizing}

El paracaídas que hace aterrizar un cohete a la velocidad de descenso elegida. Introduce lo que baja bajo el paracaídas (el cohete después de quemar el propulsante), el coeficiente de arrastre del paracaídas, y la altitud y la temperatura del sitio para la densidad del aire. Deja la temperatura en blanco para usar la atmósfera estándar a esa altitud. Añade un diámetro de paracaídas para ver a qué velocidad baja ese paracaídas.

El resultado da el diámetro para la banda del **principal** (15 a 20 ft/s) y la del **piloto** (50 a 75 ft/s), y para **tu propia velocidad de descenso** si introduces una. Cada uno se redondea hacia arriba a un centímetro o una pulgada entera, según la unidad en que se muestre, para que sea una medida que se pueda comprar o cortar y aterrice un poco más despacio que esa velocidad, nunca más rápido. Salen de la ecuación de descenso, la misma que usa el editor de paracaídas; consulta [dimensionar un paracaídas](./designing-a-rocket.md#sizing-a-parachute).

## Estudio fotográfico {#photo-studio}

Una foto del diseño, como la que toma el Photo Studio de OpenRocket de escritorio: el cohete con su [apariencia 3D](./designing-a-rocket.md#appearance), calcomanías incluidas, en una pose y ante un cielo, con su llama, humo y chispas. A diferencia de las otras herramientas, dibuja el diseño abierto, con los motores de la configuración de vuelo de la simulación activa.

Arrastra la imagen para girar la cámara alrededor del cohete, arrastra con el botón derecho o con Alt para mover el sol, y desplaza para acercar o alejar la cámara. **Guardar imagen** guarda un PNG al doble del tamaño mostrado, y **Copiar imagen** pone la misma imagen en el portapapeles (donde el navegador lo permite). El sol proyecta las sombras del cohete sobre sí mismo, las aletas sobre el tubo y el tubo sobre las aletas, como en el escritorio. **Restablecer** devuelve todos los ajustes a los predeterminados del escritorio. Los ajustes están en tres pestañas, como en el escritorio:

- **Orientación**: el **Cabeceo**, la **Guiñada** y el **Alabeo** del cohete, y el **Avance**, que lo desliza a lo largo; el **Azimut de vista**, la **Altura de vista**, la **Distancia de vista** y el **Campo de visión** de la cámara.
- **Entorno**: el color de la **Luz solar**, la **Intensidad de la luz**, la **Luz ambiente** (la que llega de todas partes a la vez), y el **Azimut de la luz** y la **Altura de la luz** del sol. El **Fondo** es un **Color sólido** (baja su opacidad para un PNG transparente), un **Degradado** de un color superior a uno inferior, o una **Imagen de cielo**: las Montañas, la Pradera, los Días de tormenta, el Lago helado, la Órbita y Miramar del escritorio, cada una con su crédito bajo la imagen. Una imagen de cielo se descarga la primera vez que la eliges y se guarda para usarla sin conexión. **Cargar fondo…** pone una imagen tuya detrás del cohete en su lugar, recortada para llenar la vista, y **Quitar** vuelve al tipo de fondo elegido. Dura hasta que se recarga la página y no se guarda en el diseño ni en el `.ork`, porque el escritorio no tiene ese fondo.
- **Efectos**: **Humo**, **Llama** y **Chispas** en la tobera de cada motor, con sus colores, la opacidad del humo, la proporción de la llama y la concentración y el peso de las chispas, todo con el tamaño de la **Escala del escape**. Están desactivados si la configuración de vuelo no tiene motores. El **Desenfoque de movimiento** difumina el cohete a lo largo, como si pasara volando, y deja el cielo nítido.

Los ajustes se guardan en este navegador, no en el diseño, así que todos los diseños se fotografían igual hasta que los cambies. Un `.ork` que contiene los ajustes del Photo Studio del escritorio los conserva intactos al volver a guardarlo. El encuadre, la pose, la luz y el fondo siguen los ajustes y las fórmulas del escritorio. El sombreado es el aspecto 3D de esta aplicación y no el del renderizador del escritorio, y la llama, el humo y las chispas se dibujan a la manera de esta aplicación con los tamaños que piden los ajustes, así que las dos fotos coinciden en encuadre, pose, luz y fondo, pero no píxel a píxel.
