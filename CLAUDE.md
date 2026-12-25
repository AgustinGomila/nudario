# CLAUDE.md

Nudos matemáticos en 3D en el navegador. JavaScript con ES Modules y WebGL2, sin dependencias ni compilación.
Leer `docs/architecture.md` antes de cambiar la relajación o las capas.

- `npm start` sirve la app; `npm test` corre todas las pruebas. Una sola: `node --test tests/relaxer.test.js`.
- Capas `core ← render ← ui ← app`, comprobadas por `tests/architecture.test.js`.
- Identificadores y nombres de archivos en inglés; comentarios, documentación, textos y commits en español.
- La página está en español (raíz, `ui/strings-es.js`) y en inglés (`en/`, `ui/strings-en.js`): todo cambio de textos o
  de HTML va en los dos, y en los dos README. Lo comprueba `tests/language.test.js`.
- Al crear una función o cambiarle los parámetros, actualizar su JSDoc: todos, en orden, con `{tipo}` y nombre, y una
  aclaración si el nombre no alcanza. En `src` y `tools` lo comprueba `tests/jsdoc.test.js`.
- Sin literales sueltos: los conjuntos cerrados de valores van en una colección congelada (`Phase`, `MoveType`), los
  números con significado en una constante con su unidad, y los nombres que se comparten con la página en `ui/page.js`.
  Quedan como están los nombres del navegador (`'click'`) y la matemática evidente (`/ 2`, xyz).
- El formato es el de IntelliJ IDEA, y los hooks de `.claude/hooks` lo aplican solos a lo que cambia (`format.mjs`). Si
  avisan que reformatearon un archivo, leerlo de nuevo antes de editarlo.
- Commits con prefijo `Perf:`, `Fix:`, `Feat:`, `Docs:`, `Cleanup:` o `Chore:`, sin `Co-Authored-By`.
- Todo cambio en `core/dynamics` tiene que mantener el nudo intacto: `node --test "tests/relaxer*.test.js"`.
- Ante una falla del dibujo o la relajación, pedir el informe de la ventana «Diagnóstico» y repetirla:
  `node tools/diagnose.mjs informe.json`.
- Los colores se definen en `styles/main.css` y el dibujo 3D los lee de ahí (`ui/theme.js`).
- Al sumar o quitar un archivo de `src`, `styles` o una página, actualizar `FILES` en `sw.js`:
  `tests/offline.test.js`. Si cambia qué módulos usa el simulador o el catálogo, correr `npm run preload`:
  `tests/preload.test.js`.
- Al agregar o cambiar un texto de la teoría, revisarlo con la skill `review-theory`: cada párrafo va con su respaldo.
- Datos y código propios: no copiar archivos de KnotPlot ni tablas de nudos sin revisar su licencia.
