// Converte o diagram.json do Wokwi em peças e fios deste app. O formato e os nomes dos pinos vêm da documentação e dos elementos públicos do Wokwi.
import { colorir, corDoWokwi } from './fios.ts';
import { pinoNoMundo, TIPOS, type Peca } from './pecas.ts';
import { novaPeca, novoProjeto, type Fio, type Ponta } from './projeto.ts';

/** Uma peça do Wokwi pode virar várias daqui. `pinos` leva cada pino às pontas 'índice.pino'; nomes com _ são nós internos. */
interface Troca { subs: { tipo: string; x?: number; y?: number; rot?: number; v?: Peca['v']; on?: boolean }[]; pinos: Record<string, string>; /** Tira as peças em que nenhum fio chega. */ poda?: true }
type Attrs = Record<string, unknown>;
type Avisa = (texto: string) => void;

const texto = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');
/** Número com sufixo opcional: 4.7k, 1M, 10m. */
function numero(v: unknown, padrao: number): number {
  const m = /^(-?\d*\.?\d+)\s*([kKMmuµ]?)/.exec(texto(v));
  return m ? Number(m[1]) * ({ k: 1e3, K: 1e3, M: 1e6, m: 1e-3, u: 1e-6, µ: 1e-6 }[m[2]] ?? 1) : padrao;
}
const NOMES: Record<string, string> = { red: 'vermelho', yellow: 'amarelo', green: 'verde', blue: 'azul', white: 'branco', orange: 'amarelo', gold: 'amarelo', limegreen: 'verde', lime: 'verde', cyan: 'azul', purple: 'azul', magenta: 'vermelho', pink: 'vermelho' };
function cor(v: unknown): string {
  const t = texto(v).toLowerCase(), h = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(t)?.[1];
  if (!h) return NOMES[t] ?? 'vermelho';
  const [r, g, b] = (h.length === 3 ? [...h].map((c) => c + c) : h.match(/../g)!).map((c) => parseInt(c, 16)), max = Math.max(r, g, b);
  if (Math.min(r, g, b) > 0.75 * max) return 'branco';
  return b === max ? 'azul' : r > 0.6 * max && g > 0.5 * max ? 'amarelo' : g === max ? 'verde' : 'vermelho';
}
const um = (tipo: string, pinos: string, v?: Peca['v'], on?: boolean): Troca => ({ subs: [{ tipo, v, on }], pinos: Object.fromEntries(pinos.split(' ').map((p) => p.split('=')).map(([de, para]) => [de, `0.${para ?? de}`])) });
const varios = (n: number, f: (i: number) => Troca['subs'][0], pinos: (i: number) => [string, string][]): Troca => ({ poda: true, subs: Array.from({ length: n }, (_, i) => f(i)), pinos: Object.fromEntries(Array.from({ length: n }, (_, i) => pinos(i)).flat()) });

const subs = (...s: Troca['subs']) => s;

const pot = (a: Attrs) => um('pot', 'GND=a VCC=b SIG=cursor', { pos: Math.round((100 * numero(a.value, 0)) / 1023) });
const botao = () => um('botao', '1=a 2=b');
const endereco = (a: Attrs, padrao: number, aceitos: number[], avisa: Avisa) => {
  const e = texto(a.i2cAddress) ? Number(texto(a.i2cAddress)) : padrao;
  if (aceitos.includes(e)) return String(e);
  avisa(`Um display usa o endereço I2C ${texto(a.i2cAddress)}, que não existe aqui. Ele ficou em 0x${padrao.toString(16)}: mude no código também.`);
  return String(padrao);
};
const lcd = (tam: string) => (a: Attrs, avisa: Avisa) => (texto(a.pins) === 'i2c'
  ? um('lcdi2c', 'GND VCC SDA SCL', { tam, end: endereco(a, 0x27, [0x27, 0x3f], avisa) })
  : um('lcd', 'VSS VDD V0 RS RW E D0 D1 D2 D3 D4 D5 D6 D7 A K', { tam }));
const SEG = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'DP'];
const porta = (tipo: string) => () => um(tipo, 'A B OUT=Y');

