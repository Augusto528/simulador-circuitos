// Gráfico no espaço da área de matemática: malhas em WebGL, eixos e números numa tela por cima.
import { compilar, funcaoDe, letra, menos, mostrar, type Letras, type N, type Objeto } from './calculo.ts';
import { escala125 } from './grafico.ts';
import type { Item } from './plano.ts';

type V = [number, number, number];
interface Marca3 { x: number; y: number; z: number; texto: string }
/** Triângulos soltos: posição, normal e linhas da malha, nove números por vértice, com a caixa visível em −1 a 1. */
type Malha = number[];
const PADRAO = { L: 5, z: 0, Lz: 5, az: -1, el: 0.42 };
const cruz = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const tira = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (a: V): V => { const n = Math.hypot(...a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
const ok = (p: V) => Number.isFinite(p[0] + p[1] + p[2]);

/** Superfície P(u, v), com `linhas` dando onde riscar a malha. A borda do domínio é achada por bisseção. */
export function superficie(P: (u: number, v: number) => V, [u0, u1]: number[], [v0, v1]: number[], nu: number, nv: number, linhas: (u: number, v: number) => V): Malha {
  const m: Malha = [], du = (u1 - u0) / nu, dv = (v1 - v0) / nv;
  type C = { u: number; v: number; p: V };
  const canto = (i: number, j: number): C => { const u = u0 + i * du, v = v0 + j * dv; return { u, v, p: P(u, v) }; };
  const vertice = ({ u, v, p }: C) => {
    // A diferença é tomada para o lado em que a função existe.
    const d = (a: number, b: number): V => { const q = P(u + a, v + b); if (ok(q)) return tira(q, p); const r = P(u - a, v - b); return ok(r) ? tira(p, r) : [0, 0, 0]; };
    m.push(...p, ...unit(cruz(d(du / 50, 0), d(0, dv / 50))), ...linhas(u, v));
  };
  let abaixo = Array.from({ length: nu + 1 }, (_, i) => canto(i, 0));
  for (let j = 1; j <= nv; j++) {
    const acima = Array.from({ length: nu + 1 }, (_, i) => canto(i, j));
    for (let i = 0; i < nu; i++) {
      let q = [abaixo[i], abaixo[i + 1], acima[i + 1], acima[i]];
      const bons = q.filter((c) => ok(c.p));
      if (!bons.length) continue;
      if (bons.length < 4) q = q.map((c, k) => {
        if (ok(c.p)) return c;
        let dentro = [q[(k + 1) % 4], q[(k + 3) % 4], q[(k + 2) % 4]].find((d) => ok(d.p))!, fora = c;
        for (let n = 0; n < 25; n++) { const u = (dentro.u + fora.u) / 2, v = (dentro.v + fora.v) / 2, meio = { u, v, p: P(u, v) }; if (ok(meio.p)) dentro = meio; else fora = meio; }
        return dentro;
      });
      for (const t of [[0, 1, 2], [0, 2, 3]]) {
        const zs = t.map((k) => q[k].p[2]);
        if (Math.max(...zs) > 1 && Math.min(...zs) < -1) continue; // atravessou a caixa toda: é um polo, não uma parede
        for (const k of t) vertice(q[k]);
      }
    }
    abaixo = acima;
  }
  return m;
}
const TETRAS = [[0, 5, 1, 6], [0, 1, 2, 6], [0, 2, 3, 6], [0, 3, 7, 6], [0, 7, 4, 6], [0, 4, 5, 6]];
/** F(x, y, z) = 0 na caixa de −1 a 1, por tetraedros. */
export function implicita(F: (x: number, y: number, z: number) => number, n: number, linhas: (p: V) => V): Malha {
  const m: Malha = [], s = 2 / n, em = (i: number) => -1 + i * s, w = n + 1, val = new Float64Array(w * w * w);
  for (let k = 0; k < w; k++) for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) val[(k * w + j) * w + i] = F(em(i), em(j), em(k));
  const corte = (a: V, fa: number, b: V, fb: number): V | null => {
    const em = (t: number): V => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])], f0 = Math.max(Math.abs(fa), Math.abs(fb));
    // Regula falsi seguida de bisseção: poucas contas e nenhum degrau.
    let [p, q, fp] = [0, 1, fa], t = fa / (fa - fb), ft = F(...em(t));
    for (let k = 0; k < 12 && Math.abs(ft) > 1e-6 * f0; k++) { if (ft < 0 === fp < 0) { p = t; fp = ft; } else q = t; t = (p + q) / 2; ft = F(...em(t)); }
    return Math.abs(ft) <= f0 * 0.5 ? em(t) : null; // num polo o valor não encolhe
  };
  const normal = (p: V): V => { const d = s / 40, g = (i: number) => { const a = [...p] as V, b = [...p] as V; a[i] += d; b[i] -= d; return F(...a) - F(...b); }, r: V = [g(0), g(1), g(2)]; return ok(r) ? unit(r) : [0, 0, 0]; };
  const CANTO = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
  for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const v = CANTO.map(([a, b, c]) => val[((k + c) * w + j + b) * w + i + a]);
    let neg = 0; for (const x of v) { if (Number.isNaN(x)) { neg = 0; break; } if (x < 0) neg++; }
    if (!neg || neg === 8) continue;
    const c = CANTO.map(([a, b, d]): V => [em(i + a), em(j + b), em(k + d)]);
    for (const t of TETRAS) {
      const den = t.filter((x) => v[x] < 0), fora = t.filter((x) => v[x] >= 0);
      if (!den.length || !fora.length) continue;
      const pares = den.length === 1 ? fora.map((x) => [den[0], x]) : fora.length === 1 ? den.map((x) => [x, fora[0]]) : [[den[0], fora[0]], [den[0], fora[1]], [den[1], fora[1]], [den[1], fora[0]]];
      const ps = pares.map(([a, b]) => corte(c[a], v[a], c[b], v[b]));
      if (ps.some((p) => !p)) continue;
      for (const tri of ps.length === 3 ? [[0, 1, 2]] : [[0, 1, 2], [0, 2, 3]]) for (const x of tri) m.push(...ps[x]!, ...normal(ps[x]!), ...linhas(ps[x]!));
    }
  }
  return m;
}
/** Tubo pelos pontos; o raio pode mudar ao longo dele, o que também faz cones e esferas. */
export function tubo(pts: V[], raio: (i: number) => number, lados = 8): Malha {
  const m: Malha = []; let lado: V = [0, 0, 0];
  const aneis = pts.map((p, i) => {
    const t = unit(tira(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]));
    // O lado anterior, trazido para o plano deste anel, evita que o tubo torça.
    const k = lado[0] * t[0] + lado[1] * t[1] + lado[2] * t[2]; lado = [lado[0] - k * t[0], lado[1] - k * t[1], lado[2] - k * t[2]];
    if (Math.hypot(...lado) < 0.1) lado = cruz(t, Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]);
    lado = unit(lado);
    const o = cruz(t, lado), r = raio(i);
    return Array.from({ length: lados + 1 }, (_, j) => { const a = (2 * Math.PI * j) / lados, c = Math.cos(a), s = Math.sin(a), n: V = [c * lado[0] + s * o[0], c * lado[1] + s * o[1], c * lado[2] + s * o[2]]; return { n, p: [p[0] + r * n[0], p[1] + r * n[1], p[2] + r * n[2]] as V }; });
  });
  for (let i = 1; i < aneis.length; i++) for (let j = 0; j < lados; j++) for (const { p, n } of [aneis[i - 1][j], aneis[i - 1][j + 1], aneis[i][j + 1], aneis[i - 1][j], aneis[i][j + 1], aneis[i][j]]) m.push(...p, ...n, 0.5, 0.5, 0.5);
  return m;
}
type Campo = (x: number, y: number, z: number) => number;
/** Trechos em que a malha de uma superfície cruza G = 0. Com a equação F da malha, cada ponto é levado até as duas superfícies. */
export function cruzamento(m: ArrayLike<number>, F: Campo | null, G: Campo): [V, V][] {
  const r: [V, V][] = [], grad = (f: Campo, p: V): V => { const d = 1e-5; return [f(p[0] + d, p[1], p[2]) - f(p[0] - d, p[1], p[2]), f(p[0], p[1] + d, p[2]) - f(p[0], p[1] - d, p[2]), f(p[0], p[1], p[2] + d) - f(p[0], p[1], p[2] - d)].map((v) => v / (2 * d)) as V; };
  const assenta = (p0: V): V => {
    let p = p0; if (!F) return p;
    for (let k = 0; k < 4; k++) {
      const f = F(...p), g = G(...p), a = grad(F, p), b = grad(G, p), aa = a[0] ** 2 + a[1] ** 2 + a[2] ** 2, bb = b[0] ** 2 + b[1] ** 2 + b[2] ** 2, ab = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], det = aa * bb - ab * ab;
      const s = (f * bb - g * ab) / det, t = (g * aa - f * ab) / det; p = [p[0] - s * a[0] - t * b[0], p[1] - s * a[1] - t * b[1], p[2] - s * a[2] - t * b[2]];
    }
    return Math.hypot(...tira(p, p0)) < 0.03 ? p : p0;
  };
  for (let i = 0; i + 26 < m.length; i += 27) {
    const ps = [0, 9, 18].map((k): V => [m[i + k], m[i + k + 1], m[i + k + 2]]), v = ps.map((p) => G(...p)), pts: V[] = [];
    if (v.some(Number.isNaN)) continue;
    for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) if (v[a] < 0 !== v[b] < 0) {
      const em = (t: number) => ps[a].map((x, k) => x + t * (ps[b][k] - x)) as V; let [t0, t1] = [0, 1];
      for (let k = 0; k < 8; k++) { const t = (t0 + t1) / 2; if (G(...em(t)) < 0 === v[a] < 0) t0 = t; else t1 = t; }
      const p = em((t0 + t1) / 2); if (Math.abs(G(...p)) <= Math.max(Math.abs(v[a]), Math.abs(v[b])) / 2) pts.push(assenta(p)); // num polo o valor cresce
    }
    if (pts.length === 2 && Math.max(...pts[0].map((x, k) => Math.abs(x + pts[1][k]) / 2)) <= 1) r.push([pts[0], pts[1]]);
  }
  return r;
}
/** Trechos em que duas malhas se cruzam, triângulo a triângulo: serve para superfícies sem equação, com u e v. A precisão é a da malha. */
export function cruzamentoDeMalhas(m: ArrayLike<number>, n: ArrayLike<number>): [V, V][] {
  const N = 32, casa = (x: number) => Math.max(0, Math.min(N - 1, Math.floor(((x + 1) * N) / 2))), grade = new Map<number, number[]>(), r: [V, V][] = [];
  const tri = (a: ArrayLike<number>, i: number) => [0, 9, 18].map((k): V => [a[i + k], a[i + k + 1], a[i + k + 2]]);
  const casas = (t: V[], f: (c: number) => void) => {
    const [lo, hi] = [Math.min, Math.max].map((g) => [0, 1, 2].map((k) => g(t[0][k], t[1][k], t[2][k])));
    if (lo.some((x) => x > 1) || hi.some((x) => x < -1)) return;
    for (let i = casa(lo[0]); i <= casa(hi[0]); i++) for (let j = casa(lo[1]); j <= casa(hi[1]); j++) for (let k = casa(lo[2]); k <= casa(hi[2]); k++) f((i * N + j) * N + k);
  };
  const esc = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  /** Onde os lados do triângulo t furam o plano do triângulo q. */
  const fura = (t: V[], q: V[], nq: V): V[] => {
    const d = t.map((p) => esc(nq, tira(p, q[0]))), pts: V[] = [];
    for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) if (d[a] < 0 !== d[b] < 0) { const k = d[a] / (d[a] - d[b]); pts.push(t[a].map((x, i) => x + k * (t[b][i] - x)) as V); }
    return pts;
  };
  const Q = Array.from({ length: Math.floor(n.length / 27) }, (_, i) => { const t = tri(n, i * 27); return { t, n: cruz(tira(t[1], t[0]), tira(t[2], t[0])) }; });
  Q.forEach(({ t }, i) => casas(t, (c) => { const l = grade.get(c); if (l) l.push(i); else grade.set(c, [i]); }));
  for (let i = 0; i + 26 < m.length; i += 27) {
    const t = tri(m, i), nt = cruz(tira(t[1], t[0]), tira(t[2], t[0])), perto = new Set<number>();
    casas(t, (c) => { for (const x of grade.get(c) ?? []) perto.add(x); });
    for (const x of perto) {
      const q = Q[x], a = fura(t, q.t, q.n); if (a.length < 2) continue;
      const b = fura(q.t, t, nt); if (b.length < 2) continue;
      // Os dois trechos estão na mesma reta; o encontro é a parte comum.
      const rumo = cruz(nt, q.n), por = (l: V[]) => l.sort((p, o) => esc(rumo, p) - esc(rumo, o)), [a0, a1] = por(a), [b0, b1] = por(b);
      const ini = esc(rumo, a0) > esc(rumo, b0) ? a0 : b0, fim = esc(rumo, a1) < esc(rumo, b1) ? a1 : b1;
      if (esc(rumo, ini) < esc(rumo, fim) && Math.max(...ini.map((v, k) => Math.abs(v + fim[k]) / 2)) <= 1) r.push([ini, fim]);
    }
  }
  return r;
}
const esfera = (c: V, r: number) => tubo(Array.from({ length: 13 }, (_, i): V => [c[0], c[1], c[2] - r * Math.cos((Math.PI * i) / 12)]), (i) => r * Math.sin((Math.PI * i) / 12), 16);

