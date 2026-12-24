// Limites laterais: a regra de L'Hôpital dá o valor exato, e os números perto do ponto confirmam ou decidem sozinhos.
import { chama, compilar, derivada, mais, menos, num, sobre, trocar, vezes, type Letras, type N } from './calculo.ts';

export type Limite = { valor: number; exato: boolean } | 'oscila' | 'fora' | 'indeciso';

/** Limite de n quando x vai a `a` pela direita (1) ou pela esquerda (−1). Com `a` infinito o lado não conta. */
export function limite(n: N, x: string, a: number, lado: 1 | -1, e: Letras, f = (() => { const c = compilar(n), k = { ...e }; return (v: number) => { k[x] = v; return c(k); }; })()): Limite {
  // Três pontos por década, em posições sem regularidade: sen(π/x) não pode parecer constante.
  const xs = Array.from({ length: 9 }, (_, d) => [0.7316, 0.4142, 0.2237].map((j) => (Number.isFinite(a) ? a + lado * j * 10 ** -d * Math.max(1, Math.abs(a)) : Math.sign(a) * (2 / j) * 10 ** d))), ys = xs.map((g) => g.map(f)), todos = ys.flat();
  const decadas = ys.filter((g) => g.every((v) => !Number.isNaN(v)));
  if (decadas.length < 3) return 'fora';
  const infinito = (): number => {
    const ultimos = decadas.slice(-5).map((g) => g[2]); // o ponto mais próximo de cada década
    if (new Set(decadas.slice(-3).flat().map(Math.sign)).size > 1) return 0;
    const m = ultimos.map(Math.abs); if (m[m.length - 1] === Infinity) return Math.sign(ultimos[ultimos.length - 1]);
    const d = m.slice(1).map((v, i) => v - m[i]);
    return d.length > 2 && d.every((v, i) => v > 0 && (!i || v > 0.5 * d[i - 1])) ? Math.sign(ultimos[0]) : 0;
  };
  const sinal = (k: N) => { const c = compilar(k), z = { ...e }; for (const v of xs.flat().reverse()) { z[x] = v; const y = c(z); if (Number.isFinite(y) && y) return Math.sign(y); } return 1; };
  const L = simbolico(n, x, a, e, sinal, 0);
  if (L !== null && !Number.isNaN(L)) {
    if (Math.abs(L) === Infinity) { if (infinito() === Math.sign(L)) return { valor: L, exato: true }; } else {
      let seguidos = 0; // muito perto, a subtração perde algarismos: basta um trecho longo em cima do valor
      for (const y of todos) { seguidos = Math.abs(y - L) < 1e-3 * (1 + Math.abs(L)) ? seguidos + 1 : 0; if (seguidos >= 6) return { valor: Math.abs(L) < 1e-13 ? 0 : L, exato: true }; }
    }
  }
  const meio = (g: number[]) => (g[0] + g[1] + g[2]) / 3, vao = (g: number[]) => Math.max(...g) - Math.min(...g);
  let melhor = Infinity, valor = NaN;
  for (let i = 1; i < decadas.length; i++) { const s = vao(decadas[i]) + Math.abs(meio(decadas[i]) - meio(decadas[i - 1])); if (s < melhor) { melhor = s; valor = decadas[i][2]; } }
  if (melhor < 1e-5 * (1 + Math.abs(valor))) return { valor: Math.abs(valor) < 1e-5 ? 0 : Number(valor.toPrecision(6)), exato: false };
  const s = infinito(); if (s) return { valor: s * Infinity, exato: false };
  const fins = decadas.slice(-4), v = fins.map(vao);
  if (v[3] > 1e-3 && v[3] > v[2] / 2 && fins.every((g) => g.some((y) => y > 0) && g.some((y) => y < 0))) return 'oscila';
  return Math.min(...v) > 0.05 * Math.max(...v) && Math.max(...v) > 1e-3 ? 'oscila' : 'indeciso';
}

function simbolico(n: N, x: string, a: number, e: Letras, sinal: (n: N) => number, fundo: number): number | null {
  if (fundo > 7) return null;
  const de = (k: N, mais = 0) => simbolico(k, x, a, e, sinal, fundo + mais), v = compilar(n)({ ...e, [x]: a });
  if (Number.isFinite(v)) return v;
  if (!Number.isNaN(v)) return sinal(n) * Infinity;
  switch (n.k) {
    case '/': {
      const p = de(n.a), q = de(n.b); if (p === null || q === null) return null;
      if ((p === 0 && q === 0) || (Math.abs(p) === Infinity && Math.abs(q) === Infinity)) { const [da, db] = [derivada(n.a, x), derivada(n.b, x)]; return da && db ? de(sobre(da, db), 1) : null; }
      return q === 0 ? sinal(n) * Infinity : p / q;
    }
    case '*': {
      const p = de(n.a), q = de(n.b); if (p === null || q === null) return null;
      if (!Number.isNaN(p * q)) return p * q;
      return de(sobre(n.a, sobre(num(1), n.b)), 1) ?? de(sobre(n.b, sobre(num(1), n.a)), 1);
    }
    case '^': { const L = de(vezes(n.b, chama('ln', n.a)), 1); return L === null ? null : Math.exp(L); }
    case '+': case '-': {
      const p = de(n.a), q = de(n.b); if (p === null || q === null) return null;
      const s = n.k === '+' ? p + q : p - q; if (!Number.isNaN(s)) return s;
      // ∞ − ∞: vira uma fração só.
      const [pa, pb] = [n.a, n.b].map((k): [N, N] => (k.k === '/' ? [k.a, k.b] : [k, num(1)]));
      return n.a.k === '/' || n.b.k === '/' ? de(sobre((n.k === '+' ? mais : menos)(vezes(pa[0], pb[1]), vezes(pb[0], pa[1])), vezes(pa[1], pb[1])), 1) : null;
    }
    case 'f': { if (n.args.length !== 1) return null; const g = de(n.args[0]); return g === null ? null : compilar(trocar({ ...n, args: [{ k: 'v', nome: '§' }] }, { '§': num(g) }))({}); }
  }
  return null;
}
