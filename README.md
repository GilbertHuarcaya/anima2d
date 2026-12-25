# Anima2D

Convierte un dibujo o una foto de cuerpo entero en una animación, gratis y desde el celular. La imagen nunca sale del dispositivo y, tras el primer uso, funciona sin conexión.

1. Elige una imagen con los brazos separados del cuerpo.
2. La app detecta la pose. Si no la reconoce, coloca los puntos con el dedo.
3. Elige un movimiento: respirar, saludar, caminar, bailar o saltar.
4. Graba el vídeo y compártelo.

## Desarrollo

Necesita Node 24 o 26.

```sh
npm install
npm run setup   # copia MediaPipe y descarga el modelo de pose (6 MB)
npm run dev     # muestra también la dirección para abrirla desde el celular
```

Para que los commits funcionen, fija tu correo en el clon:

```sh
git config --local user.email TU_CORREO
git config --local anima2d.email TU_CORREO
```

## Límites conocidos

- Un solo personaje por imagen y sin animación facial.
- Solo se mueve lo que se ve: no inventa la espalda ni lo que tapa un brazo.
- Los brazos pegados al cuerpo arrastran parte de la ropa.
- La instalación, el modo sin conexión y el botón Compartir requieren HTTPS.

La comparación con Blender, LivePortrait, Wan, LTX y otros está en [docs/investigacion.md](docs/investigacion.md).