/** Equação de superfície no espaço; sem o z, y = x² é um cilindro. */
const igualdade = (o: Objeto): N | null => (o.tipo === 'funcao' ? menos(letra('y'), o.n) : o.tipo === 'deitada' ? menos(letra('x'), o.n) : o.tipo === 'implicita' && o.op === '=' ? o.n : null);

const VERT = `#version 300 es
in vec3 p; in vec3 n; in vec3 q; uniform vec4 giro; uniform vec2 esc; out vec3 vp; out vec3 vn; out vec3 vq;
vec3 vira(vec3 a) { float x = a.x * giro.x - a.y * giro.y, y = a.x * giro.y + a.y * giro.x; return vec3(x, a.z * giro.z + y * giro.w, y * giro.z - a.z * giro.w); }
void main() { vec3 v = vira(p); vp = p; vq = q; vn = vira(n); gl_Position = vec4(v.xy * esc, v.z * 0.5, 1.0 + v.z * 0.2); }`;
const FRAG = `#version 300 es
precision highp float; in vec3 vp; in vec3 vn; in vec3 vq; uniform vec3 cor; uniform float luz; out vec4 saida;
void main() {
  if (max(abs(vp.x), max(abs(vp.y), abs(vp.z))) > 1.002) discard;
  if (luz < 0.5) { saida = vec4(cor, 1.0); return; }
  float t = length(vn) < 0.1 ? 0.6 : abs(dot(normalize(vn), normalize(vec3(-0.35, 0.75, -0.55))));
  vec3 f = fwidth(vq), d = abs(fract(vq - 0.5) - 0.5) / max(f, vec3(1e-9));
  vec3 usa = step(vec3(1e-5), f); d = mix(vec3(9.0), d, usa);
  float risco = 1.0 - smoothstep(0.4, 1.3, min(d.x, min(d.y, d.z)));
  saida = vec4(mix(cor * (0.32 + 0.68 * t), cor * 0.22, risco * 0.55), 1.0);
}`;

