// Polinômios e funções racionais em s ou z: raízes, expressão digitada, frações parciais.
import { cx, menos, modulo, sobre, soma, vezes, type Cx } from './analise.ts';

/** Coeficientes do grau mais alto para o mais baixo. */
export type Pol = number[];
export interface Racional { num: Pol; den: Pol }
export interface Fatores { ganho: number; zeros: Cx[]; polos: Cx[] }

export class ErroPolinomio extends Error {}

export const limpo = (p: Pol): Pol => { const i = p.findIndex((c) => c !== 0); return i < 0 ? [0] : p.slice(i); };
export const mult = (a: Pol, b: Pol): Pol => { const r = Array(a.length + b.length - 1).fill(0); a.forEach((x, i) => b.forEach((y, j) => { r[i + j] += x * y; })); return r; };
export const mais = (a: Pol, b: Pol, k = 1): Pol => { const n = Math.max(a.length, b.length); return limpo(Array.from({ length: n }, (_, i) => { const x = a[i - n + a.length] ?? 0, y = k * (b[i - n + b.length] ?? 0), t = x + y; return Math.abs(t) < 1e-14 * Math.abs(x) ? 0 : t; })); };
export const avaliar = (p: Pol, s: Cx): Cx => p.reduce((r, c) => cx(r.re * s.re - r.im * s.im + c, r.re * s.im + r.im * s.re), cx(0));
export const derivar = (p: Pol): Pol => (p.length > 1 ? p.slice(0, -1).map((c, i) => c * (p.length - 1 - i)) : [0]);
export const valer = (h: Racional, s: Cx) => sobre(avaliar(h.num, s), avaliar(h.den, s));

/** Polinômio mônico real com essas raízes; os pares conjugados precisam estar na lista. */
export const deRaizes = (rs: Cx[]): Pol => rs.filter((r) => r.im >= 0).reduce<Pol>((p, r) => mult(p, r.im ? [1, -2 * r.re, r.re * r.re + r.im * r.im] : [1, -r.re]), [1]);

/**
 * Raízes de D(s), dada só D'(s)/D(s). A média de s·D'/D em uma volta conta as raízes lá dentro,
 * o que põe o chute no raio certo mesmo com polos de 1 a 10^12; daí segue Aberth-Ehrlich.
 */
export function raizesDe(dlog: (s: Cx) => Cx | null, grau?: number): Cx[] {
  const ANG = 8, dentro = (r: number) => { let t = 0; for (let k = 0; k < ANG; k++) { const a = (Math.PI * (k + 0.5)) / ANG, s = cx(r * Math.cos(a), r * Math.sin(a)), d = dlog(s); if (d) t += vezes(s, d).re; } return t / ANG; };
  const rs: Cx[] = [], n = grau ?? Math.round(dentro(1e14));
  let r0 = 1e-3;
  const zero = Math.min(n, Math.max(0, Math.round(dentro(r0)))); // raízes na origem
  for (let e = -3 + 1 / 3; e < 14.4 && rs.length + zero < n; e += 1 / 3) {
    const r = 10 ** e, tem = Math.min(n, Math.round(dentro(r))) - zero - rs.length, m = Math.sqrt(r0 * r);
    for (let k = 0; k < tem; k++) { const a = 2 * Math.PI * (k + 0.37) / tem + e; rs.push(cx(m * Math.cos(a), m * Math.sin(a))); }
    r0 = r;
  }
  while (rs.length + zero < n) rs.push(cx(-r0, rs.length));
  for (let volta = 0, move = 1; volta < 300 && move > 1e-14; volta++) {
    move = 0;
    for (let k = 0; k < rs.length; k++) {
      const s = rs[k], d = dlog(s);
      if (!d) continue; // caiu em cima da raiz
      let q = zero ? menos(d, sobre(cx(zero), s)) : d;
      rs.forEach((o, j) => { if (j !== k) { const x = menos(s, o); q = menos(q, sobre(cx(1), modulo(x) ? x : cx(1e-9 * modulo(s), 1e-9 * modulo(s)))); } });
      const passo = sobre(cx(1), q);
      if (!Number.isFinite(passo.re) || !Number.isFinite(passo.im)) continue;
      const f = Math.min(1, (3 * modulo(s)) / modulo(passo)); // evita um salto para muito longe
      rs[k] = menos(s, cx(passo.re * f, passo.im * f));
      move = Math.max(move, modulo(passo) / modulo(rs[k]));
    }
  }
  return arrumar([...Array.from({ length: zero }, () => cx(0)), ...rs]);
}