const TROCAS: Record<string, (a: Attrs, avisa: Avisa) => Troca> = {
  resistor: (a) => um('resistor', '1=a 2=b', { r: numero(a.value, 1000) }),
  led: (a) => um('led', 'A=a C=b', { cor: cor(a.color) }),
  pushbutton: botao, 'pushbutton-6mm': botao,
  potentiometer: pot, 'slide-potentiometer': pot,
  'slide-switch': (a) => um('comutadora', '1 2=comum 3=2', {}, texto(a.value) === '1'),
  'dip-switch-8': () => varios(8, (i) => ({ tipo: 'chave', y: 60 * i }), (i) => [[`${i + 1}a`, `${i}.a`], [`${i + 1}b`, `${i}.b`]]),
  'led-bar-graph': (a) => varios(10, (i) => ({ tipo: 'led', y: 60 * i, v: { cor: cor(a.color) } }), (i) => [[`A${i + 1}`, `${i}.a`], [`C${i + 1}`, `${i}.b`]]),
  'logic-analyzer': () => varios(8, (i) => ({ tipo: 'sonda', y: 60 * i }), (i) => [[`D${i}`, `${i}.A`]]),
  buzzer: () => um('buzzer', '1=− 2=+'),
  servo: () => um('servo', 'GND=− V+=+ PWM=sinal'),
  'ky-040': () => um('encoder', 'GND VCC=+ SW DT CLK'),
  'hc-sr04': (a) => um('hcsr04', 'VCC TRIG ECHO GND', { dist: numero(a.distance, 400) }),
  dht22: (a) => um('dht', 'VCC SDA=DADO GND', { modelo: 'DHT22', temp: numero(a.temperature, 24), umid: numero(a.humidity, 40) }),
  dht11: (a) => um('dht', 'VCC SDA=DADO GND', { modelo: 'DHT11', temp: numero(a.temperature, 24), umid: numero(a.humidity, 40) }),
  'membrane-keypad': () => um('teclado', 'R1=L1 R2=L2 R3=L3 R4=L4 C1 C2 C3 C4'),
  '74hc595': () => um('ci74595', "DS=SER SHCP=SRCLK STCP=RCLK OE=OE' MR=SRCLR' Q0=QA Q1=QB Q2=QC Q3=QD Q4=QE Q5=QF Q6=QG Q7=QH Q7S=QH'"),
  'max7219-matrix': (a, avisa) => {
    const n = Math.min(8, Math.max(1, Math.round(numero(a.chain, 1)))), todos = Array.from({ length: n }, (_, i) => i), em = (p: string) => todos.map((i) => `${i}.${p}`).join(' ');
    avisa('A matriz de LEDs daqui tem o bit 7 à esquerda e a linha 1 em cima. Se o desenho sair espelhado, mude a orientação no código.');
    return { subs: todos.map((i) => ({ tipo: 'matriz', x: 240 * i, v: { cor: cor(a.color) } })), pinos: { VCC: em('VCC'), GND: em('GND'), CS: em('CS'), CLK: em('CLK'), DIN: '0.DIN', DOUT: `${n - 1}.DOUT`, ...Object.fromEntries(todos.slice(1).map((i) => [`_${i}`, `${i - 1}.DOUT ${i}.DIN`])) } };
  },
  lcd1602: lcd('16x2'), lcd2004: lcd('20x4'),
  ssd1306: (a, avisa) => um('oled', 'GND VIN=VCC CLK=SCL DATA=SDA', { end: endereco(a, 0x3c, [0x3c, 0x3d], avisa) }),
  'board-ssd1306': (a, avisa) => um('oled', 'GND VCC SCL SDA', { end: endereco(a, 0x3c, [0x3c, 0x3d], avisa) }),
  'board-lm35': (a) => um('lm35', 'VCC=VS OUT GND', { temp: numero(a.temperature, 25) }),
  'clock-generator': (a) => um('relogio', 'CLK', { f: numero(a.frequency, 1e4) }),
  'gate-and-2': porta('e'), 'gate-or-2': porta('ou'), 'gate-nand-2': porta('ne'), 'gate-nor-2': porta('nou'), 'gate-xor-2': porta('xou'), 'gate-xnor-2': porta('nxou'),
  'gate-not': () => um('nao', 'IN=A OUT=Y'),
  'flip-flop-d': () => um('ffd', "D CLK Q NOTQ=Q'"),
  'flip-flop-dr': () => um('ffd', "D CLK Q NOTQ=Q'"), 'flip-flop-dsr': () => um('ffd', "D CLK Q NOTQ=Q'"),
  neopixel: () => um('neopixel', 'VSS=GND DIN VDD=VCC DOUT', { n: 1 }),
  'led-ring': (a) => um('neopixel', 'GND DIN VCC DOUT', { n: Math.min(64, Math.max(1, Math.round(numero(a.pixels, 16)))), forma: 'anel' }),
  mpu6050: (a) => {
    const [x, y, z] = [numero(a.accelX, 0), numero(a.accelY, 0), numero(a.accelZ, 1)], graus = (r: number) => Math.round((r * 1800) / Math.PI) / 10;
    return um('mpu6050', 'VCC GND SCL SDA AD0', { rol: graus(Math.atan2(y, z)), arf: graus(Math.atan2(-x, Math.hypot(y, z))), gx: numero(a.rotationX, 0), gy: numero(a.rotationY, 0), gz: numero(a.rotationZ, 0), temp: numero(a.temperature, 24) });
  },
  gnd: () => um('terra', 'GND=terra'),
  vcc: () => ({ subs: [{ tipo: 'fonte', v: { v: 5 } }, { tipo: 'terra', x: 40, y: 40 }], pinos: { VCC: '0.+', _t: '0.− 1.terra' } }),
  'rgb-led': (a) => (texto(a.common) === 'cathode' ? um('rgb', 'R G B COM=K')
    : { subs: ['vermelho', 'verde', 'azul'].map((c, i) => ({ tipo: 'led', y: 60 * i, v: { cor: c } })), pinos: { R: '0.b', G: '1.b', B: '2.b', COM: '0.a 1.a 2.a' } }),
  '7segment': (a) => {
    const n = Math.min(4, Math.max(1, Math.round(numero(a.digits, 1)))), todos = Array.from({ length: n }, (_, i) => i);
    return {
      subs: todos.map((i) => ({ tipo: 'display7', x: 180 * i, v: { comum: texto(a.common) === 'cathode' ? 'K' : 'A' } })),
      pinos: { ...Object.fromEntries(SEG.map((s) => [s, todos.map((i) => `${i}.${s === 'DP' ? 'ponto' : s.toLowerCase()}`).join(' ')])), ...(n > 1 ? Object.fromEntries(todos.map((i) => [`DIG${i + 1}`, `${i}.comum`])) : { COM: '0.comum' }) },
    };
  },
  'analog-joystick': () => ({
    subs: [{ tipo: 'pot' }, { tipo: 'pot', y: 100 }, { tipo: 'botao', y: 180 }],
    pinos: { VCC: '0.b 1.b', GND: '0.a 1.a 2.b', VERT: '0.cursor', HORZ: '1.cursor', SEL: '2.a' },
  }),
  // Os dois módulos têm 10 kΩ para o VCC e o sensor para o GND.
  'photoresistor-sensor': (a) => {
    const r = numero(a.rl10, 50) * 1e3 * (10 / Math.max(0.1, numero(a.lux, 500))) ** numero(a.gamma, 0.7);
    return { subs: subs({ tipo: 'resistor', v: { r: 1e4 } }, { tipo: 'ldr', y: 80, v: { luz: Math.round((100 * (6 - Math.log10(r))) / 3) } }), pinos: { VCC: '0.a', AO: '0.b 1.a', GND: '1.b' } };
  },
  'ntc-temperature-sensor': (a) => ({ subs: subs({ tipo: 'resistor', v: { r: 1e4 } }, { tipo: 'ntc', y: 80, v: { temp: numero(a.temperature, 24) } }), pinos: { VCC: '0.a', OUT: '0.b 1.a', GND: '1.b' } }),
  // Módulo de relé: transistor, resistor de base de 1 kΩ e diodo de proteção na bobina.
  'relay-module': (a) => {
    const pnp = texto(a.transistor) === 'pnp';
    return {
      subs: [{ tipo: 'rele', x: 220 }, { tipo: pnp ? 'pnp' : 'npn', y: 40 }, { tipo: 'resistor', x: -120, y: 40, v: { r: 1e3 } }, { tipo: 'diodo', x: 100, y: 0, rot: 3 }],
      pinos: { IN: '2.a', _b: '2.b 1.B', NO: '0.NA', COM: '0.COM', NC: '0.NF', ...(pnp ? { VCC: '1.E', _c: '1.C 0.A1 3.b', GND: '0.A2 3.a' } : { VCC: '0.A1 3.b', _c: '0.A2 1.C 3.a', GND: '1.E' }) },
    };
  },
  'ks2e-m-dc5': () => ({ poda: true, subs: [{ tipo: 'rele' }, { tipo: 'rele', y: 140 }], pinos: { COIL1: '0.A1 1.A1', COIL2: '0.A2 1.A2', P1: '0.COM', NC1: '0.NF', NO1: '0.NA', P2: '1.COM', NC2: '1.NF', NO2: '1.NA' } }),
};

