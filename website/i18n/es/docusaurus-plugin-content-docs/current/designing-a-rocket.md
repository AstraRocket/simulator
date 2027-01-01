---
title: "Diseñar un cohete"
sidebar_position: 8
---

El panel de **Componentes** (a la izquierda en escritorio) contiene el árbol de componentes de tu cohete. A medida que añades y editas piezas, la vista 2D y las **estadísticas de estabilidad** (la franja inferior) se actualizan en vivo, así que siempre ves el efecto de un cambio sobre el CG, el CP y la estabilidad.

## Notas del diseño {#design-notes}

La sección plegable **Notas del diseño**, sobre el árbol, reúne el diseñador, el nombre del kit, el fabricante del kit, la referencia del kit, el tipo de diseño, los comentarios y el historial de revisiones, además de un registro de revisiones con fecha: elige una fecha, escribe una nota y pulsa **Añadir revisión**. Cada cambio es un paso de deshacer.

Un `.ork` guardado aquí lo conserva todo. El fabricante del kit, la referencia del kit y las revisiones con fecha son propios de esta aplicación, así que OpenRocket de escritorio los descarta si guarda el archivo. Un `.rkt` no guarda esos tres ni el nombre del kit.

## El árbol de componentes {#the-component-tree}

Un cohete es un árbol de componentes, de la ojiva a la cola, agrupados en etapas. Selecciona cualquier pieza (en el árbol **o** haciendo clic en ella en la vista 2D) para editar sus propiedades.

Para añadir una pieza, selecciona la pieza en la que va y elígela en la lista **＋ Añadir** de la fila que hay encima del árbol. La lista está agrupada en Cuerpo, Aletas, Interior, Recuperación, Otros y Ensamblaje, y solo ofrece las piezas que la seleccionada puede contener.

Las ramas con hijos se **pliegan** con sus galones **▾ / ▸** (o pliega y despliega todo desde la cabecera), y puedes **plegar la lista de componentes entera** (su cabecera mantiene a la vista la pieza seleccionada) para dar más espacio al editor de propiedades en un diseño alto. Al eliminar una pieza (el botón **Eliminar** de sus propiedades, **Eliminar** en el menú del clic derecho del árbol, o la tecla **Supr** en una fila enfocada) se te pide confirmación.

### Ignorar una pieza {#ignoring-a-part}

**Ignorar esta pieza**, arriba en las propiedades de cualquier pieza salvo una etapa, deja esa pieza y todo lo que contiene fuera del motor de cálculo: la franja de Información, la vista Aero, las simulaciones y el optimizador funcionan como si no estuviera. La pieza sigue en el diseño. El árbol la tacha con la etiqueta **ignorada** y atenúa su contenido, y al desmarcar la casilla vuelve. Un motor en un soporte ignorado no vuela, y la guía de motores no ofrece ese soporte. Los avisos de flameo omiten un juego de aletas ignorado, y la lista de piezas del informe del diseño deja fuera una pieza ignorada. Ignorar o recuperar una pieza marca como **Desactualizado** las simulaciones a las que afecta.

El `.ork` guarda la marca en una etiqueta propia, que OpenRocket de escritorio no lee, así que el escritorio sí vuela la pieza.

### Cortar, copiar, pegar y duplicar {#cut-copy-paste-and-duplicate}

Haz clic derecho en una pieza del árbol para **Cortar**, **Copiar**, **Pegar**, **Duplicar** y **Eliminar**, cada una sobre esa pieza con todo lo que contiene. El clic derecho selecciona antes la pieza. Desde el teclado, la tecla de menú o **Mayús+F10** abre el menú en la fila enfocada, y en una pantalla táctil lo abre una pulsación larga en la fila. Cada opción muestra su atajo, y una opción desactivada dice por qué al pasar el puntero por encima. Con una fila enfocada, **Ctrl+X**, **Ctrl+C**, **Ctrl+V** y **Ctrl+D** actúan sobre esa fila y la seleccionan (**⌘** en un Mac). Funcionan como el menú Editar de OpenRocket de escritorio:

- **Pegar** coloca la copia dentro de la pieza seleccionada cuando puede contenerla, como su último hijo, y si no, justo después de la pieza seleccionada. Cuando ninguna de las dos opciones vale, Pegar queda desactivado y su información emergente dice por qué: las aletas, por ejemplo, no pueden ir dentro de una ojiva ni a su lado. Una etapa se pega después de la etapa seleccionada.
- **Duplicar** coloca la copia al final de los hijos de la pieza padre.
- **Cortar** quita la pieza y la guarda para pegarla. No pide confirmación, porque Deshacer la recupera. La excepción es tu único soporte de motor, que pide confirmación. La última etapa no se puede cortar.
- La copia conserva el nombre del original. Una etapa tiene como mucho un paracaídas piloto, así que un paracaídas o una cinta pegados que serían un segundo llegan como dispositivo de recuperación normal.

Lo que cortaste o copiaste sigue disponible al cambiar de diseño, y en cualquier otra pestaña de la aplicación abierta en el mismo navegador, así que una pieza puede pasar de un diseño a otro. Sus calcomanías y materiales la acompañan. El motor de un soporte copiado no, porque las configuraciones del otro diseño no conocen la pieza. Cada pegado o duplicado es un solo paso de deshacer.

### Mover piezas arrastrándolas {#moving-parts}

Arrastra una pieza del árbol para moverla, con todo lo que contiene. El punto de la fila donde la sueltas decide adónde va: la parte de arriba la coloca antes de esa pieza, la de abajo después, y el centro dentro de ella. Una línea o un anillo marcan el sitio. Si la pieza no puede ir donde apuntas, se usa el lugar más cercano donde sí puede, y si no hay ninguno, se rechaza. Una pieza no puede ir dentro de sí misma, y las mismas reglas que en Pegar deciden qué puede contener qué. Las etapas también se arrastran, para reordenarlas.

La pieza conserva su identidad, así que sus asignaciones de motor y sus ajustes se mueven con ella, y queda seleccionada donde cae. Soltarla en una rama plegada la despliega. Un paracaídas o una cinta movidos a una etapa que ya tiene paracaídas piloto (o uno principal elegido) llegan como dispositivo de recuperación normal. Cada movimiento es un solo paso de deshacer. Arrastrar necesita un ratón; en una pantalla táctil, usa Cortar y Pegar.

El árbol se recorre por completo con el teclado: entra con **Tab**, después **↑ / ↓** (y **Inicio / Fin**) se mueven entre piezas, **← / →** pliegan o despliegan una rama, y **Intro / Espacio** selecciona. Un árbol largo es una sola parada de tabulación, no una por pieza.

Los componentes admitidos incluyen:

- **Cuerpo**: ojiva, tubo de cuerpo, transición (hombro/cola de bote).
- **Aletas**: trapezoidales, elípticas, libres y aletas tubulares.
- **Interior**: tubo interior (soporte del motor), acoplador de tubo, anillo de centrado, mamparo, tope de motor.
- **Recuperación**: paracaídas, cinta, cordón de choque.
- **Otros**: tubo guía, botón de riel, componente de masa.
- **Ensamblaje**: cápsula, propulsor.

Cada pieza expone las dimensiones y opciones que el motor de física necesita (longitudes, diámetros, espesor, geometría de aletas, etc.). La edición está amortiguada: el modelo se reconstruye y las estadísticas se refrescan mientras escribes o arrastras.

### Despliegue dual {#dual-deployment}

El editor de una etapa tiene un **Tipo de despliegue de recuperación**: **Despliegue único** o **Despliegue dual**. Elige **Despliegue dual** y escoge como **Dispositivo piloto** el paracaídas o la cinta que se abre en el apogeo, y la etapa se trata como despliegue dual: primero un piloto pequeño que baja el cohete de forma controlada y después el principal, más abajo. Una etapa tiene como mucho un piloto.

