---
title: "Glosario"
sidebar_position: 17
---

Los términos que la aplicación muestra en pantalla, y los símbolos de sus gráficas y descargas. Cada entrada da una definición sencilla y después dónde te encuentras con el término (_En la aplicación_). Una palabra en negrita tras **Ver** es otra entrada de este glosario.

Usa el buscador de la parte superior de este sitio, o el buscador del diálogo **Ayuda** de la aplicación, para llegar a un término desde cualquier parte.

## A {#a}

**Acabado de superficie**: Lo rugosa que es la superficie de una pieza, lo que cambia el arrastre por fricción. _En la aplicación:_ **Acabado**, junto al material de la pieza, o con el motor Astra una [rugosidad propia](./designing-a-rocket.md#custom-roughness).

**Aceleración**: La rapidez con la que cambia la velocidad. _En la aplicación:_ el recuadro **Acel. máx**, la gráfica de aceleración y las columnas `Az`, `Al`, `Ax`, `Ay`, `Abx`, `Aby`, `Abz` de una exportación de datos de vuelo. Un acelerómetro a bordo marca unos 1 G en la rampa donde esto marca cero, porque esto es la aceleración respecto al suelo con la gravedad ya tenida en cuenta.

**Aceleración de Coriolis**: La aceleración lateral aparente de cualquier cosa que se mueve sobre una Tierra que gira. Diminuta en vuelos de modelismo; está en los datos porque el motor la modela. _En la aplicación:_ la columna `Ac`, y la opción **Geodésico** de lanzamiento que cambia el modelo.

**Acelerón de apertura**: El tirón cuando se infla un paracaídas. Una velocidad de apertura alta lo hace más fuerte. Ver **Rasgado del tubo**.

**Acoplador de tubo**: Un tubo que encaja dentro de dos tubos del fuselaje para unirlos.

**Agujero de venteo**: Un orificio en el centro de un paracaídas, que le hace descender más rápido y más estable. _En la aplicación:_ no tiene campo; un diámetro de agujero de venteo leído de un archivo `.ork` se conserva y se vuelve a escribir al guardar el diseño.

**Aleta libre**: Una aleta cuyo contorno dibujas punto por punto en lugar de elegir un trapecio o una elipse. _En la aplicación:_ el editor de aletas libres, que también importa un contorno desde una imagen.

**Altitud del campo de vuelo**: La altura del lugar de lanzamiento sobre el nivel del mar, que fija el aire estándar con el que vuelas si dejas la temperatura y la presión en blanco. _En la aplicación:_ **Altitud** en las condiciones de lanzamiento. Ver **ISA**.

**Ángulo de ataque (AoA, α)**: El ángulo entre hacia dónde apunta el cohete y hacia dónde va. _En la aplicación:_ la columna **Ángulo de ataque** y el aviso de ángulo de ataque grande, que salta cuando un vuelo sale del rango en el que la aerodinámica es válida.

**Ángulo de inclinación de aleta**: Una aleta inclinada sobre su propia raíz, que hace girar el cohete en vuelo. _En la aplicación:_ **Ángulo de inclinación** en un juego de aletas.

**Ángulo del raíl o de la varilla**: Cuánto se inclina la guía de lanzamiento respecto a la vertical. _En la aplicación:_ **Ángulo** en las condiciones de lanzamiento, con **Dirección** para hacia dónde se inclina, o **Lanzar siempre contra el viento** para orientarla automáticamente.

**Anilla de lanzamiento**: Un tubito en el fuselaje que se desliza por la varilla de lanzamiento. _En la aplicación:_ **Tubo guía** en el árbol de componentes.

**Anillo de centrado**: Un anillo que mantiene un tubo interior centrado dentro de otro mayor.

**Anillo de empuje (tope de motor)**: Un anillo dentro del tubo motor que impide que el motor se deslice hacia delante con el empuje.

**Anulación**: Sustituir algo que la aplicación calcularía por un valor que tú das: una masa, un CG, un coeficiente de arrastre. Se usa cuando has pesado la pieza real.

**Anulación de Cd**: Sustituir el coeficiente de arrastre calculado de una pieza por uno que tú das. _En la aplicación:_ la sección **Anulaciones**. Ver **Anulación**.

**Anulación de masa y de CG**: Sustituir la masa o el CG calculados de una pieza por los medidos, opcionalmente para todo su subárbol. _En la aplicación:_ la sección **Anulaciones**. Ver **Anulación**.

**Apogeo**: El punto más alto de un vuelo. _En la aplicación:_ el recuadro **Apogeo** y el evento de vuelo `APOGEE`. Un vuelo que se detuvo mientras todavía subía no tiene ninguno, y su recuadro dice **Máxima registrada**.

**Área y longitud de referencia**: El área y la longitud con las que se expresan los coeficientes aerodinámicos, tomadas ambas del diámetro del cuerpo. _En la aplicación:_ las columnas `Ar` y `Lr`. La longitud de referencia no es lo mismo que la **Longitud aerodinámica**.

**Arrastre**: La fuerza que se opone al movimiento a través del aire. El arrastre **con motor** es el que hay mientras el motor funciona y el arrastre **sin motor** el de después; difieren porque un motor encendido llena la base del cohete. _En la aplicación:_ la familia de columnas `Cd` y el panel de análisis de arrastre.

**Axial / radial**: A lo largo del eje del cohete / hacia fuera de él. _En la aplicación:_ la colocación axial es **Posición desde** y **Desplazamiento**; la radial es **Desplazamiento radial** y **Dirección radial**.

**Azimut / cenit**: Rumbo de la brújula / ángulo respecto a la vertical. _En la aplicación:_ las columnas `Φ` y `Θ`; la orientación de la guía de lanzamiento usa el mismo par.

## B {#b}

**Barrido**: Cuánto queda la punta de una aleta por detrás de su raíz. El **ángulo de barrido** es lo mismo expresado como ángulo. _En la aplicación:_ **Flecha** y **Ángulo del borde de ataque** en un juego de aletas, que se siguen.

**Barrido de deriva**: Volar la misma simulación a lo largo de una cuadrícula de velocidades y rumbos de viento para ver dónde podría aterrizar. _En la aplicación:_ el botón **Deriva** de la **Traza en tierra**, que abre el panel **Barrido de deriva**.

**Barrowman (método)**: El método analítico original para hallar el centro de presión de un cohete a partir de las formas de sus componentes. El motor usa la forma extendida. Ver **Barrowman extendido**.

**Barrowman extendido**: El método aerodinámico que el motor usa para el CP, la fuerza normal y la estabilidad. Es preciso en vuelo subsónico y transónico, y aproximado por encima de Mach 1,5 aproximadamente, donde la aplicación lo indica. Ver **Barrowman (método)**.

**Botón de riel**: Un pequeño tetón en el fuselaje que corre por la ranura de un raíl de lanzamiento; la alternativa habitual a las guías de lanzamiento en cohetes grandes.

## C {#c}

**Cabeceo / guiñada / balanceo**: La rotación sobre los tres ejes: morro arriba y abajo / morro a izquierda y derecha / giro sobre el eje longitudinal. _En la aplicación:_ las columnas de tasa `dθ`, `dΨ` y `dΦ`.

**Calibre**: Un diámetro del cuerpo, usado como unidad del margen de estabilidad. Dos calibres de margen significa que el CP queda dos diámetros por detrás del CG. _En la aplicación:_ las lecturas de estabilidad, que también ofrecen un porcentaje de la longitud.

**Carga de eyección**: La carga de pólvora que presuriza el fuselaje para expulsar un dispositivo de recuperación. Normalmente la del motor; a veces electrónica.

**Carga útil**: Todo lo que el cohete lleva y que no está ahí para hacerlo volar: un altímetro, una cámara, un huevo.

**Centro de gravedad (CG)**: Donde el cohete se equilibra. _En la aplicación:_ el marcador de CG en las vistas, el recuadro de CG, y la gráfica y la columna **CG**. Se mueve hacia delante a medida que se quema el propelente.

**Centro de presión (CP)**: Donde actúan las fuerzas aerodinámicas. _En la aplicación:_ el marcador de CP, el recuadro de CP, y la gráfica y la columna **CP**. Se mueve con el ángulo de ataque y el número de Mach. En la vista Aero puede leerse como longitud o como porcentaje de la longitud total o de la **Longitud aerodinámica**.

**Cinta**: Una cinta usada en lugar de un paracaídas para un descenso rápido y a la deriva en cohetes pequeños. _En la aplicación:_ **Cinta**, dimensionada por longitud y ancho de tira.

**Coeficiente de arrastre (Cd)**: El arrastre expresado con independencia del tamaño y la velocidad, para poder comparar formas. _En la aplicación:_ la columna `Cd`, el recuadro de coeficiente de arrastre, el resultado **CD en Max-Q** y el **Coef. de resistencia** propio de cada dispositivo de recuperación.

**Cola de bote**: Una transición en la cola que se estrecha hacia atrás, reduciendo el arrastre de base. _En la aplicación:_ una **Transición** cuyo **Diámetro trasero** es menor que su **Diámetro delantero**.

**Componente**: Una pieza del cohete. El **árbol de componentes** es la lista anidada de todas, y el **padre**, los **hijos** y el **subárbol** de una pieza son su lugar en ese anidamiento. _En la aplicación:_ el árbol a la izquierda del espacio de diseño.

**Componente preajustado**: Una entrada de catálogo de una pieza comercial real, de modo que elegirla rellena las dimensiones y el material. _En la aplicación:_ el selector de componentes.

**Configuración de vuelo**: Una combinación con nombre de motores, encendido y opciones de despliegue para el mismo diseño, para mantener varios montajes en paralelo. _En la aplicación:_ el selector de configuración.

**Cordón de choque**: La cuerda que une las secciones del cohete para que sigan juntas tras la eyección. _En la aplicación:_ **Cordón de choque**, con una longitud de cordón y una densidad lineal. Uno nuevo está en **Auto**, como en el escritorio: el motor hace el cordón tres veces la longitud del cohete, y la casilla muestra esa cifra.

**Cordones de suspensión**: Las cuerdas que van de la cúpula al cohete. _En la aplicación:_ **Cuerdas de suspensión**, **Longitud de cuerda** y **Material de las cuerdas** en un paracaídas.

**Corte transversal**: La forma de una aleta vista de canto: cuadrada, redondeada o perfil aerodinámico. Cambia el arrastre, y cambia la masa. _En la aplicación:_ **Sección** en un juego de aletas.

**Cuerda / cuerda de raíz / cuerda de punta**: El ancho de una aleta en el sentido del flujo / en el cuerpo / en su punta. _En la aplicación:_ campos de un juego de aletas trapezoidales.

**Cúpula**: La parte de tejido de un paracaídas, frente a sus cordones. _En la aplicación:_ el **Diámetro** del paracaídas es el de su cúpula.

**Curva de empuje**: El empuje frente al tiempo de un motor concreto, medido en banco. _En la aplicación:_ la gráfica del explorador de motores, y lo que una simulación vuela realmente.

## D {#d}

**Delante / detrás**: Hacia el morro / hacia la cola, apunte el cohete a donde apunte. _En la aplicación:_ etiquetas como **Diámetro delantero**, **Hombro trasero** y **Sobresaliente del motor**. Mover el CP hacia atrás sube el margen de estabilidad; mover el CG hacia atrás lo baja.

**Densidad del aire**: La masa de aire por metro cúbico. Baja cuando el aire se calienta o la presión cae, y escala todas las fuerzas aerodinámicas y todas las velocidades de descenso, así que el mismo cohete vuela distinto en dos campos. _En la aplicación:_ la fijan **Temperatura** y **Presión** en las condiciones de lanzamiento; la columna `ρ` la sigue durante el vuelo. Ver **ISA**.

**Densidad del material**: Lo que pesa un material por unidad de volumen, de área o de longitud: volumétrica para sólidos, superficial para tejidos, lineal para cordón. _En la aplicación:_ el selector de materiales, donde se pueden añadir materiales propios.

**Deriva**: Cuánto se aleja el cohete de la rampa a favor del viento al aterrizar. _En la aplicación:_ la **Traza en tierra**, la lectura de deriva y el **Barrido de deriva**.

**Descenso balístico**: Bajar sin ningún dispositivo de recuperación desplegado. _En la aplicación:_ un vuelo sin dispositivo, o uno en el que el despliegue nunca se activó, aterriza a velocidad balística; la velocidad de impacto dice con cuánta fuerza.

**Designación del motor**: El nombre de un motor, como `C6-5`: clase de impulso, empuje medio, retardo de eyección. _En la aplicación:_ el explorador de motores.

**Desplazamiento**: A qué distancia queda una pieza de la referencia que nombra su **Posición desde**: la parte superior o inferior de su padre, el medio, o una distancia absoluta desde el morro.

**Despliegue**: La apertura de un dispositivo de recuperación. Su **activador** es lo que lo abre: el apogeo, una altitud durante el descenso, la carga de eyección de un motor o un evento de etapa. _En la aplicación:_ **Desplegar en** en un dispositivo de recuperación, y el evento de vuelo `RECOVERY_DEVICE_DEPLOYMENT`, que nombra el dispositivo que se abrió.

**Despliegue dual**: Recuperación en dos tiempos: un piloto en el apogeo y un principal más abajo, para recortar la deriva sin aterrizar fuerte. _En la aplicación:_ elige **Despliegue dual** en el **Tipo de despliegue de recuperación** de la etapa y escoge el **Dispositivo piloto**; el principal se juzga entonces con sus propios límites de velocidad.

**Desviación típica (σ)**: Cuánto varía una magnitud aleatoria alrededor de su media. _En la aplicación:_ la σ de las rachas de viento, que fija cuánto fluctúa el viento alrededor de la media que diste.

**Diámetro interior**: El diámetro interno de un tubo. _En la aplicación:_ el campo **Diámetro interior**, que forma pareja con el diámetro exterior y la pared: al escribir el interior se reescribe la pared y el exterior se queda donde está.

**Dimensionado del descenso**: Averiguar qué paracaídas necesita un cohete para una velocidad de descenso elegida. _En la aplicación:_ el bloque de dimensionado del descenso bajo un paracaídas seleccionado, que es una estimación hasta que una ejecución lo ha volado. Ver **Estimación**.

## E {#e}

**Ejecución desactualizada**: Una simulación guardada cuyo resultado ya no describe las entradas actuales, porque han cambiado el diseño, los ajustes de la propia simulación, la configuración de vuelo o una preferencia de ejecución. _En la aplicación:_ la fila se marca como desactualizada; vuelve a ejecutarla para poner al día los números.

**Ejecución guardada**: Una simulación conservada en la lista con sus resultados, para poder comparar varias. Ver **Ejecución desactualizada**.

**Elipse de deriva**: La elipse a dos desviaciones típicas alrededor de los aterrizajes de un **Barrido de deriva**, dibujada sobre la **Traza en tierra**. Muestra la dispersión que un único punto de aterrizaje oculta.

**Empuje**: La fuerza que produce un motor. El **empuje medio** es su media durante la combustión (el número del nombre del motor) y el **empuje de pico** su máximo. _En la aplicación:_ la columna **Empuje** y la curva de empuje.

**Estimación**: Una cifra que la aplicación calcula a partir del diseño en lugar de leerla de un vuelo. La aplicación lo indica donde muestra una, y la sustituye por la cifra del propio motor en cuanto una simulación la tiene. _En la aplicación:_ **Masa (Recuperación, est.)** y el bloque de dimensionado del descenso antes de una ejecución.

**Etapa**: Una sección con su propio motor que puede separarse. El **desarrollo en serie** son etapas apiladas de morro a cola; ver **Etapa paralela** para las de al lado.

**Etapa paralela (propulsor lateral)**: Un propulsor montado al costado del cohete en lugar de debajo, que se separa y vuela su propia rama. _En la aplicación:_ **Propulsor** en el árbol de componentes.

**Evento de encendido**: Lo que enciende un motor: **Lanzamiento**, **Eyección de la etapa inferior** o **Fin de combustión de la etapa inferior**. **Automático** es Lanzamiento para la etapa que despega y la eyección de la etapa inferior para las demás; **Nunca** deja el motor sin encender. Con un **retardo de encendido** espera ese tiempo después. _En la aplicación:_ los ajustes **Encendido** y **Retardo de encendido** del motor.

**Evento de separación**: Una etapa que suelta la de debajo, opcionalmente tras un **retardo de separación**. _En la aplicación:_ los ajustes de separación de la etapa, y el evento de vuelo `STAGE_SEPARATION`.

**Evento de vuelo**: Algo que el motor registra en un instante: despegue, salida de la guía, fin de combustión, apogeo, despliegue, separación, impacto. _En la aplicación:_ la tabla de eventos y los marcadores de las gráficas.

**Exportación del informe**: El resumen imprimible de un diseño y sus ejecuciones. _En la aplicación:_ **Informe del cohete (PDF)** en el menú.

## F {#f}

**Factor de escala**: Multiplicar las dimensiones de todo un diseño para hacer una versión mayor o menor. _En la aplicación:_ el diálogo **Escalar cohete**.

**Fin de combustión**: El momento en que el motor deja de empujar; el **tiempo de combustión** es cuánto ha durado. _En la aplicación:_ el evento de vuelo `BURNOUT`, y el tiempo de combustión del propio motor en el explorador de motores.

**Finura (relación de)**: La longitud total dividida por el diámetro máximo. Un número bajo es rechoncho, uno alto es una aguja. _En la aplicación:_ un recuadro de estadísticas.

**Forma en planta**: Una aleta vista de frente, y el **área en planta** es el área de ese contorno.

**Franja Información**: La fila de recuadros bajo las vistas del diseño, con el título **Información** (antes, la tira de estadísticas): longitud, diámetro, relación de finura, masa vacía y cargada, CG, CP, masa de recuperación, estabilidad, coeficiente de arrastre, pendiente de fuerza normal y los momentos de inercia. Todas sus cifras vienen del motor mientras editas, salvo las marcadas como estimación. Ver **Estimación**.

**Fuerza normal (sustentación)**: La fuerza aerodinámica perpendicular al eje del cohete, que es la que le hace orientarse al viento o corregir. Su coeficiente es `Cn`, y la pendiente de este frente al ángulo de ataque es CNα.

**Fuselaje**: El cuerpo exterior del cohete: los tubos, el morro y las transiciones sobre los que realmente fluye el aire, frente a lo que va dentro de ellos.

## G {#g}

**Guía de lanzamiento**: Lo que mantiene recto al cohete hasta que va lo bastante rápido para que sus aletas funcionen: una **varilla** que pasa por anillas de lanzamiento, o un **raíl** en el que encajan botones de riel. _En la aplicación:_ **Longitud** y **Ángulo** en las condiciones de lanzamiento, bajo un encabezado con el nombre de las guías del diseño: **Raíl de lanzamiento** para botones de riel, **Varilla de lanzamiento** para anillas de lanzamiento, y **Guía de lanzamiento** para un diseño sin ninguna de las dos o con ambas.

**Guía de marcado**: Una plantilla imprimible para envolver el tubo y marcar las posiciones de aletas y anillas. _En la aplicación:_ una exportación.

## H {#h}

**Haack (Von Kármán)**: Un perfil de morro deducido para minimizar el arrastre con una longitud y un volumen dados; las formas LV-Haack y LD-Haack están en los extremos de un parámetro de forma. _En la aplicación:_ una **Forma** de morro, con **Parámetro de forma**.

**Hombro**: El extremo escalonado de un morro o una transición que se enchufa en el tubo de detrás. Un hombro **tapado** se cierra con un disco, lo que añade masa. _En la aplicación:_ **Diámetro del hombro**, **Longitud del hombro**, **Espesor del hombro** y **Hombro tapado**.

**Hombro tapado**: Un hombro cerrado por un disco, que añade masa. _En la aplicación:_ la casilla **Hombro tapado**. Ver **Hombro**.

## I {#i}

**Impresión 3D, CAD y archivos de corte**: Geometría exportada para fabricar: malla para impresión, sólidos para CAD, y contornos planos para cortar aletas, anillos y mamparos. _En la aplicación:_ las exportaciones de geometría.

**Impulso**: El empuje multiplicado por el tiempo que dura, en newton-segundo: el empujón total que da un motor. Los motores se agrupan en **clases de impulso** (A, B, C y siguientes), cada una el doble de la anterior. _En la aplicación:_ el explorador de motores y la fila **Impulso total** del informe.

**Instalación sin conexión**: La aplicación se instala en tu dispositivo y funciona sin red, incluida esta documentación y los diseños de ejemplo que trae. Un campo de vuelo a menudo no tiene cobertura. _En la aplicación:_ el aviso de instalación de tu navegador, y **Ayuda**, que se lee sin conexión tras la primera visita, instalada o no.

**Instancia**: Una repetición de una pieza: un par de botones de riel, un anillo de cápsulas, un racimo de tubos. _En la aplicación:_ **Número de instancias** y **Separación entre copias** en una pieza que se puede repetir.

**Integración**: Avanzar el vuelo en pequeñas porciones de tiempo, que es como se calcula toda la trayectoria. El motor usa por defecto **RK6**, un integrador Runge-Kutta de sexto orden, o **RK4**, el de cuarto orden que OpenRocket de escritorio usa por defecto, cuando el método de simulación lo pide; los dos adaptan su paso. Ver **Paso de tiempo**.

**Intensidad de turbulencia**: La σ de las rachas expresada como porcentaje del viento medio, que a menudo es la forma más fácil de pensarla. _En la aplicación:_ **Intensidad de turbulencia** en las condiciones de lanzamiento y en el editor del perfil de viento, donde ella y la desviación estándar se siguen.

**Interferencia de aletas**: El arrastre y la sustentación adicionales donde una aleta se une al cuerpo. OpenRocket cuenta la sustentación que las aletas transmiten al cuerpo en aletas trapezoidales sobre un tubo de cuerpo (NACA Report 1307). _En la aplicación:_ el modelo aerodinámico opcional **MMRocket** añade un 80 % al arrastre por fricción de cada juego de aletas, y la misma sustentación transmitida a las aletas que el modelo de OpenRocket deja fuera. Ver [Ajustes → Modelo de vuelo](./settings.md#flight-model).

**ISA**: La Atmósfera Estándar Internacional: un modelo acordado de cómo cambian la temperatura, la presión y la densidad con la altitud. _En la aplicación:_ lo que vuela un vuelo cuando las condiciones de lanzamiento dejan la temperatura y la presión en blanco.

## J {#j}

**Juego de aletas**: Un grupo de aletas idénticas repartidas alrededor del cuerpo. _En la aplicación:_ juegos de aletas trapezoidales, elípticas y libres, cada uno con un número de aletas.

**Juego de cápsulas**: Un grupo de cápsulas externas llevadas junto al fuselaje, cada una capaz de contener sus propias piezas. _En la aplicación:_ **Cápsula** en el árbol de componentes.

## L {#l}

**Lastre**: Masa añadida a propósito, normalmente en el morro, para mover el CG hacia delante y subir el margen de estabilidad. _En la aplicación:_ un **Componente de masa**.

**Lateral**: De costado, atravesado a la trayectoria. _En la aplicación:_ las columnas `Al`, `Vl`, `Pl` y `θl`, que dan la aceleración, la velocidad, la distancia y la dirección laterales.

**Latitud y longitud**: Las coordenadas del campo de vuelo, y la posición del cohete sobre el suelo durante un vuelo. _En la aplicación:_ **Latitud** y **Longitud** en la tarjeta del sitio de lanzamiento y en el editor de **Ubicaciones de lanzamiento**, y las columnas `φ` y `λ`.

**Longitud**: La envergadura de morro a cola de todas las piezas activas, incluidas las internas. Compárese con **Longitud aerodinámica**.

**Longitud aerodinámica**: La envergadura de morro a cola de las piezas _externas_ del cohete. _En la aplicación:_ es el denominador de la estabilidad expresada como porcentaje de la longitud, y de la lectura **% longitud** de CP frente a Mach y de la columna **CP (% longitud)** de la tabla de estabilidad. Difiere del recuadro **Longitud** siempre que una pieza interna, como un tubo motor, sobresale del fuselaje.

## M {#m}

**Mamparo**: Un disco macizo que cierra un tubo, usado para soportar una carga de eyección o sellar un compartimento.

**Margen de estabilidad**: Cuánto queda el CP por detrás del CG, en **calibres** o como porcentaje de la longitud. Positivo quiere decir que el cohete tiende a volar recto; muy poco y va nervioso, demasiado y se orienta al viento con fuerza. _En la aplicación:_ el recuadro y la insignia de estabilidad, calculados por el motor, y los resultados **Margen mín. durante el empuje** y **Margen máx. durante el empuje**.

**Masa de propelente**: Cuánta masa del motor se consume. _En la aplicación:_ la diferencia entre la masa cargada y la masa tras la combustión de un motor, que es lo que resta la masa de recuperación.

**Masa de recuperación**: La masa que el sistema de recuperación tiene que bajar realmente: el cohete sin el propelente. _En la aplicación:_ el recuadro **Masa (recuperación)**.

**Masa en rampa (cargada)**: El cohete listo para volar, motor incluido. _En la aplicación:_ la segunda cifra del recuadro **Masa** (_vacío / cargado_), y **Masa (cargado)** en el informe de diseño.

**Masa en seco (vacía)**: El cohete sin motor alguno. _En la aplicación:_ la primera cifra del recuadro **Masa** (_vacío / cargado_), y **Masa (vacío)** en el informe de diseño.

**Masa tras la combustión**: La masa del cohete al acabar la combustión, sin propelente. Ver **Masa de recuperación**.

**Modelo de vuelo**: Qué opción de física usa una ejecución allí donde la aplicación ofrece una elección. _En la aplicación:_ Ajustes ▸ Simulación ▸ **Modelo de vuelo**. Ver **Salida según las guías**.

**Momento (par)**: Una fuerza que hace girar. _En la aplicación:_ los coeficientes de momento de cabeceo, guiñada y balanceo de una exportación de datos de vuelo.

**Momento de inercia**: Con cuánta fuerza se resiste el cohete a ser girado. La inercia de **cabeceo** (o longitudinal) se resiste a que se tumbe; la de **balanceo** (o rotacional) a que gire sobre su eje. _En la aplicación:_ los recuadros de inercia y las columnas `Il` e `Ir`.

**Morro**: La parte delantera del cohete, con forma para reducir el arrastre. Su **perfil** es la curva de su contorno. Ver **Ojiva**, **Haack**, **Parámetro de forma**.

**Motor taponado**: Un motor sin carga de eyección, para un cohete que despliega electrónicamente. _En la aplicación:_ la opción de retardo **Taponado**.

## N {#n}

**Newton (N)**: La unidad de fuerza, y por tanto de empuje. Un **newton-segundo (N·s)** es la unidad de impulso.

**Núcleo de simulación**: El propio núcleo de física de OpenRocket, compilado para ejecutarse en tu navegador. Todos los números que produce una simulación vienen de él. Ver **OpenRocket**.

**Número de Mach**: La velocidad como fracción de la velocidad del sonido. **Subsónico** es por debajo de Mach 1, **transónico** alrededor y **supersónico** por encima. _En la aplicación:_ el recuadro **Mach máx.** y la columna **Mach**.

**Número de Reynolds**: Una medida de cómo se comporta un flujo a un tamaño y una velocidad dados, que es lo que decide cuánta parte del arrastre es fricción superficial. _En la aplicación:_ la columna `R` de una exportación de datos de vuelo.

## O {#o}

**Ojiva**: Un perfil de morro cuyo contorno es un arco. Una ojiva **tangente** se une al cuerpo de forma suave; una ojiva **secante** lo hace en ángulo. _En la aplicación:_ una **Forma** de morro.

**OpenRocket**: El simulador de cohetes de escritorio cuyo núcleo de física ejecuta esta aplicación. Esta aplicación no está afiliada a él. Ver **Núcleo de simulación**.

**Orientación al viento**: Un cohete estable que se gira hacia el viento al dejar la guía, lo que cuesta altitud y mueve el punto de aterrizaje contra el viento. Una velocidad de salida baja y un margen de estabilidad grande lo empeoran.

## P {#p}

**Paracaídas piloto**: Un paracaídas pequeño desplegado en el apogeo para bajar el cohete rápido pero estable, antes de que el principal se abra más abajo. _En la aplicación:_ en la etapa, elige **Despliegue dual** en **Tipo de despliegue de recuperación** y escoge como **Dispositivo piloto** el dispositivo que se abre en el apogeo. Con **Despliegue único** la etapa no tiene piloto. Ver **Despliegue dual**.

**Paracaídas principal**: El paracaídas que baja el cohete a una velocidad de aterrizaje segura, haya o no abierto antes un piloto.

**Parámetro de forma**: El número que elige una variante dentro de una familia de perfiles de morro o transición, para las formas potencial, parabólica y Haack. No significa nada en las demás. _En la aplicación:_ **Parámetro de forma**, mostrado solo donde se aplica.

**Paso de tiempo**: Lo grande que es la porción de tiempo que toma el integrador. Más pequeño es más preciso y más lento; el integrador lo acorta aún más cuando el cohete gira rápido. _En la aplicación:_ Ajustes ▸ Simulación ▸ **Paso de tiempo**, y la columna `dt`. Ver **Integración**.

**Perfil alar**: Una sección de aleta redondeada en el borde de ataque y afilada en el de salida, con menos arrastre que un borde cuadrado. _En la aplicación:_ **Sección** en un juego de aletas, junto a cuadrada y redondeada. Ver **Corte transversal**.

**Pieza de masa**: Una pieza que solo es masa: lastre, un altímetro, una batería, una carga útil. _En la aplicación:_ **Componente de masa**, con un tipo que nombra lo que es.

**Presión del aire**: La presión en el campo de vuelo, no la del nivel del mar. _En la aplicación:_ **Presión** en las condiciones de lanzamiento; déjala en blanco para el aire estándar de la altitud de tu campo.

**Presión dinámica (q, q máx.)**: La presión del flujo de aire, ½ρV². Es lo que decide si un fuselaje resiste, y su máximo es la q máx.

**Propulsor / sostenedor**: En un cohete por etapas, la etapa que se enciende primero y se desprende / la etapa que continúa. _En la aplicación:_ los nombres de las etapas, y la rama de vuelo propia de cada propulsor tras separarse. Ver **Rama de simulación**.

## R {#r}

**Racimo**: Más de un motor en una etapa, encendidos juntos. _En la aplicación:_ el patrón **Clúster** de un tubo interior.

**Rama de simulación**: Una de las piezas que descienden en un vuelo por etapas. El sostenedor es una rama y cada propulsor separado es otra, cada una con sus propios eventos y su propia masa, que es la razón por la que las cifras de un propulsor no son las del conjunto.

**Rasgado del tubo**: Un paracaídas que se abre con tanta fuerza que su cordón de choque abre una raja a lo largo del tubo del fuselaje. La causa habitual es desplegar demasiado rápido. Ver **Velocidad de apertura**, **Acelerón de apertura**.

**Relación de amortiguamiento**: Cuánto se apaga por sí misma una oscilación del cohete. _En la aplicación:_ las columnas `ζ` y `ωn`.

**Relación de aspecto**: La longitud de una cinta frente a su ancho: alta es larga y estrecha, baja es corta y ancha. _En la aplicación:_ **Relación de aspecto** en una cinta, un campo derivado: al escribirla se conserva el área de la cinta y cambian la longitud y el ancho.

**Relación empuje-peso**: El empuje dividido por el peso del cohete al despegar. Por debajo de 5:1 aproximadamente, un cohete sale de la rampa con desgana. _En la aplicación:_ la columna **Empuje:peso** de la tabla de motores del informe de diseño, y la columna `Twr`.

**Resonancia alabeo–cabeceo**: Cuando la velocidad de alabeo se acerca a la frecuencia natural de cabeceo (`ωn`), una pequeña asimetría, como una aleta algo desalineada, empuja la oscilación de cabeceo al compás de sí misma, y el ángulo de ataque puede crecer. _En la aplicación:_ la gráfica de vuelo **Alabeo ÷ frecuencia de cabeceo**, con una banda de 0,85 a 1,15. La simulación no modela el desalineado de las aletas, así que un cruce indica cuándo un cohete real podría acoplarse, no que el simulado lo hiciera.

**Retardo**: Una pausa entre un evento y lo que desencadena. _En la aplicación:_ el **Retardo** de la carga de eyección de un motor, el retardo tras el evento de **Encendido** de un motor, **Retardo de separación** entre etapas y **Retardo de despliegue** en un dispositivo de recuperación.

**Retardo de eyección**: El retardo incorporado del motor entre el fin de combustión y su carga de eyección. _En la aplicación:_ el **Retardo** del motor, con **Taponado** para un motor sin carga. Ver **Retardo óptimo**.

**Retardo óptimo**: El retardo de eyección que pondría el despliegue en el apogeo, calculado por el motor a partir del vuelo. _En la aplicación:_ el recuadro **Retardo óptimo**.

**RK4**: Runge-Kutta de cuarto orden, el esquema de integración por defecto de OpenRocket de escritorio, y el que vuela un `.ork` guardado antes de que el escritorio tuviera RK6. Ver **Integración**.

**RK6**: Runge-Kutta de sexto orden, el esquema de integración con el que avanza por defecto aquí el simulador de vuelo. Ver **Integración**.

**RockSim**: Otro simulador de cohetes, cuyos archivos de diseño `.rkt` la aplicación lee y escribe.

**Rumbo del raíl o de la varilla**: Hacia qué dirección de la brújula se inclina la guía de lanzamiento. _En la aplicación:_ **Dirección** en las condiciones de lanzamiento, o marca **Lanzar siempre contra el viento** y la guía sigue al viento en superficie, que es la práctica habitual y lo que suponen las cifras de orientación al viento. Ver **Orientación al viento**.

## S {#s}

**Salida según las guías**: Un modelo de vuelo opcional en el que el cohete se suelta de la guía de lanzamiento cuando sale de ella su anilla de lanzamiento más trasera, o su penúltimo botón de riel, en lugar de tras la longitud completa de la guía. Desactivado por defecto, lo que coincide con OpenRocket. Activado, la velocidad de salida suele leerse algo menor. _En la aplicación:_ Ajustes ▸ Simulación ▸ Modelo de vuelo.

**Seis grados de libertad (6DOF)**: Un modelo de vuelo que sigue la posición en tres ejes y la rotación en otros tres, en lugar de tratar el cohete como un punto. Es lo que hace que el ángulo de ataque, el balanceo y la orientación al viento existan en los resultados.

**Simulación y diseño**: El diseño es el cohete; una simulación es un conjunto de condiciones con las que volarlo. Un diseño puede llevar varias simulaciones, cada una con sus condiciones de lanzamiento y su resultado guardado, para comparar dos campos o dos velocidades de viento en paralelo. Ver **Ejecución desactualizada**.

**Sólido (macizo)**: Una pieza sin hueco interior, así que su masa es todo su volumen. _En la aplicación:_ la casilla **Sólido**, que oculta los campos de pared e interior.

## T {#t}

**Talón de aleta**: La parte de una aleta que atraviesa la pared del fuselaje para anclarse dentro. _En la aplicación:_ **Longitud de la lengüeta**, **Altura de la lengüeta** y **Desplazamiento de la lengüeta** en un juego de aletas.

**Tamaño plegado**: El espacio que ocupa un dispositivo de recuperación plegado en el fuselaje, frente al tamaño de su cúpula. _En la aplicación:_ campos del dispositivo.

**Tasa de aterrizaje**: La rapidez con la que el cohete desciende en el momento de tocar el suelo. Es la cifra que decide si el fuselaje sobrevive al aterrizaje. _En la aplicación:_ la lectura de velocidad de aterrizaje, y las bandas de descenso con las que el bloque de dimensionado compara.

**Tasa de balanceo**: La rapidez con la que el cohete gira sobre su eje longitudinal. _En la aplicación:_ la columna `dΦ`. Un ángulo de inclinación de aleta la aumenta.

**Tasa de descenso**: La rapidez con la que el cohete baja con un dispositivo. _En la aplicación:_ el bloque de dimensionado del descenso, medido del vuelo en cuanto uno lo ha volado. Ver **Velocidad terminal**.

**thrustcurve.org**: La base de datos pública de curvas de empuje medidas con la que se construye el catálogo de motores de la aplicación. _En la aplicación:_ el explorador de motores, y la curva que una simulación vuela realmente.

**Tiempo de vuelo**: Cuánto duró todo el vuelo. El **tiempo hasta el apogeo** es solo la subida.

**Tipo de motor**: Qué clase de motor es: de un solo uso, recargable o híbrido. El **tipo de propelente** nombra lo que lleva dentro. Ambos vienen del catálogo de motores, no de tu diseño, y ninguno cambia la simulación: lo que vuela es la curva de empuje. _En la aplicación:_ los filtros y las filas de detalle del explorador de motores.

**Tobera**: La garganta y la campana del motor, que aceleran los gases de escape. _En la aplicación:_ el diámetro de salida de la tobera de una etapa, cuando está definido (si no, la salida de tobera propia de un motor desde el selector de motores, o su salida publicada en el modelo MMRocket), reduce el arrastre de base mientras el motor empuja, y la vista Aero muestra entonces una curva de arrastre con motor. **Sin tobera en el modelo MMRocket**, en una etapa, vuela los motores de esa etapa sin tobera en ese modelo.

**Transición**: Una pieza cuyo diámetro cambia de un extremo al otro, uniendo tubos de tamaños distintos. Una que se estrecha en la cola es una **cola de bote**.

**Traza en tierra**: El recorrido que el vuelo hizo sobre el suelo, dibujado en un mapa del campo de vuelo. Ver **Elipse de deriva**.

**Truco de resistencia de base**: La «Base Drag CP Correction» de OpenRocket: un cono sin masa ni arrastre detrás de la cola, de π diámetros de largo, que mueve el CP hacia atrás como lo hace el arrastre de base en cohetes cortos y anchos, algo que el método de Barrowman deja fuera. _En la aplicación:_ **Truco de resistencia de base** en las propiedades de la etapa más trasera; cambia solo las lecturas de estabilidad, nunca una simulación. Ver [Truco de resistencia de base](./designing-a-rocket.md#base-drag-hack).

**Tubo de cuerpo**: Un tubo recto de diámetro constante: la sección principal del fuselaje. _En la aplicación:_ **Tubo de cuerpo** en el árbol de componentes.

**Tubo interior**: Un tubo dentro de otro, casi siempre el **soporte de motor** en el que va el motor. _En la aplicación:_ **Tubo interior**, con **Soporte de motor** marcado para que lo sea.

**Tubo-aleta**: Un tubo corto montado junto al fuselaje a modo de aleta. _En la aplicación:_ **Juego de aletas tubulares**.

## U {#u}

**Unidades**: Las unidades que se muestran y se escriben. Una **preferencia** por magnitud fija la predeterminada; un **selector de unidad** junto a un campo la sobrescribe solo para ese campo. Todo lo guardado sigue siendo SI. _En la aplicación:_ Ajustes ▸ Unidades, y el pequeño control de unidad junto a un valor. Ver **Unidades SI**.

**Unidades SI**: Metros, kilogramos, segundos. Todo lo que la aplicación guarda, con lo que el motor calcula y lo que contiene cada archivo guardado es SI; las unidades que elijas cambian solo lo que se muestra y se escribe. Ver **Unidades**.

## V {#v}

**Velocidad**: La rapidez con una dirección. La **velocidad vertical** (`Vz`) es solo la componente de subida y bajada; la **velocidad lateral** (`Vl`) es la componente de costado.

**Velocidad de apertura**: La rapidez con la que se movía el cohete cuando un dispositivo se abrió. Demasiado rápido arriesga un tubo rasgado o una cúpula desgarrada. _En la aplicación:_ el recuadro **Vel. despliegue** y los avisos de velocidad de apertura. Ver **Rasgado del tubo**.

**Velocidad de impacto**: La rapidez con la que el cohete descendía al aterrizar. _En la aplicación:_ la lectura de velocidad de aterrizaje.

**Velocidad de salida de la guía**: La rapidez con la que el cohete se mueve al dejar la guía de lanzamiento. Demasiado lento y las aletas tienen muy poco flujo para dirigir, así que puede orientarse al viento o volverse inestable. _En la aplicación:_ el recuadro **Salida del raíl**, **Salida de la varilla** o **Salida de la guía**, con el nombre de las guías del diseño, juzgado contra un mínimo que tú fijas. Ver **Salida según las guías**.

**Velocidad del sonido**: La rapidez con la que viaja el sonido en el aire en el que está el cohete, que baja cuando el aire se enfría. Fija qué número de Mach es una velocidad dada. _En la aplicación:_ la columna `Vs`.

**Velocidad relativa al aire**: La rapidez del cohete a través del aire, que con viento no es su rapidez sobre el suelo. _En la aplicación:_ las cifras de presión dinámica y de Mach usan la velocidad relativa al aire; `Vz` y `Vl` son relativas al suelo.

**Velocidad terminal**: La rapidez constante a la que se estabiliza algo que cae cuando el arrastre iguala al peso; bajo un paracaídas es la tasa de descenso. _En la aplicación:_ las cifras de descenso, medidas del vuelo donde hay uno.

**Viento medio y rachas**: La velocidad constante del viento, y cuánto varía alrededor de ella. _En la aplicación:_ las condiciones de lanzamiento, o un **perfil de viento** por capas que da velocidad y dirección a varias altitudes.

**Vista desde la cola**: El cohete visto de frente por detrás, de modo que un número de aletas, un ángulo de reloj o un racimo de motores se ve tal como está. _En la aplicación:_ el botón **Trasera** junto a **Lateral**, en las vistas 2D y 3D.

**Vista esquemática (2D) y vista 3D**: Las dos formas en que se dibuja el diseño: una vista lateral plana con reglas opcionales, y un modelo sólido que se puede girar. Las dos pueden mostrar los marcadores de CG y CP y la tarjeta de datos. Ver **Vista desde la cola**.

**Voladizo del motor**: Cuánto sobresale un motor del extremo de su soporte. _En la aplicación:_ **Sobresaliente del motor** en un soporte.

**Volteo**: Bajar dando vueltas en lugar de con un dispositivo. Es más lento que un descenso balístico y es lo que hace un cohete sin dispositivo de recuperación. _En la aplicación:_ el evento de vuelo `TUMBLE`. En el [modelo MMRocket](./settings.md#flight-model) un cohete cuyo CP queda detrás de su CG incluso de costado no entra en volteo: baja de punta, y mucho más rápido.

**Vuelo inercial**: La parte no propulsada de la subida, desde el fin de combustión hasta el apogeo.

## W {#w}

**WASM-GC / respaldo en JS**: Las dos formas en que se distribuye el motor de OpenRocket. WebAssembly es la vía rápida que toma prácticamente todo navegador actual; la compilación en JavaScript es el respaldo para el resto. _En la aplicación:_ la cabecera dice cuál está en uso, o **astra** cuando se elige el motor propio de AstraRocket (beta) en [Ajustes](./settings.md#engine).

## Tipos de archivo {#file-types}

| Tipo                           | Qué es                                                                                                                                                                   |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `.ork`                         | El archivo de diseño propio de OpenRocket. El formato principal de la aplicación, que lee y escribe.                                                                     |
| `.rkt`                         | El archivo de diseño de RockSim, que lee y escribe. Ninguno de los dos lados conserva todo; ambos dicen qué no pudieron traer.                                           |
| `.CDX1`                        | El archivo de diseño de RASAero II, solo escritura.                                                                                                                      |
| `.csv`                         | Datos de vuelo, tablas de resistencia, la tabla de eventos y la tabla de ejecuciones, y el resumen y la lista de piezas del informe de diseño, para una hoja de cálculo. |
| `.eng`, `.rse`                 | Archivos de motor (RASP y RockSim), solo lectura, para un motor que el catálogo no trae.                                                                                 |
| `.stl`, `.3mf`, `.obj`, `.glb` | Geometría para impresión 3D y CAD.                                                                                                                                       |
| `.zip`                         | Las piezas imprimibles del cohete entero, un archivo por pieza, cuando la exportación 3MF está configurada así.                                                          |
| `.dxf`                         | Hojas de corte 2D para aletas, anillos de centrado y mamparos.                                                                                                           |
| `.pdf`                         | El informe de diseño, con sus plantillas 1:1 y la guía de marcado de aletas.                                                                                             |
| `.svg`, `.png`, `.jpg`         | El esquema 2D como dibujo o como imagen. PNG y JPG también capturan la vista 3D.                                                                                         |
| `.kml`, `.gpx`                 | La trayectoria del vuelo, para Google Earth y herramientas GPS. Los waypoints también van a `.csv`.                                                                      |
| `.mustache`                    | Una plantilla de exportación de la trayectoria, importada o descargada.                                                                                                  |

## Símbolos de las gráficas y las descargas {#symbols-in-plots-and-downloads}

Una exportación de datos de vuelo escribe cada columna con su nombre y su unidad: **Tiempo**, **Altitud**, **Velocidad**, **Aceleración**, **Masa**, **Empuje**, **Resistencia**, **Mach**, **Margen de estabilidad**, **CP**, **CG** y **Ángulo de ataque**, y después los nombres de abajo. Los símbolos son las formas abreviadas de OpenRocket para esos nombres, que usan las entradas de arriba. El motor registra todas las columnas; la aplicación solo las etiqueta.

| Símbolo                | Nombre en la exportación                                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `ha`                   | Altitud sobre el nivel del mar                                                                                                 |
| `Vz`                   | Velocidad vertical                                                                                                             |
| `Vl`                   | Velocidad lateral                                                                                                              |
| `Az`                   | Aceleración vertical                                                                                                           |
| `Al`                   | Aceleración lateral                                                                                                            |
| `Ax`, `Ay`             | Aceleración hacia el este, Aceleración hacia el norte                                                                          |
| `Abx`, `Aby`, `Abz`    | Aceleración del cuerpo en X, Aceleración del cuerpo en Y, Aceleración del cuerpo en Z                                          |
| `Ac`                   | Aceleración Coriolis                                                                                                           |
| `g`                    | Aceleración gravitacional                                                                                                      |
| `Px`, `Py`             | Posición al este del lanzamiento, Posición al norte del lanzamiento                                                            |
| `Pl`                   | Distancia lateral                                                                                                              |
| `θl`                   | Dirección lateral                                                                                                              |
| `Φ`                    | Orientación lateral (azimut)                                                                                                   |
| `Θ`                    | Orientación vertical (zenit)                                                                                                   |
| `dθ`, `dΨ`, `dΦ`       | Tasa de cabeceo, Tasa de guiñada, Tasa de rotación                                                                             |
| `Vs`                   | Velocidad del sonido                                                                                                           |
| `ρ`                    | Densidad del aire                                                                                                              |
| `P`                    | Presión del aire                                                                                                               |
| `T`                    | Temperatura del aire                                                                                                           |
| `Vw`, `θw`             | Velocidad del viento, Dirección del viento                                                                                     |
| `φ`, `λ`               | Latitud, Longitud                                                                                                              |
| `Fta`                  | Corrección de presión de empuje                                                                                                |
| `Twr`                  | Relación empuje-peso                                                                                                           |
| `mp`                   | Masa del propulsor                                                                                                             |
| `Cd`                   | Coeficiente de rozamiento                                                                                                      |
| `Cda`                  | Coeficiente de rozamiento axial                                                                                                |
| `Cdf`                  | Coeficiente de rozamiento por fricción                                                                                         |
| `Cdp`                  | Coeficiente de rozamiento por presión                                                                                          |
| `Cdb`                  | Coeficiente de rozamiento base                                                                                                 |
| `Cn`                   | Coeficiente de fuerza normal (CN)                                                                                              |
| `CNα`                  | Derivada del coeficiente de fuerza normal (CNα)                                                                                |
| `Cθ`                   | Coeficiente del momento del cabeceo                                                                                            |
| `CτΦ`, `CτΨ`           | Coeficiente del momento de rotación, Coeficiente del momento de guiñada                                                        |
| `Cτs`                  | Coeficiente de la fuerza lateral                                                                                               |
| `Ccm`                  | Coeficiente de momento correctivo                                                                                              |
| `Cdm`                  | Coeficiente de amortiguamiento                                                                                                 |
| `Cdm_aero`, `Cdm_prop` | Coeficiente de amortiguamiento (aerodinámico), Coeficiente de amortiguamiento (propulsivo)                                     |
| `Cζθ`, `CζΦ`, `CζΨ`    | Coeficiente de amortiguación del cabeceo, Coeficiente de amortiguación de la rotación, Coeficiente de amortiguación de guiñada |
| `CfΦ`                  | Coeficiente de la fuerza de rotación                                                                                           |
| `ζ`                    | Relación de amortiguamiento                                                                                                    |
| `ωn`                   | Frecuencia natural                                                                                                             |
| `Il`                   | Momento de inercia longitudinal                                                                                                |
| `Ir`                   | Momento de inercia rotacional                                                                                                  |
| `Ar`                   | Área de referencia                                                                                                             |
| `Lr`                   | Longitud de referencia                                                                                                         |
| `R`                    | Número de Reynolds                                                                                                             |
| `dt`                   | Paso de tiempo de la simulación                                                                                                |
