// Circuitos lógicos: portas, flip-flops e integrados. Cada um é uma conta sobre os níveis dos pinos, ligada ao circuito por modulos.ts.
import type { Elemento } from './mna.ts';
import type { Ligacao, Modulo } from './modulos.ts';

type Niveis = Record<string, boolean>;
export interface Logico {
  entradas: string[]; saidas: string[];
  /** Entradas que, soltas, valem 1 (controles ativos em 0). As outras soltas valem 0. */
  sobe?: string[];
  /** Saídas a partir das entradas de agora, das de um instante antes e da memória. */
  /** Entrada, relógio e saída de um registrador de 8 bits em `mem.s`, para o SPI do chip escrever um byte de uma vez. */
  serie?: [string, string, string];
  calc: (e: Niveis, a: Niveis, m: Record<string, number>, campos: Ligacao['campos']) => (boolean | number)[];
}

/** 5 V com 50 Ω, como a família HC. Baixo até 1,5 V, alto a partir de 3 V; no meio, mantém o anterior. */
export const elementosLogicos = (d: Logico, no: (p: string) => number): Elemento[] => [
  ...d.saidas.map((p): Elemento => ({ t: 'P', a: no(p), b: 0, v: 0, r: 50 })),
  ...(d.sobe ?? []).map((p): Elemento => ({ t: 'P', a: no(p), b: 0, v: 5, r: 1e5 })),
];

// shortcut: toda porta responde em 1 µs (a real, em uns 10 ns); acima de uns 100 kHz o atraso aparece na forma de onda.
export class CircuitoLogico implements Modulo {
  private antes: Niveis | null = null; private mem: Record<string, number> = {};
  private l: Ligacao; private d: Logico; spi?: Modulo['spi'];
  // Ao ligar, cada peça acorda 1 µs depois da outra: com todas juntas, um latch de portas oscilaria para sempre.
  proximo?: number;
  constructor(l: Ligacao, d: Logico) { this.l = l; this.d = d; this.proximo = (l.ordem + 1) * 1e-6;
    if (d.serie) { const [din, clk, dout] = d.serie, m = this.mem; this.spi = { din, clk, dout, byte: (b) => { const s = m.s ?? 0; m.s = b; return s; } }; }
  }
  passo(t: number) {
    if (this.proximo !== undefined) { if (t < this.proximo - 1e-9) return; this.proximo = undefined; }
    const { l, d } = this, e: Niveis = {};
    for (const p of d.entradas) { const v = l.v(p); e[p] = v >= 3 || (v > 1.5 && !!this.antes?.[p]); }
    // Enquanto as saídas se acomodam, mudança no relógio não conta como borda.
    const antes = this.antes && t > (2 * l.total + 5) * 1e-6 ? this.antes : e;
    d.calc(e, antes, this.mem, l.campos).forEach((s, i) => l.aciona(i, { v: s ? 5 : 0 }));
    this.antes = e;
  }
}

/** Onda quadrada de 0 a 5 V que começa em 0. Para exatamente em cada borda. */
export class Relogio implements Modulo {
  proximo = 0; private l: Ligacao;
  constructor(l: Ligacao) { this.l = l; }
  passo(t: number) {
    const meio = 0.5 / Number(this.l.campos.f), k = Math.floor(t / meio + 1e-6);
    this.l.aciona(0, { v: k & 1 ? 5 : 0 });
    this.proximo = (k + 1) * meio;
  }
}

const sobe = (e: Niveis, a: Niveis, p: string) => e[p] && !a[p], desce = (e: Niveis, a: Niveis, p: string) => !e[p] && a[p];
const num = (e: Niveis, ps: string[]) => ps.reduce((s, p, i) => s + (e[p] ? 2 ** i : 0), 0);
const bitsDe = (x: number, n: number) => Array.from({ length: n }, (_, i) => (x >> i) & 1);
const porta = (f: (a: boolean, b: boolean) => boolean): Logico => ({ entradas: ['A', 'B'], saidas: ['Y'], calc: (e) => [f(e.A, e.B)] });
/** Na borda vale o que estava nas entradas um instante antes dela, como o tempo de preparo do circuito real. */
const flip = (dados: string[], f: (a: Niveis, q: number) => number): Logico => ({
  entradas: [...dados, 'CLK', "PR'", "CL'"], saidas: ['Q', "Q'"], sobe: ["PR'", "CL'"],
  calc: (e, a, m, c) => {
    m.q ??= 0;
    if (!e["CL'"]) m.q = 0; else if (!e["PR'"]) m.q = 1;
    else if ((c.borda === 'desce' ? desce : sobe)(e, a, 'CLK')) m.q = f(a, m.q);
    return [m.q, !m.q];
  },
});

