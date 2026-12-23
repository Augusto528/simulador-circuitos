// Catálogo de peças: pinos, campos editáveis, desenho e o que cada uma vira na conta.
import type { Elemento } from './mna.ts';

export interface Peca { id: string; tipo: string; x: number; y: number; rot: number; v: Record<string, number | string> }
export interface Pino { n: string; x: number; y: number }
export interface Campo {
  id: string; rotulo: string; padrao: number | string; unid?: string;
  min?: number; opcoes?: [string, string][]; barra?: boolean; max?: number;
  /** Só aparece quando faz sentido. */
  se?: (v: Peca['v']) => boolean;
}
/** Leituras que o desenho usa durante a simulação. */
export interface Leitura { tensao: (pino: string) => number; corrente: number; led13?: boolean }
export interface Tipo {
  nome: string; grupo: string; pinos: Pino[]; campos: Campo[];
  /** Área de toque: x, y, largura, altura. */
  caixa: [number, number, number, number];
  desenho: (v: Peca['v'], l?: Leitura) => string;
  /** O primeiro elemento é o que fornece a corrente mostrada. */
  elementos: (v: Peca['v'], no: (pino: string) => number) => Elemento[];
  rotulo?: (v: Peca['v'], l?: Leitura) => string;
}

const MODO: Campo[] = [{ id: 'modo', rotulo: 'Mostrar', padrao: 'media', opcoes: [['media', 'Média (DC)'], ['rms', 'RMS (AC)']] }];
export const MAX_CANAIS = 4;

const num = (v: number | string) => Number(v);
const dois: Pino[] = [{ n: 'a', x: -40, y: 0 }, { n: 'b', x: 40, y: 0 }];
const caixa2: Tipo['caixa'] = [-32, -18, 64, 36];
const pernas = (x: number) => `<path d="M-40 0H${-x}M${x} 0H40"/>`;

const CORES: Record<string, { rgb: string; vf: number; nome: string }> = {
  vermelho: { rgb: '#e0322b', vf: 1.9, nome: 'Vermelho' },
  amarelo: { rgb: '#e8b10c', vf: 2.0, nome: 'Amarelo' },
  verde: { rgb: '#2fa84f', vf: 2.1, nome: 'Verde' },
  azul: { rgb: '#2f7de0', vf: 3.1, nome: 'Azul' },
  branco: { rgb: '#cfd8e6', vf: 3.1, nome: 'Branco' },
};
const FORMAS: Record<string, string> = {
  seno: 'M-10 0q5-14 10 0t10 0', quadrada: 'M-10 0V-7H0V7H10V0', triangular: 'M-10 0L-5-8L5 8L10 0', serra: 'M-10 7L0-7V7L10-7V7',
};
const NVT_LED = 2 * 0.02585;
const R_LED = 5;

