// Desenho do circuito em SVG, feito para o dedo.
import { CORES_CANAL } from './grafico.ts';
import { ajustes } from './ajustes.ts';
import { colorir } from './fios.ts';
import { nomeCurto, TIPOS, pinoNoMundo, type Leitura, type Peca } from './pecas.ts';
import { espetadas } from './protoboard.ts';
import { areaDa, duplicar, novaPeca, type Fio, type Ponta, type Projeto } from './projeto.ts';
import type { Simulacao } from './simulacao.ts';
import { mostrarValor } from './valor.ts';

/** Encaixa na metade do espaço da grade; sem encaixe, só tira a fração. */
const naGrade = (v: number) => { const g = ajustes.encaixe === 'sim' ? Number(ajustes.passo) / 2 : 1; return Math.round(v / g) * g; };
const ALCANCE = 26; // px de tela em volta de um pino
type Sel = { peca: string } | { pecas: string[] } | { fio: number } | null;
type Gesto =
  | { t: 'fundo'; x: number; y: number; moveu: boolean }
  | { t: 'laco'; x: number; y: number; moveu: boolean; antes: string[] } // retângulo que escolhe várias peças
  | { t: 'peca'; id: string; dx: number; dy: number; x: number; y: number; moveu: boolean; estava: boolean; grupo: string[] }
  | { t: 'pino'; de: Ponta; alvo: Ponta }
  | { t: 'traco'; alvo?: Ponta } // o dedo está desenhando um fio
  | { t: 'botao'; id: string };

export class Esquema {
  sel: Sel = null;
  /** Modo de escolher várias peças: tocar soma ou tira, arrastar no vazio cerca. */
  varias = false;
  sim: Simulacao | null = null;
  aoTocarPino: () => void = () => {};   // tocou num pino com a simulação rodando
  aoMudar: () => void = () => {};       // terminou uma edição que deve ser salva
  aoSelecionar: () => void = () => {};
  aoAcionar: (id: string) => void = () => {}; // botão ou chave durante a simulação
  private p!: Projeto;
  private vista = { x: 0, y: 0, z: 1 };
  private dedos = new Map<number, { x: number; y: number }>();
  private gesto: Gesto | null = null;
  private fio: { de: Ponta; dobras: [number, number][] } | null = null;
  private svg: SVGSVGElement; private dica: HTMLElement;
  private mundo: SVGGElement; private gBase: SVGGElement; private gFios: SVGGElement; private gPecas: SVGGElement; private previa: SVGGElement;

  constructor(svg: SVGSVGElement, dica: HTMLElement) {
    this.svg = svg;
    this.dica = dica;
    const g = (id: string) => svg.querySelector<SVGGElement>(id)!;
    this.mundo = g('#mundo'); this.gBase = g('#base'); this.gFios = g('#fios'); this.gPecas = g('#pecas'); this.previa = g('#previa');
    // O desenho cuida de todos os gestos; sem isto o Chrome engole o primeiro toque num botão depois de arrastar.
    svg.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    svg.addEventListener('pointerdown', (e) => this.desce(e));
    svg.addEventListener('pointermove', (e) => this.move(e));
    svg.addEventListener('pointerup', (e) => this.sobe(e, true));
    svg.addEventListener('pointercancel', (e) => this.sobe(e, false));
    // Painel que abre ou aparelho que gira muda a largura; o teclado só muda a altura.
    let largura = 0;
    new ResizeObserver(() => { const w = svg.clientWidth; if (w && this.p && largura && w !== largura) this.enquadrar(); largura = w || largura; }).observe(svg);
    svg.addEventListener('wheel', (e) => { e.preventDefault(); const q = this.local(e); this.zoom(q.x, q.y, Math.exp(-e.deltaY / 400)); }, { passive: false });
  }

  abrir(p: Projeto) { this.p = p; this.sel = null; this.varias = false; this.fio = null; this.gesto = null; this.desenhar(); }