export const LOGICOS = {
  e: porta((a, b) => a && b), ou: porta((a, b) => a || b), ne: porta((a, b) => !(a && b)), nou: porta((a, b) => !(a || b)), xou: porta((a, b) => a !== b), nxou: porta((a, b) => a === b),
  nao: { entradas: ['A'], saidas: ['Y'], calc: (e) => [!e.A] },
  ffd: flip(['D'], (a) => Number(a.D)),
  ffjk: flip(['J', 'K'], (a, q) => Number(a.J ? !a.K || !q : a.K ? 0 : q)),
  fft: flip(['T'], (a, q) => Number(a.T !== !!q)),
  ci74161: {
    entradas: ['CLK', "CLR'", "LD'", 'ENP', 'ENT', 'A', 'B', 'C', 'D'], saidas: ['QA', 'QB', 'QC', 'QD', 'RCO'], sobe: ["CLR'", "LD'", 'ENP', 'ENT'],
    calc: (e, a, m, c) => {
      m.q ??= 0;
      const borda = sobe(e, a, 'CLK');
      if (c.clr === '161' && !e["CLR'"]) m.q = 0;
      else if (borda) m.q = !a["CLR'"] ? 0 : !a["LD'"] ? num(a, ['A', 'B', 'C', 'D']) : a.ENP && a.ENT ? (m.q + 1) & 15 : m.q;
      return [...bitsDe(m.q, 4), m.q === 15 && e.ENT];
    },
  },
  ci74595: {
    serie: ['SER', 'SRCLK', "QH'"],
    entradas: ['SER', 'SRCLK', 'RCLK', "OE'", "SRCLR'"], saidas: ['QA', 'QB', 'QC', 'QD', 'QE', 'QF', 'QG', 'QH', "QH'"], sobe: ["SRCLR'"],
    calc: (e, a, m) => {
      m.s ??= 0; m.q ??= 0;
      const antes = m.s;
      if (!e["SRCLR'"]) m.s = 0; else if (sobe(e, a, 'SRCLK')) m.s = ((m.s << 1) | Number(a.SER)) & 255;
      if (sobe(e, a, 'RCLK')) m.q = antes; // com os dois relógios juntos, a saída fica um pulso atrás
      // shortcut: com OE' em 1 as saídas vão a 0 em vez de soltar; trocar quando houver barramento com terceiro estado.
      return [...bitsDe(e["OE'"] ? 0 : m.q, 8), m.s >> 7];
    },
  },
  ci4511: {
    entradas: ['A', 'B', 'C', 'D', 'LE', "BL'", "LT'"], saidas: ['a', 'b', 'c', 'd', 'e', 'f', 'g'], sobe: ["BL'", "LT'"],
    calc: (e, _, m) => {
      if (!e.LE) m.n = num(e, ['A', 'B', 'C', 'D']);
      const s = !e["LT'"] ? 127 : !e["BL'"] ? 0 : [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7c, 0x07, 0x7f, 0x67][m.n ?? 0] ?? 0;
      return bitsDe(s, 7);
    },
  },
  ci74138: {
    entradas: ['A', 'B', 'C', 'G1', "G2A'", "G2B'"], saidas: ["Y0'", "Y1'", "Y2'", "Y3'", "Y4'", "Y5'", "Y6'", "Y7'"], sobe: ['G1'],
    calc: (e) => { const on = e.G1 && !e["G2A'"] && !e["G2B'"], k = num(e, ['A', 'B', 'C']); return Array.from({ length: 8 }, (_, i) => !(on && i === k)); },
  },
  ci74151: {
    entradas: ['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'A', 'B', 'C', "G'"], saidas: ['Y', "Y'"],
    calc: (e) => { const y = !e["G'"] && e[`D${num(e, ['A', 'B', 'C'])}`]; return [y, !y]; },
  },
  ci74283: {
    entradas: ['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4', 'C0'], saidas: ['S1', 'S2', 'S3', 'S4', 'C4'],
    calc: (e) => bitsDe(num(e, ['A1', 'A2', 'A3', 'A4']) + num(e, ['B1', 'B2', 'B3', 'B4']) + Number(e.C0), 5),
  },
} satisfies Record<string, Logico>;
