// Tela do osciloscópio: traço, medidas e cursores. As contas ficam em registro.ts.
import { espectro, harmonicas } from './espectro.ts';
import { CORES, CORES_CANAL, escala125, linha, preparar, quadriculado } from './grafico.ts';
import { OSC_PADRAO, type Osc } from './projeto.ts';
import { emCsv, type Registro } from './registro.ts';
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
  private canais = 0; private sondas = 0;
  private parado: number | null = null; // instante do começo da tela congelada
  private t0 = 0;
  private volts = 1; private centro = 0;
  private cursores: [number, number] | null = null; // fração da largura
  private pega = 0;
  private freq = false; // mostra o espectro no lugar do traço
  private cv: HTMLCanvasElement; private medidas: HTMLElement; private leitura: HTMLElement; private aviso: HTMLElement;
  private sel: Record<'base' | 'vdiv' | 'modo' | 'gatilho', HTMLSelectElement>;
  private bCongela: HTMLButtonElement; private bCursor: HTMLButtonElement; private bEspectro: HTMLButtonElement;

  constructor(raiz: HTMLElement) {
    const q = <T extends Element>(s: string) => raiz.querySelector<T>(s)!;
    this.cv = q('canvas'); this.medidas = q('.medidas'); this.leitura = q('.leituraCursor'); this.aviso = q('.vazio');
    this.sel = { base: q('[name=base]'), vdiv: q('[name=vdiv]'), modo: q('[name=modo]'), gatilho: q('[name=gatilho]') };
    this.bCongela = q('.congela'); this.bCursor = q('.cursores'); this.bEspectro = q('.espectro');
    this.sel.base.append(...BASES.map((b) => new Option(`${mostrarValor(b, 's')}/div`, String(b))));
    this.sel.vdiv.append(new Option('V/div auto', '0'), ...VDIVS.map((v) => new Option(`${mostrarValor(v, 'V')}/div`, String(v))));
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
    this.bEspectro.onclick = () => { this.freq = !this.freq; this.mostrarAjustes(); this.desenhar(); };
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

  /** Projeto aberto ou alterado: ajustes e quantos canais e pontas lógicas existem. */
  configurar(o: Osc | undefined, canais: number, sondas: number) {
    this.o = { ...OSC_PADRAO, ...o };
    if (canais !== this.canais || sondas !== this.sondas) { this.vivo = null; this.congelar(false); }
    this.canais = canais; this.sondas = sondas;
    const nomes = this.nomes();
    this.sel.gatilho.replaceChildren(...nomes.flatMap((n, c) => [new Option(`Gatilho ${n} ↑`, `${c} 1`), new Option(`Gatilho ${n} ↓`, `${c} -1`)]));
    if (this.o.gatilho >= nomes.length) this.o.gatilho = 0;
    this.mostrarAjustes();
    this.desenhar();
  }
  /** O trecho da tela em CSV; vazio se ainda não há sinal. */
  csv(): string { const r = this.copia ?? this.vivo; return r?.n ? emCsv(r, this.nomes(), this.t0, this.t0 + r.janela) : ''; }
  comecar(reg: Registro | null) { this.vivo = reg; this.congelar(false); this.desenhar(); }

  private nomes() { return [...Array.from({ length: this.canais }, (_, c) => `CH${c + 1}`), ...Array.from({ length: this.sondas }, (_, c) => `D${c}`)]; }
  private mostrarAjustes() {
    this.sel.base.value = String(this.o.base);
    this.sel.vdiv.value = String(this.o.vdiv);
    this.sel.modo.value = this.o.doInicio ? 'inicio' : 'continuo';
    this.sel.gatilho.value = `${this.o.gatilho} ${this.o.borda}`;
    this.sel.gatilho.hidden = this.o.doInicio || !this.sel.gatilho.length;
    this.bCongela.hidden = this.o.doInicio;
    if (!this.canais) this.freq = false;
    this.bEspectro.hidden = !this.canais; this.bEspectro.setAttribute('aria-pressed', String(this.freq));
    this.sel.vdiv.hidden = !this.canais || this.freq;
    this.bCursor.hidden = this.freq;
  }
  private congelar(sim: boolean) {
    this.parado = sim && this.vivo ? this.t0 : null;
    // O registro segue gravando na simulação; congelado, a tela fica com uma cópia.
    this.copia = this.parado !== null ? copiar(this.vivo!) : null;
    this.bCongela.querySelector('span')!.textContent = this.parado !== null ? 'Continuar' : 'Congelar';
  }

  desenhar() {
    const reg = this.copia ?? this.vivo, { canais, sondas } = this;
    this.aviso.hidden = canais + sondas > 0;
    const p = preparar(this.cv);
    if (!p) return;
    const { g, w, h: alt } = p;
    // Canais em cima e pontas lógicas embaixo; se só há um tipo, ele usa a tela toda.
    const h = !sondas || this.freq ? alt : canais ? alt * Math.max(0.35, 0.75 - 0.05 * sondas) : 0;
    quadriculado(g, w, h || alt, NX, h ? NY : 1);
    this.leitura.hidden = !this.cursores || this.freq;
    if (!reg || !reg.n) { this.medidas.replaceChildren(); this.leitura.textContent = 'Toque em Rodar para ver o sinal.'; return; }
    const T = reg.janela, t0 = (this.t0 = this.parado ?? reg.inicioDaTela(this.o.gatilho, this.o.borda)), t1 = t0 + T;
    if (this.freq) { this.emFrequencia(g, reg, t0, t1, w, h); return; }
    const i0 = Math.max(0, reg.indice(t0) - 1), i1 = Math.min(reg.n, reg.indice(t1) + 1);

    let lo = Infinity, hi = -Infinity;
    for (let c = 0; c < canais; c++) for (let i = i0; i < i1; i++) { const [a, b] = reg.faixa(c, i); lo = Math.min(lo, a); hi = Math.max(hi, b); }
    this.escalar(lo, hi);
    const X = (t: number) => ((t - t0) / T) * w, Y = (v: number) => h / 2 - ((v - this.centro) / this.volts / NY) * h;

    if (sondas) this.logicos(g, reg, X, i0, i1, w, h, alt);
    const zero = Y(0);
    if (canais && zero > 0 && zero < h) { g.setLineDash([4, 4]); linha(g, 0, zero, w, zero, '#86a5c2'); g.setLineDash([]); g.fillStyle = '#c3d8ee'; g.fillText('0 V', 4, zero - 4); }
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
    g.fillText(`${canais ? `${mostrarValor(this.volts, 'V')}/div   ` : ''}${mostrarValor(this.o.base, 's')}/div`, w - 6, (h || alt) - 6);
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
      this.cursores.forEach((f, k) => { linha(g, f * w, 0, f * w, alt, '#ffffff'); g.fillStyle = '#ffffff'; g.fillText('AB'[k], Math.min(w - 12, f * w + 4), 14); });
      const vs = (t: number) => Array.from({ length: canais }, (_, c) => { const v = reg.valorEm(c, t); return `CH${c + 1} ${v === null ? '—' : mostrarValor(v, 'V', 4)}`; }).concat(sondas ? [this.palavra(reg, t)] : []).join('  ');
      const dt = Math.abs(b - a);
      this.leitura.textContent = `A: ${mostrarValor(a, 's', 4)}  ${vs(a)}\nB: ${mostrarValor(b, 's', 4)}  ${vs(b)}\nΔt ${mostrarValor(dt, 's', 4)}${dt > 0 ? `   1/Δt ${mostrarValor(1 / dt, 'Hz', 4)}` : ''}`;
    }
  }

  /** Amplitude de cada frequência no trecho da tela, com as harmônicas do sinal periódico. */
  private emFrequencia(g: CanvasRenderingContext2D, reg: Registro, t0: number, t1: number, w: number, h: number) {
    const a = Math.max(t0, reg.comeco), b = Math.min(t1, reg.fim);
    if (!(b - a > reg.janela * 0.2)) { this.medidas.textContent = 'Juntando sinal para calcular o espectro…'; return; }
    const es = Array.from({ length: this.canais }, (_, c) => espectro(reg, c, a, b)), df = es[0].df;
    const maior = Math.max(...es.flatMap((e) => [...e.amp.subarray(2)]), 1e-12), topo = escala125(maior / (NY - 1));
    // Vai até a última raia que ainda se enxerga; o registro guarda uns 2000 pontos por tela.
    const ultima = Math.max(...es.map((e) => { let k = 500; while (k > 1 && e.amp[k] < maior * 0.02) k--; return k; })), porDiv = escala125((Math.max(ultima, 10) * df * 1.1) / NX), fim = porDiv * NX;
    const X = (f: number) => (f / fim) * w, Y = (v: number) => h - 1 - (v / topo / NY) * h;
    g.lineWidth = 2; g.lineJoin = 'round';
    es.forEach((e, c) => { g.strokeStyle = CORES_CANAL[c]; g.beginPath(); for (let k = 0; k * df <= fim && k < e.amp.length; k++) g.lineTo(X(k * df), Y(e.amp[k])); g.stroke(); });
    g.fillStyle = '#c3d8ee'; g.fillText('0 Hz', 4, h - 8);
    g.textAlign = 'right'; g.fillText(`${mostrarValor(topo, 'V')}/div   ${mostrarValor(porDiv, 'Hz')}/div`, w - 6, 18); g.textAlign = 'left';
    this.medidas.replaceChildren(...es.map((_, c) => {
      const m = harmonicas(reg, c, a, b), el = document.createElement('span'), n = document.createElement('b');
      n.textContent = `CH${c + 1}`; n.style.background = CORES_CANAL[c];
      const v = (x: number) => mostrarValor(x < 1e-4 * m!.amp[0] ? 0 : x, 'V');
      el.append(n, m ? ` f ${mostrarValor(m.f, 'Hz', 4)}   ${m.amp.slice(0, 9).map((x, i) => `${i + 1}ª ${v(x)}`).join('   ')}   distorção (DHT) ${String(m.dht < 1e-4 ? 0 : Number((m.dht * 100).toPrecision(3))).replace('.', ',')} %` : ' Sem período inteiro na tela: aumente o tempo por divisão.');
      return el;
    }), Object.assign(document.createElement('span'), { textContent: `Amplitudes de pico. Uma raia a cada ${mostrarValor(df, 'Hz')}: mais tempo por divisão separa melhor.` }));
  }

  /** Nível de cada ponta no instante, da mais alta para D0, e o número que elas formam. */
  private palavra(reg: Registro, t: number) {
    const b = Array.from({ length: this.sondas }, (_, k) => { if (reg.valorEm(this.canais + k, t) === null) return '—'; const v = reg.valor(this.canais + k, Math.min(reg.n - 1, reg.indice(t))); return v >= 3 ? '1' : v <= 1.5 ? '0' : 'X'; }).reverse().join('');
    return `${this.sondas > 1 ? `D${this.sondas - 1}…D0` : 'D0'} = ${b}${this.sondas > 1 && /^[01]+$/.test(b) ? ` (${parseInt(b, 2)})` : ''}`;
  }

  /** Um traço de 0 a 5 V por ponta; a faixa do meio, que não é nível válido, fica marcada em vermelho. */
  private logicos(g: CanvasRenderingContext2D, reg: Registro, X: (t: number) => number, i0: number, i1: number, w: number, topo: number, alt: number) {
    const faixa = (alt - topo - (topo ? 8 : 24)) / this.sondas;
    for (let k = 0; k < this.sondas; k++) {
      const c = this.canais + k, y1 = topo + (topo ? 8 : 0) + faixa * (k + 1) - 5, a = Math.min(faixa - 14, 46), Y = (v: number) => y1 - (Math.min(5, Math.max(0, v)) / 5) * a;
      g.lineWidth = 1; linha(g, 0, y1 + 4, w, y1 + 4, '#1f3850');
      g.lineWidth = 2; g.lineJoin = 'round';
      for (const [cor, ruim] of [[CORES[(k + 4) % CORES.length], false], ['#ff4d4d', true]] as const) {
        g.strokeStyle = cor; g.beginPath();
        let x0 = 0, y0 = 0, antes = false;
        for (let i = i0; i < i1; i++) {
          const [lo, hi] = reg.faixa(c, i), v = reg.valor(c, i), x = X(reg.tempo(i)), y = Y(v), meio = lo > 1.5 && hi < 3;
          if (i > i0 && (ruim ? meio && antes : true)) { g.moveTo(x0, y0); g.lineTo(x, y); if (!ruim && hi > lo) { g.moveTo(x, Y(lo)); g.lineTo(x, Y(hi)); } }
          x0 = x; y0 = y; antes = meio;
        }
        g.stroke();
      }
      g.fillStyle = '#0b1622'; g.fillRect(2, y1 - a / 2 - 10, 24, 20);
      g.fillStyle = CORES[(k + 4) % CORES.length]; g.fillText(`D${k}`, 5, y1 - a / 2 + 5);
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
