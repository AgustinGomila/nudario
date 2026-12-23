---
name: revisar-teoria
description: Revisa la página de teoría de nudario (teoria.html y en/teoria.html) párrafo por párrafo - datos con su respaldo, fuentes, términos usados antes de explicarse, diferencias entre idiomas. Usar siempre que se agregue o cambie un texto de la teoría, y cuando se pida revisarla.
---

# revisar-teoria

```bash
node .claude/skills/revisar-teoria/revisar.mjs                      # qué falta revisar, y los avisos
node .claude/skills/revisar-teoria/revisar.mjs --leer perko         # una sección en los dos idiomas, con su respaldo
node .claude/skills/revisar-teoria/revisar.mjs --leer pendientes    # solo lo que falta revisar
node .claude/skills/revisar-teoria/revisar.mjs --anotar perko:1 "https://…" "tests/x.test.js: nombre de la prueba"
node .claude/skills/revisar-teoria/revisar.mjs --enlaces            # además, si las fuentes siguen en línea
```

`registro.json` guarda, por párrafo, en qué se apoya lo que dice y cuándo se revisó. Si el párrafo cambia en cualquiera
de los dos idiomas, vuelve a quedar pendiente. Sale con 0 si no falta nada, con 1 si hay pendientes o errores, y con 2
si no pudo revisar. El programa no sabe si una frase es cierta: eso se lee. Solo asegura que nada quede sin leer.

## Cómo revisar

1. Correrlo sin opciones, y leer lo pendiente con `--leer`. Si se pide una revisión general, leer todas las secciones.
2. Por cada párrafo, preguntarse:
    - **¿Es cierto?** Buscar casos que lo desmientan: el círculo, un enlace, el espejo, un nudo que no es primo, uno que
      no es alternante. Cuidado con «todos», «siempre», «solo», «nunca» y «el único».
    - **¿Es cierto acá?** Lo que se dice de la app se mira en el código, y las cuentas, con una prueba.
    - **¿Se entiende en este lugar?** Lo que se usa tiene que estar explicado antes, o en la misma frase.
    - **¿Sobra?** Si ya se dijo en otra sección, dejarlo en una.
    - **¿Dice lo mismo en inglés?** Con los mismos matices: «casi», «hasta», «al menos».
3. Buscar una fuente para cada fecha, autor o resultado que no se demuestre en la página: mejor un artículo o una
   enciclopedia que una página suelta. Si dos fuentes no coinciden, anotar las dos y suavizar el texto.
4. Corregir en los dos idiomas. Después, anotar cada párrafo con su respaldo, y correrlo de nuevo.
5. Informar por separado los errores, lo impreciso y lo que solo se reescribió, y decir qué no se pudo comprobar.

No anotar un párrafo sin haberlo leído: el registro vale solo si es honesto. No anotar varios juntos para vaciar la
lista. Sin respaldo nuevo, `--anotar perko:1` conserva el que tenía: es para cambios de redacción.

## Respaldos

| Empieza con | Es                                                               | Se controla                        |
|-------------|------------------------------------------------------------------|------------------------------------|
| `https://`  | Una fuente                                                       | Que siga en línea, con `--enlaces` |
| `tests/`    | Una prueba: `tests/archivo.test.js: nombre`                      | Que la prueba exista               |
| `src/`      | El código que hace lo que se cuenta                              | Que el archivo exista              |
| `razón: `   | Una deducción corta, una definición, o por qué no hace falta más | —                                  |

## Qué avisa

- `ERROR`: un año sin fuente, una prueba o un archivo que no existe, números distintos en cada idioma, un nombre entre
  comillas que no está en la app, o un término usado antes de explicarse.
- `aviso`: una frase muy larga. Queda a criterio.

Un término nuevo va en `TERMINOS`, en `revisar.mjs`: cómo se lo nombra, y con qué palabras se lo explica.
