# CLAUDE.md

Nudos matemáticos en 3D en el navegador. JavaScript con ES Modules y WebGL2, sin dependencias ni compilación.
Leer `docs/architecture.md` antes de cambiar la relajación o las capas.

- `npm start` sirve la app; `npm test` corre todas las pruebas. Una sola: `node --test tests/relaxer.test.js`.
- Capas `core ← render ← ui ← app`, comprobadas por `tests/architecture.test.js`.
- Identificadores en inglés; comentarios, documentación, textos y commits en español.
- Al crear una función o cambiarle los parámetros, actualizar su JSDoc: todos, en orden, con `{tipo}` y nombre, y una
  aclaración si el nombre no alcanza. En `src` y `tools` lo comprueba `tests/jsdoc.test.js`.
- Commits con prefijo `Perf:`, `Fix:`, `Feat:`, `Docs:`, `Cleanup:` o `Chore:`, sin `Co-Authored-By`.
- Todo cambio en `core/dynamics` tiene que mantener el nudo intacto: `tests/relaxer.test.js`.
- Los colores se definen en `styles/main.css` y el dibujo 3D los lee de ahí (`ui/theme.js`).
- Datos y código propios: no copiar archivos de KnotPlot ni tablas de nudos sin revisar su licencia.
