// Espectro de um canal gravado: FFT com janela e, em sinal periódico, harmônicas medidas em períodos inteiros.
import type { Registro } from './registro.ts';

/** FFT de tamanho potência de 2, no lugar. */
export function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let m = 2; m <= n; m <<= 1) for (let k = 0; k < m / 2; k++) {
    const a = (-2 * Math.PI * k) / m, c = Math.cos(a), s = Math.sin(a);
    for (let i = k; i < n; i += m) { const j = i + m / 2, x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; }
  }
}
const N = 4096;
const amostras = (reg: Registro, c: number, a: number, b: number) => Float64Array.from({ length: N }, (_, i) => reg.valorEm(c, a + ((b - a) * i) / N) ?? 0);

/** Amplitude de pico em cada múltiplo de `df`, com janela de Hann. */
export function espectro(reg: Registro, c: number, a: number, b: number): { df: number; amp: Float64Array } {
  const re = amostras(reg, c, a, b), im = new Float64Array(N);
  for (let i = 0; i < N; i++) re[i] *= 1 - Math.cos((2 * Math.PI * i) / N);
  fft(re, im);
  return { df: 1 / (b - a), amp: Float64Array.from({ length: N / 2 }, (_, i) => (Math.hypot(re[i], im[i]) * (i ? 2 : 1)) / N) };
}

export interface Harmonicas { f: number; dc: number; /** Amplitudes de pico; a posição 0 é a fundamental. */ amp: number[]; dht: number }
export function harmonicas(reg: Registro, c: number, t0: number, t1: number): Harmonicas | null {
  const b = Math.min(t1, reg.fim), a = Math.max(t0, reg.comeco), f = reg.medir(c, a, b)?.freq;
  if (!f) return null;
  const per = Math.floor((b - a) * f + 1e-6);
  if (per < 1) return null;
  // Em períodos inteiros, a harmônica h cai exatamente na raia h·per.
  const re = amostras(reg, c, b - per / f, b), im = new Float64Array(N);
  fft(re, im);
  const m = (k: number) => (2 * Math.hypot(re[k], im[k])) / N, dc = re[0] / N, amp = Array.from({ length: Math.floor((N / 2 - 1) / per) }, (_, h) => m((h + 1) * per));
  return { f, dc, amp, dht: Math.sqrt(amp.slice(1).reduce((s, v) => s + v * v, 0)) / amp[0] };
}
/** Bessel J_k(x), pela integral de Bessel com a regra do trapézio, exata para integrando periódico. */
export function bessel(k: number, x: number) { const N = 64 + 4 * Math.ceil(Math.abs(x) + k); let s = 0; for (let i = 0; i < N; i++) { const t = (2 * Math.PI * i) / N; s += Math.cos(k * t - x * Math.sin(t)); } return s / N; }
