# Arquitectura

## Capas

`core ← render ← ui ← app`: cada una importa solo de sí misma o de las que tiene a la izquierda. `core` no usa el DOM.
`tests/architecture.test.js` lo comprueba, también en los tipos de los comentarios.

| Capa     | Responsabilidad                                     | Pieza central                                               |
|----------|-----------------------------------------------------|-------------------------------------------------------------|
| `core`   | Qué es un nudo, cómo se mueve, cómo se reconoce     | `Knot`, `Relaxer`, `Untangler`, `Rope`, `identify`          |
| `render` | Dibujar un nudo que recibe, o llevarlo a un archivo | `KnotRenderer`, `ProjectionRoom`, `OrbitCamera`, `solid.js` |
| `ui`     | Panel, ventanas, páginas, recorridos y textos       | `ControlPanel`, `PageOverlay`, `TourGuide`, `STRINGS`       |
| `app`    | Unir todo, decidir cuándo simular y la dirección    | `App`, `KnotSession`, `PointerControls`, `Navigation`       |

Cada ventana tiene su clase en `ui`: `AlexanderDialog`, `DrawingDialog` y `ExportDialog`. Las páginas `theory.html`,
`encyclopedia.html`, `practical-knots.html`, `decorative-knots.html` y `game.html` arrancan con `src/theory.js`,
`src/encyclopedia.js`, `src/practical.js`, `src/decorative.js` y `src/game.js`, y no usan la capa `app`.

`KnotSession` concentra las reglas de uso sin DOM ni WebGL, para poder probarlas en Node. Lo que el nudo está haciendo
es un modo, uno por vez (`app/knot-modes.js`): `Relaxation`, `FourTurning` o `Untangling`. Para sumar otro alcanza con
una clase de la misma forma (`KnotMode`). `ui/page.js` reúne los nombres que el código comparte con las páginas y los
estilos.

## El nudo

`Knot` guarda todos los vértices en un `Float64Array` plano (`x, y, z`) y cada componente como un tramo
`{start, count}`. La unidad de largo es el lado: la cuerda inicial tiene lados de largo cercano a 1, y las constantes de
la relajación están en esa unidad.

## Relajación sin cortes

Cada paso suma fuerzas (resorte, flexión, repulsión, contacto, tirón, ondas) y después limita el movimiento. La
garantía viene del límite, no de las fuerzas:

- Entre dos lados no vecinos a distancia *d* cabe una franja de ese ancho, con un lado a cada costado.
- Ningún vértice avanza hacia el otro lado más de 0,45 · (*d* − margen). La franja no se cierra, y ningún paso puede
  hacer que dos lados se crucen.
- Solo se limita el acercamiento. Limitar todo el movimiento también conserva el nudo, pero deja pegadas para siempre a
  dos hebras que se tocan: no podrían separarse ni deslizarse.
- El margen (`MIN_CLEARANCE`) evita que un tirón sostenido acerque dos hebras hasta el límite de precisión. Sin él,
  cinco de los once nudos que tenía el catálogo se cortaban.
- Otro tope igual, a una distancia mayor, le da cuerpo a la cuerda: las hebras se apoyan en lugar de atravesarse a la
  vista. Sigue al grosor elegido (`Relaxer.diameter`). Con una cuerda gruesa, los lados que siguen en la misma vuelta
  quedan más cerca que eso sin estar apoyados: a esos no se los separa.
- Una cuerda gruesa, o una cinta ancha, no toma todo su grosor de golpe: engorda de a poco mientras las hebras se hacen
  lugar (`Relaxer._fit`). Si no le alcanza el largo, sus lados se estiran, y de ahí sale la falla que tenían la cadena
  brunniana y otros enlaces: se arrugaban en puntas que no se calmaban nunca. Por eso, cuando un lado pasa de 1,06 cede
  primero la repulsión, que al tensar la cuerda aprieta el nudo, y recién si no alcanza cede el grosor. Al revés, la
  cinta quedaba metida en sí misma y no se abría más. La cinta se dibuja igual con el ancho elegido: donde no entra, se
  mete un poco en la de al lado.
- Con una cuerda gruesa en la mano cede la mano, y no el grosor. Pero en una curva muy cerrada los empujes entre sus
  tramos estiran los lados, y los lados largos se empujan más: salían picas de hasta 50 lados. Si uno pasa de
  `BURST_EDGE`, cede también el grosor, pero solo en ese tramo (`_yieldBursts`): el resto conserva su lugar. Lo que
  aflojó la mano se olvida al soltar (`_bearablePull`): antes se compartía con la repulsión, y la cuerda no respondía
  al tirón siguiente.
- Una cuerda gruesa se apoya en muchos lados a la vez, y los empujes se suman: cada uno es más débil cuanto más gruesa
  es. Con la misma fuerza que en la fina, 9³₁₂, 9³₂₀ y 9³₂₁ rebotaban a sacudidas durante miles de pasos.
- En pausa solo se mueve lo que se tira. Si ahí se engrosa la cuerda, las hebras que ya estaban cerca quedan metidas una
  en la otra hasta que se tire de ella o se siga relajando.

`tests/relaxer.test.js` compara el polinomio antes y después de relajar y de tirones violentos. El polinomio detecta
casi cualquier corte, pero no todos: hay nudos distintos que lo comparten.

## Polinomio de Alexander

Se proyecta el nudo, se buscan los cruces, se arma la matriz de Fox y se calcula el determinante evaluándolo en varios
puntos módulo un primo e interpolando. El resultado se normaliza en signo y en potencia de *t*. Un polinomio cero se
representa como `[]`.

La app lo vuelve a calcular dos veces por segundo, para comprobar que el nudo sigue siendo el mismo. Con 60 cruces lleva
más de 10 ms, así que se reparte entre cuadros (`gradualMeasure`, `core/gradual.js`): cada punto es un determinante
aparte.
El diagrama se toma al empezar, y no importa que el nudo se mueva mientras tanto.

`alexanderSteps` hace la misma cuenta sobre un solo diagrama y devuelve todo lo intermedio, para `AlexanderDialog`. La
matriz se escribe con una regla que no menciona el signo del cruce: desde la hebra de arriba, 1 − *t* para ella, *t*
para el arco de la derecha y −1 para el de la izquierda. La ventana trabaja sobre una copia del nudo, así no se mueve
mientras se explica.

## Diagramas en las paredes

`buildDiagram` corta la hebra de abajo en cada cruce y devuelve los arcos que quedan. Son datos, no dibujo: los mismos
arcos sirven para contar cruces, colorear o armar relaciones. `ProjectionRoom` ubica una pared por eje, siempre del
lado opuesto a la cámara, y muestra lo que vería alguien mirándola de frente desde la habitación. Por eso al pasar al
otro lado el diagrama se invierte: tiene los mismos cruces, con arriba y abajo cambiados.

Lo que más tarda en cada cuadro es encontrar qué lados pueden cruzarse. `touchingBoxes` los reparte en una grilla y
compara cada uno solo con sus vecinos. `NearbySides` los busca con una holgura de un cuarto de lado y conserva la
lista hasta que algún vértice la gasta: los cruces son los mismos que buscando siempre. Con el T(7,10) relajándose se
rehace en uno de cada cuatro cuadros; con las ondas, en todos, y ahí se busca sin holgura. Los trazos de las tres
paredes salen de la misma curva suavizada (`strokePoints`).

La opacidad de las paredes no necesita transparencia: detrás solo está el fondo, así que `RoomRenderer` mezcla los dos
colores. Los diagramas quedan enteros. Si van de un solo color, los del coloreo con tres colores mandan igual.

## Coloreo con tres colores

Cada arco lleva un color 0, 1 o 2, y en cada cruce los tres que se tocan tienen que ser todos iguales o todos
distintos. Es lo mismo que pedir *arriba + entra + sale* ≡ 0 módulo 3, así que `threeColorings` resuelve un sistema
lineal. La cantidad de soluciones es un invariante: los tres coloreos de un solo color existen siempre, y en un nudo
hay más si y solo si el determinante es múltiplo de 3. En un enlace, dos anillos sueltos también se colorean: ahí más
de un color no prueba que estén unidos.

- Los arcos cambian al moverse el nudo o la cámara. `ArcPainter` elige en cada cuadro, entre los coloreos posibles, el
  que más se parece al anterior: así los colores no saltan.
- Se colorean las paredes y no el tubo porque los arcos dependen de dónde se mire: la cuerda en 3D no los tiene.

## Números en equilibrio

Es el coloreo con *N* colores: un número módulo *N* por arco, y en cada cruce *sale* ≡ 2 · *arriba* − *entra*. *N* es el
determinante o, si pasa de 99, un divisor (`naturalModulus`). `balancedValues` da el estado inicial con la matriz
llevada
a una diagonal módulo *N*, que no tiene por qué ser primo.

- `EquilibriumFollower` lleva los números de un diagrama al siguiente sin clasificar movimientos: el de un punto de la
  cuerda solo cambia si otra hebra le pasa por encima. Los arcos con más vértices conservan el suyo, los demás se
  deducen,
  y se comprueba que todos los cruces cumplan.