/** Junta as raízes repetidas, que saem espalhadas em volta do valor certo, e emparelha as conjugadas. */
function arrumar(rs: Cx[]): Cx[] {
  const falta = [...rs], r: Cx[] = [];
  while (falta.length) {
    const s = falta.shift()!, grupo = [s];
    for (let i = falta.length - 1; i >= 0; i--) if (modulo(menos(falta[i], s)) <= 1e-3 * modulo(s) && modulo(s)) grupo.push(...falta.splice(i, 1));
    const m = grupo.reduce(soma, cx(0)), c = cx(m.re / grupo.length, m.im / grupo.length), a = modulo(c);
    if (Math.abs(c.im) < (grupo.length > 1 ? 1e-3 : 1e-6) * a) c.im = 0;
    if (Math.abs(c.re) < 1e-9 * a) c.re = 0;
    if (c.im >= 0) for (const _ of grupo) r.push(...(c.im ? [{ ...c }, cx(c.re, -c.im)] : [{ ...c }]));
  }
  // Um par contado só pela metade de baixo se perderia: confere a quantidade.
  if (r.length !== rs.length) throw new ErroPolinomio('Não consegui separar as raízes com precisão.');
  return r.sort((a, b) => modulo(a) - modulo(b) || b.im - a.im);
}

export function raizes(p: Pol): Cx[] {
  const q = limpo(p), d = derivar(q);
  if (q.length < 2) return [];
  if (q.length === 2) return [cx(-q[1] / q[0] || 0)];
  if (q.length === 3) {
    const [a, b, c] = q, D = b * b - 4 * a * c;
    if (D < 0) return arrumar([cx(-b / 2 / a, Math.sqrt(-D) / 2 / Math.abs(a)), cx(-b / 2 / a, -Math.sqrt(-D) / 2 / Math.abs(a))]);
    const t = -(b + (b < 0 ? -1 : 1) * Math.sqrt(D)) / 2; // sem subtrair números quase iguais
    return [t / a, t ? c / t : 0].map((x) => cx(x || 0)).sort((x, y) => Math.abs(x.re) - Math.abs(y.re));
  }
  return raizesDe((s) => { const v = avaliar(q, s); return modulo(v) ? sobre(avaliar(d, s), v) : null; }, q.length - 1);
}
export const fatorar = (h: Racional): Fatores => ({ ganho: limpo(h.num)[0] / limpo(h.den)[0], zeros: raizes(h.num), polos: raizes(h.den) });
export const juntar = (f: Fatores): Racional => ({ num: deRaizes(f.zeros).map((c) => c * f.ganho), den: deRaizes(f.polos) });