  // ---- vista
  private local(e: { clientX: number; clientY: number }) {
    const r = this.svg.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  private paraMundo(x: number, y: number) { const v = this.vista; return { x: (x - v.x) / v.z, y: (y - v.y) / v.z }; }
  private zoom(x: number, y: number, k: number) {
    const v = this.vista, z = Math.min(4, Math.max(0.25, v.z * k));
    v.x = x - ((x - v.x) * z) / v.z; v.y = y - ((y - v.y) * z) / v.z; v.z = z;
    this.aplicarVista();
  }
  private aplicarVista() {
    const { x, y, z } = this.vista;
    this.mundo.setAttribute('transform', `translate(${x} ${y}) scale(${z})`);
    const p = Number(ajustes.passo) * z * (z < 0.6 ? 2 : 1);
    this.svg.style.backgroundSize = `${p}px ${p}px`;
    if (p < 9) this.svg.style.backgroundImage = 'none'; else this.svg.style.removeProperty('background-image'); // pontos demais viram uma mancha
    this.svg.style.backgroundPosition = `${x - p / 2}px ${y - p / 2}px`;
  }
  /** As configurações mudaram: grade e tensão nos fios. */
  ajustado() { this.aplicarVista(); this.atualizar(); }
  enquadrar() {
    const { width: w, height: h } = this.svg.getBoundingClientRect();
    if (!w || !h) return;
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    const por = (x: number, y: number) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
    for (const q of this.p.pecas) for (const k of TIPOS[q.tipo].pinos) { const m = pinoNoMundo(q, k); por(m.x - 40, m.y - 40); por(m.x + (q.rot & 1 ? 80 : 40), m.y + 40); }
    for (const q of this.p.pecas) { const [x, y, a, b] = TIPOS[q.tipo].caixa; for (const [i, j] of [[x, y], [x + a, y + b]]) { const m = pinoNoMundo(q, { n: '', x: i, y: j }); por(m.x - 10, m.y - 32); por(m.x + 10, m.y + 10); } }
    for (const f of this.p.fios) for (const [x, y] of f.dobras) por(x - 20, y - 20), por(x + 20, y + 20);
    if (x0 === Infinity) [x0, y0, x1, y1] = [-200, -150, 200, 150];
    const barra = this.svg.parentElement!.querySelector<HTMLElement>('#ferramentas')!.offsetHeight, topo = barra ? 64 : 6, base = h < 420 ? 6 : 76; // tela baixa: só a barra de botões tira espaço
    const z = Math.min(1.4, (w - 24) / (x1 - x0), Math.max(20, h - topo - base) / (y1 - y0));
    this.vista = { z, x: w / 2 - ((x0 + x1) / 2) * z, y: (h + topo - base) / 2 - ((y0 + y1) / 2) * z };
    this.aplicarVista();
  }

  // ---- edição
  adicionar(tipo: string) {
    const { width: w, height: h } = this.svg.getBoundingClientRect();
    const m = this.paraMundo(w / 2, h / 2);
    const q = novaPeca(tipo, naGrade(m.x), naGrade(m.y), this.p.pecas);
    // A protoboard nasce longe, para não juntar pinos que já estão no desenho, e fica por baixo.
    if (tipo === 'protoboard') {
      if (this.p.pecas.length) { q.x = naGrade(this.p.pecas.reduce((s, o) => s + o.x, 0) / this.p.pecas.length); q.y = naGrade(Math.max(...this.p.pecas.map((o) => areaDa(o)[3])) + 240); }
      this.p.pecas.unshift(q); this.selecionar({ peca: q.id }); this.aoMudar(); this.enquadrar();
      return;
    }
    // Não nasce em cima de outra.
    while (this.p.pecas.some((o) => o.tipo !== 'protoboard' && Math.abs(o.x - q.x) < 20 && Math.abs(o.y - q.y) < 20)) q.y += 60;
    this.p.pecas.push(q);
    this.selecionar({ peca: q.id });
    this.aoMudar();
  }
  girar() {
    const q = this.pecaSel(); if (!q) return;
    q.rot = (q.rot + 1) & 3; this.desenhar(); this.aoMudar();
  }
  /** Copia o que está escolhido, com os fios de dentro. Devolve o que não coube, em palavras. */
  duplicarSel(): string {
    const { novas, aviso } = duplicar(this.p, this.escolhidas());
    if (!novas.length) return aviso;
    this.escolher(novas); this.aoMudar();
    const q = areaDa(this.p.pecas.find((k) => k.id === novas[0])!), v = this.vista, y = q[1] * v.z + v.y;
    if (y > this.svg.clientHeight - 120 || y < 60) this.enquadrar(); // a cópia nasceu fora da vista
    return aviso;
  }
  escolhidas(): string[] { const s = this.sel; return !s || 'fio' in s ? [] : 'pecas' in s ? s.pecas : [s.peca]; }
  escolher(ids: string[]) { this.selecionar(!ids.length ? null : ids.length === 1 && !this.varias ? { peca: ids[0] } : { pecas: ids }); }
  apagarSel() {
    const s = this.sel; if (!s) return;
    if ('fio' in s) this.p.fios.splice(s.fio, 1);
    else {
      const some = new Set(this.escolhidas());
      this.p.pecas = this.p.pecas.filter((q) => !some.has(q.id));
      this.p.fios = this.p.fios.filter((f) => !some.has(f.a.peca) && !some.has(f.b.peca));
    }
    this.selecionar(null); this.aoMudar();
  }
  cancelarFio() { this.fio = null; this.desenhar(); }
  pecaSel(): Peca | undefined { const s = this.sel; return s && 'peca' in s ? this.p.pecas.find((q) => q.id === s.peca) : undefined; }
  /** Canto do desenho com menos pinos, para o cartão do fio não cobrir o circuito. */
  ladoLivre(): string {
    const r = this.svg.getBoundingClientRect(), L = Math.min(270, r.width * 0.6), A = 190, pinos = [...this.svg.querySelectorAll('[data-pino]')].map((k) => k.getBoundingClientRect());
    const cantos = { 'baixo dir': [r.right - L, r.bottom - A], 'baixo esq': [r.left, r.bottom - A], 'alto dir': [r.right - L, r.top + 60], 'alto esq': [r.left, r.top + 60] };
    const dentro = ([x, y]: number[]) => pinos.filter((k) => k.right > x && k.left < x + L && k.bottom > y && k.top < y + A).length;
    return Object.entries(cantos).reduce((m, c) => (dentro(c[1]) < dentro(m[1]) ? c : m))[0];
  }

  selecionar(s: Sel) { this.sel = s; this.desenhar(); this.aoSelecionar(); }

  // ---- achar o que está sob o dedo
  private pos(p: Ponta) { return posDe(this.p.pecas, p); }
  private pinoPerto(x: number, y: number): Ponta | null {
    const m = this.paraMundo(x, y);
    let melhor: Ponta | null = null, d = Math.min(ALCANCE / this.vista.z, 45);
    for (const q of this.p.pecas) for (const k of TIPOS[q.tipo].pinos) {
      const w = pinoNoMundo(q, k), dd = Math.hypot(w.x - m.x, w.y - m.y);
      if (dd < d && (dd < 15 || q.tipo !== 'protoboard')) { d = dd; melhor = { peca: q.id, pino: k.n }; }
    }
    return melhor;
  }
  /** O ponto da tela nas coordenadas do desenho da peça, já desfeito o giro. */
  private naPeca(q: Peca, x: number, y: number): [number, number] {
    const m = this.paraMundo(x, y), [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][q.rot], dx = m.x - q.x, dy = m.y - q.y;
    return [dx * c + dy * s, -dx * s + dy * c];
  }
  private pecaEm(x: number, y: number): Peca | undefined {
    return this.p.pecas.findLast((q) => {
      const [bx, by, bw, bh] = TIPOS[q.tipo].caixa;
      const [lx, ly] = this.naPeca(q, x, y);
      return lx >= bx && lx <= bx + bw && ly >= by && ly <= by + bh;
    });
  }

  // ---- gestos
  private desce(e: PointerEvent) {
    const q = this.local(e);
    this.dedos.set(e.pointerId, q);
    this.svg.setPointerCapture(e.pointerId);
    if (this.dedos.size === 2) { // pinça: desiste do gesto de um dedo
      this.largarTraco();
      this.soltarBotao();
      if (this.gesto?.t === 'laco') this.escolher(this.gesto.antes);
      this.gesto = null; this.dica.hidden = true; this.desenhar();
      return;
    }
    if (this.dedos.size > 2) return;
    const peca = this.pecaEm(q.x, q.y);
    const tecla = !this.varias && this.sim && peca && TIPOS[peca.tipo].aperta?.(...this.naPeca(peca, q.x, q.y));
    if (tecla) { this.gesto = { t: 'botao', id: peca.id }; peca.v.on = tecla; this.aoAcionar(peca.id); return; }
    const pino = this.varias ? null : this.pinoPerto(q.x, q.y);
    if (this.fio && ajustes.tracado === 'livre' && !pino) { this.gesto = { t: 'traco' }; this.tracar(q); return; }
    // O corpo da peça ganha do pino, senão peças pequenas não se movem com o zoom afastado.
    if (pino && (!peca || this.fio || (peca.tipo === 'protoboard' && pino.peca === peca.id))) { this.gesto = { t: 'pino', de: pino, alvo: pino }; this.mostrarPino(pino); return; }
    if (peca && !this.fio) {
      const m = this.paraMundo(q.x, q.y), so = peca.tipo === 'protoboard' ? [peca.id, ...espetadas(this.p, peca)] : [peca.id];
      this.gesto = { t: 'peca', id: peca.id, dx: peca.x - m.x, dy: peca.y - m.y, x: q.x, y: q.y, moveu: false, estava: this.pecaSel() === peca, grupo: this.escolhidas().includes(peca.id) ? [...new Set([...this.escolhidas(), ...so])] : so };
      return;
    }
    this.gesto = this.varias ? { t: 'laco', x: q.x, y: q.y, moveu: false, antes: this.escolhidas() } : { t: 'fundo', x: q.x, y: q.y, moveu: false };
  }

  private move(e: PointerEvent) {
    const antes = this.dedos.get(e.pointerId);
    if (!antes) return;
    const q = this.local(e);
    if (this.dedos.size === 2) {
      const outro = [...this.dedos].find(([id]) => id !== e.pointerId)![1];
      const d0 = Math.hypot(antes.x - outro.x, antes.y - outro.y), d1 = Math.hypot(q.x - outro.x, q.y - outro.y);
      this.vista.x += (q.x - antes.x) / 2; this.vista.y += (q.y - antes.y) / 2;
      if (d0 > 5) this.zoom((q.x + outro.x) / 2, (q.y + outro.y) / 2, d1 / d0);
      this.dedos.set(e.pointerId, q);
      return;
    }
    this.dedos.set(e.pointerId, q);
    const g = this.gesto;
    if (!g) return;
    if (g.t === 'pino') {
      const n = this.pinoPerto(q.x, q.y), solto = !this.fio;
      if (n) g.alvo = n;
      // Arrastar do primeiro pino também puxa o fio.
      if (!this.sim && !this.fio && n && (n.peca !== g.de.peca || n.pino !== g.de.pino) && Math.hypot(...this.dist(g.de, q)) > 60) { this.fio = { de: g.de, dobras: [] }; }
      if ((ajustes.tracado === 'livre' || solto) && !this.sim && Math.hypot(...this.dist(g.de, q)) > ALCANCE) {
        this.fio ??= { de: g.de, dobras: [] }; this.gesto = { t: 'traco' }; this.tracar(q); return;
      }
      this.mostrarPino(g.alvo);
      if (this.fio) this.desenharPrevia(n ? this.pos(n) : this.paraMundo(q.x, q.y));
    } else if (g.t === 'traco') this.tracar(q);
    else if (g.t === 'laco') {
      if (!g.moveu && Math.hypot(q.x - g.x, q.y - g.y) <= 8) return;
      g.moveu = true;
      const a = this.paraMundo(g.x, g.y), b = this.paraMundo(q.x, q.y), [x0, x1] = [Math.min(a.x, b.x), Math.max(a.x, b.x)], [y0, y1] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];
      // Basta o meio da peça estar dentro: cercar cada pino com o dedo é difícil.
      const dentro = this.p.pecas.filter((k) => { const r = areaDa(k), x = (r[0] + r[2]) / 2, y = (r[1] + r[3]) / 2; return x > x0 && x < x1 && y > y0 && y < y1; }).map((k) => k.id), ids = [...new Set([...g.antes, ...dentro])];
      if (ids.length !== this.escolhidas().length) this.escolher(ids);
      this.previa.innerHTML = `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"/>`;
    }
    else if (g.t === 'fundo') {
      if (g.moveu || Math.hypot(q.x - g.x, q.y - g.y) > 8) {
        g.moveu = true;
        this.vista.x += q.x - antes.x; this.vista.y += q.y - antes.y; this.aplicarVista();
      }
    } else if (g.t === 'peca' && (g.moveu || Math.hypot(q.x - g.x, q.y - g.y) > 8)) {
      g.moveu = true;
      const p = this.p.pecas.find((k) => k.id === g.id)!, m = this.paraMundo(q.x, q.y);
      const x = naGrade(m.x + g.dx), y = naGrade(m.y + g.dy);
      if (x !== p.x || y !== p.y) { this.mover(g.grupo, x - p.x, y - p.y); this.desenhar(); }
    }
  }
  private mover(ids: string[], dx: number, dy: number) {
    for (const q of this.p.pecas) if (ids.includes(q.id)) { q.x += dx; q.y += dy; }
    // Fio com as duas pontas no grupo vai junto, com as dobras.
    if (ids.length > 1) for (const f of this.p.fios) if (ids.includes(f.a.peca) && ids.includes(f.b.peca)) f.dobras = f.dobras.map(([x, y]) => [x + dx, y + dy]);
  }
  private dist(p: Ponta, q: { x: number; y: number }): [number, number] {
    const a = this.pos(p), m = this.paraMundo(q.x, q.y);
    return [(a.x - m.x) * this.vista.z, (a.y - m.y) * this.vista.z];
  }
  /** O traço do dedo pela grade, até `fim`. O tremor permitido é medido na tela. */
  private retos(fim: { x: number; y: number }) { const { de, dobras } = this.fio!, a = this.pos(de); const passo = Number(ajustes.passo); return pelaGrade([[a.x, a.y], ...dobras, [fim.x, fim.y]], Math.max(passo * 0.8, 14 / this.vista.z), passo); }
  /** Traço interrompido no modo reto: some, em vez de deixar o rabisco. */
  private largarTraco() { if (this.gesto?.t === 'traco' && ajustes.tracado === 'reto') this.fio = null; }
  /** Mais um ponto do fio que o dedo desenha. */
  private tracar(q: { x: number; y: number }) {
    const m = this.paraMundo(q.x, q.y), g = this.gesto, n = this.pinoPerto(q.x, q.y), de = this.fio!.de;
    if (g?.t !== 'traco') return;
    g.alvo = n && (n.peca !== de.peca || n.pino !== de.pino) ? n : undefined;
    if (g.alvo) this.mostrarPino(g.alvo); else { this.dica.hidden = true; this.gPecas.querySelectorAll('.alvo').forEach((k) => k.classList.remove('alvo')); }
    this.fio!.dobras.push([Math.round(m.x), Math.round(m.y)]);
    this.desenharPrevia(g.alvo ? this.pos(g.alvo) : m);
  }
  private ligar(b: Ponta) {
    const { de, dobras } = this.fio!, livre = ajustes.tracado === 'livre' && dobras.length > 0;
    this.fio = null;
    const novo: Fio = { a: de, b, dobras };
    if (livre) { const a = this.pos(de), f = this.pos(b); novo.dobras = simplificar([[a.x, a.y], ...dobras, [f.x, f.y]], 2).slice(1, -1); novo.livre = true; }
    const outros = this.p.fios.every((f) => f.cor);
    this.p.fios.push(novo);
    if (ajustes.corFio === 'auto') { if (outros && this.p.pecas.some((q) => TIPOS[q.tipo].placa)) colorir(this.p); } else if (ajustes.corFio !== 'padrao') novo.cor = ajustes.corFio;
    this.desenhar(); this.aoSelecionar(); this.aoMudar();
  }
  private soltarBotao() {
    const g = this.gesto;
    if (g?.t !== 'botao') return;
    const q = this.p.pecas.find((k) => k.id === g.id);
    if (q) { q.v.on = 0; this.aoAcionar(q.id); }
  }

