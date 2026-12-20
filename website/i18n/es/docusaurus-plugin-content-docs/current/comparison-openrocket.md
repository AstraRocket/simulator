---
title: "Comparación con OpenRocket"
sidebar_position: 18
---

import AppVersion from '@site/src/components/AppVersion';
import UpstreamPin from '@site/src/components/UpstreamPin';

:::info Sobre esta instantánea

Escrito el **2026-09-29** y revisado de nuevo el **2026-12-18**, comparando **AstraRocket <AppVersion />** (motor compilado a partir de OpenRocket <UpstreamPin />) con **OpenRocket de escritorio**: la versión **24.12**, la versión numerada actual, la beta de **26.11** (26.11.beta.01, 2026-11-18), y la línea de desarrollo `unstable` en la que se sitúa el commit fijado.

:::

## El motor de cálculo {#the-engine}

La aerodinámica, el cálculo de masa y CG, y la integración del vuelo son **el propio código de OpenRocket**, extraído del commit indicado arriba y compilado a WebAssembly y JavaScript. No son una reimplementación. Sus cifras estáticas se comprueban frente al mismo núcleo ejecutándose sobre una JVM y coinciden salvo por el redondeo de la última cifra, y sus vuelos coinciden con esa ejecución en la JVM dentro de una pequeña tolerancia. Para el mismo diseño, el mismo motor y las mismas condiciones, el mismo código calcula los números.

