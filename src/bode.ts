// Resposta em frequência: escolhe a faixa, amostra e acha pico e cortes de -3 dB.
import { modulo, sobre, type Cx } from './analise.ts';

export interface PontoBode { f: number; db: number; fase: number }
export interface Bode { de: number; ate: number; pontos: PontoBode[]; pico: PontoBode; cortes: number[] }

export const dB = (h: Cx) => 20 * Math.log10(Math.max(modulo(h), 1e-15));
const graus = (h: Cx) => (Math.atan2(h.im, h.re) * 180) / Math.PI;

/** Década antes da primeira curva do gráfico até a década depois da última. */
export function faixaAutomatica(H: (f: number) => Cx): [number, number] {
  const fs = Array.from({ length: 133 }, (_, i) => 10 ** (-2 + i / 12)), hs = fs.map(H), quina: number[] = [];
  // Num diagrama de Bode só há novidade onde a inclinação muda.
  const inclina = hs.slice(1).map((h, i) => { const r = sobre(h, hs[i]); return [Math.log(modulo(r)), Math.atan2(r.im, r.re)]; });
  for (let i = 1; i < inclina.length; i++) if (Math.hypot(inclina[i][0] - inclina[i - 1][0], inclina[i][1] - inclina[i - 1][1]) > 0.01) quina.push(fs[i]);
  if (!quina.length) return [1, 1e6];
  return [10 ** Math.floor(Math.log10(quina[0]) - 0.3), 10 ** Math.ceil(Math.log10(quina.at(-1)!) + 0.3)];
}

export function bode(H: (f: number) => Cx, de: number, ate: number): Bode {
  const N = 400, fs = Array.from({ length: N + 1 }, (_, i) => de * (ate / de) ** (i / N)), g = (f: number) => dB(H(f));
  const ds = fs.map(g), extra: number[] = [];
  // Pico ou vale estreito cai entre duas amostras: refina cada extremo local.
  for (let i = 1; i < N; i++) {
    const s = ds[i] > ds[i - 1] && ds[i] >= ds[i + 1] ? 1 : ds[i] < ds[i - 1] && ds[i] <= ds[i + 1] ? -1 : 0;
    if (!s) continue;
    let a = Math.log(fs[i - 1]), b = Math.log(fs[i + 1]);
    for (let k = 0; k < 60; k++) { const m = (b - a) / 3; if (s * g(Math.exp(a + m)) < s * g(Math.exp(b - m))) a += m; else b -= m; }
    extra.push(Math.exp((a + b) / 2));
  }
  let ant = NaN;
  const pontos = [...fs, ...extra].sort((a, b) => a - b).map((f) => {
    const h = H(f);
    let fase = graus(h);
    if (!Number.isNaN(ant)) fase += 360 * Math.round((ant - fase) / 360);
    ant = fase;
    return { f, db: dB(h), fase };
  });
  const pico = pontos.reduce((a, b) => (b.db > a.db + 1e-9 ? b : a)), alvo = pico.db - 10 * Math.log10(2), cortes: number[] = [];
  for (let i = 1; i < pontos.length; i++) {
    const sobe = pontos[i].db > alvo;
    if (sobe === pontos[i - 1].db > alvo) continue;
    let a = pontos[i - 1].f, b = pontos[i].f;
    for (let k = 0; k < 60; k++) { const m = Math.sqrt(a * b); if (g(m) > alvo === sobe) b = m; else a = m; }
    cortes.push(Math.sqrt(a * b));
  }
  return { de, ate, pontos, pico, cortes };
}