// ---- placas
const PLACAS: Record<string, string> = {
  'wokwi-arduino-uno': 'uno', 'wokwi-arduino-nano': 'nano', 'wokwi-arduino-mega': 'mega', 'wokwi-attiny85': 'tiny', 'wokwi-franzininho': 'tiny', 'wokwi-pi-pico': 'pico', 'board-pi-pico-w': 'pico',
  'board-esp32-devkit-c-v4': 'esp32', 'wokwi-esp32-devkit-v1': 'esp32', 'board-esp32-s3-devkitc-1': 'esp32s3', 'board-esp32-c3-devkitm-1': 'esp32c3',
};
const OUTRA_PLACA = /esp32|esp8266|esp-|pico|nucleo|stm32|rp2040|xiao|franzininho|feather|nano/;
const iguais = (nomes: string[], para = (n: string) => n) => Object.fromEntries(nomes.map((n) => [n, `0.${para(n)}`]));
function pinosDaPlaca(tipo: string): Record<string, string> {
  const nomes = TIPOS[tipo].pinos.map((p) => p.n), gnds = nomes.filter((n) => n.startsWith('GND'));
  return {
    ...iguais(nomes), ...Object.fromEntries(gnds.map((g, i) => [`GND.${i + 1}`, `0.${g}`])),
    ...(tipo === 'tiny' ? { '5V': '0.VCC' } : tipo === 'pico' ? { VSYS: '0.VBUS' } : { '3.3V': '0.3V3', IOREF: '0.5V' }),
    ...(tipo.startsWith('esp32') && { ...Object.fromEntries(nomes.flatMap((n) => (n.startsWith('IO') ? [[n.slice(2), `0.${n}`], [`D${n.slice(2)}`, `0.${n}`]] : []))), '3V3.1': '0.3V3', '3V3.2': '0.3V3', '5V.1': '0.5V', '5V.2': '0.5V' }),
    ...(tipo === 'esp32' && { VIN: '0.5V', TX0: '0.TX', RX0: '0.RX', TX2: '0.IO17', RX2: '0.IO16' }),
    ...(tipo === 'mega' && { SDA: '0.20', SCL: '0.21' }),
  };
}

