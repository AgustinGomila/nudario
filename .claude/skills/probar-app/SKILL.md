---
name: probar-app
description: Prueba nudario en Chrome sin ventana y compara la copia de trabajo contra una revisión de git (nudo, paredes, coloreo, arrastre, celular), con capturas. Usar después de cambiar src/, index.html o styles/ y antes de proponer un commit.
---

# probar-app

```bash
node .claude/skills/probar-app/probar.mjs                    # todas, contra HEAD (unos segundos)
node .claude/skills/probar-app/probar.mjs coloreo celular    # solo esas
node .claude/skills/probar-app/probar.mjs --contra 703ba48   # otra base
node .claude/skills/probar-app/probar.mjs --sin-base         # sin comparar: muestra la salida
node .claude/skills/probar-app/probar.mjs --lista
```

Necesita Node 22 o posterior y Chrome (o `CHROME_PATH`). No hace falta levantar un servidor. No reemplaza a `npm test`.

## Cómo leer el resultado

| Estado   | Significa                                                        |
|----------|------------------------------------------------------------------|
| `ok`     | Misma salida que la base y sin errores nuevos en la consola      |
| `CAMBIÓ` | Corre, pero dio otra cosa. Cada línea `~` es un campo            |
| `ERROR`  | Excepción, error de consola nuevo, o la prueba no llegó al final |

- Una diferencia viene del código: las dos versiones avanzan los mismos cuadros. Un cambio de aspecto debe mover
  `dibujo` pero no `cuerda`, la huella de las posiciones; un refactor no debe mover nada.
- No avisa si cambian hasta 1000 píxeles por un nivel de color, o hasta 20 por más: es ruido de la placa de video. Un
  cambio más chico hay que buscarlo en las capturas.
- Informar por separado las diferencias esperadas y las inesperadas; no dar por buena una sin explicarla.
- Mirar las capturas (la ruta sale al final) si cambió el dibujo o el panel.
- `(no corre en la base: sin comparar)`: la prueba usa algo que la base no tiene. Ahí solo se comprueba que ande.

## Agregar una prueba

Un archivo en `pruebas/` que exporta `async (p) => salida`; la primera línea, `/** … */`, es su descripción en
`--lista`. `ayuda.js` documenta lo que ofrece `p`: `cargar`, `cambiar`, `cuadros`, `puntero`, `foto`,
`abrirPagina`, `marcoAbierto`, `hasta`.

- La salida no puede depender del tiempo: `cuadros(n)` en vez de esperar, y `detener(ventana)` en una página abierta
  en un marco. Lo que tarda por su cuenta, como una carga, se espera con `hasta(condicion, texto)`.
- Lo que tiene que valer siempre se comprueba con `p.exigir`: comparar solo avisa que algo cambió, no que está mal.
- La bienvenida se cierra antes de empezar, salvo con `export const conBienvenida = true;`.
- Otro tamaño de pantalla: `export const ventana = [390, 844];`. Otra página: `export const pagina = 'en/index.html';`
- Para algo puntual, un `.js` suelto fuera del repo: `probar.mjs ruta/a/prueba.js`.
