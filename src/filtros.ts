// Projeto de filtros: protótipo analógico, rede LC duplamente terminada, IIR por transformação bilinear e FIR por janela.
import { cx, modulo, polar, sobre, soma, menos, vezes, type Cx } from './analise.ts';
import { monta, type P } from './exemplos.ts';
import { raizes, type Fatores } from './polinomio.ts';
import type { Projeto } from './projeto.ts';

export type Faixa = 'baixas' | 'altas' | 'faixa' | 'rejeita';
export interface Pedido { faixa: Faixa; n: number; /** Ondulação em dB; 0 = Butterworth. */ ond: number; f1: number; f2: number; /** Amostragem, nos digitais. */ fs: number }
export class ErroFiltro extends Error {}

/** Polos do passa-baixas de corte 1 rad/s: −3 dB no Butterworth, fim da ondulação no Chebyshev. */
export function prototipo(n: number, ond: number): Cx[] {
  const a = ond ? Math.asinh(1 / Math.sqrt(10 ** (ond / 10) - 1)) / n : 0;
  return Array.from({ length: n }, (_, k) => {
    const t = (Math.PI * (2 * k + 1)) / (2 * n), re = -Math.sin(t), im = Math.cos(t), s = 2 * k + 1 === n;
    return ond ? cx(re * Math.sinh(a), s ? 0 : im * Math.cosh(a)) : cx(re, s ? 0 : im);
  });
}

/** f1 e f2 em rad/s. No Chebyshev de ordem par o ganho em 0 Hz fica no fundo da ondulação. */
function analogicoW(p: Pedido, w1: number, w2: number): Fatores {
  const ps = prototipo(p.n, p.ond), w0 = Math.sqrt(w1 * w2), B = w2 - w1, zero = Array.from({ length: p.n }, () => cx(0));
  const par = (b: Cx) => { const d = soma(vezes(b, b), cx(-4 * w0 * w0)), m = Math.sqrt(modulo(d)), r = polar(m, Math.atan2(d.im, d.re) / 2); return [soma(b, r), menos(b, r)].map((x) => cx(x.re / 2, x.im / 2)); };
  const polos = p.faixa === 'baixas' ? ps.map((q) => cx(q.re * w1, q.im * w1)) : p.faixa === 'altas' ? ps.map((q) => sobre(cx(w1), q)) : ps.flatMap((q) => par(p.faixa === 'faixa' ? cx(q.re * B, q.im * B) : sobre(cx(B), q)));
  const zeros = p.faixa === 'baixas' ? [] : p.faixa === 'rejeita' ? zero.flatMap(() => [cx(0, w0), cx(0, -w0)]) : zero;
  const f = { ganho: 1, zeros, polos }, ref = p.faixa === 'baixas' || p.faixa === 'rejeita' ? cx(0) : p.faixa === 'faixa' ? cx(0, w0) : null;
  const alvo = p.ond && p.n % 2 === 0 ? 10 ** (-p.ond / 20) : 1;
  return { ...f, ganho: ref ? alvo / modulo(emS(f, ref)) : alvo };
}
export const emS = (f: Fatores, s: Cx): Cx => { let r = cx(f.ganho); for (let i = 0; i < f.polos.length; i++) { r = sobre(r, menos(s, f.polos[i])); if (i < f.zeros.length) r = vezes(r, menos(s, f.zeros[i])); } return r; };
/** Resposta em frequência de um filtro digital. */
export const emZ = (f: Fatores, freq: number, fs: number) => emS(f, polar(1, (2 * Math.PI * freq) / fs));

function conferir(p: Pedido, digital: boolean) {
  const dois = p.faixa === 'faixa' || p.faixa === 'rejeita';
  if (!Number.isInteger(p.n) || p.n < 1 || p.n > 10) throw new ErroFiltro('A ordem vai de 1 a 10.');
  if (!(p.f1 > 0) || (dois && !(p.f2 > p.f1))) throw new ErroFiltro(dois ? 'As frequências de corte precisam ser positivas, com a segunda maior que a primeira.' : 'A frequência de corte precisa ser positiva.');
  if (digital && !((dois ? p.f2 : p.f1) < p.fs / 2)) throw new ErroFiltro('O corte precisa ficar abaixo da metade da frequência de amostragem (Nyquist).');
}
export function analogico(p: Pedido): Fatores { conferir(p, false); return analogicoW(p, 2 * Math.PI * p.f1, 2 * Math.PI * p.f2); }

