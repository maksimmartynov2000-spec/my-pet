// Вся картина — один холст на видеочипе (WebGL): каждый кадр рисуется целиком за раз, поэтому ничто не может отстать или мигнуть.
// Координаты — в пикселях экрана; прозрачность — «умноженная».
const HEAD = 'precision highp float;';
const VS = `attribute vec2 p; attribute vec2 u; uniform vec4 cam; uniform vec2 res; varying vec2 v; varying vec2 q; void main(){ v = u; q = p; vec2 s = p * cam.z + cam.xy; gl_Position = vec4(s.x / res.x * 2. - 1., 1. - s.y / res.y * 2., 0., 1.); }`;
const SPRITE_FS = HEAD + `varying vec2 v; varying vec2 q; uniform sampler2D t; uniform float a; uniform vec3 clip; void main(){ gl_FragColor = texture2D(t, v) * a * clamp(clip.z - dot(q, clip.xy) + .5, 0., 1.); }`; // clip — открыто только по эту сторону прямой
const DISC_FS = HEAD + `varying vec2 v; uniform vec4 c; uniform float e; void main(){ float d = length(v), k = 1. - smoothstep(1. - e, 1. + e, d); gl_FragColor = vec4(c.rgb, 1.) * c.a * k * k * (3. - 2. * k); }`;
const LINE_VS = `attribute vec2 p; attribute vec4 u; uniform vec4 cam; uniform vec2 res; varying vec4 v; void main(){ v = u; vec2 s = p * cam.z + cam.xy; gl_Position = vec4(s.x / res.x * 2. - 1., 1. - s.y / res.y * 2., 0., 1.); }`;
const LINE_FS = HEAD + `varying vec4 v; void main(){ gl_FragColor = vec4(v.rgb * v.a, v.a); }`;
// тень лапы: её же силуэт, снятый в маленькую картинку и размытый тем сильнее, чем выше лапа; disc — упасть только на клубок
const SHADOW_FS = HEAD + `varying vec2 v; varying vec2 q; uniform sampler2D t; uniform vec4 c; uniform vec2 r; uniform vec3 disc; void main(){ float s = 0., w = 0.; for (int i = 0; i < 24; i++) { float f = (float(i) + .5) / 24., k = sqrt(f), g = exp(-2.2 * f), h = float(i) * 2.39996; s += texture2D(t, v + vec2(cos(h), sin(h)) * k * r).a * g; w += g; } float m = disc.z > 0. ? clamp(disc.z - length(q - disc.xy), 0., 1.) : 1.; gl_FragColor = vec4(c.rgb, 1.) * c.a * s / w * m; }`;
const BALL_FS = HEAD + `varying vec2 v; uniform sampler2D t; uniform sampler2D lut; uniform mat3 M; uniform vec3 L; uniform vec3 rim; uniform vec2 rd; uniform float px; void main(){
  float d = length(v), al = clamp((1. - d) * px + .5, 0., 1.); if (al <= 0.) discard; vec2 e = d > .998 ? v * .998 / d : v; float z = sqrt(max(0., 1. - dot(e, e))); vec3 n = vec3(e, z);
  vec3 o = n * M; o /= abs(o.x) + abs(o.y) + abs(o.z); vec2 h = o.z < 0. ? (1. - abs(o.yx)) * vec2(o.x < 0. ? -1. : 1., o.y < 0. ? -1. : 1.) : o.xy;
  vec4 s = texture2D(t, ((h + 1.) * ${(BN / 2).toFixed(1)} + 1.) / ${(BN + 2).toFixed(1)}); vec3 w = normalize(M * ((s.xyz * 255. - 128.) / 127.)); float ao = s.w * 255. / 230.;
  float nl = dot(n, L), lim = pow(1. - z, 2.4), q = ao * mix(.58, 1., smoothstep(-.45, .62, nl)) * (1. - .30 * lim), k = clamp((52. + dot(w, L) * 172.) / 256., 0., 1.); vec3 c = texture2D(lut, vec2(k * .996 + .002, .5)).rgb;
  c = vec3(c.r * (.14 + .86 * q), c.g * q * (.80 + .20 * q), c.b * q * (.62 + .38 * q)) + rim * (34. / 255. * lim * max(0., dot(e, rd)) * ao); gl_FragColor = vec4(min(c, 1.), 1.) * al; }`;
