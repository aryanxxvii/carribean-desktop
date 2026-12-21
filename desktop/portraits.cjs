const ort = require('onnxruntime-node'),
  fs = require('node:fs'),
  path = require('node:path');
const w = 320,
  h = 180;
let sessions;
const load = (name) =>
  ort.InferenceSession.create(fs.readFileSync(path.join(__dirname, 'models', name + '.onnx')), {
    intraOpNumThreads: 2,
  });
exports.analyze = async (pixels) => {
  const [sal, det] = await (sessions ??= Promise.all([load('u2netp'), load('face')]));
  async function predict(model, size, isFace) {
    const n = size * size,
      t = new Float32Array(3 * n);
    for (let y = 0; y < (isFace ? 360 : size); y++)
      for (let x = 0; x < size; x++) {
        const src = 4 * (Math.floor(y * (isFace ? 0.5 : h / size)) * w + Math.floor((x * w) / size));
        for (let k = 0; k < 3; k++)
          t[k * n + y * size + x] = isFace
            ? pixels[src + 2 - k]
            : (pixels[src + k] / 255 - [0.485, 0.456, 0.406][k]) / [0.229, 0.224, 0.225][k];
      }
    return model.run({ [model.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, size, size]) });
  }
  const map = (await predict(sal, w, false))[sal.outputNames[0]].data;
  let lo = 1,
    hi = 0;
  for (const p of map) {
    lo = Math.min(p, lo);
    hi = Math.max(p, hi);
  }

  const maskData = Uint8Array.from(
    { length: w * h },
    (_, i) => (255 * (map[Math.floor((Math.floor(i / w) * w) / h) * w + (i % w)] - lo)) / (hi - lo || 1),
  );
  const res = await predict(det, 640, true),
    candidates = [];
  for (let s of [8, 16, 32]) {
    const row = 640 / s,
      b = res['bbox_' + s].data;
    res['cls_' + s].data.forEach((v, i) => {
      const score = Math.sqrt(Math.max(0, v * res['obj_' + s].data[i]));
      if (score < 0.64) return;
      const x = (((i % row) + b[i * 4]) * s) / 2,
        y = ((Math.floor(i / row) + b[i * 4 + 1]) * s) / 2;
      const fw = (Math.exp(b[i * 4 + 2]) * s) / 2,
        fh = (Math.exp(b[i * 4 + 3]) * s) / 2;
      if (y < h && fw > 7) candidates.push({ x, y, w: fw, h: fh, score });
    });
  }
  const faces = [];
  for (const a of candidates.sort((a, b) => b.score - a.score))
    if (!faces.some((b) => Math.hypot(b.x - a.x, b.y - a.y) < Math.max(b.w, a.w) * 0.65)) faces.push(a);

  return { faces, maskData };
};