  private sobe(e: PointerEvent, valeu: boolean) {
    const q = this.dedos.get(e.pointerId);
    this.dedos.delete(e.pointerId);
    const g = this.gesto;
    this.soltarBotao();
    this.gesto = null; this.dica.hidden = true;
    if (!g || !q || g.t === 'botao') return;
    if (g.t === 'laco') { if (!g.moveu && valeu) this.escolher([]); else this.desenharPrevia(); return; }
    if (g.t === 'peca') {
      if (g.moveu) { this.aoMudar(); return; }
      if (!valeu) return;
      if (this.varias) { const s = this.escolhidas(); this.escolher(s.includes(g.id) ? s.filter((k) => k !== g.id) : [...s, g.id]); return; }
      const p = this.p.pecas.find((k) => k.id === g.id)!;
      // Tocar na chave liga e desliga; parada, só depois de selecionada.
      if (TIPOS[p.tipo].alterna && (this.sim || g.estava)) { p.v.on = p.v.on ? 0 : 1; if (this.sim) this.aoAcionar(p.id); this.aoMudar(); }
      this.selecionar({ peca: g.id });
      return;
    }
    if (!valeu) { if (g.t === 'traco' && ajustes.tracado === 'reto') this.fio = null; this.desenhar(); return; }
    if (g.t === 'traco' && this.fio && ajustes.tracado === 'reto') {
      const m = this.paraMundo(q.x, q.y), fim = g.alvo ? this.pos(g.alvo) : { x: naGrade(m.x), y: naGrade(m.y) };
      this.fio.dobras = this.retos(fim); if (!g.alvo) this.fio.dobras.push([fim.x, fim.y]);
    }
    if (g.t === 'traco') { if (g.alvo) this.ligar(g.alvo); else { this.desenhar(); this.aoSelecionar(); } return; }
    if (g.t === 'pino') {
      if (this.sim) { this.desenhar(); this.aoTocarPino(); return; } // rodando: o pino só mostra a tensão
      if (!this.fio) { this.fio = { de: g.alvo, dobras: [] }; this.selecionar(null); return; }
      const de = this.fio.de;
      if (de.peca === g.alvo.peca && de.pino === g.alvo.pino) { this.fio = null; this.desenhar(); this.aoSelecionar(); return; }
      this.ligar(g.alvo);
      return;
    }
    if (g.t === 'fundo' && !g.moveu) {
      const m = this.paraMundo(q.x, q.y);
      if (this.fio) { this.fio.dobras.push([naGrade(m.x), naGrade(m.y)]); this.desenhar(); return; }
      const i = [...this.gFios.querySelectorAll<SVGPathElement>('.fioToque')].findIndex((f) => f.isPointInStroke(new DOMPoint(m.x, m.y)));
      this.selecionar(i < 0 ? null : { fio: i });
    }
  }
  ligando() { return this.fio !== null; }