// ---- tamanho das peças do Wokwi em pixels (centro), para manter o arranjo do desenho
const CENTRO: Record<string, [number, number]> = {
  'arduino-uno': [137, 101], 'arduino-nano': [85, 34], 'arduino-mega': [194, 101], 'pi-pico': [40, 97], 'board-pi-pico-w': [40, 97], 'board-esp32-devkit-c-v4': [55, 105], 'board-esp32-s3-devkitc-1': [48, 132], 'board-esp32-c3-devkitm-1': [48, 80], 'esp32-devkit-v1': [55, 105], resistor: [29, 6], led: [20, 25], pushbutton: [34, 22], 'pushbutton-6mm': [14, 12], potentiometer: [38, 38], 'slide-potentiometer': [102, 55],
  'slide-switch': [16, 17], buzzer: [32, 38], 'rgb-led': [21, 36], '7segment': [24, 36], lcd1602: [151, 68], lcd2004: [185, 90], ssd1306: [75, 58], servo: [85, 60], 'ky-040': [58, 35], 'hc-sr04': [85, 47], dht22: [28, 58], 'membrane-keypad': [140, 150], 'ntc-temperature-sensor': [68, 36], 'photoresistor-sensor': [87, 31], 'analog-joystick': [51, 60],
};
const ESCALA = 1.7, FOLGA = 60;
const grade = (n: number) => 20 * Math.round(n / 20);

type Caixa = [number, number, number, number];
/** Retângulo que uma peça ocupa, com os pinos. */
function caixaDe(p: Peca, soCorpo = false): Caixa {
  const [x, y, w, h] = TIPOS[p.tipo].caixa;
  const ps = [{ n: '', x, y }, { n: '', x: x + w, y: y + h }, ...(soCorpo ? [] : TIPOS[p.tipo].pinos)].map((q) => pinoNoMundo(p, q));
  return [Math.min(...ps.map((q) => q.x)), Math.min(...ps.map((q) => q.y)), Math.max(...ps.map((q) => q.x)), Math.max(...ps.map((q) => q.y))];
}