- Salteando cuadros se pierde, y a veces sin aviso, porque queda otro equilibrio. Por eso la relajación va en la página,
  y se los mira cada 6 pasos (`NUMBERED_STEPS`). Un giro grande se parte: en línea recta entre dos posiciones giradas
  menos de media vuelta, ninguna hebra atraviesa a otra.
- Se siguen a la vez las dos caras de cada pared, que tienen los mismos cruces con arriba y abajo cambiados. Así vuelven
  los mismos números cuando la pared cambia de lado.
- Mientras una hebra atraviesa a otra (`pass`), cada vértice conserva su número. El nudo que queda es otro objeto, con
  otros vértices si se unieron hebras: cada uno hereda el del más cercano. Desde ahí `EquilibriumSearch` corre el
  autómata, con el *N* nuevo. Si el determinante nuevo es 1, sigue con el *N* de antes, y termina con todos iguales.
- El nudo espera mientras busca, unos segundos: un estado sin equilibrio no se puede llevar a otro diagrama. Si alguien
  tira de la cuerda, la búsqueda termina de golpe.
- Los pasos van de unos pocos a miles, según el nudo, y una de cada siete de 3552 búsquedas no llegó en 3000. Por eso
  acelera, y a los 2000 usa `balancedValues`.
- En 4D no hay números. Después empiezan de nuevo.
- La prueba es que las vueltas cierren: después de girar el nudo una vuelta entera, los números son los del comienzo.

## Signos y número de enlace

`findCrossings` ya da el signo de cada cruce. `signedCrossings` elige cuáles se muestran: en un nudo, todos, y su suma
depende de la pared; en un enlace, solo los de cuerdas distintas, y su suma es siempre el doble del número de enlace
(sumado entre todos los pares). Así las tres paredes muestran un número que no cambia. El signo depende del sentido en
que se recorre cada cuerda: por eso las flechas aparecen junto con los signos.

## Presentación de arcos

El nudo dibujado en una grilla de *n* × *n*, con un tramo horizontal por fila y uno vertical por columna, siempre por
arriba. Se arma en dos partes, y ninguna corta la cuerda:

- `gridDrawing` pasa el nudo a tramos rectos. Endereza la cuerda sacando los vértices cuyo triángulo no atraviesa nada,
  y cambia cada segmento por una escuadra, si en el triángulo del medio no hay nada. Donde el horizontal quedó por
  arriba, gira el cruce un cuarto de vuelta.
- `arcPresentation` achica la grilla: junta dos líneas unidas por un tramo cuando una puede correrse hasta la otra. Si
  se traba, parte una línea en dos y mezcla. El azar tiene semilla: el mismo nudo da siempre la misma.

La menor cantidad posible es el índice de arcos. En `tests/arc-presentation.test.js` se llega a él en todos los
alternantes (cruces + 2) y tóricos (*p* + *q*) de hasta 24 cruces del catálogo. En los tóricos más grandes puede quedar
hasta un 12 % por arriba, y en general no se sabe si es la menor: la página no lo afirma. `KnotSession` la calcula al
cargar el nudo, unos 10 ms, y hasta 80 en un tórico de 60 cruces: relajarlo no lo cambia. Mientras se desata en 4D no
se muestra, porque lo que se ve ya es otro.

## Movimientos de Reidemeister

`ReidemeisterTracker` compara los cruces de un cuadro y el siguiente. Empareja los que se corrieron poco sobre la cuerda
y mira qué sobra: un cruce con un rulo chico es un movimiento 1; dos de signo opuesto y pegados, un 2; ninguno, pero con
tres cruces que cambiaron de orden de a pares, un 3. Si la diferencia no es exactamente un movimiento, interpola las
posiciones y prueba con cada mitad. Lo que no se puede separar queda sin tipo y no se muestra: con el catálogo, uno en
mil.

En 4D pasa seguido, porque dos hebras que se atraviesan no son un movimiento, y ahí se llega a partir el cuadro 14
veces. Por eso los lados que pueden cruzarse en el camino se buscan una sola vez (`nearbySides`), y en cada mitad se
miran solo esos.

La prueba es que las cuentas cierren: los movimientos tienen que explicar todo cambio en la cantidad de cruces, y solo
el 1 puede cambiar la suma de los signos. Se sigue siempre el mismo lado de cada eje, así que dar vuelta la vista no
cuenta.

«Frenar en cada movimiento» detiene la relajación y el giro automático un segundo; lo decide `App`, porque
`KnotSession` no sabe de diagramas. Tirar de la cuerda no se frena.

## Superficie de Seifert

Está en tres módulos: `seifert-grid.js` (los cubos y tetraedros), `seifert-mesh.js` (forma, borde y emparejado) y
`seifert-surface.js` (el recorrido, y acompañar a la cuerda).

Desde cada punto del espacio la cuerda se ve con un ángulo sólido, que crece 4π al dar una vuelta alrededor de ella. Los
puntos donde vale lo mismo forman una superficie de dos caras con la cuerda como borde. No hace falta un diagrama, así
que sirve en cualquier posición y acompaña al nudo de manera continua.

- `SolidAngle` trabaja con (cos ω/2, sen ω/2), que no tiene saltos, y suma los lados multiplicando complejos.
- `seifertSurface` recorre la superficie desde la cuerda, sobre una grilla de tetraedros. Donde la cuerda atraviesa un
  tetraedro el corte queda abierto: ese es el borde, y se lleva a la cuerda. Si no queda un borde por cuerda, dos hebras
  cayeron en el mismo cubo y se repite con una grilla más fina.
- Para calcular, los lados casi alineados de la cuerda se unen: el error es mucho menor que su grosor y tarda la mitad.
- Antes del ajuste final se empareja la malla: la grilla deja triángulos dados vuelta junto a la cuerda.
- Es un generador: `KnotSurface` lo reparte entre cuadros (entre 5 y 20 ms en total). Mientras tanto, `follow` lleva la
  malla anterior con la cuerda y la ajusta a la superficie exacta, media por cuadro. Mover solo el borde dejaba el
  interior atrasado, con pliegues, y daba un salto al llegar la malla nueva. Trabaja en los ejes propios del nudo, así
  que girarlo no obliga a recalcular.
- Acompañar sirve si la cuerda se mueve poco. Al tirar con fuerza la superficie cambia de forma de golpe, y los vértices
  que quedaban atrás formaban picos. Con más de `TOO_FAR` lados por cuadro se arma una malla en el momento, solo con la
  grilla gruesa, que tarda casi lo mismo. Con menos, `mendSpikes` alisa al que se aparte demasiado de sus vecinos.
- Buscar el punto de la cuerda más cercano a cada vértice era lo que más tardaba. `RopeFinder` descarta de a ocho lados
  los que quedan lejos. En la malla de apuro no se busca hasta que `follow` lo pida, porque casi siempre se reemplaza
  antes.
- El género sale de contar vértices, lados y caras. No siempre es el mínimo: al moverse el nudo pueden aparecer agujeros
  de más. El grado del polinomio da una cota, y si coinciden, es el menor posible.

## Girar en 4D

`FourTurn` apoya el nudo sobre una esfera de cuatro dimensiones, la gira en dos planos (xw una vuelta, yw dos) y la mira
en perspectiva desde el eje w. Cada punto se apoya donde lo toca la recta que va del ojo a su lugar en pantalla: por eso
con ángulo 0 y con 2π se ve exactamente el nudo en reposo.

- El objeto de 4D es rígido; lo que se deforma es su proyección. Ahí dos hebras pueden atravesarse, y los diagramas de
  las paredes, que son de la proyección, cambian de nudo. Los datos del panel son del nudo que gira.
- La perspectiva correría al nudo hasta 0,75 radios. En cada ángulo se lo traslada para que su centro geométrico
  (`ropeCenter`: el promedio de la cuerda según su largo) no se mueva. El giro común es alrededor del mismo punto. Con
  el centro de la caja daba saltos, y no se reescala.
- La superficie de Seifert gira rígida con el nudo (`FourSurface`): queda acotada y no cambia de género.
- En la proyección la superficie se atraviesa a sí misma. `SurfaceRenderer` separa por píxel la capa de adelante, para
  que ese cruce no quede dentado.
- El nudo que se relaja (`restingKnot`) queda quieto; `KnotSession.knot` pasa a ser su proyección, con más vértices.

Se descartó la proyección estereográfica, que no deja que la cuerda se atraviese. Girando en un solo plano, los nudos
que van sobre un toro se deslizan sobre sí mismos y parecen girar en 3D; y con el eje afuera el giro es casi uno común.

## Desatar en 4D

`Untangler` agrega a cada vértice una altura en w y mueve la cuerda en cuatro dimensiones. La garantía es la de la
relajación: la franja entre dos lados también existe ahí, así que la cuerda nunca se toca. Lo que se ve es la
proyección, sin w, donde los tramos sí se atraviesan.

- Relajar sin más no alcanza: quedarse en w = 0 también es un equilibrio, y el trébol no salía de ahí. Por eso primero
  sube: cada punto va a una altura propia, por una mitad de la cuerda hacia arriba y por la otra hacia abajo. A cada
  altura quedan solo dos puntos, y nada impide que la cuerda se redondee.