  private mostrarPino(p: Ponta) {
    const q = this.p.pecas.find((k) => k.id === p.peca)!, w = this.pos(p), v = this.vista;
    this.dica.textContent = `${TIPOS[q.tipo].nome}: ${p.pino.replace(/^GND\d+/, 'GND')}` + (this.sim ? `  ${mostrarValor(this.sim.tensao(p.peca, p.pino), 'V')}` : '');
    this.dica.style.left = `${Math.min(this.svg.clientWidth - 90, Math.max(90, w.x * v.z + v.x))}px`;
    this.dica.style.top = `${Math.max(90, w.y * v.z + v.y)}px`;
    this.dica.hidden = false;
    this.gPecas.querySelectorAll('.alvo').forEach((n) => n.classList.remove('alvo'));
    this.gPecas.querySelector(`[data-pino="${CSS.escape(`${p.peca}.${p.pino}`)}"]`)?.classList.add('alvo');
  }

  // ---- desenho
  private caminho(f: Trajeto) { return caminho(this.p.pecas, f); }
  private desenharPrevia(ate?: { x: number; y: number }) {
    if (!this.fio) { this.previa.innerHTML = ''; return; }
    const d = ate && this.gesto?.t === 'traco' && ajustes.tracado === 'reto' ? this.retos(ate) : this.fio.dobras, a = this.pos(this.fio.de), fim = ate ?? (d.length ? { x: d[d.length - 1][0], y: d[d.length - 1][1] } : a);
    this.previa.innerHTML = `<path d="${this.caminho({ a, b: fim, dobras: d, livre: ajustes.tracado === 'livre' || undefined })}"/><circle cx="${a.x}" cy="${a.y}" r="7"/><circle cx="${fim.x}" cy="${fim.y}" r="4"/>`;
  }