/** Bilinear com os cortes corrigidos antes (pré-distorção), para caírem no lugar certo. */
export function iir(p: Pedido): Fatores {
  conferir(p, true);
  const k = 2 * p.fs, w = (f: number) => k * Math.tan((Math.PI * f) / p.fs), a = analogicoW(p, w(p.f1), w(Math.min(p.f2, p.fs * 0.499999))), z = (s: Cx) => sobre(soma(cx(k), s), menos(cx(k), s));
  const f = { ganho: 1, polos: a.polos.map(z), zeros: [...a.zeros.map(z), ...Array.from({ length: a.polos.length - a.zeros.length }, () => cx(-1))] };
  // Um ponto qualquer fora dos polos iguala o ganho: s = k·(z − 1)/(z + 1).
  const zt = cx(3), s = cx(k * 0.5);
  return { ...f, ganho: sobre(emS(a, s), emS(f, zt)).re };
}

export interface Secao { b: [number, number, number]; a: [number, number] }
/** Seções de 2ª ordem: em ordem alta, os coeficientes inteiros perdem precisão em float. */
export function secoes(f: Fatores): Secao[] {
  const pares = (rs: Cx[]) => { const c = rs.filter((r) => r.im > 0).map((r) => [-2 * r.re, r.re * r.re + r.im * r.im]), re = rs.filter((r) => !r.im).map((r) => r.re).sort((x, y) => x - y), s: number[][] = []; for (let i = 0; i < re.length; i += 2) s.push(i + 1 < re.length ? [-(re[i] + re[i + 1]), re[i] * re[i + 1]] : [-re[i], 0]); return [...c, ...s]; };
  const ps = pares(f.polos), zs = pares(f.zeros);
  return ps.map((a, i) => { const z = zs[i] ?? [0, 0], k = Math.abs(f.ganho) ** (1 / ps.length) * (i ? 1 : Math.sign(f.ganho)); return { b: [k, k * z[0], k * z[1]], a: a as [number, number] }; });
}

export const JANELAS: Record<string, (x: number) => number> = {
  Retangular: () => 1,
  Hann: (x) => 0.5 - 0.5 * Math.cos(2 * Math.PI * x),
  Hamming: (x) => 0.54 - 0.46 * Math.cos(2 * Math.PI * x),
  Blackman: (x) => 0.42 - 0.5 * Math.cos(2 * Math.PI * x) + 0.08 * Math.cos(4 * Math.PI * x),
};
/** Coeficientes do FIR de fase linear: resposta ideal cortada pela janela. O ganho no corte é −6 dB. */
export function fir(p: Pedido, janela: string): number[] {
  if (!Number.isInteger(p.n) || p.n < 3 || p.n > 201 || p.n % 2 === 0) throw new ErroFiltro('O FIR precisa de um número ímpar de coeficientes, de 3 a 201.');
  conferir({ ...p, n: 1 }, true);
  const M = (p.n - 1) / 2, pb = (f: number, k: number) => (k ? Math.sin((2 * Math.PI * f * k) / p.fs) / (Math.PI * k) : (2 * f) / p.fs), d = (k: number) => (k ? 0 : 1);
  const h = Array.from({ length: p.n }, (_, i) => { const k = i - M; return JANELAS[janela](i / (p.n - 1)) * (p.faixa === 'baixas' ? pb(p.f1, k) : p.faixa === 'altas' ? d(k) - pb(p.f1, k) : p.faixa === 'faixa' ? pb(p.f2, k) - pb(p.f1, k) : d(k) - pb(p.f2, k) + pb(p.f1, k)); });
  const ref = p.faixa === 'altas' ? p.fs / 2 : p.faixa === 'faixa' ? (p.f1 + p.f2) / 2 : 0, g = modulo(emFir(h, ref, p.fs));
  return h.map((x) => (Math.abs(x) < 1e-12 ? 0 : x / g));
}
export const emFir = (h: number[], f: number, fs: number): Cx => h.reduce((s, c, n) => soma(s, polar(c, (-2 * Math.PI * f * n) / fs)), cx(0));

/** Valores normalizados da escada LC com terminações iguais. */
export function escada(n: number, ond: number): number[] {
  if (!ond) return Array.from({ length: n }, (_, k) => 2 * Math.sin((Math.PI * (2 * k + 1)) / (2 * n)));
  if (n % 2 === 0) throw new ErroFiltro('Com terminações iguais, a escada Chebyshev só existe para ordem ímpar.');
  const beta = Math.asinh(1 / Math.sqrt(10 ** (ond / 10) - 1)) * 2, y = Math.sinh(beta / (2 * n)), a = (k: number) => Math.sin((Math.PI * (2 * k - 1)) / (2 * n)), b = (k: number) => y * y + Math.sin((Math.PI * k) / n) ** 2, g = [(2 * a(1)) / y];
  for (let k = 2; k <= n; k++) g.push((4 * a(k - 1) * a(k)) / (b(k - 1) * g[k - 2]));
  return g;
}