- Cada cuerda va hacia el círculo de su primer armónico. Con rigidez a distancia también se abría, pero se arrugaba.
- Las cuerdas de un enlace se separan antes de bajar. Si bajaran una sobre otra, quedarían enganchadas de nuevo.
- La subida tiene un movimiento máximo mucho menor: sin él, el nudo se deshace en menos de medio segundo.
- El color va de `--height-below` a `--height-above`, y distingue más cerca de w = 0, que es donde los tramos se cruzan.
- Trabaja sobre una copia: al apagarlo vuelve el nudo como estaba. Los datos y la superficie son de lo que se ve
  (`KnotSession.studiedKnot`), porque interesa ver cómo el polinomio pasa a 1.

## Dibujar solo si algo cambió

Con el nudo quieto, dibujar lo mismo en cada cuadro gastaba batería. `App._draw` arma los datos del dibujo, y
`DrawnScene` los compara con los del último: si son iguales, ni las paredes ni el nudo se rehacen.

- Nadie tiene que avisar que algo cambió. Una opción nueva de la vista ya está en la comparación; otra cosa que
  cambie el dibujo hay que sumarla ahí.
- Lo que se modifica en el lugar no se puede comparar: `KnotSurface` cuenta los cambios de su malla (`changes`), y
  `KnotRenderer`, las veces que se perdió la placa de video (`losses`).
- `cases/idle.js`, en la skill `test-app`, comprueba que en pausa no se dibuje y que cada cambio sí.

## Los textos de las paredes

Son HTML, para que se los pueda leer sin ver el dibujo, pero van escritos sobre su pared, contra la esquina que no toca
a las otras dos. `ProjectionRoom.labelSheet` dice dónde y hacia dónde, y `Camera.flatten` lo pasa a una `matrix3d()`.

- El nudo no los tapa. Dibujarlos con WebGL pediría una textura por texto, y en esa esquina casi nunca se cruzan.
- En el piso hay dos bordes para elegir: va por el que se ve más acostado, y solo cambia si el otro lo es bastante más.
- En el celular van de frente (`mobile.css`): inclinados y tan chicos no se leerían. El código da los dos lugares.

## Girar el nudo o la vista

Girar la vista mueve la cámara: las paredes solo cambian de lado. Girar el nudo (`KnotSession.rotate`) mueve sus
vértices, y con ellos los diagramas. Es un movimiento rígido: no lo deforma ni interrumpe la relajación.

Girar solo puede ir sobre varios ejes a la vez. Son los de la escena, así que las velocidades se suman y lo que resulta
es un giro común sobre la diagonal (`rotationVector`): vuelve a su lugar en una vuelta, y a la velocidad elegida.

A los tumbos (`Tumble`), el eje también se mueve. Son tres giros a la vez, a ritmos que nunca se repiten juntos: con dos
quedaría siempre una zona sin mostrar. En unas diez vueltas, cualquier cara pasó a menos de 40° de estar de frente.

## Con el teclado

Todo lo que se hace con el puntero se puede hacer con el teclado, con el dibujo o el cuadro enfocados.

- `KeyboardControls` da a `KnotSession` lo mismo que `PointerControls`: un vértice y un destino en la pantalla, a la
  profundidad de donde se tomó la cuerda. Al perder el foco o usar el mouse, la suelta.
- `KeyboardPen` marca puntos en el cuadro y arma con ellos un trazo, que sigue el mismo camino que uno a mano alzada.
- Las indicaciones aparecen solo si se está usando el teclado.

## Temas y opciones

La barra superior tiene un botón por tema, y el panel muestra solo las opciones del elegido (`TopicTabs`). Cambiar de
tema no prende ni apaga nada. Los botones de la simulación están debajo del nudo, porque sirven con cualquiera.

Lo que depende de otra opción va en un `.dependent` dentro de su `.option`: el CSS lo muestra recién cuando está
marcada. Para agregar un tema alcanza con su botón y su `section` en `index.html`; `tests/page.test.js` comprueba que
coincidan.

Cada opción se explica en una frase; el resto va en su «Saber más», que lleva a la sección de la teoría. `ActiveLayers`
pone una etiqueta sobre el dibujo por cada cosa prendida, y tocarla la apaga. En el celular los temas van abajo, y el
panel es una hoja que se esconde con su manija o tocando el tema abierto. El nombre y las etiquetas tienen ahí su propia
franja, arriba del dibujo, y las etiquetas van en un solo renglón que se desliza.

El estado y los botones de la simulación van sobre el dibujo, en las esquinas de abajo; entre ellos el puntero llega al
lienzo. `--footer`, en `styles/stage.css`, es el alto que se les reserva para que los datos en vivo no los tapen.

`ui/settings.js` guarda en el navegador las opciones de la vista y la repulsión. Cada una se guarda recién cuando se la
cambia a mano: las que prende un recorrido no reemplazan a las elegidas. El giro en 4D y desatar no se guardan, porque
son del nudo que se está viendo. Un valor que ya no existe se ignora, y un número fuera de rango lo corrige su control.

## Bienvenida y recorridos

La primera vez, `Welcome` muestra tres indicaciones debajo del dibujo. `ui/tours.js` dice, para cada paso de un
recorrido, el nudo y las opciones que hacen falta; los textos están en `STRINGS.tours`. `TourGuide` lleva la cuenta y
`App` acomoda todo.

- Lo que un paso no nombra vuelve a su valor inicial, así que no importa qué estaba prendido.
- `TourOptions` cambia los controles sin que cuenten como elegidos a mano, y anota cómo deshacerlo.
- Al terminar, `ControlPanel.restore` vuelve a como estaba lo que cambió el recorrido: casillas, repulsión, inercia y
  pausa. Lo que se tocó a mano mientras tanto queda como se lo dejó, igual que en lo guardado. El nudo es el del
  último paso, y el giro en 4D y desatar se apagan.
- Si el nudo es el mismo, el paso siguiente conserva su forma. Elegir otro termina el recorrido.
- Un paso puede elegir también los controles deslizantes (`numbers`). Los de «¿Se puede desatar sacudiéndolo?» están
  medidos: a los 4000 pasos el círculo enredado tiene la mitad de los cruces promedio que sin ondas. Solas no terminan
  de abrirlo; con la repulsión lejana, unos 1500 pasos más alcanzan.
- `cases/tours.js`, en la skill `test-app`, comprueba que en cada paso se vea lo que dice su texto.

## Páginas sobre el simulador

El catálogo, los nudos prácticos, el juego y la teoría son páginas completas, que se pueden abrir solas. Desde la app,
`PageOverlay` las muestra en un marco dentro de una ventana, y sigue los enlaces entre ellas sin salir. Mientras tanto
la app no simula ni dibuja, así que el nudo queda como estaba. `Navigation` mantiene la dirección: `#knot-8-5`,
`#encyclopedia`, `#theory/colors`.

- Las direcciones viejas estaban en español (`#nudo-8-5`, `teoria.html#colores`), y hay enlaces compartidos con ellas.
  `ui/old-addresses.js` las traduce: las del simulador, al abrirlas, y las de páginas que ya no están, desde `404.html`.
- Los enlaces a otros sitios se abren en otra pestaña. Si un marco igual quedó en otro sitio, el navegador no deja
  leerlo: `PageOverlay` lo descarta y carga la página de nuevo.
- Abrir la ventana suma un paso al historial, y «Atrás» la cierra. Moverse adentro no suma otros.
- Volver a la dirección del nudo que ya está no lo carga de nuevo: perdería su forma.
- El tema elegido llega a las páginas abiertas con el evento `storage` (`watchTheme`).

## Nudos prácticos

`practical-knots.html` muestra nudos con puntas, de los que se atan para sujetar algo: `PracticalPage` dibuja con
`RopeRenderer` lo que simula `core/rope`. No comparte nada con `core/dynamics`. La relajación conserva el nudo pase lo
que pase; acá la gracia es que pueda soltarse, y eso depende de fuerzas, velocidad y fricción.

- `Rope` es una cadena de lados que se estira apenas y resiste doblarse. `Contacts` empuja lo que se toca, y frena lo
  que se desliza con un impulso de hasta μ · N: por eso la fricción también es estática.
- `Trial` hace la prueba: carga con la cola sostenida, la suelta, y dice qué pasó (`Outcome`). Las fuerzas cambian de a
  poco, porque un tirón de golpe suelta nudos que aguantarían.
- Con torsión (`Rope.twists`) cada lado gira sobre su eje y una hebra hace rodar a otra. Sin ella, el llano y el de la
  abuela aguantan casi con la misma fricción; con ella, el llano aguanta con bastante menos, como en los experimentos
  de Patil y otros (*Science*, 2020).
- La torsión se usa solo en las uniones. En el ballestrinque sube la fricción necesaria de 0,23 a entre 0,28 y 0,49, y
  lo aleja de la fórmula de Bayman (0,17 para ese poste).
- La resistencia a rodar (`ROLLING`) es una suposición, sin fuente. Entre 0,05 y 0,2 el llano siempre le gana al de la
  abuela. El ladrón necesita siempre más fricción que el llano, pero cuánta más depende mucho de ese valor: la página
  dice que aguanta menos, y no cuánto.
- En la vuelta de escota las dos colas salen para el mismo lado: la mano tira de más, y arrastraría todo. La parte firme
  de la segunda cuerda está fija a algo (`PracticalSetup.anchor`), y devuelve la fuerza de las otras tres puntas.