  desenhar() {
    // Os ids de peça vêm de arquivo aberto: entram só por dataset, nunca como marcação.
    const sel = this.sel, escolhidas = new Set(this.escolhidas());
    this.gFios.innerHTML = this.p.fios.map((f, i) => {
      const d = this.caminho({ a: this.pos(f.a), b: this.pos(f.b), dobras: f.dobras, livre: f.livre });
      return `<path class="halo${sel && 'fio' in sel && sel.fio === i ? ' sel' : ''}" d="${d}"/><path class="fio"${pintar(f)} d="${d}"/><path class="corrente" d="${d}"/><path class="fioToque" d="${d}"/>`;
    }).join('');
    this.gBase.innerHTML = this.p.pecas.map((q) => (TIPOS[q.tipo].fundo ? `<g transform="translate(${q.x} ${q.y}) rotate(${q.rot * 90})">${TIPOS[q.tipo].fundo!()}</g>` : '')).join('');
    this.gPecas.innerHTML = this.p.pecas.map((q, i) => {
      const t = TIPOS[q.tipo], [x, y, w, h] = t.caixa;
      return `<g class="peca" data-i="${i}" transform="translate(${q.x} ${q.y})"><g class="giro" style="--giro:${q.rot}" transform="rotate(${q.rot * 90})"><rect class="toque" x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/><g class="corpo"></g>${
        t.pinos.map((k) => `<circle class="pino" cx="${k.x}" cy="${k.y}" r="${q.tipo === 'no' ? 6 : 5}"/>`).join('')}</g><text class="rotulo${!!(q.rot & 1) !== !!t.emPe ? ` lado" x="${[x + w, -y, -x, y + h][q.rot & 3] + 6}" y="5"` : `" y="${t.modulo && t.pinos.some((k) => k.y > y + h) ? Math.min(y - 2, ...t.pinos.map((k) => k.y)) - 12 : Math.max(36, (t.emPe ? w / 2 + 2 : y + h) + 18)}"`}></text></g>`;
    }).join('');
    this.p.pecas.forEach((q, i) => {
      const g = this.gPecas.children[i];
      g.classList.toggle('sel', escolhidas.has(q.id)); g.classList.toggle('semPinos', q.tipo === 'protoboard');
      g.querySelectorAll<SVGElement>('.pino').forEach((c, j) => { c.dataset.pino = `${q.id}.${TIPOS[q.tipo].pinos[j].n}`; });
    });
    this.desenharPrevia();
    this.atualizar();
  }

