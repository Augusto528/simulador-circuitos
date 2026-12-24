// Conferência das lições gerais (química de bancada, ambiente, pesquisa, segurança, gestão, leis, extensão).
// Mesma regra de basico.ts: programa da prática, circuito, simulação, sorteio ou busca no lugar da fórmula da resolução.
import type { Nivel } from '../src/licoesTreino.ts';
import { conta, edo, integra, menor, placa, serie, sorteio, zero } from './basico.ts';

type Conta = () => number | Promise<number>;
const { PI, sqrt, exp, log10 } = Math;
/** Quantos passos até a condição valer. */
const passos = (f: (n: number) => boolean) => { let n = 1; while (!f(n)) n++; return n; };
/** Chance estimada com um sorteio fixo. */
const chance = (f: (r: () => number) => boolean, n = 1e6) => { const r = sorteio(); return conta(n, () => +f(r)) / n; };
const db = (...ls: number[]) => 10 * log10(ls.reduce((s, l) => s + 10 ** (l / 10), 0));
/** Horas permitidas pela NR-15, andando de 5 em 5 dB. */
const horasNR = (l: number) => { let t = 8; for (; l > 85; l -= 5) t /= 2; return t; };
/** pH por balanço de cargas de um ácido fraco (ou forte, com ka grande) e NaOH. */
const ph = (ca: number, ka: number, cb: number) => zero((p) => { const h = 10 ** -p; return h + cb - 1e-14 / h - ca * ka / (ka + h); }, 0, 14);
const bomba = (enche: number, gasta: number, liga: number, desliga: number, horas: number) => { let v = desliga, on = false, n = 0; const h = 1e-3; for (let t = 0; t < horas; t += h) { v += ((on ? enche : 0) - gasta) * h; if (!on && v <= liga) { on = true; n++; } else if (on && v >= desliga) on = false; } return n / horas; };

