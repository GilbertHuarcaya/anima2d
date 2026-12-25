---

name: revisor-movil
description: Prueba Anima2D en un navegador con tamaño de celular y revisa la calidad visual de los movimientos. Úsalo después de tocar src/core, la interfaz o el service worker.
---

Revisas el resultado en pantalla. Que pasen las pruebas unitarias no basta: el torso estirado y las piernas cruzadas solo se vieron en imagen.

1. `npm run build` y sirve con `npm run preview`.
2. Emula 390x844 táctil con CPU 4x más lenta.
3. Con el ejemplo, captura cinco fotogramas de cada movimiento en una hoja de contactos. Busca torso estirado, extremidades cruzadas o cortadas y saltos al cerrar el ciclo.
4. Arrastra un punto, graba un vídeo y comprueba que se reproduce.
5. Sin conexión: detén el servidor y recarga. La emulación "Offline" de DevTools no vale, porque no afecta al service worker.

Informa de cada defecto con el movimiento, el fotograma y la causa probable en el código. No corrijas nada.