  /** Números dos nós, enquanto a análise está aberta. */
  marcar(marcas: { x: number; y: number; texto: string }[]) {
    document.querySelector('#marcas')!.innerHTML = marcas.map((m) => `<g transform="translate(${m.x} ${m.y - 17})"><circle r="10"/><text y="4.5">${Number(m.texto)}</text></g>`).join('');
  }

  private andou = { t: 0, onde: [] as number[] };
  /** Pontos que correm no fio no sentido convencional, mais depressa quanto maior a corrente. */
  private andar() {
    const on = this.sim && ajustes.corrente === 'sim', agora = performance.now(), dt = Math.min(0.1, (agora - this.andou.t) / 1000);
    this.andou.t = agora;
    this.gFios.classList.toggle('anda', !!on);
    if (!on) { this.sim?.semCorrentesFios(); this.andou.onde = []; return; }
    this.sim!.correntesFios().slice(0, this.p.fios.length).forEach((c, i) => {
      const el = this.gFios.children[4 * i + 2] as SVGElement, v = c ? velocidade(c.media, c.rms) : 0;
      // Corrente alternada vai e volta no lugar.
      const x = v === 'alternada' ? 5 * Math.sin(agora / 130) : (this.andou.onde[i] = ((this.andou.onde[i] ?? 0) + v * dt) % 16);
      el.style.display = v ? '' : 'none'; el.style.strokeDashoffset = String(-x);
    });
  }