- El constrictor se prueba apretado desde las dos puntas (`PracticalSetup.tightened`). Con la mano de siempre, una carga
  grande y una cuerda áspera, la cola se sale antes de que el nudo se cierre. Acá aguanta casi como el ballestrinque:
  lo que lo hace tan difícil de desatar en la realidad no está en el modelo.
- `tests/hard-knots.test.js` comprueba con el polinomio de Jones que el constrictor sea un nudo simple bajo una
  diagonal, y que cada cuerda del doble pescador se cierre en el 5₁: torcidos para el otro lado parecen iguales, y no
  lo son.
- El Prusik se agarra y corre sin ninguna regla aparte: sin carga, una mano (`Rope.push`) lo empuja con la misma fuerza
  con que sostiene las colas. La cuerda gruesa es el poste, más fino. Se lo empuja solo hacia arriba: hacia abajo
  también corre, pero al cargarlo de nuevo resbala mucho, y con poca fricción se sale.
- El poste no tiene puntas para la simulación. En el Prusik lo cierran dos trabas (`Crossbar`), con choque y fricción
  como el poste. La mano empuja, y si contra la de arriba el nudo ya no sube, `Trial` dice que no pasa
  (`Outcome.BLOCKED`).
- Con fricción de menos de 0,13, más o menos, el Prusik resbala con cualquier carga hasta la traba de abajo
  (`Outcome.STOPPED`). `barShare` mide cuánto sostiene ella: sin fricción, todo. Con algo de fricción el valor cambia
  bastante según cómo quede cruzada: por eso la página lo da redondeado.
- La abuela ladrona es el ladrón hecho con el dibujo del de la abuela. Se suelta con cualquier fricción de las que se
  ofrecen, como dice el artículo de Patil y otros, que la da por la menos estable.
- El Zepelín son dos cuerdas simétricas respecto del centro: cada una es un nudo simple, y una es la imagen de la otra
  en el espejo. El Carrick alterna arriba y abajo en sus ocho cruces, y las partes firmes salen en diagonal: si salen
  del mismo lado es otro nudo, menos seguro. `tests/zeppelin-carrick.test.js` lo comprueba.
- El mariposa se arma como se ata el lazo: una vuelta entera entre las dos cuerdas y las puntas por el primer ojo. Para
  qué lado se retuerce y por dónde bajan las puntas no importa: siempre sale el mismo nudo, o su espejo. Con las colas
  unidas se desata, como todo lazo que se hace sin usar las puntas. Aguanta desde 0,24 de fricción, más o menos, y el
  Zepelín desde 0,1. Las dos colas salen para el mismo lado: lleva `anchor`, como la vuelta de escota.
- El ocho doble son dos hebras paralelas al camino del ocho, una sobre la otra: así entra en 306 lados, y de costado
  hacían falta 412. Aun así es el más largo, y en un equipo lento va más despacio. Empieza flojo, y al cargarlo se aleja
  del poste.
- El Klemheist usa la cuerda gruesa y las trabas del Prusik (`PracticalSetup.bars`), y se prueba igual. Lleva una vuelta
  y media, con dos hebras: con más, después de una carga grande la mano no siempre lo podía mover.
- La vuelta redonda y dos cotes, y el tensor, se atan sobre su propia cuerda firme: es el ballestrinque (`cloveAround`)
  con ella en lugar del poste. Los dos cotes necesitan más fricción que el ballestrinque común (0,34 contra 0,26); en
  la realidad es un nudo seguro, así que la página avisa que esa comparación no sirve.
- El tensor (`PracticalSetup.hitch`) se prueba como el Prusik, pero la mano lo corre sobre la cuerda firme, una vez
  hacia el poste y otra para el lado contrario. Al cargarlo, la mano lo ajusta tirando de la cola hasta que está toda la
  carga (`SNUG`): sin eso, después de correrlo queda flojo y no se vuelve a agarrar.
- El as de guía no enlaza a un nudo cerrado, porque depende de por dónde se unan las puntas: 6₃ u 8₂₀ (Wikipedia dice
  6₂, que acá sale con la cola afuera del lazo). Con la vuelta al revés salen otros, y no es un as de guía:
  `tests/practical.test.js` lo controla.
- `Tying` los ata paso a paso, sin fuerzas: la punta recorre el camino del nudo terminado (`buildPractical`) y el resto
  la sigue. Como el camino no se corta, ninguna hebra atraviesa a otra, y termina justo donde empieza `Trial`. `STOPS`
  dice dónde se detiene en cada paso: si cambia la forma de un nudo hay que revisarlo, mirando que cada texto siga
  siendo cierto. `tests/tying.test.js` comprueba los cruces de cada paso.
- La página compara nudos y no da valores de resistencia: los umbrales son aproximados. Lo que dice de cada uno, con la
  cuerda del comienzo, lo comprueba `tests/practical.test.js`.

## Trenzas

`core/knots/braid.js` tiene las reglas: el id (`braid-3-aBaB`, una letra por cruce), qué cuerdas quedan al cerrarla,
sus cruces y sus curvas. `BraidBench` es el banco de la teoría, y `braidEntry` la abre en la app como a un dibujo,
después de comprobar que la cuerda en 3D sea el mismo nudo.

- Son hasta diez cruces, los del catálogo completo: a todo nudo que sale se lo puede nombrar, o queda entre dos.
- En la figura la primera hebra es la de más afuera, y en `closedBraid` la de adentro. `braidCurves` da vuelta los
  lugares para que el nudo en 3D no sea la imagen en el espejo del dibujo: lo comprueba `tests/braid.test.js`.

## El juego

`game.html` es «Anudar o no anudar» (*To Knot or Not to Knot*, de Henrich y otros, 2010). Las reglas y la máquina están
en `core/games/knotting-game.js`, sin DOM; `GamePage` dibuja y junta los toques.

- Una posición es un número en base 3, con una cifra por cruce: sin decidir, o resuelto de una de dos maneras. `solve`
  las recorre todas desde el final (6561 con ocho cruces) y anota quién gana según quién juegue. Tarda unos 40 ms.
- Quién ganó lo dice el polinomio de Jones, que con tan pocos cruces solo es 1 en el círculo. Es el único cálculo caro:
  el diagrama con todos los cruces al revés es el espejo, y se calcula uno de los dos.
- La partida termina apenas ningún cruce que falte cambia el resultado, como en el artículo.
- La máquina no tiene reglas propias: elige entre las jugadas que ganan. Si no hay, la que deja más finales a favor. Los
  niveles solo cambian con qué frecuencia piensa (`CARE`).
- Los tableros son dibujos (`drawing.js`) hechos con el código de cada nudo, así que el final se abre en la app con su
  dirección, como cualquier dibujo.
- `tests/game.test.js` compara el resultado con los teoremas de Henrich y otros y de Johnson, y el del 8₁₈ también con
  el determinante, sin usar el polinomio de Jones.

## Página de teoría

Los temas se ven de a uno, con el índice a la izquierda; en pantallas angostas va arriba, plegado. Cada tema es una
`section`, y `TopicPager` muestra la que dice la dirección (`theory.html#colors`). El índice y los botones «Anterior»
y «Siguiente» son enlaces comunes: funcionan «Atrás» y abrir en otra pestaña. En la ventana de la app, `PageOverlay`
cambia la dirección del marco sin sumar pasos. Hasta que arranca el código, el tema lo eligen los estilos con
`:target`, para que no aparezcan todos por un momento; sin JavaScript se ven de corrido. Un tema nuevo va en su
`section` y en el índice, y no puede hablar de «la tabla de arriba» si está en otro: se enlaza.

`theory.html` lleva el texto y las fórmulas (en MathML); `src/theory.js` arma con `TheoryPage` lo que se puede calcular:
los diagramas y las tablas salen del catálogo, así que no pueden contradecir a la app. No usa la capa `app` ni WebGL.
`ColoringBench` controla la regla de los tres colores en cada cruce, sobre el mismo `DiagramSvg` del polinomio paso a
paso.

`AutomatonBench` maneja un `KnotAutomaton`: un número módulo *N* por arco, y en cada paso se corrige un solo cruce de
los que no cumplen *sale* ≡ *t* · *entra* + (1 − *t*) · *arriba* (en los de signo −, con el inverso de *t*). Con *t* =
−1 son los coloreos. En un nudo hay equilibrios con más de un número si y solo si *N* y Δ(*t*) tienen un divisor
común, y por eso se ofrece *N* = |Δ(*t*)|. Con el orden fijo, cada estado lleva siempre al mismo, y si uno se repite
es un ciclo. Al azar eso no prueba nada, así que no se avisa. Desde cualquier estado del banco se llega al equilibrio,
pero no vale en general: el trébol con *t* = −2 y *N* = 5 tiene estados sin salida. Los pasos y los ciclos dependen
del diagrama: no son invariantes. Los colores salen de una rueda (`--wheel`), porque los números también dan la
vuelta.

`ChiralityBench` muestra un trébol y su reflejo en un espejo puesto entre los dos. Así, al girarlo media vuelta sobre un
eje paralelo al espejo, la silueta es exactamente la del otro y solo cambia qué hebra pasa por arriba: se detiene ahí y
marca los cruces. Gira uno por vez, porque con los dos a media vuelta dejarían de coincidir.

