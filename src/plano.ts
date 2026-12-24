// Gráfico de duas dimensões da área de matemática: desenho, arrasto, pinça e toque nas curvas.
import { compilar, contorno, funcaoDaLinha, funcaoDe, mostrar, tracar, type Letras, type Objeto } from './calculo.ts';
import { escala125, linha, preparar } from './grafico.ts';

export interface Item { o: Objeto; cor: string; oculta: boolean }
export interface Marca { x: number; y: number; texto: string }
type P2 = [number, number];
const PADRAO = { x: 0, y: 0, px: 48, py: 48 };

export class Plano {
  vista = { ...PADRAO };
  marcas: Marca[] = [];
  /** Ponto que anda pela função escolhida. */
  traco: { i: number; x: number } | null = null;
  tangente: ((x: number) => number) | null = null;
  area: { i: number; a: number; b: number } | null = null;
  private itens: Item[] = []; private e: Letras = {}; private escolhido = -1; private aberta: Marca | null = null;
  private riscos: { i: number; pts: P2[] }[] = []; private pedido = 0; private dedos = new Map<number, P2>(); private w = 1; private h = 1;
  private cv: HTMLCanvasElement; private aoTocar: (i: number, x: number) => void; private aoMover: () => void;

  constructor(cv: HTMLCanvasElement, aoTocar: (i: number, x: number) => void, aoMover: () => void) {
    this.cv = cv; this.aoTocar = aoTocar; this.aoMover = aoMover;
    let andou = 0, puxa = false;
    const onde = (ev: PointerEvent | WheelEvent): P2 => { const c = cv.getBoundingClientRect(); return [ev.clientX - c.left, ev.clientY - c.top]; };
    cv.onpointerdown = (ev) => {
      cv.setPointerCapture(ev.pointerId); const p = onde(ev);
      if (!this.dedos.size) { andou = 0; const t = this.pontoDoTraco(); puxa = !!t && Math.hypot(this.X(t[0]) - p[0], this.Y(t[1]) - p[1]) < 30; } else puxa = false;
      this.dedos.set(ev.pointerId, p);
    };
    cv.onpointermove = (ev) => {
      const antes = this.dedos.get(ev.pointerId); if (!antes) return;
      const p = onde(ev), outro = [...this.dedos].find(([k]) => k !== ev.pointerId)?.[1];
      andou += Math.hypot(p[0] - antes[0], p[1] - antes[1]);
      this.dedos.set(ev.pointerId, p);
      if (outro) {
        andou = 99;
        this.zoom(Math.hypot(p[0] - outro[0], p[1] - outro[1]) / (Math.hypot(antes[0] - outro[0], antes[1] - outro[1]) || 1), (antes[0] + outro[0]) / 2, (antes[1] + outro[1]) / 2);
        this.mover((p[0] - antes[0]) / 2, (p[1] - antes[1]) / 2);
      } else if (puxa && this.traco) this.aoTocar(this.traco.i, this.arredonda(this.mx(p[0])));
      else this.mover(p[0] - antes[0], p[1] - antes[1]);
    };
    cv.onpointerup = (ev) => { const p = this.dedos.get(ev.pointerId); if (p && andou < 8 && this.dedos.size === 1) this.toque(p); this.dedos.delete(ev.pointerId); };
    cv.onpointercancel = (ev) => this.dedos.delete(ev.pointerId);
    cv.onwheel = (ev) => { ev.preventDefault(); this.zoom(Math.exp(-ev.deltaY / 600), ...onde(ev)); };
    new ResizeObserver(() => this.redesenhar()).observe(cv);
  }

  private X(x: number) { return this.w / 2 + (x - this.vista.x) * this.vista.px; }
  private Y(y: number) { return Math.min(1e5, Math.max(-1e5, this.h / 2 - (y - this.vista.y) * this.vista.py)); }
  private mx(p: number) { return this.vista.x + (p - this.w / 2) / this.vista.px; }
  private my(p: number) { return this.vista.y - (p - this.h / 2) / this.vista.py; }
  /** Um valor redondo dentro do mesmo ponto da tela. */
  private arredonda(x: number) { const p = 10 ** Math.floor(Math.log10(2 / this.vista.px)); return Number((Math.round(x / p) * p).toPrecision(12)); }
  get tela(): [number, number, number, number] { return [this.mx(0), this.mx(this.w), this.my(this.h), this.my(0)]; }