function makeGL(cv) {
  const gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('нет WebGL');
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = (vs, fs) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'p'); gl.bindAttribLocation(p, 1, 'u'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'шейдер'); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; };
  const vb = gl.createBuffer(), ib = gl.createBuffer(), G = { gl, vb, sprite: prog(VS, SPRITE_FS), disc: prog(VS, DISC_FS), line: prog(LINE_VS, LINE_FS), shadow: prog(VS, SHADOW_FS), ball: prog(VS, BALL_FS) };
  gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
  const par = (f) => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f || gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); };
  G.tex = (src, w, h) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !w); if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src); else { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); src.width = src.height = 0; } par(); return t; };
  G.target = (w, h) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); par(); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, f, w, h }; };
  let cur = null; G.cam = [0, 0, 1, 0]; G.res = [1, 1];
  G.use = (p, set) => { gl.useProgram(p.p); cur = p; gl.uniform4fv(p.u.cam, G.cam); gl.uniform2fv(p.u.res, G.res); if (set) set(p.u); return p.u; };
  const quad = new Float32Array(24);
  G.quad = (x0, y0, x1, y1, u0 = 0, v0 = 0, u1 = 1, v1 = 1, m) => { // m — [cos, sin, dx, dy]: поворот вокруг начала и сдвиг
    const P = [[x0, y0, u0, v0], [x1, y0, u1, v0], [x0, y1, u0, v1], [x0, y1, u0, v1], [x1, y0, u1, v0], [x1, y1, u1, v1]]; P.forEach((c, i) => { quad[i * 4] = m ? c[0] * m[0] - c[1] * m[1] + m[2] : c[0]; quad[i * 4 + 1] = m ? c[0] * m[1] + c[1] * m[0] + m[3] : c[1]; quad[i * 4 + 2] = c[2]; quad[i * 4 + 3] = c[3]; });
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STREAM_DRAW); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8); gl.drawArrays(gl.TRIANGLES, 0, 6);
  };
  G.sprite2 = (t, box, a = 1, clip = [0, 0, 1], m) => { const u = G.use(G.sprite); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1f(u.a, a); gl.uniform3fv(u.clip, clip); G.quad(box[0], box[1], box[2], box[3], 0, 0, 1, 1, m); };
  G.disc2 = (x, y, rx, ry, c, a, e) => { const u = G.use(G.disc), k = 1 + e; gl.uniform4f(u.c, c[0] / 255, c[1] / 255, c[2] / 255, a); gl.uniform1f(u.e, e); G.quad(x - rx * k, y - ry * k, x + rx * k, y + ry * k, -k, -k, k, k); };
  G.lines = (V, n) => { G.use(G.line); gl.bufferData(gl.ARRAY_BUFFER, V.subarray(0, n), gl.STREAM_DRAW); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8); gl.drawArrays(gl.TRIANGLES, 0, n / 6); };
  return G;
}
// волоски одним списком треугольников
const LB = new Float32Array(6 * 6 * 2 * 220); let ln = 0;
function lineSeg(x0, y0, x1, y1, w0, w1, c, a0, a1) { // полоска с сужением
  if (ln + 36 > LB.length) return; const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l, ny = (x1 - x0) / l, r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
  const v = (x, y, a) => { LB[ln++] = x; LB[ln++] = y; LB[ln++] = r; LB[ln++] = g; LB[ln++] = b; LB[ln++] = a; };
  v(x0 - nx * w0, y0 - ny * w0, a0); v(x0 + nx * w0, y0 + ny * w0, a0); v(x1 - nx * w1, y1 - ny * w1, a1); v(x1 - nx * w1, y1 - ny * w1, a1); v(x0 + nx * w0, y0 + ny * w0, a0); v(x1 + nx * w1, y1 + ny * w1, a1);
}
// Мягкая лапа: рисунки меха натянуты на сетки, сетки гнутся — предплечье дугой, кисть в запястье, пальцы сгибаются и расходятся, шерсть отстаёт.
function makePaw(G, parts, palm) {
  const { gl } = G, pf = parseFloat, item = (c, nx, ny) => { const x0 = pf(c.style.left), y0 = pf(c.style.top), w = pf(c.style.width), h = pf(c.style.height); return { x0, y0, w, h, nx, ny, t: G.tex(c) }; };
  const list = []; parts.toes.forEach((c, j) => { list.push(Object.assign(item(parts.claws[j], 1, 1), { k: 'claw', j }), Object.assign(item(c, 4, 9), { k: 'toe', j })); }); list.push(Object.assign(item(parts.hand, 8, 12), { k: 'hand' }), Object.assign(item(parts.arm, 4, 24), { k: 'arm' }));
  let nv = 0; const idx = []; for (const p of list) { p.v = nv; p.i = idx.length; for (let j = 0; j < p.ny; j++) for (let i = 0; i < p.nx; i++) { const a = nv + j * (p.nx + 1) + i, b = a + p.nx + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } p.n = idx.length - p.i; nv += (p.nx + 1) * (p.ny + 1); }
  const V = new Float32Array(nv * 4), I = new Uint16Array(idx), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
  const spine = new Float32Array(3 * 66), box = [0, 0, 0, 0];
  const pose = (S, o) => { // o — поза в этот миг
    const { P, U, H } = S, k0 = P * (1 + .075 * o.z), b = o.a + o.h, sb = Math.sin(b), cb = Math.cos(b), jx = o.x - sb * 124 * k0 + sb * 18 * k0, jy = o.y + cb * 124 * k0 - cb * 18 * k0; // сустав запястья
    const flex = lerp(.42, .06, clamp((H - o.y) / (300 * U), 0, 1)) * (palm ? -.6 : 1), breathe = 1 + .008 * Math.sin(o.t * 2.3);
    { let x = jx, y = jy; for (let i = 0; i < 66; i++) { const s = i * 8, th = o.a + o.h * .62 * Math.exp(-s / 62) - flex * ss(20, 420, s) * s / 420 * .5; spine[i * 3] = x; spine[i * 3 + 1] = y; spine[i * 3 + 2] = th; x -= Math.sin(th) * 8 * k0; y += Math.cos(th) * 8 * k0; } } // дуга предплечья
    const out = [0, 0], put = (x, y, th, ox, oy, k) => { const s = Math.sin(th), c = Math.cos(th); out[0] = ox + (x * c - y * s) * k; out[1] = oy + (x * s + y * c) * k; };
    const hand = (x, y) => { // точка кисти (0,18 — запястье) → экран
      const f = ss(10, -90, y), w = ss(-14, 62, y), th = lerp(b, spine[2], w), px = x * (1 + .075 * o.pr * f + .012 * o.tn * f) , py = (y - 18) * (1 - .035 * o.pr * f), lift = 1 + .045 * o.z * f; put(px, py, th, jx, jy, k0 * lift);
      const g = .18 + .5 * f; out[0] += o.fx * g * Math.abs(x) / 70; out[1] += o.fy * g * .5; return out;
    };
    const toe = (j, x, y) => { // точка пальца → экран: сгибается кончиком внутрь, растопыривается от основания
      const t = TOES[j], sd = [-1, -.38, .38, 1][j], sp = o.sps[j], cu = o.cus[j], w = o.toe[j], u = clamp((18 - y) / 70, 0, 1.2), bend = cu + w * -.55;
      const ang = (t.r + sd * sp * 8.5 + w * 3 * (sd < 0 ? 1 : -1)) / 57.3 + sd * -.10 * Math.max(0, cu) * u; // при сгибе пальцы сходятся
      let X = x * (1 + .10 * Math.max(0, bend) * Math.sin(Math.min(1, u) * Math.PI) - .05 * Math.max(0, -bend)) * t.s, Yy = (y - bend * 5 * u + (y < 0 ? -y : 0) * bend * .30 * u + (y < 0 ? y : 0) * Math.max(0, sp) * .05) * t.s;
      const c = Math.cos(ang), s = Math.sin(ang), hx = t.x + sd * sp * 4.2 + X * c - Yy * s, hy = t.y - sp * (3.5 - Math.abs(sd) * 2) + Math.max(0, bend) * 6 - w * 5 + X * s + Yy * c; hand(hx, hy);
      const g = .35 + .65 * Math.min(1, u); out[0] += o.fx * g; out[1] += o.fy * g * .7; return out;
    };
    box[0] = box[1] = 1e9; box[2] = box[3] = -1e9; let n = 0;
    for (const p of list) for (let j = 0; j <= p.ny; j++) for (let i = 0; i <= p.nx; i++) {
      const u = i / p.nx, v = j / p.ny; let x = p.x0 + p.w * u, y = p.y0 + p.h * v;
      if (p.k === 'arm') { const s = Math.max(0, y - 18) / 8, q = Math.min(64, s | 0), f = Math.min(1, s - q), a = q * 3, e = y < 18 ? y - 18 : 0; const th = lerp(spine[a + 2], spine[a + 5], f); put(x * breathe * (1 + .03 * o.pr * ss(120, 20, y)), e, th, lerp(spine[a], spine[a + 3], f), lerp(spine[a + 1], spine[a + 4], f), k0); const g = ss(20, 80, y) * Math.abs(x) / 92 * .8; out[0] += o.fx * g; out[1] += o.fy * g * .6; }
      else if (p.k === 'hand') hand(x, y);
      else if (p.k === 'toe') toe(p.j, x, y);
      else { const m = p.j < 2 ? -1 : 1; toe(p.j, x * m + m, y - 27 - o.cl * 8); }
      V[n++] = out[0]; V[n++] = out[1]; V[n++] = u; V[n++] = v;
      if (p.k === 'toe' && j) { box[0] = Math.min(box[0], out[0]); box[2] = Math.max(box[2], out[0]); box[1] = Math.min(box[1], out[1]); box[3] = Math.max(box[3], out[1]); }
    }
    return box;
  };
  const load = () => { gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, V, gl.DYNAMIC_DRAW); };
  const draw = () => { const u = G.use(G.sprite); gl.uniform1f(u.a, 1); gl.uniform3f(u.clip, 0, 0, 1); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); for (const p of list) { gl.bindTexture(gl.TEXTURE_2D, p.t); gl.drawElements(gl.TRIANGLES, p.n, gl.UNSIGNED_SHORT, p.i * 2); } gl.bindBuffer(gl.ARRAY_BUFFER, G.vb); };
  return { pose, load, draw, box };
}
