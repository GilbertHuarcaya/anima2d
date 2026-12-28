# Investigación: animar una imagen gratis

Revisado el 2026-12-25. Licencias y requisitos comprobados en el repositorio o la web original, salvo lo marcado como _sin verificar_.

## Conclusión

Para un celular, lo viable hoy es detectar la pose y deformar la imagen con un esqueleto. Los modelos que generan vídeo dan movimiento más rico, pero necesitan un equipo de escritorio potente.

## Comparación

| Herramienta                                                                      | Qué hace                                                          | Licencia                                                           | ¿Celular?                                                                                                                                                            | Veredicto                                             |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| [MediaPipe Pose](https://github.com/google-ai-edge/mediapipe)                    | Pose y silueta de una persona                                     | Apache 2.0                                                         | Sí, modelo de 6 MB más WASM de 14 MB                                                                                                                                 | **Adoptado**                                          |
| [Kalidokit](https://github.com/yeemachine/kalidokit)                             | Convierte puntos de MediaPipe en giros                            | MIT                                                                | Sí                                                                                                                                                                   | Reserva: para copiar movimiento de la cámara          |
| [Rigby2D](https://rigby2d.com/)                                                  | Editor de huesos 2D en navegador, exporta a PixiJS, Godot y Unity | MIT o Apache 2.0                                                   | _Sin verificar_                                                                                                                                                      | Alternativa para rigs por capas hechos a mano         |
| [Animated Drawings](https://github.com/facebookresearch/AnimatedDrawings) (Meta) | Anima dibujos infantiles                                          | MIT                                                                | No, usa Docker y TorchServe                                                                                                                                          | Descartado: archivado desde septiembre de 2025        |
| [LivePortrait](https://github.com/KlingAIResearch/LivePortrait)                  | Anima rostros                                                     | Código MIT; los detectores InsightFace son solo para investigación | Experimental: hay [pesos ONNX para WebGPU](https://huggingface.co/irhamtri/liveportrait-onnx)                                                                        | Futuro: caras, sustituyendo InsightFace por MediaPipe |
| [COA Tools 2](https://github.com/Aodaruma/coa_tools2)                            | Marionetas 2D en Blender                                          | GPL 3.0                                                            | No                                                                                                                                                                   | Carril de escritorio                                  |
| [Blender Harmony](https://github.com/Kupeart/BlenderHarmony)                     | Recortes con Grease Pencil, Blender 5.2                           | GPL 3.0                                                            | No                                                                                                                                                                   | Muy nuevo, sin adopción todavía                       |
| [UniRig](https://github.com/VAST-AI-Research/UniRig)                             | Esqueleto automático para modelos **3D**                          | MIT                                                                | No, CUDA con 8 GB de VRAM                                                                                                                                            | Carril de escritorio, si pasamos a 3D                 |
| [Wan 2.2 TI2V-5B](https://github.com/Wan-Video/Wan2.2)                           | Imagen a vídeo, 720p                                              | Apache 2.0                                                         | No. 24 GB de VRAM con el programa oficial; unos 8 GB en [ComfyUI](https://github.com/comfy-org/docs/blob/main/tutorials/video/wan/wan2_2.mdx) con descarga a memoria | Carril de escritorio o nube                           |
| [LTX-2](https://github.com/Lightricks/LTX-2)                                     | Imagen a vídeo                                                    | Código Apache 2.0; **pesos con licencia propia**                   | No                                                                                                                                                                   | Leer la licencia antes de usarlo                      |
| [FreeVideo](https://github.com/FlashML-org/FreeVideo) + MiniMax H3               | Vídeo local; probado en un Mac M5 de 24 GB                        | Código Apache 2.0; pesos con restricciones territoriales y de uso  | No                                                                                                                                                                   | El mejor candidato para probar en un Mac              |

## ¿Y Blender?

Es gratis y excelente para acabado profesional, pero no corre en un celular y exige montar el esqueleto a mano. Encaja como carril de escritorio, no como núcleo de la app.

## Decisiones

- **Deformación propia y no PixiJS o Three.js**: son unas 100 líneas de WebGL2 y se evita una dependencia.
- **Pesos por distancia sobre la malla**: una mano junto a la cadera no arrastra la pierna.
- **El torso se trata como superficie**: medido como línea, levantar un brazo estiraba el costado.
- **Todo servido desde el propio sitio**: permite el modo sin conexión y no filtra datos a un CDN.

## Siguientes pasos posibles

1. Copiar el movimiento de un vídeo o de la cámara (MediaPipe en modo vídeo).
2. Parpadeo y boca con MediaPipe Face Landmarker.
3. Vista de perfil para caminar y correr.
4. Exportar GIF o hoja de sprites.
