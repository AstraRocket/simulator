---
title: "Ajustes"
sidebar_position: 6
---

Abre **Ajustes** desde el menú de la aplicación (☰, arriba a la derecha). Los ajustes son **globales**: se aplican a todos los diseños y simulaciones, y se recuerdan en tu navegador.

## Unidades {#units}

Cada magnitud tiene su propia unidad, configurable en la pestaña **Unidades**. Los botones **Valores métricos** y **Valores imperiales** las cambian todas de una vez; debajo, cada magnitud tiene su propio desplegable:

| Magnitud                   | Qué abarca                                                                                                                     | Métrico | Imperial |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------- | -------- |
| Dimensiones de componentes | longitudes, diámetros, espesores, CG / CP, las reglas del 2D                                                                   | cm      | in       |
| Dimensiones del motor      | el diámetro y la longitud del propio motor, el filtro de diámetro del explorador de motores y el diámetro interior del soporte | mm      | in       |
| Altitud / distancia        | apogeo, alcance, altitudes de despliegue, altitud del campo                                                                    | m       | ft       |
| Área                       | el área de la tira de una cinta                                                                                                | cm²     | in²      |
| Masa                       | masas de componentes y del cohete                                                                                              | g       | oz       |
| Velocidad                  | salida de la guía, velocidad máxima, despliegue y aterrizaje                                                                   | m/s     | ft/s     |
| Velocidad del viento       | viento y rachas de las condiciones de lanzamiento                                                                              | m/s     | mph      |
| Aceleración                | aceleración máxima                                                                                                             | m/s²    | ft/s²    |
| Ángulo                     | ángulos de aletas y de la guía, dirección del viento                                                                           | °       | °        |
| Densidad (volumen)         | materiales sólidos, por volumen                                                                                                | g/cm³   | oz/in³   |
| Densidad (tela)            | material de paracaídas y cintas, por superficie                                                                                | g/m²    | oz/ft²   |
| Densidad (cuerda)          | cordón de choque y cuerdas de suspensión, por longitud                                                                         | g/m     | oz/ft    |
| Temperatura                | temperatura del aire en el campo                                                                                               | °C      | °F       |
| Presión                    | presión del aire en el campo                                                                                                   | hPa     | psi      |
| Empuje / fuerza            | empuje del motor                                                                                                               | N       | lbf      |
| Impulso                    | impulso total                                                                                                                  | N·s     | lbf·s    |
| Velocidad de alabeo        | la velocidad de alabeo del vuelo                                                                                               | r/s     | r/s      |

Una instalación nueva arranca con los **valores métricos**, y los botones de restablecer restauran ese mismo conjunto.

