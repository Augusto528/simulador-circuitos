// Junta o desenho, a conta analógica e o Uno.
import { Circuito, type Elemento } from './mna.ts';
import { TIPOS } from './pecas.ts';
import type { Projeto } from './projeto.ts';
import { Uno } from './uno.ts';

const PASSO_MAX = 50e-6;
const chave = (peca: string, pino: string) => `${peca}.${pino}`;

/** Número do nó de cada pino; o terra é 0. */
export function numerarNos(p: Projeto): { no: Map<string, number>; total: number } {
  const pai = new Map<string, string>();
  const raiz = (k: string): string => { while (pai.get(k) !== k) k = pai.get(k)!; return k; };
  const unir = (a: string, b: string) => pai.set(raiz(a), raiz(b));
  pai.set('terra', 'terra');
  for (const q of p.pecas) for (const k of TIPOS[q.tipo].pinos) pai.set(chave(q.id, k.n), chave(q.id, k.n));
  for (const f of p.fios) unir(chave(f.a.peca, f.a.pino), chave(f.b.peca, f.b.pino));
  let temTerra = false;
  for (const q of p.pecas) {
    if (q.tipo === 'terra') { unir(chave(q.id, 'terra'), 'terra'); temTerra = true; }
    if (q.tipo === 'uno') { for (const g of ['GND', 'GND2', 'GND3']) unir(chave(q.id, g), 'terra'); temTerra = true; }
  }
  // Sem terra desenhado, o negativo da primeira fonte vira a referência.
  if (!temTerra) {
    const f = p.pecas.find((q) => q.tipo === 'fonte' || q.tipo === 'gerador');
    if (f) unir(chave(f.id, '−'), 'terra');
  }
  const num = new Map<string, number>([[raiz('terra'), 0]]);
  const no = new Map<string, number>();
  for (const k of pai.keys()) {
    const r = raiz(k);
    if (!num.has(r)) num.set(r, num.size);
    no.set(k, num.get(r)!);
  }
  return { no, total: num.size };
}

export class Simulacao {
  circ: Circuito;
  uno?: Uno;
  avisos = new Set<string>();
  passoMax = PASSO_MAX;
  private no: Map<string, number>;
  private faixa = new Map<string, [number, number]>();
  private pinosUno: { pino: string; no: number; el: number }[] = [];
  private carga = new Map<string, { q: number; t: number; i: number }>();
  private vmed = new Map<string, number>();
  private p: Projeto;

  constructor(p: Projeto, hex?: string) {
    this.p = p;
    const { no, total } = numerarNos(p);
    this.no = no;
    let nos = total;
    const els: Elemento[] = [];
    const uno = p.pecas.find((q) => q.tipo === 'uno');
    if (uno && hex) this.uno = new Uno(hex);
    const ligados = new Set(p.fios.flatMap((f) => [chave(f.a.peca, f.a.pino), chave(f.b.peca, f.b.pino)]));

    for (const q of p.pecas) {
      const ini = els.length;
      els.push(...TIPOS[q.tipo].elementos(q.v, this.noDe(q.id, () => nos++)));
      this.faixa.set(q.id, [ini, els.length]);
    }
    if (uno) for (const { n } of TIPOS.uno.pinos) {
      if (!ligados.has(chave(uno.id, n)) || n.startsWith('GND')) continue;
      const a = no.get(chave(uno.id, n))!;
      const meio = nos++;
      if (n !== '5V' && n !== '3V3') this.pinosUno.push({ pino: n, no: a, el: els.length });
      const v = n === '3V3' ? 3.3 : n === '5V' ? 5 : 0;
      els.push({ t: 'V', a: meio, b: 0, v: () => v }, { t: 'R', a: meio, b: a, r: v ? 0.05 : 1e9 });
    }
    this.circ = new Circuito(nos, els);
    this.passoMax = this.calcularPasso();
    if (this.uno) {
      this.uno.aoMudar = () => {
        // O circuito chega até agora com os níveis antigos; só então os novos entram.
        this.circ.avancar(this.uno!.tempo, this.passoMax);
        this.acionarPinos();
      };
      this.acionarPinos();
    }
  }

  private calcularPasso() {
    const f = Math.max(0, ...this.p.pecas.filter((q) => q.tipo === 'gerador').map((q) => Number(q.v.f)));
    return Math.min(passoPara(this.circ.els), Math.max(1e-6, 1 / (100 * f)));
  }

