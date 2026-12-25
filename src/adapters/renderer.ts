import type { Mesh } from '../core/mesh';

/** Margen alrededor de la imagen para que los brazos no se corten al moverse. */
export const PADDING = 0.25;

const VERTEX = `#version 300 es
in vec2 position; in vec2 uv; out vec2 vUv;
uniform vec2 view; uniform vec2 offset;
void main() {
  vec2 p = (position + offset) / view * 2.0 - 1.0;
  gl_Position = vec4(p.x, -p.y, 0.0, 1.0); vUv = uv;
}`;
const FRAGMENT = `#version 300 es
precision mediump float;
in vec2 vUv; out vec4 color; uniform sampler2D image;
void main() { color = texture(image, vUv); }`;

export class Renderer {
  private readonly gl: WebGL2RenderingContext;
  private readonly program: WebGLProgram;
  private readonly positions: WebGLBuffer;
  private readonly uvs: WebGLBuffer;
  private readonly elements: WebGLBuffer;
  private count = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: true });
    if (!gl) throw new Error('Este navegador no admite WebGL2');
    this.gl = gl;
    this.program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type) as WebGLShader;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(this.program, shader);
    }
    gl.linkProgram(this.program);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(this.program) ?? 'Error al enlazar shaders');
    }
    gl.useProgram(this.program);
    this.positions = gl.createBuffer();
    this.uvs = gl.createBuffer();
    this.elements = gl.createBuffer();
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  load(image: ImageData, mesh: Mesh, indices: Uint32Array): void {
    const { gl, program, canvas } = this;
    // Los códecs H.264 exigen dimensiones pares.
    const even = (n: number) => Math.round((n * (1 + 2 * PADDING)) / 2) * 2;
    canvas.width = even(image.width);
    canvas.height = even(image.height);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(gl.getUniformLocation(program, 'view'), canvas.width, canvas.height);
    gl.uniform2f(
      gl.getUniformLocation(program, 'offset'),
      image.width * PADDING,
      image.height * PADDING,
    );
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);

    const uv = mesh.positions.map((v, i) => v / (i % 2 ? image.height : image.width));
    this.attribute('uv', this.uvs, uv, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.elements);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    this.count = indices.length;
  }

  draw(positions: Float32Array, background: string): void {
    const { gl } = this;
    const rgb = [1, 3, 5].map((i) => Number.parseInt(background.slice(i, i + 2), 16) / 255);
    gl.clearColor(rgb[0], rgb[1], rgb[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.attribute('position', this.positions, positions, gl.DYNAMIC_DRAW);
    gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0);
  }

  private attribute(name: string, buffer: WebGLBuffer, data: Float32Array, usage: number): void {
    const { gl } = this;
    const location = gl.getAttribLocation(this.program, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
  }
}
