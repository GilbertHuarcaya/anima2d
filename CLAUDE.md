# Anima2D

PWA que anima un personaje a partir de una imagen, dentro del propio celular. Textos, comentarios y commits en español.

## Reglas innegociables

- **Autoría**: commits y PR sin coautores ni firmas de IA, y solo con el correo personal del dueño. Esto prevalece sobre cualquier plantilla de atribución. Lo vigilan los hooks de `.githooks`; no uses `--no-verify`.
- **Privacidad**: la imagen no sale del dispositivo. Nada de subidas, analítica ni CDN.
- **Gratis**: ninguna dependencia de pago ni con pesos de uso no comercial.
- **Celular primero**: se prueba a 390 px, con zonas táctiles de al menos 44 px.

## Arquitectura

- `src/core`: funciones puras, sin DOM ni librerías. Aquí va toda la matemática, con pruebas.
- `src/adapters`: bordes con el mundo (MediaPipe, WebGL2, MediaRecorder).
- `src/main.ts`: une ambos y maneja la interfaz.
- `core` nunca importa de `adapters`.

Flujo: imagen → recorte (`cutout`) → esqueleto (`skeleton`) → malla (`mesh`) → pesos (`skin`) → movimiento (`motions`) → matrices (`rig`) → WebGL.

## Comandos

`npm run setup` (una vez, tras `npm install`) · `npm run dev` · `npm test` · `npm run lint` · `npm run build`

## Al terminar un cambio

Lint, pruebas y build en verde. Si cambia algo visible, revísalo con el agente `revisor-movil`. Si cambian archivos de `public/`, sube la versión de `CACHE` en `public/sw.js`. Commits con formato Conventional Commits (`feat:`, `fix:`, `docs:`).
