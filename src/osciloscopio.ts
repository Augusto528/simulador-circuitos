// Tela do osciloscópio: traço, medidas e cursores. As contas ficam em registro.ts.
import { CORES_CANAL, escala125, linha, preparar, quadriculado } from './grafico.ts';
import { OSC_PADRAO, type Osc } from './projeto.ts';
import type { Registro } from './registro.ts';
import { mostrarValor } from './valor.ts';

const NX = 10, NY = 8;
const BASES = [1e-5, 2e-5, 5e-5, 1e-4, 2e-4, 5e-4, 1e-3, 2e-3, 5e-3, 1e-2, 2e-2, 5e-2, 0.1, 0.2, 0.5, 1];
const VDIVS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];

export class Osciloscopio {
  private vivo: Registro | null = null;
  private copia: Registro | null = null; // enquanto congelado
  /** Mudou um ajuste; `gravacao` diz se a captura precisa recomeçar. */
  aoAjustar: (o: Osc, gravacao: boolean) => void = () => {};
  private o: Osc = { ...OSC_PADRAO };
  private canais = 0;
  private parado: number | null = null; // instante do começo da tela congelada
  private t0 = 0;
  private volts = 1; private centro = 0;
  private cursores: [number, number] | null = null; // fração da largura
  private pega = 0;
  private cv: HTMLCanvasElement; private medidas: HTMLElement; private leitura: HTMLElement; private aviso: HTMLElement;
  private sel: Record<'base' | 'vdiv' | 'modo' | 'gatilho', HTMLSelectElement>;
  private bCongela: HTMLButtonElement; private bCursor: HTMLButtonElement;

  constructor(raiz: HTMLElement) {
    const q = <T extends Element>(s: string) => raiz.querySelector<T>(s)!;
    this.cv = q('canvas'); this.medidas = q('.medidas'); this.leitura = q('.leituraCursor'); this.aviso = q('.vazio');
    this.sel = { base: q('[name=base]'), vdiv: q('[name=vdiv]'), modo: q('[name=modo]'), gatilho: q('[name=gatilho]') };
    this.bCongela = q('.congela'); this.bCursor = q('.cursores');
    this.sel.base.append(...BASES.map((b) => new Option(`${mostrarValor(b, 's')}/div`, String(b))));
    this.sel.vdiv.append(new Option('V/div automático', '0'), ...VDIVS.map((v) => new Option(`${mostrarValor(v, 'V')}/div`, String(v))));
    const mudar = (gravacao: boolean) => () => {
      const [canal, borda] = this.sel.gatilho.value.split(' ').map(Number);
      this.o = { base: Number(this.sel.base.value), vdiv: Number(this.sel.vdiv.value), doInicio: this.sel.modo.value === 'inicio', gatilho: canal, borda: borda === -1 ? -1 : 1 };
      if (gravacao) this.congelar(false);
      this.mostrarAjustes();
      this.aoAjustar(this.o, gravacao);
      this.desenhar();
    };
    this.sel.base.onchange = this.sel.modo.onchange = mudar(true);
    this.sel.vdiv.onchange = this.sel.gatilho.onchange = mudar(false);
    this.bCongela.onclick = () => { this.congelar(this.parado === null); this.desenhar(); };
    this.bCursor.onclick = () => { this.cursores = this.cursores ? null : [0.3, 0.7]; this.bCursor.setAttribute('aria-pressed', String(!!this.cursores)); this.desenhar(); };
    const mover = (e: PointerEvent) => {
      if (!this.cursores || !this.cv.hasPointerCapture(e.pointerId)) return;
      const r = this.cv.getBoundingClientRect();
      this.cursores[this.pega] = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      this.desenhar();
    };
    this.cv.addEventListener('pointerdown', (e) => {
      if (!this.cursores) return;
      const r = this.cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
      this.pega = Math.abs(x - this.cursores[0]) <= Math.abs(x - this.cursores[1]) ? 0 : 1;
      this.cv.setPointerCapture(e.pointerId);
      mover(e);
    });
    this.cv.addEventListener('pointermove', mover);
    new ResizeObserver(() => this.desenhar()).observe(this.cv);
  }

  /** Projeto aberto ou alterado: ajustes e quantos canais existem. */
  configurar(o: Osc | undefined, canais: number) {
    this.o = { ...OSC_PADRAO, ...o };
    if (canais !== this.canais) { this.vivo = null; this.congelar(false); }
    this.canais = canais;
    this.sel.gatilho.replaceChildren(...Array.from({ length: Math.max(1, canais) }, (_, c) => [new Option(`Gatilho CH${c + 1} subindo`, `${c} 1`), new Option(`Gatilho CH${c + 1} descendo`, `${c} -1`)]).flat());
    if (this.o.gatilho >= canais) this.o.gatilho = 0;
    this.mostrarAjustes();
    this.desenhar();
  }
  comecar(reg: Registro | null) { this.vivo = reg; this.congelar(false); this.desenhar(); }

  private mostrarAjustes() {
    this.sel.base.value = String(this.o.base);
    this.sel.vdiv.value = String(this.o.vdiv);
    this.sel.modo.value = this.o.doInicio ? 'inicio' : 'continuo';
    this.sel.gatilho.value = `${this.o.gatilho} ${this.o.borda}`;
    this.sel.gatilho.hidden = this.o.doInicio;
    this.bCongela.hidden = this.o.doInicio;
  }
  private congelar(sim: boolean) {
    this.parado = sim && this.vivo ? this.t0 : null;
    // O registro segue gravando na simulação; congelado, a tela fica com uma cópia.
    this.copia = this.parado !== null ? copiar(this.vivo!) : null;
    this.bCongela.textContent = this.parado !== null ? 'Continuar' : 'Congelar';
  }

