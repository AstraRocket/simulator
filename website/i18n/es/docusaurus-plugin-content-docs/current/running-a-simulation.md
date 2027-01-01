---
title: "Ejecutar una simulación"
sidebar_position: 12
---

Las simulaciones están en la pestaña **Simulaciones**: una tabla con una fila por simulación. En una pantalla ancha, el editor de la simulación seleccionada ocupa una columna a la derecha de la tabla; en un teléfono queda debajo de la tabla. Una simulación es una [configuración de vuelo](./flight-configurations.md) (los motores, la recuperación y las etapas) volada bajo unas condiciones de lanzamiento, así que cada fila guarda su propio nombre, la configuración que vuela, sus condiciones y su último resultado. Puedes mantener **varias simulaciones con nombre** para un mismo diseño (por ejemplo, distintos motores o campos de vuelo), **duplicar** una como punto de partida y eliminarlas. La barra de herramientas sobre la tabla tiene **＋ Nueva**, **Duplicar simulación** y el botón rojo **Eliminar simulación**. Duplicar y Eliminar actúan sobre todas las filas seleccionadas, o sobre la actual si no hay ninguna seleccionada. Cada copia va justo después de la fila de la que sale, y las copias de varias filas quedan seleccionadas. Duplicar pregunta antes si **Confirmar la duplicación de simulaciones** está activado, y Eliminar si lo está **Confirmar la eliminación de simulaciones**, ambos en [Ajustes ▸ Simulación](./settings.md#simulation-defaults) y ambos activados por defecto. El espacio de trabajo siempre conserva al menos una simulación, así que Eliminar se desactiva cuando solo queda una, o cuando todas las filas están seleccionadas.

**Ejecutar desactualizadas (N)**, en la barra de herramientas, vuela todas las simulaciones que nunca se han ejecutado o cuyo resultado está desactualizado; N es cuántas son. No tiene en cuenta las casillas, y se desactiva cuando todas las simulaciones están al día.

Una fila que tiene resultado termina en un botón 📊, **Ver resultados**, que abre la pestaña Resultados con esa simulación.

**Columnas**, en la barra de herramientas, elige qué columnas muestra la tabla, entre todas las cifras que ofrecen los resultados: el apogeo, las velocidades, la aceleración y el Mach, Max-Q, la q·α máx., el alabeo máx., el CD en Max-Q, el margen mínimo y máximo durante el empuje, las cifras de salida de la guía, el viento máx., la longitud de guía necesaria, los tiempos, el retardo óptimo, las velocidades de despliegue y de aterrizaje, y la distancia recorrida. La tabla se desplaza de lado cuando no caben. Arrastra el encabezado de una columna sobre otro para moverla allí, o usa los botones ◀ ▶ que tiene al lado en el menú. Una columna que activas va la última. **Nombre** se puede mover pero no ocultar. Tu elección y tu orden se recuerdan en este navegador. Las columnas que se calculan a partir de las muestras del vuelo (Max-Q, q·α máx., alabeo máx., el CD en Max-Q, los márgenes durante el empuje, el tiempo de salida, el empuje/peso, el margen y el ángulo, y la distancia recorrida) quedan en blanco en una simulación que solo tiene un resumen de un archivo, hasta que se ejecuta aquí.

Las filas se seleccionan como en una lista de archivos: haz clic en una fila para elegirla sola, **Ctrl+clic** (**⌘+clic** en un Mac) para añadir o quitar una fila, y **Mayús+clic** para elegir todas las filas desde la actual hasta la que pulses. Las casillas hacen lo mismo, para una pantalla táctil. La selección elige qué filas vuela **Simular**, sobre qué filas actúan **Duplicar** y **Eliminar**, y qué filas cambia el editor. Con más de una seleccionada, el editor indica _Editando N simulaciones seleccionadas_, y el campo que cambies se aplica a todas, también la configuración. Los nombres son de cada simulación. Un campo en el que las simulaciones seleccionadas difieren lo indica, y cambiarlo les da a todas el valor nuevo.

**⬇ CSV**, en la barra de herramientas, descarga la **tabla de simulaciones**: cada simulación en una fila, con su configuración, motores, estado y resultados (apogeo, velocidades, tiempos, Max-Q, q·α máx. y alabeo máx.) en tus unidades; la q·α máx. va en tu unidad de presión por tu unidad de ángulo, como dice la cabecera de su columna. Una simulación que no ha volado aparece con las cifras en blanco, y una desactualizada aparece marcada como tal, porque sus cifras describen el diseño anterior a tus últimos cambios.

## Elige qué vuela {#pick-what-it-flies}

El selector en la parte superior del editor elige qué [configuración de vuelo](./flight-configurations.md) vuela la fila, o cada fila seleccionada; los motores que lleva se detallan debajo. La columna **Configuración** de la tabla la muestra pero no la cambia. **Editar motores…** abre la pestaña Configuraciones en esa configuración.

Varias filas pueden volar la misma configuración, que es justo para lo que están: cambia un motor una vez y todos los vuelos que la usan quedan marcados para volver a ejecutarse. Dos filas que deban volar motores distintos necesitan dos configuraciones, una para cada una.

## Configura el lanzamiento {#set-up-the-launch}

Cada simulación tiene su propia configuración de lanzamiento, agrupada en tarjetas:

- **Raíl de lanzamiento**, **Varilla de lanzamiento** o **Guía de lanzamiento**: longitud, ángulo respecto a la vertical y dirección (o «lanzar contra el viento»). La tarjeta toma el nombre de las guías del diseño: los botones de riel van en un raíl, las anillas de lanzamiento en una varilla, y un diseño sin ninguna de las dos, o con ambas, dice guía. La misma palabra se usa en los resultados, los eventos de vuelo, los avisos y el informe.
- **Sitio de lanzamiento**: altitud, latitud y longitud, además de las [ubicaciones guardadas](#saved-locations) y un [mapa](#the-map).
- **Atmósfera**: estándar ISA, o temperatura, presión y humedad personalizadas, o rellenarlas junto con el viento a partir de un [pronóstico del tiempo](#weather). La **presión** es la presión _en el sitio_, no la cifra reducida al nivel del mar que suelen dar las aplicaciones del tiempo y los partes de aeropuerto. Una presión escrita muy por encima de la presión estándar para la altitud del sitio muestra una nota en ámbar bajo el campo que lo indica, porque así se ve una cifra a nivel del mar en un campo alto. La nota nunca impide simular, ya que el valor puede ser correcto.
- **Viento**: velocidad media, rachas (desviación estándar) y dirección; o un perfil de viento **multinivel** que varía con la altitud.
- **Modelo de Tierra**: plana, esférica o WGS84 (afecta a los vuelos largos o muy altos), y **Gravedad**: WGS84 o **Constante**. Constante pide un valor de **g**.

Las simulaciones nuevas parten de los valores por defecto de tus [Ajustes](./settings.md) globales.

### Brújula {#compass}

La tarjeta **Brújula** dibuja la preparación de dos maneras: desde arriba, la varilla y el viento de la rampa sobre una rosa de los vientos, y de lado, la varilla inclinada hacia el viento o en sentido contrario. **Ver la plataforma en 3D** abre la propia plataforma. La dirección del viento es de dónde **viene**, y la de la varilla, hacia dónde **se inclina**.

Con **Norte: Magnético** puedes escribir las lecturas de una brújula de mano. Se convierten con la declinación magnética del sitio, del World Magnetic Model 2025, calculada en la aplicación sin conexión, así que hacen falta la latitud y la longitud del sitio. Los rumbos se guardan siempre desde el norte geográfico.

### Ubicaciones guardadas {#saved-locations}

El lugar de lanzamiento es una propiedad del **campo**, no de un vuelo, así que no hace falta volver a teclearlo cada vez. La fila superior de la tarjeta **Sitio de lanzamiento** los guarda y los recupera:

- **🔍 Buscar un lugar** fija el sitio a partir de un nombre de lugar, un código postal, unas coordenadas pegadas o un enlace de mapa. Un nombre o código postal se busca con el buscador de lugares de Open-Meteo, igual que se consulta el tiempo, y muestra las coincidencias con su altitud; elegir una fija la latitud, la longitud y la altitud en una sola edición. Las coordenadas y los enlaces de Google, Apple, OpenStreetMap o Bing se leen en la aplicación y no se envían a ninguna parte; solo se consulta la altitud de ese punto. Si no se encuentra la altitud, como cuando no hay conexión, la altitud queda en blanco en vez de conservar la del sitio anterior. Un enlace acortado (`maps.app.goo.gl/…`) oculta el lugar tras una redirección, así que ábrelo y pega la dirección completa. Los nombres de lugares son de GeoNames, con licencia CC BY 4.0.
- **💾 Guardar esta ubicación** almacena los tres campos del lugar con un nombre. Guardar con un nombre que ya usaste actualiza esa ubicación en lugar de añadir una segunda que no podrías distinguir en la lista.
- El **desplegable** aplica la latitud, la longitud y la altitud de una ubicación guardada. Es una edición normal, así que se deshace como cualquier otra. Muestra **Ubicación personalizada** siempre que los campos no coincidan con ninguna ubicación guardada, reconocido a partir de los propios números, así que sigue siendo correcto tanto si los escribiste, como si los importaste de un `.ork` o usaste 📍 **Usar mi ubicación**. Si eliges tú **Ubicación personalizada**, los tres campos del lugar vuelven a los valores por defecto de lanzamiento de tus [Ajustes](./settings.md): el **Centro Espacial Kennedy**, salvo que los hayas cambiado. Úsala cuando estés en un sitio nuevo y prefieras partir de un lugar conocido en vez de corregir uno a uno los números de una ubicación guardada. El mapa tiene un lugar donde abrirse y los tres campos siguen rellenos, así que la ejecución nunca se rechaza por un campo en blanco. También es una edición normal, así que deshacer recupera el lugar anterior.
- **⚙ Gestionar ubicaciones guardadas** es una biblioteca de dos paneles: las ubicaciones a la izquierda con sus coordenadas, para poder distinguir dos campos de nombre parecido, y la seleccionada abierta a la derecha. El editor es la ubicación entera (nombre, latitud, longitud, altitud y el mapa), porque una coordenada mal escrita es lo que más veces hay que corregir. **Guardar** la escribe y la deja seleccionada, **Descartar** la devuelve a como estaba almacenada, y pasar a otra ubicación con cambios sin guardar pregunta antes. **Usar** aplica la ubicación seleccionada a la simulación que tengas abierta, y se rechaza mientras haya cambios sin guardar, porque aplica un lugar que has _guardado_. **Nueva ubicación** crea una escribiendo los números. La misma biblioteca está en **menú → Ubicaciones de lanzamiento**, junto al panel de motores, así que puedes consultar tus ubicaciones sin abrir antes una simulación, y **Nueva ubicación** es la forma de añadir una desde ahí, donde no hay campos de lanzamiento en pantalla desde los que guardarla.

La altitud se muestra y se edita en la unidad que uses en la tarjeta **Sitio de lanzamiento**, así que un campo a 6.004 ft se lee igual en los dos sitios. La latitud y la longitud van siempre en grados, y las dos son obligatorias: 0°, 0° es un punto del golfo de Guinea, no «sin definir». Junto a cada una, la unidad indica el hemisferio en el que el signo pone el sitio (**° N** o **° S**, **° E** o **° O**) mientras escribes, así que un signo menos olvidado se ve al momento.

### El mapa {#the-map}

Una latitud y una longitud son difíciles de comprobar leyéndolas, y un signo menos que se pierde lleva un campo al otro lado del mundo, así que el lugar tiene un mapa: **🗺 Ver en el mapa**, en la tarjeta **Sitio de lanzamiento**, lo abre, y el editor de ubicaciones lleva uno junto a sus campos.

- **Satélite o callejero.** Las imágenes de satélite vienen por defecto, porque un campo de club suele verse en ellas y no en un callejero. La capa de calles muestra los caminos y el pueblo más cercano. Las dos vienen de los servicios de mapas de Esri; la capa de calles está construida sobre datos de OpenStreetMap y los acredita. La aplicación no usa los servidores de teselas de OpenStreetMap. Puedes añadir tu propia clave gratuita de Esri en **[Ajustes](./settings.md#esri-key)**; hasta que lo hagas, una nota bajo los botones de capa lo indica.
- **Al hacer clic en el mapa se fijan las coordenadas**, con cuatro decimales (unos 10 m, la misma precisión que escribe 📍 Usar mi ubicación). Es la única forma de introducir un campo sin coordenadas publicadas, y es una edición normal, así que se deshace como cualquier otra. Arrastra para desplazarte, y usa la rueda o **+** / **−** para acercar; un arrastre nunca cuenta como un clic.
- **Al escribir se mueve el marcador**, así que el mapa y los campos siempre muestran el mismo punto.

Las teselas que ya has mirado quedan guardadas en la aplicación, así que una ubicación que consultaste en casa se dibuja igual en el campo sin cobertura. Un lugar que nunca has visto no se puede dibujar sin conexión. El mapa lo indica y pasa a una cuadrícula de coordenadas, que sigue situando el punto por hemisferios. Las teselas vienen de Esri, y solo se piden las de la zona que estás viendo. Consulta **[Sin conexión e instalación](./offline-and-installing.md)**.

Una ubicación guarda **solo el lugar**. La guía, el viento y la atmósfera cambian de un día a otro, así que una ubicación no los guarda. Las ubicaciones viven en este navegador y en este dispositivo, como tus motores y materiales personalizados; no se sube nada.

### El tiempo de Open-Meteo {#weather}

**Obtener el tiempo…**, en la tarjeta Atmósfera, rellena las condiciones de lanzamiento con un pronóstico de [Open-Meteo](https://open-meteo.com/) para el sitio de lanzamiento. Indica primero la latitud, la longitud y la altitud del sitio, elige una fecha y una hora en la hora local del sitio y pulsa **Consultar**.

El diálogo muestra lo que ha encontrado, cada cosa con su casilla, y no cambia nada hasta que pulsas **Aplicar**:

- **Temperatura**, **Presión** y **Humedad** en la plataforma. La presión es la presión a la altitud del sitio, no la cifra a nivel del mar que da un parte meteorológico.
- **Viento**: el viento a 10 m sobre la plataforma, los vientos a 80, 120 y 180 m por encima, y el viento en cada uno de los niveles de presión de Open-Meteo más arriba, escritos como un perfil de viento multinivel medido desde el nivel del mar. La turbulencia en la plataforma se estima a partir de las ráfagas, y los niveles superiores reciben un 10 %. Los campos de viento medio también se rellenan con el viento de la plataforma.
- **Atmósfera en altura**: temperatura, presión y humedad en cada nivel de presión por encima de la plataforma. Si la aplicas, el vuelo usa esta atmósfera en lugar del estándar ISA por encima del sitio. La tarjeta Atmósfera la muestra como **Atmósfera pronosticada hasta** una altura, con **Quitar** para volver a la estándar.

Las fechas desde unos tres meses atrás hasta 15 días por delante usan el pronóstico. Las fechas anteriores, hasta 1940, usan el registro histórico de Open-Meteo, que solo tiene valores de superficie, así que no se ofrecen ni el perfil de viento ni la atmósfera en altura. Cuando la altitud del sitio y la altura del terreno de Open-Meteo difieren en más de 30 m, el diálogo ofrece usar la altura del terreno como altitud del sitio, y los valores que muestra siguen esa elección.

El diálogo indica cuándo se consultó la respuesta. Una respuesta se reutiliza durante 30 minutos para el mismo lugar y las mismas fechas, ya que el modelo de pronóstico más rápido publica una nueva pasada cada hora; el diálogo indica cuándo se ha reutilizado, y **Consultar de nuevo** vuelve a preguntar a Open-Meteo de todos modos.

Debajo, para la misma hora, el diálogo muestra la **nubosidad** pronosticada (total y baja) y la **visibilidad** (solo en fechas de pronóstico; el registro histórico no la tiene). Son información para decidir si se vuela, no datos de entrada: nada en un vuelo las lee, así que no tienen casilla y nunca se aplican. El permiso del campo y el RSO deciden si el cielo es adecuado.

Un pronóstico es una estimación de un modelo. Aplicarlo es una edición normal que se deshace como cualquier otra, y los resultados volados con las condiciones anteriores aparecen como desactualizados.

Después, la tarjeta Atmósfera indica de dónde salieron los valores, por ejemplo _Pronóstico de Open-Meteo para 5 oct 2026, 12:00 MDT en 39,739°, -104,990°, consultado 4 oct 2026, 9:14 MDT_, con el crédito de Open-Meteo, y añade una nota cuando ocurre algo de esto:

- **Editado después de aplicarlo**: se ha cambiado un valor que había rellenado el pronóstico.
- **El sitio de lanzamiento ha cambiado**: la latitud o la longitud ya no son las del lugar del pronóstico.
- **Consultado hace más de 3 horas**: el pronóstico es para un momento que aún no ha llegado, y Open-Meteo probablemente ya ha publicado uno más reciente.

**Actualizar…** abre el diálogo en la misma fecha y hora con las mismas casillas marcadas y consulta de inmediato; no cambia nada hasta que pulsas Aplicar. Una actualización que devuelve los mismos valores deja tus resultados vigentes. El registro se guarda con la simulación y en un `.ork`.

**El servicio.** Las solicitudes van de tu navegador a Open-Meteo solo cuando pulsas Consultar, y llevan las coordenadas y la altitud del sitio y la fecha elegida. No identifican esta aplicación ni el sitio desde el que se sirve. Sin clave de API, la aplicación usa el servicio gratuito de Open-Meteo, que es para uso no comercial y tiene límites diarios. Si tienes un plan de pago de Open-Meteo, introduce su clave en [Ajustes](./settings.md#open-meteo-key), al final de la tarjeta Atmósfera de la pestaña Lanzamiento. La clave solo se guarda en este navegador y nunca se guarda en un diseño ni en un `.ork`. Los datos meteorológicos son de Open-Meteo.com con licencia CC BY 4.0, y el diálogo lo acredita.

La atmósfera pronosticada es un añadido de esta aplicación. OpenRocket de escritorio usa el estándar ISA por encima del sitio, y un `.ork` guardado aquí lleva los niveles como una extensión que OpenRocket de escritorio ignora.

## Datos aerodinámicos propios {#custom-aero}

Una simulación puede volar con cifras de arrastre o de estabilidad que tú das en lugar de las calculadas, sacadas de CFD, de un túnel de viento o de otra herramienta, como hace OpenRocket de escritorio 26.11. En **Opciones de simulación**, **Datos aerodinámicos propios** tiene una **Tabla de arrastre** y una **Tabla de estabilidad**, cada una con **Subir CSV**, y luego **Reemplazar** y **Quitar** cuando ya hay una. **Mostrar** despliega la tabla debajo, y **Descargar** la guarda como CSV con el nombre con el que llegó; eso funciona también con una tabla que trajo un `.ork` de escritorio, así que puedes sacarla, editarla y volver a subirla. Cada tabla pertenece a la simulación a la que se subió; un duplicado la conserva.

El archivo es un CSV cuya primera fila nombra las columnas:

- **Tabla de arrastre**: `mach` y `cd`.
- **Tabla de estabilidad**: `mach`, `cn`, `cm` y `cp`.
- Cualquiera de las dos puede añadir `aoa` (ángulo de ataque, en grados) cuando los valores cambian con él.

`cd`, `cn` y `cm` son coeficientes; `cp` es el centro de presión en **metros desde la punta del morro**. Un `cp` en calibres o en pulgadas se lee como metros sin ninguna queja y da una estabilidad completamente errónea, así que compruébalo.

Cuando hay una tabla, su fila muestra el intervalo que cubre, por ejemplo «Mach 0,3 a 2, AoA 0° a 10°». Más allá del final de una tabla, el vuelo mantiene los últimos valores de la tabla, como hace OpenRocket de escritorio. Un vuelo que va más rápido que el Mach máximo de la tabla, o que pasa de su mayor ángulo de ataque antes de la recuperación, recibe un aviso en la pestaña Resultados, porque las cifras a partir de ese punto son una suposición. Empezar por debajo del primer Mach de la tabla es normal (todo vuelo empieza en Mach 0) y no se señala.

Una tabla de arrastre da un único coeficiente de arrastre total. El vuelo lo cuenta entero como arrastre por fricción, así que en la gráfica de vuelo el coeficiente de arrastre por fricción es igual al total y los arrastres de presión y de base marcan 0; la gráfica lo indica cuando se muestran. La vista **Análisis aerodinámico** siempre trabaja a partir del diseño con Barrowman extendido, y lo indica cuando la simulación activa vuela con una tabla.

Una tabla que aún no se ha subido muestra un breve ejemplo del formato bajo su fila. El selector admite archivos `.csv`, `.txt` y `.dat`.

Los campos se separan con comas, puntos y comas o tabuladores, según la primera fila; los nombres de columna no distinguen mayúsculas, espacios ni guiones bajos, y una línea que empieza por `#` es un comentario. Como el separador sale de la primera fila, un archivo con puntos y comas o tabuladores que empieza con un comentario se lee como separado por comas, también en OpenRocket de escritorio; se rechaza indicando ese motivo, así que mueve el comentario debajo de la cabecera. Un archivo que no encaja se rechaza indicando la línea y la columna culpables, y la simulación conserva lo que tenía. Las reglas son las de OpenRocket de escritorio, así que una tabla que acepta él se acepta aquí.

La tabla se guarda dentro del `.ork`, en la forma en que la escribe OpenRocket de escritorio, así que un archivo abierto en cualquiera de los dos vuela igual. Una simulación que vuela con una tabla lleva la etiqueta **Aero propia** en la tabla de simulaciones, y su **Método de cálculo** nombra lo que sustituye la tabla. Un archivo de escritorio que solo nombra su CSV mediante una ruta de ese ordenador, sin copia dentro, se abre marcado como desactualizado y con la ruta a la vista; sube ese CSV para volarlo aquí.

## Reglas de vuelo (Astra) {#flight-rules}

La tarjeta **Reglas de vuelo (Astra)**, debajo de las opciones de simulación, reúne lo que solo vuela el [motor Astra](./settings.md#engine). Astra está en beta. La tarjeta solo aparece con Astra: con un motor de OpenRocket seleccionado se oculta, y los vuelos de OpenRocket ignoran todo lo que contiene, así que el vuelo es el mismo que sin ella.

- **Arranque en el aire**: la extensión de arranque en el aire de OpenRocket de escritorio. El vuelo empieza a la **altitud inicial** por encima del lugar de lanzamiento, ya moviéndose a la **velocidad inicial** a lo largo del cohete. Un arranque en el aire vacío de un archivo de escritorio empieza a 100 m y 50 m/s, como en el escritorio.
- **Detener la simulación**: la extensión Stop Simulation de OpenRocket de escritorio. El vuelo termina en el **tiempo de parada**, en segundos enteros como lo lee el escritorio, o tras el número de **pasos**, lo que llegue antes. Ambos se aplican siempre; los valores por defecto del escritorio son 10 s y 5.000 pasos.
- **Control de alabeo**: la extensión Roll Control de OpenRocket de escritorio. Desde el **tiempo de inicio**, un controlador PI gira la inclinación del **conjunto de aletas** que nombres (el escritorio lo busca por su nombre exacto) para mantener el **alabeo objetivo**, no más rápido que la **velocidad de aleta** y dentro del **ángulo máximo de aleta**; un conjunto de aletas gira como mucho 15°. **KP** y **KI** son sus ganancias, y se rellenan los valores por defecto del escritorio. Si ningún conjunto de aletas tiene ese nombre, el vuelo se rechaza.

Las tres se guardan en el `.ork` tal como las guarda OpenRocket de escritorio, así que un archivo que las usa vuela igual en el escritorio y aquí con Astra. Un archivo de escritorio que las tiene se abre con una nota que indica que solo funcionan con Astra; las demás extensiones de escritorio, como los scripts, siguen sin funcionar en ningún motor aquí.

Las **reglas de eventos** son propias de esta aplicación y se guardan con la simulación, no en el `.ork`. Añade una con **+ Detener**, **+ Encender** o **+ Desplegar**:

- **Detener el vuelo en** un evento: la salida de la guía de lanzamiento, el fin de combustión, la separación de etapa, el apogeo o un despliegue de recuperación. El vuelo de cada etapa se detiene en su propio primer evento de ese tipo.
- **Encender etapa**: una etapa por encima de aquella con la que despega el cohete (esa se enciende en el lanzamiento, antes de que ninguna regla pueda actuar, así que no se ofrece): los motores de la etapa se encienden cuando la altitud **sube por encima de** o **baja de** un valor, o la velocidad lo hace, más un retardo opcional. Es un arranque en el aire para una etapa superior, como encender una etapa sustentadora cuando el planeo la ha frenado a una velocidad dada.
- **Desplegar** un dispositivo de recuperación cuando la altitud o la velocidad cruza un valor, más un retardo opcional.

Una regla actúa cuando la lectura **cruza** su valor después de que el cohete deja la guía de lanzamiento, una vez por vuelo: «la velocidad baja de 50 m/s» espera a que el cohete vaya antes más rápido, así que nunca se dispara en la rampa. Una regla para una etapa o un dispositivo de recuperación **sustituye** el encendido propio de esa etapa o el evento de despliegue propio de ese dispositivo, de modo que vuela lo que dice la regla. Si se borra la pieza que nombra una regla, la regla lo indica y el vuelo se rechaza hasta que elijas otra.

Cambiar cualquier cosa de la tarjeta marca como desactualizados los resultados de Astra de la simulación. Los resultados volados con OpenRocket no se ven afectados.

## Ejecútala {#run-it}

Pulsa **Simular vuelo**. El vuelo se calcula en un **Web Worker** en segundo plano, así que la interfaz sigue respondiendo. Mientras calcula (normalmente bastante menos de un segundo), el botón dice **Cancelar ejecución** y la fila de la simulación muestra **Ejecutando**. Al terminar, se abre la pestaña **Resultados** con sus vistas de **Resumen**, **Gráficos de vuelo**, **Ruta 3D**, **Traza en tierra**, **Aterrizaje**, **Entorno** y **Tarjeta de vuelo** (consulta [Vistas y análisis](./views-and-analysis.md)).

### Cuándo se rechaza una ejecución {#when-a-run-is-refused}

Un vuelo que no se puede calcular correctamente no se vuela. El botón de simular explica el motivo y nombra la pieza, el campo o la simulación culpable.

Hay dos tipos de problema, y se comportan de forma distinta:

**Los fallos del diseño** detienen todo, porque todas las simulaciones comparten un mismo cohete:

- **Sin soporte de motor**: no hay dónde alojar un motor. Añade uno (consulta [Diseñar un cohete](./designing-a-rocket.md#motor-mount)).
- **Una dimensión obligatoria vale cero**: se nombra la pieza y cuál de sus dimensiones falla. Consulta [Dimensiones obligatorias](./designing-a-rocket.md#required-dimensions).
- **La inclinación de la aleta mete la raíz dentro del cuerpo**: el **Ángulo de inclinación** de un juego de aletas mete la parte delantera de su cuerda raíz dentro del tubo del cuerpo. Se nombra el juego de aletas. Reduce el **Ángulo de inclinación** o acorta la **Cuerda de raíz**.

**Los fallos de una simulación** solo descartan esa fila. Selecciona seis y ejecútalas: las buenas vuelan, y el botón te dice cuáles se quedan fuera y por qué.

- **Sin motor utilizable**: no hay nada cargado en el soporte principal, o un `.ork` importado cuyo motor no se pudo emparejar con una curva de empuje.
- **Un campo de lanzamiento obligatorio está en blanco**: longitud del raíl o de la varilla, ángulo del raíl o de la varilla, altitud del sitio, latitud o longitud y, con viento de un solo nivel, velocidad del viento y desviación estándar del viento (un perfil de viento sustituye a esos dos). No tienen un valor por defecto razonable, así que se nombran en lugar de adivinarse.
- **Dos niveles de viento a la misma altitud**: el perfil de viento multinivel tiene dos filas a la misma altitud. Cambia o quita una en el **Editor de perfil de viento**.
- **Condiciones de lanzamiento fuera de los códigos de seguridad**: guía a más de 30° de la vertical en un cohete modelo o a más de 20° en uno de alta potencia, o viento en superficie por encima de 20 mph. Consulta [Límites de seguridad](#safety-limits) más abajo.

El botón solo se desactiva cuando _nada_ de lo seleccionado puede volar. Si no, sigue activo, cuenta las filas que realmente se van a ejecutar y nombra las que omite. Una fila que no puede volar no detiene a las demás.

### Límites de seguridad {#safety-limits}

Las condiciones de lanzamiento se contrastan con los códigos de seguridad de la **NAR** y **Tripoli**, y dos campos no admiten valores más allá de ellos:

- **Ángulo de la guía** (raíl o varilla): dentro de **30°** de la vertical en un cohete modelo, y dentro de **20°** en un cohete de alta potencia.
- **Velocidad del viento**: igual o inferior a **20 mph** (32 km/h).

Qué ángulo se aplica depende de la configuración de vuelo que vuela la simulación. Es de alta potencia cuando algún motor tiene más de 160 N·s de impulso total o más de 80 N de empuje medio, cuando los motores juntos suman más de 320 N·s o más de 125 g de propulsante, o cuando el cohete pesa más de 1500 g al despegar; si no, es un cohete modelo. La indicación bajo el campo del ángulo dice qué código se aplica. En Ajustes, donde los valores por defecto sirven para todas las configuraciones, el campo se detiene en 30° y la indicación da los dos límites.

Los códigos los expresan en unidades imperiales, así que las cifras métricas que muestra la aplicación son conversiones exactas y no números redondos. Los campos se recortan mientras escribes, y un archivo `.ork` que llegue fuera de estos límites aparece en el aviso de importación en lugar de volarse sin más.

Solo se juzga el viento **en la rampa**. En un perfil multinivel es la capa del suelo; los vientos en altura no se usan para decidir un lanzamiento, porque nadie los mide en el campo de vuelo. La desviación estándar de las ráfagas tampoco se comprueba. Los códigos tratan la velocidad del viento, y una media dentro del límite con ráfagas por encima es un juicio que la aplicación no hace.

Son límites de vuelo, no de modelado. Tratan de si el lanzamiento debería ocurrir, así que, a diferencia de la geometría de tu cohete, los valores de un archivo no se aceptan tal cual. Las condiciones de un archivo que estén fuera de límites se señalan, y la ejecución se rechaza hasta que vuelvan a estar dentro.

Estas dos comprobaciones son además las _únicas_ reglas de seguridad que la aplicación impone. Qué modela y qué no modela la simulación, y qué verificar en el cohete real antes de volarlo, está en [Seguridad](./safety.md).

## Interpreta los resultados {#read-the-results}

Al ejecutar se abre la pestaña **Resultados** con el vuelo que acabas de ejecutar, ya sea una simulación o un lote. Se abre en **Resumen**; para abrir otra vista, cambia **Al terminar una simulación, abrir** en **Ajustes ▸ Simulación**.

Con el motor Astra, **Ejecutar todos los modelos**, bajo el botón de ejecutar y junto a **Simular** en la barra superior, vuela la simulación elegida una vez con cada modelo aerodinámico, todos con el mismo viento. **Resultados ▸ Resumen** muestra entonces una tabla con todas las cifras: una línea por modelo, con la diferencia de cada uno respecto al modelo propio de la simulación. Ocupa el lugar de las fichas del resumen, así que también lleva sus avisos, como **Inestable** o **Demasiado rápido**. **Columnas**, en la tarjeta, elige qué cifras se muestran ahí y en la comparación del PDF; tu elección se recuerda en este navegador. Le sigue **Comparación de eventos de vuelo**: cada evento una vez, con una línea debajo para el tiempo, la altitud, las velocidades y la distancia de cada modelo, y la diferencia entre paréntesis. Un modelo sin ese evento deja su línea en blanco. Los eventos de vuelo de cada modelo van al final, y el panel lateral sigue mostrando las fichas de cada modelo. Con un solo modelo activado, Resumen vuelve a mostrar sus fichas. No se añade ninguna simulación a la lista, y la simulación conserva como resultado el vuelo de su propio modelo. Los **Gráficos de vuelo**, la **Ruta 3D**, la **Traza en tierra** y el **Aterrizaje** dibujan una línea por modelo hasta que vuelvas a ejecutar la simulación. En la ruta 3D ambos usan los mismos colores de empuje, inercia y descenso, y la trayectoria del otro modelo lleva un borde blanco. Un botón por modelo, junto a los botones de las vistas de Resultados, lo activa o desactiva en todas ellas y en lo que guardan **⬇ CSV** y **⬇ PDF**. Al principio están todos activados, y siempre queda al menos uno. Con el modelo propio de la simulación desactivado, el vuelo del otro modelo ocupa su lugar en todas partes, también en las nuevas predicciones de aterrizaje; el barrido de **Deriva**, que vuela el modelo propio de la simulación, no se ofrece entonces. La comparación no se guarda con el diseño.

Una tarjeta **Antes de volar** encabeza los resultados: qué son estos números (estimaciones de un modelo, no una hoja de vuelo), qué cosas el modelo nunca tuvo (el flutter de las aletas, las cargas estructurales, el inflado del paracaídas y su golpe de apertura, el comportamiento de tu motor el día del lanzamiento) y el recordatorio de pesar y equilibrar el cohete que realmente construiste e introducir esas medidas como anulaciones antes de fiarte del margen. Enlaza con **[Seguridad](./safety.md)**. Va delante de los números porque conviene saber cuánto fiarse de ellos antes de leerlos.

Pulsa su encabezado para plegar la explicación. Plegarla te pide confirmar que has leído las notas, porque el estado plegado se recuerda y las notas no se vuelven a ofrecer en este navegador. Cancelar deja la tarjeta abierta, y volver a abrirla no pregunta nada. El propio encabezado nunca se pliega, así que el símbolo de aviso y las palabras siguen sobre los números en ambos casos.

Debajo, los resultados se muestran como fichas, en orden aproximadamente cronológico del vuelo, e incluyen:

- **Salida del raíl** (**Salida de la varilla** o **Salida de la guía**, según las guías del diseño): la velocidad al salir de la guía, marcada si está por debajo de tu mínimo de seguridad
- **Margen estático al salir del raíl** (**de la varilla** o **de la guía**, según las guías del diseño): el margen de estabilidad en calibres en el momento en que el cohete sale de la guía, con el CP en ese momento, marcado como estable, marginal, inestable o sobreestable con las mismas franjas que la franja Información. La estabilidad de la franja Información es la del cohete en la rampa; esta usa la velocidad real y el motor parcialmente quemado.
- **Tiempo a la salida**, **empuje/peso a la salida** y **ángulo de ataque a la salida**: cuándo salió el cohete de la guía, cuánto empujaba el motor frente a su peso en ese momento y el ángulo con que le llegaba el flujo de aire. Ese ángulo es la orientación hacia el viento, volada con el viento de la propia simulación, y se marca por encima del límite habitual de 20°.
- **Viento máx. para 20°**: el viento constante que desviaría el flujo de aire 20° a la velocidad de salida de la guía (esa velocidad por tan 20°)
- **Longitud de raíl necesaria** (**de varilla** o **de lanzador**, según las guías del diseño): qué longitud de guía necesita este cohete para salir de ella a tu velocidad mínima de salida de **Ajustes > Simulación**. El motor de vuelo lo calcula volando una breve prueba adicional del mismo cohete en una guía muy larga. Se marca cuando es más larga que la guía que has puesto, o cuando ninguna guía basta porque el motor se apaga antes.
- **Retardo óptimo**, con el retardo con el que disparó de verdad el motor debajo, y **tiempo hasta el apogeo**, que queda vacío en un vuelo que se detuvo mientras todavía subía
- **Apogeo** (altitud máxima) y **velocidad / aceleración / Mach máximos**. Un vuelo que se detuvo mientras el cohete todavía subía, cortado por el **Tiempo máx. de sim.** o por un fallo, nunca llegó a un apogeo: su última altura es solo el punto más alto registrado, así que el recuadro dice **Máxima registrada** en lugar de **Apogeo**, y lo mismo las guías de motores, la tarjeta de lanzamiento y los informes.
- **Vel. despliegue** (marcada si supera tu umbral de aviso; en verde cuando es suficientemente baja). En un diseño de [despliegue dual](./designing-a-rocket.md#dual-deployment) el motor de vuelo juzga el principal y el piloto contra sus propios umbrales, y devuelve un aviso por cada uno.
- **Aterrizaje**: la velocidad de aterrizaje, sus componentes vertical y horizontal, y si el cohete **Aterrizó** con un dispositivo de recuperación abierto, bajó con **No se desplegó la recuperación** o no aterrizó dentro del tiempo de la simulación. Después, **Tiempo de vuelo** y **Distancia** recorrida
- **Max-Q**, el pico de presión dinámica de todo el vuelo. El motor no lo registra, así que se deriva de la densidad del aire y la velocidad del sonido que la simulación ya lleva; es la carga máxima que tiene que soportar el fuselaje. Un resultado sin densidad del aire almacenada no informa Max-Q en vez de dar un cero.
- **q·α máx.**, el mayor producto de presión dinámica por ángulo de ataque mientras el cohete aún vuela hacia delante (hasta la primera apertura; sin ella, hasta el punto más alto del vuelo, de modo que cuenta un motor que se enciende después de un primer apogeo y lleva el cohete más arriba), en la unidad de presión de la q máx. por tu unidad de ángulo (por ejemplo kPa·° o psi·°). La carga lateral sobre aletas y acopladores lo sigue. Se deriva igual que Max-Q.
- **Alabeo máx.**, lo más rápido que giró el cohete durante el vuelo, leído de la serie de velocidad de alabeo del motor de simulación.
- **CD en Max-Q**, el coeficiente de resistencia en el pico de presión dinámica.
- **Margen mín. durante el empuje** y **Margen máx. durante el empuje**, el margen estático más bajo y más alto desde la salida de la guía hasta el último fin de combustión, o hasta el final del vuelo hacia delante si llega antes. Cuenta un motor que se apaga después de un primer apogeo, sin ningún dispositivo abierto todavía.

### Motores taponados {#plugged-motors}

Un motor taponado no tiene carga de eyección. Cuando todos los motores que podrían disparar una pieza están taponados, esa pieza nunca se dispara, y la pestaña Resultados da un aviso **Grave** que la nombra junto con los soportes de los motores taponados:

- **Un paracaídas o serpentín configurado para abrirse con la carga de eyección.** Una carga solo abre los dispositivos de la etapa, propulsor lateral o grupo de cápsulas de su propio motor, así que un motor taponado en otro sitio no importa. El cohete puede bajar demasiado rápido. Configúralo para abrirse en el apogeo o a una altitud, o vuela un motor con retardo.
- **Un motor de etapa superior en Automático o Eyección de la etapa inferior**, sobre una etapa cuyos motores están todos taponados. El cohete sube ese motor sin quemar. Configúralo en **Fin de combustión de la etapa inferior**, o vuela debajo un motor con retardo. Una etapa con propulsores laterales debajo no se comprueba.

El aviso sigue al propio vuelo: aparece solo cuando la simulación muestra que la pieza no se abrió o el motor no se encendió, con cualquiera de los dos motores de simulación. La tabla de simulaciones lo cuenta con los demás avisos. Un resultado leído de un archivo no se comprueba, porque sus eventos no dicen a qué pieza pertenecen. Antes de volar, la tarjeta del motor en la [configuración de vuelo](./flight-configurations.md#motors) da la misma advertencia.

### Guardar el resumen {#saving-the-summary}

**⬇ CSV** y **⬇ PDF**, bajo **Antes de volar**, guardan todas las cifras de arriba junto con los eventos de vuelo. El PDF es una página en las unidades que muestra la pantalla, en el papel elegido para el informe de diseño. El CSV empieza con las cifras, dos pares de etiqueta y valor por línea, y sigue con la tabla de eventos. Tras **Ejecutar todos los modelos**, ambos guardan todos los modelos: el PDF lleva las dos tablas de comparación y luego una página por modelo, y el CSV las cifras de cada modelo y luego una sola tabla de eventos con una columna **Modelo**. Consulta **[Archivos y exportaciones](./files-and-exports.md#exporting-data)**.

### Eventos de vuelo {#flight-events}

En la vista **Resumen**, la primera de las vistas de Resultados, las fichas ocupan todo el ancho y les sigue la tabla **Eventos de vuelo**. **Abrir el resumen completo**, bajo las fichas del panel lateral, la abre. La tabla es el vuelo como una lista que se lee de arriba abajo: una fila por evento, con el momento en que ocurrió y el estado del cohete en ese instante. Las gráficas marcan los mismos eventos como etiquetas, que solo muestran _cuándo_ ocurrieron.

Se nombra cada evento que levanta el motor, no solo los cinco que etiquetan las gráficas, incluidos la salida de la guía, la ignición, la separación de etapa y el volteo, que las gráficas no etiquetan. Cada fila lleva la **altitud**, la **velocidad** y sus componentes **vertical** y **horizontal** (un descenso se lee negativo), y la **distancia**, cuánto se ha alejado de la plataforma sobre el terreno, en su instante, en las unidades que elijas desde los encabezados de columna. Estos eventos añaden más cifras en una segunda línea:

- La **salida del raíl** (o de la varilla o de la guía, según las guías del diseño) da el margen estático, la relación empuje-peso y el ángulo de ataque con los que salió.
- El **fin de empuje** da su Mach.
- **Max-Q** da la presión dinámica y el Mach en el pico.
- La **carga de eyección** da el retardo con el que disparó: el tiempo desde el fin de empuje anterior.

Una **apertura de recuperación** nombra el paracaídas que se disparó, así que un piloto de doble apertura se puede distinguir del principal, y una etapa con racimo obtiene una fila por motor en vez de una por etapa. En un vuelo por etapas todas están en la misma tabla, etiquetadas e intercaladas en el mismo reloj de lanzamiento, porque ese es el orden en que ocurrió el vuelo: un propulsor gastado baja mientras el sostenedor sigue en ascenso libre.

Para el historial temporal completo, abre las **[vistas de Gráficos de vuelo y Ruta 3D](./views-and-analysis.md)**. Para guardar los números, consulta **[Archivos y exportaciones](./files-and-exports.md)**.

## Editar invalida los resultados {#editing-invalidates-results}

Cambiar el diseño no borra el resultado de una simulación. Los números siguen pudiéndose leer, y la simulación se marca como **Desactualizado** en la tabla y en la pestaña Resultados, porque ya no describen el cohete. Pulsa **Simular** (o **Ejecutar desactualizadas**) para ponerlos al día. **Deshacer/rehacer** restaura tu diseño y los _datos de entrada_ de la simulación y conserva los resultados actuales; un resultado aparece como desactualizado salvo que los datos restaurados sean con los que se voló.