Eso es lo predeterminado. **Ajustes ▸ Simulación ▸ Motor de cálculo** ofrece también **Astra (beta)**, el motor de cálculo propio de AstraRocket: un núcleo en Rust compilado a WebAssembly que responde a todo por sí mismo y nunca pasa una pregunta a OpenRocket. Se comprueba frente a OpenRocket en cada cifra. Las masas coinciden hasta el último bit o salvo redondeo, y un vuelo puede diferir ligeramente en las cifras de ángulo de ataque de un cohete que se orienta al viento o gira sobre su eje. Astra también puede volar un [modelo MMRocket](./settings.md#flight-model) opcional, cuyos resultados ya no coinciden con OpenRocket de escritorio. Consulta [Motor de cálculo](./settings.md#engine).

## El producto {#the-product}

OpenRocket de escritorio es un programa Java que se instala. AstraRocket se ejecuta en el navegador, se instala desde ahí y sigue funcionando con la red apagada. Las tablas de abajo tratan del **programa que rodea al motor de cálculo**: qué puedes crear, qué puedes mirar y qué puedes sacar de ahí.

## Lo que tiene OpenRocket de escritorio {#what-desktop-openrocket-has}

| Función del escritorio | Aquí |
| --- | --- |
| **Colores y apariencia 3D de los componentes** | Disponible. Color, estilo de línea, pintura, brillo y opacidad, dibujados en las vistas 2D y 3D. |
| **Guardar tus propios componentes** | En parte. **Guardar como pieza** guarda un componente en tu navegador y lo incluye en el archivo de copia de seguridad, pero no como archivo `.orc`. |
| **Impresión** | Disponible, como informe de diseño en PDF con plantillas 1:1. |
| **Texturas y calcomanías** | Disponible. Elige, coloca y guarda calcomanías como en el escritorio, y abre las de un archivo de escritorio. No están: las texturas de madera y cartón con las que el escritorio dibuja una pieza en los valores predeterminados, su botón **Editar** que abre un editor de imágenes externo, ni su creador de plantillas de textura. |
| **Photo Studio** | Disponible, en la pestaña Herramientas, con los ajustes, cielos y efectos del escritorio, guardados en el navegador y no en el diseño. Los ajustes del Photo Studio que trae un `.ork` se conservan intactos al volver a guardarlo. El sombreado es el de esta aplicación, así que las fotos coinciden con las del escritorio en encuadre y preparación, no píxel a píxel. |
| **Optimización de cohetes** | Disponible, con los objetivos, los límites de estabilidad y los métodos de búsqueda del escritorio. Se dejan fuera los valores que ningún objetivo puede aprovechar, como la inclinación de las aletas, el grosor de pared, las sustituciones de masa y CG y los coeficientes de resistencia. Consulta [Optimización del cohete](./optimization.md). |
| **Expresiones personalizadas** | Disponibles, con el analizador de fórmulas del escritorio, y guardadas en el `.ork` como las guarda el escritorio. Consulta [Expresiones personalizadas](./custom-expressions.md). |
| **Extensiones de simulación y scripting** | En parte. Con el motor Astra vuelan las extensiones Arranque en el aire, Detener la simulación y Control de alabeo del escritorio, leídas del `.ork` y guardadas en él. Las demás extensiones y los scripts no se ejecutan aquí; un `.ork` los conserva al guardar, así que el escritorio los sigue teniendo. Consulta [Ejecutar una simulación](./running-a-simulation.md#flight-rules). |
| **Idiomas** | En parte. OpenRocket se distribuye en más idiomas. |

## Lo que tiene AstraRocket {#what-astrarocket-has}

| Función | Notas |
| --- | --- |
| **Funciona en el navegador, se instala y funciona sin conexión** | Sin JDK y sin descarga; una simulación completa se ejecuta en un campo sin cobertura. Consulta [Sin conexión e instalación](./offline-and-installing.md). |
| **Una disposición pensada para el móvil** | Pestañas en la parte inferior, con las vistas del cohete giradas para ocupar el lado largo de la pantalla. |
| **Vista de traza sobre el terreno** | El vuelo visto desde arriba, con anillos de distancia y la distancia y el rumbo de aterrizaje de cada etapa. |
| **Exportación de la trayectoria a KML / GPX / CSV de waypoints** | Abre el vuelo en Google Earth o en una aplicación GPS, con plantillas Mustache propias. |
| **3MF del cohete entero, y STL / GLB / 3MF por pieza** | Listo para el laminador. OpenRocket exporta OBJ, que esta aplicación también. |
| **Hojas de corte DXF** | Aletas, anillos y mamparos como archivos de corte 2D. |
| **Exportación a RASAero II (`.CDX1`)** | Entrega el diseño a RASAero II para su propio análisis aerodinámico. |
| **Exportación a RockSim `.rkt`** | OpenRocket lee archivos de RockSim pero no los escribe. Consulta [Archivos y exportaciones](./files-and-exports.md#rocksim-rkt). |
| **Ubicaciones de lanzamiento guardadas, sobre un mapa** | Da nombre a un campo y recupera sus coordenadas y su elevación, con imágenes de satélite o de calles y clic para fijarlas. Una función similar está [abierta como pull request en el proyecto original](https://github.com/openrocket/openrocket/pull/3211). |
| **El tiempo de un pronóstico, para una fecha elegida** | Rellena las condiciones de lanzamiento y el perfil de viento desde [Open-Meteo](./running-a-simulation.md#weather). La versión de escritorio (PR #3211) no está integrada y solo consulta las condiciones actuales. |
| **Una atmósfera pronosticada en altura** | Temperatura, presión y humedad por altura, voladas en lugar de la atmósfera estándar. La incidencia #2737 lo propone para el escritorio. |
| **Vista de entorno** | El aire que realmente encontró el vuelo, desde las condiciones en el lanzamiento hasta los perfiles frente a la altura. Consulta [Vistas y análisis](./views-and-analysis.md#environment-after-a-simulation). |
| **El aterrizaje a lo largo de las horas del pronóstico** | Vuela el diseño bajo cada hora desde dos antes hasta dos después y marca dónde aterriza cada hora. Consulta [Vistas y análisis](./views-and-analysis.md#where-it-landed). |
| **Predicción de la zona de aterrizaje** | Vuela el diseño bajo cada viento del pronóstico por conjuntos de NOAA y dibuja en el mapa las zonas de aterrizaje del 50 %, 70 % y 90 %, con la proporción de aterrizajes sobre agua, carreteras, vías de tren, líneas eléctricas, árboles y terreno empinado. Consulta [Vistas y análisis](./views-and-analysis.md#where-it-landed). |
| **Estimador de aterrizaje** | Un sitio, una hora del pronóstico, un apogeo y unas velocidades de descenso dan una zona de aterrizaje, sin necesidad de diseño: las zonas del pronóstico por conjuntos donde este cubre el sitio, y una elipse 2σ en los demás casos. Consulta [Herramientas](./tools.md#landing-estimator). |
| **Trayectoria de vuelo en 3D** | El vuelo en 3D sobre el terreno que rodea el lanzamiento, con reproducción, cinco cámaras, eventos de vuelo, avisos por voz y grabación de vídeo con marcadores para un editor de vídeo. Consulta [Vistas y análisis](./views-and-analysis.md#flight-video). |
| **Tarjeta de vuelo** | Una tarjeta imprimible para la mesa del campo: los motores y la certificación que requieren, el vuelo previsto, los eventos de recuperación y líneas para la rampa y el RSO. Consulta [Vistas y análisis](./views-and-analysis.md#flight-card). |
| **Herramientas de flameo de aletas y carga de eyección** | La velocidad de flameo de una aleta y su margen bajo la velocidad máxima del vuelo (NACA TN 4197), y la pólvora negra que presuriza una bahía de recuperación, con pasadores de cizalla. Consulta [Herramientas](./tools.md#fin-flutter). |
| **Un segundo modelo aerodinámico** | Con el motor Astra, el [modelo MMRocket](./settings.md#flight-model) añade correcciones supersónicas, la resistencia por interferencia aleta-cuerpo, los perfiles de aleta RASAero y un mínimo para la resistencia de una ojiva corta y roma. |
| **Rugosidad de superficie propia** | Con el motor Astra, cualquier rugosidad de 0 a 500 µm, no solo los acabados predefinidos. El `.ork` guarda el acabado más cercano, que es el que vuela el escritorio. Consulta [Diseñar un cohete](./designing-a-rocket.md#custom-roughness). |
| **Longitud de raíl necesaria** | Cada simulación indica qué longitud de guía necesita el diseño para salir de ella a tu velocidad mínima de salida, junto al tiempo, el empuje/peso y el ángulo de ataque a la salida. Consulta [Ejecutar una simulación](./running-a-simulation.md). |
| **Dimensionado del descenso en paracaídas** | La velocidad de descenso que da una vela, y el diámetro necesario para alcanzar una velocidad objetivo. |
| **Límites NAR / Tripoli, aplicados** | Una simulación fuera de los límites de ángulo del raíl o de viento en superficie se rechaza en lugar de volarse. Consulta [Seguridad](./safety.md). |
| **Un hombro que sigue al tubo en el que entra** | Un interruptor mantiene el hombro en el diámetro interior de la pieza contigua. Consulta [Diseñar un cohete](./designing-a-rocket.md). |
| **Dejar una etapa en tierra por configuración** | Una casilla en la tarjeta de Etapas de cada configuración. Consulta [Configuraciones de vuelo](./flight-configurations.md#staging). |
| **Ignorar una pieza** | Deja una pieza y su contenido fuera de las lecturas y las simulaciones, mientras sigue en el diseño y en el `.ork`. El escritorio vuela todo lo que hay en el árbol. Consulta [Diseñar un cohete](./designing-a-rocket.md#ignoring-a-part). |
| **El truco de resistencia de base como ajuste** | En el escritorio, el tutorial «Base Drag CP Correction» te hace construir el cono a mano, y se vuela en todas las simulaciones. Aquí es una casilla que cambia solo las lecturas de estabilidad, y un archivo de escritorio con ese cono se abre con ella activada. Consulta [Diseñar un cohete](./designing-a-rocket.md#base-drag-hack). |