`drawBraid` dibuja una trenza con la misma escritura que `closedBraid`: +*k* cruza los lugares *k* y *k* + 1, con la
hebra de la izquierda por arriba. Las puntas se unen con medias vueltas alrededor de un mismo eje, así que no agregan
cruces.

## Nudos decorativos

`decorative-knots.html` muestra cada adorno como se lo dibuja, y al soltarlo, el nudo que hay debajo. `DecorativePage`
lo relaja con `core/dynamics`, así que el nudo no puede cambiar.

- `core/knots/decorative.js` arma casi todas las formas como un `Drawing`: por eso se pueden abrir en el simulador, y
  `identify()` dice cuáles son. El nudo infinito es una trama céltica de 3 × 2. El de los enamorados no alterna: trae
  sus pasos por arriba y por abajo (`passes`).
- Los nudos chinos (`chinese-weave.js`) y el puño de mono (`monkey-fist.js`) son de varias capas y no entran en un
  dibujo: se arman en el espacio (`ROPES`). `redraw()` los dibuja para el simulador, si no pasan de 60 cruces: hoy, solo
  el trébol de cuatro hojas.
- El medallón de Isfahán (`isfahan-medallion.js`) es un dibujo de 84 cruces, más que `MAX_CROSSINGS`: se ve en la
  página,
  pero no tiene `id` ni se abre en el simulador. Lleva más lados por cuadro que los otros (`DENSE_EDGES`), porque sus
  hebras van muy juntas.
- La cuerda es más gruesa que en el simulador, y las hebras pasan más separadas (`LIFT_FACTOR`) para que no se toquen.
- Algunos tienen puntas, pero la relajación solo conoce curvas cerradas. Su cuerda ya incluye el tramo que las une;
  `TubeMesh` lo esconde (`shown`), y al soltarlos aparece de a poco.
- El Bowen usa la repulsión que alcanza más lejos, y más fuerte: con la otra se queda con los lazos apretados.
- Si un cruce cae justo en un punto del dibujo no se lo puede leer: `decorativeKnot()` prueba con otra separación.
- `ui/turn-with-pointer.js` gira y acerca el dibujo, acá y en los nudos prácticos.

## Catálogo

En la página se llama «Catálogo». El archivo, la dirección y el código conservan el nombre anterior, `encyclopedia`:
`core/knots/catalog.js` es otra cosa, los del panel.

Tiene tres categorías: los nudos de hasta diez cruces, primos y compuestos (`composite-knots.js`), los enlaces primos de
hasta nueve, más los círculos sueltos con que empiezan sus tablas (`unlinks.js`), y los tóricos de hasta sesenta cruces
(`torus-knots.js`). `core/knots/encyclopedia.js` no guarda datos calculados: solo la notación
de Conway de cada nudo o enlace, o el código de su diagrama, en el orden de las tablas de Rolfsen. Todo lo demás sale de
ahí.

- `conway()` arma la curva: ovillos racionales, reflejados y sumados. Los pocos que parten de un poliedro van como
  trenzas.
- Los de nueve y diez cruces, y los enlaces de ocho y nueve, van con un código de Dowker (`knot-table.js`).
  `diagram-code.js` busca cómo entra en el plano y ubica cada cruce, tramo y región con un círculo que toca a sus
  vecinos: el dibujo ya sale redondeado. `codedTopology()` da los cruces sin armar la curva.
- Los compuestos no están en ninguna tabla: `composite-knots.js` arma todas las sumas de primos que entran en diez
  cruces, juntando sus códigos («bca-bca»). El signo dice cuál de las dos imágenes en el espejo va. No están en
  `ENCYCLOPEDIA`, que es solo de primos y el círculo: `identify.js` ya calcula las sumas por su cuenta.
- `invariantsOf()` calcula los invariantes. `tests/encyclopedia.test.js` comprueba que no haya repetidos, y los compara
  con los determinantes, los géneros y las cantidades publicadas.
- Siete son quirales aunque su polinomio de Jones sea simétrico: van en `CHIRAL`. Al sumar otros hay que revisar los que
  den «iguales a su espejo», porque el polinomio solo no lo demuestra.
- El toro de los tóricos es más fino cuantas más vueltas dan: con uno solo para todos, las vueltas vecinas de T(2, 60)
  quedaban a medio lado, y el diagrama tenía 106 cruces.
- La página calcula cuando hace falta: los dibujos, de a poco, primero los que están a la vista, y los invariantes, al
  filtrar o agrupar por ellos, o en los ratos que quedan después de dibujar. Los que no tienen código se relajan antes
  40 pasos, con la misma relajación que la app y todos sus vértices: con la mitad es más rápido, pero a varios les
  aparecen cruces.
- `findEntry` (`core/knots/entries.js`) busca en los del panel, en el catálogo, y si no, lee el id como un dibujo o una
  trama céltica.

Para agregar uno alcanza con su código en `CODED`, si su cantidad de cruces y de cuerdas ya tiene lugar. De las tablas
publicadas se toma solo qué nudo lleva cada número; los códigos los calcula un programa propio.

## El par de Perko

En la teoría, un diagrama del 10₁₆₁ se convierte en el que las tablas tuvieron por otro nudo. `core/knots/perko-pair.js`
calcula el recorrido: relaja los dos, `core/geometry/superpose.js` gira uno sobre el otro, y va de uno a la forma común
y de ahí al otro. `ReidemeisterTracker` cuenta los movimientos. `tests/perko-pair.test.js` comprueba que en ningún
momento se toque la cuerda: si se cambian los vértices o los pasos, el recorrido es otro y puede hacerse mucho más
largo.

## Dibujar e identificar

`core/knots/drawing.js` convierte un trazo en una curva cerrada, busca los cruces y los alterna. El dibujo entero va en
su id (`drawing-<puntos>-<cruces>`), y por eso en la dirección: no se guarda nada. `entries.js` lo pasa a 3D subiendo y
bajando la cuerda en cada cruce, y comprueba que el resultado tenga los mismos polinomios que el dibujo.

`identify.js` compara los polinomios de Alexander y de Jones con los del catálogo. En un enlace, el sentido de las
cuerdas de un dibujo es casual: ahí compara los coeficientes de Jones y los números de enlace sin signo. Cada grupo de
cuerdas que no se cruza con el resto se identifica aparte.

- Hasta diez cruces, la respuesta es segura para un nudo: están todos, primos y sumas. Seis pares comparten los dos
  polinomios, y ahí se nombran los dos. Con más cruces, o en un enlace, la página dice que coinciden y que no es una
  prueba.
- Que sea un círculo es seguro hasta 24 cruces, por el resultado de Tuzun y Sikora; se aceptan 20.
- Al agregar una cuerda, los cruces que ya estaban no cambian.
- El de Jones se calcula agregando un cruce por vez y juntando los estados iguales, no recorriendo los 2ⁿ.

## Nudos célticos

`core/knots/celtic.js` arma una trama: sobre una grilla, recta o en rueda, cada lugar es un cruce, un muro parado o uno
acostado. Sigue las hebras en diagonal hasta que se cierran y da un `Drawing`, el mismo de los dibujos a mano, que
`entries.js` pasa a 3D e identifica igual. La trama entera va en su id: `celtic-<grilla>-<columnas>x<filas>-<lugares>`.

- Qué hebra va por arriba sale de la fila del lugar y no de recorrer la cuerda: por eso siempre alterna.
- `LIMITS` pone el tamaño máximo, 38 cruces. Con 40, los coeficientes de Alexander ya no entran en su módulo y el
  determinante sería falso: lo comprueba `tests/celtic.test.js`.
- `CelticEditor` es la grilla que se toca. La usan la ventana de la app (`CelticDialog`) y la teoría (`CelticBench`).
- `strand-paths.js` dibuja las cuerdas cortadas en los cruces, también las de los dibujos a mano y las del juego. Cada
  tramo es una figura rellena y no un trazo: sus dos bordes se cortan por separado, a la misma distancia de la cuerda de
  arriba, y el extremo queda paralelo a ella.

## Fijar puntos

`Relaxer.pinned` tiene los vértices que no se mueven: su velocidad se anula después de acomodarla a los topes. Achicar
un movimiento siempre cumple los topes, así que el nudo sigue intacto.

- El gesto es el de siempre, y lo decide `KnotSession`: `drop` es soltar la cuerda a propósito, y ahí fija o libera.
  `release` la suelta sin fijar nada: otro nudo, un segundo dedo, Escape.
- Cerca de un punto fijo se toma ese punto, para poder correrlo o liberarlo.
- Con alguno fijo, el nudo no se recentra: lo movería.

## La cuerda y el lugar no cambian de tamaño

Si la habitación y la cámara siguieran la forma del nudo, al tirar de él no se sabría qué está cambiando. Y si la
cuerda se estirara, tampoco. Por eso hay tres cosas fijas:

- **El lugar.** `ProjectionRoom.measure` elige el tamaño una vez, al cargar el nudo, según su forma inicial y el largo
  de su cuerda. Solo crece si el nudo pasa a ser otro que no entraría abierto (cambiar un cruce), o en 4D, donde no
  hay paredes que lo frenen. La cámara encuadra la habitación, y no el nudo.