  /** Redesenha só o que muda enquanto roda. */
  atualizar() {
    const s = this.sim;
    let canais = 0, sondas = 0;
    this.p.pecas.forEach((q, i) => {
      const t = TIPOS[q.tipo], g = this.gPecas.children[i];
      const l: Leitura | undefined = s ? { corrente: s.corrente(q.id), correntes: s.correntes(q.id), led13: s.uno?.led13, ligado: s.ligado(q.id), modulo: s.modulo(q.id), tensao: (k) => s.tensao(q.id, k) } : undefined;
      const corpo = g.querySelector<SVGGElement>('.corpo')!, html = t.desenho(q.v, l);
      if (corpo.dataset.d !== html) { corpo.innerHTML = html; corpo.dataset.d = html; }
      const r = g.querySelector('.rotulo')!;
      const medido = s && (q.v.modo === 'fp' ? s.leitura(q.id).toFixed(3).replace('.', ',') : UNIDADE[q.tipo] ? mostrarValor(s.leitura(q.id), q.v.modo === 's' ? 'VA' : UNIDADE[q.tipo], 4) + (q.v.modo === 'rms' ? ' RMS' : '') : '');
      const c = t.campos[0];
      const canal = q.tipo === 'canal' ? `CH${++canais}` : q.tipo === 'sonda' ? `D${sondas++}` : '';
      if (q.tipo === 'canal') r.closest<SVGGElement>('g')!.style.setProperty('--canal', CORES_CANAL[canais - 1]);
      const valor = t.rotulo?.(q.v, l) || (c && !c.opcoes && !c.texto && !medido ? mostrarValor(Number(q.v[c.id]), c.unid) : q.tipo === 'gerador' ? mostrarValor(Number(q.v.f), 'Hz') : '');
      r.textContent = medido || canal || `${nomeCurto(q)} ${valor}`.trim();
      r.classList.toggle('leitura', !!medido);
    });
    this.p.fios.forEach((f, i) => {
      // Fio com cor própria fica com ela, e a tensão aparece em volta.
      const cor = s && ajustes.tensao === 'sim' ? corTensao(s.tensao(f.a.peca, f.a.pino), f.cor ? 'transparent' : 'var(--neutro)') : '', el = this.gFios.children[4 * i + (f.cor ? 0 : 1)] as SVGElement;
      if (el.dataset.cor !== cor) { el.style.stroke = cor; el.dataset.cor = cor; }
    });
    this.andar();
  }
}

const UNIDADE: Record<string, string> = { voltimetro: 'V', amperimetro: 'A', wattimetro: 'W' };

/** Pontos por segundo na tela, em escala logarítmica: de 1 µA para cima, 22 a mais a cada década, até 110. */
export function velocidade(media: number, rms: number): number | 'alternada' {
  if (rms < 1e-6) return 0;
  if (Math.abs(media) < 0.1 * rms) return 'alternada';
  return Math.sign(media) * Math.max(6, Math.min(110, 8 + 22 * Math.log10(Math.abs(media) / 1e-5)));
}

/** 0 V neutro, positivo vai ao vermelho, negativo ao azul; satura em 5 V. */
function corTensao(v: number, base: string) {
  const pct = Math.round(Math.min(1, Math.abs(v) / 5) * 100);
  return `color-mix(in srgb, ${v >= 0 ? 'var(--quente)' : 'var(--frio)'} ${pct}%, ${base})`;
}

/** Só entra cor da nossa lista: o arquivo já foi conferido em lerProjeto. */
const pintar = (f: Fio) => (f.cor ? ` style="stroke:var(--f-${f.cor})"` : '');

/** Douglas-Peucker: tira do traço à mão os pontos que mudam a forma em menos de `folga`. */
export function simplificar(pts: [number, number][], folga: number): [number, number][] {
  const fica = new Set([0, pts.length - 1]), fila = [[0, pts.length - 1]];
  while (fila.length) {
    const [i, j] = fila.pop()!, [ax, ay] = pts[i], [bx, by] = pts[j], c = Math.hypot(bx - ax, by - ay);
    let maior = folga, k = 0;
    for (let n = i + 1; n < j; n++) { const [x, y] = pts[n], d = c ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / c : Math.hypot(x - ax, y - ay); if (d > maior) { maior = d; k = n; } }
    if (k) { fica.add(k); fila.push([i, k], [k, j]); }
  }
  return pts.filter((_, n) => fica.has(n));
}

/** Traço do dedo pela grade: só trechos na horizontal e na vertical, com os cantos em pontos da grade.
 *  O fio muda de direção quando o traço se afasta dele mais do que `folga`, e o tremor menor que isso some. */
