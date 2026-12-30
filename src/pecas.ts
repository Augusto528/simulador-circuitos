// Catálogo de peças: pinos, campos editáveis, desenho e o que cada uma vira na conta.
import { ABERTO, FECHADO, type Elemento } from './mna.ts';
import { bessel } from './espectro.ts';
import { CircuitoLogico, elementosLogicos, LOGICOS, Relogio, type Logico } from './logica.ts';
import type { Dados } from './maquina.ts';
import { ErroPolinomio, lerRacional } from './polinomio.ts';
import { Dht, Encoder, LcdI2C, LcdParalelo, Oled, Servo, Ultrassom, type Hd44780, type Ligacao, type Modulo, Gps, Max7219, Mcp3008, Mpu6050, Neopixel, Passo28, PassoA4988 } from './modulos.ts';

export interface Peca { id: string; tipo: string; x: number; y: number; rot: number; v: Record<string, number | string> }
export interface Pino { n: string; x: number; y: number }
export interface Campo {
  id: string; rotulo: string; padrao: number | string; unid?: string;
  min?: number; opcoes?: [string, string][]; barra?: boolean; max?: number;
  /** Só aparece quando faz sentido. */
  se?: (v: Peca['v']) => boolean;
  /** Campo de texto: devolve o que está errado, ou vazio. */
  texto?: (t: string) => string;
}
/** Leituras que o desenho usa durante a simulação. */
export interface Leitura { tensao: (pino: string) => number; corrente: number; correntes: number[]; led13?: boolean; /** Relé atracado. */ ligado?: boolean; modulo?: Modulo }
export interface Tipo {
  nome: string; grupo: string; pinos: Pino[]; campos: Campo[];
  /** Área de toque: x, y, largura, altura. */
  caixa: [number, number, number, number];
  desenho: (v: Peca['v'], l?: Leitura) => string;
  /** O primeiro elemento é o que fornece a corrente mostrada. */
  elementos: (v: Peca['v'], no: (pino: string) => number) => Elemento[];
  rotulo?: (v: Peca['v'], l?: Leitura) => string;
  /** Desenho que fica por baixo dos fios. */
  fundo?: () => string;
  /** Letra do nome curto (R1, C2) e, se há mais de um elemento, o nome de cada um. */
  sigla?: string; partes?: string[];
  /** Pinos em cima e embaixo: o nome vai ao lado. */
  emPe?: true;
  /** Tem microcontrolador: roda o código. */
  placa?: true;
  /** Parte digital: vê os pinos a cada passo e responde por eles. */
  modulo?: (l: Ligacao) => Modulo;
  /** Aceita o dedo enquanto roda: o número da tecla naquele ponto, que fica em `v.on` até soltar; 0 se não há nada ali. */
  aperta?: (x: number, y: number) => number;
  /** Um toque liga, outro desliga; o estado fica guardado em `v.on`. */
  alterna?: true;
}

const MODO: Campo[] = [{ id: 'modo', rotulo: 'Mostrar', padrao: 'media', opcoes: [['media', 'Média (DC)'], ['rms', 'RMS (AC)']] }];
export const MAX_CANAIS = 4, MAX_SONDAS = 8;

const num = (v: number | string) => Number(v);
const maisMenos: Pino[] = [{ n: '+', x: -40, y: 0 }, { n: '−', x: 40, y: 0 }];
const dois: Pino[] = [{ n: 'a', x: -40, y: 0 }, { n: 'b', x: 40, y: 0 }];
const caixa2: Tipo['caixa'] = [-32, -18, 64, 36];
const pernas = (x: number) => `<path d="M-40 0H${-x}M${x} 0H40"/>`;

const CORES: Record<string, { rgb: string; vf: number; nome: string }> = {
  vermelho: { rgb: '#e0322b', vf: 1.9, nome: 'Vermelho' },
  amarelo: { rgb: '#e8b10c', vf: 2.0, nome: 'Amarelo' },
  verde: { rgb: '#1fae4c', vf: 2.1, nome: 'Verde' },
  azul: { rgb: '#2f7de0', vf: 3.1, nome: 'Azul' },
  branco: { rgb: '#cfd8e6', vf: 3.1, nome: 'Branco' },
};
const FORMAS: Record<string, string> = {
  seno: 'M-10 0q5-14 10 0t10 0', quadrada: 'M-10 0V-7H0V7H10V0', am: 'M-12 0q1-5 2 0t2 0q1-9 2 0t2 0q1-13 2 0t2 0q1-13 2 0t2 0q1-9 2 0t2 0', fm: 'M-12 0q3-13 6 0t6 0q1-13 2 0t2 0t2 0t2 0t2 0', triangular: 'M-10 0L-5-8L5 8L10 0', serra: 'M-10 7L0-7V7L10-7V7',
};
/** Os módulos I2C já vêm com resistores que puxam SDA e SCL para o VCC. */
const puxaI2C = (no: (p: string) => number): Elemento[] => ['SDA', 'SCL'].map((p) => ({ t: 'R', a: no('VCC'), b: no(p), r: 1e4 }));
const NVT_LED = 2 * 0.02585;
const R_LED = 5;