- **Las paredes.** La cuerda no las pasa (`Relaxer.bounds`): por más que se tire, se apoya en ellas.
- **El largo.** Un resorte solo cede: tirando con fuerza la cuerda medía hasta un 40 % más. `Relaxer._holdLength`
  corrige el movimiento para que ningún lado pase de `MAX_EDGE`, y queda dentro del 2 %, o del 5 % si está tirante
  contra un punto fijo. El recorrido del par de Perko se eligió con la cuerda elástica, y la conserva.

Los tres son topes sobre el movimiento, antes del exacto, que solo achica: el nudo sigue intacto.

## Ondas

`core/dynamics/wave.js` empuja la cuerda de costado con ondas que la recorren. Cada una es una hélice alrededor del eje
de la cuerda, con una envolvente que la hace más alta en el medio, y avanza un largo de onda por período.

- La dirección «al costado» se lleva de un vértice al siguiente girándola lo menos posible, y lo que no cierra al dar la
  vuelta se reparte. Entre un paso y otro se sigue desde donde estaba, para que la onda no pegue saltos.
- La amplitud está en lados, y no en fuerza. `push` calcula cuánto empujar según el período, la inercia y lo que la
  cuerda resiste doblarse: sin eso, las ondas cortas o lentas casi no se verían.
- Más empinada que 45° no puede ser, porque el largo de la cuerda no alcanza. Más rápida que `FASTEST` tampoco: con
  período corto la onda es más baja que lo pedido. Si no, el movimiento llegaría a su tope y la cuerda se arrugaría.
- Con `only` van por una sola cuerda, la que se elija. `ViewOptions.waveRope` guarda cuál según `KnotSession.ropes`, que
  no cambia al quitar otra. A las otras las mueve la repulsión, sin tocarse. Medido en los anillos
  borromeos con inercia 0,98: se mueven al 36 % de la que lleva la onda con la repulsión pareja, y al 15 % con la
  cercana. Con la inercia de siempre, 18 % y 5 %. Al apagar las ondas todo se frena.
- El empujón al azar (`Relaxer.shake`) queda solo para separar cuerdas sueltas.

## Gravedad y piso

`Relaxer.gravity` empuja hacia abajo y `Relaxer.floor` es la altura del piso, la pared de abajo. El roce frena lo que se
apoya: sin él la cuerda no termina de quedarse quieta.

- Si el piso baja porque la habitación creció, el nudo baja con él, salvo que tenga puntos fijos: un clavo no baja.
- Con piso, el nudo se recentra solo de costado, y gira alrededor de su centro.
- Al apagar la gravedad, al soltar la cuerda o al liberar el último punto fijo, vuelve al centro de a poco
  (`Relaxation.gliding`), también en pausa.
- En 4D no hay piso: el giro es alrededor del origen. Al volver, cae de nuevo.

## Cambiar un cruce

Es lo único que la atraviesa, además de abrir un cruce. `changeCrossing` mueve los vértices solo en la dirección en que
se mira la pared:
el dibujo no cambia, y alcanza con buscar de nuevo los cruces para comprobar que se dio vuelta ese y ningún otro.

- Las alturas de todos los cruces se resuelven a la vez, cuidando los demás. Una loma fija alrededor del cruce fallaba
  en uno de cada tres, porque se llevaba por delante a otra hebra.
- Si no hay lugar, no se hace, y la app lo dice. Con la cuerda acomodada pasa en pocos cruces.
- `CrossingChange` es el modo que muestra a la hebra pasando. Al terminar, `KnotSession` sigue con otro nudo.
- `redraw` dibuja el nudo nuevo en el plano: así tiene nombre, si se lo reconoce, y una dirección para compartirlo.
  Recién cambiado puede tener más cruces de los que cubre la tabla: `identifyAgain` lo vuelve a mirar cuando le quedan
  menos.
- `entry.changes` dice de qué nudo salió: «Reiniciar» vuelve a ese.

### Abrir un cruce

`joinCrossing` corta las dos hebras y une cada punta con una de la otra. `Turn` dice hacia dónde dobla la de arriba: no
depende del sentido en que se recorra la cuerda, así que las dos maneras son siempre las mismas en la pared.

- Primero acerca las hebras con las mismas cuentas que el cambio de cruce (`shiftsFor`), y aparta un poco las dos
  uniones. El dibujo tiene que ser el de antes sin ese cruce: se comparan los lados que se cruzan.
- Si en el lado que se corta hay otro cruce, agrega dos vértices a cada costado del que se abre. Sin eso fallaba en uno
  de cada cinco; así, en uno de cada quince.
- `CrossingChange` muestra a las hebras acercándose, todavía con las cuerdas de antes. Recién al terminar,
  `joinedKnot` arma el nudo nuevo, con sus puntos fijos.
- Una cuerda que se parte le deja su color a una de las dos partes. Si quedaron sueltas, se separan con `LOOSENING`.
- En el desafío de desanudar no vale: `Progress.JOINED`.

### Quitar una cuerda

`KnotSession.removeRope` sigue con las demás cuerdas donde estaban, y `redraw` dice qué enlace queda, igual que al
cambiar un cruce. `session.ropes` recuerda cuál era cada una, para que no cambie de color.

- A mano se dibuja con hasta `HAND_CROSSINGS`, pero lo que sale de un nudo armado puede tener hasta `MAX_CROSSINGS`:
  T(7, 7) sin una cuerda es T(6, 6), que no se dibuja con menos de 30.
- Que sus polinomios sean los de cuerdas sueltas no las separa: con la repulsión cercana, la cadena brunniana queda
  trabada. Por eso, mientras quedan piezas así, se relaja con `LOOSENING`. Termina cuando ya no se cruzan, o a los
  `LOOSENING_STEPS`. Los pasos siguen siendo los de siempre: ninguna cuerda atraviesa a otra.
- Los colores solos no alcanzan para distinguirlas: al señalar un botón, las otras cuerdas se apagan.
- `brunnianChain` arma la cadena del catálogo. No está en las tablas, así que no tiene símbolo.

### El desafío de desanudar

`core/games/unknotting.js` tiene los niveles, con su número de desanudado, y dice cómo va cada intento. `UnknottingCard`
es el cartel. No lleva la cuenta: sale de `entry.changes`, así «Reiniciar» también empieza el nivel de nuevo.

- Un nivel se muestra como un paso de un recorrido, y al terminar las opciones vuelven igual. Uno cierra al otro.
- El mínimo recién se dice al alcanzarlo. En el navegador quedan los niveles resueltos con el mínimo.
- Para sumar un nivel hace falta saber su mínimo: si es 1, alcanza con que la prueba llegue; si no, hay que tener con
  qué respaldarlo, como la fórmula de los tóricos.

## Datos en vivo

`LivePanel` es un cuadro que flota sobre el dibujo, para lo que cambia mientras el nudo se mueve. Se ubica en una parte
del lugar libre, de 0 a 1, así que al cambiar el tamaño de la ventana sigue adentro. Con poco lugar arranca plegado.
Quien quiera mostrar algo lo agrega a su cuerpo (`ElementId.LIVE_BODY`); por ahora hay dos gráficos, y con una
cinta, dos más.

`LiveSamples` decide en cada cuadro si toca tomar otra muestra, y se la pasa al panel. Con la ventana plegada o
cerrada toma solo la primera, que dice dónde empezó: en un celular, contar siempre se llevaba varios milisegundos por
cuadro. Los cruces y el enroscamiento salen de una sola cuenta (`AreaCount`), sobre una copia de la cuerda y con un
tope de tiempo por cuadro: con 900 vértices lleva unos 10 ms, y de una vez se notaría como un tirón.

`ShapeCharts` muestra dos medidas de la cuerda mientras se relaja. Cada una va en su gráfico, con su mínimo como piso.

- `averageCrossings` es exacta: suma, por cada par de lados, el área de las direcciones desde las que se cruzan. Con 180
  vértices lleva menos de un milisegundo, y se toma una muestra cada 100 ms.
- El mínimo de cruces sale de la tabla (`minimumCrossings`). Si no se sabe qué nudo es, no se dice.
- El de las vueltas es 2 si el nudo no es un círculo (Fáry–Milnor), y si no, una por cuerda.
- En 4D y al desatar no se toman muestras: ahí la forma cambia por otra cosa.

`TwistCharts` muestra el enroscamiento de la cuerda y la torsión de la cinta, sumando las cuerdas.

- `writhes` es la misma cuenta que `averageCrossings`, con el signo de cada cruce y sin los que hay entre dos cuerdas.
- La suma con lo que mide `RibbonMesh.twists` se aparta unas centésimas de su valor justo, porque una se mide sobre la
  curva suavizada y la otra sobre los lados. Con la cuerda muy doblada es más, pero menos de media vuelta. `splitTwist`
  toma el valor justo y le da la diferencia a la torsión.
- Si la suma cambia, es otra cinta: los gráficos empiezan de nuevo.

## Diagnóstico

Es otro `LivePanel`, para cuando algo se ve mal: se prende desde la ayuda. `Diagnostics` anota en cada cuadro, aunque la
ventana esté cerrada: cuando se ve una falla, ya pasó.

- `measureStrain` y `anomaliesOf` (`core/dynamics/strain.js`) miden la cuerda y dicen qué es un problema. Los límites
  están por encima de lo que se ve al tirar con fuerza de cualquier nudo del catálogo.