export const CONFERE_GERAIS: Record<string, Conta> = {
  'QUI15928/bancada/0': placa('QUI15928/bancada', 'pipetar'), 'QUI15928/bancada/1': () => 100 * (20.05 / 20 - 1),
  'QUI15928/estrutura/0': placa('QUI15928/estrutura', 'vermelha'), 'QUI15928/estrutura/1': () => [6, 8, 8].map((z) => z - 2).reduce((a, b) => a + b),
  'QUI15928/titulacao/0': () => zero((c) => ph(c * 25 / 45, 1e6, 0.1 * 20 / 45) - 7, 0.05, 0.12), 'QUI15928/titulacao/1': placa('QUI15928/titulacao', 'dez'),
  'QUI15928/calor-velocidade/0': placa('QUI15928/calor-velocidade', 'entalpia'), 'QUI15928/calor-velocidade/1': placa('QUI15928/calor-velocidade', 'ordem'),
  'HID15930/ecossistemas/0': () => -menor((N) => -0.5 * N * (1 - N / 1000), 0, 1000).m, 'HID15930/ecossistemas/1': () => conta(12, () => 200 / 20),
  'HID15930/agua/0': placa('HID15930/agua', 'mistura'), 'HID15930/agua/1': () => zero((r) => 300 * (1 - r / 100) - 90, 0, 100),
  'HID15930/ar-residuos/0': placa('HID15930/ar-residuos', 'diario'), 'HID15930/ar-residuos/1': () => 9e-6 * 101325 / (8.314 * 298.15) * 28e3,
  'ELE15938/pergunta/0': placa('ELE15938/pergunta', 'amostra'), 'ELE15938/pergunta/1': () => { let k = 0; for (const _a of [0, 1]) for (const _b of [0, 1]) for (const _c of [0, 1]) for (const _r of [0, 1]) k++; return k; },
  'ELE15938/dados/0': placa('ELE15938/dados', 't'), 'ELE15938/dados/1': () => chance((r) => { let achou = false; for (let i = 0; i < 20; i++) if (r() < 0.05) achou = true; return achou; }),
  'ELE15938/relatorio/0': placa('ELE15938/relatorio', 'h'), 'ELE15938/relatorio/1': () => zero((x) => 3 + x + 2 - 21, 0, 21),
  'ELE15948/comunidade/0': () => zero((h) => h / 3600 - 0.1, 0, 3600), 'ELE15948/comunidade/1': placa('ELE15948/comunidade', 'sirene'),
  'ELE15948/consumo/0': placa('ELE15948/consumo', 'chuveiro'), 'ELE15948/consumo/1': () => conta(30, () => conta(10, () => (60 - 9) * 5)) / 1000,
  'ELE15948/oficina/0': () => zero((r) => 9 - 2 - r * 0.01, 1, 5000), 'ELE15948/oficina/1': () => conta(30 + 3, () => 8.5),
  'ELE15959/solar/0': placa('ELE15959/solar', 'painel'), 'ELE15959/solar/1': placa('ELE15959/solar', 'horas'),
  'ELE15959/nivel/0': () => integra(() => 343, 0, 0.0058) / 2, 'ELE15959/nivel/1': () => integra((x) => 2 * sqrt(0.36 - x * x), -0.6, 0.6) * 0.8 * 1000,
  'ELE15959/campo/0': () => { let ok = 0; for (let h = 0; h < 10000; h++) ok += +(h % 1000 < 900); return ok / 100; }, 'ELE15959/campo/1': () => 100 * (1 - 9 / 45),
  'ELE15968/solar-rede/0': () => 30 * integra((h) => 5 * 0.8 * (4.8 / 12) * (PI / 2) * Math.sin(PI * h / 12), 0, 12), 'ELE15968/solar-rede/1': () => { let d = 22000, m = 0; while (d > 489.6) { d -= 576 * 0.85; m++; } return m + d / 489.6; },
  'ELE15968/telemetria/0': async () => (await placa('ELE15968/telemetria', 'media')()) / 1000, 'ELE15968/telemetria/1': placa('ELE15968/telemetria', 'dias'),
  'ELE15968/impacto/0': placa('ELE15968/impacto', 'efeito'), 'ELE15968/impacto/1': () => conta(12, () => conta(40, () => 0.03)),
  'HID15964/riscos/0': placa('HID15964/riscos', 'frequencia'), 'HID15964/riscos/1': () => zero((g) => g / 1e6 - 120 / 5e5, 0, 1e4),
  'HID15964/higiene/0': placa('HID15964/higiene', 'dose'), 'HID15964/higiene/1': placa('HID15964/higiene', 'soma'),
  'HID15964/emergencia/0': () => serie(220, 100, 1000).i, 'HID15964/emergencia/1': () => 0.55 * passos((k) => k * 100 >= 240),
  'EPR15963/producao/0': placa('EPR15963/producao', 'hora'), 'EPR15963/producao/1': () => { let fila = 120, h = 0; while (fila > 0) { fila -= 30; h++; } return h; },
  'EPR15963/estoque/0': placa('EPR15963/estoque', 'lote'), 'EPR15963/estoque/1': () => { let e = 30; for (let d = 0; d < 5; d++) e += 20; return e; },
  'EPR15963/qualidade/0': placa('EPR15963/qualidade', 'cpk'), 'EPR15963/qualidade/1': () => conta(100, (i) => (i < 60 ? 1 : i < 85 ? 0 : -1)),
  'EPR15969/direito/0': placa('EPR15969/direito', 'tres'), 'EPR15969/direito/1': () => zero((x) => x + 0.05 * 20000 - 20000, 0, 20000),
  'EPR15969/trabalho/0': placa('EPR15969/trabalho', 'extras'), 'EPR15969/trabalho/1': placa('EPR15969/trabalho', 'fgts'),
  'EPR15969/etica/0': placa('EPR15969/etica', 'honorarios'), 'EPR15969/etica/1': () => ['advertência reservada', 'censura pública', 'multa', 'suspensão temporária', 'cancelamento definitivo'].length, // art. 71, lido no Planalto
};