const pinosUno: Pino[] = [
  ...['GND', '13', '12', '11', '10', '9', '8', '7', '6', '5', '4', '3', '2', '1', '0'].map((n, i) => ({ n, x: -140 + 20 * i, y: -100 })),
  ...['3V3', '5V', 'GND2', 'GND3', '', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5'].map((n, i) => ({ n, x: -60 + 20 * i, y: 100 })).filter((p) => p.n),
];

export const TIPOS: Record<string, Tipo> = {
  uno: {
    nome: 'Arduino Uno', grupo: 'Placas', pinos: pinosUno, campos: [], caixa: [-160, -84, 320, 168],
    desenho: (_, l) =>
      `<rect class="placa" x="-160" y="-108" width="320" height="216" rx="12"/>
       <rect class="usb" x="-174" y="-62" width="52" height="46" rx="3"/><rect class="chip" x="-10" y="24" width="140" height="32" rx="3"/>
       <text class="serigrafia grande" x="60" y="-12">UNO</text><text class="serigrafia" x="60" y="6">ATmega328P</text>
       <circle cx="-90" cy="-52" r="5" fill="${l?.led13 ? '#ffb02e' : '#35524b'}"/><text class="serigrafia" x="-78" y="-48" style="text-anchor:start">L (13)</text>` +
      pinosUno.map((p) => `<rect class="furo" x="${p.x - 7}" y="${p.y - 7}" width="14" height="14" rx="2"/><text class="serigrafia" x="${p.x}" y="${p.y < 0 ? p.y + 20 : p.y - 13}">${p.n.replace(/^GND\d/, 'GND')}</text>`).join(''),
    elementos: () => [],
  },
  resistor: {
    nome: 'Resistor', grupo: 'Básicos', pinos: dois, caixa: caixa2,
    campos: [{ id: 'r', rotulo: 'Resistência', padrao: 1000, unid: 'Ω', min: 1e-3 }],
    desenho: () => pernas(24) + '<path d="M-24 0l4-9 8 18 8-18 8 18 8-18 8 18 4-9"/>',
    elementos: (v, no) => [{ t: 'R', a: no('a'), b: no('b'), r: num(v.r) }],
  },
  capacitor: {
    nome: 'Capacitor', grupo: 'Básicos', pinos: dois, caixa: caixa2,
    campos: [{ id: 'c', rotulo: 'Capacitância', padrao: 1e-6, unid: 'F', min: 1e-13 }],
    desenho: () => pernas(5) + '<path d="M-5-14V14M5-14V14"/>',
    elementos: (v, no) => [{ t: 'C', a: no('a'), b: no('b'), c: num(v.c) }],
  },
  indutor: {
    nome: 'Indutor', grupo: 'Básicos', pinos: dois, caixa: caixa2,
    campos: [{ id: 'l', rotulo: 'Indutância', padrao: 1e-3, unid: 'H', min: 1e-10 }],
    desenho: () => pernas(24) + '<path d="M-24 0a6 7 0 0 1 12 0a6 7 0 0 1 12 0a6 7 0 0 1 12 0a6 7 0 0 1 12 0"/>',
    elementos: (v, no) => [{ t: 'L', a: no('a'), b: no('b'), l: num(v.l) }],
  },
  pot: {
    nome: 'Potenciômetro', grupo: 'Básicos', pinos: [...dois, { n: 'cursor', x: 0, y: -40 }], caixa: [-32, -26, 64, 44],
    campos: [
      { id: 'r', rotulo: 'Resistência', padrao: 10000, unid: 'Ω', min: 1 },
      { id: 'pos', rotulo: 'Posição', padrao: 50, unid: '%', barra: true },
    ],
    desenho: () => pernas(24) + '<path d="M-24 0l4-9 8 18 8-18 8 18 8-18 8 18 4-9M0-40V-12M-5-19l5 8 5-8"/>',
    // Posição 0 % = cursor no pino a. Sobra 1 Ω em cada ponta, como resistência de contato.
    elementos: (v, no) => [
      { t: 'R', a: no('a'), b: no('cursor'), r: 1 + (num(v.r) * num(v.pos)) / 100 },
      { t: 'R', a: no('cursor'), b: no('b'), r: 1 + num(v.r) * (1 - num(v.pos) / 100) },
    ],
    rotulo: (v) => `${v.pos} %`,
  },
  botao: {
    nome: 'Botão', grupo: 'Básicos', pinos: dois, caixa: [-28, -30, 56, 44], campos: [],
    desenho: (v) => pernas(20) + `<circle cx="-18" cy="0" r="3"/><circle cx="18" cy="0" r="3"/><path d="M-22 ${v.on ? -3 : -12}H22M0 ${v.on ? -3 : -12}V${v.on ? -17 : -26}M-8 ${v.on ? -17 : -26}H8"/>`,
    elementos: (v, no) => [{ t: 'R', a: no('a'), b: no('b'), r: v.on ? 0.05 : 1e9 }],
  },
  chave: {
    nome: 'Chave', grupo: 'Básicos', pinos: dois, caixa: [-28, -26, 56, 40], campos: [],
    desenho: (v) => pernas(20) + `<circle cx="-18" cy="0" r="3"/><circle cx="18" cy="0" r="3"/><path d="M-16-2L${v.on ? '16-2' : '12-20'}"/>`,
    elementos: (v, no) => [{ t: 'R', a: no('a'), b: no('b'), r: v.on ? 0.05 : 1e9 }],
  },
  led: {
    nome: 'LED', grupo: 'Semicondutores', pinos: dois, caixa: [-28, -28, 56, 46],
    campos: [{ id: 'cor', rotulo: 'Cor', padrao: 'vermelho', opcoes: Object.entries(CORES).map(([k, c]) => [k, c.nome]) }],
    desenho: (v, l) => {
      const c = CORES[v.cor] ?? CORES.vermelho;
      const brilho = l ? Math.min(1, Math.sqrt(Math.max(0, l.corrente) / 0.02)) : 0;
      return `<circle class="halo" r="${16 + 14 * brilho}" fill="${c.rgb}" opacity="${(0.55 * brilho).toFixed(3)}"/>` + pernas(11) +
        `<path d="M-11-11V11L11 0Z" fill="${c.rgb}" fill-opacity="${(0.25 + 0.75 * brilho).toFixed(3)}"/><path d="M11-11V11M2-15l7-9m-4 1l4-1 0 4M10-13l7-9m-4 1l4-1 0 4"/>`;
    },
    elementos: (v, no) => {
      const vf = (CORES[v.cor] ?? CORES.vermelho).vf;
      return [
        { t: 'D', a: no('a'), b: no('#meio'), is: 0.02 / (Math.exp((vf - 0.02 * R_LED) / NVT_LED) - 1), nvt: NVT_LED },
        { t: 'R', a: no('#meio'), b: no('b'), r: R_LED },
      ];
    },
  },
  diodo: {
    nome: 'Diodo', grupo: 'Semicondutores', pinos: dois, caixa: caixa2, campos: [],
    desenho: () => pernas(11) + '<path d="M-11-11V11L11 0Z"/><path d="M11-11V11"/>',
    elementos: (_, no) => [{ t: 'D', a: no('a'), b: no('b'), is: 1e-14, nvt: 0.02585 }],
  },
  fonte: {
    nome: 'Fonte DC', grupo: 'Fontes', pinos: [{ n: '+', x: -40, y: 0 }, { n: '−', x: 40, y: 0 }], caixa: caixa2,
    campos: [{ id: 'v', rotulo: 'Tensão', padrao: 5, unid: 'V' }],
    desenho: () => pernas(5) + '<path d="M-5-16V16M5-8V8M-20-14h8M-16-18v8"/>',
    elementos: (v, no) => [{ t: 'V', a: no('+'), b: no('−'), v: () => num(v.v) }],
  },
  gerador: {
    nome: 'Gerador de sinal', grupo: 'Fontes', pinos: [{ n: '+', x: -40, y: 0 }, { n: '−', x: 40, y: 0 }], caixa: [-24, -24, 48, 48],
    campos: [
      { id: 'onda', rotulo: 'Onda', padrao: 'seno', opcoes: [['seno', 'Senoidal'], ['quadrada', 'Quadrada'], ['triangular', 'Triangular'], ['serra', 'Dente de serra']] },
      { id: 'amp', rotulo: 'Amplitude', padrao: 5, unid: 'V' },
      { id: 'f', rotulo: 'Frequência', padrao: 60, unid: 'Hz', min: 1e-3 },
      { id: 'dc', rotulo: 'Deslocamento', padrao: 0, unid: 'V' },
      { id: 'fase', rotulo: 'Fase', padrao: 0, unid: '°' },
      { id: 'ciclo', rotulo: 'Ciclo alto', padrao: 50, unid: '%', min: 0, max: 100, se: (v) => v.onda === 'quadrada' },
    ],
    desenho: (v) => pernas(18) + `<circle r="18"/><path d="${FORMAS[v.onda] ?? FORMAS.seno}"/><path d="M-32-12h8M-28-16v8"/>`,
    elementos: (v, no) => {
      const a = num(v.amp), f = num(v.f), dc = num(v.dc), alto = num(v.ciclo) / 100;
      const x = (t: number) => t * f + num(v.fase) / 360; // em períodos
      const frac = (n: number) => n - Math.floor(n);
      const onda: Record<string, { v: (t: number) => number; trecho?: (t: number) => number }> = {
        seno: { v: (t) => Math.sin(2 * Math.PI * x(t)) },
        quadrada: { v: (t) => (frac(x(t)) < alto ? 1 : -1), trecho: (t) => (frac(x(t)) < alto ? 1 : 0) },
        triangular: { v: (t) => 1 - 4 * Math.abs(frac(x(t) + 0.25) - 0.5) },
        serra: { v: (t) => 2 * frac(x(t) + 0.5) - 1, trecho: (t) => Math.floor(x(t) + 0.5) },
      };
      const o = onda[v.onda] ?? onda.seno;
      return [{ t: 'V', a: no('+'), b: no('−'), v: (t) => dc + a * o.v(t), trecho: o.trecho }];
    },
  },
  terra: {
    nome: 'Terra', grupo: 'Fontes', pinos: [{ n: 'terra', x: 0, y: -20 }], caixa: [-16, -12, 32, 30], campos: [],
    desenho: () => '<path d="M0-20V0M-14 0H14M-9 6H9M-4 12H4"/>', elementos: () => [],
  },
  no: {
    nome: 'Junção', grupo: 'Fontes', pinos: [{ n: 'nó', x: 0, y: 0 }], caixa: [-14, 4, 28, 18], campos: [],
    desenho: () => '<circle class="cheio" r="4"/>', elementos: () => [],
  },
  voltimetro: {
    nome: 'Voltímetro', grupo: 'Medição', pinos: [{ n: '+', x: -40, y: 0 }, { n: '−', x: 40, y: 0 }], caixa: [-24, -24, 48, 48], campos: MODO,
    desenho: () => pernas(18) + '<circle r="18"/><text class="letra" y="6">V</text><path d="M-32-12h8M-28-16v8"/>',
    elementos: (_, no) => [{ t: 'R', a: no('+'), b: no('−'), r: 1e7 }],
  },
  amperimetro: {
    nome: 'Amperímetro', grupo: 'Medição', pinos: [{ n: '+', x: -40, y: 0 }, { n: '−', x: 40, y: 0 }], caixa: [-24, -24, 48, 48], campos: MODO,
    desenho: () => pernas(18) + '<circle r="18"/><text class="letra" y="6">A</text><path d="M-32-12h8M-28-16v8"/>',
    elementos: (_, no) => [{ t: 'V', a: no('+'), b: no('−'), v: () => 0 }],
  },
  wattimetro: {
    nome: 'Wattímetro', grupo: 'Medição', caixa: [-24, -24, 48, 48], campos: [],
    // Corrente entra por I+ e sai por I−; a tensão é lida entre V+ e V−.
    pinos: [{ n: 'I+', x: -40, y: 0 }, { n: 'I−', x: 40, y: 0 }, { n: 'V+', x: 0, y: -40 }, { n: 'V−', x: 0, y: 40 }],
    desenho: () => pernas(18) + '<circle r="18"/><path d="M0-40V-18M0 18V40M-32-12h8M-28-16v8M8-32h8M12-36v8"/><text class="letra" y="6">W</text>',
    elementos: (_, no) => [{ t: 'V', a: no('I+'), b: no('I−'), v: () => 0 }, { t: 'R', a: no('V+'), b: no('V−'), r: 1e7 }],
  },
  canal: {
    nome: 'Canal do osciloscópio', grupo: 'Medição', caixa: [-20, -18, 40, 36], campos: [],
    // Não carrega o circuito. Com o − solto, mede em relação ao terra.
    pinos: [{ n: '+', x: -40, y: 0 }, { n: '−', x: 40, y: 0 }],
    desenho: () => pernas(16) + '<rect class="telinha" x="-16" y="-14" width="32" height="28" rx="4"/><path class="sinal" d="M-10 0q5-14 10 0t10 0"/><path d="M-32-12h8M-28-16v8"/>',
    elementos: () => [],
  },
};

export function pinoNoMundo(p: Peca, pino: Pino): { x: number; y: number } {
  const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][p.rot & 3];
  return { x: p.x + pino.x * c - pino.y * s, y: p.y + pino.x * s + pino.y * c };
}