/** Afasta os grupos que ficaram um em cima do outro: as peças daqui são maiores que as do Wokwi. */
function espalhar(grupos: Peca[][]) {
  const caixas = grupos.map((g): Caixa => { const c = g.map((p) => caixaDe(p)); return [Math.min(...c.map((k) => k[0])), Math.min(...c.map((k) => k[1])), Math.max(...c.map((k) => k[2])), Math.max(...c.map((k) => k[3]))]; });
  const mover = (i: number, dx: number, dy: number) => { for (const p of grupos[i]) { p.x += dx; p.y += dy; } const c = caixas[i]; caixas[i] = [c[0] + dx, c[1] + dy, c[2] + dx, c[3] + dy]; };
  for (let volta = 0; volta < 400; volta++) {
    let mexeu = false;
    for (let i = 0; i < grupos.length; i++) for (let j = 0; j < i; j++) {
      const a = caixas[i], b = caixas[j];
      const sx = Math.min(a[2], b[2]) - Math.max(a[0], b[0]) + FOLGA, sy = Math.min(a[3], b[3]) - Math.max(a[1], b[1]) + FOLGA;
      if (sx <= 0 || sy <= 0) continue;
      mexeu = true;
      // Empurra pelo lado mais curto; o maior anda menos.
      const area = (c: Caixa) => (c[2] - c[0]) * (c[3] - c[1]), k = area(a) > 4 * area(b) ? 0 : area(b) > 4 * area(a) ? 1 : 0.5;
      const eixo = sx < sy ? 0 : 1, sinal = a[eixo] + a[eixo + 2] >= b[eixo] + b[eixo + 2] ? 1 : -1, total = 20 * Math.ceil((sx < sy ? sx : sy) / 20);
      const da = 20 * Math.round((total * k) / 20) * sinal, db = da - total * sinal;
      mover(i, eixo ? 0 : da, eixo ? da : 0); mover(j, eixo ? 0 : db, eixo ? db : 0);
    }
    if (!mexeu) return;
  }
}

