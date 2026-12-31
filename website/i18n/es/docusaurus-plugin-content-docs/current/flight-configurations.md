---
title: "Configuraciones de vuelo"
sidebar_position: 10
---

Una **configuración de vuelo** es una forma de preparar el cohete para volar: un motor en cada soporte, cuándo se abre cada dispositivo de recuperación, cuándo se separa cada propulsor y qué etapas van en el aire. Cada simulación vuela una, y varias simulaciones pueden compartir la misma.

Es el modelo del propio OpenRocket, y es lo que hace que «el mismo cohete con un C6 y con un D12» sean dos preparaciones y no dos diseños. La pestaña **Configuraciones** es donde se crean; la pestaña **Simulaciones** es donde cada ejecución elige una.

## La tabla {#the-table}

Una fila por configuración, una columna por pieza que configura. Las pestañas **Motores**, **Recuperación** y **Separación** sobre la tabla eligen qué piezas muestran las columnas; cada una tiene su propia sección más abajo. **Bahías** son las [bahías de recuperación](#bays) del diseño y no una parte de una configuración. Leer una fila dice qué hace esa preparación en todas partes; leer una columna dice qué hace el mismo soporte o el mismo paracaídas en cada preparación, que es la comparación para la que se diseña un cohete por etapas o con racimo de motores.

- **Nueva** añade una configuración con los motores por defecto, aunque ya exista una idéntica: dos configuraciones con los mismos motores pueden ser útiles.
- **Copiar** duplica la seleccionada, motores incluidos, y coloca la copia junto a ella. La copia de una configuración con nombre lo dice; una sin nombre sigue sin nombre, porque su etiqueta son sus motores.
- **Eliminar** la quita. Las simulaciones que la vuelan pasan a la primera que quede, así que la aplicación pregunta antes cuando hay alguna. La última configuración no se puede eliminar: cada simulación nombra la que vuela.
- **Vuelos** cuenta las simulaciones que vuelan cada configuración.

Una configuración sin nombre se etiqueta con sus motores, de forma parecida al escritorio: una entrada por cada etapa que vuela, separadas por punto y coma, con los distintos motores de una etapa separados por comas y uno repetido contado, como en _Estes A8; 3× Estes C6_. A diferencia del escritorio, una etapa que se queda en tierra no tiene entrada en lugar de una vacía, una etapa que vuela sin motor muestra un guion en lugar de _None_, la etiqueta no lleva corchetes y los motores se nombran sin su retardo. Ponle nombre en el editor junto a la tabla cuando los motores no sean lo importante, por ejemplo _Concurso_ o _Solo sostenedor_.

En pantallas más estrechas las columnas de piezas se ocultan y el editor pasa debajo de la tabla, de modo que en un teléfono todo sigue accesible en un solo panel.

## Motores {#motors}

Una tarjeta por soporte de motor, de punta a cola. **Cambiar…** abre el [selector de motores](./motors.md), 📈 muestra la curva de empuje del motor colocado y **Encendido** indica cuándo se enciende ese motor:

- **Automático** es el patrón de baja y media potencia: la etapa de lanzamiento enciende al despegar y una etapa superior con la carga de eyección de la etapa inferior.
- **Lanzamiento**, **Eyección de la etapa inferior**, **Fin de combustión de la etapa inferior** y **Nunca**, cada uno con un retardo en segundos (salvo **Nunca**), son lo que necesita un sostenedor con electrónica o un encendido en vuelo. Los cinco se ofrecen en todos los soportes, como en el programa de escritorio. **Eyección de la etapa inferior** y **Fin de combustión de la etapa inferior** se disparan desde la etapa situada debajo de la del soporte (un propulsor lateral cuenta), así que en un soporte sin nada debajo nunca se disparan y el motor queda sin encender, igual que con **Nunca**.

La opción bajo el encendido indica a qué configuraciones llega un cambio. **Esta configuración** cambia solo la que estás editando, y es donde empieza la opción cada vez que abres una configuración. **Todas las configuraciones** cambia el encendido de este soporte en todas las configuraciones y además fija el encendido propio del soporte, el **Encendido** del soporte en la pestaña Diseño; **Aplicar a todas las configuraciones** hace eso con el encendido tal como ya está aquí. Un motor nuevo en el soporte, como el que recibe una configuración nueva, se enciende como indica el encendido propio del soporte. **Restablecer encendido** devuelve esta configuración a **Automático** sin retardo. Esto sigue el diálogo de encendido de OpenRocket de escritorio y su botón **Reset ignition**.

Cambiar un motor aquí lo cambia para **todas** las simulaciones que vuelan esta configuración. Eso es lo que significa compartir una preparación, y por eso los motores se editan aquí y en ningún otro sitio: editar los motores en un solo lugar evita que las simulaciones que comparten una preparación no coincidan.

La tarjeta de un motor taponado dice qué deja sin disparar su carga de eyección ausente, por ejemplo «Este motor está taponado y no tiene carga de eyección. Queda sin activar: Main chute.»: un dispositivo de recuperación de su etapa, propulsor lateral o grupo de cápsulas que se abre con la carga de eyección, o una etapa superior que se enciende con ella. Solo lo dice cuando ningún otro motor de allí tiene carga. Después de una simulación lo mismo es un aviso en la pestaña Resultados (ver [Motores taponados](./running-a-simulation.md#plugged-motors)).

## Recuperación {#recovery}

Cuándo se abre cada dispositivo de recuperación **en este vuelo**. Cada campo toma por defecto el valor del diseño: si lo dejas vacío se aplica el valor de la propia pieza. Ese valor se muestra como marcador de posición, para que el campo muestre el número que el vuelo va a usar de verdad.

La anulación es por campo, así que una configuración puede mover la altitud y dejar el disparador donde lo puso el diseño: «abrir el principal a 150 m en este vuelo» es un campo, no una segunda copia del paracaídas.

Una pieza que alguna configuración abre de otra forma lo indica en el [panel de propiedades](./designing-a-rocket.md) del diseño, nombrando esas configuraciones, de modo que la altitud que se muestra nunca es una que el vuelo no usa.

## Separación {#staging}

Una tarjeta por etapa, se separe o no.

- **Vuela en esta configuración** decide si la etapa va en el vuelo. Una etapa en tierra no aporta masa, ni resistencia, ni motor: el resto del cohete vuela sin ella, que es como se vuela un diseño de dos etapas como su propio sostenedor sin borrar el propulsor. Algo tiene que volar, así que la última etapa que queda en el aire no se puede dejar en tierra.
- **Separación de etapa**, **Retardo de separación** y **Altitud de separación (AGL)** dicen cuándo se separa un propulsor, y toman por defecto el valor del diseño igual que los campos de recuperación. La etapa superior no tiene nada encima de lo que separarse, así que solo muestra la casilla **Vuela en esta configuración**.

## Bahías {#bays}

**Bahías** es la única subpestaña que no trata de una configuración: lista las bahías de recuperación del diseño, cada una con sus ajustes, las cargas con las que vuela y sus pruebas en tierra. Las bahías salen del plan de recuperación de cada etapa, el **Tipo de despliegue de recuperación**, el **Dispositivo piloto** y el **Dispositivo principal** de las propiedades de la etapa, no de dónde está cada cosa. Una bahía es el tubo de cuerpo, la ojiva o la transición en que va plegado un paracaídas o una cinta, directamente o dentro de un tubo interior, una por función: la bahía del **piloto** lleva el piloto de su etapa y la del **principal** su [dispositivo principal](./designing-a-rocket.md#dual-deployment). Con despliegue simple, todos los dispositivos son principales. Las bahías se listan bajo un encabezado por etapa, tenga el cohete una etapa o cuatro; haz clic en el encabezado para plegar las bahías de esa etapa o volver a abrirlas. Se listan todas las etapas, y una etapa cuyo plan deja algo sin bahía dice qué hay que ajustar: una etapa sin paracaídas ni cinta, una etapa en despliegue simple con varios dispositivos (todos son entonces principales), una etapa en despliegue doble que solo tiene su piloto, y cualquier dispositivo que no sea ni el piloto ni el principal de la etapa. Las bahías de un propulsor y las de un sostenedor se mantienen separadas aunque sus tubos compartan nombre. Las cargas de recuperación de la tarjeta Resultados y el informe del diseño también nombran la etapa de cada bahía, como _Sostenedor · Tubo de cuerpo_. Los botones Nueva, Copiar y Eliminar y la columna del editor pertenecen a las configuraciones, así que aquí se ocultan.

**Ajustes de la bahía.** Cada campo parte del diseño y muestra ese valor como marcador de posición; escribe para cambiarlo en esta bahía y bórralo para volver al del diseño.

- **Diámetro interior** y **Longitud de la bahía**, calculados a partir del tubo como explica [dimensionar una carga de eyección](./designing-a-rocket.md#sizing-an-ejection-charge).
- **Presión objetivo**, 15 psi para empezar.
- **Número de pasadores**, **Tamaño del pasador** (#2-56, #4-40, #6-32 o **Medido**) y **Resistencia al corte por pasador**. Hasta que los fijes, los pasadores salen del objeto de masa **Pasadores de corte** del diseño, y sin ninguno la bahía no tiene pasadores; **Usar los del diseño** vuelve a eso.

**Estimación.** La pólvora negra para la presión objetivo y, con pasadores, la presión que los corta y la pólvora que la alcanza, como en la [herramienta Carga de eyección](./tools.md#ejection-charge).

**Cargas.** **Carga principal** y **Carga de respaldo** eligen las cargas con las que vuela esta bahía entre los objetos de masa de tipo carga de expulsión del diseño, listados por nombre. Una carga no tiene que estar en el tubo de la bahía: una montada en la bahía del altímetro se elige igual. **Ninguno** quita la carga de la bahía y deja el objeto de masa en el diseño. **Pólvora de la carga principal** y **Pólvora de la carga de respaldo** son la pólvora de las cargas elegidas; escritas sin carga elegida, añaden una a la bahía. También se escriben en el diseño como objetos de masa de tipo carga de eyección (consulta [guardar las cargas](./designing-a-rocket.md#saving-charges)), así que su peso cuenta. Los mismos enlaces aparecen, y se pueden cambiar, en la etapa (**Cableado de recuperación**), en el paracaídas o la cinta (**Desplegado por**) y en la propia carga. **Carga principal conectada a** y **Carga de respaldo conectada a** eligen el altímetro u ordenador de vuelo del diseño que dispara cada una; añade un objeto de masa de ese tipo en la pestaña Diseño para que aparezca en la lista.

**Pruebas en tierra.** El registro de cada prueba en tierra de esta bahía, de la más reciente a la más antigua: la fecha, la carga, los pasadores que llevaba, el resultado y tus notas. **Registrar una prueba en tierra** abre un diálogo para añadir una; registra los pasadores fijados arriba, así que si los cambias después el registro sigue diciendo qué se probó. Los resultados son **Separación limpia**, **Separó, demasiado violenta**, **Separación parcial**, **No separó** y **Los pasadores no se cortaron**. **Volar esta** en una prueba hace de su carga la principal, con la de respaldo a 1,5 veces esa, y la bahía indica de qué prueba salió; cambiar la principal a mano quita ese vínculo. ✎ abre el mismo diálogo sobre una prueba registrada para corregir su fecha, carga, resultado o notas; sus pasadores quedan como se registraron, y corregir la carga de la prueba que se vuela quita el vínculo de la bahía con ella. ✕ borra una prueba después de preguntar.

**Dónde se guarda.** Cada cambio es un paso de deshacer. Los registros de las bahías se guardan en el diseño, dentro del propio elemento del tubo en el `.ork`, así que se mueven con el tubo. Nada de esto cambia una simulación ni la marca como desactualizada: solo vuelan las cargas, y llegan al vuelo como sus objetos de masa. OpenRocket de escritorio ignora los registros, pero los descarta si guarda el archivo, así que este navegador también conserva una copia por nombre de cohete. Al abrir un archivo que ha perdido sus registros, si la copia encaja en tubos que aún coinciden por posición, nombre y tamaño, un diálogo pregunta si restaurarlos, ya que otro diseño con el mismo nombre también coincidiría. Si los restauras, las notas del archivo lo indican; si no, la copia se descarta salvo que otro diseño guardado tenga ese nombre. Cambiar el nombre del cohete, borrar todos los registros de las bahías o eliminar el diseño también descarta su copia, de nuevo salvo que otro diseño guardado siga teniendo ese nombre.

El [informe del diseño](./files-and-exports.md#rocket-design-report-pdf--csv) lista los ajustes de cada bahía y sus pruebas en tierra, con marca en la prueba de la que salió la carga principal del vuelo.

## Elegir una para una simulación {#choosing-one-for-a-simulation}

Cada fila de la tabla de [Simulaciones](./running-a-simulation.md) tiene un selector de **Configuración**, y el editor de la simulación tiene el mismo con los motores listados debajo y un botón que abre esta pestaña. Apuntar una fila a otra configuración marca sus resultados como desactualizados, igual que cualquier otro cambio en lo que vuela.

## En el archivo {#in-the-file}

Un `.ork` lleva sus configuraciones, y esta aplicación también: entran todas las que declara el archivo con sus motores, su recuperación, sus etapas y las que deja en tierra. Las simulaciones del propio archivo entran tal como están, cada una con la configuración que nombra; un archivo sin simulaciones recibe una por configuración, para que haya una simulación que ejecutar. Cada una conserva el identificador de configuración del archivo, así que un diseño abierto aquí y guardado de vuelta es el mismo conjunto de configuraciones y no una reescritura. Consulta [Archivos y exportaciones](./files-and-exports.md).
