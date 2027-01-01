---
title: "Primeros pasos"
sidebar_position: 5
---

## Qué puedes hacer {#what-you-can-do}

- **Diseñar un cohete** a partir de componentes y ver cómo su CG, CP y estabilidad se actualizan mientras editas, en 2D, en 3D y en una vista aerodinámica. Consulta [Diseñar un cohete](./designing-a-rocket.md).
- **Elegir motores** entre unas 1.150 curvas de empuje reales, compararlos en el Panel de motores o dejar que la guía de motores vuele un grupo de candidatos y los ordene. Consulta [Motores](./motors.md).
- **Simular vuelos** con el motor de cálculo de OpenRocket, o con Astra _(beta)_, el propio de AstraRocket, y su modelo MMRocket, con el tiempo previsto, el viento en altura y lugares de lanzamiento guardados. Consulta [Ejecutar una simulación](./running-a-simulation.md).
- **Leer los resultados**: gráficas de vuelo, una traza en tierra sobre imágenes de satélite, una trayectoria 3D que puedes reproducir y grabar en vídeo, la zona de aterrizaje y una ficha de vuelo para imprimir. Consulta [Vistas y análisis](./views-and-analysis.md).
- **Optimizar un diseño** para el apogeo, la velocidad, la estabilidad o la distancia de aterrizaje, y representar variables de vuelo propias. Consulta [Optimización del cohete](./optimization.md) y [Expresiones personalizadas](./custom-expressions.md).
- **Volar un cohete que no has diseñado** en la pestaña **Banco**, a partir de su tamaño, masa, CG y aletas. Consulta [Banco](./benchtop.md).
- **Responder preguntas rápidas sin diseño**: carga de eyección, flameo de aletas, estimación del aterrizaje, tamaño del paracaídas y el Estudio fotográfico, en la pestaña **Herramientas**. Consulta [Herramientas](./tools.md).
- **Abrir y guardar archivos**: `.ork` de OpenRocket y `.rkt` de RockSim en ambos sentidos, además de RASAero II, un informe de diseño en PDF con plantillas de aletas, archivos para impresión 3D, CSV y KML. Consulta [Archivos y exportaciones](./files-and-exports.md).
- **Trabajar en cualquier sitio**: en un teléfono o un ordenador, sin conexión después de la primera visita, en diez idiomas y sin cuenta. Consulta [Sin conexión e instalación](./offline-and-installing.md).

Todo lo demás está en la página de **[Características](./features.md)**.

## Abre la aplicación {#open-the-app}