/** Traça os fios pela grade, contornando as peças e sem correr por cima de fio de outra ligação. */
function tracar(pecas: Peca[], fios: Fio[], redeDe: number[]) {
  const corpos = pecas.map((p) => caixaDe(p, true)), pos = (t: Ponta) => { const p = pecas.find((q) => q.id === t.peca)!; return pinoNoMundo(p, TIPOS[p.tipo].pinos.find((q) => q.n === t.pino)!); };
  if (!pecas.length) return;
  const todas = pecas.map((p) => caixaDe(p)), M = 200;
  const x0 = grade(Math.min(...todas.map((c) => c[0])) - M), y0 = grade(Math.min(...todas.map((c) => c[1])) - M);
  const L = Math.round((Math.max(...todas.map((c) => c[2])) + M - x0) / 20) + 1, A = Math.round((Math.max(...todas.map((c) => c[3])) + M - y0) / 20) + 1;
  if (L * A > 250_000) return; // desenho enorme: fica com os fios de um cotovelo só
  const cel = (x: number, y: number) => Math.round((y - y0) / 20) * L + Math.round((x - x0) / 20);
  const parede = new Uint8Array(L * A);
  // Pino alheio só se atravessa sem outra saída: na régua dupla do Mega não há como evitar.
  for (const p of pecas) for (const q of TIPOS[p.tipo].pinos) { const w = pinoNoMundo(p, q); parede[cel(w.x, w.y)] = 2; }
  for (const [a, b, c, d] of corpos) for (let y = Math.ceil(b / 20) * 20; y <= d; y += 20) for (let x = Math.ceil(a / 20) * 20; x <= c; x += 20) parede[cel(x, y)] = 1;
  const ocupa = [new Int32Array(L * A), new Int32Array(L * A)]; // rede que passa em cada nó, na horizontal e na vertical
  const passo = [1, L, -1, -L];
  const longe = (f: Fio) => { const a = pos(f.a), b = pos(f.b); return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); };
  for (const i of fios.map((_, k) => k).sort((a, b) => longe(fios[a]) - longe(fios[b]))) {
    const f = fios[i], rede = redeDe[i] + 1, pa = pos(f.a), pb = pos(f.b), ini = cel(pa.x, pa.y), fim = cel(pb.x, pb.y);
    const custo = new Int32Array(L * A * 4).fill(0x7fffffff), veio = new Int32Array(L * A * 4).fill(-1), filas: number[][] = [];
    const por = (e: number, c: number, de: number) => { if (c < custo[e]) { custo[e] = c; veio[e] = de; (filas[c] ??= []).push(e); } };
    for (let d = 0; d < 4; d++) por(ini * 4 + d, 0, -1);
    let achou = -1;
    for (let c = 0; c < filas.length && achou < 0; c++) for (const e of filas[c] ?? []) {
      if (custo[e] !== c) continue;
      const n = e >> 2, d = e & 3;
      if (n === fim) { achou = e; break; }
      for (let k = 0; k < 4; k++) {
        if ((k + 2) % 4 === d && n !== ini) continue;
        const m = n + passo[k], col = n % L;
        if (m < 0 || m >= L * A || (k === 0 && col === L - 1) || (k === 2 && col === 0) || (parede[m] === 1 && m !== fim)) continue;
        const eixo = k & 1, junto = ocupa[eixo][m], cruza = ocupa[eixo ^ 1][m];
        const vira = k !== d && n !== ini, canto = vira && [ocupa[0][n], ocupa[1][n]].some((r) => r && r !== rede);
        por(m * 4 + k, c + 1 + (vira ? 3 : 0) + (canto ? 12 : 0) + (junto && junto !== rede ? 25 : 0) + (cruza && cruza !== rede ? 2 : 0) + (parede[m] === 2 && m !== fim ? 40 : 0), e);
      }
    }
    if (achou < 0) continue;
    const nos: number[] = [];
    for (let e = achou; e >= 0; e = veio[e]) nos.unshift(e >> 2);
    for (let k = 0; k < nos.length; k++) for (const v of [nos[k - 1], nos[k + 1]]) if (v !== undefined) ocupa[Math.abs(v - nos[k]) === 1 ? 0 : 1][nos[k]] ||= rede;
    f.dobras = nos.slice(1, -1).filter((n, k) => n - nos[k] !== nos[k + 2] - n).map((n) => [x0 + 20 * (n % L), y0 + 20 * Math.floor(n / L)]);
  }
}

/** Junta pontas em redes. */
class Redes {
  private pai = new Map<string, string>();
  raiz(a: string): string { let r = a; while (this.pai.has(r) && this.pai.get(r) !== r) r = this.pai.get(r)!; if (!this.pai.has(r)) this.pai.set(r, r); this.pai.set(a, r); return r; }
  liga(a: string, b: string) { this.pai.set(this.raiz(a), this.raiz(b)); }
}
/** Pinos ligados entre si por dentro de uma protoboard: cada coluna de cinco furos e cada trilho. */
const furo = (pino: string) => /^(\d+[tb])\.[a-j]$/.exec(pino)?.[1] ?? /^([tb][pn])\.\d+$/.exec(pino)?.[1];

interface Convertido { pecas: Peca[]; fios: Fio[]; /** Tipo da placa, se houver uma que o app tem. */ placa?: string; avisos: string[] }

