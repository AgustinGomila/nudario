# Nudario

<a href="README.en.md" hreflang="en"><img alt="Read in English" height="20" src="docs/flags/gb.svg"
title="Read in English"></a>

Nudos matemáticos en 3D, en el navegador: elegí uno, miralo relajarse y tirá de la cuerda con el mouse. La cuerda nunca
se atraviesa a sí misma, así que siempre es el mismo nudo, y el polinomio de Alexander lo comprueba en vivo.

**[Abrir Nudario en el navegador](https://agustingomila.github.io/nudario/)**, sin instalar nada.

JavaScript con ES Modules y WebGL2. Sin dependencias ni compilación.

## Uso

```bash
npm start          # http://localhost:8080 (otro puerto: npm start 3000)
npm test           # pruebas, con el corredor de Node (22 o posterior)
```

Hace falta un navegador con WebGL2 de 2024 en adelante: Chrome o Edge 123, Firefox 125, Safari 17.5.

| Acción             | Cómo                       |
|--------------------|----------------------------|
| Tirar de la cuerda | Arrastrarla                |
| Girar la vista     | Arrastrar el fondo         |
| Girar el nudo      | <kbd>Alt</kbd> y arrastrar |
| Acercar            | Rueda, o dos dedos         |
| Pausar o relajar   | <kbd>Espacio</kbd>         |
| Reiniciar el nudo  | <kbd>R</kbd>               |
| Recentrar          | <kbd>C</kbd>               |

También se puede tirar de la cuerda, girar y dibujar solo con el teclado: las teclas están en «Ayuda».

## En el celular

Se puede instalar desde [la página](https://agustingomila.github.io/nudario/): queda con su ícono, se abre a pantalla
completa y funciona sin conexión.

- **Android**, con Chrome: «Ayuda» → «Instalar», o el menú del navegador → «Agregar a la pantalla principal».
- **iPhone y iPad**: Compartir → «Agregar a inicio».

## Qué trae

- Doce nudos y enlaces, todos armados con curvas propias: del trébol a los anillos borromeos y una cadena de cuatro
  cuerdas, más un círculo enredado que parece un nudo y no lo es.
- Relajación con tres repulsiones: *cercana*, que da formas compactas; *lejana*, que ayuda a desenredar, y *pareja*,
  que deja a las cuerdas de un enlace a distancias parecidas. Se
  puede cambiar su intensidad y la inercia de la cuerda, y también hacer
  viajar ondas por ella.
- Tres paredes detrás del nudo, una por eje, con el diagrama plano que se ve desde cada una y su cantidad de cruces.
  Se elige la opacidad de las paredes, y si los diagramas van de un solo color.
- Cambiar cruces en las paredes: la hebra atraviesa a la otra, y la app dice qué nudo queda.
- Abrir cruces: las dos hebras se cortan y se unen entre sí, doblando a la izquierda o a la derecha.
- Fijar puntos: la cuerda queda clavada donde se la suelta, para abrir un nudo de a poco.
- Gravedad: el nudo cae al piso y se aplasta, o cuelga de los puntos fijos.
- Quitar una cuerda de un enlace, y ver si las demás se sueltan, como en los anillos borromeos.
- Un desafío: desanudar diez nudos con la menor cantidad de cambios.
- Un gráfico en vivo de cómo se acomoda: los cruces promedio y la curvatura total, con su mínimo teórico.
- La cuerda como una cinta, con los medios giros que uno elija: con una cantidad impar es una banda de Möbius.
  Una canica la recorre y deja su estela, para ver que tiene una sola cara.
- La cuerda como un tubo, como cuentas y varillas o como cinta, con opacidad regulable. Una canica la recorre, y se
  puede viajar con ella y ver el nudo desde ahí.
- Cuánto se enrosca la cuerda y cuánto se tuerce la cinta, en vivo: lo que pierde una lo gana la otra.
- La cuerda coloreada según cuánto se dobla, y con flechas que muestran su orientación.
- Coloreo de los diagramas con tres colores, para ver por qué el trébol no se deshace.
- Números en equilibrio en los diagramas, que siguen al nudo mientras se mueve. Si se cambia un cruce, un autómata busca
  otro equilibrio a la vista.
- Signos de los cruces y número de enlace, con la suma que se ve desde cada pared.
- Movimientos de Reidemeister, marcados en las paredes en el momento en que ocurren.
- Superficie de Seifert translúcida, con opacidad regulable y su género: sigue al nudo mientras se mueve.
- Giro en cuatro dimensiones, visto en proyección, con sus diagramas y su superficie.
- Desatar en cuatro dimensiones: ahí todo nudo se deshace sin cortar la cuerda, y el color muestra la altura en la
  cuarta.
- Giro del nudo sobre el eje que se elija, o sobre varios a la vez, y a los tumbos para verlo de todos lados. Los dos
  giros tienen velocidad regulable.
- El polinomio de Alexander paso a paso: arcos, una ecuación por cruce, matriz y determinante, sobre el nudo tal como
  está.
- Presentación de arcos del nudo que se ve: el mismo nudo en una grilla, con tramos horizontales y verticales, y los
  verticales siempre por arriba.
- Un catálogo con los nudos de hasta diez cruces, primos y compuestos, los enlaces primos de hasta nueve y los tóricos
  de hasta sesenta.
  Se filtran por primos, alternancia, tricolorabilidad, quiralidad y otros invariantes, y se agrupan por ellos. Cada uno
  se abre en 3D.
- Dibujar un nudo a mano: la página dice cuál es, lo muestra en 3D y se puede compartir con su dirección.
- Armar nudos célticos en una grilla regular o circular, cambiando cruces por muros. También dice qué nudo son, los
  muestra en 3D y se comparten con su dirección.
- Exportar el nudo como se ve, a STL para imprimirlo en 3D o a OBJ para otro programa, con sus medidas en milímetros.
- Recorridos de pocos pasos para empezar, como «¿Por qué el trébol no se desata?».
- Nudos prácticos, con puntas y fricción: el llano, el de la abuela, el ladrón, la abuela ladrona, la vuelta de
  escota, el doble pescador, el nudo de Zepelín, el mariposa, el Carrick, el ballestrinque, la presilla de alondra, el
  constrictor,
  dos vueltas a un poste, la vuelta redonda y dos cotes, el lazo corredizo, el as de guía, el
  ocho doble, el nudo simple, el ocho, el Prusik, el Klemheist y el tensor. Se los ata paso a paso, se los carga, se
  suelta la cola y se ve cuál aguanta y cuál se corre. Es
  un modelo para entenderlos y compararlos, no para confiarle una carga.
- Nudos decorativos: la triqueta, el nudo de Salomón, el nudo infinito, el valknut, el de Stafford, el de Saboya, el
  Bowen, el medallón de una caja persa de 1200, dos nudos chinos, la cabeza de turco, el puño de mono y el de los
  enamorados, con su historia. Al soltarlos se acomodan, y se ve qué nudo había debajo.
- «Anudar o no anudar» (*To Knot or Not to Knot*), un juego contra la máquina o entre dos personas en el mismo equipo:
  por turnos se decide qué hebra pasa por arriba en cada cruce; uno quiere un nudo, y el otro, que se desate.
- Una página de teoría, con diagramas para colorear a mano, los autómatas de nudos de Kauffman, un trébol y su imagen en
  el espejo para girarlos y
  compararlos, el par de Perko para ver que son el mismo nudo, trenzas para armar y cerrar en un nudo, una grilla de
  nudos célticos y tablas calculadas en el momento.
- Polinomio de Alexander y determinante, calculados desde la posición actual de la cuerda.

En español e inglés: la primera vez sigue al navegador, y se cambia en la barra de arriba. Tema claro y oscuro: sigue al
sistema, o se elige en la misma barra. Las opciones del panel quedan guardadas en el navegador para la próxima vez.

## Estructura

```
src/
  core/        Matemática pura, sin navegador
    geometry/  Curvas y distancia entre segmentos
    knots/     Nudo, generadores, catálogo; dibujos a mano, nudos célticos e identificación
    topology/  Cruces, diagramas, coloreos, número de enlace, polinomios de Alexander y de Jones,
                 movimientos de Reidemeister, superficie de Seifert, presentación de arcos
    dynamics/  Relajación que conserva el nudo, y desatado en 4D
    rope/      Nudos prácticos: cuerda abierta con tensión, torsión y fricción
    games/     «Anudar o no anudar»: reglas, ganador y jugadas de la máquina
  render/      Cámara, tubo, paredes con diagramas, WebGL2, miniaturas, archivos STL y OBJ
  ui/          Barra de temas, panel, ventanas, recorridos, páginas de teoría, catálogo, nudos prácticos,
                 decorativos y juego, textos por idioma y tema
  app/         Sesión, puntero, dirección de la página y bucle de cuadros
en/            Las cinco páginas en inglés; las de español están en la raíz
icons/         Los íconos de la app instalada
sw.js          La copia para abrirla sin conexión
tests/         Pruebas de cada capa y de la arquitectura
tools/         Servidor de desarrollo, lista de módulos de la página, lector de JSDoc para las pruebas y de informes
               de diagnóstico
```

Además de `npm test`, hay pruebas que abren la app en Chrome y comparan contra otra revisión, con capturas:
`node .claude/skills/test-app/run.mjs`. Están explicadas en [su guía](.claude/skills/test-app/SKILL.md).

El diseño y sus porqués están en [docs/architecture.md](docs/architecture.md).

## Licencia

[MIT](LICENSE).