  mover(dx: number, dy: number) { this.vista.x -= dx / this.vista.px; this.vista.y += dy / this.vista.py; this.moveu(); }
  zoom(k: number, px = this.w / 2, py = this.h / 2) {
    const v = this.vista, x = this.mx(px), y = this.my(py);
    if (Math.min(v.px, v.py) * k < 1e-6 || Math.max(v.px, v.py) * k > 1e9) return;
    v.px *= k; v.py *= k; v.x = x - (px - this.w / 2) / v.px; v.y = y + (py - this.h / 2) / v.py;
    this.moveu();
  }
  centralizar() { this.vista = { ...PADRAO }; this.moveu(); }
  /** Muda só a escala vertical, para as funções visíveis caberem na altura. */
  ajustarAltura() {
    const ys = this.itens.flatMap(({ o, oculta }) => { if (oculta || o.tipo !== 'funcao') return []; const f = funcaoDaLinha(o, this.e), [a, b] = this.tela; return Array.from({ length: 400 }, (_, i) => f(a + ((b - a) * i) / 399)).filter(Number.isFinite); }).sort((a, b) => a - b);
    if (!ys.length) return;
    // Perto de um polo a função dispara: ficam de fora os 2 % de cada ponta quando eles esticam demais a escala.
    let [lo, hi] = [ys[0], ys[ys.length - 1]]; const c = Math.floor(ys.length * 0.02), [l2, h2] = [ys[c], ys[ys.length - 1 - c]];
    if (hi - lo > 5 * (h2 - l2) && h2 > l2) [lo, hi] = [l2, h2];
    if (hi - lo < 1e-9 * Math.max(1, Math.abs(hi))) { lo -= 1; hi += 1; }
    this.vista.y = (lo + hi) / 2; this.vista.py = this.h / ((hi - lo) * 1.2);
    this.moveu();
  }
  private moveu() { this.redesenhar(); this.aoMover(); }

  mostrar(itens: Item[], e: Letras, escolhido: number) { this.itens = itens; this.e = e; this.escolhido = escolhido; this.redesenhar(); }
  redesenhar() { this.pedido ||= requestAnimationFrame(() => { this.pedido = 0; this.desenhar(); }); }
  private pontoDoTraco(): P2 | null {
    const o = this.traco && this.itens[this.traco.i]?.o;
    return o && o.tipo === 'funcao' ? [this.traco!.x, funcaoDaLinha(o, this.e)(this.traco!.x)] : null;
  }