export function converterWokwi(d: any): Convertido {
  if (!Array.isArray(d?.parts) || !Array.isArray(d.connections ?? [])) throw new Error('O diagram.json não tem a lista de peças do Wokwi.');
  if (d.parts.length > 400 || (d.connections ?? []).length > 2000) throw new Error('Este diagram.json é grande demais para abrir aqui.');
  const avisos: string[] = [], avisa: Avisa = (t) => { if (!avisos.includes(t)) avisos.push(t); };
  const pecas: Peca[] = [], grupos: Peca[][] = [], redes = new Redes(), semPar = new Map<string, number>(), pinoFora = new Map<string, Set<string>>();
  const partes = new Map<string, { tipo: string; pinos?: Record<string, string>; ids: string[] }>();
  let placa: string | undefined, sondas = 0;

  const conexoes: [string, string, unknown][] = (d.connections ?? []).filter((c: any) => Array.isArray(c) && typeof c[0] === 'string' && typeof c[1] === 'string').map((c: any) => [c[0], c[1], c[2]]);
  const usados = new Map<string, Set<string>>();
  for (const e of conexoes.flatMap(([a, b]) => [a, b])) { const k = e.indexOf(':'), id = e.slice(0, k); (usados.get(id) ?? usados.set(id, new Set()).get(id)!).add(e.slice(k + 1)); }

  for (const q of d.parts) {
    if (typeof q?.id !== 'string' || typeof q.type !== 'string') continue;
    const tipo: string = q.type, curto = tipo.replace(/^wokwi-/, ''), a: Attrs = q.attrs && typeof q.attrs === 'object' ? q.attrs : {};
    const guarda = { tipo: curto, pinos: undefined as Record<string, string> | undefined, ids: [] as string[] };
    partes.set(q.id, guarda);
    if (curto === 'text' || curto === 'junction' || curto.startsWith('breadboard')) continue;
    let t: Troca | undefined;
    if (Object.hasOwn(PLACAS, tipo)) {
      if (placa) { avisa(`O projeto tem mais de uma placa. O app usa uma por projeto e ficou com ${TIPOS[placa].nome}.`); continue; }
      placa = PLACAS[tipo];
      t = { subs: [{ tipo: placa }], pinos: pinosDaPlaca(placa) };
    } else if (Object.hasOwn(TROCAS, curto)) t = TROCAS[curto](a, avisa);
    if (!t) { semPar.set(curto, (semPar.get(curto) ?? 0) + 1); continue; }
    const usa = [...(usados.get(q.id) ?? [])].map((n) => semSufixo(n, t.pinos));
    if (curto === 'ssd1306' && !usa.includes('VIN')) t.pinos['3V3'] = '0.VCC';
    const pontas = usa.flatMap((n) => (t.pinos[n] ?? '').split(' '));
    const [cx, cy] = CENTRO[curto] ?? [40, 35], num = (v: unknown) => (typeof v === 'number' && Math.abs(v) < 1e5 ? v : 0);
    const X = grade(ESCALA * (num(q.left) + cx)), Y = grade(ESCALA * (num(q.top) + cy)), grupo: Peca[] = [];
    guarda.pinos = t.pinos;
    t.subs.forEach((s, i) => {
      if (t.poda && !pontas.some((p) => p.startsWith(`${i}.`))) { guarda.ids.push(''); return; }
      if (s.tipo === 'sonda' && ++sondas > 8) { guarda.ids.push(''); avisa('O analisador lógico daqui tem 8 pontas. As demais ficaram de fora.'); return; }
      const p = novaPeca(s.tipo, X + (s.x ?? 0), Y + (s.y ?? 0), pecas);
      p.rot = t.subs.length === 1 && TIPOS[s.tipo].pinos.length === 2 ? Math.round(num(q.rotate) / 90) & 3 : s.rot ?? 0;
      for (const c of TIPOS[s.tipo].campos) {
        const v = s.v?.[c.id];
        if (v === undefined) continue;
        p.v[c.id] = typeof v === 'number' ? Math.min(c.max ?? (c.barra ? 100 : Infinity), Math.max(c.min ?? (c.barra ? 0 : -Infinity), v)) : v;
      }
      if (s.on) p.v.on = 1;
      pecas.push(p); grupo.push(p); guarda.ids.push(p.id);
    });
    if (grupo.length) grupos.push(grupo);
    // Pontas que o pino junta por dentro da peça, com ou sem fio.
    for (const [n, alvo] of Object.entries(t.pinos)) for (const e of alvo.split(' ')) { const k = e.indexOf('.'), id = guarda.ids[Number(e.slice(0, k))]; if (id) redes.liga(`${q.id}:${n}`, `@${id}:${e.slice(k + 1)}`); }
  }

  const pintadas: [string, string][] = [];
  for (const [de, para, tinta] of conexoes) {
    const pontas = [de, para].map((e) => {
      const k = e.indexOf(':'), id = e.slice(0, k), pino = e.slice(k + 1), p = partes.get(id);
      if (!p) return undefined;
      if (p.tipo === 'junction') return `${id}:J`;
      if (p.tipo.startsWith('breadboard')) { const f = furo(pino); return f && `${id}:${f}`; }
      if (!p.pinos) return undefined;
      const n = semSufixo(pino, p.pinos);
      if (n in p.pinos) return `${id}:${n}`;
      if (!DISPENSA.has(`${p.tipo}:${n}`) && !(p.tipo === '74hc595' && (n === 'VCC' || n === 'GND'))) (pinoFora.get(p.tipo) ?? pinoFora.set(p.tipo, new Set()).get(p.tipo)!).add(pino);
      return undefined;
    });
    // Fio que passa por peça sem equivalente some, mas a outra ponta fica.
    if (!pontas[0] || !pontas[1]) continue;
    redes.liga(pontas[0], pontas[1]);
    const c = corDoWokwi(tinta);
    if (c) pintadas.push([pontas[0], c]);
  }
  // Fios de cores diferentes na mesma ligação viram uma só: a do primeiro.
  const corDaRede = new Map(pintadas.reverse().map(([p, c]) => [redes.raiz(p), c]));

  const porRede = new Map<string, Ponta[]>();
  for (const p of pecas) for (const q of TIPOS[p.tipo].pinos) { const r = redes.raiz(`@${p.id}:${q.n}`); (porRede.get(r) ?? porRede.set(r, []).get(r)!).push({ peca: p.id, pino: q.n }); }

  // Duas fontes ideais no mesmo nó não têm solução: sobra a da placa, ou a primeira.
  for (const pontas of porRede.values()) {
    const fontes = pontas.filter((t) => t.pino === '+' && t.peca.startsWith('fonte')), daPlaca = pontas.some((t) => t.peca === `${placa}1` && ['5V', '3V3', 'VCC', 'VBUS'].includes(t.pino));
    for (const f of daPlaca ? fontes : fontes.slice(1)) {
      const g = grupos.find((k) => k[0].id === f.peca)!;
      for (const p of g) { pecas.splice(pecas.indexOf(p), 1); for (const l of porRede.values()) for (let i = l.length; i--;) if (l[i].peca === p.id) l.splice(i, 1); }
      grupos.splice(grupos.indexOf(g), 1);
    }
  }

  espalhar(grupos);
  // Cada rede vira a árvore de fios mais curta entre as suas pontas.
  const fios: Fio[] = [], redeDe: number[] = [], onde = new Map(pecas.map((p) => [p.id, p]));
  let r = 0;
  for (const [rede, pontas] of porRede) {
    if (pontas.length < 2) continue;
    r++;
    const q = pontas.map((t) => { const p = onde.get(t.peca)!; return { t, ...pinoNoMundo(p, TIPOS[p.tipo].pinos.find((k) => k.n === t.pino)!) }; });
    const dentro = [q.shift()!];
    while (q.length) {
      let menor = Infinity, i = 0, j = 0;
      q.forEach((b, bi) => dentro.forEach((a, ai) => { const l = Math.abs(a.x - b.x) + Math.abs(a.y - b.y); if (l < menor) { menor = l; i = ai; j = bi; } }));
      fios.push({ a: dentro[i].t, b: q[j].t, dobras: [], cor: corDaRede.get(rede) }); redeDe.push(r);
      dentro.push(q.splice(j, 1)[0]);
    }
  }
  tracar(pecas, fios, redeDe);
  colorir({ ...novoProjeto(''), pecas, fios });

  const outra = d.parts.find((q: any) => typeof q?.type === 'string' && !Object.hasOwn(PLACAS, q.type) && semPar.has(q.type.replace(/^wokwi-/, '')) && OUTRA_PLACA.test(q.type));
  if (outra) { semPar.delete(outra.type.replace(/^wokwi-/, '')); avisos.unshift(`A placa ${outra.type.replace(/^(wokwi|board)-/, '')} não existe no app, então o circuito veio sem ela e sem os fios dela.`); }
  if (semPar.size) avisa(`Peças que o app não tem e ficaram de fora: ${[...semPar].map(([t, n]) => t + (n > 1 ? ` (${n})` : '')).join(', ')}.`);
  for (const [t, p] of pinoFora) avisa(`Pinos de ${t} sem equivalente, com o fio solto: ${[...p].join(', ')}.`);
  return { pecas, fios, placa, avisos };
}
/** Pinos que não fazem falta: sem função no Wokwi ou com alimentação que aqui já vem na peça. */
const DISPENSA = new Set(['dht22:NC', 'dht11:NC', 'logic-analyzer:GND', 'ssd1306:3V3', 'ssd1306:DC', 'ssd1306:RST', 'ssd1306:CS']);
/** GND.3, A4.2, 5V.1, 1.l: o sufixo só diz qual das cópias do pino é. */
function semSufixo(pino: string, pinos: Record<string, string>): string {
  if (pino in pinos) return pino;
  const n = pino.replace(/\.(\d+|[lr])$/, '');
  return n in pinos ? n : pino;
}