- Lo anotado va en tramos de 120 cuadros. Cada uno empieza con el estado completo de la relajación (`Relaxation.save`) y
  sigue con dónde estaba la mano en cada cuadro. Quedan los últimos cinco, y los que rodean a cada problema.
- El informe es un JSON que se explica solo (`about`, `legend`). «Copiar resumen» da lo mismo sin las posiciones: sirve
  para un mensaje, pero no para repetir la falla.
- `node tools/diagnose.mjs informe.json` lo muestra y repite cada tramo con el código de hoy. Da exactamente lo mismo,
  salvo que se haya girado el nudo, que no se anota, o que se estuvieran separando cuerdas sueltas, que lleva azar. Para
  investigar, `replay` avisa en cada cuadro y da la `Relaxation`.
- Cada cuadro anota también en qué se fue el tiempo (`FrameTimes`): simular, armar las paredes, preparar el dibujo y lo
  demás. La placa de video trabaja aparte, y ahí no se la mide.
- Lo que cambie cómo se mueve la cuerda tiene que estar en `KnotSession.setup` o en `Relaxer.save`: si no, el informe no
  repite lo mismo.

## Prueba de rendimiento

Corre las mismas escenas (`SCENES`, en `app/benchmark.js`) en cualquier equipo, con las mismas opciones y el mismo
tiempo, y arma un informe para mandar. Usa la app de verdad: `App` pone cada escena y le cuenta a `Benchmark` cómo fue
cada cuadro.

- Mientras corre, la ventana es modal: nadie puede tocar nada. `App` aparta el nudo (`KnotSession.setAside`), las
  opciones, la cámara, los gráficos y el diagnóstico, y al final los devuelve como estaban.
- La primera escena no hace nada: dice a cuántos cuadros por segundo va la pantalla, que es contra lo que se compara.
- La placa se mide en unos cuadros aparte, al final de cada escena, leyendo un píxel (`KnotRenderer.finish`): eso
  obliga a esperarla, y hace más lento el cuadro.
- `limit` dice qué le quita fluidez: la parte que más tarda, si ocupa al menos medio cuadro. Si no, es algo de afuera,
  como el ahorro de energía. `pace` dice por qué el nudo no va a su velocidad, que es otro problema: puede ir fluido y
  lento.
- La placa se mide también con un cuarto de los píxeles (`gpuQuarter`): si tarda casi lo mismo, bajar la resolución no
  sirve.
- Va como con los datos en vivo plegados, que es como arrancan en un celular.
- El tamaño del lienzo es el de cada pantalla, y va en el informe: con más píxeles, la placa trabaja más.
- Las cuatro últimas escenas repiten otras con la relajación en otro hilo, que es como va casi siempre. Las demás la
  hacen en la página, como al girar solo.
- La espera a la placa (`gpu`) incluye lo que cuesta medirla: con la pantalla quieta también da unos 12 ms.
- Se probó dibujar con menos píxeles al moverse, y se sacó. En un celular lento, con el 58 % menos el trébol pasaba
  de 45 a 52 cuadros por segundo, y el T(7,10) casi no ganaba.
- Si se cambia una escena, una duración o una opción inicial que influya, subir `BENCHMARK_VERSION`: los informes de
  versiones distintas no se comparan.

## La cuerda a la vista

El tubo sale de `TubeMesh`. Las cuentas, las varillas y los puntos fijos son formas de revolución repetidas
(`knot-pieces.js`) y usan el mismo sombreado (`PieceRenderer`).

- `KnotStyle.scale` colorea según un valor por vértice, de −1 a 1. Lo usan la altura en 4D y la curvatura; al desatar en
  4D gana la altura.
- La escala de la curvatura es fija, la misma en todos los nudos: si dependiera del máximo de cada uno, cambiaría de
  color toda la cuerda al acomodarse una sola punta.
- Las paredes no se colorean por curvatura: la del diagrama no es la de la cuerda.
- Las flechas van en el sentido de los vértices, el mismo con que se calculan los signos de los cruces.
- `render/paint.js` arma lo que se ve pintado: triángulos apoyados en la superficie, cortados en los mismos anillos que
  la malla. `TubeMesh.on` dice dónde queda cada punto. Una cinta tiene caras fijas, y la flecha va en todas; el tubo es
  igual de todos lados, así que va en el que mira a la cámara. Las cuentas no tienen dónde: ahí son conos.
- Una cinta torcida se dibuja con triángulos que se apartan de su forma justa y taparían lo pintado a rayas. Por eso el
  sombreado lo compara como si estuviera un poco más cerca del ojo (`PAINT_FORWARD`), sin moverlo de lugar.
- La forma (`RopeShape`: tubo, cuentas o cinta) y el color (`RopeColoring`) se eligen por separado, y lo demás sirve con
  las tres: opacidad, flechas, canica y viaje. El ancho de la cinta es otra opción que el grosor: con el del tubo sería
  un hilo.
- La cuerda translúcida se dibuja después de lo que lleva adentro o detrás. Van solo las caras que miran al ojo, y los
  tramos entre anillos, del más lejano al más cercano (`TubeMesh.farthestFirst`): cada hebra tapa lo que tiene detrás en
  la medida elegida, sin importar cuántas se encimen. Al final se guarda su profundidad, para las flechas y la
  superficie de Seifert, que por eso no se ve a través de la cuerda.
- Las cuentas se ordenan de a una (`farthestPieces`). Las varillas van siempre opacas: son otra forma y se dibujan
  juntas, así que no se las podría intercalar. Se ven como el hilo de unas cuentas de vidrio.
- `marble.js` lleva la canica por el medio del tubo, por una cara de la cinta o de una cuenta a otra. Adentro de un tubo
  opaco no se mueve, salvo que se viaje con ella: obligaría a dibujar siempre algo que no se ve (`showsMarble`).

## Cinta

`render/ribbon-mesh.js` es la malla del tubo con otra sección (`Section`): un rectángulo, o una cruz. El ancho de la
cinta es también el diámetro que respeta la relajación, así que dos tramos no se atraviesan.

- Tiene que quedar pegada a la cuerda. En cada cuadro se busca el giro del nudo entero (`bestTurn`), y después el ángulo
  que más se parece al cuadro anterior. Si se orientara de nuevo cada vez, rodaría sobre sí misma.
- De un anillo al siguiente, la normal va con el giro más corto entre las tangentes (`carry`, en `tube-mesh.js`).
  Proyectarla no alcanza: el resultado dependería un poco de por qué eje se empieza, que cambia al girar el nudo. La
  cinta se correría de golpe, y viajando con la canica se nota.
- `twists` sigue sin saltos lo que se tuerce para cerrar. Así se conserva el número de enlace de los bordes: al
  desenredarse el círculo, lo que se pierde de enroscamiento aparece como torsión. Entre las cuentas que cierran, que
  difieren en vueltas enteras, se elige la que corresponde a lo que cambió el enroscamiento desde el cuadro anterior.
  Ese cambio es el área que barre en la esfera la dirección de los lados (`writheChanges`, teorema de Fuller), y no hace
  falta mirar pares. Si un lado giró más de 60° en un cuadro, se cuenta entero.
  Elegir la más parecida a la de antes no alcanza: con ondas fuertes cambia más de media vuelta por cuadro.
- Donde la cuerda se atraviesa, el enroscamiento salta 2 y la cinta no se tuerce. Solo puede pasar en 4D o al cambiar
  un cruce: ahí la app prende `passing`, y ese salto se descuenta.
- Al prenderla o cambiar los medios giros se cuenta desde lo menos torcida que puede estar, y queda lo más acostada
  posible sobre el plano de su cuerda.
- `RibbonMesh.above` da un punto sobre una cara, y a la vuelta siguiente sigue por donde continúe. Con eso
  `render/marble.js` ubica la canica y su estela. Hay una por cuerda, y ruedan aunque la relajación esté en pausa.
- La estela es opcional. Con una sola cara mide una vuelta más un tramo en que se desvanece, para que se vea del otro
  lado de donde va la canica. Con dos caras, una vuelta como mucho: si no, se pisaría.
- `render/ride-camera.js` viaja detrás de la canica; `render/camera.js` es lo que comparte con la cámara de siempre. Va
  a menos de un ancho de su cuerda, donde no llega ninguna otra hebra. Mira a un punto de más adelante y gira de a poco,
  para no sacudirse. `App` le da a la canica menos velocidad durante el viaje (`RIDE_PACE`): si no, las curvas marean.
- La vista persigue su objetivo suponiendo que se mueve parejo durante el cuadro (`chase`). Si se supusiera que salta al
  final, lo que falta alcanzar dependería de lo que dura cada uno, y con cuadros desparejos temblaría. Los sacudones al
  paso de una onda son de la cuerda.
- `distance` va del ojo a la canica, contando la altura a la que pasa: por eso no cambia con el ancho de la cinta. Desde
  el ancho inicial, la canica tampoco crece (`roomFor`): si no, ensanchar la cinta la acercaría igual. El control del
  panel y el zoom mueven lo mismo (`onZoom`).
- `lookAhead` es cuánto más adelante de la canica mira. Al acercarse a 0 también se acorta la demora con que gira: sin
  eso, en las curvas la canica se correría del centro. El rumbo (`_course`) no depende de esto, porque de él sale la
  altura sobre las cuentas. Desde la canica misma no hay hacia dónde mirarla: ahí mira al menos un poco adelante.
