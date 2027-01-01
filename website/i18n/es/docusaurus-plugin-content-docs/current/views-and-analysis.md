---
title: "Vistas y análisis"
sidebar_position: 11
---

La barra de herramientas del panel central cambia entre vistas, y cada pestaña tiene las suyas. La pestaña **Diseño** tiene **2D**, **3D** y **Aero**. La pestaña **Resultados**, que aparece en cuanto una simulación ha producido un resultado, tiene **Resumen**, **Gráficos de vuelo**, **Ruta 3D**, **Traza en tierra**, **Aterrizaje**, **Entorno** y **Tarjeta de vuelo**.

En un teléfono las vistas de diseño viven en la pestaña **Croquis** y las de vuelo en **Resultados**, que aparece en cuanto una ejecución ha producido uno. La barra de herramientas de cada pestaña ofrece solo sus propias vistas. La barra gira junto con el dibujo, de modo que siempre queda en el lado largo de la pantalla. Consulta [Primeros pasos](./getting-started.md#the-layout).

## Esquema 2D {#2d-schematic}

Una vista lateral a escala del cohete con los marcadores de **CG** (▲) y **CP** (●) y el margen de estabilidad indicado.

- **Calibres**: **↔ Longitud** y **↕ Diámetro** en la barra son herramientas de medición que se arrastran. **Longitud** mide la distancia entre dos líneas verticales; **Diámetro** mide en transversal (diámetros y envergaduras). Las líneas se **ajustan** a los bordes de los componentes. Con el dibujo ampliado, la lectura de cada calibre sigue a la vista, y los tiradores de Diámetro pasan al borde izquierdo de la vista cuando la ojiva queda fuera.
- **Reglas**: un marco de medición alrededor del dibujo, con un **interruptor por lado** (arriba / abajo / izquierda / derecha) junto a los botones de CG/CP y **Datos**. Las reglas se mantienen al ampliar o desplazar: sus marcas siguen al dibujo y se afinan al acercar, así que una pieza ampliada se sigue pudiendo medir con ellas.
- **Cuadrícula**: dibuja líneas en las marcas de la regla detrás de la vista lateral, y sigue el zoom y el desplazamiento. Las exportaciones de imagen y SVG la omiten.
- **Zoom y desplazamiento**: **+**, **−** y **Ajustar** en la esquina inferior derecha del dibujo, o la rueda, para acercar. Con el dibujo ampliado, arrastra para desplazarte; **Ajustar** vuelve a mostrar el cohete entero. Los marcadores de CG / CP, sus etiquetas y los calibres mantienen su tamaño al ampliar. La vista trasera tiene el mismo bloque de zoom.
- **Giro**: con el encuadre ajustado, arrastrar el dibujo hacia los lados gira el cohete sobre su eje longitudinal, para ver los juegos de aletas de canto o de frente. El deslizador del borde izquierdo hace lo mismo con cualquier zoom.
- **Lateral / Trasera**: cambia entre el perfil lateral y una vista posterior (de frente); **Restablecer** recupera el encuadre por defecto.

## Ocultar piezas (2D y 3D) {#hiding-parts-2d-and-3d}

El botón del ojo en una fila del árbol de componentes oculta esa pieza y todo lo que contiene en la vista lateral, la vista trasera y el modelo 3D, para que puedas ver lo que hay detrás. Las piezas posteriores no se mueven. **Mostrar todo**, bajo el árbol, las devuelve todas.

Ocultar solo cambia la imagen: las piezas ocultas siguen contando en la masa, el CG, la aerodinámica y todos los datos de vuelo, y la trayectoria de vuelo 3D las sigue dibujando. Ocultar no se guarda con el diseño, y abrir otro diseño lo borra.

## Interruptores de vista (2D y 3D) {#view-toggles-2d-and-3d}

Dos botones de la barra controlan lo que se superpone en las vistas **2D** y **3D**:

- **CG / CP**: muestra u oculta los marcadores de **CG / CP / estabilidad** y sus etiquetas.
- **Datos**: muestra u oculta la tarjeta de vistazo rápido con **longitud · masa · CG · CP · estabilidad** en la esquina superior izquierda. Empieza desactivada, porque la [franja Información](#reading-the-stats-strip) bajo el dibujo muestra las mismas cifras; es útil en un teléfono, donde la franja está en la otra pestaña.

## Modelo 3D {#3d-model}

Un modelo 3D interactivo del cohete: órbita a su alrededor para inspeccionar la geometría desde cualquier ángulo. Arrastra para girarlo, usa la rueda para acercar y arrastra con Mayús o Ctrl (dos dedos en una pantalla táctil) para desplazarlo.

- **Arrastrar con el botón derecho** mueve la luz alrededor del modelo, como en OpenRocket de escritorio: en horizontal la lleva a izquierda y derecha tal como lo ves, y en vertical la sube y la baja. La iluminación gira con tu vista, así que el lado que tienes delante se ilumina igual mientras orbitas. Mientras arrastras, una pequeña esfera en la esquina inferior derecha se ilumina del mismo modo, con su lado brillante apuntando a la luz; una luz por detrás del cohete la deja oscura con un borde iluminado. Una luz baja y lateral muestra las uniones y los bordes de las aletas; una luz a lo largo de una pieza brillante muestra su reflejo.
- **⟲ Restablecer** reajusta la vista actual y devuelve la luz a su sitio.
- **Lateral** y **Trasera** llevan la cámara al perfil lateral o detrás del cohete, donde los clústeres y el número de aletas se ven como están realmente.
- **Sección** abre el fuselaje por el eje central para mostrar las piezas internas.
- **Figura** y **Acabado** son dos de los tipos de vista 3D de OpenRocket de escritorio. **Figura**, con la que se abre la vista, dibuja cada pieza con su color de figura y el fuselaje transparente, para que se vean las piezas interiores. **Acabado** dibuja cada pieza con su [apariencia 3D](./designing-a-rocket.md#appearance), opaca salvo que hayas bajado su opacidad. La trayectoria de vuelo 3D muestra siempre el cohete acabado.
- **⬇ SVG** guarda la vista actual como dibujo vectorial con los datos del diseño, encuadrado como encuadra una imagen **Ajustar el cohete al encuadre**. Cada cara visible se convierte en una forma de sombreado plano, así que el dibujo no tiene brillo ni sombreado suave, y **Sección** no se aplica. Un cohete típico da un archivo de alrededor de 1 MB.
- **📷 Imagen** guarda la vista actual como PNG o JPG con el ancho que elijas, con los datos del diseño. Gira antes el modelo hasta el ángulo que quieras. **Ajustar el cohete al encuadre**, activado por defecto, acerca la cámara para que el cohete llene la imagen; se mantiene el ángulo de visión.

## Aerodinámica (Aero) {#aerodynamics-aero}

Resistencia y estabilidad frente al número de Mach, para analizar el comportamiento a alta velocidad:

- **Cd vs Mach**: coeficiente de resistencia total en todo el rango de Mach. Aparece una segunda curva **Con empuje** solo si alguna etapa declara un diámetro de salida de tobera (el **Diámetro de salida de la tobera** de la etapa, la **Salida de tobera** propia de un motor desde el selector de motores, o en el modelo MMRocket la salida publicada de un motor). Es la única cifra de este panel que depende del motor (todo lo demás es geometría), así que la barra indica para qué motor se calculó: el que tenga cargado la simulación activa.
- **Desglose de resistencia**: contribuciones de fricción, presión y base, apiladas. Para el mismo desglose _por pieza_, consulta la pestaña **Por componente** de abajo.
- **CP vs Mach**: cómo se desplaza el centro de presión con la velocidad. Los botones de la esquina de la tarjeta eligen cómo se lee el eje: tu **unidad de longitud**, **% cuerpo** (un porcentaje de la longitud total del fuselaje, que es hasta dónde del cohete estás mirando) o **% longitud** (un porcentaje de la longitud _aerodinámica_, que es la cifra que da OpenRocket de escritorio). Los dos porcentajes difieren en cualquier diseño que lleve algo fuera de la envolvente aerodinámica: un botón de riel que sobresale, un cordón de choque, una masa de cola; por eso se ofrecen ambos en vez de elegir uno por ti. Una lectura sin longitud por la que dividir no se ofrece en absoluto.

Una fila de **condiciones de vuelo** define con qué se calcula todo el barrido:

- **Áng. ataque**: ángulo de ataque, en tu unidad de ángulo. En 0 el cohete vuela recto; al subirlo, el CP se desplaza.
- **Dir. viento**: la dirección del viento alrededor del eje de alabeo, en tu unidad de ángulo. **Peor** la fija en el ángulo donde el CP de este cohete queda más adelantado, es decir, donde es _menos_ estable: la pregunta de seguridad «¿es estable en cualquier orientación?». En un cohete simétrico de tres aletas el CP no depende de este ángulo y **Peor** devuelve 0; en un diseño de dos aletas o asimétrico importa mucho.
- **Vel. alabeo**: en tu unidad de velocidad de alabeo, revoluciones por segundo de forma predeterminada (se cambia en **Ajustes ▸ Unidades**). El _amortiguamiento_ de alabeo se opone a un alabeo existente, así que esa columna es cero hasta que defines uno.
- **Altitud**: la altitud a la que se calcula todo el barrido, en tu unidad de altitud. El aire a esa altura fija el número de Reynolds y con él la fricción; 0 es el nivel del mar.

Un conmutador **Gráficas / Por componente** elige qué muestra el panel: las tres curvas o las tablas de abajo. Las tablas informan para un único Mach: lo elige la retícula del cursor en la pestaña **Gráficas**, y también un deslizador que aparece en las dos pestañas y que solo se detiene en los Mach que el barrido calculó de verdad. Ambos comparten el mismo valor, así que al cambiar de pestaña aterrizas en el punto que estabas mirando.

**Llenar la ventana** y **Pantalla completa**, en la barra de herramientas junto a su **⤢**, extienden la vista por toda la ventana del navegador o toda la pantalla. Los dos botones pasan entonces dentro de la vista: pulsa otra vez el botón, o Escape, para volver. Las gráficas crecen para repartirse la altura. Las gráficas de vuelo, la ruta 3D, la traza en tierra, la vista de aterrizaje y la vista de entorno tienen los mismos dos botones en el mismo lugar. Un navegador sin pantalla completa para páginas, como el del iPhone, muestra solo el primero.

**Resistencia por componente** tabula la resistencia de cada pieza para ese Mach, dividida en **presión / base / fricción**: las mismas cifras que OpenRocket de escritorio muestra en _Component Analysis ▸ Drag characteristics_. Las filas se ordenan de mayor a menor y suman el total del cohete. Las celdas se **sombrean en proporción a su valor**, de modo que las piezas que más resistencia cuestan destacan sin tener que leer todos los números, con la escala debajo de la tabla. Hay dos estilos, que se cambian con los botones junto a la leyenda (o desde **Ajustes ▸ Colores**: es una sola preferencia, así que se define desde cualquiera de los dos sitios y se conserva): _Por magnitud_ (el predeterminado) es un solo color que se intensifica con el valor, escalado respecto al mayor de la tabla; _Por calor_ es el verde-rojo del escritorio en su propia escala fija de 0 a 1,5 Cd, con texto oscuro sobre celdas claras, para quien esté acostumbrado a leerlo allí. _Por calor_ sombrea solo esta tabla de resistencia: su escala es absoluta de Cd, y ni el CNα ni los coeficientes de alabeo están en ella, así que esas tablas quedan sin sombrear con esa opción (el escritorio colorea solo su pestaña de resistencia por el mismo motivo).

Una pieza que existe más de una vez (normalmente un juego de aletas) tiene además una columna **Por unidad** que indica `0,251 × 3`: la resistencia de una aleta y cuántas hay. La columna **Cd** es siempre el total de todas.

**Contribución a la estabilidad** es la tabla complementaria, y la que responde a _por qué el CP está donde está_: el **CNα** de cada pieza (su parte de la pendiente de fuerza normal del cohete) y su propio **CP**. El juego de aletas suele aportar la gran mayoría del CNα (eso es lo que mantiene el CP hacia atrás), mientras que el cono aporta un par de unidades que tiran de él hacia delante. El CP del cohete es la media de las filas ponderada por CNα. Las piezas que no generan fuerza normal, como un tubo recto, se omiten en vez de aparecer como ceros. Cada fila lleva además la **masa** de la pieza (una unidad y todas las unidades) y el CG del conjunto, de modo que las dos mitades de una cuestión de estabilidad quedan juntas. El CP se da de tres maneras: en tu **unidad de longitud**, como **CP (% cuerpo)** sobre la longitud total del fuselaje y como **CP (% longitud)** sobre la longitud aerodinámica, que son los mismos dos porcentajes que ofrece la gráfica de CP vs Mach. No hay que confundir ninguno de los dos con la columna **%** del extremo derecho, que es la parte del CNα del cohete que aporta la pieza, no una posición.

**Dinámica de alabeo** lista todos los juegos de aletas con sus coeficientes de **forzamiento** y **amortiguamiento** de alabeo. Ambos son cero en un cohete que ni está calado ni gira: esa es la respuesta correcta, no una tabla que falta. Da un **Ángulo de inclinación** a un juego de aletas y el forzamiento sube, lo que muestra el efecto del calaje. El amortiguamiento se opone a un alabeo existente, así que necesita el control **Vel. alabeo** de arriba.

**Mach máx.** define hasta dónde llega el barrido: **M1** (el valor por defecto; la mayoría de los cohetes de afición nunca llegan a supersónico, y un barrido más amplio aplasta la parte subsónica de la curva contra el borde izquierdo) o **M2 / M3 / M5** para uno que sí lo haga.

Puedes exportar estos datos como **CSV** (consulta [Archivos y exportaciones](./files-and-exports.md)).

## Gráficos de vuelo (tras una simulación) {#flight-after-a-simulation}

Las **gráficas de vuelo** tienen dos disposiciones, y los botones junto al título cambian entre ellas: **Combinado** pone todas las magnitudes en un solo gráfico y **Apilado** da a cada una el suyo. La disposición, y lo que muestra cada una, se recuerda para todos los diseños.

### Combinado: un gráfico, dos ejes {#combined-plot}

El gráfico combinado funciona como el de OpenRocket de escritorio. Se abre con **Movimiento vertical vs. tiempo**, y la lista de encima contiene los demás gráficos predefinidos del escritorio: ángulo de ataque y orientación, características de giro, coeficientes de arrastre frente al Mach, estabilidad, movimiento total, el paso de tiempo de la simulación, el perfil lateral del vuelo y la trayectoria en tierra. Si cambias una magnitud o su eje, la lista dice **Personalizado**. Se conserva un gráfico sin guardar: elige otro y **Personalizado** sigue en la lista para volver a él.

**Configurar gráfico** abre un panel junto al gráfico, o debajo en una pantalla estrecha, y cada cambio se ve al momento:

- **Eje X**: el tiempo, o cualquier variable que la simulación haya registrado.
- **Ejes Y**: una fila para cada magnitud, hasta 15. Cada una tiene su variable, su unidad, su color, su estilo de línea y su eje: **izquierdo**, **derecho** o **automático**. El automático usa la regla del escritorio, que llena la altura lo mejor posible, alinea los dos ceros y prefiere un solo eje cuando basta. **Añadir una magnitud…** añade una fila, **✕** quita una y **↺** devuelve a una línea su color automático.
- **Eventos de vuelo**: cuáles marcar, y si con **Líneas** verticales con el nombre arriba o con **Símbolos** sobre las curvas. Frente a algo que no sea el tiempo siempre son símbolos; pasa el cursor sobre uno para ver su nombre.

**Guardar gráfico como…**, arriba en el panel, guarda el gráfico con un nombre: sus magnitudes, ejes, colores, estilos de línea y eventos. Guárdalo en **Este navegador** para usarlo con todos los diseños, o en **Este diseño** para que viaje en el `.ork`. Guárdalo en los dos si quieres ambas cosas. Cada lugar es un grupo de la lista sobre el gráfico, en orden alfabético, y los predefinidos forman un tercero.

- **Guardar** actualiza el gráfico guardado cuando lo has cambiado. Al elegir otro, la aplicación pregunta antes si descartar los cambios.
- **Renombrar** y **Eliminar** actúan sobre el gráfico guardado que está en pantalla. Tras eliminarlo, el gráfico sigue en pantalla como **Personalizado**.
- Guardar un gráfico en el diseño es un paso que se puede deshacer, y nunca deja un vuelo desactualizado. OpenRocket de escritorio abre el archivo pero no tiene gráficos guardados: los elimina si guarda el archivo, así que conserva una copia en el navegador si trabajas con los dos.
- Un gráfico guardado en el navegador va en la **[copia de seguridad](./syncing-your-work.md)**. En un diseño que no tenga una de sus expresiones personalizadas, esa fila dice que el vuelo no la registró.
- Las unidades no forman parte del gráfico: cada una sigue tu propia elección. Tampoco **Mostrar eventos** ni **Mostrar puntos de datos**.

**Mostrar eventos** y **Mostrar puntos de datos** activan y desactivan esas marcas. Mueve el cursor sobre el gráfico para ver una retícula: la leyenda de debajo lee todas las líneas en ese instante, y una tarjeta lee la más cercana.

| Para                      | Haz esto                                                                                       |
| ------------------------- | ---------------------------------------------------------------------------------------------- |
| Ampliar un recuadro       | Arrastra sobre él. Un arrastre horizontal amplía solo el eje X; uno vertical, solo los ejes Y. |
| Ampliar y reducir         | La rueda, en el cursor; pellizca en pantallas táctiles; o **+** y **−**, en el centro          |
| Mover un gráfico ampliado | Arrastra con Mayús, con el botón central o con un dedo                                         |
| Volver a verlo entero     | Doble clic, o **⤢**                                                                            |
| Guardar una imagen        | **⬇ PNG**: el gráfico tal como está ampliado, con su título y su leyenda                       |
| Agrandarlo                | **Llenar la ventana** o **Pantalla completa**, en la barra de herramientas de arriba           |

Con varias etapas o varios modelos aerodinámicos a la vista, la línea de cada uno para cada magnitud tiene su propio color, y trazos cuando se acaban los colores. Un color que elijas se aplica a esa magnitud en todas las etapas, y los trazos distinguen las etapas. Las líneas van del lanzamiento al aterrizaje, así que la estabilidad, el CP y los coeficientes pueden dar saltos bajo el paracaídas, como en el escritorio: amplía la subida para leerlos.

### Apilado: una gráfica para cada magnitud {#stacked-charts}

Un panel de gráficas a lo largo del tiempo: altitud, velocidad, aceleración, Mach, empuje, resistencia, masa, estabilidad, CP, CG y ángulo de ataque, además de la **presión dinámica**, **q·α** (la presión dinámica por el ángulo de ataque, que es lo que sigue la carga lateral sobre aletas y acopladores), la **velocidad de alabeo** y **alabeo ÷ frecuencia de cabeceo**. Esta última divide la velocidad de alabeo por la frecuencia natural de cabeceo (`ωn`), ambas en rad/s, así que no tiene unidad. Una banda sombreada de 0,85 a 1,15 con una línea en 1 marca dónde el alabeo y el cabeceo pueden acoplarse ([resonancia alabeo–cabeceo](./glossary.md)), y una línea bajo la gráfica dice cuándo la velocidad de alabeo cruzó la frecuencia de cabeceo durante el vuelo hacia delante (hasta la primera apertura, o sin ella hasta el punto más alto, incluida una segunda subida después de un primer apogeo) y cuánto tiempo estuvo a ±15 % de ella. La gráfica queda en blanco en la guía de lanzamiento y donde el motor deja `ωn` en blanco (CP por delante del CG); tras el despliegue sigue hasta el aterrizaje, cuando el cohete cuelga del paracaídas y el cociente no dice nada del acoplamiento. En la simulación un cohete gira cuando sus aletas tienen ángulo de calado; sin él apenas gira, y la gráfica se queda cerca de cero. Los eventos del vuelo (fin de combustión, apogeo, apertura, aterrizaje) están marcados, lo que responde _cuándo_; la tabla **[Eventos de vuelo](./running-a-simulation.md#flight-events)** de la vista [Resumen](#summary) lee esos mismos eventos como una lista, cada uno con el estado del cohete en ese instante. Elige qué magnitudes se muestran desde la barra de fichas. **Añadir una magnitud…**, al final de la barra, añade una gráfica para cualquier otra cosa que la simulación haya registrado, con el nombre que le da OpenRocket de escritorio: posición al este y al norte, distancia lateral, latitud y longitud, velocidades de cabeceo y guiñada, el número de Reynolds, los coeficientes de resistencia y su reparto en fricción / presión / base, los coeficientes de momento, el viento, la temperatura, presión y densidad del aire, la masa del motor, el paso de tiempo y más. Una gráfica añadida recibe su propia ficha, que la cierra. **Expresiones personalizadas…**, también en la lista, abre el cuadro para [definir las tuyas](./custom-expressions.md). **Y frente a X…** traza una magnitud frente a otra en lugar de frente al tiempo: elige los ejes Y y X y pulsa **Añadir gráfica**, para el coeficiente de resistencia frente al Mach, el norte frente al este o cualquier otro par. Dos distancias (norte frente a este) se dibujan a la misma escala, de modo que la curva conserva su forma sobre el terreno. Pasa el cursor para obtener una retícula sincronizada y la lectura de valores en todas las gráficas, y amplía o desplaza el eje temporal (los botones +/−, arrastrando, o con Ctrl / pellizco). **Las magnitudes que elijas se recuerdan**: abre empuje y masa una vez y seguirán abiertas la próxima vez, en este diseño y en cualquier otro. **Velocidad frente a altitud** traza el ascenso y el descenso frente a la altitud en lugar del tiempo. Ni ella ni los pares que añadas se amplían con el eje temporal, y el instante de la retícula aparece como un punto sobre la curva. El **⤢** de la esquina de una gráfica la muestra sola a toda la altura del panel, y **⤡** devuelve las demás. **Llenar la ventana** y **Pantalla completa** funcionan aquí como en el gráfico combinado, y las gráficas crecen para repartirse la altura.

**Elegir qué vuelo**: si ejecutas una sola simulación, el título del panel es simplemente su nombre. Si ejecutas varias a la vez, el título se convierte en un **selector** con esas mismas: púlsalo y elige el vuelo que quieres leer. Se muestra un vuelo cada vez, y la elección se aplica a todas las vistas de resultados, así que al cambiar ves el mismo vuelo lo mires como lo mires.

Este selector es independiente de las casillas de la pestaña Simulaciones, que eligen qué vuela **Ejecutar**, no qué estás leyendo.

**Cohetes por etapas**: cuando un vuelo se separa en más de una etapa, aparece un **selector de etapas** sobre las gráficas. Cada etapa seleccionada se dibuja con su propia línea de color (el ascenso, descenso y aterrizaje propios de un propulsor agotado) compartiendo la escala de cada gráfica, y con la lectura al pasar el cursor y los marcadores de eventos cubriendo todas las etapas mostradas. A partir de cinco líneas, como con varias etapas en varios modelos aerodinámicos, los colores se repiten en otro tono y con trazos, y la leyenda sobre las gráficas muestra la línea de cada una. Deselecciona una etapa para centrarte en el resto.

## Resumen (tras una simulación) {#summary}

Las fichas de resultados del panel lateral a todo el ancho, y después la tabla **[Eventos de vuelo](./running-a-simulation.md#flight-events)**, con la velocidad de cada evento separada en vertical y horizontal y su distancia desde la plataforma. **Abrir el resumen completo**, bajo las fichas del panel lateral, lleva aquí. **⬇ CSV** y **⬇ PDF** lo guardan todo; consulta **[Guardar el resumen](./running-a-simulation.md#saving-the-summary)**.

## Traza en tierra (tras una simulación) {#ground-track-after-a-simulation}

El vuelo visto **desde arriba**: por dónde pasó el cohete sobre el terreno, sin tener en cuenta la altura. La trayectoria 3D muestra _cómo voló_; esta vista muestra _dónde cayó y a qué distancia de la rampa_.

El norte va arriba, la rampa está en el centro y ambos ejes comparten escala, así que el dibujo se lee como un mapa del campo en el que estás. Los **anillos de distancia** aportan la medida, etiquetados en tu unidad de distancia, y cada traza termina en un anillo sobre su punto de aterrizaje. Debajo, cada traza indica **a qué distancia** y **en qué rumbo** aterrizó respecto a la rampa.

**Llenar la ventana** y **Pantalla completa**, en la barra de herramientas, le dan al mapa toda la ventana del navegador o toda la pantalla. Los dos botones pasan entonces a la esquina superior derecha del mapa: pulsa otra vez el botón, o Escape, para volver.

La vista [Aterrizaje](#where-it-landed) también dibuja un mapa como este. [¿Traza en tierra o Aterrizaje?](#ground-track-or-landing) explica cuál usar.

Dibuja las mismas trazas que las gráficas de vuelo, así que un vuelo por etapas muestra el descenso propio de cada una: un propulsor agotado suele caer lejos del sostenedor.

Tras [Ejecutar todos los modelos](./running-a-simulation.md), cada modelo aerodinámico tiene su propia trayectoria, en los colores de empuje, inercia y descenso de la ruta 3D: con borde oscuro la del modelo propio de la simulación y con borde blanco la del otro. Los botones de modelo, junto a los de las vistas, muestran u ocultan cada una, y una tarjeta de **Aterrizaje** indica dónde aterriza cada uno, con sus coordenadas, distancia y rumbo.

### El terreno bajo la traza {#the-ground-under-the-track}

La traza puede dibujarse sobre **imágenes aéreas del campo desde el que volaste**, en las coordenadas con las que se simuló ese vuelo.

**Ninguno · Satélite · Callejero** en la esquina elige la capa. La primera vez empieza en **Ninguno**, y no se descarga nada hasta que pides el terreno: los anillos y los números son la medida y no dependen de las imágenes. Qué capa eliges se comparte con el [mapa del campo de lanzamiento](./running-a-simulation.md#the-map), y encender o apagar el terreno se mantiene entre esta vista, las de aterrizaje y la trayectoria 3D. Tu elección se guarda en este navegador, así que un terreno que dejaste encendido se dibuja, y se descarga, también la próxima vez.

El zoom sigue al vuelo: una deriva de 200 m se dibuja más cerca que una de 5 km. La vista nunca se acerca más de unos **100 m de lado**, por corto que sea el vuelo: con aire en calma el cohete aterriza a unos centímetros de la rampa, así que un aterrizaje sobre la rampa se lee como un punto sobre la rampa.

Las teselas son las mismas que usa el mapa del campo de lanzamiento y se guardan igual, así que un campo que consultaste en casa se sigue dibujando sin cobertura. Un lugar que nunca has visto se dibuja sin ellas, como el gráfico limpio, que sigue siendo una medida correcta: los anillos de distancia no dependen de la imagen. El crédito del proveedor aparece en la esquina siempre que se muestran imágenes, como exigen sus condiciones.

Las imágenes vienen de **Esri**. Funcionan sin clave, y una nota bajo los botones de capa sugiere añadir [tu propia clave gratuita de Esri](./settings.md#esri-key) hasta que lo hagas.

Para llevarte lo mismo fuera de la aplicación, la [exportación de trayectoria](./files-and-exports.md) lo escribe como KML o GPX para Google Earth, y el CSV del vuelo incluye columnas **Este** y **Norte** junto a la altitud.

### La región de deriva (un barrido de viento) {#the-drift-region-a-wind-sweep}

:::warning Experimental

Cada vuelo de un barrido pasa por el mismo núcleo que cualquier otra simulación, así que los aterrizajes individuales son tan buenos como lo son en general los resultados de vuelo de la aplicación. La **región dibujada a su alrededor no se ha contrastado con una recuperación real**.

Léelo como una ayuda para planificar: qué tamaño de campo necesita y, más o menos, en qué dirección habrá que caminar. No es una autorización de seguridad de campo, ni sustituye a las [comprobaciones de seguridad](./safety.md) ni a mirar el campo real.

:::

La traza anterior es dónde cae el cohete con el **único** conjunto de condiciones que escribiste. El viento del día del lanzamiento no se conoce con esa precisión, así que **Deriva**, arriba a la derecha, vuela una **rejilla** de velocidades y rumbos de viento y guarda dónde aterrizó cada vuelo.

Tú defines la rejilla: una velocidad de viento **desde** y **hasta**, cuántas **velocidades** recorrer, cuántos **rumbos** y qué **abanico** de rumbos cubrir (todo el compás, o un arco centrado en el viento que escribiste). Los dos recuentos se multiplican, así que el panel indica cuántos vuelos son antes de ejecutarlos. Vuelan sobre el mismo grupo de workers que usa un lote de simulaciones, varios a la vez, y la cuenta baja según aterrizan; **Cancelar** los detiene. Un barrido cancelado no dibuja nada, porque los vuelos que llegaron a terminar subestimarían la región, y el panel lo indica. Solo vuela una cosa a la vez: mientras corre un barrido, los botones de ejecutar, **Ejecutar desactualizadas**, la guía de motores, el optimizador, Banco y los aterrizajes por hora del pronóstico no están disponibles hasta que termine o lo canceles, y mientras vuela cualquiera de ellos, **Ejecutar barrido** tampoco lo está. El botón desactivado indica qué está volando. Si cambias el diseño o la simulación mientras corre, el barrido terminado se conserva y se marca como anterior a lo que ves en pantalla.

El resultado dibuja tres cosas en la vista en planta, con el color propio de cada etapa:

- La **envolvente sombreada**: la región exacta de las condiciones voladas. Nada del barrido aterrizó fuera de ella, y esta es la forma que hay que salir a mirar.
- La **elipse discontinua**: los mismos aterrizajes como un centro, dos ejes y un rumbo, a dos desviaciones típicas. Es la elipse de recuperación de siempre, la versión que cabe en una ficha de vuelo y que se compara entre diseños, motores y días. Con un barrido de todo el compás queda correctamente _dentro_ del anillo de aterrizajes y no alrededor.
- Un **punto por vuelo**, y una cruz en el aterrizaje medio. Donde se agolpan los puntos es donde cae el cohete la mayoría de los días que cubre el barrido.

La lectura bajo el gráfico añade la **banda de distancias** de cada etapa (el más cercano y el más lejano de sus aterrizajes barridos) junto a la distancia y el rumbo del vuelo que ya estabas leyendo.

Todo salvo el viento se mantiene tal y como lo tiene la simulación: el mismo diseño, motor, ignición, guía, emplazamiento y ajustes de ejecución, y una sola semilla de turbulencia para toda la rejilla. Así la dispersión viene solo del viento, y el mismo barrido ejecutado dos veces dibuja la misma región. La banda de velocidad está limitada por el mismo [límite del código de seguridad](./safety.md) que aplica el botón Ejecutar, así que un barrido nunca dibuja terreno al que la aplicación no volará.

Un barrido pertenece al vuelo sobre el que se construyó, y solo se guarda uno a la vez: elige otro vuelo y la región no se dibuja. Si después editas el diseño, el motor o las condiciones de lanzamiento, la región sigue en pantalla con un aviso de que es anterior a lo que se muestra: los aterrizajes siguen describiendo el cohete que los voló. **Borrar** la elimina. Nada de un barrido se guarda con el diseño.

## Ruta 3D (tras una simulación) {#3d-path-after-a-simulation}

La **trayectoria del vuelo en 3D**: el recorrido del cohete por el espacio, incluida la deriva por el viento.

**Llenar la ventana** y **Pantalla completa**, en la barra de herramientas, le dan a la vista toda la ventana del navegador o toda la pantalla. Entonces pasan junto a **⬇ Exportar**, arriba: pulsa otra vez el botón, o Escape, para volver. La repetición sigue, y un vídeo que se esté grabando conserva el tamaño con el que empezó, con franjas negras donde la nueva forma no lo llena.

El cohete la recorre con la **actitud que registró el motor de cálculo**, así que se inclina hacia el viento, muestra su ángulo de ataque y gira cuando sus aletas lo hacen girar. Cada **etapa que se separa** deja la pila y vuela su propia trayectoria hasta el suelo. En cuanto se abre un dispositivo de recuperación, la parte que cuelga de él oscila hasta quedar con la punta hacia arriba, algo que se dibuja y no se simula: el motor de cálculo deja de girar el cohete en ese punto. Un vuelo importado sin actitud registrada apunta a lo largo de su trayectoria.

Cada **motor** tiene su propia llama, en su propia tobera y con el [estilo de escape](./tools.md#exhaust-styles) de su propelente, más larga o más corta según sube y baja el empuje registrado. Cada **dispositivo de recuperación** se abre en su propio despliegue y sigue abierto hasta que aterriza su etapa. Un paracaídas tiene el diámetro, las cuerdas y el color de la pieza, y una cinta su tira; cómo se llenan, se inclinan y se balancean se dibuja, no se simula.

El **humo** sale de cada tobera y deriva con el viento que registró el vuelo, con una bocanada en cada carga de eyección y en cada separación de etapas en línea. La **rampa** tiene una varilla de la longitud del lanzamiento, inclinada como lo estaba el cohete al despegar. La **brújula** de arriba a la derecha gira con la cámara; su flecha apunta hacia donde sopla el viento en el lugar de la parte seguida, sobre la velocidad del viento. La **rejilla** tiene líneas cada metro, 10 m, 100 m y así sucesivamente, y las más finas aparecen al acercarte.

El **plano del suelo puede llevar las mismas imágenes aéreas**, colocadas en las coordenadas del campo de lanzamiento, de modo que la trayectoria se arquea sobre el campo real y no sobre una rejilla vacía. Los mismos botones **Ninguno · Satélite · Callejero** están arriba a la izquierda, empiezan en **Ninguno** y comparten su elección con la traza en tierra y con el mapa del campo de lanzamiento. La imagen cubre algo más allá de lo más lejos que llegó el cohete desde la rampa, no el plano entero, para que un vuelo de trescientos metros no descargue un kilómetro de paisaje a cada lado; la rejilla de referencia continúa más allá de su borde. Como allí, las imágenes vienen de **Esri**, y la nota bajo los botones desaparece cuando añades [tu propia clave gratuita de Esri](./settings.md#esri-key).

### Terreno {#terrain}

El motor de simulación vuela cada vuelo sobre un suelo llano a la altura de la rampa. **Terreno**, bajo los botones de capa, da al suelo su forma real y hace aterrizar el vuelo dibujado sobre él. Empieza desactivado, y no se descarga nada hasta que lo activas.

- **El suelo**: la imagen se extiende sobre colinas y valles, con las laderas que no miran a la luz más oscuras; con la capa en **Ninguno** se dibuja el suelo desnudo. Las colinas ocultan la trayectoria que queda detrás. El suelo cubre la misma zona que la imagen.
- **Aterrizaje en terreno más alto**: el descenso termina donde toca el terreno por primera vez. Todo lo dibujado es el vuelo del motor, solo que más corto.
- **Aterrizaje en terreno más bajo**: el motor se detiene a la altura de la rampa, así que el descenso continúa desde ahí con su última velocidad de descenso y deriva hasta llegar al suelo. Ese tramo es una estimación, no un resultado del motor, y se dibuja **discontinuo**.
- **El aterrizaje**: el anillo, el cohete en el suelo, la etiqueta de aterrizaje, su rótulo y su marca en la línea de tiempo pasan a donde termina la trayectoria dibujada.

Un panel bajo el botón da el aterrizaje de cada parte **en el terreno**, como distancia y rumbo desde la rampa, junto al aterrizaje propio de la **simulación** sobre suelo llano, y cuánto de la caída se estimó. Las tarjetas de resultados, la traza en tierra y las exportaciones mantienen los números de la simulación.

**1× · 2× · 5× · 10×** junto al botón dibuja el suelo esas veces más alto, para que se vean las pendientes suaves. La trayectoria dibujada aterriza sobre el suelo tal como se dibuja, así que termina antes sobre una colina exagerada y más tarde en un valle exagerado; los números del panel siempre vienen de las alturas reales, y el panel avisa cuando las alturas están exageradas.

Las alturas vienen de las [teselas de terreno de Mapzen en AWS Open Data](https://registry.opendata.aws/terrain-tiles/), hechas a partir de SRTM, USGS 3DEP, GMTED y otras fuentes, con unos 30 m entre puntos en Estados Unidos y unos 90 m en otros lugares. Un vuelo solo necesita unas pocas teselas; las solicitudes llevan las coordenadas de mapa de las teselas, que nombran la zona de lanzamiento, y nada más. Las teselas se conservan durante la sesión pero no para usarlas sin conexión, así que el terreno necesita conexión. Si no se pueden cargar, una nota abajo a la derecha dice por qué.

Un botón **⬇ Exportar** guarda la trayectoria para herramientas cartográficas como **KML (Google Earth)**, **Traza GPX** o **CSV de puntos**, con opciones sobre qué puntos y líneas incluir, y soporte para tus propias plantillas. Consulta [Archivos y exportaciones](./files-and-exports.md#exporting-the-flight-path-kml--gpx--csv).

### Reproducir el vuelo {#playing-the-flight-back}

La trayectoria 3D reproduce el vuelo en lugar de solo dibujarlo. **▶** (**Reproducir vuelo**) inicia una cuenta atrás (5, 4, 3, 2, 1) y despega; volver a pulsar durante la cuenta atrás la cancela, y durante el vuelo lo pausa. Arrastra la **línea de tiempo** para ir a cualquier instante y elige una **velocidad** de ⅒× a 16×. 1× es tiempo real.

Junto al botón de reproducir, **⟲** (**Reiniciar al lanzamiento**) detiene la reproducción y vuelve al despegue, y **⟳** (**Repetir reproducción**) vuelve a empezar el vuelo cada vez que termina. Las marcas sobre la línea de tiempo son los eventos del vuelo; **Ir al evento** los lista y salta directamente a uno. La trayectoria que queda por recorrer se dibuja tenue.

Cada uno de esos eventos se etiqueta también en la trayectoria donde ocurrió, en cuanto el vuelo llega a él: despegue, fin de combustión, separación, apogeo, cada despliegue de recuperación y cada aterrizaje, sobre la traza de la parte a la que le ocurrió. Los eventos en el mismo punto, como un piloto que se abre en el apogeo, comparten una etiqueta. Cada etiqueta queda un poco hacia un lado de la trayectoria, en el exterior del vuelo, para no tapar la línea; se mueve para seguir ahí cuando giras la cámara. **Etiquetas** (**Etiquetas de eventos**) activa y desactiva las etiquetas; tu elección se guarda, y también está en **[Ajustes ▸ Reproducción](./settings.md#playback)**.

Cuando las etapas se separan, un menú elige **qué parte seguir**: las cámaras y las lecturas de altitud y velocidad van con ella.

### Grabar un vídeo {#flight-video}

**⏺** (**Grabar vídeo**) guarda la reproducción como archivo de vídeo. Vuelve al despegue, reproduce el vuelo entero sin la cuenta atrás y guarda el vídeo cuando termina la reproducción. El botón se pone rojo mientras graba. La altitud, la velocidad y el tiempo se dibujan arriba a la izquierda, y los colores de fase y la brújula del viento arriba a la derecha, con la brújula girando con la cámara igual que en pantalla. Cada evento marcado en la línea de tiempo (despegue, fin de combustión, separación, apogeo, despliegue, aterrizaje) aparece como un rótulo abajo cuando ocurre, con la altura en los que no son en el suelo, y una barra a lo largo del borde inferior muestra el avance del vuelo con una marca en cada evento. Un rótulo se mantiene los mismos pocos segundos de vídeo a cualquier velocidad de reproducción. Pausar, arrastrar la línea de tiempo, reiniciar o **⏹** terminan la grabación antes de tiempo y guardan lo grabado. Grabar desactiva **Repetir reproducción**, ya que un vuelo en bucle nunca termina.

El vídeo es lo que muestra la vista 3D al tamaño que tiene en pantalla, así que una ventana más grande da un vídeo más nítido. La cámara, la velocidad y los efectos los fijas tú antes de empezar, y la cámara se puede mover mientras graba. Los navegadores que pueden escribir MP4 guardan MP4; los demás guardan WebM. El botón se oculta en un navegador que no puede grabar vídeo.

La grabación se guarda como un **zip** con el vídeo y cuatro archivos de marcadores, todos con el mismo nombre, para que un editor de vídeo pueda guiarse por los eventos del vuelo. Cada evento se sitúa donde cayó en el vídeo, así que cambiar la velocidad o saltar a un evento mientras grabas los mantiene en su sitio; los eventos que se saltan quedan fuera.

| Archivo          | Para qué sirve                | Cómo usarlo                                                                                                                                                 |
| ---------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.mp4` o `.webm` | El vídeo                      |                                                                                                                                                             |
| `.srt`           | Subtítulos, uno por evento    | Impórtalo en cualquier editor (Premiere, Resolve, Final Cut, Shotcut, CapCut); queda en su propia pista en los eventos.                                     |
| `.edl`           | Marcadores de DaVinci Resolve | Pon el vídeo en una línea de tiempo que empiece en 01:00:00:00 (el valor por defecto de Resolve) y luego **Timeline ▸ Import ▸ Timeline Markers from EDL**. |
| `.fcpxml`        | Proyecto de Final Cut Pro     | **File ▸ Import ▸ XML** en Final Cut Pro o Resolve: el vídeo en una línea de tiempo con un marcador en cada evento. Guárdalo junto al vídeo.                |
| `.chapters.txt`  | Capítulos de YouTube          | Pégalo en la descripción del vídeo. YouTube quiere que cada capítulo dure al menos 10 segundos, así que los eventos más juntos comparten uno.               |

Final Cut Pro no puede abrir WebM, y el soporte de Resolve varía, así que graba en un navegador que escriba MP4 (Chrome, Edge o Safari) cuando el vídeo vaya a un editor.

El vídeo no lleva sonido: los [avisos por voz](#flight-voice) suenan por tus altavoces, pero no se graban.

### Avisos por voz {#flight-voice}

**🔇** (**Avisos por voz**) lee el vuelo en voz alta mientras se reproduce: la cuenta atrás y luego cada evento cuando el vuelo lo alcanza, con las mismas palabras que los rótulos del vídeo y las unidades dichas completas (**Apogeo, 275 metros**). Habla en el idioma de la aplicación, con una voz instalada en tu dispositivo. Empieza apagado y tu elección se guarda; también está en **[Ajustes ▸ Reproducción](./settings.md#playback)**. El botón se oculta en un navegador que no puede hablar.

Mientras está encendido (**🔊**), una lista a su lado elige la **Voz**: las voces que tu dispositivo tiene para el idioma de la aplicación, con **Voz predeterminada** primero. Qué voces hay depende del sistema y del navegador; Windows, macOS y Android añaden las suyas, y Chrome y Edge añaden voces en línea que necesitan conexión. Una voz elegida en otro dispositivo, o para otro idioma, pasa a una del idioma actual.

Saltar a un evento o arrastrar la línea de tiempo más allá de uno no lo lee; solo lo hace reproducirlo. A velocidades altas, los eventos muy seguidos se encolan y se oyen tarde.

### Efectos {#flight-effects}

**✨** (**Efectos**) activa las partes de la vista que se dibujan por estética. El motor de cálculo no las calcula, y no cambian ninguna trayectoria, tiempo ni valor. Empieza activado y tu elección se guarda; también está en **[Ajustes ▸ Reproducción](./settings.md#playback)**.

- Un **dispositivo de recuperación abre el fuselaje** al desplegarse, y las secciones cuelgan del **cordón de choque** del diseño, con la longitud que le da el diseño, o la longitud del cohete si el diseño no le da ninguna. La vista deduce qué unión se abre: la de la parte delantera del compartimento del dispositivo, o la trasera si la delantera está cerrada por un mamparo, un anillo o un tubo interior. Lo que se separa es un acoplador que cruza una unión, o un hombro en ella; los tubos que solo se tocan por sus extremos se consideran pegados, salvo que no se abra nada más. Donde podría abrirse cualquiera de los dos extremos, decide un objeto Pasadores de corte en el tubo, como en **[Carga de eyección](./tools.md#ejection-charge)**, y sin ninguno se abre el delantero. Con despliegue dual, el piloto separa el cohete por el medio y el principal suelta la ojiva. Cada copia de un propulsor lateral o una góndola se abre por su cuenta. El ajuste **[Abre por](./designing-a-rocket.md#opens-at)** de un dispositivo tiene prioridad sobre todo esto.
- El **chorro** se extiende sobre la rampa, una carga de eyección **destella** en la boca de su compartimento y la llama **ilumina** la cola y el suelo.
- Un **cono de vapor** se forma en torno a Mach 1. Que se forme uno real depende del aire.
- Una etapa que el motor de cálculo da como **en volteo** gira de punta a cola. En el [modelo MMRocket](./settings.md#flight-model) un cohete que se mantiene de punta no se da como en volteo, y baja apuntando a lo largo de su trayectoria.
- Lo que aterriza **queda tumbado** a favor del viento, cada sección por su lado, bajo su vela caída, en una nube de **polvo**. Los propulsores laterales comparten una trayectoria registrada, así que se dibujan separados entre sí en cuanto se abren sus dispositivos.

Con los efectos desactivados, un dispositivo de recuperación cuelga de la punta de la ojiva y desaparece al aterrizar, y todo se queda en la actitud en que lo dejó el motor de cálculo.

### Cámaras {#cameras}

- **Vista general** encuadra el vuelo entero, con el cohete dibujado lo bastante grande para verlo. Arrastra para orbitar y usa la rueda para acercar.
- **Paisaje** mira el entorno de la rampa, a kilómetros a la redonda, y activa el mapa y el terreno para mostrarlo. Consulta [más abajo](#landscape).
- **Seguir** mantiene la cámara sobre el cohete. Arrastra y usa la rueda como en la vista general.
- **Rampa** observa a la altura de la cabeza junto a la rampa, con un objetivo que se cierra a medida que sube el cohete para mantenerlo del tamaño que tenía al despegar. Usa la rueda para acercar el objetivo.
- **Persecución** va detrás del cohete en su dirección de avance.
- **A bordo** mira hacia atrás por el costado del cohete, girando con él.
- **Director** elige la cámara por ti y corta entre ellas: Rampa para el despegue, Persecución durante la combustión y luego Seguir durante el apogeo y la bajada. Cuando la parte que sigue aterriza a menos de 150 m de la rampa, los últimos 4 segundos del descenso se ven desde la rampa, y el aterrizaje en sí de cerca. Los cortes salen de los eventos registrados del vuelo, así que caen en los mismos momentos cada vez.

Todas las cámaras salvo la vista general y el paisaje dibujan el cohete a su **tamaño real** frente a su trayectoria. Cuando eso lo deja demasiado pequeño para verlo, un anillo marca dónde está. Seguir y Persecución se alejan cuando se abre un dispositivo de recuperación, para mantenerlo a la vista. **⊙** (**Restablecer la cámara**) devuelve la cámara actual a su encuadre inicial. Si tu sistema pide movimiento reducido, la cámara corta entre vistas en lugar de moverse.

### El paisaje alrededor del vuelo {#landscape}

Todas las cámaras pueden mostrar el vuelo en su entorno. Con **Satélite**, **Callejero** o **Terreno** activado, el suelo llega al menos a 6 km a cada lado de la rampa, con más detalle cerca de ella. Con **Ninguno** y sin terreno es una rejilla sin más y no se descarga nada. El lanzamiento necesita una latitud y una longitud. Las cámaras se mantienen por encima de las colinas, pero una colina puede interponerse entre la cámara y el cohete, como pasaría en el campo.

La cámara **Paisaje** lo mira todo desde el sur. Al elegirla se activan **Satélite** (salvo que ya hayas elegido una capa) y **Terreno**, y puedes volver a desactivar cualquiera de los dos. Arrastra para orbitar y usa la rueda para acercar. Unos marcadores señalan la rampa y cada aterrizaje, del mismo tamaño a cualquier distancia.

Estos interruptores funcionan con todas las cámaras:

- **Flechas de viento**, desactivadas hasta que las actives, muestran el viento de las condiciones de lanzamiento: cerca del suelo en un color, y a tres alturas hasta el apogeo en el otro, más largas donde sopla más fuerte. Cada altura tiene un solo viento en todas partes. Las colinas no lo desvían, así que las flechas no son un mapa del viento del valle. Tu elección se recuerda, y también está en **[Ajustes ▸ Reproducción](./settings.md#playback)**.
- **Aterrizajes por hora**, después de pulsar **Volar las horas alrededor de este pronóstico** en la vista **[Aterrizaje](#where-it-landed)**, pone una bandera con la hora donde aterriza cada una, con el contorno discontinuo alrededor.
- **Zona de aterrizaje y peligros** pinta en rosa las zonas del 50%, el 70% y el 90%, más intensas en el centro, con los aterrizajes volados como puntos blancos y los colores de los peligros en el suelo alrededor. Pulsa antes **Predecir la zona de aterrizaje** en la vista **[Aterrizaje](#where-it-landed)**. La lista da nombre a cada color e indica **sin datos** donde no se pudo obtener un peligro, para que un suelo sin color no se tome por un suelo despejado. Los peligros se obtienen para un cuadrado de hasta 10 km alrededor de los aterrizajes, y el suelo de fuera no se ha comprobado. Empieza activado, tu elección se recuerda, y también está en **[Ajustes ▸ Reproducción](./settings.md#playback)**.

El mapa suele necesitar entre 100 y 200 teselas de imágenes de Esri, y el terreno una o dos docenas más. Cambiar de cámara no vuelve a descargar nada.

En un teléfono, o donde la vista es estrecha, los paneles empiezan plegados para que se vea el vuelo. **Capas** abre las capas del mapa, el terreno, las flechas de viento, la zona de aterrizaje y los colores de la trayectoria, y **⋯**, en la barra de reproducción, abre el resto de sus controles. Toca cualquiera de los dos otra vez para plegarlo.

La velocidad con la que arranca una reproducción viene de **[Ajustes ▸ Reproducción](./settings.md#playback)**.

## Aterrizaje (tras una simulación) {#where-it-landed}

Dónde bajó cada etapa: su latitud y longitud, y su distancia y rumbo desde la plataforma. El lanzamiento necesita una latitud y una longitud.

**Vuelos**, encima de los dos botones, es cuántos vuelos hace cada uno, de 1 a 300. Empieza en 124 y tu elección se guarda en este navegador. Las horas los reparten entre las cinco horas, y la zona entre los vientos del conjunto que vuela. Si no se reparten por igual, cada hora o viento recibe el siguiente número entero, así que 124 vuelos en cinco horas son 25 por hora, 125 en total. Más vuelos tardan más, y todos se vuelan en este dispositivo.

Cuando las condiciones de lanzamiento vienen de un [pronóstico de Open-Meteo](./running-a-simulation.md#weather), **Volar las horas alrededor de este pronóstico** vuela este diseño de nuevo bajo el pronóstico de cada hora, desde dos antes hasta dos después. Cada hora recibe su parte de **Vuelos**, cada vuelo con distinta turbulencia, y su aterrizaje es el centro de esos vuelos. Todas las horas usan las mismas semillas aleatorias, así que solo cambia el tiempo entre una hora y otra. Usan el pronóstico tal como está ahora, que puede haber cambiado desde que se aplicó. Después, el mapa muestra la trayectoria del vuelo desde arriba y dónde aterrizó el vuelo de cada hora, con su hora al lado, en blanco y con la hora volada en azul. El contorno discontinuo alrededor de ellos es de dos desviaciones estándar: muestra cómo se mueve el aterrizaje de una hora a otra, no lo probable que es un lugar. Una tabla da el aterrizaje de cada hora.

Una hora cuyo viento o ángulo de lanzamiento supera el límite de seguridad no se vuela, igual que una ejecución, y su fila indica cuál. Cuando el resultado de la simulación está desactualizado, el botón se desactiva hasta que vuelvas a ejecutar la simulación, para que las horas se vuelen con el cohete y el sitio actuales. También se desactiva sin conexión a la red.

**Predecir la zona de aterrizaje** pregunta antes, porque sus datos vienen de [AltimeterCloud](https://www.altimetercloud.com/), un servicio gratuito de uso limitado: unas 3 predicciones en 5 minutos, o 10 con [tu propia clave gratuita](./settings.md#altimetercloud-key). Vuela este diseño, subida incluida, bajo cada viento del pronóstico por conjuntos de la NOAA: 31 ejecuciones del modelo meteorológico, cada una una versión igual de probable del día. Cada viento recibe su parte de **Vuelos**, cada vuelo con distinta turbulencia: con el valor inicial de 124, son 4 por viento. **Cancelar** los detiene. El mismo mapa dibuja entonces líneas que contienen el 50%, el 70% y el 90% de los aterrizajes, con un punto por vuelo. Con más de una etapa, elige de cuál mostrar los aterrizajes.

Las dos cosas responden a preguntas distintas. Las horas muestran qué cambia al volar antes o después con un mismo pronóstico; la zona muestra lo seguro que es el pronóstico a la hora que elegiste. Con ambas en el mapa, **Zona de aterrizaje** y **Aterrizajes por hora**, debajo de él, muestran u ocultan cada una, y tu elección se recuerda.

En una pantalla ancha, los controles están a la izquierda, el mapa en el centro y las horas y los peligros a la derecha. Con menos espacio, las horas y los peligros van debajo de los controles, y en una pantalla pequeña todo está en una sola columna que se desplaza.

**Llenar la ventana** y **Pantalla completa**, en la barra de herramientas, le dan a la vista toda la ventana del navegador o toda la pantalla, y el mapa, en 2D o 3D, crece para ajustarse. Los dos botones pasan entonces junto al título **Aterrizaje**: pulsa otra vez el botón, o Escape, para volver.

**2D** y **3D**, en la esquina del mapa, eligen cómo verlo. **3D** abre aquí la [ruta 3D](#landscape) con su cámara **Paisaje**, con las zonas, una bandera en el aterrizaje de cada hora y los colores de los peligros sobre el terreno, y todo lo demás que ofrece la ruta 3D: las otras cámaras, la reproducción, las **Flechas de viento**. Activa las imágenes de **Satélite** (salvo que ya hayas elegido una capa) y el **Terreno**. Tu elección se recuerda, junto con la capa del mapa y el terreno.

**Bajo los aterrizajes** da la parte de los aterrizajes que cae sobre agua, carreteras, vías férreas, líneas eléctricas, árboles, aerogeneradores y terreno empinado, como hace el [estimador de aterrizaje](./tools.md#landing-estimator), y con los mismos límites: no es una comprobación de seguridad.

- Solo cambian el viento y su turbulencia. El cohete, su motor y su recuperación son los mismos en todos los vuelos, así que la dispersión real es mayor.
- Los vuelos aterrizan en terreno llano a la altura de la rampa.
- El viento es el del conjunto en la más cercana de sus horas, de tres en tres, que el resultado nombra. La temperatura y la presión son las de la propia simulación.
- Los vientos por encima de los límites de seguridad no se vuelan, y el resultado dice cuántos son.
- El conjunto cubre Europa, Norteamérica, Australia y Nueva Zelanda, desde unos meses atrás hasta unos diez días por delante.

Sin un pronóstico, la vista explica cómo obtenerlo. Para un cohete no diseñado aquí, el [estimador de aterrizaje](./tools.md#landing-estimator) de la pestaña Herramientas da una estimación a partir de velocidades de descenso escritas.

### ¿Traza en tierra o Aterrizaje? {#ground-track-or-landing}

Las dos muestran el vuelo desde arriba, al mismo tamaño, con la rampa, la trayectoria y dónde cayó. Se diferencian en de dónde viene el viento.

|                | [Traza en tierra](#ground-track-after-a-simulation)                                | Aterrizaje                                                                           |
| -------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| **Úsala para** | ver la trayectoria y qué tamaño de campo necesita el cohete con vientos que eliges | ver dónde puede aterrizar el día del lanzamiento                                     |
| **Viento**     | un rango de velocidades y rumbos que fijas (**Deriva**)                            | el pronóstico: las horas alrededor de la tuya, y el conjunto de la NOAA para la zona |
| **Necesita**   | un vuelo; latitud y longitud solo para las imágenes                                | latitud y longitud, y el tiempo de un pronóstico para el mapa                        |
| **Conexión**   | ninguna, salvo para imágenes nuevas                                                | necesaria para volar las horas o predecir la zona                                    |
| **Etapas**     | todas a la vez                                                                     | una cada vez                                                                         |
| **Solo aquí**  | la región de deriva                                                                | coordenadas, aterrizajes por hora, zona de aterrizaje, peligros, **3D**              |

## Entorno (tras una simulación) {#environment-after-a-simulation}

El aire que realmente atravesó el vuelo, tal como lo registró el motor de cálculo en cada paso. El panel de lanzamiento muestra lo que introdujiste; esto muestra en qué se convirtió, incluida la atmósfera estándar cuando dejas en blanco la temperatura y la presión, un perfil de viento medido sobre el suelo convertido en alturas reales y un [pronóstico](./running-a-simulation.md#weather) cuando lo aplicas.

La fila superior da la latitud, la longitud y la altitud del sitio, la fecha y la hora cuando las condiciones vienen de un pronóstico, y el aire cuando se encendió el motor: temperatura, presión, densidad, velocidad del sonido, velocidad del viento y dirección del viento. El aire en calma no tiene dirección, así que se muestra un guion. Cuando las condiciones vienen de [Open-Meteo](./running-a-simulation.md#weather), sigue el crédito CC BY 4.0 de Open-Meteo, con una nota si se ha cambiado un valor o se ha movido el sitio después de aplicarlo.

Cuatro gráficas representan la **velocidad del viento**, la **dirección del viento**, la **temperatura del aire** y la **presión del aire** frente a la altura sobre la plataforma, desde el suelo hasta el apogeo. La subida es la línea brillante. La bajada es la tenue que queda debajo: un cohete bajo un paracaídas pasa por las mismas alturas durante un minuto o más mientras las ráfagas siguen cambiando, así que su viento es una nube densa y no una curva. La temperatura y la presión son las mismas en las dos pasadas, así que ahí las dos líneas se superponen. La línea de la dirección del viento se corta donde cruza el norte en lugar de atravesar la gráfica.

**Llenar la ventana** y **Pantalla completa**, en la barra de herramientas, le dan a la vista toda la ventana del navegador o toda la pantalla, y las cuatro gráficas crecen para repartírsela. Los dos botones pasan entonces a la esquina superior derecha: pulsa otra vez el botón, o Escape, para volver.

Las gráficas cubren solo las alturas que alcanzó el vuelo. Los valores usan tus unidades, y la densidad se muestra con cuatro cifras significativas para que se lea bien tanto en g/cm³ como en kg/m³.

## Tarjeta de vuelo (tras una simulación) {#flight-card}

Una tarjeta para la mesa del campo, rellenada a partir del vuelo que se muestra y de la configuración que vuela:

- **Piloto**: tu nombre y cada membresía, con su número y la certificación más alta que tienes en ella, desde [Ajustes ▸ Piloto](./settings.md#flyer). Lo que no esté guardado ahí queda como una línea para escribir, igual que la **Fecha** y, al final, la **Rampa** y el **RSO**.
- **Cohete**: longitud, diámetro, masa al despegue, CG, CP y estabilidad, y la **Certificación necesaria**. Sale del impulso total de todos los motores en la rampa, como clasifican NAR y Tripoli un clúster o un cohete por etapas: ninguna hasta G, Nivel 1 para H e I, Nivel 2 de J a L, Nivel 3 por encima. Cuando la certificación más alta guardada en Ajustes ▸ Piloto es inferior, la tarjeta lo indica.
- **Motores**: cada uno con su etapa, su soporte, su nombre completo, la cantidad, la clase y el retardo, o **Tapado**.
- **Vuelo previsto**: apogeo, tiempo hasta el apogeo, velocidad máxima y Mach, la velocidad al salir del riel con la longitud y el ángulo del riel, el viento, el mejor retardo y las velocidades de despliegue y de aterrizaje.
- **Recuperación**: cada dispositivo, su función y cuándo se abre en este vuelo, con el ajuste propio de la configuración donde lo tenga; después, las [cargas de recuperación](./designing-a-rocket.md#saving-charges) guardadas.

La masa, el CG y la estabilidad son los del diseño en vivo, que pesa la configuración que se está editando. Una simulación que vuela otra los omite y lo dice; hazla la simulación activa para rellenarlos.

**Imprimir**, o Ctrl+P con la tarjeta abierta, imprime solo la tarjeta, en negro sobre blanco, en tantas hojas como necesite. Termina con las mismas notas de **Antes de volar** que la pestaña Resultados: qué comprobar en el cohete que construiste, qué no tuvo nunca el modelo, tu código de seguridad y quién es responsable.

## Leer la franja Información {#reading-the-stats-strip}

La franja **Información** bajo el dibujo resume el diseño actual como una cuadrícula de fichas (se pliega con el galón de su cabecera):

- **Longitud**, **Diámetro máx.** y **Esbeltez** (longitud / diámetro).
- **Masa** y **CG**, cada uno mostrado **vacío / cargado** (en seco y con el motor) en una sola ficha.
- **CP** (centro de presión).
- **Masa (recuperación)**: la masa de descenso (masa cargada menos el propelente que se quema; en un cohete de más de una etapa, solo la de la etapa superior, sin los propulsores que suelta). Antes de cargar un motor el recuadro muestra un guion y _carga un motor_; es la masa que el paracaídas baja realmente. El recuadro indica **Masa (Recuperación, est.)** mientras esa cifra es la estimación propia de la aplicación a partir del diseño, y quita la marca cuando una simulación ha desplegado un dispositivo de recuperación y la masa del propio núcleo de simulación la ha sustituido.
- **Estabilidad**: en **calibres** (en la rampa) y como **% de la longitud**.
- **Coef. resistencia**: el coeficiente de resistencia en planeo (sin empuje) a Mach 0,3.
- **Pendiente fuerza normal**: CNα (por radián), la pendiente del coeficiente de fuerza normal de Barrowman a Mach 0,3.
- **Inercia de cabeceo (cargado)** e **Inercia de alabeo (cargado)**, los momentos de inercia en kg·m².

La ficha de estabilidad se colorea por franjas: de 1 a 6 calibres es estable; de 0,8 a 1 es marginal y por encima de 6 es sobreestable, ambas en el color de aviso; por debajo de 0,8 es inestable, en el color de peligro. El margen al salir del raíl de la pestaña Simulaciones usa las mismas franjas. Esas son las franjas iniciales; [Ajustes](./settings.md#safety-warnings) mueve cada borde. Muchos aficionados buscan entre 1 y 2 calibres.