export class Espaco {
  vista = { ...PADRAO };
  marcas: Marca3[] = [];
  /** Plano tangente a mostrar, em volta de um ponto. */
  tangente: { f: (x: number, y: number) => number; x: number; y: number } | null = null;
  /** Curvas de encontro a desenhar, em coordenadas do gráfico. */
  private curvas: [V, V][] = []; private vezCurvas = 0;
  private itens: Item[] = []; private e: Letras = {}; private aberta = -1; private w = 1; private h = 1;
  private malhas: { i: number; m: Float32Array; cor: string; buf: WebGLBuffer | null; chave: string }[] = []; private pedido = 0;
  private gl: WebGL2RenderingContext | null = null; private prog!: WebGLProgram; private dedos = new Map<number, [number, number]>();
  private cv: HTMLCanvasElement; private capa: HTMLCanvasElement; private aoTocar: (i: number, x: number, y: number) => void; private aoMover: () => void;

  constructor(cv: HTMLCanvasElement, capa: HTMLCanvasElement, aoTocar: (i: number, x: number, y: number) => void, aoMover: () => void) {
    this.cv = cv; this.capa = capa; this.aoTocar = aoTocar; this.aoMover = aoMover;
    let andou = 0;
    const onde = (ev: PointerEvent): [number, number] => { const c = cv.getBoundingClientRect(); return [ev.clientX - c.left, ev.clientY - c.top]; };
    cv.onpointerdown = (ev) => { cv.setPointerCapture(ev.pointerId); if (!this.dedos.size) andou = 0; this.dedos.set(ev.pointerId, onde(ev)); };
    cv.onpointermove = (ev) => {
      const antes = this.dedos.get(ev.pointerId); if (!antes) return;
      const p = onde(ev), outro = [...this.dedos].find(([k]) => k !== ev.pointerId)?.[1];
      andou += Math.hypot(p[0] - antes[0], p[1] - antes[1]); this.dedos.set(ev.pointerId, p);
      if (outro) { andou = 99; this.zoom(Math.hypot(p[0] - outro[0], p[1] - outro[1]) / (Math.hypot(antes[0] - outro[0], antes[1] - outro[1]) || 1)); return; }
      this.vista.az += (p[0] - antes[0]) * 0.009; this.vista.el = Math.min(Math.PI / 2, Math.max(-Math.PI / 2, this.vista.el + (p[1] - antes[1]) * 0.009));
      this.redesenhar();
    };
    cv.onpointerup = (ev) => { const p = this.dedos.get(ev.pointerId); if (p && andou < 8 && this.dedos.size === 1) this.toque(p); this.dedos.delete(ev.pointerId); };
    cv.onpointercancel = (ev) => this.dedos.delete(ev.pointerId);
    cv.onwheel = (ev) => { ev.preventDefault(); this.zoom(Math.exp(-ev.deltaY / 600)); };
    // O Android pode tomar a placa de vídeo de volta com o app em segundo plano.
    cv.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); this.gl = null; }); cv.addEventListener('webglcontextrestored', () => { this.iniciar(); this.redesenhar(); });
    this.iniciar();
    new ResizeObserver(() => this.redesenhar()).observe(cv);
  }
  private iniciar() {
    const gl = this.gl = this.cv.getContext('webgl2', { antialias: true }); if (!gl) return;
    this.prog = gl.createProgram()!;
    for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) { const sh = gl.createShader(t)!; gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(this.prog, sh); }
    ['p', 'n', 'q'].forEach((n, i) => gl.bindAttribLocation(this.prog, i, n));
    gl.linkProgram(this.prog); gl.useProgram(this.prog); gl.enable(gl.DEPTH_TEST);
    for (let i = 0; i < 3; i++) gl.enableVertexAttribArray(i);
    this.malhas = [];
  }

  // Do mundo para a caixa de −1 a 1, e dela para a tela.
  private n(x: number, y: number, z: number): V { const { L, Lz, z: c } = this.vista; return [x / L, y / L, (z - c) / Lz]; }
  private get escala(): [number, number] { const k = Math.min(this.w, this.h * 1.12) * 0.33; return [(2 * k) / this.w, (2 * k) / this.h]; }
  private tela2(p: V): [number, number, number] {
    const { az, el } = this.vista, x = p[0] * Math.cos(az) - p[1] * Math.sin(az), y = p[0] * Math.sin(az) + p[1] * Math.cos(az), up = p[2] * Math.cos(el) + y * Math.sin(el), f = y * Math.cos(el) - p[2] * Math.sin(el), w = 1 + f * 0.2, [ex, ey] = this.escala;
    return [(((x * ex) / w + 1) / 2) * this.w, ((1 - (up * ey) / w) / 2) * this.h, f];
  }
  get tela(): [number, number, number, number] { const { L } = this.vista; return [-L, L, -L, L]; }

  zoom(k: number) { const v = this.vista; if (v.L / k > 1e6 || v.L / k < 1e-5) return; v.L /= k; v.Lz /= k; this.redesenhar(); this.aoMover(); }
  centralizar() { this.vista = { ...PADRAO }; this.redesenhar(); this.aoMover(); }
  /** Muda só a escala de z, para as superfícies z = f(x, y) caberem na caixa. */
  ajustarAltura() {
    const { L } = this.vista, zs: number[] = [];
    for (const { o, oculta } of this.itens) if (!oculta && o.tipo === 'superficie') { const k = { ...this.e }, f = compilar(o.n); for (let i = 0; i <= 40; i++) for (let j = 0; j <= 40; j++) { k.x = -L + (i * L) / 20; k.y = -L + (j * L) / 20; const z = f(k); if (Number.isFinite(z)) zs.push(z); } }
    if (!zs.length) return;
    zs.sort((a, b) => a - b);
    let [lo, hi] = [zs[0], zs[zs.length - 1]]; const c = Math.floor(zs.length * 0.02), [l2, h2] = [zs[c], zs[zs.length - 1 - c]];
    if (hi - lo > 5 * (h2 - l2) && h2 > l2) [lo, hi] = [l2, h2];
    if (hi - lo < 1e-9 * Math.max(1, Math.abs(hi))) { lo -= 1; hi += 1; }
    this.vista.z = (lo + hi) / 2; this.vista.Lz = ((hi - lo) / 2) * 1.05; this.redesenhar(); this.aoMover();
  }
  mostrar(itens: Item[], e: Letras) { this.itens = itens; this.e = e; this.redesenhar(); }
  redesenhar() { this.pedido ||= requestAnimationFrame(() => { this.pedido = 0; this.desenhar(); }); }

  /** A superfície escrita como F = 0 na caixa de −1 a 1; null para as que têm u e v. */
  private campo(o: Objeto): Campo | null {
    const zero = o.tipo === 'superficie' ? menos(letra('z'), o.n) : igualdade(o); if (!zero) return null;
    const { L, Lz, z: c } = this.vista, k = { ...this.e }, f = compilar(zero);
    return (x, y, z) => { k.x = x * L; k.y = y * L; k.z = c + z * Lz; return f(k); };
  }
  /** Curvas em que a superfície i corta as outras visíveis, com o comprimento dentro da caixa. Devolve null quando as duas têm u e v. */
  encontros(i: number): { k: number; tamanho: number }[] {
    const { L, Lz, z: c } = this.vista, mundo = (p: V): V => [p[0] * L, p[1] * L, c + p[2] * Lz], eu = this.itens[i].o, ehSup = (o: Objeto) => o.tipo === 'malha' || o.tipo === 'superficie' || !!igualdade(o), r: { k: number; tamanho: number }[] = [];
    this.curvas = []; this.vezCurvas++;
    if (ehSup(eu)) this.itens.forEach(({ o, oculta }, k) => {
      if (k === i || oculta || !ehSup(o)) return;
      const F = this.campo(eu), G = this.campo(o);
      const s = (G ? cruzamento(this.malha(eu), F, G) : F ? cruzamento(this.malha(o), G, F) : cruzamentoDeMalhas(this.malha(eu), this.malha(o))).map(([a, b]): [V, V] => [mundo(a), mundo(b)]);
      for (const t of s) this.curvas.push(t);
      r.push({ k, tamanho: s.reduce((t, [a, b]) => t + Math.hypot(...tira(a, b)), 0) });
    });
    this.redesenhar();
    return r;
  }
  semEncontros() { this.curvas = []; this.vezCurvas++; }

  private malha(o: Objeto): Malha {
    const { e } = this, { L } = this.vista, passo = escala125(L / 5), k = { ...e }, val = (n: N) => compilar(n)(e);
    if (o.tipo === 'superficie') { const f = compilar(o.n); return superficie((x, y) => { k.x = x; k.y = y; return this.n(x, y, f(k)); }, [-L, L], [-L, L], 90, 90, (x, y) => [x / passo, y / passo, 0.5]); }
    if (o.tipo === 'malha') { const [a, b, c] = o.xs.map(compilar), u = o.u.map(val), v = o.v.map(val), nu = 96, nv = 72; return superficie((s, t) => { k.u = s; k.v = t; return this.n(a(k), b(k), c(k)); }, u, v, nu, nv, (s, t) => [((s - u[0]) / (u[1] - u[0])) * 24, ((t - v[0]) / (v[1] - v[0])) * 18, 0.5]); }
    if (igualdade(o)) { const { Lz, z: c } = this.vista, pz = escala125(Lz / 5); return implicita(this.campo(o)!, 44, (p) => [(p[0] * L) / passo, (p[1] * L) / passo, (c + p[2] * Lz) / pz]); }
    if (o.tipo === 'curva') {
      const fs = o.xs.map((n) => funcaoDe(n, o.letra, e)), [a, b] = o.t.map(val), r: Malha = []; let pts: V[] = [];
      const fecha = () => { if (pts.length > 1) for (const x of tubo(pts, () => 0.014)) r.push(x); pts = []; };
      for (let i = 0; i <= 700; i++) { const t = a + ((b - a) * i) / 700, p = this.n(fs[0](t), fs[1](t), fs[2]?.(t) ?? 0); if (ok(p) && Math.max(...p.map(Math.abs)) < 1.2) pts.push(p); else fecha(); }
      fecha();
      return r;
    }
    if (o.tipo === 'ponto' || o.tipo === 'vetor') {
      const [x, y, z = 0] = o.xs.map(val), p = this.n(x, y, z); if (!ok(p)) return [];
      if (o.tipo === 'ponto') return esfera(p, 0.035);
      const a = this.n(0, 0, 0), d = tira(p, a), l = Math.hypot(...d); if (!l) return [];
      const c = Math.min(0.12, l / 2), em = (s: number): V => [a[0] + d[0] * s, a[1] + d[1] * s, a[2] + d[2] * s];
      return [...tubo([em(0), em(1 - c / l)], () => 0.014), ...tubo([em(1 - c / l), em(1)], (i) => (i ? 0 : 0.045), 14), ...tubo([em(1 - c / l), em(1 - c / l + 0.001)], (i) => (i ? 0.045 : 0), 14)];
    }
    return [];
  }

  /** Refaz só as malhas que mudaram. */
  private recalcular(gl: WebGL2RenderingContext) {
    const { L, Lz, z } = this.vista, antes = new Map(this.malhas.map((m) => [m.chave, m]));
    const pega = (i: number, cor: string, oque: unknown, faz: () => Malha) => {
      const chave = `${i}${JSON.stringify([oque, L, Lz, z])}`, velha = antes.get(chave);
      if (velha) { antes.delete(chave); return { ...velha, cor }; }
      const m = new Float32Array(faz()), buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, m, gl.STATIC_DRAW);
      return { i, m, cor, buf, chave };
    };
    this.malhas = this.itens.flatMap(({ o, cor, oculta }, i) => (oculta || ['vazia', 'erro', 'controle', 'conta'].includes(o.tipo) ? [] : [pega(i, cor, [o, this.e], () => this.malha(o))]));
    if (this.tangente) { const { f, x, y } = this.tangente, l = L * 0.4; this.malhas.push(pega(-1, '#e6eef5', [x, y, f(0, 0), f(1, 0), f(0, 1)], () => superficie((a, b) => this.n(a, b, f(a, b)), [x - l, x + l], [y - l, y + l], 12, 12, () => [0.5, 0.5, 0.5]))); }
    if (this.curvas.length) this.malhas.push(pega(-2, '#ffffff', this.vezCurvas, () => this.curvas.flatMap(([a, b]) => tubo([this.n(...a), this.n(...b)], () => 0.013, 6))));
    for (const m of antes.values()) gl.deleteBuffer(m.buf);
  }

  private desenhar() {
    const { cv, capa, gl } = this, w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, window.devicePixelRatio || 1);
    if (!w || !h) return;
    this.w = w; this.h = h;
    for (const c of [cv, capa]) if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    const g = capa.getContext('2d')!; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.font = `14px ${getComputedStyle(document.documentElement).fontFamily}`;
    if (!gl) { g.fillStyle = '#ffffff'; g.fillText('Este aparelho não abriu o desenho em 3D.', 16, 30); return; }
    this.recalcular(gl);
    const { az, el } = this.vista, [ex, ey] = this.escala, u = (n: string) => gl.getUniformLocation(this.prog, n), pinta = (c: string) => { const v = parseInt(c.slice(1), 16); gl.uniform3f(u('cor'), (v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255); };
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(11 / 255, 22 / 255, 34 / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(u('giro'), Math.cos(az), Math.sin(az), Math.cos(el), Math.sin(el)); gl.uniform2f(u('esc'), ex, ey);
    const aponta = () => [0, 12, 24].forEach((o, i) => gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, o));
    gl.uniform1f(u('luz'), 1);
    for (const m of this.malhas) { gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); aponta(); pinta(m.cor); gl.drawArrays(gl.TRIANGLES, 0, m.m.length / 9); }
    this.eixos(gl, g, u, pinta, aponta);
    for (const [i, m] of this.marcas.entries()) {
      const p = this.n(m.x, m.y, m.z); if (Math.max(...p.map(Math.abs)) > 1.01) continue;
      const [x, y] = this.tela2(p); g.fillStyle = '#ffffff'; g.strokeStyle = '#0b1622'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.stroke();
      if (i === this.aberta || (this.marcas.length === 1 && this.aberta < 0)) { const l = g.measureText(m.texto).width + 16, a = Math.max(4, Math.min(w - l - 66, x + 10)), b = Math.max(4, y - 38); g.fillStyle = '#0b1622e6'; g.strokeStyle = '#86a5c2'; g.lineWidth = 1; g.beginPath(); g.roundRect(a, b, l, 28, 6); g.fill(); g.stroke(); g.fillStyle = '#ffffff'; g.fillText(m.texto, a + 8, b + 19); }
    }
  }

  /** Piso quadriculado em z = 0 (ou no fundo da caixa), eixos e números. */
  private eixos(gl: WebGL2RenderingContext, g: CanvasRenderingContext2D, u: (n: string) => WebGLUniformLocation | null, pinta: (c: string) => void, aponta: () => void) {
    const { L, Lz, z: c } = this.vista, sx = escala125(L / 3), sz = escala125(Lz / 3), z0 = Math.abs(c) <= Lz ? this.n(0, 0, 0)[2] : -1, piso: number[] = [], eixo: number[] = [];
    const poe = (v: number[], a: V, b: V) => v.push(...a, 0, 0, 0, 0, 0, 0, ...b, 0, 0, 0, 0, 0, 0);
    for (let k = -Math.floor(L / sx); k <= L / sx; k++) { const p = (k * sx) / L; poe(piso, [p, -1, z0], [p, 1, z0]); poe(piso, [-1, p, z0], [1, p, z0]); }
    const pontas: [V, V, string, string][] = [[[-1, 0, z0], [1, 0, z0], 'x', '#ff8f87'], [[0, -1, z0], [0, 1, z0], 'y', '#8fdc72'], [[0, 0, -1], [0, 0, 1], 'z', '#7db8ff']];
    const linhas = (v: number[], cor: string) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STREAM_DRAW); aponta(); pinta(cor); gl.drawArrays(gl.LINES, 0, v.length / 9); gl.deleteBuffer(b); };
    gl.uniform1f(u('luz'), 0);
    for (const [a, b, , cor] of pontas) { eixo.length = 0; poe(eixo, a, b); linhas(eixo, cor); } // antes do piso, que passa pelas mesmas retas
    linhas(piso, '#2c4b66');
    g.textAlign = 'center';
    for (const [, b, nome, cor] of pontas) { const [x, y] = this.tela2([b[0] * 1.09, b[1] * 1.09, nome === 'z' ? 1.09 : b[2]]); g.fillStyle = cor; g.font = g.font.replace('14px', 'bold 18px'); g.fillText(nome, x, y + 6); g.font = g.font.replace(/(?:bold|700) 18px/, '14px'); }
    g.fillStyle = '#c3d8ee';
    for (let k = -Math.floor(L / sx); k <= L / sx; k++) if (k && Math.abs(k * sx) < L * 0.98) { const p = (k * sx) / L; for (const v of [[p, 0, z0], [0, p, z0]] as V[]) { const [x, y] = this.tela2(v); g.fillText(mostrar(k * sx), x, y + 16); } }
    for (let k = Math.ceil((c - Lz) / sz); k <= (c + Lz) / sz; k++) { const v = k * sz; if (Math.abs(v - c) > Lz * 0.98 || (!k && z0 !== -1)) continue; const [x, y] = this.tela2(this.n(0, 0, v)); g.textAlign = 'right'; g.fillText(mostrar(v), x - 6, y + 5); }
    g.textAlign = 'left';
  }

  /** Acha a linha tocada pelo vértice desenhado mais à frente perto do dedo. */
  private toque([x, y]: [number, number]) {
    const k = this.marcas.findIndex((m) => { const p = this.tela2(this.n(m.x, m.y, m.z)); return Math.hypot(p[0] - x, p[1] - y) < 24; });
    if (k >= 0) { this.aberta = this.aberta === k ? -1 : k; this.redesenhar(); return; }
    this.aberta = -1;
    let i = -1, frente = Infinity, onde: V = [0, 0, 0];
    for (const m of this.malhas) if (m.i >= 0) for (let j = 0; j < m.m.length; j += 9) {
      const p: V = [m.m[j], m.m[j + 1], m.m[j + 2]]; if (Math.max(Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2])) > 1) continue;
      const [a, b, f] = this.tela2(p);
      if (f < frente && Math.hypot(a - x, b - y) < 12) { frente = f; i = m.i; onde = p; }
    }
    const { L } = this.vista, r = (v: number) => Number((v * L).toPrecision(3));
    this.aoTocar(i, r(onde[0]), r(onde[1]));
  }
}