  private toque(p: P2) {
    const perto = this.marcas.find((m) => Math.hypot(this.X(m.x) - p[0], this.Y(m.y) - p[1]) < 24);
    this.aberta = perto && perto !== this.aberta ? perto : null;
    if (perto) { this.redesenhar(); return; }
    let i = -1, melhor = 26;
    for (const r of this.riscos) r.pts.forEach((b, k) => {
      const a = r.pts[k - 1] ?? b, dx = b[0] - a[0], dy = b[1] - a[1], t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]);
      if (d < melhor) { melhor = d; i = r.i; }
    });
    this.aoTocar(i, this.arredonda(this.mx(p[0])));
  }

  private desenhar() {
    const pr = preparar(this.cv); if (!pr) return;
    const { g, w, h } = pr; this.w = w; this.h = h;
    const [x0, x1, y0, y1] = this.tela;
    this.malha(g);
    this.riscos = [];
    g.lineJoin = g.lineCap = 'round';
    if (this.area) {
      const { i, a, b } = this.area, o = this.itens[i]?.o;
      if (o?.tipo === 'funcao') {
        const [p, q] = [Math.max(x0, Math.min(a, b)), Math.min(x1, Math.max(a, b))];
        g.fillStyle = `${this.itens[i].cor}55`;
        if (q > p) for (const r of tracar(funcaoDaLinha(o, this.e), p, q, 400, y1 - y0)) { g.beginPath(); g.moveTo(this.X(r[0][0]), this.Y(0)); for (const [x, y] of r) g.lineTo(this.X(x), this.Y(y)); g.lineTo(this.X(r[r.length - 1][0]), this.Y(0)); g.fill(); }
      }
    }
    this.itens.forEach((it, i) => { if (!it.oculta) this.objeto(g, it, i, [x0, x1, y0, y1]); });
    const t = this.pontoDoTraco();
    if (t && Number.isFinite(t[1])) {
      if (this.tangente) { g.setLineDash([10, 7]); g.lineWidth = 2; linha(g, 0, this.Y(this.tangente(x0)), w, this.Y(this.tangente(x1)), '#ffffff'); g.setLineDash([]); }
      this.bola(g, t, '#ffffff', 8); this.rotulo(g, t, `(${mostrar(t[0], 5)}; ${mostrar(t[1], 5)})`);
    }
    for (const m of this.marcas) this.bola(g, [m.x, m.y], this.itens[this.escolhido]?.cor ?? '#ffffff', 6);
    if (this.aberta && this.marcas.some((m) => m.x === this.aberta!.x && m.y === this.aberta!.y)) this.rotulo(g, [this.aberta.x, this.aberta.y], this.aberta.texto);
  }

  private malha(g: CanvasRenderingContext2D) {
    const { w, h } = this, [x0, x1, y0, y1] = this.tela, sx = escala125(72 / this.vista.px), sy = escala125(56 / this.vista.py), ox = this.X(0), oy = this.Y(0);
    g.lineWidth = 1;
    const riscas = (a: number, b: number, s: number, f: (v: number) => void) => { for (let k = Math.ceil(a / s); k <= b / s; k++) f(k * s); };
    riscas(x0, x1, sx / 5, (x) => linha(g, this.X(x), 0, this.X(x), h, '#12263a')); riscas(y0, y1, sy / 5, (y) => linha(g, 0, this.Y(y), w, this.Y(y), '#12263a'));
    riscas(x0, x1, sx, (x) => linha(g, this.X(x), 0, this.X(x), h, '#23405a')); riscas(y0, y1, sy, (y) => linha(g, 0, this.Y(y), w, this.Y(y), '#23405a'));
    g.lineWidth = 2; linha(g, ox, 0, ox, h, '#86a5c2'); linha(g, 0, oy, w, oy, '#86a5c2');
    g.fillStyle = '#c3d8ee';
    // Os números acompanham o eixo e param na beirada quando ele sai da tela.
    const ty = Math.min(h - 8, Math.max(18, oy + 18));
    g.textAlign = 'center';
    riscas(x0, x1, sx, (x) => { if (Math.abs(x) > sx / 2) g.fillText(mostrar(x), this.X(x), ty); });
    riscas(y0, y1, sy, (y) => {
      if (Math.abs(y) < sy / 2) return;
      const s = mostrar(y), larg = g.measureText(s).width, tx = Math.min(w - 6, Math.max(larg + 6, ox - 7));
      if (Math.abs(this.Y(y) + 5 - ty) < 16) return;
      g.textAlign = 'right'; g.fillText(s, tx, this.Y(y) + 5);
    });
    g.textAlign = 'left';
  }
  private bola(g: CanvasRenderingContext2D, [x, y]: P2, cor: string, r: number) { g.fillStyle = cor; g.strokeStyle = '#0b1622'; g.lineWidth = 2; g.beginPath(); g.arc(this.X(x), this.Y(y), r, 0, 7); g.fill(); g.stroke(); }
  private rotulo(g: CanvasRenderingContext2D, [x, y]: P2, texto: string) {
    if (this.X(x) < 0 || this.X(x) > this.w || this.Y(y) < 0 || this.Y(y) > this.h) return;
    const l = g.measureText(texto).width + 16, px = Math.min(this.w - l - 66 /* botões de zoom */, Math.max(4, this.X(x) + 10)), py = Math.min(this.h - 32, Math.max(4, this.Y(y) - 38));
    g.fillStyle = '#0b1622e6'; g.strokeStyle = '#86a5c2'; g.lineWidth = 1; g.beginPath(); g.roundRect(px, py, l, 28, 6); g.fill(); g.stroke();
    g.fillStyle = '#ffffff'; g.fillText(texto, px + 8, py + 19);
  }

  private objeto(g: CanvasRenderingContext2D, { o, cor }: Item, i: number, tela: [number, number, number, number]) {
    const [x0, x1, y0, y1] = tela, { w, h, e } = this, forte = i === this.escolhido;
    g.strokeStyle = g.fillStyle = cor; g.lineWidth = forte ? 4 : 2.5;
    const risca = (pts: P2[]) => { if (pts.length < 2) return; g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); this.riscos.push({ i, pts }); };
    if (o.tipo === 'funcao') {
      const lim = o.x?.map((n) => compilar(n)(e)), a = Math.max(x0, lim?.[0] ?? x0), b = Math.min(x1, lim?.[1] ?? x1);
      if (b > a) for (const r of tracar(funcaoDe(o.n, 'x', e), a, b, Math.ceil(w), y1 - y0)) risca(r.map(([x, y]) => [this.X(x), this.Y(y)]));
    } else if (o.tipo === 'deitada') {
      for (const r of tracar(funcaoDe(o.n, 'y', e), y0, y1, Math.ceil(h), x1 - x0)) risca(r.map(([y, x]) => [Math.min(1e5, Math.max(-1e5, this.X(x))), this.Y(y)]));
    } else if (o.tipo === 'curva' && o.xs.length === 2) {
      const [fx, fy] = o.xs.map((n) => funcaoDe(n, o.letra, e)), [a, b] = o.t.map((n) => compilar(n)(e));
      let atual: P2[] = [];
      for (let k = 0; k <= 2000; k++) {
        const t = a + ((b - a) * k) / 2000, p: P2 = [this.X(fx(t)), this.Y(fy(t))], u = atual[atual.length - 1];
        if (!Number.isFinite(p[0] + p[1]) || Math.abs(p[0]) > 1e5 || (u && Math.hypot(p[0] - u[0], p[1] - u[1]) > 2 * (w + h))) { risca(atual); atual = []; if (!Number.isFinite(p[0] + p[1])) continue; }
        atual.push(p);
      }
      risca(atual);
    } else if (o.tipo === 'implicita' && !o.tres) {
      const k = { ...e }, f = compilar(o.n), { segs, cheias } = contorno((x, y) => { k.x = x; k.y = y; return f(k); }, tela, Math.ceil(w / 6), Math.ceil(h / 6));
      if (o.op === '<') { g.fillStyle = `${cor}40`; g.beginPath(); for (const p of cheias) { p.forEach(([x, y], q) => (q ? g.lineTo(this.X(x), this.Y(y)) : g.moveTo(this.X(x), this.Y(y)))); g.closePath(); } g.fill(); }
      g.beginPath();
      for (const [a, b, c, d] of segs) { const p: P2 = [this.X(a), this.Y(b)], q: P2 = [this.X(c), this.Y(d)]; g.moveTo(...p); g.lineTo(...q); this.riscos.push({ i, pts: [p, q] }); }
      g.stroke();
    } else if ((o.tipo === 'ponto' || o.tipo === 'vetor') && o.xs.length === 2) {
      const [x, y] = o.xs.map((n) => compilar(n)(e)); if (!Number.isFinite(x + y)) return;
      const p: P2 = [this.X(x), this.Y(y)];
      if (o.tipo === 'vetor') {
        const z: P2 = [this.X(0), this.Y(0)], r = Math.atan2(p[1] - z[1], p[0] - z[0]), l = Math.hypot(p[0] - z[0], p[1] - z[1]), c = Math.min(16, l / 2);
        risca([z, [p[0] - (c / 2) * Math.cos(r), p[1] - (c / 2) * Math.sin(r)]]);
        g.beginPath(); g.moveTo(...p); for (const s of [2.7, -2.7]) g.lineTo(p[0] + c * Math.cos(r + s), p[1] + c * Math.sin(r + s)); g.fill();
      } else { this.bola(g, [x, y], cor, forte ? 9 : 7); this.riscos.push({ i, pts: [p] }); }
      if (o.nome) { g.fillStyle = cor; g.font = g.font.replace('14px', 'bold 17px'); g.fillText(o.nome, p[0] + 11, p[1] - 9); g.font = g.font.replace(/bold 17px/, '14px').replace(/700 17px/, '14px'); }
    }
  }
}
