---
name: inspeccionar
description: Corre la inspección de código de IntelliJ IDEA sobre nudario y muestra solo los avisos útiles, o los nuevos respecto de una revisión de git. Usar cuando se pida inspeccionar el código o buscar problemas de calidad, y después de un cambio grande en src/.
---

# inspeccionar

```bash
node .claude/skills/inspeccionar/inspeccionar.mjs                  # todo el proyecto (alrededor de un minuto)
node .claude/skills/inspeccionar/inspeccionar.mjs --contra HEAD    # solo lo que agregan los cambios sin commitear
node .claude/skills/inspeccionar/inspeccionar.mjs --todo           # sin esconder el ruido
```

Con `--contra` inspecciona dos veces, y puede tardar el doble. No correr dos a la vez: usan la misma carpeta.

Necesita IntelliJ IDEA Ultimate (o su ejecutable en `IDEA_PATH`) y Node 22 o posterior. Se puede usar con la IDE
abierta: trabaja sobre una copia del repo, incluido lo que no se commiteó, y con una configuración aparte. No cambia
ningún archivo del proyecto. No reemplaza a `npm test`.

## Cómo leer el resultado

- Sale con 0 si no hay avisos, con 1 si hay, y con 2 si la inspección no terminó: eso no es lo mismo que «sin avisos».
- Un aviso es una sospecha. Antes de informarlo o corregirlo, mirar el código: la IDE deduce mal muchos tipos.
- Al informar, separar los errores reales, los de documentación y los falsos, y decir cuántos se escondieron.
- Los avisos de tipos (`JSCheckFunctionSignatures`, `JSValidateTypes`) varían un poco de una corrida a otra, sin que
  cambie el código: con `--contra` puede aparecer alguno viejo como nuevo.
- No cambiar código que está bien solo para que la IDE no avise.
- Corregir solo si se pidió. Después, volver a correrla, y también `npm test`.

## Si un aviso es siempre falso

- Si sobra la inspección entera, se apaga en `perfil.xml`, con un comentario que diga por qué.
- Si sobra solo en algunos casos, va en `RUIDO`, en `inspeccionar.mjs`, lo más acotado posible. Lo que esconde se cuenta
  al final.