/** Circuito da escada, pronto para o Bode: gerador, resistor da fonte, rede LC e carga com o canal. */
export function circuitoLC(p: Pedido, R: number): Projeto {
  conferir(p, false);
  const g = escada(p.n, p.ond), w1 = 2 * Math.PI * p.f1, w2 = 2 * Math.PI * p.f2, B = w2 - w1, q = w1 * w2, { faixa } = p, yb = faixa === 'rejeita' ? 180 : 100;
  const pecas: P[] = [['gerador', 0, 60, 1, { amp: 1, f: faixa === 'baixas' ? p.f1 / 2 : faixa === 'altas' ? p.f1 * 2 : Math.sqrt(p.f1 * p.f2) }], ['terra', 0, yb + 40], ['resistor', 160, 20, 0, { r: R }]], fios = ['terra1.terra gerador1.−'], n = { indutor: 0, capacitor: 0 };
  let x = 260, alto = 'resistor1.b', baixo = 'gerador1.−', xb = 0;
  const poe = (tipo: 'indutor' | 'capacitor', px: number, py: number, rot: number, v: number) => { pecas.push([tipo, px, py, rot, tipo === 'indutor' ? { l: v } : { c: v }]); return `${tipo}${++n[tipo]}`; };
  const base = (pino: string, px: number) => { fios.push(`${baixo} ${pino}${xb === 0 && yb !== 100 ? ` 0,${yb}` : ''}`); baixo = pino; xb = px; };
  g.forEach((k, i) => {
    if (i % 2 === 0) { // em paralelo com a carga
      if (faixa === 'baixas' || faixa === 'altas') { const e = faixa === 'baixas' ? poe('capacitor', x, 60, 1, k / (R * w1)) : poe('indutor', x, 60, 1, R / (k * w1)); fios.push(`${alto} ${e}.a`); alto = `${e}.a`; base(`${e}.b`, x); x += 160; return; }
      const C = faixa === 'faixa' ? k / (R * B) : (k * B) / (q * R), L = 1 / (q * C), c = poe('capacitor', x, 60, 1, C);
      fios.push(`${alto} ${c}.a`); alto = `${c}.a`;
      if (faixa === 'faixa') { base(`${c}.b`, x); x += 160; const l = poe('indutor', x, 60, 1, L); fios.push(`${alto} ${l}.a`); alto = `${l}.a`; base(`${l}.b`, x); } else { const l = poe('indutor', x, 140, 1, L); fios.push(`${c}.b ${l}.a`); base(`${l}.b`, x); }
      x += 160;
    } else { // em série
      const L = faixa === 'baixas' ? (k * R) / w1 : faixa === 'faixa' ? (k * R) / B : (k * B * R) / q, C = faixa === 'altas' ? 1 / (k * R * w1) : 1 / (q * L);
      const e = faixa === 'altas' ? poe('capacitor', x, 20, 0, C) : poe('indutor', x, 20, 0, L);
      fios.push(`${alto} ${e}.a`); alto = `${e}.b`;
      if (faixa === 'faixa') { x += 120; const c = poe('capacitor', x, 20, 0, C); fios.push(`${alto} ${c}.a`); alto = `${c}.b`; }
      if (faixa === 'rejeita') { const c = poe('capacitor', x, -60, 0, C); fios.push(`${c}.a ${e}.a`, `${c}.b ${e}.b`); }
      x += 100;
    }
  });
  pecas.push(['resistor', x, 60, 1, { r: R }], ['canal', x + 140, 60, 1]);
  fios.push('gerador1.+ resistor1.a', `${alto} resistor2.a`, `${baixo} resistor2.b${yb !== 100 ? ` ${x},${yb}` : ''}`, 'resistor2.a canal1.+', 'resistor2.b canal1.−');
  return monta(`Filtro LC de ordem ${p.n}`, pecas, fios, { osc: { base: escala(1 / (faixa === 'baixas' ? p.f1 / 2 : p.f1) / 3) } });
}
const BASES = [1e-5, 2e-5, 5e-5, 1e-4, 2e-4, 5e-4, 1e-3, 2e-3, 5e-3, 1e-2, 2e-2, 5e-2, 0.1, 0.2, 0.5, 1];
const escala = (t: number) => BASES.find((b) => b >= t) ?? 1;