const pinosUno: Pino[] = [
  ...['GND', '13', '12', '11', '10', '9', '8', '7', '6', '5', '4', '3', '2', '1', '0'].map((n, i) => ({ n, x: -140 + 20 * i, y: -100 })),
  ...['3V3', '5V', 'GND2', 'GND3', '', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5'].map((n, i) => ({ n, x: -60 + 20 * i, y: 100 })).filter((p) => p.n),
];

/** O Mega com as duas fileiras de 22 a 53 na ponta, como na placa; os 5 V repetidos, AREF e as cópias de SDA e SCL ficam de fora. */
const pinosMega: Pino[] = [
  ...['GND', '13', '12', '11', '10', '9', '8', '7', '6', '5', '4', '3', '2', '1', '0', '', '14', '15', '16', '17', '18', '19', '20', '21'].map((n, i) => ({ n, x: -260 + 20 * i, y: -180 })),
  ...['3V3', '5V', 'GND2', 'GND3', '', ...Array.from({ length: 16 }, (_, i) => `A${i}`)].map((n, i) => ({ n, x: -200 + 20 * i, y: 180 })),
  ...Array.from({ length: 32 }, (_, i) => ({ n: String(22 + i), x: 240 + 20 * (i % 2), y: -140 + 20 * (i >> 1) })), { n: 'GND4', x: 240, y: 180 }, { n: 'GND5', x: 260, y: 180 },
].filter((p) => p.n);
/** O chip de 8 pinos, visto de cima com a marca à esquerda. O pino 1 é o reset e fica sem ligação. */
const pinosTiny: Pino[] = [
  ...['VCC', 'PB2', 'PB1', 'PB0'].map((n, i) => ({ n, x: -60 + 40 * i, y: -60 })),
  ...['PB3', 'PB4', 'GND'].map((n, i) => ({ n, x: -20 + 40 * i, y: 60 })),
];
const furosMega = pinosMega.map((p) => (Number(p.n) >= 22 ? `<rect class="furo" x="${p.x - 7}" y="${p.y - 7}" width="14" height="14" rx="2"/><text class="serigrafia" x="${p.x + (Number(p.n) % 2 ? 16 : -16)}" y="${p.y + 3}">${p.n}</text>` : p.n === 'GND4' ? `<rect class="furo" x="233" y="173" width="14" height="14" rx="2"/><text class="serigrafia" style="font-size:8.8px" x="250" y="205">GND</text>` : p.n === 'GND5' ? '<rect class="furo" x="253" y="173" width="14" height="14" rx="2"/>' : null)).filter(Boolean).join('');

/** O Pico deitado, com a USB à esquerda, na ordem dos 40 pinos de verdade; RUN, 3V3_EN e ADC_VREF ficam sem ligação. */
const pinosPico: Pino[] = [
  ...['VBUS', '', 'GND', '', '3V3', '', 'GP28', 'GND2', 'GP27', 'GP26', '', 'GP22', 'GND3', 'GP21', 'GP20', 'GP19', 'GP18', 'GND4', 'GP17', 'GP16'].map((n, i) => ({ n, x: -200 + 20 * i, y: -60 })),
  ...['GP0', 'GP1', 'GND5', 'GP2', 'GP3', 'GP4', 'GP5', 'GND6', 'GP6', 'GP7', 'GP8', 'GP9', 'GND7', 'GP10', 'GP11', 'GP12', 'GP13', 'GND8', 'GP14', 'GP15'].map((n, i) => ({ n, x: -200 + 20 * i, y: 60 })),
].filter((p) => p.n);

/** O ESP32 DevKitC V4 deitado, com a USB à esquerda, na ordem dos 38 pinos; EN e os seis pinos da memória flash ficam sem ligação. */
const pinosEsp32: Pino[] = [
  ...['5V', '', '', '', 'IO13', 'GND', 'IO12', 'IO14', 'IO27', 'IO26', 'IO25', 'IO33', 'IO32', 'IO35', 'IO34', 'VN', 'VP', '', '3V3'].map((n, i) => ({ n, x: -180 + 20 * i, y: -80 })),
  ...['', '', '', 'IO15', 'IO2', 'IO0', 'IO4', 'IO16', 'IO17', 'IO5', 'IO18', 'IO19', 'GND2', 'IO21', 'RX', 'TX', 'IO22', 'IO23', 'GND3'].map((n, i) => ({ n, x: -180 + 20 * i, y: 80 })),
].filter((p) => p.n);

/** As duas fileiras de uma placa ESP com a USB à esquerda, começando em `x`. */
const fileiras = (x: number, cima: string[], baixo: string[]): Pino[] => [cima, baixo].flatMap((l, k) => l.map((n, i) => ({ n, x: x + 20 * i, y: k ? 80 : -80 })).filter((p) => p.n));
/** ESP32-S3-DevKitC-1, 22 pinos de cada lado; RST e o segundo pino de 3V3 ficam sem ligação. */
const pinosS3 = fileiras(-200, ['GND', '5V', 'IO14', 'IO13', 'IO12', 'IO11', 'IO10', 'IO9', 'IO46', 'IO3', 'IO8', 'IO18', 'IO17', 'IO16', 'IO15', 'IO7', 'IO6', 'IO5', 'IO4', '', '', '3V3'],
  ['GND2', 'GND3', 'IO19', 'IO20', 'IO21', 'IO47', 'IO48', 'IO45', 'IO0', 'IO35', 'IO36', 'IO37', 'IO38', 'IO39', 'IO40', 'IO41', 'IO42', 'IO2', 'IO1', 'RX', 'TX', 'GND4']);
/** ESP32-C3-DevKitM-1, 15 pinos de cada lado; RST e os segundos pinos de 5V e 3V3 ficam sem ligação. */
const pinosC3 = fileiras(-140, ['GND', '5V', '', 'GND2', 'IO10', 'IO1', 'IO0', 'GND3', '', 'GND4', 'IO3', 'IO2', '3V3', '', 'GND5'],
  ['GND6', 'IO19', 'IO18', 'GND7', 'IO4', 'IO5', 'IO6', 'IO7', 'GND8', 'IO8', 'IO9', 'GND9', 'RX', 'TX', 'GND10']);

const pinosNano: Pino[] = [
  ...['13', '3V3', '', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', '5V', '', 'GND', ''].map((n, i) => ({ n, x: -140 + 20 * i, y: -50 })),
  ...['12', '11', '10', '9', '8', '7', '6', '5', '4', '3', '2', 'GND2', '', '0', '1'].map((n, i) => ({ n, x: -140 + 20 * i, y: 50 })),
].filter((p) => p.n);

/** Valores típicos arredondados de folha de dados; alto e baixo são o quanto a saída fica longe da alimentação. */
const AMPOPS: Record<string, { ganho: number; gbw: number; sr: number; alto: number; baixo: number; ro: number; /** Consumo parado de cada amplificador. */ iq: number }> = {
  LM741: { ganho: 2e5, gbw: 1e6, sr: 0.5e6, alto: 1, baixo: 1, ro: 75, iq: 1.7e-3 },
  LM358: { ganho: 1e5, gbw: 0.7e6, sr: 0.3e6, alto: 1.5, baixo: 0, ro: 75, iq: 0.35e-3 },
  TL072: { ganho: 2e5, gbw: 3e6, sr: 13e6, alto: 1.5, baixo: 1.5, ro: 75, iq: 1.4e-3 },
  MCP6002: { ganho: 4e5, gbw: 1e6, sr: 0.6e6, alto: 0.025, baixo: 0.025, ro: 75, iq: 0.1e-3 },
};
/** Bobina real amortece o próprio pico: L/R desta perda é 25 µs. */
const PERDA = 25e-6;
/** Velocidade do motor em rad/s. */
const rotacao = (v: Peca['v'], l: Leitura) => (l.tensao('#e') - l.tensao('−')) / num(v.k);

function bipolar(pol: 1 | -1): Tipo {
  // No PNP o emissor fica em cima, como no papel.
  const [c, e] = pol > 0 ? [-40, 40] : [40, -40];
  return {
    nome: pol > 0 ? 'Transistor NPN' : 'Transistor PNP', grupo: 'Transistores e amp-op', sigla: pol > 0 ? 'QN' : 'QP', partes: ['C–E'], caixa: [-26, -28, 56, 56], emPe: true,
    pinos: [{ n: 'C', x: 20, y: c }, { n: 'B', x: -40, y: 0 }, { n: 'E', x: 20, y: e }],
    campos: [{ id: 'beta', rotulo: 'Ganho β', padrao: 200, min: 1 }, { id: 'va', rotulo: 'Tensão de Early', padrao: 100, unid: 'V', min: 1 }],
    desenho: () => `<circle class="fundo" cx="4" r="24"/><path d="M-40 0H-8M-8-15V15M-8-7L20-20V-40M-8 7L20 20V40"/><path class="cheio" d="${pol > 0 ? 'M16 18l-10-1 4-7z' : 'M-4-9l10 1-4-7z'}"/>`,
    // shortcut: sem as capacitâncias internas, então o Bode não cai em alta frequência; desenhe Cπ e Cµ por fora se precisar.
    elementos: (v, no) => [{ t: 'Q', a: no('C'), b: no('E'), c: no('B'), d: no('E'), pol, is: 1e-14, bf: num(v.beta), br: 1, va: num(v.va) }],
    rotulo: (v) => `β ${v.beta}`,
  };
}
function mosfet(pol: 1 | -1): Tipo {
  const [d, s] = pol > 0 ? [-40, 40] : [40, -40];
  return {
    nome: pol > 0 ? 'MOSFET canal N' : 'MOSFET canal P', grupo: 'Transistores e amp-op', sigla: pol > 0 ? 'MN' : 'MP', partes: ['D–S', 'diodo'], caixa: [-26, -28, 56, 56], emPe: true,
    pinos: [{ n: 'D', x: 20, y: d }, { n: 'G', x: -40, y: 0 }, { n: 'S', x: 20, y: s }],
    campos: [
      { id: 'vth', rotulo: 'Tensão de limiar', padrao: 2, unid: 'V', min: 0.1 }, { id: 'k', rotulo: 'kn = µCox·W/L (A/V²)', padrao: 0.2, min: 1e-6 }, { id: 'lam', rotulo: 'λ (1/V)', padrao: 0.01, min: 0 },
    ],
    desenho: () => `<circle class="fundo" cx="4" r="24"/><path d="M-40 0H-13M-13-13V13M-6-17V-9M-6-4V4M-6 9V17M-6-13H20V-40M-6 13H20V40M-6 0H20V${pol > 0 ? 13 : -13}"/><path class="cheio" d="${pol > 0 ? 'M-5 0l10-4v8z' : 'M18 0l-10-4v8z'}"/>`,
    // Diodo de corpo: da fonte para o dreno no canal N.
    elementos: (v, no) => [{ t: 'M', a: no('D'), b: no('S'), c: no('G'), d: no('S'), pol, vth: num(v.vth), kn: num(v.k), lam: num(v.lam) },
      { t: 'D', a: no(pol > 0 ? 'S' : 'D'), b: no(pol > 0 ? 'D' : 'S'), is: 1e-14, nvt: 0.02585 }],
    rotulo: (v) => `Vt ${String(v.vth).replace('.', ',')} V`,
  };
}

const pinosKit: Pino[] = [
  ...['PA7', 'PA6', 'PA5', 'PA4', 'PA3', 'PA2', 'PA1', 'PA0', '', 'PB7', 'PB6', 'PB5', 'PB4', 'PB3', 'PB2', 'PB1', 'PB0'].map((n, i) => ({ n, x: -160 + 20 * i, y: -60 })),
  ...['PC7', 'PC6', 'PC5', 'PC4', 'PC3', 'PC2', 'PC1', 'PC0', '', 'NMI', '', 'INTR', '', '5V', 'GND', 'GND2', 'GND3'].map((n, i) => ({ n, x: -160 + 20 * i, y: 60 })),
].filter((p) => p.n);
const pinosKitC: Pino[] = [
  ...pinosKit.filter((p) => p.n !== 'INTR'),
  ...['CLK0', 'GATE0', 'OUT0', 'CLK1', 'GATE1', 'OUT1', 'CLK2', 'GATE2', 'OUT2', 'TXD', 'RXD'].map((n, i) => ({ n, x: 200 + 20 * i, y: -60 })),
  ...['IR0', 'IR1', 'IR2', 'IR3', 'IR4', 'IR5', 'IR6', 'IR7', '', 'TXRDY', 'RXRDY'].map((n, i) => ({ n, x: 200 + 20 * i, y: 60 })),
].filter((p) => p.n);
/** 30 colunas de a a j com o vão no meio, e dois trilhos de cada lado (c: em cima, b: embaixo). */
const FILAS: [string, number][] = [['−c', -160], ['+c', -140], ...[...'jihgf'].map((l, i): [string, number] => [l, 20 * i - 100]), ...[...'edcba'].map((l, i): [string, number] => [l, 20 * i + 20]), ['+b', 140], ['−b', 160]];
const furosProto: Pino[] = FILAS.flatMap(([l, y]) => Array.from({ length: 30 }, (_, i) => ({ n: `${l}${i + 1}`, x: 20 * i - 280, y })));
const enderecos = (l: number[]) => l.map((k): [string, string] => [String(k), `${k.toString(16).toUpperCase().padStart(2, '0')}h`]);

const furos = (pinos: Pino[]) => pinos.map((p) => `<rect class="furo" x="${p.x - 7}" y="${p.y - 7}" width="14" height="14" rx="2"/><text class="serigrafia"${p.n.length > 2 ? ` style="font-size:${p.n.length > 3 && p.n[0] !== 'G' ? 7.5 : 8.8}px"` : ''} x="${p.x}" y="${(p.y < 0 ? p.y + 20 : p.y - 13) + (/^(GATE|TXRDY)/.test(p.n) ? (p.y < 0 ? 9 : -9) : 0)}">${p.n.replace(/^GND\d+/, 'GND').replace(/^(GP|IO)/, '')}</text>`).join('');

/** `usbs`: altura de cada conector USB. */
function placaEsp(nome: string, chip: string, pinos: Pino[], usbs = [-20]): Tipo {
  const x = Math.min(...pinos.map((p) => p.x)) - 20, fim = Math.max(...pinos.map((p) => p.x)) + 80;
  return {
    nome, grupo: 'Placas', placa: true, pinos, campos: [], caixa: [x, -64, fim - x, 128],
    desenho: () =>
      `<rect class="placa esp32" x="${x}" y="-90" width="${fim - x}" height="180" rx="8"/>${usbs.map((y) => `<rect class="usb" x="${x - 12}" y="${y}" width="44" height="40" rx="3"/>`).join('')}<rect class="chip" style="stroke:#8d989e" x="${fim - 200}" y="-42" width="140" height="84" rx="3"/><path class="marca" d="M${fim - 48}-42h36v20h-26v16h26v16h-26v16h26v16h-36"/>
       <text class="serigrafia grande" style="font-size:20px" x="${fim - 130}" y="7">${chip}</text>` + furos(pinos),
    elementos: () => [],
  };
}

/** Junção e resistência interna de um LED: 20 mA na tensão direta da cor. */
const ledEm = (a: number, meio: number, b: number, vf: number): Elemento[] => [
  { t: 'D', a, b: meio, is: 0.02 / (Math.exp((vf - 0.02 * R_LED) / NVT_LED) - 1), nvt: NVT_LED },
  { t: 'R', a: meio, b, r: R_LED },
];
const brilhoDe = (i = 0) => Math.min(1, Math.sqrt(Math.max(0, i) / 0.02));
const SEG: Record<string, string> = {
  a: 'M-11-34H11', b: 'M14-31V-3', c: 'M14 3V31', d: 'M-11 34H11', e: 'M-14 3V31', f: 'M-14-31V-3', g: 'M-11 0H11', ponto: 'M23 34h.1',
};
const SEGS = Object.keys(SEG);

// ---- potência
const POTENCIA = 'Potência';
/** Enrolamentos acoplados: transformador ideal n:1 com resistência, dispersão, perda no ferro e magnetização. */
interface Nucleo { n: number; r1: number; l1: number; rc: number; lm: number; r2: number; l2: number }
const primario = (p1: number, p2: number, no: (n: string) => number, k: Nucleo): Elemento[] => [
  { t: 'R', a: p1, b: no('#p'), r: k.r1, lento: true }, { t: 'L', a: no('#p'), b: no('#m'), l: k.l1, lento: true },
  { t: 'R', a: no('#m'), b: p2, r: k.rc, lento: true }, { t: 'L', a: no('#m'), b: p2, l: k.lm, lento: true },
];
/** O secundário copia a tensão do núcleo dividida por n; a corrente dele, lida em r2, volta ao primário dividida por n. */
const secundario = (id: string, s1: number, s2: number, p2: number, no: (n: string) => number, k: Nucleo): Elemento[] => {
  const x = no(`#x${id}`), y = no(`#y${id}`), m = no('#m'), livre = { gbw: Infinity, sr: Infinity, min: -Infinity, max: Infinity };
  return [{ t: 'R', a: x, b: y, r: k.r2, lento: true }, { t: 'L', a: y, b: s1, l: k.l2, lento: true },
    { t: 'A', a: x, b: s2, c: m, d: p2, ganho: 1 / k.n, ro: 1e-6, ...livre }, { t: 'A', a: m, b: p2, c: x, d: y, ganho: -1e12 / (k.n * k.r2), ro: 1e12, ...livre }];
};
const PARTES_TRAFO = ['primário', 'dispersão 1', 'ferro', 'magnetização', 'secundário', 'dispersão 2', 'interno', 'interno', 'secundário b', 'dispersão 2b', 'interno', 'interno'];
const real = (v: Peca['v']) => v.modelo === 'real';
const camposTrafo = (v1: number, v2: number, rot2: string): Campo[] => [
  { id: 'v1', rotulo: 'Tensão do primário (RMS)', padrao: v1, unid: 'V', min: 1e-3 }, { id: 'v2', rotulo: rot2, padrao: v2, unid: 'V', min: 1e-3 },
  { id: 'modelo', rotulo: 'Modelo', padrao: 'ideal', opcoes: [['ideal', 'Quase ideal'], ['real', 'Real, com perdas']] },
  { id: 'r1', rotulo: 'R do primário', padrao: 2, unid: 'Ω', min: 1e-3, se: real }, { id: 'l1', rotulo: 'Dispersão do primário', padrao: 5e-3, unid: 'H', min: 0, se: real },
  { id: 'r2', rotulo: 'R do secundário', padrao: 0.02, unid: 'Ω', min: 1e-4, se: real }, { id: 'l2', rotulo: 'Dispersão do secundário', padrao: 5e-5, unid: 'H', min: 0, se: real },
  { id: 'rc', rotulo: 'Perdas no ferro', padrao: 2000, unid: 'Ω', min: 1, se: real }, { id: 'lm', rotulo: 'Magnetização', padrao: 2, unid: 'H', min: 1e-6, se: real },
];
// shortcut: núcleo sem saturação nem histerese; trocar a magnetização por curva B-H quando houver lição de corrente de partida.
const nucleo = (v: Peca['v']): Nucleo => ({ n: num(v.v1) / num(v.v2), ...(real(v) ? { r1: num(v.r1), l1: Math.max(1e-9, num(v.l1)), rc: num(v.rc), lm: num(v.lm), r2: num(v.r2), l2: Math.max(1e-9, num(v.l2)) } : { r1: 1e-3, l1: 1e-9, rc: 1e9, lm: 1e3, r2: 1e-3, l2: 1e-9 }) });
const bobina = (x: number, y0: number, n: number, lado: 1 | -1) => `<path d="M${x} ${y0}${`a6 6 0 0 ${lado > 0 ? 1 : 0} 0 12`.repeat(n)}"/>`;
const ponto = (x: number, y: number) => `<circle class="cheio" cx="${x}" cy="${y}" r="2.6"/>`;
const trafoDesenho = '<path d="M-40-20H-12V-18M-40 20H-12V18M40-20H12V-18M40 20H12V18"/>' + bobina(-12, -18, 3, 1) + bobina(12, -18, 3, -1) + ponto(-20, -12) + ponto(20, -12);

const DISPARO: Campo[] = [
  { id: 'modo', rotulo: 'Disparo', padrao: 'porta', opcoes: [['porta', 'Corrente na porta'], ['angulo', 'Por ângulo, automático']] },
  { id: 'alfa', rotulo: 'Ângulo de disparo α', padrao: 60, unid: '°', min: 0, max: 179, se: (v) => v.modo === 'angulo' },
];
const REDE: Campo = { id: 'f', rotulo: 'Frequência da rede', padrao: 60, unid: 'Hz', min: 1e-3, se: (v) => v.modo === 'angulo' };
/** Pulso que começa em ini + α e dura até o fim da meia onda. */
// O pulso passa de 60° para que dois tiristores vizinhos da ponte trifásica sejam disparados juntos e ela consiga partir.
const pulso = (v: Peca['v'], ini: number) => (v.modo === 'angulo' ? (t: number) => { const x = t * num(v.f) - (ini + num(v.alfa)) / 360; return x - Math.floor(x) < Math.max(180 - num(v.alfa), 90) / 360; } : undefined);
// Uns 1,2 V com 10 A.
const JUNCAO = { is: 10 * Math.exp(-1.2 / 0.05), nvt: 0.05 };

// ---- máquinas trifásicas
const MAQUINAS = 'Máquinas elétricas';
const PINOS_MAQ: Pino[] = [{ n: 'U', x: -60, y: -40 }, { n: 'V', x: -60, y: 0 }, { n: 'W', x: -60, y: 40 }, { n: 'rpm', x: 60, y: -20 }, { n: 'T', x: 60, y: 20 }];
const EIXO: Campo[] = [
  { id: 'polos', rotulo: 'Número de polos', padrao: '4', opcoes: ['2', '4', '6', '8', '10', '12'].map((k) => [k, k]) },
  { id: 'carga', rotulo: 'Torque da carga (N·m); negativo empurra o eixo', padrao: 0 },
  { id: 'j', rotulo: 'Inércia do conjunto (kg·m²)', padrao: 0.089, min: 1e-6 }, { id: 'b', rotulo: 'Atrito viscoso (N·m·s/rad)', padrao: 0, min: 0 },
];
const FMAQ: Campo = { id: 'f', rotulo: 'Frequência nominal', padrao: 60, unid: 'Hz', min: 1 };
const maqDesenho = (letra: string) => (_: Peca['v'], l?: Leitura) => {
  const w = l ? l.tensao('rpm') : 0;
  return `<path d="M-60-40H-24M-60 0H-34M-60 40H-24M32-12L42-20H60M32 12L42 20H60"/><circle class="fundo" r="34"/><text class="letra" y="1">${letra}</text><text class="letra peq" y="17">3~</text><text class="letra peq" x="-48" y="-45">U</text><text class="letra peq" x="-48" y="-5">V</text><text class="letra peq" x="-48" y="35">W</text><text class="letra peq" x="50" y="-26">rpm</text><text class="letra peq" x="50" y="14">T</text>` +
    (Math.abs(w) > 0.002 ? `<path class="som" d="${w > 0 ? 'M-22-36Q0-56 22-36m0-9v9h-9' : 'M22-36Q0-56-22-36m0-9v9h9'}"/>` : '');
};
const rpmDe = (l?: Leitura) => (l ? `${Math.round(l.tensao('rpm') * 1000)} rpm  ${l.tensao('T').toFixed(1).replace('.', ',')} N·m` : '');
/** Enrolamentos em estrela, com o neutro solto, ou em triângulo. O nó do neutro existe sempre, para trocar a ligação rodando. */
function girante(no: (n: string) => number, delta: boolean, maq: Dados): Elemento[] {
  const [u, v, w, n] = ['U', 'V', 'W', '#n'].map(no), enrol: [number, number][] = delta ? [[u, v], [v, w], [w, u]] : [[u, n], [v, n], [w, n]];
  return [{ t: 'X', a: enrol[0][0], b: enrol[0][1], enrol, maq }, { t: 'P', a: no('rpm'), b: 0, v: 0, r: 100 }, { t: 'P', a: no('T'), b: 0, v: 0, r: 100 }, { t: 'R', a: n, b: 0, r: 1e9 }];
}
export const dadosInducao = (v: Peca['v']): Dados => {
  const w = 2 * Math.PI * num(v.f), ws = (2 * w) / num(v.polos);
  return { rs: num(v.r1), lls: num(v.x1) / w, lm: num(v.xm) / w, rr: num(v.r2), llr: num(v.x2) / w, fluxo: 0, polos: num(v.polos), j: num(v.j), b: num(v.b), carga: num(v.carga), nom: v.tipo === 'ventilador' ? ws : 0, w0: 0, th0: 0 };
};
const dadosSincrona = (v: Peca['v']): Dados => {
  // Gaiola amortecedora com 90 % do fluxo: no regime ela não conduz e sobra só Xs.
  const w = 2 * Math.PI * num(v.f), l = num(v.xs) / w, junto = v.inicio !== 'parada';
  return { rs: num(v.r1), lls: 0.1 * l, lm: 0.9 * l, rr: 0.05 * num(v.xs), llr: 0.1 * l, fluxo: (num(v.e) * Math.sqrt(2 / 3)) / w, polos: num(v.polos), j: num(v.j), b: num(v.b), carga: num(v.carga), nom: 0, w0: junto ? (2 * w) / num(v.polos) : 0, th0: Math.PI };
};

// ---- blocos de controle: o sinal é a tensão em relação ao terra
const CONTROLE = 'Diagrama de blocos';
const SEM_LIMITE = Infinity;
/** Fonte de corrente comandada, g·(vc − vd) entrando no nó `para`. O 1e12 só faz o amplificador virar fonte de corrente. */
const injeta = (para: number, c: number, d: number, g: number): Elemento => ({ t: 'A', a: para, b: 0, c, d, ganho: g * 1e12, gbw: Infinity, sr: Infinity, ro: 1e12, min: -SEM_LIMITE, max: SEM_LIMITE });
const copia = (a: number, c: number): Elemento => ({ t: 'A', a, b: 0, c, d: 0, ganho: 1, gbw: Infinity, sr: Infinity, ro: 1e-3, min: -SEM_LIMITE, max: SEM_LIMITE });
const lerBloco = (t: string) => { const h = lerRacional(t); if (h.num.length > h.den.length) throw new ErroPolinomio('O bloco não pode ter mais zeros do que polos. Num derivador, ponha um filtro: s/(0,01s+1).'); return h; };
/** H(s) na forma de variáveis de estado, um capacitor por integrador; o tempo é normalizado para os números ficarem perto de 1. */
function transferencia(texto: string, no: (n: string) => number): Elemento[] {
  const h = lerBloco(texto), n = h.den.length - 1, a0 = h.den[0], u = no('u'), y = no('#y');
  const W = Math.max(1e-6, ...h.den.map((c, i) => (i && c ? Math.abs(c / a0) ** (1 / i) : 0))), x = (k: number) => no(`#x${k}`);
  const a = h.den.map((c, i) => c / a0 / W ** i), b = Array.from({ length: n + 1 }, (_, i) => (h.num[i - n - 1 + h.num.length] ?? 0) / a0 / W ** i);
  const els = [copia(no('y'), y), { t: 'R', a: y, b: 0, r: 1 } as Elemento];
  if (b[0]) els.push(injeta(y, u, 0, b[0]));
  for (let k = 1; k <= n; k++) {
    els.push({ t: 'C', a: x(k), b: 0, c: 1 / W }, k < n ? injeta(x(k), x(k + 1), 0, 1) : injeta(x(n), u, 0, 1));
    const c = a[n + 1 - k], d = b[n + 1 - k] - b[0] * c;
    if (c) els.push(injeta(x(n), 0, x(k), c));
    if (d) els.push(injeta(y, x(k), 0, d));
  }
  return els;
}
const internos = ['saída', ...Array(60).fill('interno')];
const SINAL: Campo['opcoes'] = [['1', '+'], ['-1', '−']];

// ---- lógica digital
const BORDA: Campo = { id: 'borda', rotulo: 'Muda na', padrao: 'sobe', opcoes: [['sobe', 'Subida do CLK'], ['desce', 'Descida do CLK']] };
const LOGICA = 'Lógica digital';
/** Pino que troca de nível em 0: a bolinha faz parte do desenho e o nome ganha a barra. */
const barra = (n: string) => (n.endsWith("'") ? `<tspan text-decoration="overline">${n.slice(0, -1)}</tspan>` : n);
const FORMA_E = 'M-22-22H2A22 22 0 0 1 2 22H-22Z', FORMA_OU = 'M-24-22H-10Q14-20 24 0Q14 20-10 22H-24Q-12 0-24-22Z';
function portaLogica(nome: string, sigla: string, d: Logico, forma: string, nega: boolean, xou = false): Tipo {
  const um = d.entradas.length === 1;
  return {
    nome, grupo: LOGICA, sigla, campos: [], caixa: [-28, -26, 60, 52],
    pinos: [...(um ? [{ n: 'A', x: -40, y: 0 }] : [{ n: 'A', x: -60, y: -20 }, { n: 'B', x: -60, y: 20 }]), { n: 'Y', x: um ? 40 : 60, y: 0 }],
    desenho: () => (um ? '<path d="M-40 0H-18"/>' : `<path d="M-60-20H-60M-60-12M-60-20L-40-20V-10H-${forma === FORMA_E ? 22 : 18}M-60 20H-40V10H-${forma === FORMA_E ? 22 : 18}"/>`) +
      `<path d="M${nega ? 30 : 22} 0H${um ? 40 : 60}"/><path class="fundo" d="${forma}"/>${xou ? '<path d="M-31-22Q-19 0-31 22"/>' : ''}${nega ? `<circle class="fundo" cx="${um ? 22 : 28}" r="4"/>` : ''}`,
    elementos: (_, no) => elementosLogicos(d, no), modulo: (l) => new CircuitoLogico(l, d), rotulo: () => '',
  };
}
function flipflop(nome: string, d: Logico): Tipo {
  const dados = d.entradas.filter((p) => !['CLK', "PR'", "CL'"].includes(p)), jk = dados.length === 2;
  const pinos: Pino[] = [...dados.map((n, i) => ({ n, x: -60, y: jk ? -40 + 80 * i : -20 })), { n: 'CLK', x: -60, y: jk ? 0 : 20 }, { n: 'Q', x: 60, y: jk ? -40 : -20 }, { n: "Q'", x: 60, y: jk ? 40 : 20 }, { n: "PR'", x: 0, y: -80 }, { n: "CL'", x: 0, y: 80 }];
  return {
    nome, grupo: LOGICA, sigla: 'FF', campos: [BORDA], pinos, caixa: [-40, -56, 80, 112],
    desenho: (v) => pinos.map((p) => (p.x ? `<path d="M${p.x} ${p.y}H${p.x < 0 ? -38 : 38}"/>` : `<path d="M0 ${p.y}V${p.y < 0 ? -62 : 62}"/><circle class="fundo" cy="${p.y < 0 ? -58 : 58}" r="4"/>`)).join('') + '<rect class="fundo" x="-38" y="-54" width="76" height="108" rx="3"/>' +
      pinos.map((p) => (p.n === 'CLK' ? `<path d="M-38 ${p.y - 8}l12 8-12 8"/>${v.borda === 'desce' ? `<circle class="fundo" cx="-42" cy="${p.y}" r="4"/>` : ''}` : `<text class="letra peq" x="${p.x ? Math.sign(p.x) * 25 : 0}" y="${p.x ? p.y + 5 : p.y < 0 ? -39 : 49}">${barra(p.n)}</text>`)).join(''),
    elementos: (_, no) => elementosLogicos(d, no), modulo: (l) => new CircuitoLogico(l, d), rotulo: () => '',
  };
}
function integrado(nome: string, sigla: string, codigo: string | ((v: Peca['v']) => string), d: Logico, campos: Campo[] = []): Tipo {
  const n = Math.max(d.entradas.length, d.saidas.length), alto = 20 * n + 20, y0 = -20 * Math.floor(n / 2);
  const lado = (ps: string[], x: number): Pino[] => ps.map((p, i) => ({ n: p, x, y: y0 + 20 * (i + Math.floor((n - ps.length) / 2)) }));
  const pinos = [...lado(d.entradas, -80), ...lado(d.saidas, 80)], topo = y0 - 30;
  return {
    nome, grupo: 'Integrados digitais', sigla, campos, pinos, caixa: [-60, topo, 120, alto + 20],
    desenho: (v) => pinos.map((p) => `<path d="M${p.x} ${p.y}H${p.x < 0 ? -58 : 58}"/>`).join('') + `<rect class="fundo" x="-58" y="${topo}" width="116" height="${alto + 20}" rx="4"/><text class="letra peq" y="${topo + 15}">${typeof codigo === 'string' ? codigo : codigo(v)}</text>` +
      pinos.map((p) => `<text class="letra peq" style="font-size:11px;text-anchor:${p.x < 0 ? 'start' : 'end'}" x="${p.x < 0 ? -53 : 53}" y="${p.y + 4}">${barra(p.n)}</text>`).join(''),
    elementos: (_, no) => elementosLogicos(d, no), modulo: (l) => new CircuitoLogico(l, d), rotulo: () => '',
  };
}

// ---- módulos do Arduino
const fila = (nomes: string[], x: number, y: number): Pino[] => nomes.map((n, i) => ({ n, x: x + 20 * i, y }));
const NO_LCD: Record<number, string> = { 0x5c: '¥', 0x7e: '→', 0x7f: '←', 0xdf: '°', 0xe0: 'α', 0xe1: 'ä', 0xe2: 'β', 0xe4: 'µ', 0xef: 'ö', 0xf4: 'Ω', 0xf5: 'ü', 0xf6: 'Σ', 0xf7: 'π', 0xfd: '÷', 0xff: '█' };
/** Visor de 16x2 ou 20x4 com centro em (0, y). */
function visorLcd(v: Peca['v'], y: number, m?: { lcd: Hd44780; aceso: boolean; contraste: number }): string {
  const [C, L] = v.tam === '20x4' ? [20, 4] : [16, 2], w = 300 / C, h = L === 4 ? 22 : 34, x0 = -150, y0 = y - (L * h) / 2;
  let s = `<rect x="-156" y="${y - 50}" width="312" height="100" rx="5" stroke="none" fill="${m?.aceso ? '#2f62d8' : '#24345c'}"/>`;
  const casas = m?.lcd.ligado ? m.contraste : 0, tinta = m?.aceso ? '#f4f8ff' : '#93a5cf';
  let letras = '';
  for (let l = 0; l < L; l++) for (let c = 0; c < C; c++) {
    const x = x0 + c * w, yy = y0 + l * h;
    s += `<rect x="${(x + 1).toFixed(2)}" y="${yy + 1}" width="${(w - 2).toFixed(2)}" height="${h - 3}" stroke="none" fill="#0008" opacity=".25"/>`;
    if (!casas) continue;
    const em = m!.lcd.posicao(l, c, C), b = m!.lcd.ram[em], px = (w - 3) / 5, py = (h - 6) / 8;
    if (b < 16) for (let i = 0; i < 8; i++) for (let k = 0; k < 5; k++) { if ((m!.lcd.cg[(b & 7) * 8 + i] >> (4 - k)) & 1) letras += `<rect x="${(x + 1.5 + k * px).toFixed(2)}" y="${(yy + 2 + i * py).toFixed(2)}" width="${px.toFixed(2)}" height="${py.toFixed(2)}"/>`; }
    else if (b !== 32) letras += `<text x="${(x + w / 2).toFixed(2)}" y="${yy + h * 0.76}">${escapar(NO_LCD[b] ?? (b < 127 ? String.fromCharCode(b) : '▯'))}</text>`;
    if (em === m!.lcd.cursorEm && (m!.lcd.cursor || m!.lcd.pisca)) letras += `<rect x="${x + 1.5}" y="${m!.lcd.pisca ? yy + 2 : yy + h - 4}" width="${w - 3}" height="${m!.lcd.pisca ? h - 4 : 2.5}" opacity="${m!.lcd.pisca ? 0.5 : 1}"/>`;
  }
  return `${s}<g class="lcd" fill="${tinta}" opacity="${casas.toFixed(2)}" style="font-size:${L === 4 ? 21 : 28}px">${letras}</g>`;
}
const escapar = (c: string) => (c === '<' ? '&lt;' : c === '&' ? '&amp;' : c);
const TAM: Campo = { id: 'tam', rotulo: 'Tamanho', padrao: '16x2', opcoes: [['16x2', '16 colunas, 2 linhas'], ['20x4', '20 colunas, 4 linhas']] };
const pinosLcd = fila(['VSS', 'VDD', 'V0', 'RS', 'RW', 'E', 'D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'A', 'K'], -140, -100);
const pinosI2C = fila(['GND', 'VCC', 'SDA', 'SCL'], -140, -80);
const pinosOled = fila(['GND', 'VCC', 'SCL', 'SDA'], -40, -80);
const pinosSr = fila(['VCC', 'TRIG', 'ECHO', 'GND'], -40, 60);
const pinosTecla = fila(['L1', 'L2', 'L3', 'L4', 'C1', 'C2', 'C3', 'C4'], -80, 120);
const pinosEnc = ['GND', '+', 'SW', 'DT', 'CLK'].map((n, i) => `<rect class="furo" x="${-47 + 20 * i}" y="53" width="14" height="14" rx="2"/><text class="serigrafia" style="font-size:8.5px" x="${-40 + 20 * i}" y="47">${n}</text>`).join('');
const pinosMatriz: Pino[] = [...['VCC', 'GND', 'DIN', 'CS', 'CLK'].map((n, i) => ({ n, x: -120, y: -40 + 20 * i })), { n: 'DOUT', x: 120, y: 0 }];
const CI_ADC = integrado('Conversor analógico MCP3008 (SPI)', 'ADC ', 'MCP3008', { entradas: Array.from({ length: 8 }, (_, i) => `CH${i}`), saidas: ['VDD', 'VREF', 'AGND', 'CLK', 'DOUT', 'DIN', "CS'", 'DGND'], calc: () => [] });
const TECLAS = ['123A', '456B', '789C', '*0#D'];
const placaAzul = (x: number, y: number, w: number, h: number) => `<rect class="placa" x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/>`;

const pinosFita: Pino[] = [...['GND', 'DIN', 'VCC'].map((n, i) => ({ n, x: -140, y: -20 + 20 * i })), { n: 'DOUT', x: 140, y: 0 }];
/** Nome de cada pino por dentro da borda da placa, em peças com pinos dos lados. */
const nomesDosLados = (ps: Pino[], x: number) => ps.map((p) => `<path d="M${p.x} ${p.y}H${p.x < 0 ? -x : x}"/>`).join(''), letrasDosLados = (ps: Pino[], x: number) => ps.map((p) => `<text class="serigrafia" style="font-size:8.5px;text-anchor:${p.x < 0 ? 'start' : 'end'}" x="${p.x < 0 ? 3 - x : x - 3}" y="${p.y + 3}">${p.n}</text>`).join('');
const pinosUln: Pino[] = [...['IN1', 'IN2', 'IN3', 'IN4'].map((n, i) => ({ n, x: -120, y: -40 + 20 * i })), { n: '−', x: -120, y: 40 }, { n: '+', x: -120, y: 60 }];
const pinosA4988: Pino[] = [...["EN'", 'MS1', 'MS2', 'MS3', 'STEP', 'DIR'].map((n, i) => ({ n, x: -120, y: -60 + 20 * i })), ...['VMOT', 'GND', 'VDD'].map((n, i) => ({ n, x: -120, y: 60 + 20 * i }))];
const pinosMpu = fila(['VCC', 'GND', 'SCL', 'SDA', 'AD0'], -40, 60), pinosGps = fila(['VCC', 'RX', 'TX', 'GND'], -40, 80);
/** Eixo do motor com a marca que mostra o ângulo. */
const eixoPasso = (x: number, r: number, ang: number) => `<circle class="fundo" cx="${x}" r="${r}"/><circle class="cheio" cx="${x}" r="5"/><path transform="translate(${x} 0) rotate(${(((ang % 360) + 360) % 360).toFixed(1)})" d="M0-6V${4 - r}" stroke-width="4"/>`;
const voltas = (l?: Leitura) => { const a = (l?.modulo as Passo28 | undefined)?.angulo; return a === undefined ? '' : `${Math.round(a)}°`.replace('-', '−'); };

export const TIPOS: Record<string, Tipo> = {
  uno: {
    nome: 'Arduino Uno', grupo: 'Placas', placa: true, pinos: pinosUno, campos: [], caixa: [-160, -84, 320, 168],
    desenho: (_, l) =>
      `<rect class="placa" x="-160" y="-108" width="320" height="216" rx="12"/>
       <rect class="usb" x="-174" y="-62" width="52" height="46" rx="3"/><rect class="chip" x="-10" y="24" width="140" height="32" rx="3"/>
       <text class="serigrafia grande" x="60" y="-12">UNO</text><text class="serigrafia" x="60" y="6">ATmega328P</text>
       <circle cx="-90" cy="-52" r="5" stroke="none" fill="${l?.led13 ? '#ffb02e' : '#35524b'}"/><text class="serigrafia" x="-78" y="-48" style="text-anchor:start">L (13)</text>` +
      furos(pinosUno),
    elementos: () => [],
  },
  nano: {
    nome: 'Arduino Nano', grupo: 'Placas', placa: true, pinos: pinosNano, campos: [], caixa: [-160, -34, 320, 68],
    desenho: (_, l) =>
      `<rect class="placa" x="-160" y="-58" width="320" height="116" rx="8"/><rect class="usb" x="-172" y="-16" width="40" height="32" rx="3"/><rect class="chip" x="-26" y="-18" width="36" height="36" rx="3"/>
       <text class="serigrafia grande" style="font-size:20px" x="80" y="7">NANO</text><circle cx="-90" cy="0" r="5" stroke="none" fill="${l?.led13 ? '#ffb02e' : '#35524b'}"/><text class="serigrafia" x="-78" y="4" style="text-anchor:start">L (13)</text>` + furos(pinosNano),
    elementos: () => [],
  },
  mega: {
    nome: 'Arduino Mega 2560', grupo: 'Placas', placa: true, pinos: pinosMega, campos: [], caixa: [-280, -164, 500, 328],
    desenho: (_, l) =>
      `<rect class="placa" x="-280" y="-196" width="574" height="410" rx="12"/><rect class="usb" x="-294" y="-120" width="60" height="52" rx="3"/><rect class="usb" x="-294" y="70" width="56" height="44" rx="3"/><rect class="chip" x="-60" y="-50" width="100" height="100" rx="4"/>
       <text class="serigrafia grande" x="110" y="-80">MEGA</text><text class="serigrafia" x="110" y="-60">ATmega2560</text><circle cx="-150" cy="-110" r="5" stroke="none" fill="${l?.led13 ? '#ffb02e' : '#35524b'}"/><text class="serigrafia" x="-138" y="-106" style="text-anchor:start">L (13)</text>` +
      furosMega + furos(pinosMega.filter((p) => !(Number(p.n) >= 22) && p.n !== 'GND4' && p.n !== 'GND5')),
    elementos: () => [],
  },
  tiny: {
    nome: 'ATtiny85', grupo: 'Placas', placa: true, pinos: pinosTiny, campos: [], caixa: [-90, -44, 180, 88],
    desenho: () =>
      `<path class="perna" d="M-60-40V-60M-20-40V-60M20-40V-60M60-40V-60M-60 40V60M-20 40V60M20 40V60M60 40V60"/><rect class="chip" style="stroke:#7c8f99" x="-86" y="-42" width="172" height="84" rx="5"/><path class="marca" d="M-86-10A10 10 0 0 1-86 10"/>
       <text class="serigrafia grande" style="font-size:19px;letter-spacing:1px" x="4" y="7">ATtiny85</text>` + pinosTiny.map((p) => `<rect class="furo" x="${p.x - 7}" y="${p.y - 7}" width="14" height="14" rx="2"/><text class="serigrafia" x="${p.x}" y="${p.y < 0 ? -27 : 34}">${p.n}</text>`).join('') + '<text class="serigrafia" style="opacity:.6" x="-60" y="34">RESET</text>',
    elementos: () => [],
  },
  pico: {
    nome: 'Raspberry Pi Pico', grupo: 'Placas', placa: true, pinos: pinosPico, campos: [], caixa: [-220, -44, 440, 88],
    desenho: (_, l) =>
      `<rect class="placa pico" x="-220" y="-70" width="420" height="140" rx="8"/><rect class="usb" x="-232" y="-20" width="44" height="40" rx="3"/><rect class="chip" x="-20" y="-20" width="40" height="40" rx="3"/>
       <text class="serigrafia grande" style="font-size:20px" x="105" y="7">PICO</text><circle cx="-150" cy="0" r="5" stroke="none" fill="${l?.led13 ? '#9be564' : '#2c4a35'}"/><text class="serigrafia" x="-139" y="4" style="text-anchor:start">LED (25)</text>` + furos(pinosPico),
    elementos: () => [],
  },
  esp32: placaEsp('ESP32 DevKitC', 'ESP32', pinosEsp32),
  esp32s3: placaEsp('ESP32-S3 DevKitC-1', 'ESP32-S3', pinosS3, [-50, 10]),
  esp32c3: placaEsp('ESP32-C3 DevKitM-1', 'ESP32-C3', pinosC3),
  m8086: {
    nome: 'Kit 8086 com 8255', grupo: 'Placas', placa: true, pinos: pinosKit, caixa: [-180, -44, 360, 88],
    campos: [
      { id: 'base', rotulo: 'Endereço do 8255', padrao: '96', opcoes: [[0, '00h'], [0x20, '20h'], [0x40, '40h'], [0x60, '60h'], [0x80, '80h'], [0xe0, 'E0h'], [0x300, '300h'], [0x378, '378h']].map(([k, n]) => [String(k), String(n)]) },
      { id: 'passo', rotulo: 'Portas A, B, C e controle', padrao: '1', opcoes: [['1', 'Seguidas: +0, +1, +2, +3'], ['2', 'Pares: +0, +2, +4, +6']] },
      { id: 'mhz', rotulo: 'Clock', padrao: '5', opcoes: [['1', '1 MHz'], ['4.77', '4,77 MHz'], ['5', '5 MHz'], ['8', '8 MHz'], ['10', '10 MHz']] },
      { id: 'vetor', rotulo: 'Tipo da interrupção INTR', padrao: '8', opcoes: [['8', '08h'], ['32', '20h'], ['64', '40h'], ['96', '60h'], ['128', '80h'], ['255', 'FFh']] },
    ],
    desenho: () => `<rect class="placa" x="-180" y="-68" width="360" height="136" rx="10"/><rect class="chip" x="-150" y="-17" width="130" height="34" rx="3"/><rect class="chip" x="20" y="-17" width="130" height="34" rx="3"/>
       <text class="serigrafia" style="font-size:17px" x="-85" y="6">8086</text><text class="serigrafia" style="font-size:17px" x="85" y="6">8255</text>` + furos(pinosKit),
    elementos: () => [],
  },
  m8086c: {
    nome: 'Kit 8086 completo', grupo: 'Placas', placa: true, pinos: pinosKitC, caixa: [-180, -44, 600, 88],
    campos: [
      { id: 'base', rotulo: 'Endereço do 8255', padrao: '96', opcoes: enderecos([0, 0x20, 0x40, 0x60, 0x80, 0xa0, 0xc0, 0xe0, 0x300]) },
      { id: 'pic', rotulo: 'Endereço do 8259', padrao: '32', opcoes: enderecos([0, 0x20, 0x40, 0x60, 0x80, 0xa0, 0xc0, 0xe0, 0x300]) },
      { id: 'pit', rotulo: 'Endereço do 8253', padrao: '64', opcoes: enderecos([0, 0x20, 0x40, 0x60, 0x80, 0xa0, 0xc0, 0xe0, 0x300]) },
      { id: 'usart', rotulo: 'Endereço do 8251', padrao: '128', opcoes: enderecos([0, 0x20, 0x40, 0x60, 0x80, 0xa0, 0xc0, 0xe0, 0x300]) },
      { id: 'passo', rotulo: 'Registradores de cada chip', padrao: '1', opcoes: [['1', 'Seguidos: +0, +1, +2, +3'], ['2', 'Pares: +0, +2, +4, +6']] },
      { id: 'mhz', rotulo: 'Clock do 8086', padrao: '5', opcoes: [['1', '1 MHz'], ['4.77', '4,77 MHz'], ['5', '5 MHz'], ['8', '8 MHz'], ['10', '10 MHz']] },
      { id: 'clkPit', rotulo: 'Clock do 8253, com CLK sem fio', padrao: '1000000', opcoes: [['1000000', '1 MHz'], ['1193182', '1,193182 MHz (PC)'], ['2000000', '2 MHz']] },
      { id: 'baud', rotulo: 'Clock do 8251 (TxC e RxC)', padrao: '153600', opcoes: [['153600', '153,6 kHz: 9600 baud em ×16'], ['38400', '38,4 kHz: 2400 baud em ×16'], ['19200', '19,2 kHz: 1200 baud em ×16'], ['0', 'Saída OUT2 do 8253']] },
    ],
    desenho: () => '<rect class="placa" x="-180" y="-68" width="600" height="136" rx="10"/>' + ['8086', '8255', '8253', '8259', '8251'].map((n, i) => `<rect class="chip" x="${-160 + 114 * i}" y="-17" width="100" height="34" rx="3"/><text class="serigrafia" style="font-size:17px" x="${-110 + 114 * i}" y="6">${n}</text>`).join('') + furos(pinosKitC),
    elementos: () => [],
  },
  protoboard: {
    nome: 'Protoboard de 420 furos', grupo: 'Básicos', sigla: 'PB', campos: [], pinos: furosProto, caixa: [-340, -180, 700, 360],
    fundo: () => `<rect class="proto" x="-340" y="-180" width="700" height="360" rx="8"/><path class="vao" d="M-340 0H360"/><path class="trilhoMais" d="M-290-129H310M-290 129H310"/><path class="trilhoMenos" d="M-290-171H310M-290 171H310"/><path class="furos" d="${furosProto.map((p) => `M${p.x} ${p.y}h0`).join('')}"/>${
      FILAS.map(([l, y]) => [-305, 325].map((x) => `<text class="furoNome" x="${x}" y="${y + 4}">${l[0]}</text>`).join('')).join('')}${[1, 5, 10, 15, 20, 25, 30].map((n) => `<text class="furoNome" x="${20 * n - 300}" y="4">${n}</text>`).join('')}`,
    desenho: () => '', elementos: () => [],
  },
  resistor: {
    nome: 'Resistor', grupo: 'Básicos', sigla: 'R', pinos: dois, caixa: caixa2,
    campos: [{ id: 'r', rotulo: 'Resistência', padrao: 1000, unid: 'Ω', min: 1e-3 }],
    desenho: () => pernas(24) + '<path d="M-24 0l4-9 8 18 8-18 8 18 8-18 8 18 4-9"/>',
    elementos: (v, no) => [{ t: 'R', a: no('a'), b: no('b'), r: num(v.r) }],
  },
  capacitor: {
    nome: 'Capacitor', grupo: 'Básicos', sigla: 'C', pinos: dois, caixa: caixa2,
    campos: [{ id: 'c', rotulo: 'Capacitância', padrao: 1e-6, unid: 'F', min: 1e-13 }],
    desenho: () => pernas(5) + '<path d="M-5-14V14M5-14V14"/>',
    elementos: (v, no) => [{ t: 'C', a: no('a'), b: no('b'), c: num(v.c) }],
  },
  indutor: {
    nome: 'Indutor', grupo: 'Básicos', sigla: 'L', pinos: dois, caixa: caixa2,
    campos: [{ id: 'l', rotulo: 'Indutância', padrao: 1e-3, unid: 'H', min: 1e-10 }],
    desenho: () => pernas(24) + '<path d="M-24 0a6 7 0 0 1 12 0a6 7 0 0 1 12 0a6 7 0 0 1 12 0a6 7 0 0 1 12 0"/>',
    elementos: (v, no) => [{ t: 'L', a: no('a'), b: no('b'), l: num(v.l) }],
  },
  pot: {
    nome: 'Potenciômetro', grupo: 'Básicos', sigla: 'P', partes: ['lado a', 'lado b'], pinos: [...dois, { n: 'cursor', x: 0, y: -40 }], caixa: [-32, -26, 64, 44],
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
    nome: 'Botão', grupo: 'Básicos', sigla: 'B', aperta: () => 1, pinos: dois, caixa: [-28, -30, 56, 44], campos: [],
    desenho: (v) => pernas(20) + `<circle cx="-18" cy="0" r="3"/><circle cx="18" cy="0" r="3"/><path d="M-22 ${v.on ? -3 : -12}H22M0 ${v.on ? -3 : -12}V${v.on ? -17 : -26}M-8 ${v.on ? -17 : -26}H8"/>`,
    elementos: (v, no) => [{ t: 'R', a: no('a'), b: no('b'), r: v.on ? 0.05 : 1e9 }],
  },
  chave: {
    nome: 'Chave', grupo: 'Básicos', sigla: 'S', alterna: true, pinos: dois, caixa: [-28, -26, 56, 40], campos: [],
    desenho: (v) => pernas(20) + `<circle cx="-18" cy="0" r="3"/><circle cx="18" cy="0" r="3"/><path d="M-16-2L${v.on ? '16-2' : '12-20'}"/>`,
    elementos: (v, no) => [{ t: 'R', a: no('a'), b: no('b'), r: v.on ? 0.05 : 1e9 }],
  },
  comutadora: {
    nome: 'Chave de 3 pinos', grupo: 'Básicos', sigla: 'S3', alterna: true, partes: ['1', '2'], pinos: [{ n: 'comum', x: -40, y: 0 }, { n: '1', x: 40, y: -20 }, { n: '2', x: 40, y: 20 }], caixa: [-28, -30, 56, 60], campos: [],
    desenho: (v) => `<path d="M-40 0H-20M20-20H40M20 20H40"/><circle cx="-18" cy="0" r="3"/><circle cx="18" cy="-20" r="3"/><circle cx="18" cy="20" r="3"/><path d="M-16 ${v.on ? '1L15 18' : '-1L15-18'}"/><text class="letra peq" x="34" y="-26">1</text><text class="letra peq" x="34" y="36">2</text>`,
    elementos: (v, no) => [{ t: 'R', a: no('comum'), b: no('1'), r: v.on ? 1e9 : 0.05 }, { t: 'R', a: no('comum'), b: no('2'), r: v.on ? 0.05 : 1e9 }],
  },
  led: {
    nome: 'LED', grupo: 'Semicondutores', sigla: 'LED', partes: ['junção', 'série'], pinos: dois, caixa: [-28, -28, 56, 46],
    campos: [{ id: 'cor', rotulo: 'Cor', padrao: 'vermelho', opcoes: Object.entries(CORES).map(([k, c]) => [k, c.nome]) }],
    desenho: (v, l) => {
      const c = CORES[v.cor] ?? CORES.vermelho;
      const brilho = l ? Math.min(1, Math.sqrt(Math.max(0, l.corrente) / 0.02)) : 0;
      return `<circle class="halo" r="${16 + 14 * brilho}" fill="${c.rgb}" opacity="${(0.55 * brilho).toFixed(3)}"/>` + pernas(11) +
        `<path d="M-11-11V11L11 0Z" fill="${c.rgb}" fill-opacity="${(0.25 + 0.75 * brilho).toFixed(3)}"/><path d="M11-11V11M2-15l7-9m-4 1l4-1 0 4M10-13l7-9m-4 1l4-1 0 4"/>`;
    },
    elementos: (v, no) => {
      return ledEm(no('a'), no('#meio'), no('b'), (CORES[v.cor] ?? CORES.vermelho).vf);
    },
  },
  diodo: {
    nome: 'Diodo', grupo: 'Semicondutores', sigla: 'D', pinos: dois, caixa: caixa2, campos: [],
    desenho: () => pernas(11) + '<path d="M-11-11V11L11 0Z"/><path d="M11-11V11"/>',
    elementos: (_, no) => [{ t: 'D', a: no('a'), b: no('b'), is: 1e-14, nvt: 0.02585 }],
  },
  zener: {
    nome: 'Diodo zener', grupo: 'Semicondutores', sigla: 'DZ', partes: ['direto', 'ruptura', 'Vz'], pinos: dois, caixa: caixa2,
    campos: [{ id: 'vz', rotulo: 'Tensão zener', padrao: 5.1, unid: 'V', min: 1 }],
    desenho: () => pernas(11) + '<path class="cheio" d="M-11-11V11L11 0Z"/><path d="M5-15L11-11V11L17 15"/>',
    // Vz é a tensão com 5 mA de corrente reversa.
    elementos: (v, no) => {
      const nvt = 0.02585, is = 1e-14, vz = num(v.vz) - nvt * Math.log(5e-3 / is);
      return [{ t: 'D', a: no('a'), b: no('b'), is, nvt }, { t: 'D', a: no('b'), b: no('#meio'), is, nvt }, { t: 'V', a: no('#meio'), b: no('a'), v: () => vz }];
    },
  },
  rgb: {
    nome: 'LED RGB', grupo: 'Semicondutores', sigla: 'RGB', partes: ['R', 'R série', 'G', 'G série', 'B', 'B série'], caixa: [-26, -46, 52, 92], campos: [],
    pinos: [{ n: 'R', x: -40, y: -40 }, { n: 'G', x: -40, y: 0 }, { n: 'B', x: -40, y: 40 }, { n: 'K', x: 40, y: 0 }],
    desenho: (_, l) => {
      const [r, g, b] = [0, 2, 4].map((k) => brilhoDe(l?.correntes[k])), m = Math.max(r, g, b);
      const cor = m > 0.01 ? `rgb(${[r, g, b].map((x) => Math.round(40 + 215 * x)).join(' ')})` : '#d5dbe0';
      return `<circle class="halo" r="34" fill="${cor}" opacity="${(0.45 * m).toFixed(3)}"/><path d="M-40-40H-24L-14-14M-40 0H-20M-40 40H-24L-14 14M20 0H40"/><circle r="20" fill="${cor}"/>` +
        '<text class="letra peq" x="-33" y="-45">R</text><text class="letra peq" x="-33" y="-5">G</text><text class="letra peq" x="-33" y="35">B</text><text class="letra peq" x="31" y="-6">K</text>';
    },
    elementos: (_, no) => [['R', 1.9], ['G', 3], ['B', 3]].flatMap(([k, vf]) => ledEm(no(String(k)), no(`#${k}`), no('K'), Number(vf))),
  },
  display7: {
    nome: 'Display 7 segmentos', grupo: 'Semicondutores', sigla: 'DS', partes: SEGS.flatMap((k) => [k, `${k} série`]), caixa: [-34, -58, 68, 116],
    campos: [{ id: 'comum', rotulo: 'Comum', padrao: 'K', opcoes: [['K', 'Catodo'], ['A', 'Anodo']] }],
    pinos: [...SEGS.map((n, i) => ({ n, x: i < 4 ? -60 : 60, y: -60 + 40 * (i % 4) })), { n: 'comum', x: 0, y: 80 }],
    desenho: (_, l) => `<rect class="visor" x="-34" y="-58" width="68" height="116" rx="6"/><path d="M0 58V80"/>` +
      SEGS.map((k, i) => {
        const y = -60 + 40 * (i % 4), s = i < 4 ? -1 : 1, b = brilhoDe(l?.correntes[2 * i]);
        return `<path d="M${s * 60} ${y}L${s * 34} ${Math.max(-52, Math.min(52, y))}"/><path d="${SEG[k]}" style="stroke:#ff3b30;stroke-width:6;opacity:${(0.16 + 0.84 * b).toFixed(3)}"/><text class="letra peq" x="${s * 50}" y="${y - 6}">${k === 'ponto' ? '.' : k}</text>`;
      }).join(''),
    elementos: (v, no) => SEGS.flatMap((k) => (v.comum === 'A' ? ledEm(no('comum'), no(`#${k}`), no(k), 1.9) : ledEm(no(k), no(`#${k}`), no('comum'), 1.9))),
  },
  npn: bipolar(1),
  pnp: bipolar(-1),
  nmos: mosfet(1),
  pmos: mosfet(-1),
  ampop: {
    nome: 'Amplificador operacional', grupo: 'Transistores e amp-op', sigla: 'U', caixa: [-34, -36, 68, 72],
    pinos: [{ n: '−', x: -60, y: -20 }, { n: '+', x: -60, y: 20 }, { n: 'saída', x: 60, y: 0 }],
    campos: [
      { id: 'modelo', rotulo: 'Modelo', padrao: 'LM741', opcoes: [...Object.keys(AMPOPS), 'Ideal'].map((k) => [k, k]) },
      { id: 'vp', rotulo: 'Alimentação +', padrao: 15, unid: 'V' }, { id: 'vn', rotulo: 'Alimentação −', padrao: -15, unid: 'V' },
    ],
    desenho: () => '<path d="M-60-20H-32M-60 20H-32M34 0H60"/><path class="fundo" d="M-32-36V36L34 0Z"/><path d="M-26-20h9M-26 20h9M-21.5 15.5v9"/>',
    // A alimentação é número e a corrente da saída volta pelo terra; o ampop5 tem os pinos.
    elementos: (v, no) => {
      const m = AMPOPS[v.modelo] ?? { ganho: 1e6, gbw: Infinity, sr: Infinity, alto: 0, baixo: 0, ro: 1 }, hi = num(v.vp) - m.alto, lo = num(v.vn) + m.baixo;
      return [{ t: 'A', a: no('saída'), b: 0, c: no('+'), d: no('−'), ganho: m.ganho, gbw: m.gbw, sr: m.sr, ro: m.ro, min: Math.min(lo, hi), max: Math.max(lo, hi) }];
    },
    rotulo: (v) => String(v.modelo),
  },
  ampop5: {
    nome: 'Amp-op com pinos de alimentação', grupo: 'Transistores e amp-op', sigla: 'U', caixa: [-34, -66, 68, 132], partes: ['', 'interno', 'interno', 'interno'],
    pinos: [{ n: '−', x: -60, y: -20 }, { n: '+', x: -60, y: 20 }, { n: 'saída', x: 60, y: 0 }, { n: 'V+', x: 0, y: -60 }, { n: 'V−', x: 0, y: 60 }],
    campos: [{ id: 'modelo', rotulo: 'Modelo', padrao: 'LM358', opcoes: Object.keys(AMPOPS).map((k) => [k, k]) }],
    desenho: () => '<path d="M-60-20H-32M-60 20H-32M34 0H60M0-60V-19M0 60V19"/><path class="fundo" d="M-32-36V36L34 0Z"/><path d="M-26-20h9M-26 20h9M-21.5 15.5v9M7-48h8M11-52v8M7 48h8"/>',
    // shortcut: a entrada aceita qualquer tensão; na bancada ela precisa ficar entre V− e uns 1,5 V abaixo de V+.
    elementos: (v, no) => {
      const { ganho, gbw, sr, ro, alto, baixo, iq } = AMPOPS[v.modelo] ?? AMPOPS.LM358, p = no('V+'), n = no('V−');
      return [{ t: 'A', a: no('saída'), b: 0, c: no('+'), d: no('−'), ganho, gbw, sr, ro, min: 0, max: 0, alim: { p, n, alto, baixo, iq, ro } }, { t: 'R', a: p, b: n, r: 2 / iq }, { t: 'I', a: p, b: 0, i: 0 }, { t: 'I', a: 0, b: n, i: 0 }];
    },
    rotulo: (v) => String(v.modelo),
  },
  trafo: {
    nome: 'Transformador', grupo: POTENCIA, sigla: 'TR', partes: PARTES_TRAFO, caixa: [-28, -26, 56, 52], campos: camposTrafo(127, 12, 'Tensão do secundário (RMS)'),
    pinos: [{ n: 'P1', x: -40, y: -20 }, { n: 'P2', x: -40, y: 20 }, { n: 'S1', x: 40, y: -20 }, { n: 'S2', x: 40, y: 20 }],
    desenho: () => trafoDesenho + '<path d="M-2.5-22V22M2.5-22V22"/>',
    elementos: (v, no) => { const k = nucleo(v); return [...primario(no('P1'), no('P2'), no, k), ...secundario('', no('S1'), no('S2'), no('P2'), no, k)]; },
    rotulo: (v) => `${v.v1}:${v.v2} V`.replaceAll('.', ','),
  },
  trafoTap: {
    nome: 'Transformador com tap', grupo: POTENCIA, sigla: 'TR', partes: PARTES_TRAFO, caixa: [-28, -44, 56, 88], campos: camposTrafo(127, 12, 'Tensão de cada metade (RMS)'),
    pinos: [{ n: 'P1', x: -40, y: -20 }, { n: 'P2', x: -40, y: 20 }, { n: 'S1', x: 40, y: -40 }, { n: 'CT', x: 40, y: 0 }, { n: 'S2', x: 40, y: 40 }],
    desenho: () => '<path d="M-40-20H-12V-18M-40 20H-12V18M40-40H12V-36M40 0H12M40 40H12V36M-2.5-38V38M2.5-38V38"/>' + bobina(-12, -18, 3, 1) + bobina(12, -36, 6, -1) + ponto(-20, -12) + ponto(20, -31) + ponto(20, 9),
    elementos: (v, no) => { const k = nucleo(v); return [...primario(no('P1'), no('P2'), no, k), ...secundario('', no('S1'), no('CT'), no('P2'), no, k), ...secundario('b', no('CT'), no('S2'), no('P2'), no, k)]; },
    rotulo: (v) => `${v.v1}:${v.v2}+${v.v2} V`.replaceAll('.', ','),
  },
  acoplados: {
    nome: 'Indutores acoplados', grupo: POTENCIA, sigla: 'LA', partes: PARTES_TRAFO, caixa: [-28, -26, 56, 52],
    campos: [{ id: 'l1', rotulo: 'L do primário', padrao: 1e-3, unid: 'H', min: 1e-9 }, { id: 'l2', rotulo: 'L do secundário', padrao: 1e-3, unid: 'H', min: 1e-9 }, { id: 'k', rotulo: 'Acoplamento k', padrao: 0.98, min: 0.01, max: 1 }, { id: 'r', rotulo: 'Resistência de cada lado', padrao: 0.05, unid: 'Ω', min: 1e-4 }],
    pinos: [{ n: 'P1', x: -40, y: -20 }, { n: 'P2', x: -40, y: 20 }, { n: 'S1', x: 40, y: -20 }, { n: 'S2', x: 40, y: 20 }],
    desenho: () => trafoDesenho,
    // Toda a dispersão fica no primário: L1(1 − k²); a relação k·√(L1/L2) devolve L2 e M = k·√(L1·L2).
    elementos: (v, no) => { const [a, b, q] = [num(v.l1), num(v.l2), num(v.k)], k: Nucleo = { n: q * Math.sqrt(a / b), r1: num(v.r), l1: Math.max(a * 1e-9, a * (1 - q * q)), rc: 1e9, lm: a * q * q, r2: num(v.r), l2: b * 1e-9 }; return [...primario(no('P1'), no('P2'), no, k), ...secundario('', no('S1'), no('S2'), no('P2'), no, k)]; },
    rotulo: (v) => `k ${String(v.k).replace('.', ',')}`,
  },
  scr: {
    nome: 'Tiristor (SCR)', grupo: POTENCIA, sigla: 'TH', partes: ['A–K', 'porta', 'G–K', 'G–K R'], caixa: [-28, -18, 56, 48],
    pinos: [{ n: 'A', x: -40, y: 0 }, { n: 'K', x: 40, y: 0 }, { n: 'G', x: 20, y: 40 }],
    campos: [...DISPARO, { id: 'ini', rotulo: 'α conta a partir de', padrao: 0, unid: '°', se: (v) => v.modo === 'angulo' }, REDE],
    desenho: (v) => pernas(11) + `<path class="fundo" d="M-11-11V11L11 0Z"/><path d="M11-11V11"/><path${v.modo === 'angulo' ? ' stroke-dasharray="3 4"' : ''} d="M11 4L20 16V40"/>`,
    // shortcut: sem ruptura por tensão, dv/dt nem tempo de apagamento; corrente de disparo 10 mA e de manutenção 20 mA.
    elementos: (v, no) => [{ t: 'D', a: no('A'), b: no('K'), ...JUNCAO, porta: { em: 1, liga: 0.01, solta: 0.02, pulso: pulso(v, num(v.ini)) } }, { t: 'R', a: no('G'), b: no('#g'), r: 20, lento: true }, { t: 'D', a: no('#g'), b: no('K'), is: 1e-14, nvt: 0.02585 }, { t: 'R', a: no('G'), b: no('K'), r: 1000, lento: true }],
    rotulo: (v) => (v.modo === 'angulo' ? `α ${v.alfa}°` : ''),
  },
  triac: {
    nome: 'TRIAC', grupo: POTENCIA, sigla: 'TC', partes: ['ida', 'volta', 'porta', 'G–MT1', 'MT1–G', 'G–MT1 R'], caixa: [-28, -24, 56, 54],
    pinos: [{ n: 'MT2', x: -40, y: 0 }, { n: 'MT1', x: 40, y: 0 }, { n: 'G', x: 20, y: 40 }], campos: [...DISPARO, REDE],
    desenho: (v) => pernas(12) + `<path class="fundo" d="M-12-22V0L12-11ZM12 22V0L-12 11Z"/><path d="M-12-22V22M12-22V22"/><path${v.modo === 'angulo' ? ' stroke-dasharray="3 4"' : ''} d="M12 10L20 20V40"/>`,
    elementos: (v, no) => {
      const [m2, m1, g, x] = [no('MT2'), no('MT1'), no('G'), no('#g')];
      return [{ t: 'D', a: m2, b: m1, ...JUNCAO, porta: { em: 2, liga: 0.01, solta: 0.02, pulso: pulso(v, 0) } }, { t: 'D', a: m1, b: m2, ...JUNCAO, porta: { em: 1, liga: 0.01, solta: 0.02, pulso: pulso(v, 180) } },
        { t: 'R', a: g, b: x, r: 20, lento: true }, { t: 'D', a: x, b: m1, is: 1e-14, nvt: 0.02585 }, { t: 'D', a: m1, b: x, is: 1e-14, nvt: 0.02585 }, { t: 'R', a: g, b: m1, r: 1000, lento: true }];
    },
    rotulo: (v) => (v.modo === 'angulo' ? `α ${v.alfa}°` : ''),
  },
  soma: {
    nome: 'Somador', grupo: CONTROLE, sigla: 'S', partes: internos, caixa: [-24, -24, 48, 48],
    pinos: [{ n: '1', x: -40, y: 0 }, { n: '2', x: 0, y: 40 }, { n: '3', x: 0, y: -40 }, { n: 'y', x: 40, y: 0 }],
    campos: [{ id: 's1', rotulo: 'Entrada da esquerda', padrao: '1', opcoes: SINAL }, { id: 's2', rotulo: 'Entrada de baixo', padrao: '-1', opcoes: SINAL }, { id: 's3', rotulo: 'Entrada de cima', padrao: '1', opcoes: SINAL }],
    desenho: (v) => { const m = (x: number, y: number, k: string) => `M${x - 4} ${y}h8${Number(v[k]) < 0 ? '' : `M${x} ${y - 4}v8`}`; return `<circle class="fundo" r="24"/><path d="M-40 0H-24M0 40V24M0-40V-24M24 0H40${m(-14, 0, 's1')}${m(0, 14, 's2')}${m(0, -14, 's3')}"/>`; },
    elementos: (v, no) => [copia(no('y'), no('#y')), { t: 'R', a: no('#y'), b: 0, r: 1 }, ...['1', '2', '3'].map((k) => injeta(no('#y'), no(k), 0, num(v[`s${k}`])))],
  },
  ganho: {
    nome: 'Ganho', grupo: CONTROLE, sigla: 'K', partes: internos, caixa: [-26, -28, 56, 56],
    pinos: [{ n: 'u', x: -40, y: 0 }, { n: 'y', x: 40, y: 0 }],
    campos: [{ id: 'k', rotulo: 'Ganho K', padrao: 2 }, { id: 'lim', rotulo: 'Saturação', padrao: 'nao', opcoes: [['nao', 'Sem limite'], ['sim', 'Com limite']] },
      { id: 'min', rotulo: 'Mínimo', padrao: 0, unid: 'V', se: (v) => v.lim === 'sim' }, { id: 'max', rotulo: 'Máximo', padrao: 5, unid: 'V', se: (v) => v.lim === 'sim' }],
    desenho: (v) => `<path d="M-40 0H-24M28 0H40"/><path class="fundo" d="M-24-28V28L28 0Z"/>${v.lim === 'sim' ? '<path d="M-19 8h5l12-16h5"/>' : ''}`,
    elementos: (v, no) => { const sat = v.lim === 'sim'; return [{ ...copia(no('y'), no('u')), ganho: num(v.k), ...(sat && { min: Math.min(num(v.min), num(v.max)), max: Math.max(num(v.min), num(v.max)) }) } as Elemento]; },
    rotulo: (v) => `K = ${String(v.k).replace('.', ',')}`,
  },
  bloco: {
    nome: 'Bloco H(s)', grupo: CONTROLE, sigla: 'H', partes: internos, caixa: [-64, -28, 128, 56],
    pinos: [{ n: 'u', x: -80, y: 0 }, { n: 'y', x: 80, y: 0 }],
    campos: [{ id: 'h', rotulo: 'H(s)', padrao: '1/(s+1)', texto: (t) => { try { lerBloco(t); return ''; } catch (e) { if (!(e instanceof ErroPolinomio)) throw e; return e.message; } } }],
    desenho: (v) => { const t = String(v.h).replace(/\s+/g, ''), curto = t.length <= 17; return `<path d="M-80 0H-64M64 0H80"/><rect class="fundo" x="-64" y="-28" width="128" height="56" rx="3"/><text class="serigrafia" style="fill:var(--tinta);font-size:${curto ? Math.min(17, 200 / t.length) : 17}px" y="6">${curto ? t.replace(/&/g, '&amp;').replace(/</g, '&lt;') : 'H(s)'}</text>`; },
    elementos: (v, no) => transferencia(String(v.h), no),
    rotulo: (v) => (String(v.h).replace(/\s+/g, '').length > 17 ? String(v.h) : ''),
  },
  rele: {
    nome: 'Relé', grupo: 'Relé e motor', sigla: 'K', partes: ['bobina R', 'bobina L', 'bobina perda', 'NA', 'NF'], caixa: [-46, -46, 92, 92],
    pinos: [{ n: 'A1', x: -60, y: -20 }, { n: 'A2', x: -60, y: 20 }, { n: 'NA', x: 60, y: -40 }, { n: 'COM', x: 60, y: 0 }, { n: 'NF', x: 60, y: 40 }],
    campos: [{ id: 'v', rotulo: 'Tensão da bobina', padrao: 5, unid: 'V', min: 0.1 }, { id: 'r', rotulo: 'Resistência da bobina', padrao: 70, unid: 'Ω', min: 0.1 }],
    desenho: (_, l) => {
      const on = l?.ligado;
      return `<path d="M-60-20H-30V-14M-60 20H-30V14"/><rect class="${on ? 'cheio' : 'fundo'}" x="-40" y="-14" width="20" height="28"/><path stroke-dasharray="4 4" d="M-20 0H18"/>` +
        `<path d="M60-40H34V-22M60 40H34V22M60 0H46L${on ? '34-20' : '34 20'}"/><circle cx="34" cy="-20" r="3"/><circle cx="34" cy="20" r="3"/>` +
        '<text class="letra peq" x="50" y="-27">NA</text><text class="letra peq" x="50" y="34">NF</text>';
    },
    // Liga com 70 % da corrente nominal e solta com 20 %, valores comuns em folha de dados. Sem tempo de comutação nem repique.
    elementos: (v, no) => {
      const i = num(v.v) / num(v.r), l = 0.1, contato = (nf?: true): Partial<Elemento> => ({ r: nf ? FECHADO : ABERTO, bob: { em: nf ? -3 : -2, liga: 0.7 * i, solta: 0.2 * i, ...(nf && { nf }) } });
      return [{ t: 'R', a: no('A1'), b: no('#m'), r: num(v.r), lento: true }, { t: 'L', a: no('#m'), b: no('A2'), l, lento: true }, { t: 'R', a: no('#m'), b: no('A2'), r: l / PERDA, lento: true },
        { t: 'R', a: no('COM'), b: no('NA'), ...contato() } as Elemento, { t: 'R', a: no('COM'), b: no('NF'), ...contato(true) } as Elemento];
    },
  },
  motor: {
    nome: 'Motor DC', grupo: 'Relé e motor', sigla: 'M', partes: ['armadura', 'indutância', 'perda', 'inércia', 'atrito e carga'], pinos: maisMenos, caixa: [-26, -26, 52, 52],
    campos: [
      { id: 'k', rotulo: 'Constante K (V·s/rad = N·m/A)', padrao: 0.01, min: 1e-6 }, { id: 'r', rotulo: 'Resistência da armadura', padrao: 4, unid: 'Ω', min: 0.01 },
      { id: 'l', rotulo: 'Indutância da armadura', padrao: 2e-3, unid: 'H', min: 1e-7 }, { id: 'j', rotulo: 'Inércia (kg·m²)', padrao: 1e-6, min: 1e-10 },
      { id: 'b', rotulo: 'Atrito e carga (N·m·s/rad)', padrao: 2e-6, min: 1e-10 },
    ],
    desenho: (v, l) => {
      const w = l ? rotacao(v, l) : 0;
      return pernas(22) + `<circle class="fundo" r="22"/><path d="M-32-14h8M-28-18v8"/><text class="letra" y="6">M</text>${Math.abs(w) > 1 ? `<path class="som" d="${w > 0 ? 'M-20-24Q0-42 20-24m0-9v9h-9' : 'M20-24Q0-42-20-24m0-9v9h9'}"/>` : ''}`;
    },
    // Parte mecânica vista do lado elétrico: inércia = capacitor J/K², atrito = resistor K²/b, velocidade = tensão/K.
    // shortcut: sem torque de carga constante nem atrito seco; incluir com a parte de conversão de energia (1.0).
    elementos: (v, no) => {
      const k2 = num(v.k) ** 2, l = num(v.l);
      return [{ t: 'R', a: no('+'), b: no('#m'), r: num(v.r), lento: true }, { t: 'L', a: no('#m'), b: no('#e'), l, lento: true }, { t: 'R', a: no('#m'), b: no('#e'), r: l / PERDA, lento: true },
        { t: 'C', a: no('#e'), b: no('−'), c: num(v.j) / k2, lento: true }, { t: 'R', a: no('#e'), b: no('−'), r: k2 / num(v.b), lento: true }];
    },
    rotulo: (v, l) => (l ? `${Math.round((rotacao(v, l) * 30) / Math.PI)} rpm` : ''),
  },
  inducao: {
    nome: 'Motor de indução trifásico', grupo: MAQUINAS, sigla: 'MI', partes: ['fase', 'rpm', 'torque', 'interno'], pinos: PINOS_MAQ, caixa: [-34, -36, 68, 72],
    campos: [
      { id: 'lig', rotulo: 'Ligação', padrao: 'Y', opcoes: [['Y', 'Estrela'], ['D', 'Triângulo']] }, EIXO[1],
      { id: 'tipo', rotulo: 'Carga', padrao: 'constante', opcoes: [['constante', 'Torque constante'], ['ventilador', 'Ventilador ou bomba (torque na velocidade síncrona)']] },
      { id: 'r1', rotulo: 'R1 do estator, por enrolamento', padrao: 0.435, unid: 'Ω', min: 1e-3 }, { id: 'x1', rotulo: 'X1 de dispersão', padrao: 0.754, unid: 'Ω', min: 1e-3 }, { id: 'xm', rotulo: 'Xm de magnetização', padrao: 26.13, unid: 'Ω', min: 1e-2 },
      { id: 'r2', rotulo: "R2' do rotor", padrao: 0.816, unid: 'Ω', min: 1e-3 }, { id: 'x2', rotulo: "X2' de dispersão", padrao: 0.754, unid: 'Ω', min: 1e-3 }, FMAQ, EIXO[0], EIXO[2], EIXO[3],
    ],
    desenho: maqDesenho('M'), rotulo: (v, l) => rpmDe(l) || (v.lig === 'D' ? 'Δ' : 'Y'),
    // shortcut: sem saturação, sem perdas no ferro e sem efeito pelicular no rotor; incluir se for estudar motor de gaiola dupla.
    elementos: (v, no) => girante(no, v.lig === 'D', dadosInducao(v)),
  },
  sincrona: {
    nome: 'Máquina síncrona', grupo: MAQUINAS, sigla: 'MS', partes: ['fase', 'rpm', 'torque', 'interno'], pinos: PINOS_MAQ, caixa: [-34, -36, 68, 72],
    campos: [
      { id: 'e', rotulo: 'Tensão interna E, de linha (excitação)', padrao: 220, unid: 'V', min: 0 }, EIXO[1],
      { id: 'xs', rotulo: 'Reatância síncrona Xs, por fase', padrao: 5, unid: 'Ω', min: 1e-2 }, { id: 'r1', rotulo: 'Resistência, por fase', padrao: 0.05, unid: 'Ω', min: 1e-3 },
      { id: 'inicio', rotulo: 'Começa', padrao: 'junto', opcoes: [['junto', 'Na velocidade síncrona'], ['parada', 'Parada']] }, FMAQ, EIXO[0], EIXO[2], EIXO[3],
    ],
    desenho: maqDesenho('MS'), rotulo: (_, l) => rpmDe(l),
    // shortcut: rotor de polos lisos; os polos salientes precisam de Xd e Xq separados.
    elementos: (v, no) => girante(no, false, dadosSincrona(v)),
  },
  ldr: {
    nome: 'Sensor de luz (LDR)', grupo: 'Sensores e som', sigla: 'LDR', pinos: dois, caixa: [-32, -34, 64, 54],
    campos: [{ id: 'luz', rotulo: 'Luz', padrao: 50, unid: '%', barra: true }],
    desenho: () => pernas(22) + '<rect x="-22" y="-9" width="44" height="18"/><path d="M-20-30l9 13m-6-1l6 1-1-6M-6-30l9 13m-6-1l6 1-1-6"/>',
    // 0 % = escuro, 1 MΩ; 100 % = claro, 1 kΩ. Entre eles, reta em escala logarítmica.
    elementos: (v, no) => [{ t: 'R', a: no('a'), b: no('b'), r: 10 ** (6 - (3 * num(v.luz)) / 100) }],
    rotulo: (v) => `luz ${v.luz} %`,
  },
  ntc: {
    nome: 'Termistor NTC', grupo: 'Sensores e som', sigla: 'NTC', pinos: dois, caixa: caixa2,
    campos: [{ id: 'temp', rotulo: 'Temperatura', padrao: 25, unid: '°C', min: -40, max: 125, barra: true }, { id: 'r25', rotulo: 'Resistência a 25 °C', padrao: 10000, unid: 'Ω', min: 1 }],
    desenho: () => pernas(22) + '<rect x="-22" y="-9" width="44" height="18"/><path d="M-26 16H-16L16-16"/>',
    // Equação do beta, com B = 3950 K.
    elementos: (v, no) => [{ t: 'R', a: no('a'), b: no('b'), r: num(v.r25) * Math.exp(3950 * (1 / (num(v.temp) + 273.15) - 1 / 298.15)) }],
  },
  lm35: {
    nome: 'Sensor LM35', grupo: 'Sensores e som', sigla: 'LM', partes: ['saída', 'corte', 'consumo'], caixa: [-26, -24, 52, 44],
    pinos: [{ n: 'VS', x: -40, y: 0 }, { n: 'OUT', x: 0, y: 40 }, { n: 'GND', x: 40, y: 0 }],
    campos: [{ id: 'temp', rotulo: 'Temperatura', padrao: 25, unid: '°C', min: 0, max: 150, barra: true }],
    desenho: () => pernas(24) + '<path d="M0 18V40"/><rect class="fundo" x="-24" y="-20" width="48" height="38" rx="5"/><text class="letra peq" y="4">LM35</text><text class="letra peq" x="-33" y="-6">+</text><text class="letra peq" x="33" y="-6">−</text>',
    // 10 mV/°C com VS de 4 V ou mais; abaixo disso a saída não passa de VS − 2,5 V.
    elementos: (v, no) => [{ t: 'A', a: no('OUT'), b: no('GND'), c: no('VS'), d: no('#corte'), ganho: 1, min: 0, max: 0.01 * num(v.temp), ro: 0.5, gbw: Infinity, sr: Infinity },
      { t: 'V', a: no('#corte'), b: no('GND'), v: () => 2.5 }, { t: 'R', a: no('VS'), b: no('GND'), r: 83e3 }],
  },
  buzzer: {
    nome: 'Buzzer', grupo: 'Sensores e som', sigla: 'BZ', pinos: maisMenos, caixa: [-24, -24, 48, 48], campos: [],
    desenho: (_, l) => pernas(18) + `<circle class="fundo" r="18"/><circle class="cheio" r="4"/><path d="M-32-12h8M-28-16v8"/>${Math.abs(l?.corrente ?? 0) > 1e-3 ? '<path class="som" d="M17-17q7-9 0-18M23-13q14-13 0-28"/>' : ''}`,
    elementos: (_, no) => [{ t: 'R', a: no('+'), b: no('−'), r: 250 }],
  },
  nivel: {
    nome: 'Entrada 0 ou 1', grupo: LOGICA, alterna: true, pinos: [{ n: 'Y', x: 40, y: 0 }], caixa: [-24, -20, 48, 40], campos: [],
    desenho: (v) => `<path d="M22 0H40"/><rect class="${v.on ? 'um' : 'fundo'}" x="-22" y="-18" width="44" height="36" rx="5"/><text class="letra" y="6"${v.on ? ' style="fill:#fff"' : ''}>${v.on ? 1 : 0}</text>`,
    elementos: (v, no) => [{ t: 'P', a: no('Y'), b: 0, v: v.on ? 5 : 0, r: 50 }],
  },
  relogio: {
    nome: 'Clock 0 a 5 V', grupo: LOGICA, sigla: 'CK', pinos: [{ n: 'CLK', x: 40, y: 0 }], caixa: [-24, -20, 48, 40],
    campos: [{ id: 'f', rotulo: 'Frequência', padrao: 2, unid: 'Hz', min: 1e-2, max: 1e5 }],
    desenho: () => '<path d="M22 0H40"/><rect class="fundo" x="-22" y="-18" width="44" height="36" rx="5"/><path d="M-14 7H-7V-7H2V7H11V-7H14"/>',
    elementos: (_, no) => [{ t: 'P', a: no('CLK'), b: 0, v: 0, r: 50 }], modulo: (l) => new Relogio(l),
  },
  indicador: {
    nome: 'Indicador de nível', grupo: LOGICA, pinos: [{ n: 'A', x: -40, y: 0 }], caixa: [-22, -20, 44, 40], campos: [],
    desenho: (_, l) => { const v = l?.tensao('A') ?? 0, on = v >= 3; return `<path d="M-40 0H-18"/><circle class="${on ? 'um' : 'fundo'}" r="18"/><text class="letra" y="6"${on ? ' style="fill:#fff"' : ''}>${!l ? '' : on ? 1 : v <= 1.5 ? 0 : '?'}</text>`; },
    elementos: (_, no) => [{ t: 'R', a: no('A'), b: 0, r: 1e7 }],
  },
  sonda: {
    nome: 'Ponta do analisador lógico', grupo: LOGICA, pinos: [{ n: 'A', x: -40, y: 0 }], caixa: [-22, -18, 44, 36], campos: [], elementos: () => [],
    desenho: () => '<path d="M-40 0H-18"/><rect class="telinha" x="-18" y="-15" width="36" height="30" rx="4"/><path class="sinal" d="M-12 6H-5V-6H4V6H12"/>',
  },
  e: portaLogica('Porta E (AND)', 'E', LOGICOS.e, FORMA_E, false),
  ou: portaLogica('Porta OU (OR)', 'OU', LOGICOS.ou, FORMA_OU, false),
  nao: portaLogica('Inversor (NOT)', 'INV', LOGICOS.nao, 'M-18-16V16L18 0Z', true),
  ne: portaLogica('Porta NE (NAND)', 'NE', LOGICOS.ne, FORMA_E, true),
  nou: portaLogica('Porta NOU (NOR)', 'NOU', LOGICOS.nou, FORMA_OU, true),
  xou: portaLogica('Porta OU exclusivo (XOR)', 'XOU', LOGICOS.xou, FORMA_OU, false, true),
  nxou: portaLogica('Porta coincidência (XNOR)', 'XNOU', LOGICOS.nxou, FORMA_OU, true, true),
  ffd: flipflop('Flip-flop D', LOGICOS.ffd),
  ffjk: flipflop('Flip-flop JK', LOGICOS.ffjk),
  fft: flipflop('Flip-flop T', LOGICOS.fft),
  ci74161: integrado('Contador de 4 bits 74161', 'Contador ', (v) => `74${v.clr}`, LOGICOS.ci74161, [{ id: 'clr', rotulo: 'Limpar (CLR)', padrao: '161', opcoes: [['161', '74161: na hora'], ['163', '74163: na borda do CLK']] }]),
  ci4511: integrado('BCD para 7 segmentos 4511', 'BCD ', '4511', LOGICOS.ci4511),
  ci74595: integrado('Registrador de saída 74595', 'Reg ', '74595', LOGICOS.ci74595),
  ci74138: integrado('Decodificador 3 para 8 74138', 'Dec ', '74138', LOGICOS.ci74138),
  ci74151: integrado('Multiplexador 8 para 1 74151', 'Mux ', '74151', LOGICOS.ci74151),
  ci74283: integrado('Somador de 4 bits 74283', 'Soma ', '74283', LOGICOS.ci74283),
  lcd: {
    nome: 'LCD', grupo: 'Módulos do Arduino', sigla: 'LCD', partes: ['lógica', 'luz', 'luz série'], pinos: pinosLcd, caixa: [-166, -84, 332, 160], campos: [TAM],
    desenho: (v, l) => placaAzul(-168, -110, 336, 188) + furos(pinosLcd) + visorLcd(v, 8, l?.modulo as LcdParalelo | undefined),
    // Luz de fundo: LED azul com o resistor que já vem na placa.
    elementos: (_, no) => [{ t: 'R', a: no('VDD'), b: no('VSS'), r: 4000 }, { t: 'D', a: no('A'), b: no('#luz'), is: 1e-28, nvt: 0.0517 }, { t: 'R', a: no('#luz'), b: no('K'), r: 100 }],
    modulo: (l) => new LcdParalelo(l), rotulo: () => '',
  },
  lcdi2c: {
    nome: 'LCD com I2C', grupo: 'Módulos do Arduino', sigla: 'LCD', pinos: pinosI2C, caixa: [-166, -64, 332, 140],
    campos: [{ id: 'end', rotulo: 'Endereço', padrao: '39', opcoes: [['39', '0x27'], ['63', '0x3F']] }, TAM],
    desenho: (v, l) => placaAzul(-168, -90, 336, 168) + furos(pinosI2C) + visorLcd(v, 18, l?.modulo as LcdI2C | undefined),
    elementos: (_, no) => [{ t: 'R', a: no('VCC'), b: no('GND'), r: 200 }, ...puxaI2C(no)],
    modulo: (l) => new LcdI2C(l), rotulo: () => '',
  },
  oled: {
    nome: 'OLED 128x64 I2C', grupo: 'Módulos do Arduino', sigla: 'OLED', pinos: pinosOled, caixa: [-110, -64, 220, 140],
    campos: [{ id: 'end', rotulo: 'Endereço', padrao: '60', opcoes: [['60', '0x3C'], ['61', '0x3D']] }],
    desenho: (_, l) => {
      const m = l?.modulo as Oled | undefined;
      let d = '';
      if (m?.ligado) for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) if (m.ponto(x, y)) { const de = x; while (x < 128 && m.ponto(x, y)) x++; d += `M${de} ${y + 0.5}h${x - de}`; }
      return placaAzul(-112, -90, 224, 170) + furos(pinosOled) + `<rect class="visor" x="-104" y="-40" width="208" height="110" rx="4"/><path transform="translate(-99 -34) scale(1.547)" style="stroke:#cfe6ff;stroke-width:1.02;stroke-linecap:butt" d="${d}"/>`;
    },
    elementos: (_, no) => [{ t: 'R', a: no('VCC'), b: no('GND'), r: 250 }, ...puxaI2C(no)],
    modulo: (l) => new Oled(l), rotulo: () => '',
  },
  servo: {
    nome: 'Servo', grupo: 'Módulos do Arduino', sigla: 'SV', caixa: [-44, -30, 98, 60], campos: [],
    pinos: [{ n: '−', x: -60, y: -20 }, { n: '+', x: -60, y: 0 }, { n: 'sinal', x: -60, y: 20 }],
    desenho: (_, l) => '<path d="M-60-20H-40M-60 0H-40M-60 20H-40"/><rect x="-40" y="-24" width="84" height="48" rx="5" fill="#2458b8"/><circle class="fundo" cx="24" r="14"/>' +
      `<path class="fundo" transform="translate(24 0) rotate(${(90 - ((l?.modulo as Servo | undefined)?.angulo ?? 90)).toFixed(1)})" d="M-6 6L-4-40a4 4 0 0 1 8 0L6 6Z"/><circle class="cheio" cx="24" r="2.5"/><text class="letra peq" x="-50" y="-25">−</text><text class="letra peq" x="-50" y="-5">+</text><text class="letra peq" x="-50" y="36">S</text>`,
    elementos: (_, no) => [{ t: 'R', a: no('+'), b: no('−'), r: 1000 }],
    modulo: (l) => new Servo(l), rotulo: (_, l) => (l ? `${Math.round((l.modulo as Servo).angulo)}°` : ''),
  },
  neopixel: {
    nome: 'Fita de LEDs NeoPixel (WS2812B)', grupo: 'Módulos do Arduino', sigla: 'FITA', partes: ['consumo', 'entrada'], pinos: pinosFita, caixa: [-120, -64, 240, 128],
    campos: [{ id: 'n', rotulo: 'Quantidade de LEDs', padrao: 8, min: 1, max: 64 }, { id: 'forma', rotulo: 'Forma', padrao: 'fita', opcoes: [['fita', 'Fita, em linhas de 8'], ['anel', 'Anel']] }],
    desenho: (v, l) => {
      const n = Math.max(1, Math.min(64, Math.round(num(v.n)))), c = (l?.modulo as Neopixel | undefined)?.cores, anel = v.forma === 'anel', L = Math.ceil(n / 8), T = Math.min(22, 116 / (anel ? 1 : L)), R = 46, tam = anel ? Math.min(18, (2 * Math.PI * R) / n - 1) : T - 3;
      // O olho vê a metade da corrente como mais da metade da luz.
      const luz = (x: number) => Math.round(255 * (x / 255) ** 0.45);
      const leds = Array.from({ length: n }, (_, i) => {
        const a = (2 * Math.PI * i) / n, x = anel ? R * Math.sin(a) : ((i % 8) - (Math.min(n, 8) - 1) / 2) * 22, y = anel ? -R * Math.cos(a) : (Math.floor(i / 8) - (L - 1) / 2) * T, on = c && (c[3 * i] || c[3 * i + 1] || c[3 * i + 2]);
        return `<rect x="${(x - tam / 2).toFixed(1)}" y="${(y - tam / 2).toFixed(1)}" width="${tam.toFixed(1)}" height="${tam.toFixed(1)}" rx="3" stroke="${i ? '#5b6672' : '#ffd23f'}" stroke-width="1.5" fill="${on ? `rgb(${luz(c[3 * i + 1])} ${luz(c[3 * i])} ${luz(c[3 * i + 2])})` : '#2a323b'}"/>`;
      }).join('');
      return nomesDosLados(pinosFita, 120) + '<rect x="-120" y="-64" width="240" height="128" rx="8" stroke="none" fill="#11161c"/>' + leds + letrasDosLados(pinosFita, 120);
    },
    elementos: (_, no) => [{ t: 'R', a: no('VCC'), b: no('GND'), r: 1000 }, { t: 'R', a: no('DIN'), b: no('GND'), r: 1e6 }],
    modulo: (l) => new Neopixel(l), rotulo: (v) => `${Math.round(num(v.n))} LEDs`,
  },
  passo28: {
    nome: 'Motor de passo 28BYJ-48 com ULN2003', grupo: 'Módulos do Arduino', sigla: 'MP', partes: ['bobinas', 'IN1', 'IN2', 'IN3', 'IN4'], pinos: pinosUln, caixa: [-104, -64, 214, 136], campos: [],
    desenho: (_, l) => {
      const m = l?.modulo as Passo28 | undefined;
      return nomesDosLados(pinosUln, 104) + placaAzul(-104, -56, 84, 128) + [0, 1, 2, 3].map((k) => `<circle cx="-40" cy="${-40 + 20 * k}" r="5" stroke="none" fill="${m && (m.bobinas >> k) & 1 ? '#ff5a4d' : '#0a2a44'}"/>`).join('') + letrasDosLados(pinosUln, 104) + `<path d="M-20-12H16M-20-4H16M-20 4H16M-20 12H16"/>${eixoPasso(60, 48, m?.angulo ?? 0)}`;
    },
    elementos: (_, no) => [{ t: 'R', a: no('+'), b: no('−'), r: 1e5 }, ...['IN1', 'IN2', 'IN3', 'IN4'].map((p): Elemento => ({ t: 'R', a: no(p), b: no('−'), r: 5000 }))],
    modulo: (l) => new Passo28(l), rotulo: (_, l) => voltas(l),
  },
  passoA4988: {
    nome: 'Motor de passo com driver A4988', grupo: 'Módulos do Arduino', sigla: 'MPD', pinos: pinosA4988, caixa: [-104, -76, 218, 192], partes: ['motor', 'lógica', "EN'", 'MS1', 'MS2', 'MS3', 'STEP', 'DIR'], campos: [],
    desenho: (_, l) => { const m = l?.modulo as PassoA4988 | undefined; return nomesDosLados(pinosA4988, 104) + placaAzul(-104, -76, 84, 192) + letrasDosLados(pinosA4988, 104) + `<path d="M-20-12H10M-20-4H10M-20 4H10M-20 12H10"/><rect class="fundo" x="10" y="-50" width="100" height="100" rx="8"/>${eixoPasso(60, 40, m?.angulo ?? 0)}`; },
    elementos: (_, no) => [{ t: 'R', a: no('VMOT'), b: no('GND'), r: 1e5 }, { t: 'R', a: no('VDD'), b: no('GND'), r: 1500 }, ...["EN'", 'MS1', 'MS2', 'MS3', 'STEP', 'DIR'].map((p): Elemento => ({ t: 'R', a: no(p), b: no('GND'), r: 1e5 }))],
    modulo: (l) => new PassoA4988(l), rotulo: (_, l) => voltas(l),
  },
  mpu6050: {
    nome: 'Acelerômetro e giroscópio MPU6050', grupo: 'Módulos do Arduino', sigla: 'MPU', pinos: pinosMpu, caixa: [-60, -44, 120, 88],
    campos: [
      { id: 'rol', rotulo: 'Inclinação para o lado (rolagem)', padrao: 0, unid: '°', min: -180, max: 180, barra: true }, { id: 'arf', rotulo: 'Inclinação para a frente (arfagem)', padrao: 0, unid: '°', min: -90, max: 90, barra: true },
      { id: 'gx', rotulo: 'Giro em X, por segundo', padrao: 0, unid: '°', min: -2000, max: 2000 }, { id: 'gy', rotulo: 'Giro em Y, por segundo', padrao: 0, unid: '°', min: -2000, max: 2000 }, { id: 'gz', rotulo: 'Giro em Z, por segundo', padrao: 0, unid: '°', min: -2000, max: 2000 },
      { id: 'temp', rotulo: 'Temperatura', padrao: 25, unid: '°C', min: -40, max: 85, barra: true },
    ],
    desenho: (v) => placaAzul(-62, -48, 124, 118) + furos(pinosMpu) + `<rect class="cheio" x="-14" y="-24" width="28" height="28" rx="2"/><path style="stroke:#fff" transform="translate(-38 -12) rotate(${num(v.rol)})" d="M-14 0H14M0-3V3"/><path style="stroke:#fff" d="M30-6V-34m-4 6l4-6 4 6"/>`,
    elementos: (_, no) => [{ t: 'R', a: no('VCC'), b: no('GND'), r: 1300 }, ...puxaI2C(no), { t: 'R', a: no('AD0'), b: no('GND'), r: 4700 }],
    modulo: (l) => new Mpu6050(l), rotulo: (v) => `${v.rol}°, ${v.arf}°`.replace(/-/g, '−'),
  },
  gps: {
    nome: 'Receptor de GPS (serial)', grupo: 'Módulos do Arduino', sigla: 'GPS', pinos: pinosGps, caixa: [-64, -60, 128, 124],
    campos: [
      { id: 'lat', rotulo: 'Latitude', padrao: -15.794, unid: '°', min: -90, max: 90 }, { id: 'lon', rotulo: 'Longitude', padrao: -47.883, unid: '°', min: -180, max: 180 }, { id: 'alt', rotulo: 'Altitude', padrao: 1100, unid: 'm', min: -400, max: 20000 },
      { id: 'vel', rotulo: 'Velocidade em km/h', padrao: 0, min: 0, max: 1800 }, { id: 'rumo', rotulo: 'Rumo, a partir do norte', padrao: 0, unid: '°', min: 0, max: 359.99 },
    ],
    desenho: () => placaAzul(-66, -64, 132, 154) + furos(pinosGps) + '<rect class="fundo" x="-34" y="-52" width="68" height="68" rx="4"/><circle cy="-18" r="5"/><path d="M-24-18a24 24 0 0 1 24-24M-16-18a16 16 0 0 1 16-16"/>',
    elementos: (_, no) => [{ t: 'P', a: no('TX'), b: no('GND'), v: 0, r: 200 }, { t: 'R', a: no('VCC'), b: no('GND'), r: 110 }, { t: 'R', a: no('RX'), b: no('VCC'), r: 5e4 }],
    modulo: (l) => new Gps(l), rotulo: (v) => `${Math.abs(num(v.lat)).toFixed(3)}° ${num(v.lat) < 0 ? 'S' : 'N'}, ${Math.abs(num(v.lon)).toFixed(3)}° ${num(v.lon) < 0 ? 'O' : 'L'}`.replace(/\./g, ','),
  },
  encoder: {
    nome: 'Encoder rotativo', grupo: 'Módulos do Arduino', sigla: 'EN', partes: ['CLK alto', 'DT alto', 'CLK', 'DT', 'SW'], caixa: [-44, -50, 88, 88], campos: [], pinos: fila(['GND', '+', 'SW', 'DT', 'CLK'], -40, 60),
    desenho: (v, l) => {
      const p = (l?.modulo as Encoder | undefined)?.pos ?? 0;
      return placaAzul(-54, -54, 108, 124) + pinosEnc + `<circle class="${v.on === 1 ? 'cheio' : 'fundo'}" r="22" cy="-16"/><path style="stroke:${v.on === 1 ? 'var(--papel)' : 'var(--tinta)'}" transform="translate(0 -16) rotate(${(p * 4.5) % 360})" d="M0-19V-8"/>` +
        `<path style="stroke:#fff" d="M-32-32q-10 16 0 32m-9-3l9 4 2-9M32-32q10 16 0 32m9-3l-9 4-2-9"/>`;
    },
    elementos: (v, no) => [{ t: 'R', a: no('+'), b: no('CLK'), r: 1e4 }, { t: 'R', a: no('+'), b: no('DT'), r: 1e4 }, { t: 'R', a: no('CLK'), b: no('GND'), r: ABERTO }, { t: 'R', a: no('DT'), b: no('GND'), r: ABERTO },
      { t: 'R', a: no('SW'), b: no('GND'), r: v.on === 1 ? FECHADO : ABERTO }],
    modulo: (l) => new Encoder(l),
    // Meio aperta; a seta da direita gira no sentido horário e a da esquerda no contrário.
    aperta: (x) => (x > 22 ? 2 : x < -22 ? 3 : 1),
  },
  hcsr04: {
    nome: 'Ultrassom HC-SR04', grupo: 'Módulos do Arduino', sigla: 'US', caixa: [-84, -40, 168, 80], pinos: pinosSr,
    campos: [{ id: 'dist', rotulo: 'Distância', padrao: 50, unid: 'cm', min: 2, max: 400, barra: true }],
    desenho: () => placaAzul(-86, -44, 172, 114) + furos(pinosSr) + '<circle class="fundo" cx="-50" cy="-8" r="26"/><circle class="cheio" cx="-50" cy="-8" r="14"/><circle class="fundo" cx="50" cy="-8" r="26"/><circle class="cheio" cx="50" cy="-8" r="14"/>',
    elementos: (_, no) => [{ t: 'P', a: no('ECHO'), b: no('GND'), v: 0, r: 100 }, { t: 'R', a: no('VCC'), b: no('GND'), r: 2500 }, { t: 'R', a: no('TRIG'), b: no('GND'), r: 1e5 }],
    modulo: (l) => new Ultrassom(l), rotulo: (v) => `${v.dist} cm`,
  },
  dht: {
    nome: 'Sensor DHT11 e DHT22', grupo: 'Módulos do Arduino', sigla: 'DHT', caixa: [-34, -44, 68, 84], pinos: fila(['VCC', 'DADO', 'GND'], -20, 60),
    campos: [
      { id: 'modelo', rotulo: 'Modelo', padrao: 'DHT22', opcoes: [['DHT22', 'DHT22'], ['DHT11', 'DHT11']] },
      { id: 'temp', rotulo: 'Temperatura', padrao: 25, unid: '°C', min: -40, max: 80, barra: true }, { id: 'umid', rotulo: 'Umidade', padrao: 60, unid: '%', min: 0, max: 100, barra: true },
    ],
    desenho: () => '<path d="M-20 40V60M0 40V60M20 40V60"/><rect class="fundo" x="-32" y="-42" width="64" height="82" rx="5"/><path d="M-20-28H20M-20-16H20M-20-4H20M-20 8H20" stroke-dasharray="5 6"/><text class="letra peq" y="32">DHT</text>',
    // O resistor para VCC já vem no módulo de três pinos.
    elementos: (_, no) => [{ t: 'R', a: no('VCC'), b: no('DADO'), r: 1e4 }, { t: 'P', a: no('DADO'), b: no('GND'), v: 0, r: ABERTO }, { t: 'R', a: no('VCC'), b: no('GND'), r: 5000 }],
    modulo: (l) => new Dht(l), rotulo: (v) => `${v.temp} °C, ${v.umid} %`,
  },
  matriz: {
    nome: 'Matriz de LEDs MAX7219 (SPI)', grupo: 'Módulos do Arduino', sigla: 'MX', pinos: pinosMatriz, caixa: [-104, -84, 208, 168],
    campos: [{ id: 'cor', rotulo: 'Cor', padrao: 'vermelho', opcoes: Object.entries(CORES).map(([k, c]) => [k, c.nome]) }],
    desenho: (v, l) => {
      const m = l?.modulo as Max7219 | undefined, c = (CORES[v.cor] ?? CORES.vermelho).rgb, b = m?.brilho ? 0.35 + 0.65 * Math.sqrt(m.brilho) : 0;
      return pinosMatriz.map((p) => `<path d="M${p.x} ${p.y}H${p.x < 0 ? -104 : 104}"/>`).join('') + placaAzul(-104, -84, 208, 168) + '<rect class="visor" x="-68" y="-72" width="136" height="144" rx="4"/>' +
        Array.from({ length: 64 }, (_, i) => `<circle cx="${-59.5 + 17 * (i % 8)}" cy="${-59.5 + 17 * (i >> 3)}" r="6.5" style="stroke:none;fill:${c};opacity:${m?.aceso(i >> 3, i % 8) ? b.toFixed(2) : 0.13}"/>`).join('') +
        pinosMatriz.map((p) => `<text class="serigrafia" style="font-size:8.5px;text-anchor:${p.x < 0 ? 'start' : 'end'}" x="${p.x < 0 ? -101 : 102}" y="${p.y + 3}">${p.n}</text>`).join('');
    },
    // shortcut: o consumo é fixo e não acompanha quantos LEDs acendem (na bancada chega a uns 330 mA); trocar quando houver conta de bateria com a matriz.
    elementos: (_, no) => [{ t: 'P', a: no('DOUT'), b: no('GND'), v: 0, r: 100 }, { t: 'R', a: no('VCC'), b: no('GND'), r: 600 }],
    modulo: (l) => new Max7219(l), rotulo: () => '',
  },
  mcp3008: {
    ...CI_ADC, grupo: 'Módulos do Arduino',
    elementos: (_, no) => [{ t: 'P', a: no('DOUT'), b: no('AGND'), v: 0, r: ABERTO }, { t: 'R', a: no('VDD'), b: no('AGND'), r: 1e4 }, { t: 'R', a: no('VREF'), b: no('AGND'), r: 33e3 }, { t: 'R', a: no('AGND'), b: no('DGND'), r: 1 }],
    modulo: (l) => new Mcp3008(l),
  },
  toque: {
    nome: 'Sensor de toque do ESP32', grupo: 'Módulos do Arduino', sigla: 'TQ', aperta: () => 1, pinos: [{ n: 'pad', x: 0, y: 60 }], caixa: [-36, -44, 72, 84], campos: [],
    desenho: (v) => `<path d="M0 40V60"/><rect x="-36" y="-44" width="72" height="84" rx="10" fill="#c98b3a" fill-opacity="${v.on ? 1 : 0.45}"/><path d="M-9 18V-14a9 9 0 0 1 18 0V18M-18 2V-14a18 18 0 0 1 36 0V2"/>`,
    // O dedo é uma capacitância de uns 100 pF, pequena demais para o circuito sentir; quem lê é o próprio chip.
    elementos: (_, no) => [{ t: 'R', a: no('pad'), b: 0, r: 1e9 }], rotulo: () => '',
  },
  teclado: {
    nome: 'Teclado 4x4', grupo: 'Módulos do Arduino', sigla: 'TC', caixa: [-90, -100, 180, 190], pinos: pinosTecla, campos: [],
    desenho: (v) => placaAzul(-92, -102, 184, 232) + furos(pinosTecla) + TECLAS.flatMap((s, l) => [...s].map((c, k) => `<rect class="${v.on === 1 + 4 * l + k ? 'cheio' : 'fundo'}" x="${-83 + 43 * k}" y="${-94 + 45 * l}" width="37" height="39" rx="5"/><text class="letra" ${v.on === 1 + 4 * l + k ? 'style="fill:var(--papel)" ' : ''}x="${-64.5 + 43 * k}" y="${-68 + 45 * l}">${c}</text>`)).join(''),
    elementos: (v, no) => [1, 2, 3, 4].flatMap((l) => [1, 2, 3, 4].map((c): Elemento => ({ t: 'R', a: no(`L${l}`), b: no(`C${c}`), r: v.on === 4 * (l - 1) + c ? 10 : ABERTO }))),
    aperta: (x, y) => { const c = Math.floor((x + 86) / 43), l = Math.floor((y + 97) / 45); return c >= 0 && c < 4 && l >= 0 && l < 4 ? 4 * l + c + 1 : 0; },
  },
  fonte: {
    nome: 'Fonte DC', grupo: 'Fontes', sigla: 'E', pinos: [{ n: '+', x: -40, y: 0 }, { n: '−', x: 40, y: 0 }], caixa: caixa2,
    campos: [{ id: 'v', rotulo: 'Tensão', padrao: 5, unid: 'V' }],
    desenho: () => pernas(5) + '<path d="M-5-16V16M5-8V8M-20-14h8M-16-18v8"/>',
    elementos: (v, no) => [{ t: 'V', a: no('+'), b: no('−'), v: () => num(v.v) }],
  },
  corrente: {
    nome: 'Fonte de corrente', grupo: 'Fontes', sigla: 'IF', pinos: [{ n: 'sai', x: -40, y: 0 }, { n: 'entra', x: 40, y: 0 }], caixa: [-24, -24, 48, 48],
    campos: [{ id: 'i', rotulo: 'Corrente', padrao: 1e-3, unid: 'A' }],
    desenho: () => pernas(18) + '<circle class="fundo" r="18"/><path d="M11 0H-10M-4-6l-6 6 6 6"/>',
    elementos: (v, no) => [{ t: 'I', a: no('entra'), b: no('sai'), i: num(v.i) }],
  },
  gerador: {
    nome: 'Gerador de sinal', grupo: 'Fontes', sigla: 'G', pinos: [{ n: '+', x: -40, y: 0 }, { n: '−', x: 40, y: 0 }], caixa: [-24, -24, 48, 48],
    campos: [
      { id: 'onda', rotulo: 'Onda', padrao: 'seno', opcoes: [['seno', 'Senoidal'], ['quadrada', 'Quadrada'], ['triangular', 'Triangular'], ['serra', 'Dente de serra'], ['am', 'Modulada em AM'], ['fm', 'Modulada em FM']] },
      { id: 'amp', rotulo: 'Amplitude', padrao: 5, unid: 'V' },
      { id: 'f', rotulo: 'Frequência', padrao: 60, unid: 'Hz', min: 1e-3 },
      { id: 'dc', rotulo: 'Deslocamento', padrao: 0, unid: 'V' },
      { id: 'fase', rotulo: 'Fase', padrao: 0, unid: '°' },
      { id: 'fm', rotulo: 'Frequência da mensagem', padrao: 1, unid: 'Hz', min: 1e-3, se: (v) => v.onda === 'am' || v.onda === 'fm' },
      { id: 'mod', rotulo: 'Índice de modulação', padrao: 0.5, min: 0, max: 100, se: (v) => v.onda === 'am' || v.onda === 'fm' },
      { id: 'ciclo', rotulo: 'Ciclo alto', padrao: 50, unid: '%', min: 0, max: 100, se: (v) => v.onda === 'quadrada' },
    ],
    desenho: (v) => pernas(18) + `<circle class="fundo" r="18"/><path d="${FORMAS[v.onda] ?? FORMAS.seno}"/><path d="M-32-12h8M-28-16v8"/>`,
    elementos: (v, no) => {
      const a = num(v.amp), f = num(v.f), dc = num(v.dc), alto = num(v.ciclo) / 100;
      const x = (t: number) => t * f + num(v.fase) / 360; // em períodos
      const frac = (n: number) => n - Math.floor(n);
      const onda: Record<string, { v: (t: number) => number; trecho?: (t: number) => number }> = {
        seno: { v: (t) => Math.sin(2 * Math.PI * x(t)) },
        quadrada: { v: (t) => (frac(x(t)) < alto ? 1 : -1), trecho: (t) => (frac(x(t)) < alto ? 1 : 0) },
        triangular: { v: (t) => 1 - 4 * Math.abs(frac(x(t) + 0.25) - 0.5) },
        am: { v: (t) => (1 + num(v.mod) * Math.cos(2 * Math.PI * num(v.fm) * t)) * Math.sin(2 * Math.PI * x(t)) },
        fm: { v: (t) => Math.sin(2 * Math.PI * x(t) + num(v.mod) * Math.sin(2 * Math.PI * num(v.fm) * t)) },
        serra: { v: (t) => 2 * frac(x(t) + 0.5) - 1, trecho: (t) => Math.floor(x(t) + 0.5) },
      };
      const o = onda[v.onda] ?? onda.seno;
      // Fundamental de cada onda pela série de Fourier: amplitude relativa e fase.
      const [k, fi] = ({ quadrada: [(4 / Math.PI) * Math.sin(Math.PI * alto), Math.PI / 2 - Math.PI * alto], triangular: [8 / Math.PI ** 2, 0], serra: [2 / Math.PI, 0], fm: [bessel(0, num(v.mod)), 0] } as Record<string, number[]>)[v.onda] ?? [1, 0];
      return [{
        t: 'V', a: no('+'), b: no('−'), v: (t) => dc + a * o.v(t), trecho: o.trecho,
        cc: dc + (v.onda === 'quadrada' ? a * (2 * alto - 1) : 0), ac: { amp: a * k, fase: (num(v.fase) * Math.PI) / 180 + fi, f },
      }];
    },
  },
  trifasica: {
    nome: 'Fonte trifásica', grupo: 'Fontes', sigla: 'T', partes: ['A', 'B', 'C'], caixa: [-24, -46, 48, 106],
    pinos: [{ n: 'N', x: -40, y: 0 }, { n: 'A', x: 40, y: -40 }, { n: 'B', x: 40, y: 0 }, { n: 'C', x: 40, y: 40 }],
    campos: [
      { id: 'u', rotulo: 'Tensão de linha (RMS)', padrao: 220, unid: 'V', min: 0 },
      { id: 'f', rotulo: 'Frequência', padrao: 60, unid: 'Hz', min: 1e-3 },
      { id: 'seq', rotulo: 'Sequência', padrao: 'abc', opcoes: [['abc', 'ABC'], ['acb', 'ACB']] },
    ],
    desenho: () => '<path d="M-40 0H-20M20 0H40M12-16L24-40H40M12 16L24 40H40"/><circle class="fundo" r="20"/><path d="M0 0V-11M0 0L-9 7M0 0L9 7"/><text class="letra peq" x="32" y="-26">A</text><text class="letra peq" x="32" y="14">B</text><text class="letra peq" x="32" y="54">C</text><text class="letra peq" x="-32" y="14">N</text>',
    // Estrela com neutro: tensão de fase = linha/√3, defasadas de 120°.
    elementos: (v, no) => ['A', 'B', 'C'].map((k, i) => {
      const amp = num(v.u) * Math.sqrt(2 / 3), f = num(v.f), fase = ((v.seq === 'acb' ? 1 : -1) * i * 2 * Math.PI) / 3;
      return { t: 'V', a: no(k), b: no('N'), v: (t) => amp * Math.sin(2 * Math.PI * f * t + fase), cc: 0, ac: { amp, fase, f } };
    }),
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
    nome: 'Voltímetro', grupo: 'Medição', sigla: 'V', pinos: [{ n: '+', x: -40, y: 0 }, { n: '−', x: 40, y: 0 }], caixa: [-24, -24, 48, 48], campos: MODO,
    desenho: () => pernas(18) + '<circle class="fundo" r="18"/><text class="letra" y="6">V</text><path d="M-32-12h8M-28-16v8"/>',
    elementos: (_, no) => [{ t: 'R', a: no('+'), b: no('−'), r: 1e7 }],
  },
  amperimetro: {
    nome: 'Amperímetro', grupo: 'Medição', sigla: 'A', pinos: [{ n: '+', x: -40, y: 0 }, { n: '−', x: 40, y: 0 }], caixa: [-24, -24, 48, 48], campos: MODO,
    desenho: () => pernas(18) + '<circle class="fundo" r="18"/><text class="letra" y="6">A</text><path d="M-32-12h8M-28-16v8"/>',
    elementos: (_, no) => [{ t: 'V', a: no('+'), b: no('−'), v: () => 0 }],
  },
  wattimetro: {
    nome: 'Wattímetro', grupo: 'Medição', sigla: 'W', caixa: [-24, -24, 48, 48],
    campos: [{ id: 'modo', rotulo: 'Mostrar', padrao: 'p', opcoes: [['p', 'Potência ativa'], ['s', 'Potência aparente'], ['fp', 'Fator de potência']] }],
    // Corrente entra por I+ e sai por I−; a tensão é lida entre V+ e V−.
    pinos: [{ n: 'I+', x: -40, y: 0 }, { n: 'I−', x: 40, y: 0 }, { n: 'V+', x: 0, y: -40 }, { n: 'V−', x: 0, y: 40 }],
    desenho: (v) => pernas(18) + `<circle class="fundo" r="18"/><path d="M0-40V-18M0 18V40M-32-12h8M-28-16v8M8-32h8M12-36v8"/><text class="letra" y="6">${v.modo === 's' ? 'VA' : v.modo === 'fp' ? 'FP' : 'W'}</text>`,
    elementos: (_, no) => [{ t: 'V', a: no('I+'), b: no('I−'), v: () => 0 }, { t: 'R', a: no('V+'), b: no('V−'), r: 1e7 }],
  },
  canal: {
    nome: 'Canal do osciloscópio', grupo: 'Medição', sigla: 'CH', caixa: [-20, -18, 40, 36], campos: [],
    // Não carrega o circuito. Com o − solto, mede em relação ao terra.
    pinos: [{ n: '+', x: -40, y: 0 }, { n: '−', x: 40, y: 0 }],
    desenho: () => pernas(16) + '<rect class="telinha" x="-16" y="-14" width="32" height="28" rx="4"/><path class="sinal" d="M-10 0q5-14 10 0t10 0"/><path d="M-32-12h8M-28-16v8"/>',
    elementos: () => [],
  },
};

/** Nome curto da peça, como no papel: R1, C2. */
const ordemDe = (p: Peca) => /\d+$/.exec(p.id.replace(p.tipo, ''))?.[0] ?? '';
export const nomeCurto = (p: Peca): string => p.tipo === 'nivel' && Number(ordemDe(p)) <= 26 ? String.fromCharCode(64 + Number(ordemDe(p))) : p.tipo === 'indicador' ? `Y${ordemDe(p)}` : TIPOS[p.tipo].sigla ? TIPOS[p.tipo].sigla + ordemDe(p) : '';

export function pinoNoMundo(p: Peca, pino: Pino): { x: number; y: number } {
  const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][p.rot & 3];
  return { x: p.x + pino.x * c - pino.y * s, y: p.y + pino.x * s + pino.y * c };
}
