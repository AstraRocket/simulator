---
title: "Archivos y exportaciones"
sidebar_position: 13
---

## En un teléfono o una tableta {#on-a-phone-or-tablet}

Algunas exportaciones crean un archivo que solo puede usar un programa de escritorio, así que un teléfono o una tableta no las ofrece. La importación de RockSim las acompaña, porque sus archivos también vienen de un programa de escritorio; un `.rkt` elegido con **Importar → OpenRocket** se rechaza con un mensaje.

| Función                                                                                | La usa                                                 |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| **RockSim** (`.rkt`), importación y exportación                                        | RockSim                                                |
| **RASAero II** (`.CDX1`)                                                               | RASAero II, un programa de Windows                     |
| **Impresión 3D** (`.3mf`), y **STL**, **OBJ** y **3MF** en el botón **⬇** de una pieza | Un laminador                                           |
| Hojas de corte **DXF** en el botón **⬇** de una pieza                                  | El software de una cortadora láser o una fresadora CNC |
| **JSON** para Onshape                                                                  | La función de importación de Onshape                   |

Todo lo demás se mantiene: `.ork` (la forma de llevar los diseños entre tus dispositivos), **GLB** en el botón **⬇** de una pieza (los teléfonos lo muestran en 3D), el informe en PDF, los CSV, la trayectoria para aplicaciones de mapas, las imágenes, los archivos de motor y las copias de seguridad. Abre la aplicación en un ordenador de escritorio para usar las exportaciones de arriba; tus diseños te acompañan mediante `.ork` o una copia de seguridad.

«Teléfono o tableta» significa cualquiera de estos casos:

- **La ventana mide menos de 1024 píxeles de ancho**, donde la aplicación pasa a su vista de teléfono.
- **El navegador indica un iPhone, iPad o iPod**, o indica un Mac con pantalla táctil. Un iPad pide las versiones de escritorio de los sitios y se presenta como Mac, pero un Mac de verdad no tiene pantalla táctil.
- **El navegador indica un teléfono o una tableta.** Chrome, Edge y Samsung Internet comunican a los sitios el tipo de dispositivo (escritorio, teléfono o tableta) y eso lo decide. Los demás navegadores se leen por su agente de usuario: cuenta uno que nombre Android.

Una tableta con Windows cuenta aquí como ordenador de escritorio, porque puede ejecutar estos programas. En Safari y Firefox, un navegador configurado para **solicitar el sitio de escritorio** puede ocultar lo que es, y entonces aparecen las funciones de escritorio.

## Importar y exportar `.ork` {#opening-and-saving-ork}

AstraRocket lee y escribe archivos **`.ork` de OpenRocket** estándar, así que los diseños viajan en ambos sentidos entre esta aplicación y OpenRocket de escritorio.