  desenhar() {
    const reg = this.copia ?? this.vivo, { canais } = this;
    this.aviso.hidden = canais > 0;
    const p = preparar(this.cv);
    if (!p) return;
    const { g, w, h } = p;
    quadriculado(g, w, h, NX, NY);
    this.leitura.hidden = !this.cursores;
    if (!reg || !reg.n) { this.medidas.replaceChildren(); this.leitura.textContent = 'Toque em Rodar para ver o sinal.'; return; }
    const T = reg.janela, t0 = (this.t0 = this.parado ?? reg.inicioDaTela(this.o.gatilho, this.o.borda)), t1 = t0 + T;
    const i0 = Math.max(0, reg.indice(t0) - 1), i1 = Math.min(reg.n, reg.indice(t1) + 1);

    let lo = Infinity, hi = -Infinity;
    for (let c = 0; c < canais; c++) for (let i = i0; i < i1; i++) { const [a, b] = reg.faixa(c, i); lo = Math.min(lo, a); hi = Math.max(hi, b); }
    this.escalar(lo, hi);
    const X = (t: number) => ((t - t0) / T) * w, Y = (v: number) => h / 2 - ((v - this.centro) / this.volts / NY) * h;

    const zero = Y(0);
    if (zero > 0 && zero < h) { g.setLineDash([4, 4]); linha(g, 0, zero, w, zero, '#86a5c2'); g.setLineDash([]); g.fillStyle = '#c3d8ee'; g.fillText('0 V', 4, zero - 4); }
    g.lineWidth = 2;
    g.lineJoin = 'round';
    for (let c = 0; c < canais; c++) {
      g.strokeStyle = CORES_CANAL[c];
      g.beginPath();
      for (let i = i0; i < i1; i++) {
        const x = X(reg.tempo(i)), [a, b] = reg.faixa(c, i);
        if (i === i0) g.moveTo(x, Y(reg.valor(c, i)));
        // Ponto que juntou várias amostras vira um risco do mínimo ao máximo.
        if (b > a) { g.lineTo(x, Y(a)); g.lineTo(x, Y(b)); }
        g.lineTo(x, Y(reg.valor(c, i)));
      }
      g.stroke();
    }
    g.fillStyle = '#c3d8ee';
    g.textAlign = 'right';
    g.fillText(`${mostrarValor(this.volts, 'V')}/div   ${mostrarValor(this.o.base, 's')}/div`, w - 6, h - 6);
    g.textAlign = 'left';

    this.medidas.replaceChildren(...Array.from({ length: canais }, (_, c) => {
      const m = reg.medir(c, t0, t1), el = document.createElement('span');
      const b = document.createElement('b');
      b.textContent = `CH${c + 1}`; b.style.background = CORES_CANAL[c];
      el.append(b, m ? ` Vpp ${mostrarValor(m.max - m.min, 'V')}   máx ${mostrarValor(m.max, 'V')}   mín ${mostrarValor(m.min, 'V')}   média ${mostrarValor(limpa(m.media, m), 'V')}   RMS ${mostrarValor(m.rms, 'V', 4)}${m.freq ? `   f ${mostrarValor(m.freq, 'Hz', 4)}` : ''}`.replace(/(\S) (?=\S)/g, '$1\u00a0') : ' …');
      return el;
    }));

    if (this.cursores) {
      const [a, b] = this.cursores.map((f) => t0 + f * T);
      this.cursores.forEach((f, k) => { linha(g, f * w, 0, f * w, h, '#ffffff'); g.fillStyle = '#ffffff'; g.fillText('AB'[k], Math.min(w - 12, f * w + 4), 14); });
      const vs = (t: number) => Array.from({ length: canais }, (_, c) => { const v = reg.valorEm(c, t); return `CH${c + 1} ${v === null ? '—' : mostrarValor(v, 'V', 4)}`; }).join('  ');
      const dt = Math.abs(b - a);
      this.leitura.textContent = `A: ${mostrarValor(a, 's', 4)}  ${vs(a)}\nB: ${mostrarValor(b, 's', 4)}  ${vs(b)}\nΔt ${mostrarValor(dt, 's', 4)}${dt > 0 ? `   1/Δt ${mostrarValor(1 / dt, 'Hz', 4)}` : ''}`;
    }
  }

  /** Escala automática em 1-2-5. Só muda quando o sinal sai da tela ou fica pequeno, para não pular. */
  private escalar(lo: number, hi: number) {
    if (this.o.vdiv) { this.volts = this.o.vdiv; this.centro = 0; return; }
    const cabe = lo >= this.centro - (NY / 2) * this.volts && hi <= this.centro + (NY / 2) * this.volts;
    const l = Math.min(lo, 0), H = Math.max(hi, 0);
    const novo = escala125((H - l) / (NY - 2) || 1);
    if (cabe && novo > this.volts * 0.45 && this.volts >= novo * 0.99) return;
    this.volts = novo;
    this.centro = Math.round((l + H) / 2 / novo) * novo;
  }
}

/** Média desprezível perto do sinal é zero, não "3 fV". */
function limpa(x: number, m: { rms: number }) { return Math.abs(x) < 1e-5 * m.rms ? 0 : x; }

function copiar(r: Registro): Registro {
  return Object.setPrototypeOf(structuredClone(r), Object.getPrototypeOf(r));
}