/** Lê uma função racional: 10/(s^2+2s+10), 5(s+1)/(s(s+2)), 1/(1+1e-3s). Números com vírgula ou ponto. */
export function lerRacional(texto: string, v = 's'): Racional {
  const t = texto.replace(/\s+/g, '').replace(/^[HG]\([sz]\)=/i, '').replace(/,/g, '.').replace(/[·×]/g, '*').replace(/−/g, '-').replace(/²/g, '^2').replace(/³/g, '^3').replace(new RegExp(v, 'gi'), v);
  let p = 0;
  const erro = () => new ErroPolinomio(p < t.length ? `Não esperava "${t[p]}" na posição ${p + 1}.` : 'A expressão terminou antes da hora.');
  const vz = (a: Racional, b: Racional): Racional => ({ num: mult(a.num, b.num), den: mult(a.den, b.den) });
  const inv = (a: Racional): Racional => { if (!limpo(a.num)[0]) throw new ErroPolinomio('Há uma divisão por zero.'); return { num: a.den, den: a.num }; };
  const sm = (a: Racional, b: Racional, k: number): Racional => (String(a.den) === String(b.den) ? { num: mais(a.num, b.num, k), den: a.den } : { num: mais(mult(a.num, b.den), mult(b.num, a.den), k), den: mult(a.den, b.den) });
  const somar = (): Racional => { let a = termo(); while (t[p] === '+' || t[p] === '-') { const k = t[p++] === '-' ? -1 : 1; a = sm(a, termo(), k); } return a; };
  const termo = (): Racional => {
    let a = pot();
    for (;;) {
      if (t[p] === '*') { p++; a = vz(a, pot()); } else if (t[p] === '/') { p++; a = vz(a, inv(junto())); } else if (t[p] === '(' || t[p] === v || /[\d.]/.test(t[p] ?? '')) a = vz(a, pot()); else return a;
    }
  };
  // Em 1/2s o divisor é 2s, como se escreve à mão.
  const junto = (): Racional => { let a = pot(); while (t[p] === '(' || t[p] === v) a = vz(a, pot()); return a; };
  const pot = (): Racional => {
    if (t[p] === '-') { p++; const a = pot(); return { num: a.num.map((c) => -c), den: a.den }; }
    if (t[p] === '+') { p++; return pot(); }
    let a: Racional;
    const m = /^(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/i.exec(t.slice(p));
    if (m) { p += m[0].length; a = { num: [Number(m[0])], den: [1] }; }
    else if (t[p] === v) { p++; a = { num: [1, 0], den: [1] }; }
    else if (t[p] === '(') { p++; a = somar(); if (t[p] !== ')') throw p < t.length ? erro() : new ErroPolinomio('Falta fechar um parêntese.'); p++; }
    else throw erro();
    if (t[p] === '^') {
      const e = /^\^(?:\((-?\d+)\)|(-?\d+))(?![\d.])/.exec(t.slice(p)), g = Number(e?.[1] ?? e?.[2]);
      if (!e || Math.abs(g) > 12) throw new ErroPolinomio('O expoente precisa ser um número inteiro de até 12.');
      p += e[0].length;
      const base = g < 0 ? inv(a) : a;
      a = { num: [1], den: [1] };
      for (let k = Math.abs(g); k--;) a = vz(a, base);
    }
    return a;
  };
  if (!t) throw new ErroPolinomio(`Escreva uma função de ${v}, como 10/(${v}^2+2${v}+10).`);
  const h = somar();
  if (p < t.length) throw erro();
  const r = { num: limpo(h.num), den: limpo(h.den) };
  if (r.num.length > 13 || r.den.length > 13) throw new ErroPolinomio('Até grau 12.');
  if (!r.den[0]) throw new ErroPolinomio('O denominador é zero.');
  // Além disto as contas estouram, e um gráfico de escala infinita prende a tela.
  if (![...r.num, ...r.den].every((k) => k === 0 || (Math.abs(k) > 1e-150 && Math.abs(k) < 1e150))) throw new ErroPolinomio('Há um número grande ou pequeno demais.');
  return r;
}

/** Resposta no tempo de H(s)·X(s) por frações parciais: soma de resíduo·e^(polo·t). */
export function resposta(f: Fatores, entrada: 'impulso' | 'degrau'): { v: (t: number) => number; termos: { polo: Cx; r: Cx }[]; direto: number; repetido: boolean } {
  let polos = [...f.polos, ...(entrada === 'degrau' ? [cx(0)] : [])], repetido = false;
  if (f.zeros.length > polos.length) throw new ErroPolinomio('Com mais zeros do que polos a resposta tem impulsos derivados: não há como traçar.');
  // shortcut: polo repetido é separado em 1e-4 do valor, erro de uns 1e-7 no gráfico; trocar por t^k·e^(pt) se a expressão for mostrada.
  const usados: Cx[] = [], esc = Math.max(1e-9, ...polos.map(modulo));
  polos = polos.map((p) => { const n = usados.filter((q) => modulo(menos(p, q)) < 1e-6 * (modulo(p) || esc)).length; usados.push(p); if (!n) return p; repetido = true; const k = n * 1e-4 * (modulo(p) || esc); return cx(p.re - k, p.im); });
  const direto = f.zeros.length === polos.length ? f.ganho : 0;
  const termos = polos.map((p, i) => ({ polo: p, r: polos.reduce((r, q, j) => (j === i ? r : sobre(r, menos(p, q))), f.zeros.reduce((r, z) => vezes(r, menos(p, z)), cx(f.ganho))) }));
  return { termos, direto, repetido, v: (t) => termos.reduce((x, { polo, r }) => { const e = Math.exp(polo.re * t); return x + e * (r.re * Math.cos(polo.im * t) - r.im * Math.sin(polo.im * t)); }, 0) };
}

/** Tempo que mostra a resposta inteira sem achatar as oscilações. */
export function horizonte(ps: Cx[]): number {
  const esc = Math.max(...ps.map(modulo), 0), vivos = ps.filter((p) => modulo(p) > 1e-9 * esc), res = vivos.map((p) => Math.abs(p.re)).filter((x) => x > 1e-6 * esc);
  if (!vivos.length) return 5;
  const lento = 6 / (res.length ? Math.min(...res) : 1e-30), osc = Math.min(...vivos.filter((p) => p.im).map((p) => (2 * Math.PI) / Math.abs(p.im)), Infinity);
  return Math.min(lento, 20 * osc);
}

/** s² + 2 s + 10, com vírgula decimal. */
export function escreverPol(p: Pol, v = 's', digitos = 4): string {
  const g = p.length - 1, sob = (n: number) => (n === 0 ? '' : n === 1 ? v : `${v}^{${n}}`);
  const t = p.map((c, i) => ({ c, g: g - i })).filter(({ c }) => c !== 0).map(({ c, g }, i) => {
    const a = numero(Math.abs(c), digitos), corpo = g && a === '1' ? sob(g) : `${a}${g ? ` ${sob(g)}` : ''}`;
    return `${i ? (c < 0 ? ' − ' : ' + ') : c < 0 ? '−' : ''}${corpo}`;
  });
  return t.join('') || '0';
}
export function numero(x: number, d = 4): string {
  if (x === 0) return '0';
  const a = Math.abs(x);
  if (a >= 1e5 || a < 1e-3) { const [m, e] = x.toExponential(d - 1).split('e'); return `${String(Number(m)).replace('.', ',').replace('-', '−')} · 10^{${Number(e)}}`.replace('^{-', '^{−').replace(/^1 · /, ''); }
  return String(Number(x.toPrecision(d))).replace('.', ',').replace('-', '−');
}
