---

name: nuevo-movimiento
description: Añade o corrige un movimiento de Anima2D (aplaudir, correr, girar la cabeza...). Úsala cuando se pida una animación nueva o cuando una existente se vea mal.
---

# Nuevo movimiento

Los movimientos son funciones puras en `src/core/motions.ts`. Al añadir uno a `MOTIONS`, su botón y sus pruebas aparecen solos.

1. Define `id`, `name`, `duration` (segundos por ciclo) y `sample(t)` con `t` de 0 a 1.
2. Elige cómo mover cada hueso:
   - `swing`: giro en radianes desde el reposo. Para balanceos.
   - `aim`: ángulo absoluto (0 = derecha, π/2 = abajo, -π/2 = arriba). Para poses que deben verse igual en cualquier dibujo, como un brazo en alto.
3. `L` es la izquierda del personaje, a la **derecha** de la imagen. Abrir hacia fuera es negativo en L y positivo en R. En `aim`, el reflejo de `a` es `π - a`.
4. `root` se mide en longitudes de torso; `y` negativa sube.
5. Usa `wave` y `bump`: cierran el ciclo y arrancan suaves.
6. Piensa en vista frontal: un paso de perfil hace que las piernas se crucen.

Comprueba con `npm test` y después **mira** el movimiento con el agente `revisor-movil`.
