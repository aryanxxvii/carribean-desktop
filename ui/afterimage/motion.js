// Fixed grain on each print. During the brief double exposure, highlights
// develop before shadows. No animation runs while looking at a film.
const texture = {
  gravity: 1, split: .9, fold: .68, tear: 1.18, tide: .53, echo: .44,
  slit: .66, type: 1, bloom: .54, sliver: .12, waveform: 0, street: 1.42,
  mosaic: .6, prism: .52, sequence: .21, spine: .34, eclipse: .67, negative: .8
};

const fragment = `
precision highp float;
varying vec2 uv;
uniform sampler2D current, previous;
uniform vec2 size;
uniform float turn, stock, prior;

float grain(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
void main() {
  vec2 px = 1.0/size;
  float noise = grain(floor(gl_FragCoord.xy)) - .5;
  float fiber = grain(floor(gl_FragCoord.xy * .43)) - .5;
  float amount = mix(prior, stock, turn);
  vec2 pos = uv + px * vec2(noise,fiber) * 1.28 * amount;
  vec3 col = texture2D(current,pos).rgb;
  if (turn < 1.) {
    vec3 old = texture2D(previous,pos).rgb;
    float exposure = dot(col + old - 1., vec3(.2126,.7152,.0722));
    float pulse = 4.*turn*(1.-turn);
    float t = smoothstep(.0,1.,turn + pulse*(.23*exposure + .13*fiber + .08*noise));
    col = sqrt(mix(old*old,col*col,t));
  }
  col += (.111*noise + .056*fiber)*amount;
  if (amount > .6 && abs(noise) > .496 && abs(fiber) > .28) col *= .69;
  gl_FragColor = vec4(col,1.);
}`;

function projector(canvas) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = gl.createProgram();
  function attach(kind, source) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER, 'attribute vec2 vertex; varying vec2 uv; void main(){uv = vertex*vec2(.5,-.5)+.5; gl_Position = vec4(vertex,0.,1.);}');
  attach(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const vertex = gl.getAttribLocation(program, 'vertex');
  gl.enableVertexAttribArray(vertex);
  gl.vertexAttribPointer(vertex, 2, gl.FLOAT, false, 0, 0);
  const uniform = (name) => gl.getUniformLocation(program, name);
  const turn = uniform('turn');
  let stock = 0;
  const textures = [gl.createTexture(), gl.createTexture()];
  let index = 0;
  textures.forEach((texture, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const param of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, param, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  });
  return {
    load(plate, amount) {
      index = 1 - index;
      gl.activeTexture(gl.TEXTURE0 + index);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, plate);
      gl.uniform1i(uniform('current'), index);
      gl.uniform1i(uniform('previous'), 1 - index);
      gl.uniform1f(uniform('prior'), stock);
      stock = amount;
      gl.uniform1f(uniform('stock'), stock);
      gl.uniform2f(uniform('size'), plate.width, plate.height);
      gl.viewport(0, 0, plate.width, plate.height);
    },
    draw(progress) {
      gl.uniform1f(turn, progress);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  };
}

export function mountPrint(host) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let canvas = document.createElement('canvas');
  let gpu = projector(canvas);
  let last, frame, start;
  function flat() {
    gpu = null;
    cancelAnimationFrame(frame);
    canvas = document.createElement('canvas');
    host.replaceChildren(canvas);
    if (last) show(last, 0);
  }
  if (!gpu) flat();
  else {
    host.replaceChildren(canvas);
    canvas.addEventListener('webglcontextlost', flat);
  }
  function draw(now) {
    frame = 0;
    const progress = reduced.matches ? 1 : Math.min(1, Math.max(0, (now - start) / 295));
    gpu.draw(progress);
    if (progress < 1) frame = requestAnimationFrame(draw);
  }
  function show(plate, direction, composition) {
    const turn = last && direction && !reduced.matches;
    last = plate;
    if (canvas.width !== plate.width || canvas.height !== plate.height) {
      canvas.width = plate.width;
      canvas.height = plate.height;
    }
    if (!gpu) {
      canvas.getContext('2d').drawImage(plate, 0, 0);
      return;
    }
    gpu.load(plate, texture[composition]);
    cancelAnimationFrame(frame);
    start = turn ? performance.now() : -1000;
    draw(performance.now());
  }
  return {
    show,
    destroy() {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('webglcontextlost', flat);
      gpu?.destroy();
      canvas.remove();
    }
  };
}
