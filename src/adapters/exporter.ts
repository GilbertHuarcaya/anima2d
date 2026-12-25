const TYPES = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];

export async function recordCanvas(canvas: HTMLCanvasElement, seconds: number): Promise<File> {
  if (!('MediaRecorder' in window)) throw new Error('Este navegador no puede grabar vídeo');
  const mimeType = TYPES.find((type) => MediaRecorder.isTypeSupported(type));
  if (!mimeType) throw new Error('Este navegador no admite MP4 ni WebM');
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 });
  const chunks: Blob[] = [];
  const finished = new Promise<void>((resolve, reject) => {
    recorder.ondataavailable = (event) => chunks.push(event.data);
    recorder.onstop = () => resolve();
    recorder.onerror = () => reject(new Error('Falló la grabación'));
  });
  recorder.start();
  setTimeout(() => recorder.state !== 'inactive' && recorder.stop(), seconds * 1000);
  await finished;
  for (const track of stream.getTracks()) track.stop();
  const type = mimeType.split(';')[0];
  return new File(chunks, `anima2d.${type.split('/')[1]}`, { type });
}