/** Sketch que filtra A0 e devolve pelo PWM do pino 9. */
export function sketch(p: Pedido, h: number[] | Secao[]): string {
  const n = (x: number) => { const t = Number(x.toPrecision(8)).toString(); return /[.e]/.test(t) ? t : `${t}.0`; }, us = Math.round(1e6 / p.fs);
  const topo = `// Filtro digital: lê A0 a ${p.fs} Hz e devolve no pino 9 por PWM.\n// Se o laço não couber no período, o LED 13 acende: baixe a amostragem ou a ordem.\n`;
  const filtro = typeof h[0] === 'number'
    ? `const int N = ${h.length};\nconst float H[N] = {${(h as number[]).map((c, i) => `${i && i % 6 === 0 ? '\n  ' : ''}${n(c)}`).join(', ')}};\nfloat linha[N];\nint topo = 0;\n\nfloat filtrar(float x) {\n  linha[topo] = x;\n  float y = 0;\n  int k = topo;\n  for (int i = 0; i < N; i++) {\n    y += H[i] * linha[k];\n    if (--k < 0) k = N - 1;\n  }\n  if (++topo == N) topo = 0;\n  return y;\n}\n`
    : `// Cada linha é uma seção de 2ª ordem: b0, b1, b2, a1, a2\nconst int N = ${h.length};\nconst float S[N][5] = {\n${(h as Secao[]).map((s) => `  {${[...s.b, ...s.a].map(n).join(', ')}}`).join(',\n')}\n};\nfloat m1[N], m2[N];\n\nfloat filtrar(float x) {\n  for (int i = 0; i < N; i++) {\n    float y = S[i][0] * x + m1[i];\n    m1[i] = S[i][1] * x - S[i][3] * y + m2[i];\n    m2[i] = S[i][2] * x - S[i][4] * y;\n    x = y;\n  }\n  return x;\n}\n`;
  const meio = p.faixa === 'baixas' || p.faixa === 'rejeita' ? ' + 0.5' : ' + 128';
  return `${topo}${filtro}
unsigned long proxima;

void setup() {
  pinMode(9, OUTPUT);
  pinMode(13, OUTPUT);
  TCCR1B = (TCCR1B & 0b11111000) | 1;  // PWM do pino 9 em 31 kHz
  proxima = micros();
}

void loop() {
  if ((long)(micros() - proxima) < 0) return;
  proxima += ${us};
  float y = filtrar(analogRead(A0)) / 4.0${meio};
  analogWrite(9, constrain(y, 0, 255));
  if ((long)(micros() - proxima) > 0) digitalWrite(13, HIGH);
}
`;
}
export function projetoSketch(p: Pedido, h: number[] | Secao[]): Projeto {
  const f = p.faixa === 'baixas' ? p.f1 / 2 : p.faixa === 'altas' ? Math.min(p.f1 * 1.5, (p.f1 + p.fs / 2) / 2) : Math.sqrt(p.f1 * p.f2);
  return noUno('Filtro digital no Uno', { amp: 2, dc: 2.5, f }, sketch(p, h), escala(1 / f / 3));
}
/** Uno que lê o gerador em A0 e devolve pelo PWM do pino 9, com um RC que tira a portadora. */
export function noUno(nome: string, gerador: Record<string, number | string>, codigo: string, base: number): Projeto {
  return monta(nome, [['uno', 0, 0], ['gerador', 40, 200, 1, gerador], ['resistor', 60, -180, 0, { r: 1000 }], ['capacitor', 200, -140, 1, { c: 1e-7 }], ['canal', 320, -140, 1], ['canal', -160, 200, 1]],
    ['uno1.A0 gerador1.+', 'gerador1.− uno1.GND2 -20,240', 'uno1.9 resistor1.a -40,-180', 'resistor1.b capacitor1.a', 'capacitor1.b uno1.GND2 200,140 -20,140', 'canal1.+ capacitor1.a', 'canal1.− capacitor1.b', 'canal2.+ gerador1.+', 'canal2.− gerador1.−'], { codigo, osc: { base } });
}
/** Zeros do FIR, para o plano z. */
export const zerosFir = (h: number[]): Fatores => { const u = h.findIndex((x) => Math.abs(x) > 1e-12), c = h.slice(u, h.length - u); return { ganho: c[0], zeros: raizes(c), polos: Array.from({ length: c.length - 1 }, () => cx(0)) }; };
