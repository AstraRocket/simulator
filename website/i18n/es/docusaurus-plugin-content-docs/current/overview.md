---
title: "Descripción general"
sidebar_position: 1
slug: /
---

## ¿Qué es AstraRocket? {#what-is-astrarocket}

**AstraRocket** es una aplicación web para diseñar cohetes de modelismo y simular sus vuelos. Funciona en un teléfono igual que en un ordenador, y está construida sobre el **motor de física de OpenRocket**: el mismo núcleo de simulación que usa el programa de escritorio OpenRocket, compilado para ejecutarse directamente en tu navegador.

Qué puedes hacer con ella:

- **Diseñar**: construye un cohete a partir de componentes (ojiva, tubos, aletas, soporte del motor, recuperación, …) y observa cómo su **centro de gravedad, centro de presión y estabilidad** se actualizan en vivo mientras editas.
- **Simular**: elige un motor, define las condiciones de lanzamiento y ejecuta una simulación de vuelo completa. Verás el apogeo, la velocidad y aceleración máximas, y todo el perfil de vuelo en gráficas y en una trayectoria 3D.
- **Analizar**: la resistencia y la estabilidad por Mach y por componente, una traza en tierra sobre imágenes de satélite, una trayectoria 3D que puedes reproducir y grabar en vídeo, la zona de aterrizaje y lo que hay debajo, y una ficha de vuelo para imprimir.
- **Elegir motores y optimizar**: compara los motores del catálogo, vuela un grupo de candidatos de una vez y deja que el optimizador ajuste las dimensiones del diseño hacia un objetivo.
- **Comprobar cosas en el campo**: **Banco** vuela un cohete que no has diseñado, y la pestaña **Herramientas** responde preguntas rápidas (carga de eyección, flameo de aletas, aterrizaje, tamaño del paracaídas) sin ningún diseño.
- **Mover archivos**: `.ork` de OpenRocket y `.rkt` de RockSim en ambos sentidos, además de RASAero II, un informe de diseño en PDF, archivos para impresión 3D y datos de vuelo.

**[Primeros pasos](./getting-started.md#what-you-can-do)** tiene la lista corta con enlaces a cada página, y **[Características](./features.md)** lo tiene todo.

Todo se ejecuta **en tu dispositivo**. No hay servidor, no hay cuentas y no se sube nada: tus diseños se guardan en tu navegador, y los archivos `.ork` que importas y exportas quedan en tu propio disco.

> **No hay sincronización entre dispositivos, por diseño.** Para tener tus cohetes en otro ordenador o en tu teléfono, y con copia de seguridad, guárdalos en una carpeta de Google Drive, OneDrive, Dropbox o iCloud Drive: consulta **[Sincronizar tu trabajo](./syncing-your-work.md)**.

## Su relación con OpenRocket {#how-it-relates-to-openrocket}

AstraRocket **no** es una recreación de la aplicación de escritorio de OpenRocket. Es una interfaz web simplificada sobre el **mismo núcleo de física**:

- La aerodinámica (Barrowman extendido), la masa y el CG, y la integración del vuelo (RK6 por defecto, o RK4) son el propio código de OpenRocket, compilado a WebAssembly (con JavaScript como alternativa).
- **Astra** _(beta)_, el motor de cálculo propio de AstraRocket, puede volar en su lugar, comprobado frente a OpenRocket en cada cifra. Con Astra, el [modelo MMRocket](./settings.md#flight-model) opcional cambia el Barrowman extendido por la aerodinámica al estilo RASAero de mmrocket-sim. Consulta [Ajustes](./settings.md#engine).
- Abre y guarda archivos **`.ork`** estándar, así que los diseños viajan en ambos sentidos entre AstraRocket y OpenRocket de escritorio.
- No tiene todas las funciones del escritorio, y tiene algunas que el escritorio no tiene. La [comparación con OpenRocket](./comparison-openrocket.md) enumera ambas.

Para los modelos físicos subyacentes, la referencia es la [documentación de OpenRocket](https://openrocket.readthedocs.io). AstraRocket es un proyecto independiente y no está afiliado a OpenRocket.

## Cómo se organiza esta documentación {#how-this-wiki-is-organized}

- **Introducción**: esta página, [Características](./features.md), [Documentación técnica](./technical-documentation.md) y las [Preguntas frecuentes](./faq.md).
- **Primeros pasos**: [qué puedes hacer, abrir la aplicación y tu primer cohete](./getting-started.md), [Sincronizar tu trabajo](./syncing-your-work.md), los [Ajustes](./settings.md) y [Sin conexión e instalación](./offline-and-installing.md).
- **Guía de uso**: [diseño](./designing-a-rocket.md), [motores](./motors.md), [configuraciones de vuelo](./flight-configurations.md), [las vistas](./views-and-analysis.md), [simulación](./running-a-simulation.md), [expresiones personalizadas](./custom-expressions.md), [optimización](./optimization.md), [Banco](./benchtop.md), [herramientas](./tools.md), [archivos y exportaciones](./files-and-exports.md) y [Seguridad](./safety.md).
- **Apéndice**: el [Glosario](./glossary.md) y mapas de funciones fechados frente a [OpenRocket](./comparison-openrocket.md), [Astraea](./comparison-astraea.md), [RocketYard](./comparison-rocketyard.md), [ZenRockets](./comparison-zenrockets.md), [mmrocket-sim](./comparison-mmrocket-sim.md) y [ThrustCurve.org](./comparison-thrustcurve.md), incluido lo que cada uno hace y esta aplicación no.

:::warning Antes de volar

Una simulación es una estimación, no una promesa. Antes de volar cualquier cosa que hayas diseñado aquí, lee **[Seguridad](./safety.md)**: cuánto fiarte de un resultado, qué cosas el modelo no sabe (las cargas estructurales, el inflado del paracaídas, tu motor el día del lanzamiento, y el flameo de las aletas, que la herramienta [Flameo de aletas](./tools.md#fin-flutter) estima por separado) y qué medir en el cohete real antes de fiarte del margen.

:::
