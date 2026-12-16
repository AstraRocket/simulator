---
title: "Comparación con mmrocket-sim"
sidebar_position: 20
---

import AppVersion from '@site/src/components/AppVersion';
import UpstreamPin from '@site/src/components/UpstreamPin';

:::info Sobre esta instantánea

Revisado el **2026-11-09**, comparando **AstraRocket <AppVersion />** (motor compilado a partir de OpenRocket <UpstreamPin />) con **[mmrocket-sim](https://github.com/mtnmanak/mmrocket-sim)** en v0.198 (2026-11-09), a partir de su guía de usuario y del README de su API.

:::

## El motor de cálculo {#the-engine}

Ambos ejecutan el propio núcleo de OpenRocket, compilado desde Java con TeaVM. mmrocket-sim parte de OpenRocket 24.12 y compila a JavaScript. AstraRocket parte de la rama **unstable**, más reciente, y compila a WebAssembly, con JavaScript como alternativa. Dos núcleos sobre commits distintos de OpenRocket pueden dar números distintos sin que ninguno esté equivocado.

mmrocket-sim ofrece además sus propios modelos aerodinámicos junto al de OpenRocket, entre ellos un modelo supersónico (beta) calibrado con datos publicados de túnel de viento y de vuelo libre. AstraRocket vuela por defecto el modelo de Barrowman extendido de OpenRocket sin cambios. Un modelo aerodinámico opcional del motor Astra, el [modelo MMRocket](./settings.md#flight-model), vuela juntas las extensiones al estilo RASAero que los autores de mmrocket-sim escribieron para el núcleo de OpenRocket: sus correcciones supersónicas, su interferencia de aletas (de su trabajo sobre el Barrowman modificado de Rogers, Kbf), el mínimo de resistencia de ojivas cortas y sus perfiles de aleta RASAero. El núcleo más reciente de OpenRocket ya cuenta la sustentación transmitida al cuerpo por aletas trapezoidales sobre un tubo, así que en esas aletas la interferencia solo añade su resistencia.

El modelo MMRocket de aquí se comprueba con el propio motor de mmrocket-sim (v0.249) en un conjunto de diseños de prueba. La resistencia, el CP, la fuerza normal y el amortiguamiento de cabeceo, guiñada y alabeo coinciden. Una cosa difiere a propósito: la fuerza de alabeo de las **aletas inclinadas**. AstraRocket usa la fórmula del OpenRocket más reciente en sus dos modelos, y mmrocket-sim usa la de la versión 24.12, que dio entre 1,2 y 1,8 veces más fuerza de alabeo en esos diseños. Por eso un cohete con aletas inclinadas gira más rápido allí.

## El producto {#the-product}

Ambos son aplicaciones de navegador de autores independientes, sin instalación, con versión instalable y uso sin conexión. mmrocket-sim, de Mountain Man Rockets, se inclina por construir y volar un kit: ayudas de fabricación, una pantalla de campo y barridos de motores. AstraRocket se inclina por planificar el día de lanzamiento: pronósticos, mapas, estimaciones de aterrizaje y exportaciones.

## Lo que tiene mmrocket-sim {#what-mmrocket-sim-has}

| Función de mmrocket-sim | Aquí |
| --- | --- |
| **Modelos aerodinámicos seleccionables, incluido el supersónico (beta)** | En parte. Con el motor Astra esta aplicación ofrece dos: el Barrowman extendido de OpenRocket y el [modelo MMRocket](./settings.md#flight-model), que vuela juntas sus extensiones al estilo RASAero (correcciones supersónicas, interferencia de aletas, mínimo para ojivas cortas, perfiles de aleta). Sus otros modelos no están aquí. |
| **Carenados** (de cámara) | Con el motor Astra: un **Carenado** con la resistencia de mmrocket-sim (Hoerner, según su forma delantera y trasera) y la sustentación de banda delgada, guardado en el `.ork` como lo guarda mmrocket-sim. Con OpenRocket vuela solo como masa. Ver [Diseñar un cohete](./designing-a-rocket.md#shrouds-and-protuberances). |
| **Protuberancias** (bultos que solo aportan resistencia, como canaletas) | Con el motor Astra, con las clases de resistencia de mmrocket-sim, guardadas en el `.ork` como las guarda mmrocket-sim. OpenRocket no las vuela. Ver [Diseñar un cohete](./designing-a-rocket.md#shrouds-and-protuberances). |
| **Orificios de ventilación y de marcado en un tubo** | No disponible, ni previsto. |
| **Ajuste a la masa y el CG medidos** | Disponible, mediante las sustituciones de masa y CG. No hay una masa de lastre sugerida. |
| **Simulación por lotes sobre el catálogo de motores** | Disponible como la **[guía de motores](./motors.md#motor-guide)**: hasta 8 motores filtrados en un soporte a la vez, con una sola elección de motor para todo un racimo. |
| **Pantalla de vuelo para el móvil** | No disponible. La disposición del móvil usa las mismas pestañas que el resto de la aplicación. |
| **Compartir un diseño por enlace** | No disponible. Un diseño se comparte enviando el `.ork`. |
| **Enlaces de motores desde thrustcurve.org** (cuando ese sitio los ofrezca) | No disponible. Un enlace de ese sitio abre un diseño sin motores, carga el motor enlazado en el soporte de lanzamiento y lo vuela. Aquí, el motor se elige en la aplicación. |
| **Una API alojada** (requiere una clave) | No disponible. La suya abre y vuela un `.ork`, `.rkt` o `.CDX1` que se le envía, sin navegador. Esta aplicación solo funciona en el navegador. |
| **Plantillas de alineación de aletas** | No disponible. |
| **Dividir piezas altas al volumen de una impresora 3D** | No disponible. |
| **Gráficas X-Y personalizadas** | No disponible. |

## Lo que tiene AstraRocket {#what-astrarocket-has}

| Función | Notas |
| --- | --- |
| **Un núcleo de OpenRocket más reciente** | La rama **unstable** lleva correcciones del proyecto original que no están en 24.12. |
| **WebAssembly** | Con JavaScript como alternativa; una etiqueta en la cabecera dice cuál se cargó. |
| **Multilingüe** | |
| **Varias simulaciones, cada una con sus condiciones de lanzamiento** | En la suya, todas las configuraciones comparten unas mismas condiciones de lanzamiento. |
| **Una biblioteca de diseños guardados** | La suya guarda un autoguardado y una lista de archivos recientes. |
| **Atmósfera pronosticada en altura y humedad** | Temperatura, presión y humedad por altura desde el pronóstico. La suya solo obtiene el viento en altura. |
| **Ubicaciones de lanzamiento guardadas, sobre un mapa** | Da nombre a un campo y recupera sus coordenadas y su elevación, con imágenes de satélite o de calles. |
| **Traza sobre el terreno con imágenes de mapa** | Con anillos de distancia y la distancia y el rumbo de aterrizaje de cada etapa. La suya es una gráfica simple. |
| **Trayectoria 3D con reproducción** | Cuenta atrás, desplazamiento y control de velocidad. |
| **Vista de entorno** | El aire que realmente encontró el vuelo. Consulta [Vistas y análisis](./views-and-analysis.md#environment-after-a-simulation). |
| **El aterrizaje a lo largo de las horas del pronóstico** | Vuela el diseño dos horas antes y después y sitúa los aterrizajes en un mapa. Consulta [Vistas y análisis](./views-and-analysis.md#where-it-landed). |
| **Región de deriva por barrido de viento** | Vuela una rejilla de velocidades y rumbos de viento y dibuja la envolvente de aterrizaje. |
| **Herramientas que no necesitan diseño** | Estimador de aterrizaje, comprobación de la salida del raíl y dimensionado del paracaídas. Consulta [Herramientas](./tools.md). |
| **Límites NAR / Tripoli, aplicados** | Una simulación fuera de los límites de ángulo del raíl o de viento en superficie se rechaza en lugar de volarse. La suya avisa. |
| **Tablas de estabilidad y alabeo por componente** | CNα, CP, masa, y forzado y amortiguamiento de alabeo por pieza. La suya solo desglosa la resistencia. |
| **Panel de motores** | Superpone curvas de empuje y combina motores en un racimo. |
| **Aletas libres a partir de una imagen** | Traza el contorno de una aleta desde una foto, o convierte un juego de aletas en libre. |
| **Corte 3D y estilos de apariencia** | Una vista de corte, y estilo de línea, brillo y opacidad por pieza. |
| **Exportación de la trayectoria a KML / GPX / CSV de waypoints** | Abre el vuelo en Google Earth o en una aplicación GPS, con plantillas Mustache propias. |
| **Exportación 3MF del cohete entero y a Onshape** | Un archivo con un objeto con nombre por pieza, o el cohete como piezas de Onshape. |
| **Deshacer que también cubre las simulaciones** | El suyo cubre solo el árbol del diseño. |
| **Un selector de unidades en cada valor** | La suya fija las unidades por magnitud. |
| **Ajustes de semilla aleatoria y modelo de gravedad** | La suya fija la semilla y el modelo de gravedad. |
| **Archivo de copia de seguridad** | Materiales, piezas, ubicaciones, motores, plantillas y ajustes en un solo archivo. |