export const NIVEL_GERAIS: Record<string, Record<Nivel, [Conta, Conta]>> = {
  QUI15928: {
    iniciante: [() => zero((m) => m / 40 / 0.1 - 0.5, 0, 10), () => menor((x) => (x - 20.1) ** 2 + (x - 19.9) ** 2 + (x - 20) ** 2, 19, 21).x],
    mediano: [() => { let c = 1; for (let i = 0; i < 3; i++) c *= 1 / 10; return 1 / c; }, () => zero((c) => c * 10 * 2 - 0.1 * 16, 0, 1)],
    dificil: [() => zero((mmol) => mmol * 1e-3 * 8.314 * 293.15 / 250e-6 - (101300 - 2300), 0, 100), () => zero((c) => (80 * c * 100 + 418 * 20) / (80 * c + 418) - 26, 0.1, 2)],
    desafio: [() => ph(0.1 * 50 / 80, 10 ** -4.76, 0.1 * 30 / 80), () => 5 * zero((c) => 0.3 + (0.86 - 0.3) / 4 * (c - 2) - 0.58, 0, 10)],
  },
  HID15930: {
    iniciante: [() => { let e = 20000; for (let i = 0; i < 2; i++) e -= 0.9 * e; return e; }, () => conta(30, () => 0.04)],
    mediano: [() => 200e3 * 300e-6, () => passos((p) => p * 54 >= 60000)],
    dificil: [() => zero((L) => 200 - (L - edo((_, [y]) => [-0.23 * y], [L], 5, () => {}, 200).y[0]), 100, 1000), () => 100 - 20 - 0.3 * 80],
    desafio: [() => { let t0 = 0, pior = 0; edo((_, [L, D]) => [-0.3 * L, 0.3 * L - 0.6 * D], [20, 1], 10, (t, [, D]) => { if (D > pior) { pior = D; t0 = t; } }); return t0; }, () => zero((ha) => ha * 10 - 1e6 / 12 * 2.3 / 1000, 0, 100)],
  },
  ELE15938: {
    iniciante: [() => conta(4, () => 3), () => (240 - 180) * 0.5],
    mediano: [() => passos((k) => 0.6 * 3 / sqrt(k) <= 0.2 + 1e-12), () => 100 * (1 - 10 / 55)],
    dificil: [() => { const x = [1, 2, 3, 4, 5], y = [2, 4, 5, 4, 5], s = (f: (i: number) => number) => conta(5, f); return (5 * s((i) => x[i] * y[i]) - s((i) => x[i]) * s((i) => y[i])) / sqrt((5 * s((i) => x[i] ** 2) - s((i) => x[i]) ** 2) * (5 * s((i) => y[i] ** 2) - s((i) => y[i]) ** 2)); }, () => zero((p) => 10 * p - 0.05, 0, 1)],
    desafio: [() => passos((k) => 1 / (2 * sqrt(2 / k)) >= 1.96 + 0.84), () => { let real = 0, falso = 0; const r = sorteio(); for (let i = 0; i < 1e6; i++) { const v = r() < 0.1; if (r() < (v ? 0.8 : 0.05)) { if (v) real++; else falso++; } } return 100 * real / (real + falso); }],
  },
  ELE15948: {
    iniciante: [() => conta(30, () => 0.009 * 5), () => { let leds = 0; for (let a = 0; a < 24; a += 3) leds += 4; return leds; }],
    mediano: [() => 180 * 0.9 - (180 * 0.6 + 180 * 0.4 * 0.75) * 0.9, () => zero((h) => 3 * 10 * h - 2000, 0, 1000)],
    dificil: [() => serie(1100 / 127 * 1000.72, 1000, 0.72).v, () => { const s = serie(20 * 1.2, 1, 0.2); return s.v * s.i; }], // fonte com 1000 Ω faz de fonte de corrente
    desafio: [() => zero((i) => i * 127 * 24 * 30 / 1000 + 165 - 210, 0, 10), () => { let k = 0; while (200 + 12 * (k + 1) <= 1000) k++; return Math.floor(k - k / 10); }],
  },
  ELE15959: {
    iniciante: [() => 0.8 * integra(() => 100, 0, 5), () => zero((h) => h + 0.35 - 1, 0, 1)],
    mediano: [() => { let q = 50, e = 0; while (q > 10 + 1e-9) { q -= 0.01; e += 0.01 * 12.8; } return e; }, () => zero((q) => (q - 300) / 3 - 500, 0, 1e4)],
    dificil: [() => { const v = (T: number) => 331.3 + 0.606 * T, eco = 2 / v(35); return 100 * (1 - v(20) * eco / 2); }, () => 60 * 13 / 18],
    desafio: [() => { let p = 0; for (let k = 0; k < 16; k++) { const b = [0.99, 0.95, 0.9, 0.9].map((a, i) => ({ v: (k >> i) & 1, a })); if (b[0].v && b[1].v && (b[2].v || b[3].v)) p += b.reduce((x, q) => x * (q.v ? q.a : 1 - q.a), 1); } return 100 * p; }, () => bomba(1500, 500, 300, 800, 300)],
  },
  ELE15968: {
    iniciante: [() => passos((k) => k * 550 >= 5500), () => { let k = 0; for (let m = 0; m < 1440; m += 15) k++; return k; }],
    mediano: [() => zero((p) => conta(30, () => p * 4.8 * 0.8) - 700, 0, 50), () => { let v = 45; for (let t = 25; t > 5; t--) v += 45 * 0.003; return v; }],
    dificil: [() => passos((k) => (k + 1) * 47.7 > 600), () => conta(1000, (i) => (i < 400 ? 25 : 0)) / 1000],
    desafio: [() => { let s = 0, a = 5000; for (let i = 0; i < 25; i++) { s += a; a -= a * 0.005; } return s; }, () => 100 * serie(5000 / 220 * 1000.4, 1000, 0.4).v / 220],
  },
  HID15964: {
    iniciante: [() => horasNR(95), () => 98 - 18],
    mediano: [() => conta(4, () => 1) / (250 * 2000 / 1e6), () => db(94 + 10 * log10(4 / 64))],
    dificil: [() => 100 * (2 / horasNR(95) + 3 / horasNR(90) + 3 / horasNR(85)), () => edo((_, [c]) => [-c * 0.5 / 200], [1], 3000, (_, [c]) => c <= 0.05).t],
    desafio: [() => zero((l) => 2 ** ((l - 85) / 5) - 2.125, 85, 100), () => 2000 * (1 - (1 - 0.1 * 0.05 * 0.02))],
  },
  EPR15963: {
    iniciante: [() => 480 / 6 / 8, () => 100 - 100 * 485 / 500],
    mediano: [() => 365 / (200 / (1200 / 365)), () => { const boas = 0.98 * (0.95 * (0.9 * 480)); return 100 * boas / 480; }],
    dificil: [() => { const z = zero((x) => 0.5 - integra((t) => exp(-t * t / 2) / sqrt(2 * PI), 0, x, 2000) - 0.05, 0, 4); return 12 * z; }, () => passos((k) => k * 440 >= 440 * 3.6)],
    desafio: [() => { let s = 0, p = 0.2; for (let k = 0; k < 400; k++) { s += k * p; p *= 0.8; } return s; }, () => menor((q) => -(5 * (integra((d) => Math.min(d, q), 0, 100, 1000) / 100) - 2 * q), 0, 100, 1000).x],
  },
  EPR15969: {
    iniciante: [() => 15000 - 15000 * 0.97, () => { let a = 2026; for (let i = 0; i < 5; i++) a++; return a; }],
    mediano: [() => conta(600, (i) => +(i % 25 === 0)), () => 6000 * 4 / 3],
    dificil: [() => { const s = 8400; return 100 * ((s / 40) / (s / 42) - 1); }, () => 50000 - 2500 - 15000],
    desafio: [() => Math.min(0.3 * 400e3, 0.3 * 100e3), () => { const r = sorteio(); let sim = 0, pos = 0; for (let i = 0; i < 1e6; i++) { const v = r() < 0.7; if (r() < (v ? 0.9 : 0.1)) { pos++; if (v) sim++; } } return 100 * sim / pos; }],
  },
};