- **Importar** (menú → Importar → OpenRocket) carga un `.ork` existente con total fidelidad: etapas, transiciones, acopladores, anillos, mamparos y más, no solo la disposición sencilla del editor. Un aviso señala lo que no se haya podido resolver del todo (por ejemplo, un motor desconocido). Un archivo cuya versión de formato está fuera de 1.0 a 1.11 recibe la propia nota del escritorio, «Versión de documento no compatible …, se intentará leer el archivo de todos modos.», y se lee igualmente. Las extensiones de simulación del escritorio (encendido en el aire, control de alabeo, scripting), los ajustes de gráfica y los ajustes de dispersión del aterrizaje no se ejecutan aquí, pero se conservan, así que al guardar se vuelven a escribir. El cohete importado pasa a ser su propia entrada en tus diseños guardados. Si uno de tus cohetes guardados ya tiene ese nombre, que es lo que ocurre cuando retocas un diseño en OpenRocket y vuelves a importarlo: la aplicación pregunta si quieres **sobrescribirlo** o **conservar ambos**, y propone un nombre libre para el nuevo.
- **Ejemplos** (menú → Importar → Ejemplos) abre uno de los [cohetes de ejemplo](./getting-started.md#example-rockets) que acompañan a la aplicación. Es una importación como cualquier otra, así que lo que obtienes es tu propia copia sin guardar, incluida la pregunta anterior si ya habías abierto ese ejemplo antes.
- **Exportar** (menú → Exportar → OpenRocket) escribe el diseño actual en un archivo `.ork` de tu dispositivo, con la versión de formato 1.11, como marca los suyos OpenRocket de escritorio 26.11. OpenRocket de escritorio 24.12 y anteriores lo leen con la nota "Unsupported document version 1.11", igual que un archivo guardado por 26.11. El archivo lleva las mismas dos imágenes del cohete que guarda OpenRocket de escritorio 26.11. Una es una vista lateral en 3D sobre la longitud, la masa, el CG, el CP y el margen de estabilidad del diseño, que muestra la Vista rápida de macOS. La otra es una miniatura cuadrada con el cohete a 45° y sus piezas perfiladas, que el Explorador de Windows y el Finder de macOS muestran como icono del archivo. Las dos necesitan OpenRocket de escritorio instalado, porque es su instalador el que añade la compatibilidad con el explorador de archivos. Se dibujan al guardar, tanto si la vista 3D está abierta como si no; un navegador sin gráficos 3D guarda el archivo sin ellas, como hacen las versiones de escritorio anteriores.

**Las simulaciones viajan con el archivo.** Un `.ork` guarda todas las simulaciones, cada una con su nombre, la configuración de vuelo que usa, sus condiciones de lanzamiento y el resumen de su último resultado: apogeo, velocidades, tiempos y retardo óptimo, como los escribe OpenRocket de escritorio. El escritorio abre esas cifras sin volver a simular. Al abrir un `.ork` las simulaciones vuelven igual; una de la que el archivo traía resultados los muestra en la tabla de simulaciones marcada **Del archivo** hasta que la simules aquí, y pasa a **Desactualizado** en cuanto cambia algo de lo que vuela. Un resumen no tiene muestras del vuelo, así que las gráficas aparecen cuando se ha simulado. Un archivo sin simulaciones recibe una por configuración de vuelo.

Se ha verificado que un viaje de ida y vuelta por exportación e importación conserva la física (masa, CG, CP, estabilidad), y los archivos se vuelven a abrir en OpenRocket de escritorio.

Los **enlaces de una carga de expulsión** se escriben dentro de su objeto de masa como un elemento `<chargelink>`: si es la principal o la de respaldo, su etiqueta de piloto o principal (`<role>`), el dispositivo de recuperación que despliega y el altímetro que la dispara, cada uno nombrado por el `<id>` que la pieza tiene en ese archivo. Una carga quitada de su bahía, o marcada como principal o de respaldo antes de tener dispositivo, conserva el elemento con el dispositivo vacío. Un altímetro u ordenador de vuelo marcado como unidad de respaldo lleva `<isbackupunit>true</isbackupunit>`, y uno marcado solo para el piloto o el principal lleva `<unitrole>drogue</unitrole>` o `<unitrole>main</unitrole>`; el escritorio pasa por alto ambos. Un dispositivo cuyo respaldo es la carga de eyección del motor lleva `<ismotorbackup>true</ismotorbackup>`, que el escritorio también pasa por alto; la carga del motor como principal es el `<deployevent>` del propio dispositivo. La función de un paracaídas o una cinta no es un elemento nuevo: son el `<isdrogue>` y el `<ismain>` que el archivo ya tiene. OpenRocket de escritorio pasa por alto el elemento y vuela la carga como la masa que es; guardar el archivo desde el escritorio pierde los enlaces. Un archivo de mmrocket-sim, que marca esos mismos enlaces en el nombre de la carga, se abre con ellos.

Los **pasadores de corte** son un objeto de masa con un elemento `<shearpins>` dentro: `<count>`, `<size>` (`2-56`, `4-40` o `6-32`) y, solo si se escribieron, `<strength>` (newtons por pasador) y `<ringdiameter>` (metros). Su `<masscomponenttype>` es el de un componente de masa corriente, así que OpenRocket de escritorio lo abre como tal, vuela su masa y pasa por alto el elemento; guardar el archivo desde el escritorio lo pierde.

**Una salida de tobera de etapa de 0** en un `.ork`, que mmrocket-sim escribe para una etapa con los efectos de tobera desactivados, se abre como **[Sin tobera en el modelo MMRocket](./designing-a-rocket.md)** en la etapa, y esa marca se vuelve a escribir como un 0. OpenRocket de escritorio lee un 0 como sin salida de tobera.

**Una [pieza ignorada](./designing-a-rocket.md#ignoring-a-part)** se escribe con una etiqueta `<isignored>` que el escritorio pasa por alto, así que el escritorio la vuela y una nueva importación la mantiene ignorada.

### Lo que AstraRocket añade al archivo {#astrarocket-ork-elements}

El formato `.ork` no tiene sitio para parte de lo que registra la aplicación, así que la aplicación escribe estos elementos propios. OpenRocket de escritorio abre el archivo como siempre y pasa por alto todos ellos; guardar el archivo desde el escritorio los pierde. Los valores van en unidades SI, como el resto del archivo, y un elemento sin nada que decir no se escribe.

| Elemento                  | Dónde va                                                                                     | Qué contiene                                                                                                                                                                                                                                        |
| ------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<chargelink>`            | Un objeto de masa de carga de expulsión                                                      | `<order>` (`primary` o `backup`), `<role>` (`drogue` o `main`), `<device>` (el `<id>` del paracaídas o la cinta que despliega) y `<altimeter>` (el `<id>` de la unidad que la dispara)                                                              |
| `<deployjoint>`           | Un paracaídas o una cinta                                                                    | Su ajuste **[Abre por](./designing-a-rocket.md#opens-at)**: `front`, `back` o `closed`                                                                                                                                                              |
| `<designinfo>`            | El documento                                                                                 | Solo con **[Guardar la información de diseño (estadísticas) en el archivo](./settings.md)** activado: la masa, el CG, el CP y la estabilidad del cohete y de cada etapa, y dónde va cada juego de aletas. La aplicación no lo vuelve a leer         |
| `<designnotes>`           | El cohete                                                                                    | El fabricante del kit (`<kitmanufacturer>`), el número de pieza del kit (`<kitpartnumber>`) y el registro de revisiones con fecha (`<revisionlog>`)                                                                                                 |
| `<ejectionbays>`          | El tubo de cuerpo, la ojiva o la transición en que va plegado un dispositivo de recuperación | Cada bahía de **Configuraciones ▸ Bahías**, piloto y principal: diámetro interior, longitud, presión objetivo, pasadores de corte, la pólvora principal y la de respaldo, y cada prueba en tierra con su fecha, carga, pasadores, resultado y notas |
| `<flightplots>`           | El documento                                                                                 | Cada gráfico guardado en el diseño (`<flightplot>`): su `<name>`, su eje X (`<domain>`), un `<series>` por línea con su eje, estilo y color, y los `<events>` que marca                                                                             |
| `<forecastlevel>`         | Las condiciones de lanzamiento de una simulación                                             | Un nivel de la atmósfera prevista: su altitud, temperatura, presión y humedad. El escritorio vuela la atmósfera estándar                                                                                                                            |
| `<isbackupunit>`          | Un objeto de masa altímetro u ordenador de vuelo                                             | `true` para una unidad marcada como **Unidad de respaldo**                                                                                                                                                                                          |
| `<isignored>`             | Cualquier pieza menos una etapa                                                              | `true` para una [pieza ignorada](./designing-a-rocket.md#ignoring-a-part). El escritorio vuela la pieza                                                                                                                                             |
| `<ismain>`                | Un paracaídas o una cinta                                                                    | `true` para el principal de su etapa, junto al `<isdrogue>` propio de OpenRocket                                                                                                                                                                    |
| `<ismotorbackup>`         | Un paracaídas o una cinta                                                                    | `true` cuando la carga de eyección del motor es su respaldo                                                                                                                                                                                         |
| `<launchguide>`           | Las condiciones de lanzamiento de una simulación                                             | `rail` para un riel de lanzamiento. Sin él, el lanzador es una varilla, que es lo que el escritorio vuela en cualquier caso                                                                                                                         |
| `<shearpins>`             | Un objeto de masa Pasadores de corte                                                         | `<count>`, `<size>` (`2-56`, `4-40` o `6-32`) y, solo si se escribieron, `<strength>` (newtons por pasador) y `<ringdiameter>` (metros). El escritorio abre la pieza como una masa corriente                                                        |
| `<unitrole>`              | Un objeto de masa altímetro u ordenador de vuelo                                             | `drogue` o `main` para una unidad que dispara solo ese despliegue                                                                                                                                                                                   |
| `<weathersource>`         | Las condiciones de lanzamiento de una simulación                                             | El pronóstico del que salieron las condiciones: su proveedor, lugar, fecha y hora, cuándo se descargó y qué valores rellenó                                                                                                                         |
| `roughness` en `<finish>` | Cualquier pieza con acabado de superficie                                                    | Una rugosidad de superficie escrita, en metros. El escritorio vuela el acabado que nombra el elemento                                                                                                                                               |

### El cono del truco de resistencia de base {#base-drag-hack-cone}

Con el [truco de resistencia de base](./designing-a-rocket.md#base-drag-hack) activado, el `.ork` recibe el cono como una pieza real detrás de la cola: una ojiva, con la punta hacia delante, tan ancha como la cola y de π diámetros de largo, con su masa y su resistencia anuladas a 0, y con un nombre y un comentario para que quien use el escritorio vea qué es. El escritorio lee entonces el mismo CP corregido, y también vuela el cono. Ninguna etiqueta lo marca. Al importar, un cono detrás de la cola con una punta en un extremo, el ancho del tubo del cuerpo en el otro y una longitud de π diámetros (con un margen del 2 %) se retira y se activa el truco, así que un cono hecho a mano en el escritorio funciona igual.

## RockSim (`.rkt`) {#rocksim-rkt}

Los diseños de RockSim también se abren y se guardan, desde **menú → Importar → RockSim** y **menú → Exportar → RockSim**. El lector se guía por el contenido del archivo y no por su nombre, así que un `.rkt` elegido en el diálogo de OpenRocket también se abre. Las dos se ofrecen solo en un ordenador de escritorio (consulta [En un teléfono o una tableta](#on-a-phone-or-tablet)).

Lo que sí viaja: ojivas, tubos y transiciones; tubos interiores y soportes de motor; anillos de centrado, mamparos, topes de motor y acopladores; juegos de aletas trapezoidales, elípticas y de forma libre con su inclinación, su giro y sus lengüetas pasantes; aletas tubulares; guías de lanzamiento; paracaídas y cintas; objetos de masa y cuerdas de choque; cápsulas externas (una cápsula desmontable entra como etapa en paralelo, que vuela su propia rama); y hasta tres etapas. Con ellos van las dimensiones, los materiales, los acabados, la colocación y la masa y el CG medidos.

Lo que no:

- **Los motores y las condiciones de lanzamiento.** RockSim los guarda con sus _simulaciones_, que son un objeto distinto del diseño, así que un cohete importado llega sin motor y uno exportado sale sin el tuyo. Elige un motor después de importar.
- **Las colas anulares (ring tails)** como forma. Cada una entra como objeto de masa con la masa y el CG que calcula RockSim, así que su peso se conserva pero su resistencia no se simula.
- **Los subconjuntos**, cuyo contenido se fusiona en el diseño en lugar de mantenerse como grupo.

En el otro sentido, RockSim no tiene elemento para los **botones de riel**. Se quedan fuera del archivo, y la aplicación te dice cuáles se han omitido. RockSim tampoco tiene forma de marcar una [pieza ignorada](./designing-a-rocket.md#ignoring-a-part), así que cada una se queda fuera con todo lo que lleva dentro, de acuerdo con las masas y los CG de etapa escritos, y la aplicación la nombra. El [cono del truco de resistencia de base](#base-drag-hack-cone) sale como una transición sin masa que parte de una punta, porque RockSim solo pone una ojiva en la parte delantera; RockSim no puede poner a 0 la resistencia de una pieza, así que allí añade un poco de resistencia. Al importar se reconoce de la misma forma. Un propulsor lateral sale como una cápsula que se separa, que es como la escriben RockSim y OpenRocket de escritorio, y un conjunto de cápsulas o de propulsores laterales sale como una cápsula por cada copia.

En qué se diferencia de OpenRocket de escritorio, o qué es fácil pasar por alto:

- **La extensión de la base de una ojiva toma el color de la ojiva.** RockSim dibuja una ojiva con una sección recta en la base; esa sección entra como una transición recta detrás de la ojiva, con el material, el acabado y el color de la ojiva. El escritorio le da el material y el acabado, pero no el color.
- **El orificio de ventilación de un paracaídas no se escribe en un `.rkt`.** El paracaídas sale como una sola campana redonda con la misma área de resistencia, así que RockSim vuela el mismo paracaídas, pero el orificio desaparece. El escritorio también lo omite. Al leer un `.rkt`, el orificio se descuenta del área de la campana en lugar de conservarse como orificio.

> **Menú → Abrir y Guardar como trabajan sobre los diseños guardados dentro de la aplicación** (consulta [Diseños guardados](#saved-designs) más abajo); los archivos `.ork` van y vienen de tu disco mediante **Importar** y **Exportar**.

## Archivos de motor (`.eng` / `.rse`) {#motor-files-eng--rse}

Un motor que el catálogo no trae entra desde un archivo, con **Importar .eng / .rse** en el selector de motores. Un motor importado lleva su propia curva de empuje, así que no necesita ninguna consulta y funciona sin conexión; aparece en el selector con una ★, se puede eliminar desde ahí y se guarda en tu navegador, no en el diseño.

- **`.eng` (RASP)** es el formato de texto plano que ofrece casi cualquier sitio. Da la designación, el diámetro, la longitud, los retardos, el peso de propelente y el peso cargado, y la curva de empuje. La masa en cada instante se reconstruye a partir de la curva de empuje y del peso de propelente, que es lo que OpenRocket hace también con un archivo RASP.
- **`.rse` (RockSim)** es XML y lleva más: qué **es** el motor (de un solo uso, recargable o **híbrido**), una lista de retardos que puede decir **taponado**, el CG real del motor en el despegue, y la masa del motor en cada muestra en lugar de un único número para toda la combustión. Cuando un archivo aporta esa columna de masa, la simulación la vuela en vez de la reconstrucción. Una columna de CG solo se lee en el despegue. Un `.rse` que pide que se recalculen su masa o su CG recibe igualmente la reconstrucción, igual que en OpenRocket.

El formato se lee del contenido del archivo, no de su nombre, así que un `.rse` guardado como `.eng` funciona igual. Un solo `.rse` puede contener toda la gama de un fabricante; se importan todos sus motores y el selector indica cuántos han entrado.

## Diseños guardados {#saved-designs}

La aplicación mantiene una biblioteca de tus cohetes en el navegador, así que puedes trabajar en varios y cambiar entre ellos sin exportar un archivo cada vez.

- **Abrir…** lista tus cohetes guardados («Mis cohetes»), el más reciente primero. Elige uno para cambiar a él; desde la misma lista puedes renombrarlos o eliminarlos.
- **Guardar como…** almacena una copia con un nombre nuevo y deja el original tal cual. No hay un **Guardar** a secas: editar guarda automáticamente cada medio segundo y la barra superior indica cuándo se guardó el diseño por última vez.
- **Nuevo** empieza un cohete en blanco como entrada aparte, sin tocar el que tenías abierto.

> **Los diseños guardados son por navegador y por dispositivo.** La biblioteca vive en este navegador en esta máquina: no se sincroniza, y borrar los datos del navegador la elimina (consulta [Sin conexión e instalación](./offline-and-installing.md)).
>
> **Los archivos `.ork` son la forma de sincronizar.** Exporta a una carpeta que tu sistema ya sincronice (iCloud Drive, OneDrive, Google Drive, Dropbox) y el diseño estará en tus otros equipos, respaldado y listo para compartir; impórtalo allí para seguir trabajando. Eso funciona también con OpenRocket de escritorio, porque es el mismo formato de archivo. **[Sincronizar tu trabajo](./syncing-your-work.md)** explica cómo prepararlo en cada dispositivo.

## Exportar a RASAero II (`.CDX1`) {#exporting-to-rasaero-ii-cdx1}

**Menú → Exportar → RASAero II** escribe el diseño como un archivo `.CDX1` de RASAero II, para que puedas abrirlo en **[RASAero II](https://www.rasaero.com/)** y hacer su propio análisis aerodinámico y de vuelo. Solo se ofrece en un ordenador de escritorio (consulta [En un teléfono o una tableta](#on-a-phone-or-tablet)).

RASAero modela únicamente la **forma aerodinámica exterior**, así que la exportación lleva el fuselaje (ojiva, tubos, transiciones y colas de bote, aletas y guías de lanzamiento) además del **peso y el CG** cargados (escritos en el bloque de simulación de RASAero). Las piezas internas sin efecto aerodinámico (anillos de centrado, mamparos, cordones de choque, topes de motor) se descartan; los paracaídas de cualquier parte de las etapas se convierten en las dos entradas de recuperación de RASAero, con el despliegue de la configuración de vuelo que tengas seleccionada: el paracaídas de apogeo es la entrada 1 y el de altitud la entrada 2. Las dimensiones se convierten a las unidades de RASAero (pulgadas, libras, pies, °F). El sitio de lanzamiento lleva el viento de frente a lo largo de la guía y la presión reducida al nivel del mar, que es como los lee RASAero.

Cuando RASAero no tiene un equivalente exacto, la exportación escribe el más cercano y **te avisa**, como hace OpenRocket de escritorio: un juego de aletas elíptico o de forma libre sale como el trapecio con la misma cuerda de raíz, envergadura, área y centroide, solo se conserva el primer juego de aletas de cada pieza, un paracaídas con la carga de eyección del motor se abre en el apogeo, una cinta o un segundo paracaídas con el mismo evento se quedan fuera, el acabado que cubre la mayor parte del cohete vale para todo él, y RASAero vuela un solo motor por etapa, así que se avisa de un grupo de motores o de un segundo soporte de motor. Una [pieza ignorada](./designing-a-rocket.md#ignoring-a-part) se queda fuera con todo lo que lleva dentro, como la dejan fuera el peso y el CG, y se avisa. Un motor cargado sin una curva de empuje utilizable (uno que un archivo nombraba y el catálogo no pudo encontrar) tampoco está en el peso, así que se deja fuera como motor de la etapa y se avisa.

Cada motor se escribe con el nombre que le da la lista de motores del propio RASAero II, como lo busca OpenRocket de escritorio: la designación completa, o si no el nombre común en una carcasa del mismo tamaño, y el retardo que vuelas decide un empate (un AeroTech F39T es `F39T`, un Cesaroni 24E22-13A es `E22-SS-13A`). RASAero no puede abrir un archivo que nombra un motor que su lista no tiene, así que un motor sin una única entrada en ella, o cuya entrada nombra otro propelente (RASAero solo tiene el E31 de White Thunder como el White `E31-WH-15A`), se deja fuera y se avisa: elígelo en la pantalla **Flight Simulation** de RASAero. Un propulsor sin motor queda fuera del vuelo hasta que lo incluyas allí.

Para lo que RASAero no puede representar en absoluto, la exportación **se detiene con un mensaje claro** en lugar de escribir un archivo que RASAero rechazaría: por ejemplo, aletas tubulares, una transición no cónica, un tubo cuyo diámetro no coincide con el de la pieza anterior, una ojiva ojival con un parámetro de forma distinto de 1, una ojiva Haack que no sea Von Kármán (0) ni LV-Haack (1/3), o un paracaídas que se despliegue en algo que no sea el apogeo, una altitud o la carga de eyección. En esos casos, cambia el diseño o usa `.ork`.

## Exportar JSON para Onshape (`.json`) {#exporting-json-for-onshape-json}

**Menú → Exportar → JSON** escribe el diseño como un archivo `.json` para la función personalizada **[AstraRocketOnshapeImport](https://cad.onshape.com/documents/8e0814e355abcb7f2e678124/w/e2a90792fddced2ca802f65f/e/6eb2e92aea957e94a813c25e)** de Onshape, que construye el cohete como piezas en un Part Studio. La función lee el formato de archivo del proyecto **[OpenRocket-Onshape](https://github.com/AstraRocket/openrocket-onshape)**. Solo se ofrece en un ordenador de escritorio (consulta [En un teléfono o una tableta](#on-a-phone-or-tablet)).

Para construir el cohete en Onshape:

1. Exporta el diseño con **Menú → Exportar → JSON**.
2. En Onshape, crea un documento nuevo o abre uno existente.
3. Crea un Part Studio nuevo.
4. Si el documento aún no tiene la función, añade una función personalizada y busca **AstraRocketOnshapeImport**.
5. Importa al documento el archivo `.json` descargado.
6. Abre la función **AstraRocketOnshapeImport** en el Part Studio y selecciona el archivo JSON.

El archivo lleva todas las piezas que la función construye: ojivas, transiciones, tubos, los cuatro tipos de aletas con sus pestañas, tubos internos, acopladores, anillos de centrado, mamparos, topes de motor, guías de lanzamiento, botones de riel, piezas de recuperación y componentes de masa (como cilindros plegados), pods y propulsores laterales, y los motores de la configuración de vuelo que tengas seleccionada. Los valores vienen del motor de cálculo:

- Los tamaños automáticos son los que vuela el diseño, y cada pieza está donde el motor de cálculo la pone.
- Las paredes de ojivas y transiciones se cortan como las pesa el motor de cálculo, así que en Onshape cada una de esas piezas tiene el volumen que usa la simulación.
- Un paracaídas, una serpentina, un cordón de choque o un componente de masa plegado recibe una densidad que da a su cilindro plegado la masa que usa la simulación. Su propio material sigue en el archivo.
- Un grupo de tubos internos se escribe como un tubo por motor, cada uno donde lo pone el motor de cálculo.
- El centro de presión es el estático del motor de cálculo, el valor que muestra la pestaña Diseño.

Un **Carenado** es la única pieza que la función no sabe construir. Se deja fuera, y una nota lo indica. Una [pieza ignorada](./designing-a-rocket.md#ignoring-a-part) se queda fuera con todo lo que lleva dentro, como la dejan fuera las masas de las piezas y el centro de presión, y se avisa.

## Exportar el cohete entero para impresión 3D (`.3mf`) {#exporting-the-whole-rocket-for-3d-printing-3mf}

**Menú → Exportar → Impresión 3D (.3mf)** escribe de una vez todas las piezas imprimibles del diseño. El diálogo lista lo que el diseño puede imprimir, todo marcado; desmarca lo que no quieras. Los paracaídas, las cintas, los cordones de choque, los componentes de masa y los botones de riel ni siquiera aparecen, porque no tienen un cuerpo sólido que imprimir. Solo se ofrece en un ordenador de escritorio (consulta [En un teléfono o una tableta](#on-a-phone-or-tablet)).

Dos opciones:

- **Un archivo por pieza (un .zip)**: desactivado por defecto. Desactivado obtienes un único `.3mf` con **un objeto con nombre por pieza**, que es la gracia del formato: la lista de objetos del laminador dice _Ojiva_, _Tubo de cuerpo_, _Anillo de centrado_, y no `part1`, `part2`, `part3`. Activado obtienes un zip con un archivo por pieza, para un flujo de trabajo que las quiera separadas.
- **Colocar cada pieza sobre la base de impresión**: activado por defecto; cada pieza se mueve para quedar centrada y apoyada en Z = 0 en lugar de donde estaba dentro del cohete.

Las piezas conservan la **orientación que tienen en el diseño**: el eje del cohete va a lo largo de X, así que los cuerpos llegan tumbados. Ponerlos de pie sería correcto para los tubos y equivocado para cada aleta y cada anillo, y haría que el 3MF difiriera del STL de la misma pieza. Usa la función de apoyar o rotar de tu laminador para reorientar una pieza.

El 3MF también se ofrece por componente, junto a STL/OBJ/GLB, en el botón **⬇** del árbol.

> **Por qué 3MF y no STL.** El STL solo contiene triángulos: sin nombre, sin color, sin unidad declarada y con un solo objeto por archivo. El 3MF lleva las cuatro cosas, así que un cohete entero llega al laminador ya identificado.

## Exportar un componente como modelo 3D o archivo de corte {#exporting-a-component-as-a-3d-model-or-cut-file}

La exportación es **por componente**, no del cohete entero: en el árbol de **Componentes**, cada pieza con una forma real lleva un pequeño botón **⬇** que ofrece los formatos adecuados a _esa_ pieza. Las piezas sin objeto imprimible (paracaídas, cintas, cordones de choque, componentes de masa, botones de riel) no llevan botón. En un teléfono o una tableta el botón ofrece solo GLB (consulta [En un teléfono o una tableta](#on-a-phone-or-tablet)).

- **Modelos 3D: STL, OBJ, GLB, 3MF.** Un **sólido estanco** único de la pieza, pensado para impresión 3D y CAD (STL/OBJ se importan en cualquier laminador o modelador; GLB además lleva color para los visores; el **3MF** lleva el nombre de la pieza, su color y la unidad, y es el que conviene elegir si tu laminador lo admite). Disponible para ojivas, transiciones, tubos, tubos interiores, guías de lanzamiento, aletas tubulares, juegos de aletas, anillos de centrado, mamparos, acopladores y topes de motor. Para obtener el cohete entero de una vez, consulta [imprimir el cohete entero en 3D](#exporting-the-whole-rocket-for-3d-printing-3mf) más arriba.
- **DXF: hoja de corte 2D.** El contorno plano de una pieza **cortada en plancha**, para cortadora láser o fresadora CNC (AutoCAD R12, en milímetros, capas CUT / REFERENCE). Disponible solo para las piezas que realmente se cortan de plancha: **aletas, anillos de centrado y mamparos**. Los contornos de aleta incluyen cualquier pestaña pasante; los discos llevan el taladro y una cruz de centrado.

Notas sobre la geometría 3D:

- STL, OBJ y 3MF están en **milímetros** (la unidad que asumen los laminadores y el CAD). GLB está en **metros**, la unidad que define el formato glTF, así que los visores muestran la pieza a su tamaño real. Cada pieza es un **sólido estanco y variedad cerrada**: un laminador no lo rechazará.
- Los **tubos son huecos** (con espesor de pared real), no varillas macizas; las ojivas y transiciones incluyen sus **hombros**; una ojiva, transición o mamparo es un cuerpo macizo.
- Un **juego de aletas** exporta una aleta; un **juego de aletas tubulares** exporta un tubo: imprimes o cortas tantos como tenga el diseño.
- Los nombres de archivo son el del cohete y luego el del componente (o su tipo), para que las ojivas de dos diseños no choquen en tu carpeta de descargas. Consulta [Cómo se llama una descarga](#what-a-download-is-called).

## El diseñador en los archivos exportados {#the-designer-in-exported-files}

Cuando el diseño indica un **Diseñador** (del `.ork`, o escrito en **Notas del diseño** encima del árbol de componentes), toda exportación cuyo formato tiene un sitio para el autor lo lleva:

| Exportación                     | Dónde va el diseñador                                                                                                                      |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `.ork`, `.rkt`, JSON de Onshape | El propio campo de diseñador del formato                                                                                                   |
| 3MF                             | Metadato `Designer`                                                                                                                        |
| Informe en PDF                  | La propiedad Autor del documento                                                                                                           |
| SVG (2D y 3D)                   | `dc:creator` en los metadatos del archivo                                                                                                  |
| KML                             | `atom:author` en el documento                                                                                                              |
| GPX                             | `author` en los metadatos                                                                                                                  |
| GLB                             | `asset.extras.author`, porque glTF no tiene campo de autor (`copyright` no se toca: nombrar al diseñador no es reclamar derechos de autor) |

Los archivos STL, OBJ, DXF, PNG/JPG, CSV y RASAero II no tienen campo de autor, así que no llevan diseñador. Un diseño sin diseñador no escribe ninguno en ningún sitio.

## Informe de diseño del cohete (PDF / CSV) {#rocket-design-report-pdf--csv}

**Menú → Informe del cohete (PDF)** abre el diálogo **Informe de diseño** para producir un informe de diseño completo, con el mismo contenido que la impresión de OpenRocket.

Marca los elementos que quieras incluir:

- **Informe de diseño**: un esquema del cohete más los números de resumen (longitud, diámetro máximo, masa y CG vacío/cargado, CP, finura, estabilidad en calibres y %, coeficiente de resistencia a Mach 0,3, pendiente de fuerza normal e inercias de cabeceo y balanceo), para el cohete entero y para cada etapa.
- **Detalle de piezas**: por etapa, cada componente con su material, dimensiones y masa.
- **Plantillas de aletas**, **de ojivas** y **de transiciones**: contornos **1:1** para cortar o calcar (las aletas incluyen cualquier pestaña pasante), con una regla en cm/pulgadas para verificar la escala de impresión. Imprime al **100 % / tamaño real** (sin ajuste de página).
- **Guía de marcado de aletas**: tiras **1:1** que se enrollan alrededor del tubo y dicen _en qué punto de su contorno_ va cada pieza, una por cada tubo del cuerpo que lleve un juego de aletas. Ver [Guía de marcado de aletas](#fin-marking-guide) más abajo.

Además de algunas opciones:

- **Resumen de motores**: por simulación, un resumen del vuelo (apogeo, tiempos y velocidades de salida de la guía, máxima, de apertura y de aterrizaje) y una tabla de motores (empuje medio y máximo, tiempo de combustión, impulso total, relación empuje-peso, peso y tamaño).
- **Actualizar datos de simulación**: vuelve a ejecutar la simulación antes para que los números del vuelo estén al día (no cambia lo que ves en pantalla).
- **Mostrar por etapa**: agrupa el resumen y las piezas por etapa.

Un diseño que guarda [cargas de recuperación](./designing-a-rocket.md#saving-charges) recibe una tabla **Cargas de recuperación** en el PDF, después de los motores: la del paracaídas piloto y luego la del principal, cada una con la bahía en la que va y su pólvora principal y de reserva, y el altímetro al que está conectada una carga junto a su pólvora. El CSV del diseño lleva lo mismo como filas **Recovery charges**, con una fila para el altímetro de cada carga. Un diseño sin ninguna guardada no tiene ni una ni otra.

Después elige una salida:

- **Guardar como PDF**: un archivo PDF de verdad (texto vectorial, tablas y plantillas 1:1; el esquema se dibuja a escala).
- **Guardar como CSV**: el resumen del diseño como una tabla `Scope, Field, Value, Unit` (bloques Design / Rocket / por etapa, más la posición de raíz de cada juego de aletas), para una hoja de cálculo.
- **Guardar piezas como CSV**: la tabla de componentes, una fila por pieza en el orden de las etapas, con su etapa, profundidad de anidamiento, tipo, nombre, material, densidad, longitud, diámetros exterior e interior, diámetros de proa y de popa, espesor y masa, en las unidades del informe. Un dato que la pieza no tiene queda en blanco. La tela de un paracaídas o de una serpentina y el cordón de un cordón de choque son materiales de lámina y de línea, así que su densidad va en la columna **Surface density** o **Line density**.

**Unidades** (se recuerda, junto a las demás opciones) elige en qué se escriben el PDF y el CSV: **Mis unidades por defecto** sigue a [Ajustes ▸ Unidades](./settings.md#units), o fija el documento en **Métricas** o **Imperiales** para que se lea igual sean cuales sean las unidades con las que trabajes, lo cual es útil cuando el informe es para otra persona. Ten en cuenta que «mis unidades por defecto» se refiere a los valores de esa pestaña y _no_ a la unidad que hayas puesto en un campo concreto, así que un informe nunca mezcla unidades por elecciones hechas campo a campo. Las plantillas 1:1 y la regla impresa siguen siempre en mm/cm, porque miden la página.

El botón de **Ajustes** (que se recuerda) controla los **colores de relleno y borde de las plantillas**, el **tamaño de papel** (Carta / A4) y la **orientación** (Vertical / Horizontal).

### Guía de marcado de aletas {#fin-marking-guide}

Las plantillas de corte dan la forma de una aleta. Esto da su **posición**: una tira de papel que se enrolla alrededor del tubo del cuerpo para marcar dónde va cada aleta, tubo, tubo guía y botón de riel. Es la única ayuda impresa que reciben los **tubos como aletas**, ya que un tubo no tiene contorno del que cortar una plantilla.

Una tira por cada tubo del cuerpo que lleve un juego de aletas, impresa a escala 1:1. Todo lo que va a un ángulo en ese tubo comparte la tira, cada cosa como una flecha que la cruza bajo su propio nombre, así que la guía responde a _dónde va el tubo guía respecto a las aletas_.

Para usarla: imprime al **100 % / tamaño real**, verifica la regla, recorta la tira, enróllala alrededor del tubo con la flecha **Proa** apuntando a la ojiva y los dos extremos **a tope, sin superponer**, y marca a través de cada flecha. Traza una línea a lo largo del tubo por cada par de marcas; esa línea es donde va la pieza.

Algunos detalles que conviene saber:

- La tira se corta a la circunferencia **más un espesor de papel** (0,1 mm), porque las marcas quedan por fuera del papel enrollado y no sobre el tubo. Sin eso los extremos no llegan a juntarse, y cuanto más pequeño es el tubo más se nota.
- La **costura** se sitúa en el hueco más ancho entre marcas, para que nada de lo que hay que marcar acabe debajo de la cinta.
- Las **aletas inclinadas** se marcan en diagonal, con líneas discontinuas en los extremos de proa y popa de la raíz y una cruz en su centro.
- Una aleta con **lengüeta** lleva un recuadro sobre su línea para la **ranura**, del ancho del espesor de la aleta. Alinea el borde izquierdo de la tira con el extremo trasero de la raíz de la aleta; el recuadro va del extremo trasero de la ranura a su extremo delantero, medidos hacia delante desde ese borde, y ambos números se imprimen tras el nombre de la aleta, así que una lengüeta más larga que la tira queda marcada igual. No incluye margen para pegamento ni para el corte. Las aletas inclinadas no llevan recuadro, porque su ranura no es un rectángulo sobre el tubo, y tampoco un tubo macizo. La guía de OpenRocket de escritorio no tiene ranuras.
- Una tira demasiado larga para la página se **corta en piezas** que se unen a tope y se pegan en orden, con las uniones apartadas de las marcas. Nada se reduce de escala nunca, porque una guía a otra escala pondría las marcas en el lugar equivocado. Un tubo de 4 pulgadas da una vuelta de 320 mm, así que siempre lleva dos piezas.
- Una pieza que ninguna tira puede llevar se **nombra en una nota al pie** en vez de desaparecer sin más: un tubo guía en una ojiva o transición, cuya circunferencia cambia a lo largo, o un tubo guía en un tubo sin juego de aletas.

Dónde se sitúa la primera aleta alrededor del cuerpo es el campo **Rotación** del juego de aletas, en la sección **Colocación** del panel de componentes. El tubo guía y el botón de riel usan el mismo campo.

### Cómo se llama una descarga {#what-a-download-is-called}

Todas las exportaciones nombran su archivo igual, porque la carpeta de descargas es una lista plana compartida con todo lo demás que guarda el navegador. Las partes, en orden de lectura:

| El archivo trata de  | Se llama                                     | Por ejemplo                                                                                                  |
| -------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| el cohete            | el cohete y luego qué es el archivo          | `Bertha-design.ork`, `Bertha-design.json`, `Bertha-report.pdf`, `Bertha-aero-table.csv`, `Bertha-2d.svg`     |
| una simulación       | el cohete, la simulación y qué es el archivo | `Bertha-C6_flight-flight-data.csv`, `Bertha-C6_flight-flight-events.csv`, `Bertha-C6_flight-flight-path.kml` |
| una pieza imprimible | el cohete y luego el componente              | `Bertha-Nose_cone.stl`                                                                                       |

Una exportación de simulación lleva el nombre de la ejecución además del cohete, porque un cohete tiene varias simulaciones y son justo lo que se compara. Los espacios y los caracteres que un sistema de archivos no admite se convierten en `_`, y una parte vacía desaparece, así que un diseño sin nombre sigue dando un nombre de archivo utilizable.

El nombre del cohete es el suyo propio si se lo has puesto y, si no, el del archivo del que se importó. Volver a guardar un diseño que abriste devuelve el mismo nombre en vez de acumular sufijos, porque ese nombre se lee de dentro del archivo y nunca del nombre de archivo.

## Exportar datos {#exporting-data}

Los **datos de vuelo y de resistencia** se pueden exportar como **CSV** para usarlos en una hoja de cálculo o en tu propio análisis. Las columnas están en [las unidades que hayas elegido](./settings.md#units) y cada encabezado indica la unidad que lleva, así que el archivo se explica solo; los números usan siempre `.` como separador decimal, sea cual sea el idioma de la aplicación:

- **Datos de vuelo**: el historial temporal simulado (desde la vista de Gráficos de vuelo).
- **Tabla de resistencia**: los datos de Cd, desglose y CP frente a Mach (desde la vista Aero).
- **Resumen y eventos de vuelo**: desde el botón **CSV** bajo **Antes de volar** en los [resultados](./running-a-simulation.md#saving-the-summary). Empieza con cada cifra del resumen tal como la muestra la pantalla, dos pares de etiqueta y valor por línea, cada línea empezando por `#`, y sigue con la tabla de eventos, una fila por evento. Donde la tabla [Eventos de vuelo](./running-a-simulation.md#flight-events) en pantalla guarda los extras de cada evento en una línea debajo, el archivo da a cada uno su propia columna: estabilidad, relación empuje-peso, ángulo de ataque, Mach y presión dinámica, más la velocidad vertical y horizontal, la distancia desde la plataforma, el retardo de una carga de eyección, el componente de origen y la etapa. La mayoría de las filas deja la mayoría de esas columnas en blanco: solo la fila de salida de la guía tiene relación empuje-peso, y una celda vacía dice que no la tiene, no que valga cero. Es distinto de los datos de vuelo de arriba, que ya pueden llevar los eventos como líneas de comentario. Las líneas de comentario son para leerlas; este archivo contiene los eventos como datos. Tras [Ejecutar todos los modelos](./running-a-simulation.md), lleva las cifras de cada modelo bajo su nombre, y la tabla de eventos empieza con una columna **Modelo**.
- **Tabla de simulaciones**: cada simulación en una fila con su configuración, motores, estado y resultados, desde **⬇ CSV** en la barra de herramientas de las [simulaciones](./running-a-simulation.md).
- **Puntos de aleta de forma libre**: los puntos del contorno de un juego de aletas de forma libre, desde **Exportar CSV** en su [editor](./designing-a-rocket.md#freeform-fins).

El informe de diseño también escribe dos archivos CSV, el resumen y la lista de piezas; consulta [Informe de diseño del cohete](#rocket-design-report-pdf--csv) más arriba.

### Elegir qué va en el CSV de vuelo {#choosing-what-goes-in-the-flight-csv}

El botón **CSV** de la vista de Gráficos de vuelo abre un diálogo de exportación en lugar de descargar directamente:

- **Variables a exportar**: todo lo que la ejecución registró, cada una con la unidad en la que se escribirá. Una simulación registra todas las series que el motor calcula, así que este es el conjunto completo y no una selección; las [expresiones personalizadas](./custom-expressions.md) aparecen por su nombre, y las series para las que la aplicación no tiene nombre aparecen con su símbolo del núcleo. **Seleccionar todo** y **No seleccionar nada** seleccionan o desmarcan todas las series, y un contador muestra cuántas hay seleccionadas.
- **Ajustes de formato**: el separador de campos (coma, punto y coma, TAB o ESPACIO), cuántos decimales y si usar notación exponencial para las series que abarcan muchos órdenes de magnitud.
- **Comentarios**: si encabezar el archivo con el nombre de la simulación, una línea por columna describiéndola y una línea por evento del vuelo; además del carácter que marca un comentario.
- **Etapa a exportar**: en un vuelo por etapas, qué rama escribir.
- **Modelos aerodinámicos**: tras [Ejecutar todos los modelos](./running-a-simulation.md), el archivo lleva los modelos activados junto a los botones de las vistas de Resultados. Con varios activados, sus vuelos van uno tras otro en el mismo archivo, con una columna **Modelo** al principio. Con uno, solo se escribe su vuelo, sin esa columna, y el nombre del archivo lleva el modelo. En ambos casos, la primera línea de comentario de cada vuelo nombra su modelo.

Tus elecciones se recuerdan para la siguiente exportación.

## Exportar la trayectoria de vuelo (KML / GPX / CSV) {#exporting-the-flight-path-kml--gpx--csv}

Tras una simulación, la vista de **Ruta 3D** tiene un botón **⬇ Exportar** que guarda la trayectoria del vuelo y su traza sobre el terreno para herramientas cartográficas:

- **KML**: se abre en **Google Earth**, con la línea de la trayectoria, la traza sobre el terreno y puntos de paso etiquetados.
- **GPX**: una traza GPS estándar (puntos de paso + traza) para herramientas GPS y aplicaciones de mapas.
- **CSV de puntos**: una fila por punto de interés (plataforma, apogeo, aterrizaje, …) con latitud y longitud.

En el diálogo de exportación eliges qué **puntos de referencia** incluir (plataforma, despegue, fin de combustión, apogeo, eyección, aterrizaje, velocidad máxima, aceleración máxima), si incluir la **línea de la trayectoria** y la **traza sobre el terreno**, cuánto adelgazar la trayectoria (**Conservar cada N.º punto**) y las **unidades de altitud y distancia**.

Los **ajustes rápidos** (_Deriva_, _Trayectoria_ y _Aterrizajes_) configuran a la vez los puntos de referencia, las líneas y las opciones de altitud de la colocación; no tocan el adelgazamiento ni las unidades. Solo mueven los controles, así que el archivo contiene lo que muestra el diálogo, y después puedes ajustar cualquier control. Cada ajuste rápido fija su selección completa, puntos de referencia incluidos: _Aterrizajes_ reduce los puntos de referencia al aterrizaje, y _Deriva_ los restituye todos.

El que coincide con los controles aparece resaltado, y un diálogo recién abierto parte de _Trayectoria_. Como un ajuste rápido solo mueve los controles, el resaltado se borra en cuanto cambias algo que ese ajuste abarca, y vuelve cuando los controles coinciden de nuevo con ese ajuste.

**Colocación** controla cómo se sitúa la traza en el mapa:

- **Altitud de la traza desde** y **Altitud de los puntos desde**: dos elecciones separadas, porque la línea y los marcadores a menudo necesitan ajustes distintos. _Automático_ usa el nivel del mar cuando el campo de vuelo tiene una altitud real definida, y el suelo cuando sigue en 0. Ese valor por defecto importa: un vuelo medido desde la rampa pero colocado contra el nivel del mar queda enterrado bajo el terreno, que es lo que daría un campo a 1200 m. _Pegado al suelo_ apoya la traza sobre el terreno: la opción adecuada cuando lo que importa es por encima de **qué** deriva el cohete y no a qué altura llegó. Una combinación habitual es la traza al nivel del mar con los marcadores pegados al suelo: el vuelo dibujado en el aire, y sus etiquetas sobre el terreno.
- **Dibujar la sombra hasta el suelo**: una cortina bajo la traza y una plomada bajo cada marcador, para leer dónde se sitúa en el mapa un punto que está en el aire. Se desactiva automáticamente cuando ambas están pegadas al suelo, porque ya no queda altura que dibujar. Ningún ajuste rápido la activa: bajo un solo marcador marca una posición, pero bajo toda una trayectoria dibuja un muro macizo que tapa el vuelo. Es más útil para situar un punto concreto en el mapa.
- **Dibujar los nombres de los puntos en el mapa**: un vuelo casi vertical amontona sus puntos en unos cientos de metros de pantalla; desactiva los nombres para dejar marcadores limpios en los que puedas hacer clic.
- **Colorear los marcadores por etapa**: los marcadores de color cargan un icono desde los servidores de Google, así que desactívalos para un archivo que deba verse sin conexión.

El grupo **Trayectoria** incluye dos controles más, que pertenecen a las propias líneas:

- **La traza de cada etapa empieza** (solo vuelos por etapas): los datos de una etapa separada empiezan como una copia de los de toda la pila, así que por defecto su traza empieza **en la separación** y el ascenso compartido se dibuja una sola vez. Elige **en la rampa** para que cada etapa se lea como un vuelo completo. Esto también decide desde dónde se miden la _velocidad máxima_ y la _aceleración máxima_ de una etapa, para que un propulsor agotado informe de sus propios picos y no de los de la pila.
- **Colores por etapa…**: una fila por etapa con tres muestras de color, **Trayecto**, **Suelo** y **Marcador**, para la línea de la trayectoria, la traza sobre el terreno y los marcadores. Cada una se elige por separado; cambiar una nunca mueve otra. El trayecto y los marcadores parten del mismo color de paleta que dan a esa etapa OpenRocket de escritorio y las [gráficas de vuelo](./views-and-analysis.md#flight-after-a-simulation), para que la etapa conserve su identidad entre la gráfica y el mapa. La traza sobre el terreno parte de un color que contrasta, de su propia paleta, porque vista desde arriba una traza sobre el terreno queda justo debajo de su trayectoria. **Aceptar** aplica los colores, **Restablecer** devuelve todas las muestras a su paleta, y **Cancelar** deja intacta tu elección anterior.

### Globos de resumen {#summary-balloons}

Google Earth muestra la **descripción** de un elemento en un globo al hacer clic en él, y el KML rellena tres:

- **El documento** lleva el resumen del vuelo: el cohete, la configuración de motores, las coordenadas y la elevación del campo de vuelo, la altitud, la velocidad y la aceleración máximas, el alcance máximo desde la rampa, el tiempo hasta el apogeo, la duración del vuelo y una línea por etapa con las coordenadas, la distancia, el rumbo y la hora de aterrizaje de esa etapa.
- **La carpeta de cada etapa** lleva el alcance máximo de esa etapa y su aterrizaje en una sola línea, con la misma forma que usa el resumen: primero las coordenadas, luego la distancia y el rumbo desde la rampa, y luego la hora.
- **Cada punto de paso** lleva el tiempo desde el despegue, la altitud sobre la rampa y sobre el nivel del mar en una sola línea, la posición como distancia y rumbo desde la rampa, sus propias coordenadas y, en una eyección, el dispositivo de recuperación que se desplegó.

**Todas las coordenadas se escriben `latitud, longitud`, y lo indican.** Un par sin etiqueta es ambiguo, y más aún en un archivo KML, cuyas propias ternas de coordenadas se escriben con la _longitud_ primero; en un campo de vuelo real ambas lecturas pueden ser lugares plausibles. Por eso cada par lleva la etiqueta `(lat, lon)` y se escribe con seis decimales (unos 10 cm) en grados decimales con signo, que es justo lo que aceptan los campos de latitud y longitud de la aplicación: una coordenada leída en un globo se puede volver a pegar directamente.

Las coordenadas de aterrizaje son las que de verdad vas a usar. Una distancia y un rumbo desde la rampa sirven para leer el mapa; el par es lo que tecleas en un GPS de mano para encontrar el cohete, así que toda línea de aterrizaje empieza por él:

```
Aterrizaje de Sod Blaster: 30.615051, -97.496600 (lat, lon); 50.0 m a 0° desde la rampa; T+3.0 s
```

Las cláusulas se separan con punto y coma porque la coordenada lleva su propia coma, y todos los tiempos del archivo se escriben con `T+` y un decimal, para que todos los tiempos usen la misma notación.

**El alcance máximo no es la distancia de aterrizaje.** Un cohete puede derivar a favor del viento bajo el paracaídas y volver luego parte del camino, así que el punto más lejano de la rampa a menudo no es donde aterriza. El alcance es la cifra que importa para la seguridad del campo; dónde cayó es un dato aparte, y se exportan los dos. El alcance de una etapa se mide sobre todo su vuelo, incluido el ascenso que las etapas volaron unidas, porque la excursión de la pila cuenta para todas las etapas que formaban parte de ella.

Una línea sin valor se omite en lugar de mostrarse vacía: no hay línea de configuración si el cohete no tiene una con nombre, ni altitud «sobre el nivel del mar» cuando el campo de vuelo sigue a 0 (esa altura sería en realidad la altura sobre la rampa), ni dispositivo de recuperación en un marcador que no es una eyección, ni aterrizaje alguno en una simulación que terminó con el cohete todavía en el aire.

**Globos de resumen** desactiva todas las descripciones, para un archivo en el que no se quieran. La geometría, los nombres y los colores no se ven afectados.

Un marcador de eyección lleva el nombre del evento, matizado con el del dispositivo cuando se lo pusiste: _Drogue Eyección_ y _Main Eyección_. Así se distinguen los dos en un vuelo de doble despliegue sin perder el vocabulario de eventos que usan los demás marcadores, y en un vuelo por etapas se acumula con la etapa hasta _Booster Drogue Eyección_. Un dispositivo que dejaste con su nombre por defecto no añade nada que no diga ya la línea **Dispositivo** del globo, así que su marcador es solo **Eyección**.

Cada línea lleva una etiqueta en negrita, para que el globo se lea como una lista de datos y no como un párrafo. Google Earth añade encima el nombre del elemento como título, y debajo un par **Cómo llegar: Hasta aquí / Desde aquí**, a partir de su propia plantilla de globo y no del archivo.

Dónde se abre un globo depende del visor. Google Earth Pro abre el globo de un punto de paso al hacer clic en el marcador en la vista 3D, pero los del documento y las carpetas solo desde sus nombres en el panel **Lugares**. Google Earth para web abre los tres desde el panel del proyecto.

### Dar nombre a la exportación {#naming-the-export}

Varias exportaciones abiertas a la vez en Google Earth son, si no, indistinguibles: cualquier diseño de dos etapas aporta una carpeta llamada _Sostenedor_ y una traza llamada _Sostenedor trayectoria de vuelo_, y dos diseños pueden tener cada uno su _Simulación 1_. La casilla **Misión** da nombre a esta: el texto se antepone al nombre del documento, a cada carpeta y a cada traza, de modo que _Sod Blaster_ te da _Sod Blaster Sostenedor trayectoria de vuelo_. Un nombre que ya empieza por la misión se deja tal cual, así que la misión no se repite.

**Anteponerlo también a los nombres de los puntos** lo extiende a los marcadores, y está desactivado por defecto: un vuelo casi vertical amontona todos sus marcadores en unos pocos píxeles de pantalla, donde las etiquetas ya se solapan lo suficiente como para tener su propio interruptor (_Dibujar los nombres de los puntos en el mapa_, arriba), y unos nombres más largos solo lo empeoran. Actívalo cuando los marcadores de dos vuelos se superpongan de verdad.

El nombre de la misión **no** se recuerda entre exportaciones: uno caducado etiquetaría mal el siguiente archivo sin avisar, que es peor que volver a escribirlo. La casilla de los marcadores sí se recuerda, porque es una preferencia de trabajo y no una propiedad de un vuelo concreto. Ninguno de los dos se guarda en el diseño. Los colores por etapa también se recuerdan entre exportaciones, por la posición de la etapa: la primera etapa de la siguiente exportación recibe los colores que diste a la primera etapa, sea cual sea su cohete.

Las coordenadas se sitúan alrededor de la **latitud y longitud de lanzamiento** de la simulación (definidas en las condiciones de lanzamiento) y siguen la deriva del viento, proyectadas con las longitudes de grado del WGS84, de modo que una traza exportada aquí cae en el mismo punto que ese mismo vuelo exportado desde OpenRocket de escritorio.

Si ambas coordenadas siguen en cero, la posición nunca se rellenó, así que la exportación se sitúa en el **Centro Espacial Kennedy** y el diálogo muestra un aviso. Solo cuenta (0, 0), porque es mar abierto; un campo de vuelo sobre el meridiano de Greenwich o sobre el ecuador es un lugar real y se exporta donde lo pusiste. Tu diseño no se modifica nunca; esto solo decide qué coordenadas van al archivo.

### El idioma del archivo {#the-language-of-the-file}

La casilla **Idioma**, junto a las unidades, escribe la exportación en un idioma distinto de aquel en el que estás leyendo la aplicación. Por defecto es _El mismo que la app_.

Pertenece al archivo por la misma razón que las unidades: un KML destinado a otra persona puede necesitar estar en su idioma, sea cual sea el idioma de tu aplicación. La elección se recuerda entre exportaciones, y _El mismo que la app_ también se recuerda: elegir español una vez y volver atrás no deja en español el archivo siguiente sin avisar.

Abarca todo lo que escribe la exportación: los nombres de los puntos de paso, los nombres de traza _trayectoria de vuelo_ y _traza en el suelo_, todas las líneas de los globos y el nombre por defecto de un dispositivo de recuperación al que no cambiaste el nombre: un paracaídas que dejaste tal cual aparece en el idioma de la exportación, no en inglés. Lo que no puede abarcar es el texto que escribiste tú: el nombre de la misión, los nombres que les diste a tus propios componentes y cualquier texto fijo de una plantilla importada, que se queda en el idioma en que lo tecleó su autor.

### Plantillas de exportación personalizadas {#custom-export-templates}

Los tres formatos incorporados son **plantillas [Mustache](https://mustache.github.io/)**, y puedes aportar las tuyas:

- **Descargar plantilla**: guarda la plantilla del formato seleccionado como punto de partida.
- **Importar plantilla…**: añade un archivo `.mustache` llamado `<name>.<ext>.mustache` (por ejemplo, `my-track.kml.mustache`, `waypoints.csv.mustache`). La extensión determina el tipo de archivo de salida. Tu plantilla aparece en la lista de formatos, se procesa con los mismos datos de vuelo y se puede eliminar. Las plantillas importadas se guardan en tu navegador (no se sube nada).

Las plantillas ven el vuelo como un modelo con los mismos nombres de campo que la exportación de escritorio de OpenRocket (por ejemplo `{{title}}`, `{{#branches}}`, `{{#waypoints}}`, `{{latitude}}`, `{{longitude}}`, `{{altitudeMslMeters}}`, `{{#path}}`), así que las plantillas escritas para OpenRocket de escritorio funcionan también aquí. `{{designer}}` es el autor del diseño, vacío cuando no indica ninguno, así que `{{#designer}}…{{/designer}}` escribe una línea de autor solo cuando lo hay.

`{{labels.*}}` contiene las cadenas propias de las plantillas integradas en el idioma de exportación (`{{labels.maxAltitude}}`, `{{labels.landing}}`, `{{labels.flightPath}}` y las demás), que es como esas plantillas siguen la casilla **Idioma**. Una frase cuyo orden de palabras cambia entre idiomas no está ahí: `{{rangeText}}` en un punto de paso, y `{{landingText}}` y `{{landingHeading}}` en una etapa, llegan ya compuestas, porque una plantilla que pega fragmentos traducidos en orden inglés produce orden inglés en todos los idiomas. Los valores que hay detrás siguen todos en el modelo, así que una plantilla que quiera componer su propia frase puede hacerlo.

Los valores del resumen también están en el modelo. En el nivel superior: `{{maxRange}}` (lo más lejos que llegó cualquier etapa desde la rampa, en la unidad de distancia), `{{timeToApogee}}` y `{{flightTime}}` (segundos, un decimal), `{{velocityUnit}}` y `{{accelerationUnit}}` (etiquetas de `{{maxVelocity}}` y `{{maxAcceleration}}`, que siempre van en SI), `{{launchLatitudeStr}}`, `{{launchLongitudeStr}}` y `{{launchAltitude}}`, y `{{#includeDescriptions}}` para el interruptor de los globos. Por etapa: `{{maxRangeMeters}}` y `{{maxRange}}`, y `{{#hasLanding}}` que condiciona `{{landingDistance}}`, `{{landingBearing}}`, `{{landingTime}}`, `{{landingLatitudeStr}}` y `{{landingLongitudeStr}}`. Cada punto de paso lleva `{{latitudeStr}}` y `{{longitudeStr}}`, las mismas cadenas de seis decimales.

Dos cosas que conviene saber si escribes tus propios globos. **Escribe el HTML ya escapado**, como `&lt;b&gt;` y no `<b>`, no lo envuelvas en `CDATA` y pon el globo dentro de `{{#htmlBalloon}}…{{/htmlBalloon}}`, como hace la plantilla incluida. Un globo es HTML dentro de XML. Un valor dentro de `{{#htmlBalloon}}` se escapa dos veces, para el HTML y luego para el XML, así que un cohete llamado `<b>Fast</b>` muestra esos caracteres como texto. El marcado ya escapado se escapa una vez, así que se decodifica en las etiquetas que representa. Un valor fuera de `{{#htmlBalloon}}` se escapa solo para el XML, así que el marcado que contenga se mostraría como HTML. Dentro de un bloque `CDATA` los escapes no se decodifican: un cohete llamado `Bill & Ted` llegaría al globo como el texto literal `Bill &amp; Ted`, y un nombre que contenga `]]>` cerraría el bloque antes de tiempo y produciría un archivo inválido. Segundo, **una cadena vacía y un cero son falsos**, así que `{{#launchAltitudeMeters}}…{{/launchAltitudeMeters}}` hace desaparecer la línea que lo rodea cuando no hay nada que decir, en lugar de imprimir una etiqueta seguida de un hueco.

## Exportar imágenes {#exporting-images}

El **esquema 2D** se puede exportar como dibujo:

- **SVG**: un dibujo vectorial a escala real con los datos del diseño (se imprime a escala 100 %).
- **PNG / JPG**: una imagen de mapa de bits de alta resolución; eliges el formato y el ancho.

La vista **3D** también exporta dibujos: **⬇ SVG** guarda la vista actual como dibujo vectorial de sombreado plano con los datos del diseño (consulta [Modelo 3D](./views-and-analysis.md#3d-model)), y **📷 Imagen** guarda la vista actual como PNG o JPG al ancho que elijas, con los datos del diseño. Gira antes el modelo hasta el ángulo que quieras; **Ajustar el cohete al encuadre** acerca la cámara para que el cohete llene la imagen.

## Nada sale de tu dispositivo {#nothing-leaves-your-device}

Toda la importación y exportación ocurre localmente en tu navegador: los archivos se leen y se escriben en tu propio dispositivo, sin ninguna subida a ningún servidor.