  private noDe(id: string, novo: () => number) {
    return (pino: string) => {
      const k = chave(id, pino);
      if (!this.no.has(k)) this.no.set(k, novo()); // nó interno da peça
      return this.no.get(k)!;
    };
  }

  private acionarPinos() {
    for (const { pino, el } of this.pinosUno) {
      const { v, r } = this.uno!.saida(pino);
      const fonte = this.circ.els[el], res = this.circ.els[el + 1];
      if (fonte.t !== 'V' || res.t !== 'R') continue;
      if (fonte.v(0) !== v || res.r !== r) {
        fonte.v = () => v;
        res.r = r;
        this.circ.degrau();
      }
    }
  }

  private lerPinos() {
    for (const { pino, no } of this.pinosUno) this.uno!.ler(pino, this.circ.tensao(no));
  }

  /** Avança até o instante `ate` (segundos simulados), ou até `parar` pedir. */
  rodar(ate: number, parar: () => boolean = () => false) {
    const { circ, uno, passoMax } = this;
    while (ate - circ.t > 1e-12 && !parar()) {
      const alvo = Math.min(ate, circ.t + passoMax);
      if (uno) {
        uno.executarAte(alvo);
        circ.avancar(Math.max(alvo, uno.tempo), passoMax);
        this.lerPinos();
      } else circ.avancar(alvo, passoMax);
    }
  }

  /** Aplica valores editados (potenciômetro, botão, resistência) sem reiniciar. */
  atualizar(id: string) {
    const q = this.p.pecas.find((k) => k.id === id)!;
    const [ini] = this.faixa.get(id)!;
    TIPOS[q.tipo].elementos(q.v, this.noDe(id, () => 0)).forEach((e, i) => Object.assign(this.circ.els[ini + i], e));
    this.passoMax = this.calcularPasso();
    this.circ.degrau();
  }

  tensao(peca: string, pino: string) { return this.circ.tensao(this.no.get(chave(peca, pino)) ?? 0); }

  /** Médias desde a última chamada: é o que um multímetro em DC e o olho enxergam. */
  medir() {
    for (const q of this.p.pecas) {
      const [ini, fim] = this.faixa.get(q.id)!;
      if (ini === fim) continue;
      const e = this.circ.els[ini], antes = this.carga.get(q.id);
      const dt = this.circ.t - (antes?.t ?? 0);
      const i = dt > 0 ? (e.q - (antes?.q ?? 0)) / dt : antes?.i ?? 0;
      this.carga.set(q.id, { q: e.q, t: this.circ.t, i });
      if (q.tipo === 'voltimetro') this.vmed.set(q.id, i * 1e7);
      if (q.tipo === 'led' && i > 0.03) this.avisos.add('Corrente acima de 30 mA num LED: na bancada ele queimaria. Aumente o resistor.');
    }
    for (const { pino, el } of this.pinosUno) {
      if (Math.abs(this.circ.els[el + 1].i0) > 0.04) this.avisos.add(`Pino ${pino} do Uno passou de 40 mA, o limite do ATmega328P.`);
    }
  }

  corrente(id: string) { return this.carga.get(id)?.i ?? 0; }
  tensaoMedia(id: string) { return this.vmed.get(id) ?? 0; }
}

/** Passo pequeno o bastante para a oscilação ou onda mais rápida do circuito. */
function passoPara(els: Elemento[]): number {
  let h = PASSO_MAX, lMin = Infinity, cMin = Infinity, rMin = Infinity;
  for (const e of els) {
    if (e.t === 'L') lMin = Math.min(lMin, e.l);
    if (e.t === 'C') cMin = Math.min(cMin, e.c);
    if (e.t === 'R' && e.r >= 10) rMin = Math.min(rMin, e.r);
  }
  if (lMin < Infinity && cMin < Infinity) h = Math.min(h, (2 * Math.PI * Math.sqrt(lMin * cMin)) / 100);
  if (cMin < Infinity && rMin < Infinity) h = Math.min(h, (rMin * cMin) / 20);
  if (lMin < Infinity && rMin < Infinity) h = Math.min(h, lMin / rMin / 5);
  return Math.max(h, 1e-6);
}