AstraRocket se ejecuta en tu navegador: **no hay nada que instalar**. Abre **[https://astrarocket.github.io/simulator/](https://astrarocket.github.io/simulator/)** y ya está. Funciona en ordenador y en móvil; solo necesitas un navegador moderno (Chrome, Firefox, Safari, Edge).

Tras esa primera visita sigue funcionando **sin conexión**, así que puedes diseñar y simular en el campo de vuelo aunque no haya cobertura, y tu navegador te ofrecerá **instalarla** junto a tus demás aplicaciones: consulta **[Sin conexión e instalación](./offline-and-installing.md)**.

> **Tu trabajo se queda en este dispositivo.** La app no tiene cuentas y no sincroniza. Para trabajar en otro ordenador o en tu teléfono, y para tener una copia de seguridad, guarda tus diseños en una carpeta de Google Drive, OneDrive, Dropbox o iCloud Drive: consulta **[Sincronizar tu trabajo](./syncing-your-work.md)**.

Al abrirla verás una breve pantalla de inicio mientras se carga el motor de física, y después un cohete de ejemplo. La cabecera muestra una pequeña insignia **`WASM`** o **`JS`** que indica qué versión del núcleo de simulación se ha cargado (WebAssembly es la rápida por defecto; JavaScript es la alternativa). Si has cambiado al motor propio de AstraRocket, todavía en beta, en **[Ajustes ▸ Simulación ▸ Motor de cálculo](./settings.md#engine)**, la insignia dice **`astra`**.

### Qué necesita tu navegador {#browser-requirements}

| Navegador                               | Versión                                                     |
| --------------------------------------- | ----------------------------------------------------------- |
| Chrome, Edge                            | 111 o posterior; el motor WebAssembly rápido desde la 119   |
| Firefox                                 | 128 o posterior                                             |
| Safari (Mac, iPhone, iPad)              | 16.4 o posterior; el motor WebAssembly rápido desde la 18.2 |
| Opera, Brave, Samsung Internet, Vivaldi | según la versión de Chrome en la que se basan               |

En un iPhone o iPad todos los navegadores usan el motor de Safari, así que Chrome, Edge y Firefox siguen allí la fila de Safari según la versión de iOS.

Cada vez que la app arranca, comprueba el navegador. Si falta algo que necesita, abre en su lugar la página **Compatibilidad con navegadores**, que indica qué falta; **Try anyway** abre la app de todos modos, aunque partes de ella pueden no funcionar.

La comprobación también mide lo rápido que el dispositivo dibuja en 3D. Si el navegador no tiene WebGL, o dibuja menos de 30 fotogramas por segundo, se desactivan las vistas **3D** y **Ruta 3D** y el **Estudio fotográfico**: sus botones aparecen en gris y, al pasar el ratón por encima, explican el motivo. Todo lo demás funciona como siempre, incluidas las vistas 2D y todos los datos del vuelo.

El resultado se guarda en el navegador, así que la comprobación se hace una vez y no en cada arranque. Se repite tras una actualización del navegador o un cambio del controlador gráfico.

Para ver el informe completo, abre menú → **Compatibilidad con navegadores**. La página está en inglés. Muestra una puntuación sobre 100, lo que admite este navegador, la tarjeta gráfica y su controlador, y lo rápido que el dispositivo dibuja en 3D y hace los cálculos de vuelo. **Copy report** copia el informe como texto para un aviso de error, y **Check again** repite la comprobación. Su ajuste **3D views in AstraRocket** se impone a la prueba de velocidad: **Always on** mantiene el 3D en un dispositivo lento, **Always off** lo desactiva y **Automatic** sigue la prueba. El cambio se aplica la próxima vez que arranca la app.

## La disposición {#the-layout}

En un ordenador el banco de trabajo son seis **pestañas**, en la barra superior junto al nombre de la aplicación. Cada una organiza la ventana como su propia tarea necesita, en vez de compartir todas una única cuadrícula fija:

- **Diseño.** El árbol de componentes a la izquierda, la vista del cohete en el centro y el editor de la pieza seleccionada a la derecha. Esa tercera columna necesita una ventana de al menos 1536px de ancho, más de lo que tienen la mayoría de los portátiles; en una ventana más estrecha el editor se abre como un diálogo sobre el dibujo, con los mismos campos y las mismas unidades.
- **Configuraciones.** Las [configuraciones de vuelo](./flight-configurations.md) del diseño: qué motores vuelan, con qué retardos y con qué recuperación.
- **Simulaciones.** La tabla de ejecuciones a todo lo ancho, con el editor de la simulación seleccionada (nombre, la configuración que vuela, configuración de lanzamiento, opciones) a la derecha.
- **Resultados.** Las gráficas de vuelo, la traza en tierra y la trayectoria 3D en el centro, y los números de la ejecución a la derecha. Aparece en cuanto una simulación ha producido un resultado, y al terminar una ejecución te lleva directamente allí.
- **Banco.** [Vuela un cohete que no has diseñado](./benchtop.md), a partir de su tamaño, masa, CG, soporte del motor y aletas.
- **Herramientas.** [Respuestas rápidas que no necesitan un diseño](./tools.md): una carga de eyección, el flameo de aletas, una estimación del aterrizaje, el Panel de motores, el dimensionado de paracaídas y el Estudio fotográfico.

La **vista del cohete** del centro tiene una barra para cambiar de vista (2D · 3D · Aero en la pestaña Diseño; Resumen · Gráficos de vuelo · Ruta 3D · Traza en tierra · Aterrizaje · Entorno · Tarjeta de vuelo en la pestaña Resultados), interruptores para los marcadores **CG / CP** y la tarjeta rápida de **Datos**, y, en 2D, preajustes y calibres, con el zoom en la esquina del dibujo. Una franja de **Información** en la parte inferior muestra longitud, masa, CG, CP, estabilidad y más.

### Ajustar el tamaño de los paneles {#sizing-the-panes}

Puedes cambiar el tamaño de las columnas laterales. Arrastra el divisor entre una columna y la vista del cohete, o dale el foco del teclado y usa las flechas (Mayús para pasos mayores, Inicio y Fin para los extremos). Haz doble clic en un divisor para devolverlo a su sitio. Las tres columnas de la derecha comparten una misma anchura, así que ajustarla en cualquier pestaña la ajusta en todas, y ambas anchuras se recuerdan de una visita a otra.

El botón **⤢** del extremo derecho de la barra de la vista del cohete le da la ventana entera al dibujo: las dos columnas laterales y la franja Información se ocultan, lo que casi duplica el espacio disponible. Un fuselaje es de 15 a 25 veces más largo que ancho, así que ese espacio horizontal es el primero que se agota. Pulsa **Escape**, o el mismo botón, para recuperar los paneles.

En un **teléfono** las mismas áreas pasan a ser pestañas en la parte inferior, porque no hay sitio para mostrarlas una al lado de otra:

- **Cohete**: el aviso del diseño cargado y la franja Información.
- **Croquis**: la vista del cohete y su barra de herramientas (2D · 3D · Aero). Las vistas 2D y 3D se giran un cuarto de vuelta cuando sostienes el teléfono en vertical, para que el cohete recorra el lado largo de la pantalla en vez de quedar aplastado en su anchura; gira el teléfono y vuelven a su posición. Los diálogos también ocupan toda la pantalla allí.
- **Config.**: las configuraciones de vuelo.
- **Simular**: configuración de vuelo, configuración del lanzamiento, **Ejecutar** y el resumen de resultados.
- **Resultados**: las gráficas de vuelo, la trayectoria 3D y las demás vistas del vuelo, con los números de la ejecución (apogeo, salida del raíl o de la varilla, velocidad máxima, aterrizaje, alcance …) debajo. Aparece en cuanto una simulación ha producido un resultado, y al terminar una ejecución te lleva directamente allí.
- **Banco**: el mismo formulario de Banco que en un ordenador.
- **Herramientas**: las mismas herramientas que en un ordenador.

El panel de componentes es solo de escritorio, así que un teléfono no puede añadir, reordenar ni borrar piezas. Sí puede editar las que el diseño ya tiene: toca una pieza en la vista **Croquis** y su editor se abre como un diálogo. Tres cosas pertenecen al panel de componentes, así que no se ofrecen en un teléfono: **Piezas personalizadas**, porque una pieza guardada se aplica a través de un componente, **Materiales personalizados**, porque cambiar un material del diseño cambia sus piezas, y el **nombre y la configuración del cohete**, porque poner nombre a un diseño es parte de construirlo. Las tres también se ocultan mientras el dibujo está maximizado, junto con el panel.

La barra superior tiene **deshacer / rehacer**, un botón **☀** que cambia al tema **Luz de día (alto contraste)**, un selector de idioma (diez idiomas), una nota de cuándo se guardó tu cohete por última vez y el **menú de la aplicación**: Nuevo, Abrir… y Guardar como… (la biblioteca de diseños de la app), **Importar ▸ OpenRocket / RockSim / Ejemplos / Copia de seguridad** y **Exportar ▸ OpenRocket / RockSim / Impresión 3D (.3mf) / RASAero II / JSON / Copia de seguridad** para los archivos en disco, **Informe del cohete (PDF)**, **Panel de motores**, **Ubicaciones de lanzamiento**, **Piezas personalizadas**, **Materiales personalizados**, **Ajustes**, **Ayuda**, **Seguridad**, **[Informar de un error](faq.md#how-do-i-report-a-bug-or-request-a-feature)**, **Privacidad**, **[Compatibilidad con navegadores](#browser-requirements)**, **Buscar actualizaciones** y **Acerca de**.

**Ayuda** abre esta guía dentro de la aplicación en lugar de llevarte a un sitio web, y la guía completa se incluye con la aplicación, así que funciona en un campo de vuelo sin cobertura. Su tabla de contenido enumera todas las páginas y los apartados de la que estás leyendo, y el cuadro que hay encima de esa lista las busca todas a la vez: elige un resultado y la página se abre con tus palabras resaltadas.

## Tu primer cohete {#your-first-rocket}

1. **Empieza con el cohete por defecto**, o usa **Nuevo** (menú) para uno en blanco, o **Importa** un archivo `.ork` existente. También hay **[cohetes de ejemplo](#example-rockets)** incluidos, que son la forma más rápida de ver lo que puede hacer la aplicación.
2. **Edita los componentes** en el panel izquierdo: selecciona una pieza y ajusta sus dimensiones; la vista 2D y las estadísticas de estabilidad se actualizan en vivo. Consulta [Diseñar un cohete](./designing-a-rocket.md).
3. **Elige un motor** en la pestaña **Configuraciones**. Consulta [Motores](./motors.md).
4. **Define las condiciones de lanzamiento** y pulsa **Simular vuelo**. Consulta [Ejecutar una simulación](./running-a-simulation.md).
5. **Explora los resultados**: el apogeo y las demás fichas, además de las vistas de Gráficos de vuelo y Ruta 3D. Consulta [Vistas y análisis](./views-and-analysis.md).
6. Tu cohete **se guarda solo mientras trabajas**, y menú → **Abrir…** cambia entre cohetes guardados. Para conservar una copia en tu disco o abrirlo en OpenRocket de escritorio, usa menú → **Exportar → OpenRocket**. Consulta [Archivos y exportaciones](./files-and-exports.md).

## Cohetes de ejemplo {#example-rockets}

Menú → **Importar → Ejemplos** abre un selector con los dieciséis diseños de ejemplo que acompañan a OpenRocket de escritorio, traídos de la misma versión de OpenRocket con la que está construido el motor de esta aplicación. Entre todos cubren casi todo lo que la aplicación sabe hacer: clústeres de motores, cápsulas y aletas auxiliares, aletas tubulares, etapas en paralelo y en serie, doble apertura, una sección de carga útil que se separa y baja con su propio paracaídas, y un par de piezas imprimibles en 3D.

La misma lista es también la segunda pestaña de menú → **Abrir…**, junto a **Mis cohetes**, para cuando estás echando un vistazo en lugar de empezar algo.

Abrir uno se comporta igual que importar un `.ork`: obtienes tu propia copia sin guardar, así que puedes desmontar un ejemplo sin tocar el original. Si abres el mismo ejemplo una segunda vez, la aplicación pregunta si quieres sobrescribir la copia que ya tienes o conservar ambas, de modo que la biblioteca no se llena de cohetes con el mismo nombre. Los ejemplos forman parte de la aplicación, así que funcionan sin conexión como todo lo demás.

## Dónde viven tus datos {#where-your-data-lives}

Tus cohetes se guardan **en este navegador, en este dispositivo**, automáticamente mientras los editas, y menú → **Abrir…** los lista en **Mis cohetes**. No hay Guardar: **Guardar como…** guarda el diseño allí con el nombre que le des. Tus motores personalizados, tus piezas guardadas, tus materiales, tus lugares de lanzamiento guardados y tus [ajustes](./settings.md) también se guardan en el navegador. Exporta un `.ork` para conservar una copia en tu disco, llevarla a otro equipo o compartirla. No se sube nada a ningún sitio.

## Servicios en línea y tus propias claves {#online-services}

Diseñar y simular no necesitan ningún servicio en línea, cuenta ni clave. Algunos extras obtienen datos de servicios externos, y solo cuando los usas:

| Servicio           | Para qué sirve                                                                                                                                                        | Sin clave                                                                                                                            | Con tu propia clave                                                                        |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| **Esri**           | [Mapas de satélite y de calles](./running-a-simulation.md#the-map)                                                                                                    | Funciona. Una nota bajo los botones de capa del mapa sugiere añadir una clave.                                                       | [Una clave gratuita](./settings.md#esri-key): los mapas se usan con tu propia cuenta.      |
| **AltimeterCloud** | [La zona de aterrizaje](./views-and-analysis.md#where-it-landed) y los peligros que hay debajo, también en el [estimador de aterrizaje](./tools.md#landing-estimator) | Funciona, con un límite de unas 3 predicciones en 5 minutos. Para uso no comercial. Una nota bajo el botón sugiere añadir una clave. | [Una clave gratuita](./settings.md#altimetercloud-key): unas 10 predicciones en 5 minutos. |
| **Open-Meteo**     | [El tiempo](./running-a-simulation.md#weather), la búsqueda de lugares y el pronóstico del estimador de aterrizaje                                                    | Funciona, con límites diarios. Para uso no comercial.                                                                                | [Una clave de un plan de pago](./settings.md#open-meteo-key): su servicio de pago.         |

Introduce las claves en menú → **Ajustes** → **Lanzamiento**. Los enlaces de la última columna explican cómo conseguir cada una. Una clave solo se guarda en este navegador: nunca va en un diseño, un `.ork` ni una copia de seguridad, así que vuelve a introducirla en otro dispositivo.

Estas solicitudes llevan el lugar y, para el tiempo y los aterrizajes, la fecha. Nunca llevan tu diseño. El [terreno](./views-and-analysis.md#terrain) de la ruta 3D viene de otro servicio gratuito, que no usa clave.