- Por adentro de la cuerda va por el medio, y no gira sobre sí misma: lleva su «arriba» de un cuadro al otro. La pared
  se dibuja al final (`_drawInnerWall`), con las caras que miran hacia adentro: es una sola capa, y tiñe todo lo demás.
- Por las cuentas va por encima, y tampoco gira sobre sí misma. No tienen malla propia: se usa la curva de `TubeMesh`.
- La cámara se ubica sobre la malla del mismo cuadro. Por eso `KnotRenderer.prepare` la pone al día antes de dibujar.
- El viaje no se guarda para la próxima vez, y se termina al cargar otro nudo: lo primero es verlo entero.
- La exportación usa los mismos `twists`: sale la cinta que se ve. Con medios giros impares, el último anillo se une con
  el primero dado vuelta.

## Exportar

`render/solid.js` arma la cuerda como sólido, con la misma malla del dibujo pero sin la costura de cada cuerda, en
milímetros. `solid-files.js` lo escribe: STL binario, con la z para arriba como las impresoras, y OBJ, con la y para
arriba. Se exporta lo que se ve, también en 4D. Si dos hebras se superponen, el archivo tiene las dos enteras: las une
el programa que lo abre.

## Estilos

Una hoja por parte de la página: `main.css` (colores y lo básico), `topbar.css`, `stage.css`, `panel.css` (con los
controles), `dialogs.css` (con las figuras), `overlay.css`, `live.css` y `mobile.css`. El simulador las carga todas; las
demás páginas, solo `main`, `panel`, `dialogs` y `mobile`, y después la propia.

- El orden importa: con la misma precisión gana la última regla. `mobile.css` va al final porque corrige a las demás.
- Lo que usan todas las páginas va en una de esas cuatro.

## Velocidad

Todo va a la misma velocidad en cualquier monitor. Los «pasos por cuadro» y las fracciones «por cuadro» son por cada
1/60 s (`core/pace.js`), y `App` calcula cuánto vale el cuadro de verdad.

- `Pacer` reparte cantidades enteras: a 144 Hz, 6 pasos por cuadro son 2 o 3. `approach` compone fracciones: volver al
  centro en dos medios cuadros es lo mismo que en uno.
- Una máquina lenta da más pasos por cuadro, hasta los de `MAX_FRAMES`, y siempre dentro del tiempo que les da
  `SimulationBudget`. Si no alcanza, el nudo va más despacio.
- Ese tiempo es de 9 ms, para dibujar a 60 cuadros por segundo. Si igual no llega, y sobra lugar en cada cuadro, prueba
  con más. Si los cuadros se alargan, lo deshace: que sobre no es seguro, porque el navegador trabaja en lo suyo.
- El informe de diagnóstico anota cuánto valió cada cuadro (`frames`): sin eso no se podría repetir igual.

## Otro hilo

La cuerda se relaja en un Web Worker, y la página solo dibuja. En un celular lento es la diferencia entre la mitad de la
velocidad y casi toda.

- `RemoteRelaxation` está del lado de la página, `relaxation-worker.js` del otro, y `SteadyRelaxation` es la que
  avanza, con su propio reloj. Usan la misma `Relaxation` que la página.
- Llega el estado completo (`Relaxation.progress`), así que la página puede seguir desde ahí en cualquier momento. Lo
  hace ante cualquier cambio de opciones: todo lo que toque la relajación desde afuera tiene que cambiar
  `Relaxation.revision`. Si no, el otro hilo seguiría como si nada, y el cambio se perdería.
- La mano es la excepción: tirar, soltar y fijar puntos van con cada pedido (`Relaxation.hand`), y la respuesta ya los
  tiene aplicados. Mientras tanto `pins` y `grabbedVertex` dicen lo que se pidió, y `applied`, lo que rige.
- El informe de diagnóstico anota lo que rige, y en qué paso empezó (`touchedAt`). Con eso se repite igual, porque los
  dos hilos dan los mismos pasos desde el mismo estado.
- Van en la página: girar solo, frenar en cada movimiento de Reidemeister, los números en equilibrio, separar cuerdas
  sueltas, 4D y los cambios de cruce.
- Si el navegador no lo permite, todo va en la página. En las pruebas de Chrome también, salvo en el caso `thread`.

## Tema

`styles/main.css` define cada color una vez, con `light-dark()`. `readTheme` los resuelve para WebGL y las miniaturas,
y se vuelve a leer cuando cambia el tema elegido o el del sistema.

## Idiomas

Cada idioma tiene sus tres páginas completas: las de español en la raíz y las de inglés en `en/`, con los mismos
nombres, ids y secciones. Así cada una tiene su dirección, se lee sin esperar al código y los enlaces entre
ellas son iguales.

- `pageLanguage` lee el `lang` de la página, y `ui/strings.js` elige con él entre `strings-es.js` y `strings-en.js`. Lo
  que comparten está en `string-parts.js`.
- Las páginas en español pasan al inglés antes de dibujarse si se lo eligió, o si no se eligió nada y el navegador está
  en otro idioma. Las de inglés no redirigen: quien recibe un enlace a ellas las ve así.
- Los enlaces de idioma son los que llevan `hreflang`: guardan la elección y conservan el nudo de la dirección.

Un cambio en una página o en un texto se hace en los dos idiomas. `tests/language.test.js` comprueba que tengan la misma
estructura, no que digan lo mismo. Para sumar otro idioma hacen falta su carpeta, sus textos y su valor en `Language`, y
que las páginas en español sepan cuándo pasar a él.

## Instalar y usar sin conexión

La página se instala como app desde el navegador: hay un `manifest.webmanifest` por idioma, y `ui/install.js` lo ofrece
en la ayuda. En iPhone no puede haber un botón, así que ahí se explica cómo.

- Los dos manifiestos empiezan en la página en español, que pasa sola al idioma elegido: así son la misma app.
- `sw.js` pide todo a la red y usa la copia guardada solo si falla. Servir primero la copia abriría más rápido, pero sin
  compilación habría que cambiar un número de versión en cada commit, y olvidarlo dejaría a todos en la versión vieja.
- La copia se renueva entera cada vez que se abre la app, o no se renueva: los módulos de dos versiones no se mezclan.
- Se registra solo con https. Al desarrollar, lo que se ve es siempre lo del disco.
- Los PNG de `icons/` salen de `icon.svg`. `512-maskable` y `apple-180` llevan el fondo de `--stage` y margen,
  porque el celular les recorta los bordes: el dibujo ocupa el 62 % y el 76 %.

Al sumar o quitar un archivo de la app hay que actualizar `FILES` en `sw.js`: lo comprueba `tests/offline.test.js`.

## Abrir rápido

Medido en la primera visita, con la red y el procesador de un celular: importa cuántas veces se espera a la red, y qué
se
calcula antes del primer dibujo.

- Las páginas del simulador y las del catálogo piden de entrada todos sus módulos (`modulepreload`). Sin eso, el
  navegador los descubre
  en seis tandas, leyendo los `import`. La lista la escribe `npm run preload`.
- Lo que hace falta recién al abrir una ventana se arma ahí. Reconocer un nudo compara con toda la tabla, y armarla
  lleva
  más de un segundo en un celular lento: `CelticDialog` crea su editor la primera vez que se abre.

## Agregar un nudo

1. Una entrada en `core/knots/catalog.js`, con su polinomio publicado.
2. Su nombre y su nota en `ui/strings-es.js` y `ui/strings-en.js`.

Las pruebas recorren el catálogo: comprueban el polinomio, la relajación, los tirones y que tenga texto.

## Límites conocidos

- La repulsión compara todos los pares de vértices: el costo crece con el cuadrado del largo. Alcanza para los 100 a
  200 vértices del catálogo (0,2 ms por paso en una computadora de escritorio). Desde 400 vértices, como en un dibujo de
  muchos cruces o una trama céltica grande, las partes lejanas se calculan de a cuatro vértices: la fuerza se aparta
  entre 1 y 4 %. La trama más grande que deja armar el editor tiene 612 vértices, y un paso le lleva 0,9 ms; un
  tórico de 60 cruces, 920, y de 1 a 4 ms. Si no
  alcanza el tiempo, se dan menos pasos por cuadro.
- Los apoyos se buscan en una lista de lados cercanos, que se rehace cuando algún vértice se movió un cuarto de lado
  (`Relaxer._listPairs`). Da exactamente lo mismo que mirar todos los pares.
- Los cruces promedio y el enroscamiento también miran todos los pares, y no se aproximan (`seenAreas`): con 612
  vértices
  son 3 ms por muestra, repartidos entre cuadros. Se toman diez por segundo.
- Con inercia de menos de 0,5 la cuerda puede vibrar sin acomodarse: su control no baja de ahí. Con 0,98 el círculo
  enredado se desenreda en unos 3700 pasos, y no en 18 000. Agitarlo no lo ayuda: con mucha fuerza casi nunca llega.
- La repulsión pareja agrupa las partes lejanas de una misma cuerda, como las otras dos, pero no las de cuerdas
  distintas:
  entre ellas saltea las que no llegan al alcance.
- Con repulsión lejana algunos nudos siguen moviéndose muy despacio sin llegar a acomodarse.