Todo sigue tu elección: los campos donde escribes, el árbol de componentes, la franja Información, las reglas y los calibres del 2D, las anotaciones del 3D, las gráficas de vuelo y de resistencia, el explorador de motores y las exportaciones a PDF y CSV (que indican la unidad utilizada y pueden fijarse por separado en métricas o imperiales; consulta [Archivos y exportaciones](./files-and-exports.md)). La unidad de **Dimensiones de componentes** también llega al vuelo: consulta [Lo que las unidades no cambian](#what-units-dont-change).

### Cambiar la unidad de un solo campo {#changing-a-unit-on-one-field}

La unidad impresa junto a un valor también es un selector: haz clic y elige otra. Eso cambia **ese campo y nada más**: si pones la _Longitud_ de una ojiva en pulgadas, su _Espesor_, el árbol de componentes, las reglas y la franja Información siguen en tu unidad por defecto. El cambio se mantiene al recargar.

Un campo que muestra algo distinto de tu valor por defecto aparece **en ámbar**, para que un valor en pulgadas entre centímetros se vea claramente como algo que elegiste y no como un error. Al pasar el ratón por encima muestra tu valor por defecto.

Los selectores aparecen en **valores concretos con nombre**: los campos donde escribes, las fichas de estadísticas, las condiciones de lanzamiento o la densidad de un material. **Configurar gráfico**, en el gráfico de vuelo combinado, también tiene uno para cada magnitud. Deliberadamente no aparecen en tablas, los demás ejes de gráficas, escalas de las reglas ni filas del árbol de componentes: ahí hay muchos valores a la vez, y siempre se muestran en tus valores por defecto.

Esta pestaña sigue siendo el único sitio que lo mueve todo a la vez. Un campo que nunca hayas cambiado sigue los valores de esta pestaña, así que cambiar aquí un valor por defecto también actualiza todos los campos que no cambiaste.

Como una elección por campo vive en un solo campo, es fácil olvidar dónde la hiciste. Tres controles lo deshacen, del más concreto al más amplio:

| Control                                                                   | Qué hace                                                                                                                            |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Restablecer N campos a estas unidades** (solo aparece si existe alguna) | Borra todas las elecciones por campo. Tus valores por defecto se quedan como están.                                                 |
| **Valores métricos** / **Valores imperiales**                             | Fija todos los valores por defecto _y_ borra todas las elecciones por campo, para que un preajuste siempre surta pleno efecto.      |
| **Restablecer Unidades** (abajo en el diálogo)                            | Vuelve a los valores métricos sin elecciones por campo: solo unidades, sin tocar tus colores, la simulación ni el resto de ajustes. |

Una elección por campo se _borra_ en vez de reescribirse, así que el campo vuelve a **seguir** tus valores por defecto: si cambias uno más adelante, el campo lo sigue.

### Dónde viven tus elecciones de unidades {#where-your-unit-choices-live}

Las unidades pertenecen **al navegador donde las configuras**, no a un diseño ni a un archivo. Esto significa:

- Se aplican a todos los diseños que abras aquí y se mantienen hasta que las cambies.
- **No** viajan dentro de un `.ork`. Si abres uno de tus archivos en OpenRocket de escritorio, lo verás en las unidades _de OpenRocket_, definidas en sus propias preferencias; y un archivo de OpenRocket se abre aquí en las tuyas. El cohete es idéntico en ambos casos: solo cambia la presentación.
- **No** te siguen a otro ordenador, a otro navegador ni a una ventana privada, y borrar los datos del sitio en tu navegador las restablece junto con el resto de los ajustes.

### Sombreado de las tablas aerodinámicas {#aero-table-shading}

**Colores ▸ Sombreado de las tablas aerodinámicas** elige cómo tiñen sus celdas las tablas por componente de [Aero](./views-and-analysis.md). _Por magnitud_ es un solo color que se intensifica con el valor, escalado respecto al mayor de la tabla. _Por calor_ reproduce exactamente el verde-rojo de OpenRocket de escritorio: su fórmula, su escala fija de 0 a 1,5 Cd y texto oscuro sobre celdas claras. Ninguno es más correcto; elige el que leas más rápido. _Por calor_ se aplica solo a la tabla de **resistencia**. Su escala es una escala absoluta de Cd, y ni el CNα ni los coeficientes de alabeo encajan en ella: un CNα de 15 en unas aletas se saturaría en el mismo rojo que el 2 de una ojiva. Esas tablas quedan sin sombrear con _Por calor_, igual que OpenRocket de escritorio solo colorea su pestaña de resistencia. El mismo conmutador está junto a la leyenda bajo la tabla, así que puedes cambiarlo sin salir de la vista.

### Lo que las unidades no cambian {#what-units-dont-change}

Las unidades son una preferencia de **visualización y entrada**. Tu diseño se guarda siempre en SI, así que cambiar de unidades nunca modifica un cohete ni vuelve a guardar un archivo. La única excepción es la unidad de **Dimensiones de componentes**: el núcleo compara en esa unidad los escalones de diámetro, los huecos y los solapes del fuselaje al decidir si avisa de ellos, igual que OpenRocket de escritorio lo hace en su propia unidad de longitud. Cambiarla puede cambiar los avisos que informa una simulación, así que marca como **desactualizadas** todas las simulaciones que ya se han ejecutado.

Por lo demás:

- Los archivos `.ork` se mantienen en metros y kilogramos, byte a byte como los escribe OpenRocket de escritorio.
- Las exportaciones con unidades propias del formato conservan las suyas: RASAero (`.CDX1`) en pulgadas y libras, y las hojas de corte DXF y las mallas 3D en milímetros.
- Las plantillas 1:1 del informe PDF y su regla impresa siguen en mm/cm: esa regla mide la **página**, así que debe coincidir con una regla real. (Por lo demás, el informe y el CSV de diseño siguen tus unidades, o pueden fijarse en métricas o imperiales desde el diálogo de exportación; consulta [Archivos y exportaciones](./files-and-exports.md).)
- Las cifras sin unidad tampoco cambian: la estabilidad en calibres o en % de la longitud, los coeficientes de resistencia, el Mach, CNα y los tiempos en segundos.

## Colores {#colors}

La pestaña **Colores** tiene cuatro ajustes:

- **Colores de piezas (modelo 3D)**: el color con el que se dibuja cada tipo de pieza en el modelo 3D, para una pieza cuya [apariencia 3D](./designing-a-rocket.md#appearance) está en la predeterminada. Una fila que hayas cambiado muestra un botón de restablecer que repone su color predeterminado.
- **Estilos de figura predeterminados**: el color de figura y el estilo de línea que toma cada tipo de pieza cuando no tiene los suyos, una fila por cada tipo para el que guardaste uno con **Guardar como estilo predeterminado** en la sección [Apariencia](./designing-a-rocket.md#appearance) de una pieza. Cambia cualquiera de los dos valores aquí, o usa el botón de restablecer para quitar la fila y volver a los colores y líneas propios de las vistas.
- **Colores de fase de la trayectoria**: los colores de los tramos de **Empuje**, **Inercia** y **Descenso** de la trayectoria de vuelo 3D.
- **Sombreado de las tablas aerodinámicas**: consulta [más arriba](#aero-table-shading).

## Materiales {#materials}

De qué está hecha una **pieza recién añadida**. Hay una fila por hueco de material: los catorce tipos de pieza estructural, más la tela y las cuerdas de un paracaídas, una cinta y un cordón de choque, porque una pieza puede llevar más de un tipo de material a la vez.

La elección se aplica al añadir la pieza: el material se escribe en la pieza en ese momento, así que aparece en el panel de propiedades y viaja con el diseño en el `.ork`. Las piezas que ya están en el cohete no se tocan, ni tampoco un diseño que abras. Si dejas una fila sin poner, la pieza recibe el material de serie del motor para ese hueco (Cardboard, Ripstop nylon o Elastic cord, y Delrin para un botón de riel), así que una pieza nueva siempre dice de qué está hecha.

La preferencia equivalente de OpenRocket de escritorio funciona igual: cada pieza nueva recibe el material preferido al crearse, así que lo que elegiste está en el archivo.

Los materiales personalizados también pueden ser predeterminados. Los adhesivos no se ofrecen, igual que en la lista de materiales de una pieza estructural. La primera opción de la lista de cada fila no fija ningún valor predeterminado para ese hueco, y ese tipo de pieza sigue recibiendo el material de serie indicado arriba.

No hay fila para los filetes de las aletas. Un filete que añadas empieza como West System Six10, un epoxi espesado; un filete de un archivo que no indica material se lee como Cardboard, igual que lo lee OpenRocket de escritorio.

## Valores por defecto de la simulación {#simulation-defaults}

Estos valores están en la pestaña **Simulación** e inicializan cada nueva simulación (aún puedes ajustar las condiciones de lanzamiento de cada una: consulta [Ejecutar una simulación](./running-a-simulation.md)):

- **Confirmar la eliminación de simulaciones**: pregunta antes de eliminar una simulación. Activado por defecto, porque una simulación borrada se lleva sus resultados con ella.
- **Confirmar la duplicación de simulaciones**: pregunta antes de duplicar las simulaciones seleccionadas. Activado por defecto.
- **Ejecutar automáticamente las simulaciones desactualizadas**: cuando la pestaña Resultados muestra una simulación que nunca se ha ejecutado o cuyo resultado está desactualizado, la ejecuta. Desactivado por defecto.
- **Al terminar una simulación, abrir**: qué vista de Resultados aparece tras **Simular** o **Ejecutar todos los modelos**: Aterrizaje, Entorno, Gráficos de vuelo, Resumen, Ruta 3D, Tarjeta de vuelo o Traza en tierra. **Resumen** por defecto.

En **Opciones del simulador**:

- **Modelo aerodinámico**: el primero bajo el encabezado, y solo se muestra con el [motor Astra](#engine). **OpenRocket** por defecto, que es la aerodinámica propia de OpenRocket, o **MMRocket**, que solo vuela Astra: con OpenRocket la opción no se muestra y todos los vuelos usan Barrowman extendido. Elegir el modelo MMRocket pide confirmación, porque los resultados dejan de coincidir con OpenRocket de escritorio. Es el modelo al estilo RASAero de mmrocket-sim, ajustado a datos de túnel de viento (ARCAS, Basic Finner, HB-2 y ensayos de resistencia de base de la NACA y la NASA), tomado entero:

  - **Por encima de Mach 1**, el CP y la fuerza normal del cuerpo crecen con el Mach en lugar de quedarse en sus valores de Mach 1, la sustentación de las aletas sigue la teoría supersónica 2D, y la resistencia de onda de la ojiva, el estrechamiento y las aletas, la de base y la de fricción disminuyen con el Mach según lo medido. El CP suele desplazarse hacia atrás, así que el margen se ve mayor a alta velocidad.
  - **A cualquier velocidad**, la resistencia por fricción de las aletas sube un 80 %, la parte que RASAero II asigna a la interferencia aleta-cuerpo, así que el apogeo sale más bajo. Las aletas inducen sustentación en el cuerpo junto a ellas (NACA Report 1307): OpenRocket ya la cuenta para aletas trapezoidales sobre un tubo, y el modelo MMRocket la cuenta también para las demás (aletas elípticas y de forma libre, aletas que no están sobre un tubo), lo que desplaza su CP hacia atrás.
  - **Por debajo de Mach 1, aproximadamente**, la resistencia de base del cuerpo se limita al nivel medido en túnel de viento, que es menor que el de OpenRocket desde Mach 0,35, aproximadamente.
  - El cabeceo y la guiñada se amortiguan más a velocidades de giro pequeñas, así que un cohete perturbado se estabiliza antes.
  - Un tubo situado delante de un **pod en línea** no tiene resistencia de base donde las piezas del pod continúan el cuerpo, y un motor encendido después del lanzamiento sigue todos los puntos de su curva de empuje.
  - La resistencia de presión de una ojiva corta y roma recibe el mínimo de RASAero.
  - El **[perfil de aleta RASAero](./designing-a-rocket.md#rasaero-fin-sections)** de un conjunto de aletas fija su resistencia.
  - Un cohete que se pone de punta incluso con el aire de costado **no entra en volteo**. OpenRocket pasa un cohete al descenso lento en volteo cuando un ángulo de ataque alto se mantiene, lo que en aire en calma le ocurre a todo cohete justo después del apogeo. En el modelo MMRocket, un cohete cuyo CP queda detrás de su CG incluso de costado, sin ningún motor encendido, no recibe el evento `TUMBLE` y sigue volando. Un cohete pesado de punta cuya recuperación nunca se abre baja entonces de punta y aterriza varias veces más rápido, y esa es la cifra con la que hay que contar.
  - Una etapa marcada **[Sin tobera en el modelo MMRocket](./designing-a-rocket.md)** vuela sus motores sin tobera.

  El CP y el margen de la pestaña Diseño, los gráficos aerodinámicos, los vuelos, los informes y el optimizador lo siguen con Astra, y la fila **Método de cálculo** lo nombra. El Banco no. Cada simulación puede elegir su propio modelo en sus opciones, o seguir este. Las correcciones se ajustaron a unos pocos modelos de túnel de viento, no a tu diseño, y un CP situado demasiado atrás exagera lo estable que es un cohete, así que un margen que solo supera tu mínimo con el modelo MMRocket trátalo como si no lo superara.

  Elegir MMRocket marca como **desactualizadas** todas las simulaciones que ya se han ejecutado. Volver a OpenRocket devuelve el estado anterior de los resultados.

- **Paso de tiempo**: el tamaño de paso del integrador. Más pequeño es más preciso pero más lento.
- **Tiempo máx. de sim.**: un límite de seguridad sobre el tiempo de vuelo simulado, que corta una ejecución que nunca aterriza. 1200 s (20 minutos) por defecto y sin límite superior, como en OpenRocket de escritorio. Un vuelo que corta mientras el cohete todavía sube no tiene apogeo: sus resultados muestran **Máxima registrada** en lugar de **Apogeo**.
- **Paso angular máximo**: lo máximo que el cohete puede girar en un paso de integración. Más pequeño es más preciso en un cabeceo rápido, y más lento.
- **Semilla aleatoria**: fija la aleatoriedad del viento y la turbulencia para que una simulación sea reproducible; déjala sin definir para obtener resultados variados.
- **Método de simulación**: el integrador con el que avanza el vuelo, **Runge-Kutta 6 de 6 DOF** (el predeterminado) o **Runge-Kutta 4 de 6 DOF** (el predeterminado de OpenRocket de escritorio). RK6 da un paso de orden mayor y es algo más lento; los dos suelen coincidir de cerca. Una simulación abierta desde un `.ork` conserva el método que indica el archivo, y una que no indica ninguno (guardada antes de que el escritorio tuviera RK6) vuela RK4. El descenso con paracaídas y el vuelo en tumbo usan sus propios integradores en ambos casos. Se guarda en el `.ork`; un OpenRocket de escritorio sin RK6 vuela RK4.
- **Método de cálculo**: se muestra solo como referencia, no se elige. Todo vuelo usa aerodinámica de Barrowman extendido, salvo que una simulación vuele con [datos aerodinámicos personalizados](./running-a-simulation.md#custom-aero) en su lugar.

Cada simulación puede sobrescribir cualquiera de estos valores. Una sobrescritura **vacía** no está ausente: significa _seguir el valor global_, y el campo muestra ese valor global como marcador de posición. Por eso las opciones de ejecución nunca bloquean un vuelo: siempre hay un valor por defecto debajo. **Restablecer valores predeterminados** borra las sobrescrituras de una simulación; **Guardar como predeterminado** copia los valores actuales de la simulación a estos ajustes globales.

Cambiar el método de simulación, el paso de tiempo, el tiempo máximo de simulación, el paso angular máximo o la semilla aleatoria marca como **desactualizadas** todas las simulaciones que ya se han ejecutado. Una simulación que sobrescribe ese ajuste no se toca, porque su propio valor sigue aplicándose.

## Lanzamiento {#launch}

La pestaña **Lanzamiento** guarda las condiciones de lanzamiento con las que empieza una simulación nueva, en las mismas tarjetas que el panel de lanzamiento de una simulación (consulta [Ejecutar una simulación](./running-a-simulation.md)). Cambiarlas no afecta a las simulaciones que ya existen; edítalas en su propio panel de lanzamiento.

### Condiciones de lanzamiento obligatorias {#required-launch-conditions}

Siete campos de lanzamiento no tienen un valor por defecto razonable, así que no pueden quedarse en blanco: **longitud de la guía**, **ángulo de la guía**, **velocidad del viento**, **desviación estándar del viento**, **altitud del sitio**, **latitud** y **longitud**. Se marcan con un **\*** rojo allá donde aparezcan, y se comportan igual que las [dimensiones obligatorias](./designing-a-rocket.md#required-dimensions) de un componente: borrar uno no guarda nada, y una simulación a la que le falte uno se nombra y se omite en lugar de volarse. La velocidad y la desviación estándar del viento solo son obligatorias con el modelo de viento **Promedio**: un perfil **Multinivel** no las usa, y el panel las oculta mientras hay uno.

Estos siete son _obligatorios_, no _distintos de cero_: aire en calma, sin ráfagas, nivel del mar, el ecuador, el meridiano de Greenwich y una guía totalmente vertical son ajustes reales, y todos ellos valen cero. Solo la longitud de la guía tiene que ser positiva en la práctica.

En este diálogo esos campos nunca pueden acabar en blanco: inicializan cada nueva simulación, así que borrar uno aquí conserva el valor que tenía.

### Clave de API de Open-Meteo {#open-meteo-key}

Al final de la tarjeta Atmósfera de la pestaña Lanzamiento hay un campo para una clave de API de Open-Meteo, que usa [el tiempo de Open-Meteo](./running-a-simulation.md#weather). Déjalo vacío para usar el servicio gratuito de Open-Meteo, que es para uso no comercial. Una clave de un plan de pago de Open-Meteo envía las solicitudes a su servicio de pago. La clave se guarda solo en este navegador, fuera de estos ajustes, así que **Restablecer** no la toca y ningún diseño ni `.ork` que guardes la lleva.

### Clave de mapas de Esri {#esri-key}

La tarjeta **Imágenes del mapa**, al final de la pestaña Lanzamiento, tiene un campo para una clave de mapas de Esri. Los mapas (el mapa del sitio de lanzamiento y las imágenes bajo las vistas del vuelo) vienen de los servicios de mapas de Esri y se cargan sin clave. Una clave de tu propia cuenta gratuita de ArcGIS Location Platform se envía con cada solicitud de mapa, así que los mapas que miras se usan con tu propia cuenta. Deja el campo vacío para usar los mapas tal como están; mientras esté vacío, cada mapa de satélite y de calles muestra una nota bajo sus botones de capa que indica que aquí se puede añadir una clave. La clave se guarda solo en este navegador, fuera de estos ajustes, así que **Restablecer** no la toca y ningún diseño ni `.ork` que guardes la lleva.

Para conseguir una clave:

1. Crea una cuenta gratuita en [location.arcgis.com](https://location.arcgis.com/).
2. En su panel, abre **Developer credentials** y crea **API key credentials**.
3. En los privilegios, elige **Basemaps** y nada más.
4. En los referentes, añade la dirección desde la que abres esta aplicación, para que la clave solo funcione ahí.
5. Elige una fecha de caducidad (una clave dura como mucho un año), crea la clave y cópiala enseguida: solo se muestra una vez.
6. Pégala en el campo.

Cuando la clave caduque, crea una nueva y pégala, o vacía el campo para volver a los mapas sin clave.

### Clave de API de AltimeterCloud {#altimetercloud-key}

La tarjeta **Datos de la zona de aterrizaje**, al final de la pestaña Lanzamiento, tiene un campo para una clave de [AltimeterCloud](https://www.altimetercloud.com/). **[Predecir la zona de aterrizaje](./views-and-analysis.md#where-it-landed)** y el [estimador de aterrizaje](./tools.md#landing-estimator) obtienen de ahí los vientos del conjunto y los datos del terreno. Es un servicio gratuito para uso no comercial, con límites:

|              | Predicciones en 5 minutos | Predicciones por hora |
| ------------ | ------------------------- | --------------------- |
| Sin tu clave | unas 3                    | unas 20               |
| Con tu clave | unas 10                   | unas 66               |

También hay un límite diario. Sin clave, los límites se cuentan por tu dirección de internet, así que quienes comparten tu conexión los comparten. Mientras el campo esté vacío, una nota bajo los botones que usan el servicio indica que aquí se puede añadir una clave. La clave solo se envía a AltimeterCloud. Se guarda solo en este navegador, fuera de estos ajustes, así que **Restablecer** no la toca y ningún diseño ni `.ork` que guardes la lleva.

Para conseguir una clave:

1. Crea una cuenta gratuita en [altimetercloud.com](https://www.altimetercloud.com/) e inicia sesión.
2. Abre [tu página de perfil](https://www.altimetercloud.com/profile/#api-key) y crea una clave de API.
3. Cópiala y pégala en el campo.

Si AltimeterCloud no acepta la clave, la aplicación lo dice y sigue sin ella, con los límites más bajos.

## Reproducción {#playback}

- **Velocidad predeterminada**: la velocidad a la que empieza a reproducirse la trayectoria de vuelo 3D, de 0,1× a 16×, donde 1× es tiempo real. Es un punto de partida, no un bloqueo: el control de velocidad de la vista cambia la reproducción actual sin tocar este ajuste.
- **Efectos**: los [efectos](./views-and-analysis.md#flight-effects) de la trayectoria de vuelo 3D, el mismo interruptor que **✨** en la vista.
- **Etiquetas de eventos**: los eventos del vuelo etiquetados a lo largo de la trayectoria de vuelo 3D, el mismo interruptor que **Etiquetas** en la vista.
- **Flechas de viento**: el viento del lanzamiento dibujado alrededor de la trayectoria de vuelo 3D, el mismo interruptor que [**Flechas de viento**](./views-and-analysis.md#landscape) en la vista. Desactivado al principio.
- **Zona de aterrizaje y peligros**: una zona de aterrizaje predicha y los peligros a su alrededor, dibujados en el suelo de la trayectoria de vuelo 3D, el mismo interruptor que [**Zona de aterrizaje y peligros**](./views-and-analysis.md#landscape) en la vista. Activado al principio.
- **Avisos por voz**: los [avisos por voz](./views-and-analysis.md#flight-voice) de la trayectoria de vuelo 3D, el mismo interruptor que **🔊** en la vista. Se oculta en un navegador que no puede hablar, junto con los tres siguientes.
- **Voz**: cuál de las voces de tu dispositivo habla, la misma lista que junto a **🔊** en la vista.
- **Velocidad de la voz**: de 0,75× a 2×, donde 1× es el ritmo propio de la voz.
- **Probar**: reproduce una muestra corta con la voz y la velocidad elegidas.

## Boceto {#sketch}

Valores predeterminados para la vista 2D. También puedes alternarlos en la propia vista.

- **Centro de gravedad / presión**: muestra los marcadores de CG y CP.
- **Reglas**: un interruptor por lado (arriba, abajo, izquierda, derecha).

## Avisos de seguridad {#safety-warnings}

También en la pestaña **Simulación**: cinco umbrales, en las unidades que hayas elegido para la velocidad.

- **Vel. mínima de salida de la guía**: por debajo de esto las aletas reciben muy poco flujo de aire para gobernar el cohete, así que puede orientarse hacia el viento o volverse inestable al salir de la guía. La ficha de salida de la guía está en verde a partir de este valor y avisa por debajo, y cada simulación pregunta al motor de vuelo qué longitud de guía necesita el cohete para alcanzarlo (la ficha **Longitud de raíl necesaria**). Como esa cifra forma parte del resultado, cambiar este valor marca los resultados como desactualizados. No se puede sobrescribir por simulación.

Los otros cuatro son umbrales de despliegue. Colorean las fichas de resultados _y_ llegan al motor de vuelo, así que deciden qué avisos informa una simulación y no solo cómo se colorean los números.

- **Aviso de vel. de despliegue sobre**: despliegue simple (sin piloto): por encima de esta velocidad, abrir el paracaídas arriesga rasgar el fuselaje o desgarrar la vela.

Los dos últimos solo se aplican al **despliegue dual** (una etapa que lleva un piloto), donde se juzga el principal en lugar del umbral simple anterior. El piloto no tiene comprobación de velocidad: se abre en el apogeo, donde el cohete debe ir a su velocidad más baja.

- **Velocidad de apertura del principal (máx)**: por encima de esto el principal sale demasiado rápido, normalmente por un piloto demasiado pequeño para frenar el cohete, o por un principal configurado para abrirse demasiado alto.
- **Velocidad de apertura del principal (mín)**: por debajo de esto el principal se abre cuando el cohete apenas desciende, lo que normalmente significa que se desplegó cerca del apogeo: un descenso lento desde toda la altitud que puede derivar mucho.

Los dos dependen de que el cohete diga qué paracaídas es cuál. Eso se elige en la etapa: marca **Despliegue dual** en **Tipo de despliegue de recuperación** y escoge como **Dispositivo piloto** el paracaídas o la cinta que se abre en el apogeo, y el vuelo se juzga como despliegue dual. Con **Despliegue único**, toda la etapa se juzga solo contra **Aviso de vel. de despliegue sobre**.

**Velocidad de apertura del piloto (mín)** es la velocidad mínima a la que debería abrirse el piloto en el apogeo. OpenRocket de escritorio la guarda en el `.ork` pero todavía no avisa con ella, así que la aplicación tampoco: no llega a ningún motor ni colorea ninguna ficha. Se conserva para que un archivo abierto desde el escritorio se guarde con su valor.

Cada uno de los cuatro umbrales de despliegue también se puede sobrescribir por simulación, en las opciones de esa simulación.

Al cambiar cualquiera de esos cuatro, todas las simulaciones que ya se han ejecutado se marcan como **desactualizadas**, porque sus resultados guardados ya no coinciden con los ajustes actuales. Una simulación que fija el ajuste por su cuenta no se toca, porque su propio valor sigue aplicándose. Vuelve a ejecutarla para actualizar los números.

Otros cinco límites solo deciden cómo se marca una cifra. Nunca llegan al motor de vuelo, así que cambiar uno no cambia ningún resultado ni marca nada como desactualizado, y no se pueden sobrescribir por simulación.

- **Velocidad máx. de aterrizaje**: un aterrizaje más rápido aparece como **Demasiado rápido** en la ficha de Aterrizaje, en el PDF y el CSV del resumen del vuelo, y en el Banco. Empieza en 20 ft/s (6,1 m/s), el tope de la franja habitual de un paracaídas principal.
- **Empuje/peso mínimo a la salida de la guía**: la ficha **Empuje/peso a la salida** está en verde en este valor o por encima y muestra **Por debajo del mínimo** por debajo. Empieza en 5.
- **Estabilidad: marginal desde**, **estable desde** y **sobreestable por encima de**: los tres bordes de las franjas de estabilidad, en calibres. Empiezan en 0,8, 1 y 6. Un margen por debajo del primero es inestable, del primero al segundo marginal, del segundo al tercero estable, y por encima del tercero sobreestable. Las mismas franjas colorean la cifra de estabilidad en la pestaña Diseño, en la cabecera, en los dibujos, a la salida de la guía en la pestaña Simulaciones, en las dos guías de motores y en el Banco. Los bordes se mantienen en orden: mover uno más allá de su vecino mueve al vecino con él.

## Modelo de vuelo {#flight-model}

También en la pestaña **Simulación**. Todo lo anterior decide cuándo _avisa_ un vuelo. Esto cambia lo que hace el vuelo.

- **Salida según las guías**: desactivado por defecto, que es el comportamiento propio de OpenRocket: el cohete permanece en la guía durante toda su longitud, estén donde estén las guías de lanzamiento o los botones de riel. OpenRocket calcula una longitud que tiene en cuenta las guías y luego no la usa, así que una guía montada por encima de la cola del cohete recibe un recorrido guiado que no tiene, y los botones de riel no se consideran en absoluto.

  Al activarlo, la fase guiada termina según una regla para cada tipo de guía. Una anilla de lanzamiento guía hasta que su extremo posterior sale de la varilla. Un raíl necesita dos botones de riel y solo guía hasta que sale el penúltimo, así que un único botón de riel no da ningún recorrido guiado. El lanzador de la simulación elige la guía: un **Riel** sigue los botones de riel y una **Varilla** las anillas de lanzamiento, así que un diseño con ambos va por el que elegiste. Un diseño que solo tiene el otro tipo va por ese. El cohete se libera en ese momento además de informarse allí, así que cambia el vuelo en sí, no solo el número. Espera que el cohete salga algo antes y con una velocidad de salida algo menor. Un diseño sin ninguna guía es una torre de lanzamiento y vuela igual en ambos casos.

  Es un ajuste y no una corrección porque el motor se prueba para que coincida con OpenRocket de escritorio vuelo a vuelo. Desactivado, una ejecución coincide exactamente con OpenRocket.

  Cambiarlo marca como **desactualizadas** todas las simulaciones que ya se han ejecutado.

## Motor de cálculo {#engine}

También en la pestaña **Simulación**. **Motor de cálculo** elige qué motor de física calcula todos los números de la aplicación: la estabilidad, las masas, los barridos aerodinámicos, los vuelos y las ejecuciones del optimizador.

- **Automático (OpenRocket)**: el predeterminado. El motor de OpenRocket compilado a WebAssembly, con su versión en JavaScript como alternativa en un navegador sin soporte de WebAssembly GC.
- **OpenRocket (WebAssembly)** y **OpenRocket (JavaScript)**: siempre una de esas dos versiones. Ambas dan los mismos resultados.
- **Astra (beta)**: el motor propio de AstraRocket, un motor nuevo escrito para esta aplicación. Se verifica frente a OpenRocket en cada cifra que calcula y coincide con él de cerca, pero es más reciente y se ha usado mucho menos en la práctica, así que se ofrece como beta. Un vuelo puede diferir ligeramente del de OpenRocket, sobre todo en las cifras que dependen del ángulo de ataque (la estabilidad, el CP y la actitud) de un cohete que se orienta al viento o gira; el apogeo, las velocidades y los tiempos de los eventos se mantienen cercanos. Si necesitas resultados que coincidan con OpenRocket de escritorio, quédate en una opción de OpenRocket.

Cambiar el motor pide confirmación y después recarga la aplicación. Tu diseño se conserva. La insignia de la cabecera muestra qué motor está en uso: **WASM** o **JS** para OpenRocket, **astra** para Astra. Una simulación volada con un motor aparece como **desactualizada** en el otro, así que vuelve a ejecutarla para obtener los números de ese motor.

Astra también vuela lo que OpenRocket no puede: las extensiones de arranque en el aire y Stop Simulation del escritorio, y las reglas de eventos, todo ajustado por simulación en [Reglas de vuelo (Astra)](./running-a-simulation.md#flight-rules), además de un aviso cuando una etapa se separa con un motor suyo todavía encendido.

La elección se guarda en este navegador. Si Astra no puede cargarse, la aplicación lo indica y ofrece Reintentar, como con OpenRocket; nunca cambia de motor por su cuenta.

**Menú ▸ Acerca de** muestra la versión de cada motor bajo la de la aplicación: la de OpenRocket como la versión publicada en la que se basa y los commits posteriores (por ejemplo **24.12-2533**, la versión 24.12 más 2533 commits), con el commit exacto enlazado más abajo, y la de Astra como su propio número de versión.

### Qué velocidad tiene cada motor {#engine-speed}

Tiempos de tres de los cohetes de ejemplo, medidos en Node en un ordenador de escritorio en diciembre de 2026 con Astra 0.7.1. En tu dispositivo serán distintos; lo que importa es la diferencia entre los motores.

| Diseño                      | Prueba      | Astra  | OpenRocket (WebAssembly) | OpenRocket (JavaScript) |
| --------------------------- | ----------- | ------ | ------------------------ | ----------------------- |
| Cohete sencillo             | un vuelo    | 4,2 ms | 76 ms                    | 200 ms                  |
|                             | 100 vuelos  | 0,24 s | 14,7 s                   | 38,2 s                  |
|                             | 1000 vuelos | 2,4 s  | 145 s                    | 375 s                   |
| Doble despliegue            | un vuelo    | 4,4 ms | 85 ms                    | 201 ms                  |
|                             | 100 vuelos  | 0,18 s | 10,3 s                   | 24,2 s                  |
|                             | 1000 vuelos | 1,8 s  | 103 s                    | 242 s                   |
| Dos etapas de alta potencia | un vuelo    | 6,3 ms | 74 ms                    | 197 ms                  |
|                             | 100 vuelos  | 0,28 s | 10,1 s                   | 26,9 s                  |
|                             | 1000 vuelos | 2,8 s  | 102 s                    | 271 s                   |

En un vuelo, Astra es entre 12 y 19 veces más rápido que la versión WebAssembly de OpenRocket y entre 31 y 47 veces más rápido que la versión JavaScript. La versión WebAssembly es a su vez entre 2,3 y 2,7 veces más rápida que la de JavaScript.

Las filas de 100 y 1000 vuelos vuelan un mismo diseño muchas veces en un solo lote, donde Astra gana más. La aplicación todavía no vuela por lotes: el optimizador y el barrido de deriva vuelan una simulación cada vez, así que ahí cabe esperar la diferencia de un solo vuelo.

## General {#general}

- **Tema**: Oscuro, Claro, Según el sistema (claro u oscuro según esté configurado tu dispositivo, y cambia cuando él cambia) o Luz de día (alto contraste), un tema claro con texto negro y colores más oscuros para leer la pantalla al sol en el campo. Oscuro por defecto. Las vistas 3D y el esquema siguen el tema; un esquema descargado o impreso conserva sus propios colores de impresión sea cual sea el tema. El botón ☀ de la cabecera cambia a Luz de día con un toque, y un segundo toque vuelve al tema que tenías.
- **Guardar la información de diseño (estadísticas) en el archivo**: escribe las cifras derivadas del diseño (masa, CG, CP, estabilidad) en un `.ork` guardado, para que las lean otros programas. OpenRocket de escritorio las pasa por alto y las pierde si guarda el archivo. Desactivado por defecto.
- **Preguntar dónde guardar cada archivo**: abre el diálogo de guardado del propio navegador en cada exportación, para que elijas el nombre y la carpeta. Activado por defecto, y solo aparece en los navegadores que tienen ese diálogo (Chrome y Edge). Desactivado, o en Firefox y Safari, los archivos van directamente a tu carpeta de descargas.
- **Borrar imágenes de calcomanías sin usar**: las [imágenes de calcomanías](./designing-a-rocket.md#decals) se guardan en tu navegador aparte de los diseños que las llevan, y se quedan cuando se borra el último diseño que usaba una. Esto busca las imágenes que no usa ningún diseño guardado, pieza guardada ni pieza copiada, indica cuántas son y cuánto espacio ocupan, y las quita cuando lo confirmas. Un archivo `.ork` que guardaste conserva su propia copia. Cierra antes las otras pestañas de la app: se perdería una imagen que solo usa el historial de deshacer de otra pestaña, así que el botón se niega mientras ve otra pestaña abierta. La misma limpieza también se ejecuta sola, como mucho una vez al día, cuando la app está abierta en una sola pestaña.

## Piloto {#flyer}

Quién vuela, para la [tarjeta de vuelo](./views-and-analysis.md#flight-card): tu **Nombre**, y cada organización con la que vuelas con tu **Número de socio** y la **Certificación más alta** que tienes en ella (Ninguna, o de Nivel 1 a 3). **+ Añadir membresía** añade una; elige **NAR**, **Tripoli** o **CAR** (Canadá), u **Otra** y escribe su nombre, para UKRA o un club propio. ✕ quita una.

La tarjeta lo imprime todo, y avisa cuando un vuelo necesita una certificación mayor que la más alta guardada aquí. Se guarda solo en este navegador, como cualquier otro ajuste, y va incluido en una [copia de seguridad](./faq.md).

## Restablecer {#reset}

Abajo en el diálogo hay dos botones: **Restablecer ‹pestaña›** repone solo la pestaña en la que estás (así que **Restablecer Unidades** toca las unidades y nada más), y **Restablecer todo** devuelve cada ajuste de cada pestaña a su valor por defecto. Restablecer todo pregunta antes, porque no se puede deshacer. **Restablecer Lanzamiento** y **Restablecer Materiales** también preguntan antes, porque esas pestañas guardan lo que introdujiste.
