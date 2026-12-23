# Nudario

Nudos matemáticos en 3D, en el navegador: elegí uno, miralo relajarse y tirá de la cuerda con el mouse. La cuerda nunca
se atraviesa a sí misma, así que siempre es el mismo nudo, y el polinomio de Alexander lo comprueba en vivo.

JavaScript con ES Modules y WebGL2. Sin dependencias ni compilación.

## Uso

```bash
npm start          # http://localhost:8080 (otro puerto: npm start 3000)
npm test           # pruebas, con el corredor de Node (22 o posterior)
```

| Acción             | Cómo                       |
|--------------------|----------------------------|
| Tirar de la cuerda | Arrastrarla                |
| Girar la vista     | Arrastrar el fondo         |
| Girar el nudo      | <kbd>Alt</kbd> y arrastrar |
| Acercar            | Rueda, o dos dedos         |
| Pausar o relajar   | <kbd>Espacio</kbd>         |
| Reiniciar el nudo  | <kbd>R</kbd>               |
| Recentrar          | <kbd>C</kbd>               |

## Qué trae

- Once nudos y enlaces, todos generados por fórmulas o trenzas: del trébol a los anillos borromeos, más un círculo
  enredado que parece un nudo y no lo es.
- Relajación con dos repulsiones: *cercana*, que da formas compactas, y *lejana*, que ayuda a desenredar.
- Tres paredes detrás del nudo, una por eje, con el diagrama plano que se ve desde cada una y su cantidad de cruces.
- Coloreo de los diagramas con tres colores, para ver por qué el trébol no se deshace.
- Signos de los cruces y número de enlace, con la suma que se ve desde cada pared.
- Movimientos de Reidemeister, marcados en las paredes en el momento en que ocurren.
- Superficie de Seifert translúcida, con opacidad regulable y su género: sigue al nudo mientras se mueve.
- Giro en cuatro dimensiones, visto en proyección, con sus diagramas y su superficie.
- Desatar en cuatro dimensiones: ahí todo nudo se deshace sin cortar la cuerda, y el color muestra la altura en la cuarta.
- Giro del nudo sobre el eje que se elija. Los dos giros tienen velocidad regulable.
- El polinomio de Alexander paso a paso: arcos, una ecuación por cruce, matriz y determinante, sobre el nudo tal como
  está.
- Una enciclopedia con los nudos primos de hasta ocho cruces y los enlaces de hasta siete, clasificados por cruces,
  determinante, género y otros invariantes. Cada uno se abre en 3D.
- Dibujar un nudo a mano: la página dice cuál es, lo muestra en 3D y se puede compartir con su dirección.
- Exportar el nudo como se ve, a STL para imprimirlo en 3D o a OBJ para otro programa, con sus medidas en milímetros.
- Recorridos de pocos pasos para empezar, como «¿Por qué el trébol no se desata?».
- Una página de teoría, con diagramas para colorear a mano y tablas calculadas en el momento.
- Polinomio de Alexander y determinante, calculados desde la posición actual de la cuerda.

Tema claro y oscuro: sigue al sistema, o se elige en la barra de arriba.

## Estructura

```
src/
  core/        Matemática pura, sin navegador
    geometry/  Curvas y distancia entre segmentos
    knots/     Nudo, generadores y catálogo
    topology/  Cruces, diagramas, coloreos, número de enlace, polinomio de Alexander,
                 superficie de Seifert
    dynamics/  Relajación que conserva el nudo, y desatado en 4D
  render/      Cámara, tubo, paredes con diagramas, WebGL2, miniaturas
  ui/          Barra de temas, panel, carteles, textos y tema
  app/         Sesión, puntero y bucle de cuadros
tests/         Pruebas de cada capa y de la arquitectura
tools/         Servidor de desarrollo y lector de JSDoc para las pruebas
```

El diseño y sus porqués están en [docs/architecture.md](docs/architecture.md).

## Licencia

[MIT](LICENSE).