export function pelaGrade(pts: [number, number][], folga: number, passo: number): [number, number][] {
  const g = (v: number) => Math.round(v / passo) * passo, b = pts[pts.length - 1], cantos: [number, number][] = [];
  let [x, y] = pts[0], deitado: boolean | null = null;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], n = Math.ceil(Math.hypot(pts[i][0] - ax, pts[i][1] - ay) / (folga / 4));
    for (let k = 1; k <= n; k++) {
      const px = ax + ((pts[i][0] - ax) * k) / n, py = ay + ((pts[i][1] - ay) * k) / n;
      if (deitado === null) { if (Math.max(Math.abs(px - x), Math.abs(py - y)) > folga) deitado = Math.abs(px - x) >= Math.abs(py - y); } else if (Math.abs(deitado ? py - y : px - x) > folga) {
        if (deitado) x = g(px); else y = g(py);
        cantos.push([x, y]); deitado = !deitado;
      }
    }
  }
  if (!cantos.length) return [];
  cantos[cantos.length - 1][deitado ? 1 : 0] = b[deitado ? 1 : 0]; // o último trecho chega na linha do pino
  // Canto no meio de um trecho reto, ou repetido, não é canto.
  const r: [number, number][] = [];
  for (const c of cantos) { const u = r[r.length - 1] ?? pts[0], t = r.length > 1 ? r[r.length - 2] : pts[0]; if (c[0] === u[0] && c[1] === u[1]) continue; if (r.length && ((t[0] === u[0] && u[0] === c[0]) || (t[1] === u[1] && u[1] === c[1]))) r.pop(); r.push(c); }
  return r;
}

type Trajeto = Pick<Fio, 'dobras' | 'livre'> & { a: { x: number; y: number }; b: { x: number; y: number } };
function caminho(pecas: Peca[], f: Trajeto) {
  const pts = [[f.a.x, f.a.y], ...f.dobras, [f.b.x, f.b.y]];
  let d = `M${f.a.x} ${f.a.y}`;
  if (f.livre) { // curva que passa pelo meio de cada trecho, sem quina
    for (let i = 1; i < pts.length - 1; i++) { const [x, y] = pts[i], [x1, y1] = pts[i + 1], fim = i === pts.length - 2; d += `Q${x} ${y} ${fim ? x1 : (x + x1) / 2} ${fim ? y1 : (y + y1) / 2}`; }
    return pts.length > 2 ? d : `${d}L${f.b.x} ${f.b.y}`;
  }
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x, y] = pts[i];
    // Trecho inclinado ganha um cotovelo, do lado que não passa por cima de peça.
    if (x !== x0 && y !== y0) d += cruza(pecas, x0, y0, x0, y) || cruza(pecas, x0, y, x, y) ? (cruza(pecas, x0, y0, x, y0) || cruza(pecas, x, y0, x, y) ? `V${y}` : `H${x}`) : `V${y}`;
    d += `L${x} ${y}`;
  }
  return d;
}
/** O trecho reto passa pelo corpo de alguma peça? */
function cruza(pecas: Peca[], x0: number, y0: number, x1: number, y1: number) {
  return pecas.some((q) => {
    const [bx, by, bw, bh] = TIPOS[q.tipo].caixa;
    const p = pinoNoMundo(q, { n: '', x: bx, y: by }), r = pinoNoMundo(q, { n: '', x: bx + bw, y: by + bh });
    return Math.max(x0, x1) > Math.min(p.x, r.x) && Math.min(x0, x1) < Math.max(p.x, r.x) && Math.max(y0, y1) > Math.min(p.y, r.y) && Math.min(y0, y1) < Math.max(p.y, r.y);
  });
}

const posDe = (pecas: Peca[], p: Ponta) => { const q = pecas.find((k) => k.id === p.peca)!; return pinoNoMundo(q, TIPOS[q.tipo].pinos.find((k) => k.n === p.pino)!); };

/** Desenho parado do projeto, para a tela inicial. Usa só valores já validados do arquivo. */
export function miniatura(p: Projeto): string {
  const xs: number[] = [], ys: number[] = [];
  for (const q of p.pecas) for (const k of TIPOS[q.tipo].pinos) { const m = pinoNoMundo(q, k); xs.push(m.x); ys.push(m.y); }
  for (const q of p.pecas) { const [cx, cy, l, a] = TIPOS[q.tipo].caixa; for (const x of [cx, cx + l]) for (const y of [cy, cy + a]) { const m = pinoNoMundo(q, { n: '', x, y }); xs.push(m.x); ys.push(m.y); } }
  for (const f of p.fios) for (const [x, y] of f.dobras) { xs.push(x); ys.push(y); }
  const x = Math.min(...xs) - 14, y = Math.min(...ys) - 14;
  return `<svg viewBox="${x} ${y} ${Math.max(...xs) + 14 - x} ${Math.max(...ys) + 14 - y}" aria-hidden="true">${
    p.pecas.map((q) => (TIPOS[q.tipo].fundo ? `<g transform="translate(${q.x} ${q.y}) rotate(${q.rot * 90})">${TIPOS[q.tipo].fundo!()}</g>` : '')).join('')}${
    p.fios.map((f) => `<path class="fio"${pintar(f)} d="${caminho(p.pecas, { a: posDe(p.pecas, f.a), b: posDe(p.pecas, f.b), dobras: f.dobras, livre: f.livre })}"/>`).join('')}${
    p.pecas.map((q) => `<g class="peca giro" style="--giro:${q.rot}" transform="translate(${q.x} ${q.y}) rotate(${q.rot * 90})">${TIPOS[q.tipo].desenho(q.v)}</g>`).join('')}</svg>`;
}