No es solo una etiqueta. La simulación juzga cada apertura de forma distinta según esa elección, y avisa si el principal sale demasiado rápido o demasiado lento, y si el piloto sale demasiado lento en el apogeo para inflarse, según los umbrales de **[Ajustes ▸ Simulación ▸ Avisos de seguridad](./settings.md#safety-warnings)**. Con **Despliegue único**, toda la etapa se juzga contra un único umbral.

Con **Despliegue dual**, el **Dispositivo principal** elige cuál de los demás paracaídas y cintas de la etapa es el principal. Empieza en el primero que no es el piloto. Decide qué bahía lleva las cargas del principal en [Configuraciones ▸ Bahías](./flight-configurations.md#bays): solo el piloto y el principal tienen bahía, así que otro dispositivo de la etapa, como una cinta en la ojiva, no tiene cargas propias. La simulación no lo usa; el vuelo es el mismo se elija el dispositivo que se elija. OpenRocket de escritorio no tiene este ajuste, así que el `.ork` lo guarda en un elemento propio de la aplicación, que el escritorio pasa por alto. Con **Despliegue único** el selector indica **Todos los dispositivos**: cada dispositivo de la etapa es un principal.

### Abre por {#opens-at}

**Abre por**, en un paracaídas o una cinta, indica qué extremo de su bahía se separa en la [trayectoria de vuelo 3D](./views-and-analysis.md#flight-effects): **Automático**, **La parte delantera del compartimento**, **La parte trasera del compartimento** o **Nada (sigue cerrado)**. Automático lo deduce de las piezas que rodean el dispositivo. Solo cambia cómo se dibuja el vuelo, así que ningún resultado queda desactualizado. OpenRocket no tiene este ajuste, así que el `.ork` lo guarda en un elemento propio de la aplicación, que el escritorio pasa por alto.

### Tipos de componente de masa {#mass-component-types}

El **Tipo** de un componente de masa indica qué es, y cada tipo tiene su propio símbolo, el mismo en el árbol de componentes y en la vista lateral 2D:

| Tipo                     | Símbolo                 |
| ------------------------ | ----------------------- |
| Altímetro                | Una esfera con aguja    |
| Batería                  | Una pila                |
| Carga de expulsión       | Un estallido            |
| Carga útil               | Una caja                |
| Componente de masa       | Un bote                 |
| Herrajes de recuperación | Dos eslabones de cadena |
| Localizador              | Un marcador de mapa     |
| Ordenador de vuelo       | Un chip                 |
| Pasadores de corte       | Un pasador              |

La vista lateral muestra el símbolo cuando la pieza se ve lo bastante grande en pantalla, y dibuja los pasadores de corte como los propios pasadores, alrededor del tubo.

### Qué cabe dentro de un componente de masa {#what-goes-inside-a-mass-component}

Un componente de masa no es solo un lastre: puede contener estructura interior propia, así que una bahía de altímetro o una bandeja de carga útil se modela como la bandeja más los anillos, mamparos, electrónica y equipo de recuperación anidados dentro. Se le añaden piezas igual que a un tubo de cuerpo.

## Cómo se expresan las dimensiones {#how-dimensions-are-stated}

**Toda dimensión circular es un diámetro.** Así se venden los tubos, así los lista el catálogo de piezas, así los etiqueta el árbol de componentes y así los expresa OpenRocket. Los archivos `.ork` guardan radios internamente, pero eso es un detalle del formato de archivo; el número que escribes es siempre un diámetro.

**Un tubo también declara su interior.** Los tubos de fuselaje, los tubos interiores, los acopladores, los topes de motor, las aletas tubulares y las guías de lanzamiento muestran un **diámetro interior** entre el diámetro exterior y el espesor de pared. No es un número independiente: un tubo tiene un diámetro exterior y una pared, y el interior es lo que queda. Por eso escribir un diámetro interior cambia la **pared** y deja el diámetro exterior intacto, porque el exterior de un tubo suele venir decidido por aquello en lo que tiene que encajar. Un interior más ancho que el propio tubo se limita a una pared de cero, nunca a una negativa. Una pared o un diámetro interior que dejaría un interior de menos de 0,2 mm se rechaza: el campo conserva su valor anterior y explica por qué; un tubo de fuselaje que deba ser macizo se marca como **Sólido**.

Así las comprobaciones de ajuste son directas. ¿Entra el motor? Compara el diámetro del motor con el diámetro interior del soporte. ¿Encaja el acoplador en el tubo? Su diámetro exterior contra el diámetro interior del tubo. ¿Pasará la varilla por la guía? El diámetro interior de la guía.

**Un hombro puede seguir al tubo en el que entra.** Junto a cada diámetro del hombro, en una ojiva y en los dos extremos de una transición, hay un interruptor. Con él activado, el diámetro es el diámetro interior de la pieza contigua (la de abajo en una ojiva, la de arriba y la de abajo en una transición), y se mantiene así: cambia el espesor de pared del tubo y el hombro lo sigue al instante. Mientras está activado la casilla es de solo lectura, y al desactivarlo se conserva el valor actual.

Solo sigue el diámetro. La longitud del hombro la fijas tú, así que una pieza con el interruptor activado y sin longitud del hombro sigue sin tener hombro.

El interruptor viene activado en las piezas que añades aquí y desactivado en todo lo que se lee de un archivo, porque en un archivo un hombro ausente significa que la pieza no lo tiene. Las piezas importadas nunca ganan un hombro. `.ork` no tiene forma de guardar el interruptor, así que un archivo escrito aquí lleva el número ya resuelto y una ida y vuelta por OpenRocket de escritorio lo deja congelado en ese valor.

**Un hombro tiene pared y puede ir cerrado.** Cada uno lleva su propio espesor y un interruptor **Hombro tapado** que tapa su extremo exterior con un disco del material de la propia pieza. El disco tiene el espesor de la pared del hombro, lo que convierte una ojiva en un compartimento cerrado donde puedes meter lastre de morro o un altímetro. Ambos cuentan para la masa, el CG y los momentos de inercia. Una transición tiene un juego por lado, delantero y trasero, y son independientes.

Si dejas en blanco el espesor de un hombro, OpenRocket lo toma de la pared de la propia pieza en cuanto el hombro recibe una longitud, así que un valor en blanco no equivale a cero.

## Dimensiones obligatorias {#required-dimensions}

Unos pocos valores son de los que el motor de vuelo no puede volar con cero, así que esos campos están marcados, y un diseño con uno de ellos a cero no se puede volar. Cualquier otra dimensión puede valer cero. Una ojiva, un tubo de cuerpo o una transición sin longitud, diámetro ni pared se construye y se vuela, igual que la vuela OpenRocket de escritorio: el ejemplo de cápsulas lleva su estabilizador sobre un tubo de cuerpo con las tres a cero.

Un campo obligatorio lleva un pequeño **\*** rojo tras su etiqueta, siempre, esté relleno o no. Así ves qué necesita una pieza _antes_ de dejar algo en blanco.

Si un valor obligatorio vale **cero**, la etiqueta también se enmarca en rojo y el recuadro recibe un contorno rojo. La ayuda emergente explica el motivo.

**No puedes dejar uno vacío por accidente.** Al borrar el recuadro se ve vacío mientras escribes, pero no se guarda nada: sal del campo y el valor anterior sigue ahí. (El foco nunca queda atrapado; siempre puedes salir del campo.) Escribir un **0** explícito _sí_ se guarda, porque es deliberado, y se marca y se rechaza en lugar de volarse. Borrar un recuadro que no es obligatorio guarda un cero.

### ¿Qué dimensiones son obligatorias? {#which-dimensions-are-required}

| Componente                                                 | Obligatorio                                     |
| ---------------------------------------------------------- | ----------------------------------------------- |
| Juego de aletas trapezoidales / elípticas / de forma libre | Nº de aletas                                    |
| Juego de aletas tubulares                                  | Nº de tubos, Longitud                           |
| Anillo de centrado, mamparo, tubo guía                     | Número de instancias                            |
| Botón de riel                                              | Diámetro exterior, Altura, Número de instancias |
| Conjunto de cápsulas / etapa paralela                      | Número de instancias                            |

**Los diámetros que se ajustan a la pieza que los contiene se dejan en blanco.** Un acoplador, un tope de motor, un anillo centrador o un mamparo toman su diámetro exterior de la pieza en la que van montados, y un anillo centrador toma su diámetro interior del soporte del motor que lo atraviesa, así que dejarlos vacíos es válido. Es lo que los archivos `.ork` llaman _auto_, y el valor se ajusta solo cuando cambias el tubo de tamaño. En el editor es la casilla pequeña que hay junto al campo, y un acoplador, un tope de motor, un anillo centrador o un mamparo nuevo llega con ella marcada, así que la pieza encaja en el fuselaje al que la añades sin ningún cambio. Desmárcala, o elige una pieza del catálogo, y se usa el número que des. Un anillo centrador sin ningún tubo de motor que lo atraviese tiene diámetro interior cero, es decir, un disco macizo, como en OpenRocket de escritorio.

**Los diámetros del fuselaje también pueden ser automáticos.** Un tubo de fuselaje nuevo y los dos extremos de una transición nueva llegan con **Auto** marcado, y la base de una ojiva tiene la misma casilla. Un diámetro automático sigue a la pieza contigua a lo largo del fuselaje, a través de otros tubos automáticos y entre etapas, así que un tubo añadido entre otros dos coincide con ellos. Si no hay nada que seguir, mide 50 mm, como en OpenRocket de escritorio. El diámetro del tubo de un juego de aletas tubulares también puede ser **Auto**, que dimensiona los tubos para que se toquen entre sí alrededor del cuerpo.

Muchas dimensiones valen cero con normalidad. Una **cuerda de punta** de 0 es una aleta delta; una **flecha** o un **ángulo de inclinación** de 0 es una aleta recta; un **hombro** o una **lengüeta** de 0 simplemente no existe; un **sobresaliente del motor** de 0 está enrasado; un **diámetro interior** de 0 en un anillo de centrado es un disco macizo; una **longitud** de 0 en un componente de masa es una masa puntual; y todos los **retardos** parten de 0, y el **desplazamiento angular** de una guía de lanzamiento o un botón de riel parte de 180° (el lado opuesto del tubo), como en el programa de escritorio. Una etapa no tiene ningún campo obligatorio: sus ajustes son disparadores y retardos.

## Filetes de las aletas {#fin-fillets}

La sección **Filete** de un juego de aletas toma el radio del cordón de cola a lo largo de la raíz de la aleta y el material del que está hecho. Los dos cuentan: el volumen del filete se suma a la masa de cada aleta y su centroide tira del CG hacia atrás, igual que lo calcula OpenRocket de escritorio.

El material importa porque un filete rara vez es del mismo material que la aleta. Un cordón de 6 mm en tres aletas alrededor de un tubo de 26 mm son unos 1,1 g en cartón y 2,0 g en epoxi, y el CG se desplaza un par de milímetros con ello. Un filete que añades aquí empieza como **Epoxy - West System Six10**, una epoxi espesada (1180 kg/m³), porque los filetes suelen ser de epoxi; OpenRocket de escritorio lo empieza como cartón. Elige cualquier otro material sólido de la lista, [adhesivos](#adhesives) incluidos, o añade el tuyo con el selector de materiales. Un filete de un `.ork` que no nombra material se pesa como cartón (680 kg/m³), que es como lee ese archivo OpenRocket de escritorio.

**Las aletas tubulares no tienen filete.** Un juego de aletas tubulares es un tubo, no una aleta, así que el núcleo no tiene ningún filete que darle y la sección no aparece.

**La lista de materiales de un filete tiene todos los materiales sólidos**, adhesivos incluidos. La de una pieza estructural deja fuera los adhesivos. Un material que una pieza ya usa sigue en su lista en cualquier caso.

## Lengüetas de las aletas {#fin-tabs}

La **lengüeta** de un juego de aletas es la parte de la aleta que atraviesa la pared del cuerpo. Escribe su altura, su longitud y su desplazamiento, o pulsa **Calcular automáticamente**, que obtiene la altura y la longitud de los tubos interiores y los anillos de centrado del cuerpo en el que va la aleta, como el botón de OpenRocket de escritorio. Es un solo paso de deshacer y fija el tamaño una vez: púlsalo de nuevo después de mover un anillo o cambiar el tubo del motor.

## Carenados y protuberancias {#shrouds-and-protuberances}

Con el [motor Astra](./settings.md#engine), **＋ Añadir ▸ Otros** sobre una pieza del cuerpo ofrece además las dos piezas de superficie de mmrocket-sim. Ambas se guardan en el `.ork` como las guarda mmrocket-sim, así que un diseño pasa de una aplicación a otra; OpenRocket de escritorio las descarta al abrir el archivo.

- **Carenado** (de cámara): una **longitud**, un **ancho** y una **altura**, una **forma delantera** y una **trasera** (aerodinámica, semicircular o recta), su **masa** y su **orientación** alrededor del cuerpo. Vuela como lo vuela mmrocket-sim: su resistencia sale de su área frontal (la caja más la media luna bajo ella) y del coeficiente de Hoerner de sus dos extremos, y sigue la resistencia propia del fuselaje con el Mach; su sustentación es la de una banda delgada de su contorno, que solo mueve el CP cuando el carenado está girado fuera del plano del viento. Con OpenRocket un carenado vuela solo como su masa, como antes.
- **Protuberancia** (una canaleta, un patín de lanzamiento, un bulto de cámara): un **tipo de resistencia**, un **ancho**, una **altura** y una **longitud**, una **cantidad** de bultos iguales, un **ángulo de la placa** para una placa, un **Cd frontal** opcional, su **masa** y su **orientación**. Un bulto aerodinámico tiene la resistencia propia del fuselaje por unidad de área frontal, sin o con su resistencia de base («base roma»); una placa tiene 1,17·sen²(ángulo); un Cd frontal que escribas sustituye al del tipo. Solo añade resistencia y masa, sin sustentación. OpenRocket no vuela las protuberancias.

## Rugosidad propia {#custom-roughness}

El **Acabado** de una pieza fija lo rugosa que es su superficie, lo que cambia su arrastre por fricción. Con el [motor Astra](./settings.md#engine) la lista termina en **Rugosidad propia**: escribe la rugosidad de arena equivalente de la superficie en micrómetros, de 0 a 500. Astra la vuela con los dos modelos aerodinámicos. Elegir otra vez un acabado la quita.

Junto a ella se guarda el acabado más cercano a lo que escribes. El motor OpenRocket vuela ese acabado y no ofrece el valor propio; una pieza que lo tiene lo indica. El `.ork` lleva ambos, así que la aplicación recupera la rugosidad exacta y OpenRocket de escritorio abre la pieza con el acabado. Los archivos de RockSim y RASAero reciben el acabado, y la exportación lo avisa.

## Perfiles de aleta RASAero {#rasaero-fin-sections}

El grupo **Perfil de aleta RASAero** de un conjunto de aletas elige una de las secciones de aleta de RASAero: **Hexagonal**, **NACA**, **Doble cuña**, **Biconvexo**, **Hexagonal, base roma** o **Cuña simple**, con los **chaflanes del borde de ataque** y **de salida** que dan forma a las secciones hexagonales y en cuña y un **radio del borde de ataque** opcional. Un chaflán de 0 usa las proporciones por defecto. Vienen de las extensiones RASAero de mmrocket-sim y se guardan en el `.ork`.

Un perfil solo cambia la resistencia de las aletas, y solo con **MMRocket** elegido como modelo aerodinámico en **[Ajustes ▸ Simulación ▸ Modelo de vuelo](./settings.md#flight-model)** o en las opciones de una simulación. Con el modelo de OpenRocket decide la **Sección** de arriba, como en OpenRocket de escritorio, y el grupo se oculta; aparece con el motor Astra en cuanto los ajustes o alguna simulación eligen el modelo MMRocket. Un perfil ya fijado conserva su valor mientras está oculto. **Ninguno** quita el perfil.

## Aletas de forma libre {#freeform-fins}

Un juego de aletas **de forma libre** se modela punto por punto en lugar de a partir de las dimensiones de un trapecio. Selecciona una y el panel de propiedades muestra un editor de **Perfil de la aleta**.

- **Arrastra un punto ámbar** para moverlo.
- **Toca un punto azul intermedio** de una arista para insertar un punto ahí.
- **Selecciona un punto** para borrarlo o para escribir sus coordenadas exactas. El primer y el último punto, los dos extremos de la raíz, no se pueden borrar.

Los ejes son los de la propia aleta: **X recorre el cuerpo**, del frente de la raíz a la parte trasera, e **Y es la altura sobre la superficie del cuerpo**. La arista de la raíz cierra el perfil en Y = 0, así que das forma al borde de ataque, a la punta y al borde de salida, no a la raíz.

Debajo del perfil:

- **Dimensionar aleta** toma un factor, y **Aplicar** escala a la vez el contorno, la pared, la lengüeta y el filete.
- **Importar una imagen** traza el perfil a partir de una imagen. Usa una forma oscura sólida sobre un fondo claro que toque el borde inferior, que será la raíz. Un píxel es un milímetro, así que escala la aleta después.
- **Exportar CSV** descarga los puntos.

Un juego de aletas trapezoidales o elípticas tiene un botón **Convertir a forma libre**, que lo reconstruye como un perfil de forma libre con la misma forma.

El perfil gobierna la simulación y no solo el dibujo: la masa, el CG y la aerodinámica lo siguen, y [escalar todo el cohete](#scaling-the-whole-rocket) mueve los puntos con todo lo demás. Viaja de ida y vuelta en los archivos `.ork` y de RockSim.

## Flameo de aletas {#fin-flutter}

Un juego de aletas trapezoidales, elípticas o de forma libre tiene un botón **Flameo de aletas…**. Abre la estimación de la [herramienta de flameo de aletas](./tools.md#fin-flutter) para ese juego, con la aleta, el lugar de lanzamiento y el vuelo tomados del diseño y de su simulación activa.

- **La aleta.** La cuerda de raíz, la altura y el espesor son los del juego de aletas. Una aleta elíptica o de forma libre se estima como el trapecio con la misma cuerda de raíz, altura y área, y el diálogo da la cuerda de punta de ese trapecio.
- **El material de la aleta.** El material de un diseño solo tiene densidad, así que la rigidez sale de su nombre: **Fiberglass**, **Plywood (birch)**, **Balsa**, **PLA - 100% infill**, **PETG - 100% infill** y **Aluminum** rellenan un módulo de corte típico. Cualquier otro material lo deja para que lo escribas o elijas el material más parecido. Tu elección se guarda para cada juego de aletas hasta que se recarga la página; no se guarda en el `.ork`, que no tiene sitio para ella.
- **El vuelo.** La velocidad de flameo en la plataforma se muestra enseguida. Cuando la simulación activa se ha ejecutado y está al día, el diálogo lee el margen en cada punto del vuelo e informa del más justo: el tiempo, la velocidad respecto al aire y la altitud, y la velocidad de flameo de las aletas allí. No siempre es la velocidad máxima: el aire se vuelve más fino al subir, lo que eleva la velocidad de flameo, así que un punto más lento y más bajo puede estar más cerca.
- **El aire.** Cada punto se lee en el aire por el que voló la simulación: la presión y la velocidad del sonido que el motor de cálculo registró allí, tanto si la ejecución usó la atmósfera estándar, la temperatura y presión del propio lugar o un pronóstico. La velocidad es respecto al aire, a partir del número de Mach registrado, así que el viento de cara cuenta en contra de las aletas. Antes de que haya una ejecución, la velocidad en la plataforma usa la atmósfera estándar a la elevación del lugar.

El margen se califica como en la herramienta: por debajo de 1 el vuelo supera la velocidad de flameo, por debajo de 1,25 está demasiado justo para decidir y desde 1,25 hay holgura. Las aletas de un propulsor se leen frente al vuelo del conjunto, con el que vuelan hasta la separación. Un juego de aletas ignorado, o uno en una etapa que la configuración de la simulación activa deja en tierra, no voló: el diálogo lo dice y no lee ningún margen, y los avisos del vuelo lo omiten.

**En los avisos del vuelo.** Un juego de aletas por debajo de 1,25 también aparece al principio de los avisos del vuelo en la pestaña Resultados, y cuenta en el ⚠ junto a su fila en la tabla de simulaciones: por encima de la velocidad de flameo como aviso grave, demasiado justo como nota. Usa el mismo material de aleta que el diálogo, así que un juego cuyo material no tiene valor típico no se comprueba hasta que eliges un material o escribes un módulo de corte.

## Etapas (cohetes de varias etapas) {#staging-multi-stage-rockets}

Un cohete puede tener más de una etapa. **＋ Etapa** (en la fila que hay encima de la lista de componentes) añade un **propulsor** debajo de la etapa inferior actual; sus piezas (cuerpo, aletas, soporte de motor, recuperación) se construyen y editan exactamente igual que las del sostenedor. Selecciona un nodo de **etapa** para definir cómo abandona el conjunto:

- **Separación de etapa**: el evento que libera el propulsor, que puede ser **Carga de eyección de la etapa superior**, **Fin de combustión de la etapa superior**, **Lanzamiento**, **Encendido de la etapa superior**, **Encendido de la siguiente etapa**, **Apogeo**, **Altitud (ascendiendo)**, **Altitud (descendiendo)** o **Nunca**. Una etapa configurada como **Nunca** permanece unida y baja con la etapa superior. Un **retardo** o una **altitud** opcionales afinan el disparo.
- **Diámetro de salida de la tobera**: la salida de la tobera del motor de la etapa, también en un propulsor lateral. Mientras arde el motor de la etapa, su chorro llena esa parte de la base, lo que reduce la resistencia de base, y el empuje recibe su corrección por la presión del aire. Déjalo en 0 para ninguno, que vuela como OpenRocket de escritorio sin él. Un campo en blanco vuela la [Salida de tobera](./motors.md#nozzle-exit) propia de cada motor, fijada en el selector de motores, en cualquier motor de simulación y modelo; el campo indica entonces cada motor con la salida que vuela, por ejemplo "H128W: 11,0 mm, fijada para este motor". Sin ella, en el motor de simulación Astra con el [modelo MMRocket](./settings.md), un campo en blanco vuela la **salida de tobera publicada** de cada motor, para los motores AeroTech y Loki cuyo fabricante la publica (284 motores, de la recopilación de sus planos y hojas de instrucciones hecha por mmrocket-sim). El campo indica entonces cada motor de la etapa con la salida que vuela y de quién es la cifra, por ejemplo "H128W: 11,1 mm, tobera 01500 de AeroTech", y marca la menos segura. Un motor sin ninguna de las dos vuela sin tobera, y un valor que escribas aquí siempre manda. Se guarda en el `.ork`, y la salida propia de un motor se guarda con el motor; una salida publicada no, porque viene del catálogo. **Sin tobera en el modelo MMRocket**, debajo, vuela los motores de la etapa sin tobera en el modelo MMRocket, publiquen o lleven lo que sea: sin alivio de la resistencia de base y sin corrección de presión del empuje. Un diámetro escrito arriba sigue mandando, y el modelo de OpenRocket no hace caso de la marca. Se guarda en el `.ork` como una salida de tobera de etapa de 0, que es como mmrocket-sim escribe esa misma elección.
- **Encendido**: un motor se enciende con **Automático**, **Lanzamiento**, **Eyección de la etapa inferior** o **Fin de combustión de la etapa inferior** (o **Nunca**). Los dos eventos de la etapa inferior se disparan desde la etapa situada debajo de la del motor (un propulsor lateral cuenta), así que en la etapa inferior nunca se disparan. El motor de cada configuración tiene el suyo, que se define en la tarjeta del motor, en la pestaña Configuraciones (consulta **[Configuraciones de vuelo](./flight-configurations.md#motors)**). El **Encendido** del soporte y su retardo, en la sección **Motor** de la pestaña Diseño, aparecen cuando el tubo es un soporte de motor y son el encendido con el que empieza un motor nuevo en ese soporte. Cambiarlos también cambia el motor de cada configuración en ese soporte que sigue con el encendido anterior del soporte; un motor cuyo encendido se cambió a otra cosa lo conserva.

Con un tubo de fuselaje seleccionado, **＋ Añadir ▸ Ensamblaje** añade una **Cápsula** o un **Propulsor** (una etapa paralela, adosada). Cada uno empieza con un tubo de fuselaje sobre el que construir, y un propulsor empieza con dos copias, como en el escritorio. Tras un vuelo por etapas, las **[gráficas de vuelo](./views-and-analysis.md#flight-after-a-simulation)** dibujan la trayectoria propia de cada etapa.

> Los vuelos por etapas se **simulan** como ramas independientes (cada propulsor agotado vuela, despliega y aterriza por su cuenta) y la masa, el CG y la estabilidad estáticos salen del mismo código de OpenRocket que el programa de escritorio. La trayectoria de vuelo también se comprueba contra OpenRocket original sin modificar: secuencias de eventos idénticas en cada rama y apogeos que coinciden con una tolerancia relativa de 1e-5.

## Deshacer / rehacer {#undo--redo}

Toda edición se puede deshacer. Usa los botones **↶ / ↷** de la barra superior, o `Ctrl/⌘+Z` para deshacer y `Ctrl+Mayús+Z` (o `Ctrl+Y`) para rehacer. Una interacción es un paso: el arrastre completo de un deslizador o un valor escrito se deshacen de una sola vez, no carácter a carácter. Los atajos de teclado también funcionan mientras el editor de componentes está abierto como diálogo, como ocurre en ventanas demasiado estrechas para la columna de propiedades; un diálogo abierto encima los bloquea.

Deshacer y rehacer abarcan **todo el espacio de trabajo** en una sola línea temporal: añadir, quitar, mover y editar componentes, **y** los cambios de simulación (motor, ignición, condiciones de lanzamiento, y añadir/renombrar/eliminar simulaciones). También restaura tu selección, así que vuelves a la pieza que cambió. Abrir un `.ork` o empezar un diseño nuevo borra el historial. Deshacer restaura tus _datos de entrada_; los resultados de vuelo siguen legibles y aparecen como **Desactualizado** hasta que vuelvas a ejecutarlos.

## Escalar todo el cohete {#scaling-the-whole-rocket}

El botón **⤢ Escalar** (en la fila que hay encima de la lista de componentes, junto a **＋ Etapa** y **＋ Añadir**) redimensiona el diseño con un solo factor: el flujo de trabajo de «construir este plano a mitad de tamaño» o «ampliarlo a un tubo mayor». Funciona como el cuadro Escalar de OpenRocket de escritorio:

- **Escala**: **Todo el cohete**, la **Selección y todos sus subcomponentes**, o **Solo el componente seleccionado**. Con una pieza que no sea una etapa seleccionada, empieza en esa pieza y lo que contiene.
- **Escalar por** un factor (con atajos de 0,5× / 2×), o **Escalar desde** una longitud **hasta** otra y el factor se ajusta solo. «Desde» empieza en el diámetro de la pieza seleccionada (el extremo mayor, en una ojiva o una transición), la cuerda raíz de un juego de aletas, el desplazamiento radial de un conjunto de cápsulas o de un propulsor, o la longitud de cualquier otra pieza, o en el fuselaje más ancho si no hay nada seleccionado, así que puedes escalar directamente al tubo con el que vas a construir. El factor llega hasta 100. Si «Desde» empieza en cero, la casilla **hasta** espera a que des un tamaño en **Escalar desde**.
- **Actualizar valores de masa explícitos**: los componentes de masa y las masas anuladas también se escalan. Desactivado cuando el diseño no tiene ninguno de los dos.
- **Escalar desplazamientos**: las posiciones también se escalan (desplazamientos axiales y radiales, separación entre instancias, CG anulados). Con esta opción desactivada, las piezas conservan su posición y solo cambian de tamaño. Empieza desactivado para **Solo el componente seleccionado**, donde lo habitual es una pieza mayor en el mismo sitio, y activado en los demás casos.

Para todo el cohete, un resumen en vivo muestra la longitud y el diámetro antes → después.

Multiplica cada longitud, diámetro, espesor de pared, planta de aleta (incluidos los puntos de forma libre), hombro, pestaña, filete, tamaño de paracaídas y cinta y longitud de cordón, y con los desplazamientos activados, cada posición. Deliberadamente **no** escala ángulos, número de aletas o instancias, densidades de materiales, coeficientes de resistencia, acabado, elección de motor ni ajustes de lanzamiento; el herraje de tamaño fijo (botones de riel) conserva su tamaño y simplemente se mueve a su nueva posición. Un tubo guía escala como cualquier otro tubo, diámetro interior incluido, como en el programa de escritorio.

Las piezas macizas conservan su material, así que su masa crece con el **cubo** del factor. El tejido de recuperación no: una campana escala con su área, de modo que un diseño escalado ya no es exactamente semejante y su estabilidad se desplaza ligeramente; vuelve a comprobar el tamaño del paracaídas y que el motor siga cabiendo en su soporte. Todo el escalado queda como **un único paso de deshacer** (`Ctrl/⌘+Z`).

## Elegir piezas de un catálogo {#selecting-parts-from-a-catalog}

En lugar de introducir dimensiones a mano, usa los selectores contextuales **Seleccionar pieza…** (el número entre paréntesis es cuántas piezas del catálogo y guardadas hay de ese tipo) para colocar **piezas reales de fabricante** (Estes / Apogee / LOC / …):

- **Ojivas, tubos, tubos interiores, transiciones, acopladores, anillos de centrado, mamparos, topes de motor y guías de lanzamiento** rellenan su geometría y su material. Una transición trae ambos extremos y ambos hombros.
- Un **paracaídas** rellena su diámetro y su coeficiente de resistencia.
- Una **cinta** rellena el largo, el ancho y el material de la tira, y deja automático el coeficiente de resistencia, como hace el programa de escritorio.
- Un **botón de riel** rellena su tamaño, y su masa con el tornillo y la tuerca que lo sujetan.

Son las piezas que ofrece la biblioteca de piezas de OpenRocket de escritorio: la base de datos comunitaria y los archivos que el programa de escritorio incluye junto a ella (catálogos antiguos de fabricantes, varios fabricantes de paracaídas y los botones de riel). Aplicar un preajuste solo rellena los campos del componente: puedes retocarlo después. Las piezas antiguas del catálogo están ocultas por defecto; marca la casilla **Mostrar piezas antiguas** del selector para verlas también. El catálogo (~5.200 piezas) viene con la aplicación y sigue la versión de OpenRocket a la que está fijada la aplicación; el catálogo de motores es el que se actualiza cada semana.

### Guardar tus propias piezas {#saving-your-own-parts}

También puedes añadir a ese selector las piezas que construyas. **Guardar como pieza**, bajo el selector en el panel del componente, almacena la pieza tal como está y la ofrece de nuevo en todos los diseños de ese navegador. Tus propias piezas aparecen primero, marcadas con una ★, y la ✕ que las acompaña las elimina.

Se guarda la **pieza entera**, no solo las dimensiones que muestran las columnas del selector: el material y el acabado, el hombro de una ojiva, el número de cuerdas de un paracaídas, la marca de soporte de motor de un tubo, el color. Guardarla de nuevo con el mismo fabricante y nombre reemplaza la copia anterior. Las piezas unidas a la que guardas (su juego de aletas, su tubo interior) no se guardan con ella.

Las piezas guardadas viven en tu navegador junto a tus materiales personalizados y tus motores importados, así que te acompañan entre diseños pero no entre equipos.

**Menú → Piezas personalizadas** es la biblioteca en sí: todas las piezas guardadas, de cualquier tipo, contenga lo que contenga el diseño abierto. La lista está a la izquierda, agrupada por tipo; al seleccionar una pieza se abre a la derecha. Está disponible donde está el panel de componentes, porque una pieza guardada se aplica a través de un componente. El selector dentro del editor de una pieza es independiente y siempre está disponible, porque redimensiona una pieza que el diseño ya tiene.

El editor usa los mismos campos que el panel del componente, en las mismas unidades, así que una ojiva guardada se edita como una ojiva: cambia su nombre, su fabricante o sus notas, y también su forma, longitud, diámetro, hombro, material o color. **Guardar** la escribe en el sitio y la deja seleccionada, así que cambiar el nombre no deja atrás la copia anterior y puedes recorrer la lista sin volver a abrir nada. **Descartar** devuelve la pieza a como estaba almacenada, y pasar a otra pieza con cambios sin guardar pregunta antes. **Eliminar** está en la misma fila, en el otro extremo, y también pregunta. El editor no muestra los campos que describen el lugar de una pieza en un cohete (posición, mover, el selector ordenado por ajuste, el dimensionado del descenso), porque una pieza guardada no tiene padre ni diseño hasta que la aplicas. El selector solo se abre cuando hay seleccionado un componente de un tipo que corresponda, así que no es el lugar para gestionar un mamparo guardado en un cohete que no lleva ninguno. Al eliminar se pregunta primero, en ambos sitios, porque el diseño del que salió la pieza puede que ya no exista.

### Dimensionar un paracaídas {#sizing-a-parachute}

El editor de un **paracaídas** tiene un botón **Dimensionado de descenso…** que abre el dimensionado en un diálogo. A partir de la masa de descenso del diseño (consulta _peso de recuperación_) y la densidad del aire en el campo de vuelo, ofrece:

- la **velocidad de descenso** que produce realmente esta campana, en [tu unidad de velocidad](./settings.md#units), coloreada frente a las bandas aceptadas de **principal** (15–20 ft/s) y **piloto** (50–75 ft/s), y
- el **diámetro de campana** que necesitarías para alcanzar cada banda, con el propio coeficiente de resistencia de esta campana, y
- el diámetro para **tu propia velocidad de descenso**, si introduces una.

Cada diámetro tiene un botón **Usar** que lo pone en la campana, como un único paso de deshacer. Nada más cambia el diseño. Necesita un motor cargado (para conocer la masa de descenso). Con una simulación al día dimensiona a partir de la masa que esta campana bajó en el vuelo. Sin ella, en un cohete de más de una etapa, estima la masa de la propia etapa de la campana, en vacío y con sus motores consumidos, ya que esa etapa baja sola tras separarse. Una etapa configurada para no separarse nunca cuenta con la etapa de encima, y un propulsor lateral configurado para no separarse nunca cuenta con la etapa que lo lleva. Una campana en un propulsor lateral se dimensiona para el cohete entero. La [pestaña Herramientas](./tools.md#parachute-sizing) tiene el mismo dimensionado para un cohete que no está diseñado aquí.

**Antes de ejecutar una simulación, son estimaciones**, y el diálogo lo indica. La masa, la velocidad y la densidad del aire las calcula la aplicación a partir del diseño, no el motor de vuelo. Cuando una simulación ha desplegado realmente este paracaídas, la masa y la velocidad de descenso se sustituyen por lo que registró el motor, leído del propio vuelo, y el diálogo lo indica así. En un diseño por etapas nombra la etapa de la que provienen las cifras: siempre para las cifras medidas, y para una estimación cuando esa etapa baja sola.

Los dos **diámetros** sugeridos siguen siendo estimaciones en todos los casos, y se marcan como tales. Una simulación no puede decirte qué tamaño debe tener un paracaídas.

### Dimensionar una carga de eyección {#sizing-an-ejection-charge}

Las cargas de eyección se dimensionan en [Configuraciones ▸ Bahías](./flight-configurations.md#bays), con una tarjeta por bahía, rellenada a partir del diseño. La [herramienta Carga de eyección](./tools.md#ejection-charge) hace la misma cuenta para una bahía que escribes a mano.

- **La bahía** es el tubo de fuselaje, la ojiva o la transición más cercana por encima del paracaídas o la cinta en el árbol de componentes, así que un principal plegado en la ojiva tiene su bahía allí; la bahía de una ojiva o una transición toma su diámetro interior más ancho y toda su longitud, lo que exagera el volumen, así que escribe las cifras reales en la tarjeta de la bahía. El dispositivo puede ir directamente en el tubo o en un tubo interior dentro de él, como lo llevan muchos diseños para poder moverlo; en ambos casos, la bahía es el tubo de fuselaje que lo rodea. Su **diámetro interior** es el interior del tubo. Su **longitud** es el tramo libre en el que está el dispositivo: desde la pieza más cercana que cierra el tubo por delante del dispositivo hasta la más cercana por detrás. Los mamparos, los anillos de centrado, los topes de motor, los acopladores, el tubo interior de un soporte de motor y el hombro de una ojiva o una transición que entra en el tubo lo cierran, estén donde estén dentro del tubo. Un tubo interior en el que va el dispositivo no lo cierra. Si nada lo cierra, se usa el tubo entero y la tarjeta lo indica; eso sobrestima la carga, así que añade los mamparos al diseño o fija la longitud en la tarjeta. Las cifras de la propia bahía se pueden cambiar ahí sin cambiar el diseño.
- **La presión objetivo** empieza en 15 psi, como en la herramienta.
- **Los pasadores de cizalla** salen del objeto **Pasadores de corte** del diseño: un **objeto de masa** cuyo **Tipo** es **Pasadores de corte**, en cualquier punto dentro del tubo. Tiene un **Número de pasadores**, un **Tamaño del pasador** (#2-56, #4-40 o #6-32), una **Resistencia al corte por pasador** y un **Diámetro del anillo de pasadores**. En blanco, la resistencia es la típica del tamaño, 35 lbf para #2-56, 60 lbf para #4-40 y 90 lbf para #6-32; escribe la del fabricante o la que hayas medido para sustituirla. El anillo es el círculo en el que se reparten los pasadores, y en blanco es el diámetro exterior del propio fuselaje. La vista 3D dibuja los propios pasadores, un tornillo por pasador del tamaño elegido, repartidos por igual alrededor del anillo en el centro del objeto, el primero en la **dirección radial** del objeto. La vista lateral también los dibuja, una cabeza por pasador en el mismo sitio: rellena en el lado que mira hacia ti, un contorno discontinuo en el lado opuesto. La vista trasera también dibuja cada pasador alrededor del anillo, con la cabeza por fuera y el vástago hacia dentro. No se lee ningún nombre: un objeto de masa de cualquier otro tipo no son pasadores, se llame como se llame. Sin un objeto Pasadores de corte, la bahía **no tiene pasadores de cizalla**: no se supone ninguno, y **Tamaño del pasador** en la tarjeta de la bahía, en **Configuraciones ▸ Bahías**, dice **Sin pasadores**. Al elegir ahí un tamaño, la bahía pasa a tener un pasador, y el número y el tamaño de la tarjeta valen solo para esa bahía. El objeto pesa lo que le des, así que también es el peso real de los pasadores en el diseño, y se guarda en el `.ork`.

La tarjeta dice con palabras de dónde salen los pasadores: ninguno en el diseño, del objeto Pasadores de corte o fijados en la bahía.

La carga se dimensiona para la presión por encima del aire exterior, que no depende de lo fino que sea ese aire: una bahía ventilada parte de la presión exterior, así que la pólvora añade la misma presión encima a cualquier altitud. Lo que sí cambia con la altitud es lo bien que arde la pólvora negra. En aire fino y frío, más o menos por encima de 20.000 a 25.000 ft, arde mal, y ninguna cifra de presión lo tiene en cuenta.

#### Guardar las cargas en el diseño {#saving-charges}

Cada tarjeta de bahía guarda en el diseño las cargas que lleva su papel: las cargas del **piloto** para la bahía en la que está el piloto de su etapa, y las del **principal** en las demás. Cada papel tiene una **Carga principal** y una **Carga de respaldo**.

- Las cargas se escriben como **objetos de masa** en el tubo de la bahía, del tipo **Carga de expulsión**, con la masa de la pólvora. Cada una registra a qué está conectada: si es la **principal** o la de **respaldo**, y el paracaídas o la cinta que despliega. Es una carga del piloto o del principal porque su dispositivo es el piloto o el principal de la etapa, así que cambiar el papel del dispositivo se lleva sus cargas con él. Si se vuelven a cambiar, se cambian esos mismos objetos en su sitio, estén donde estén dentro del tubo; vaciar un recuadro quita esa carga. Cada cambio es un paso de deshacer.
- Una carga nueva recibe el nombre **Main charge**, **Main backup charge**, **Drogue charge** o **Drogue backup charge**. El nombre es solo una etiqueta: cámbialo por lo que quieras, y la aplicación sigue reconociendo la carga por sus enlaces.
- **Carga principal** y **Carga de respaldo**, en la tarjeta de la bahía en **Configuraciones ▸ Bahías**, eligen una carga entre todos los objetos de masa de tipo carga de expulsión del diseño, así que una carga que añadiste en la pestaña Diseño, en la bahía o en la bahía del altímetro, pasa a ser de la bahía al elegirla. La bahía de una carga es la de su dispositivo, no el tubo donde está la carga. **Ninguno** quita la carga de la bahía y conserva el objeto de masa.
- **En las propias piezas**, en las propiedades de la pestaña Diseño, sin leer ningún nombre: un objeto de masa de tipo carga de expulsión tiene **Carga de respaldo**, **Despliega** (el paracaídas o la cinta) y **Conectada a** (el altímetro u ordenador de vuelo), y un altímetro u ordenador de vuelo tiene **Unidad de respaldo**. Una carga a la que se da su dispositivo pasa a ser al momento la principal o la de respaldo de la bahía de ese dispositivo. Cuando el diseño tiene exactamente una unidad de respaldo, una carga de respaldo a la que se da un dispositivo se conecta a ella, y una carga principal a la única unidad que no es de respaldo; con más de una de un tipo, elige tú la unidad.
- **Toda la cadena aparece en cada una de sus piezas**, y un cambio en un sitio cambia los demás, porque los enlaces se guardan una sola vez, en las cargas. Una **etapa** tiene una sección **Cableado de recuperación**: para cada dispositivo de su plan, la **Carga principal** y la **Carga de respaldo** y la unidad por la que cada una es **Disparada por**. Un **paracaídas o una cinta** tiene las mismas cuatro opciones en **Desplegado por**. Elegir una carga que tiene otro dispositivo u otra bahía la mueve.
- Una unidad marcada como **Unidad de respaldo** y una carga marcada como **Carga de respaldo** se muestran con **(respaldo)** tras el nombre en el árbol de piezas, en todas las listas donde se eligen y en la tarjeta y el informe de cargas. El nombre en sí no cambia, así que no se añade nada a los nombres del `.ork`.
- Un hueco de respaldo solo lista piezas de respaldo: **Carga de respaldo** ofrece las cargas marcadas como **Carga de respaldo** y la carga de expulsión del motor, y **Disparada por** o **Carga de respaldo conectada a**, debajo, ofrece las unidades marcadas como **Unidad de respaldo**. Una carga marcada como respaldo ofrece igualmente solo unidades de respaldo en su propio **Conectada a**. Una pieza ya elegida sigue en la lista sea cual sea su marca. Las listas de la carga principal ofrecen todas las cargas y todas las unidades.
- Las propiedades de una carga tienen una opción **Despliegue**, **Piloto** o **Principal**, junto a **Despliega**. Es el mismo enlace visto por su papel: **Piloto** enlaza la carga al piloto de su etapa y **Principal** a su principal, y elegir un paracaídas en **Despliega** muestra aquí el papel de ese paracaídas. Estos campos, y las marcas **Carga de respaldo** y **Unidad de respaldo**, solo aparecen en un objeto de masa cuyo **Tipo** es **Carga de expulsión**, **Altímetro** u **Ordenador de vuelo**; una pieza de cualquier otro tipo, sea cual sea su nombre, no los tiene.
- El **Despliegue** de una carga y el de una unidad también aparecen tras el nombre, como **(piloto)** o **(principal)**, y con la marca de respaldo como **(piloto, respaldo)** o **(principal, respaldo)**: en el árbol de piezas y en todas las listas donde se elige la pieza. Una carga enlazada a un paracaídas lleva siempre el papel de ese paracaídas, así que cambiar el dispositivo piloto o principal de la etapa cambia la etiqueta con él. La etiqueta se guarda en el `.ork` junto con la marca de respaldo.
- **Piloto o principal, marcado en la pieza.** Un paracaídas o una cinta tiene una **Función en la recuperación** de **Piloto** o **Principal** en sus propias propiedades: el **Dispositivo piloto** y el **Dispositivo principal** de la etapa, ajustados desde el otro extremo, así que cualquiera de los dos sitios cambia el otro. Piloto pone la etapa en despliegue doble y pasa el piloto a ese dispositivo; cambiar el piloto de la etapa a Principal deja la etapa sin piloto, que es despliegue simple. Un altímetro u ordenador de vuelo tiene un **Despliegue** de **Piloto y principal**, **Piloto** o **Principal**: una carga a la que se da un dispositivo se conecta a la única unidad marcada para ese despliegue antes que a una sin marcar, y nunca a una marcada para el otro.
- **Eyección del motor.** **Carga principal** y **Carga de respaldo**, en la etapa, el paracaídas y la bahía, ofrecen también la **Carga de eyección del motor**. Como **principal** es el ajuste **Desplegar en** del dispositivo: elegirla pone ese ajuste en la carga de eyección del motor, así que el vuelo cambia y sus simulaciones quedan desactualizadas, y elegir en su lugar una carga o Ninguno lo devuelve a la altitud de despliegue para el principal de un despliegue doble y al apogeo para cualquier otro dispositivo. Como **respaldo** es solo un registro, porque un vuelo tiene un único evento de despliegue: nada cambia en la simulación. No tiene unidad que elegir, y con la carga del motor como principal no se ofrece también como respaldo. No se sigue una configuración que cambie ese ajuste: el cableado muestra el del diseño.
- Una carga nunca se borra desde la vista Bahías: **Ninguno** la quita de la bahía, vaciar una casilla de pólvora la deja como está, y solo se borra en la pestaña Diseño.
- **Carga principal conectada a** y **Carga de respaldo conectada a** eligen el altímetro u ordenador de vuelo que dispara cada carga, entre los objetos de masa de esos tipos que hay en el diseño. La carga guarda el enlace a esa pieza, no su nombre, así que cambiar el nombre del altímetro no cambia nada, y borrarlo deja la carga sin conectar.
- Como son objetos de masa, el peso de la pólvora cuenta en el diseño, aparecen en OpenRocket de escritorio como cargas de expulsión y viajan de ida y vuelta en el `.ork`, con sus enlaces.
- Un diseño guardado antes de que las cargas tuvieran enlaces solo tenía los nombres. Al abrirlo, cada objeto de masa con un nombre que contenga "charge" y "main" o "drogue" (y "backup" para la de respaldo), y cada objeto de masa de carga de expulsión con un nombre que contenga "main" o "drogue", se enlaza al dispositivo de ese papel en su bahía. Después su nombre ya no importa. Un objeto de masa que añadas tú con un nombre así no es una carga hasta que el diseño se vuelva a abrir; fija la carga en la tarjeta de la bahía.

Las cargas guardadas aparecen en la pestaña **Resultados**, en una tarjeta **Cargas de recuperación** bajo los eventos del vuelo, y en el [informe de diseño](./files-and-exports.md#rocket-design-report-pdf--csv): una tabla **Cargas de recuperación** en el PDF y filas **Cargas de recuperación** en el CSV del diseño, con la bahía en la que va cada una y el altímetro al que está conectada.

## Materiales {#materials}

Todo componente estructural tiene un **material**, que el motor de física usa (por su **densidad**) para calcular la masa y el CG. Una pieza que añades lleva uno desde que existe: el que hayas puesto en [Ajustes ▸ Materiales](./settings.md#materials), o si no el material de serie con el que el motor la pesaría de todos modos: **Cardboard** para una pieza maciza (**Delrin** para un botón de riel), **Ripstop nylon** para una tela, **Elastic cord** para las cuerdas y el cordón de choque. Son los propios valores por defecto de OpenRocket, los mismos con los que construye cada componente nuevo.

Una pieza aún puede poner **Sin especificar** si su diseño no nombra ningún material. No es una pieza sin peso: el motor recurre a esos mismos materiales de serie. Elige uno de la lista para fijarlo de forma explícita.

Una pieza elegida del catálogo lleva el material de su fabricante, como «Balsa, bulk, BMS typical», con la densidad del fabricante. La mayoría de esos nombres no están en la lista de abajo, así que el selector muestra el material propio de la pieza bajo **De esta pieza**, con su densidad, y es con él con el que se pesa la pieza. Cuando el catálogo indica además la masa de la pieza, como hace con muchas ojivas y transiciones, la densidad es la que reparte esa masa por la pieza, así que la pieza pesa lo que dice su fabricante, como en OpenRocket de escritorio. Un paracaídas con masa indicada la toma como su anulación de masa.

- **Materiales incorporados**: la lista completa de OpenRocket (volumen / superficie / línea, con sus densidades). Cada tipo tiene su propia [unidad de densidad](./settings.md#units) (el material sólido por volumen, la tela del paracaídas por superficie y la cuerda por longitud) y la densidad de un material personalizado se lee en la unidad que esté mostrándose.
- **Materiales personalizados**: define los tuyos (nombre, densidad y a qué grupo pertenece) con **＋ Añadir personalizado…**. Como en OpenRocket de escritorio, un material nuevo se guarda **en este diseño** salvo que marques **Añadir a mis materiales personalizados, para todos los diseños**. Si lo marcas, se guarda en tu navegador y se reutiliza en todos los diseños. Un material personalizado de tu navegador va **dentro de ese grupo**, marcado con una ★, y no en un grupo aparte: casi siempre es una variante de algo que ya está en la lista, así que aparece a su lado. Si le das el **mismo nombre que a uno incorporado**, lo reemplaza con tu densidad en vez de aparecer dos veces.
- **En este diseño**: los materiales propios del diseño, la lista que OpenRocket de escritorio guarda en el `.ork` junto al cohete. Se ofrecen en todas las piezas del diseño, un archivo de escritorio trae su lista y al guardar en `.ork` se vuelve a escribir. Una entrada que la lista incorporada ya tiene con la misma densidad no aparece dos veces.

**Menú → Materiales personalizados** (también **Gestionar materiales personalizados…** al final de cualquier lista de materiales) es donde se editan y eliminan los materiales personalizados, como en Preferencias ▸ Materiales personalizados de OpenRocket de escritorio. Muestra los materiales propios del diseño y los de tu navegador, cada grupo con su encabezado, y al seleccionar uno se abre a la derecha con las piezas de este diseño hechas de él. **Material nuevo** añade uno; su casilla empieza marcada, así que va a tu navegador salvo que la desmarques. Los materiales incorporados no aparecen, porque ninguno se puede cambiar.

- Cambiar un material de **este diseño** cambia todas las piezas hechas de él. Cambiar uno de **tu navegador** no cambia ninguna pieza que ya lo use; si hay piezas de este diseño que usan la versión anterior, esa se queda en este diseño para ellas.
- Un material de este diseño del que hay piezas hechas no se puede eliminar; el diálogo nombra las piezas. Eliminar de tu navegador uno que usan piezas lo deja en este diseño.
- **Eliminar todos** quita todos los materiales de las dos listas. Las piezas conservan su material.

> Nota: el **nombre y la densidad** de un material sobreviven al viaje de ida y vuelta por `.ork`, incluso los de un material que esta aplicación tiene y OpenRocket de escritorio no. Un material guardado en este diseño viaja con el archivo; uno de la lista personalizada de tu navegador no. Consulta las [preguntas frecuentes](./faq.md).

La lista de materiales es **la propia de OpenRocket**: los 32 materiales de volumen, los 8 de superficie y los 42 de línea, con los mismos nombres, densidades y grupos. La aplicación añade las dos cosas siguientes.

### Dos cordones elásticos corregidos {#corrected-materials}

El cordón elástico plano de 19 mm y 25 mm aparece una segunda vez como **Elastic cord, corrected**, a 0,0123 y 0,016 kg/m. Las entradas originales no se tocan, así que un diseño que ya nombre una conserva la densidad con la que se guardó. En un diseño nuevo, elige la corregida.

### Adhesivos {#adhesives}

La aplicación añade un grupo **Adhesivos**, para los filetes de las aletas. Cada densidad de abajo está tomada de un documento del fabricante, citado en la tabla y guardado en los campos `source` y `note` de la propia entrada.

| Material                       | kg/m³ | Qué es la cifra                                                      | Fuente                                                                                                                                                                                 |
| ------------------------------ | ----- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| West System 105/205 Fast       | 1180  | densidad relativa curada 1,18                                        | [TDS](https://www.westsystem.com/app/uploads/2022/09/105_205-207-Combined.pdf)                                                                                                         |
| West System 105/206 Slow       | 1180  | curada 1,18                                                          | [TDS](https://www.westsystem.com/app/uploads/2022/09/105_205-207-Combined.pdf)                                                                                                         |
| West System 105/207 Clear      | 1150  | curada 1,15                                                          | [TDS](https://www.westsystem.com/app/uploads/2022/09/105_205-207-Combined.pdf)                                                                                                         |
| West System 105/209 Extra Slow | 1160  | curada 1,16                                                          | [TDS](https://www.westsystem.com/app/uploads/2022/09/105_205-207-Combined.pdf)                                                                                                         |
| West System Six10              | 1180  | curada 1,18 (resina 1,17, endurecedor 1,04)                          | [TDS](https://www.westsystem.com/app/uploads/2022/12/Six10-Technical-Data-Sheet.pdf)                                                                                                   |
| West System G/5 Five-Minute    | 1210  | curada 1,21                                                          | [TDS](https://eu.westsystem.com/app/uploads/2022/12/G5-Five-Minute-Epoxy-Adhesive-2024.pdf)                                                                                            |
| AeroPoxy PR2032/PH3660         | 1110  | curada 1,11                                                          | [Boletín PTM&W](https://web.archive.org/web/20220626225252/https://www.ptm-w.com/aeropoxy/AEROPOXY%20Product%20Bulletins/AEROPOXY%20PR2032%20Bulletin%20w-4%20Hardeners%2024Jun08.pdf) |
| AeroPoxy ES6209                | 1090  | curada 1,09 (resina 1,10, endurecedor 0,98)                          | [Boletín PTM&W](https://web.archive.org/web/20240712145738/https://www.ptm-w.com/aeropoxy/AEROPOXY%20Product%20Bulletins/AEROPOXY%20ES6209%20Bulletin.pdf)                             |
| RocketPoxy G5000               | 1500  | «densidad relativa mezclada 1,50»                                    | [Ficha de Glenmarc](https://www.glenmarc.com/datasheets/EPOXY/RP_G5000_DATASHEET.pdf)                                                                                                  |
| TotalBoat High Performance     | 1080  | **líquido mezclado**: resina 1,11, endurecedor ~1,00, 2:1 en volumen | [SDS](https://portal.sdsguru.com/SDS/Download/26223), [proporciones](https://www.totalboat.com/products/high-performance-epoxy-resin)                                                  |
| BSI Quik / Mid / Slow-Cure     | 1060  | **líquido mezclado**: par del SDS 0,97 / 1,15, 1:1 en volumen        | [SDS](https://bsi-inc.com/sds_pdf/sds_slow_cure.pdf)                                                                                                                                   |
| J-B Weld Original              | 1840  | **líquido mezclado**: parte A 1,78, parte B 1,902, 1:1 en volumen    | [SDS parte A](https://cecas.clemson.edu/cedar/wp-content/uploads/2016/10/J-B-Weld.pdf), [SDS parte B](https://media.napaonline.com/is/content/GenuinePartsCompany/2118182pdf)          |
| Cola de carpintero (PVA, seca) | 1190  | película seca; ver abajo                                             | [TDS de Titebond III](https://ardec.ca/media/catalog/specs/tds-titebond-III-ultimate-wood-glue.pdf)                                                                                    |

Notas sobre las cifras:

- **Curado, no mezclado.** West System, AeroPoxy y RocketPoxy dan el sólido curado. Los demás dan sus componentes líquidos en la proporción del fabricante; un cordón curado queda de un 2 a un 3 por ciento más denso.
- **La cola de carpintero** es la cifra en seco. Describe el cordón una vez seco, no recién aplicado.
- **Un filete espesado es otro material.** Las microesferas bajan un cordón de West System a unos 600-800. Pesa tu propia mezcla y añádela como material personalizado.
- **ProLine 4500 no está**: el fabricante no publica su densidad. Para añadirla, pesa un volumen conocido y divide.

## Apariencia {#appearance}

La sección **Apariencia** de cada pieza define cómo se dibuja. Nada de lo que contiene cambia la simulación. Tiene dos ajustes, como la pestaña Apariencia de OpenRocket de escritorio:

- **Estilo de figura**: el **Color del componente** con el que las vistas 2D y la vista 3D **Figura** dibujan la pieza, y el **Estilo de línea del componente** con el que las vistas 2D trazan su contorno: **Continua**, **Discontinua**, **Punteada** o **Trazo y punto**. **Estilo predeterminado** deja el contorno como lo dibuja la vista: continuo en la mayoría de las piezas y discontinuo en las que van guardadas dentro del fuselaje. Con **Usar color predeterminado** marcado, la pieza toma su color y su estilo de línea predeterminados, y no se puede cambiar ninguno de los dos. **Guardar como estilo predeterminado** hace que el color y el estilo de línea de la pieza sean los predeterminados de todas las piezas de su tipo, en todos los diseños, y devuelve esta pieza al predeterminado. Los predeterminados guardados aparecen en [Ajustes ▸ Colores](./settings.md#colors), donde se pueden cambiar o quitar. Se guardan en tu navegador y no en el archivo del diseño.
- **Apariencia 3D**: lo que muestran la vista 3D **Acabado** y la trayectoria de vuelo 3D. **Color** es la pintura, **Brillo** indica cuánto brilla (un brillo mayor también refleja más de la sala de estudio de luz suave con la que las vistas 3D iluminan el modelo) y **Opacidad** lo sólida que se ve. Con **Usar predeterminada** marcado, la pieza se dibuja con el color que tiene su tipo en [Ajustes ▸ Colores](./settings.md#colors) y con el brillo predeterminado de OpenRocket de escritorio para ese tipo.

Los tubos del cuerpo, los tubos interiores, las ojivas, las transiciones, las guías de lanzamiento, las aletas tubulares y los juegos de aletas también tienen un interior. Marca **Usar apariencia distinta por fuera y por dentro** para dar al interior su propia apariencia en una pestaña **Interior**, y elige con **Apariencia de los bordes** cuál de las dos toman los extremos cortados. En un juego de aletas, las dos son el **Lado izquierdo** y el **Lado derecho**.

### Calcomanías {#decals}

Una **Calcomanía** es una imagen puesta sobre la pintura en la vista 3D **Acabado**, en la trayectoria de vuelo 3D y en la vista previa que lleva un `.ork` guardado, como las texturas de OpenRocket de escritorio. **Elegir imagen…** acepta un archivo PNG, JPEG, GIF, BMP o WebP de hasta 32 MB, y la lista de al lado ofrece cada imagen que el diseño ya usa, o **Ninguna**. La calcomanía va con cada apariencia, así que el interior de un tubo o el lado derecho de una aleta pueden llevar la suya. Como el resto de la apariencia 3D, solo se puede cambiar con **Usar predeterminada** desmarcado.

- **Escala** es el tamaño de la imagen respecto a la pieza en cada dirección, alrededor y a lo largo de un tubo, o a lo largo de la cuerda y de la envergadura de una aleta: con 1 la imagen cubre la pieza una vez, y con 0,5 es la mitad de grande y cabe dos veces.
- **Desplazamiento** corre la imagen alrededor y a lo largo de la pieza, como fracción de la pieza.
- **Rotación** gira la imagen.
- **Bordes**: lo que se ve más allá del borde de la imagen, como lo dibuja la vista 3D de OpenRocket de escritorio. **Repetir** repite la imagen en mosaico por toda la pieza. **Espejo** la repite volteada una vez sí y otra no, de modo que los mosaicos encajan borde con borde. **Ajustar** la muestra una vez y estira sus píxeles del borde por el resto. **Pegatina** la muestra una vez y deja ver la pintura a su alrededor.
- **La opacidad afecta a la calcomanía**: desmarcado, la calcomanía queda opaca donde la pintura tiene la **Opacidad** reducida; marcado, la calcomanía se desvanece con la pintura.

Al guardar, cada imagen va dentro del `.ork` en `decals/`, como en el escritorio, así que el archivo se abre en OpenRocket de escritorio con sus calcomanías, y las calcomanías de un archivo de escritorio se abren aquí. Las imágenes se guardan en tu navegador aparte del diseño, y una copia de seguridad de tus piezas guardadas lleva las que esas piezas usan. Si un navegador ya no tiene una imagen (un diseño de otro navegador, o datos del sitio borrados), la pieza muestra solo la pintura, el editor lo indica y al guardar esa imagen queda fuera; vuelve a elegirla para recuperarla. Las imágenes que ya no usa ningún diseño ni pieza guardada se borran del navegador de vez en cuando, y **Ajustes ▸ General ▸ [Borrar imágenes de calcomanías sin usar](./settings.md#general)** las borra cuando quieras.

## Soporte del motor {#motor-mount}

Para volar, un cohete necesita un soporte de motor (un tubo interior, o cualquier tubo del cuerpo o interior con su casilla **Soporte de motor** marcada) con un motor asignado. La elección y configuración de motores se trata en **[Motores](./motors.md)**.

Los soportes y los motores se mantienen sincronizados automáticamente: añade un soporte y viene con un motor por defecto; elimina uno y su motor se limpia. Como un diseño no se puede simular sin él, eliminar (o desmarcar) tu **único** soporte de motor pide confirmación primero.

## Estabilidad de un vistazo {#stability-at-a-glance}

La franja **Información** inferior muestra la longitud del diseño actual, su diámetro máximo, la relación de finura, la masa y el CG vacío/cargado, el CP, el peso de recuperación (masa de descenso), la estabilidad (en calibres en la rampa y como % de la longitud), el coeficiente de resistencia y la pendiente de fuerza normal a Mach 0,3, y los momentos de inercia de balanceo y cabeceo con el cohete cargado. Haz clic en su título para plegarla a la longitud y la estabilidad en la rampa, y otra vez para desplegarla. Hay más detalle en **[Vistas y análisis](./views-and-analysis.md)**.

### Truco de resistencia de base {#base-drag-hack}

El método de Barrowman ignora la resistencia de base, lo que desplaza el CP hacia atrás en cohetes cortos y anchos, así que puede considerar uno de ellos menos estable de lo que vuela. **Truco de resistencia de base (solo lecturas de estabilidad)**, en las propiedades de la etapa más trasera, aplica la "Base Drag CP Correction" de OpenRocket: un cono invisible detrás de la cola, con la punta hacia delante, tan ancho como la cola y de π diámetros de largo, sin masa ni resistencia.

Solo la estabilidad, el CP y el Cd incluyen el cono. Las simulaciones y el optimizador nunca lo vuelan, así que activarlo no las marca como desactualizadas. Ninguna vista lo dibuja ni lo lista, y la longitud y los avisos son los del propio diseño. La lectura de estabilidad de la vista del cohete indica cuándo está activado el truco.

OpenRocket de escritorio y RockSim no tienen este ajuste, así que un archivo exportado lleva el propio cono (consulta [Archivos y exportaciones](./files-and-exports.md#base-drag-hack-cone)). Al abrir un archivo con ese cono detrás de la cola, tanto si lo escribió esta aplicación como si lo hiciste a mano, se quita el cono y se activa el truco en su lugar.
