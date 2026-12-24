// Integral com fórmula: tenta as técnicas de Cálculo I e só devolve o que, derivado, volta à função de partida.
import { chama, compilar, derivada, elevado, letra, letras, mais, menos, num, sobre, trocar, vezes, type Letras, type N } from './calculo.ts';
import { limpo, mult, raizes, type Pol } from './polinomio.ts';

type Fator = { b: N; e: N };
type Produto = { c: N; fs: Fator[] };
const chave = (n: N) => JSON.stringify(n);
const val = (n: N) => compilar(n)({});
const fixo = (n: N) => letras(n).size === 0;
const ehNum = (n: N, v: number) => fixo(n) && val(n) === v;
const inteiro = (n: N): number | null => { if (!fixo(n)) return null; const v = val(n); return Number.isInteger(v) ? v : null; };
const oposto = (n: N) => arruma(vezes(num(-1), n));
const quadrado = (n: N) => elevado(n, num(2));
const raiz = (n: N) => { if (fixo(n)) return arruma(chama('raiz', n)); return n.k === '^' && inteiro(n.b) === 2 ? n.a : chama('raiz', n); };
const ln = (n: N) => chama('ln', chama('abs', n));

/** Um número como fração, ou como fração vezes raiz; null se não for nada disso. */
function comoFracao(v: number): N | null {
  const s = v < 0 ? -1 : 1, a = Math.abs(v), perto = (x: number) => Math.abs(x - Math.round(x)) < 1e-9 * Math.max(1, x);
  if (!Number.isFinite(v) || a > 1e7) return null;
  if (a < 1e-12) return num(0);
  for (let q = 1; q <= 360; q++) if (perto(a * q) && Math.round(a * q)) return sobre(num(s * Math.round(a * q)), num(q));
  for (let q = 1; q <= 24; q++) if (perto((a * q) ** 2)) { let r = Math.round((a * q) ** 2), k = 1; for (let d = Math.floor(Math.sqrt(r)); d > 1; d--) if (r % (d * d) === 0) { r /= d * d; k = d; break; } return sobre(vezes(num(s * k), chama('raiz', num(r))), num(q)); }
  return null;
}
const arruma = (n: N): N => (fixo(n) ? comoFracao(val(n)) ?? n : n);
const deNumero = (v: number): N => comoFracao(v) ?? num(Number(v.toPrecision(12)));

/** Coeficientes em x, do termo constante para cima, se for um polinômio. */
function polinomio(n: N, x: string): N[] | null {
  if (!letras(n).has(x)) return [n];
  if (n.k === 'v') return [num(0), num(1)];
  if (n.k === '+' || n.k === '-') { const a = polinomio(n.a, x), b = a && polinomio(n.b, x), f = n.k === '+' ? mais : menos; return a && b ? cortar(Array.from({ length: Math.max(a.length, b.length) }, (_, i) => arruma(f(a[i] ?? num(0), b[i] ?? num(0))))) : null; }
  if (n.k === '*') { const a = polinomio(n.a, x), b = a && polinomio(n.b, x); return a && b ? vezesPol(a, b) : null; }
  if (n.k === '/') { const a = letras(n.b).has(x) ? null : polinomio(n.a, x); return a && a.map((c) => arruma(sobre(c, n.b))); }
  if (n.k === '^') { const e = inteiro(n.b), a = e !== null && e >= 0 && e <= 12 ? polinomio(n.a, x) : null; if (!a) return null; let r: N[] = [num(1)]; for (let i = 0; i < e!; i++) r = vezesPol(r, a); return r; }
  return null;
}
const cortar = (p: N[]) => { while (p.length > 1 && ehNum(p[p.length - 1], 0)) p.pop(); return p; };
function vezesPol(a: N[], b: N[]): N[] { const r: N[] = Array(a.length + b.length - 1).fill(num(0)); a.forEach((p, i) => b.forEach((q, j) => { r[i + j] = arruma(mais(r[i + j], arruma(vezes(p, q)))); })); return cortar(r); }
const vezesC = (c: N, n: N) => (c.k === '/' ? sobre(vezes(c.a, n), c.b) : vezes(c, n));
const montaPol = (p: N[], x: N): N => {
  const ts = p.map((c, i): [N, N] => [c, elevado(x, num(i))]).filter(([c]) => !ehNum(c, 0));
  if (!(ts.length && fixo(ts[ts.length - 1][0]) && val(ts[ts.length - 1][0]) < 0)) ts.reverse(); // 4 − x², e não −x² + 4
  return ts.reduce<N>((s, [c, n]) => (fixo(c) && val(c) < 0 && !ehNum(s, 0) ? menos(s, vezesC(oposto(c), n)) : mais(s, vezesC(c, n))), num(0));
};
/** a x + b, com a diferente de zero. */
const linear = (n: N, x: string): [N, N] | null => { const p = polinomio(n, x); return p?.length === 2 ? [p[1], p[0]] : null; };

/** Constante vezes fatores com expoente. Secante e companhia viram seno e cosseno. */
function fatores(n: N, x: string, trig = true): Produto {
  if (!letras(n).has(x)) return { c: n, fs: [] };
  if (n.k === '*' || n.k === '/') {
    const a = fatores(n.a, x, trig), b = fatores(n.b, x, trig);
    return junta(n.k === '*' ? vezes(a.c, b.c) : sobre(a.c, b.c), [...a.fs, ...(n.k === '*' ? b.fs : b.fs.map((f) => ({ b: f.b, e: oposto(f.e) })))]);
  }
  if (n.k === '^' && !letras(n.b).has(x)) {
    const p = fatores(n.a, x, trig);
    if (inteiro(n.b) !== null || (p.fs.length === 1 && fixo(p.c) && val(p.c) > 0 && ehNum(p.fs[0].e, 1))) return junta(elevado(p.c, n.b), p.fs.map((f) => ({ b: f.b, e: arruma(vezes(f.e, n.b)) })));
    return { c: num(1), fs: [{ b: n.a, e: n.b }] };
  }
  if (n.k === 'f') {
    const a = n.args[0], f = (nome: string, e: number): Fator => ({ b: chama(nome, a), e: num(e) });
    if (n.nome === 'raiz' && a.k === '^' && (inteiro(a.b) ?? 1) % 2 === 0) return fatores(elevado(chama('abs', a.a), num(val(a.b) / 2)), x, trig); // √(x²) é |x|
    if (n.nome === 'raiz') return fatores(elevado(a, sobre(num(1), num(2))), x, trig);
    if (n.nome === 'exp') return fatores(elevado(letra('e'), a), x, trig);
    if (n.nome === 'log') return { c: sobre(num(1), chama('ln', num(10))), fs: [f('ln', 1)] };
    const t: Record<string, Fator[]> = { sec: [f('cos', -1)], cossec: [f('sen', -1)], tan: [f('sen', 1), f('cos', -1)], cotg: [f('cos', 1), f('sen', -1)] };
    if (trig && Object.hasOwn(t, n.nome)) return { c: num(1), fs: t[n.nome] };
  }
  const p = polinomio(n, x);
  if (p) {
    const menor = p.findIndex((c) => !ehNum(c, 0)), maior = p[p.length - 1], resto = p.slice(menor).map((c) => arruma(sobre(c, maior)));
    return { c: maior, fs: [...(menor ? [{ b: letra(x), e: num(menor) }] : []), ...(resto.length > 1 ? [{ b: montaPol(resto, letra(x)), e: num(1) }] : [])] };
  }
  return { c: num(1), fs: [{ b: n, e: num(1) }] };
}
/** Soma os expoentes das bases iguais, e junta e^a e^b. */
function junta(c: N, fs: Fator[]): Produto {
  const r = new Map<string, Fator>();
  for (const f of fs) {
    if (f.b.k === '^' && fixo(f.b.a) && inteiro(f.e) !== null) { const k = `^${chave(f.b.a)}`, u = r.get(k), e = mais(u ? (u.b as { b: N }).b : num(0), arruma(vezes(f.e, f.b.b))); r.set(k, { b: { k: '^', a: f.b.a, b: junto(e) }, e: num(1) }); continue; }
    const k = chave(f.b), u = r.get(k); r.set(k, u ? { b: f.b, e: arruma(mais(u.e, f.e)) } : f);
  }
  // 2^x e^x é e^((1 + ln 2) x).
  const pot = [...r].filter(([, f]) => f.b.k === '^' && fixo(f.b.a) && ehNum(f.e, 1));
  if (pot.length > 1) {
    for (const [k] of pot) r.delete(k);
    r.set('^e', { b: { k: '^', a: letra('e'), b: junto(pot.map(([, f]) => { const p = f.b as { a: N; b: N }; return p.a.k === 'v' && p.a.nome === 'e' ? p.b : vezes(chama('ln', p.a), p.b); }).reduce(mais)) }, e: num(1) });
  }
  return { c: arruma(c), fs: [...r.values()].filter((f) => !ehNum(f.e, 0) && !(f.b.k === '^' && ehNum(f.b.b, 0))) };
}
/** x − x some do expoente. */
const junto = (e: N): N => { for (const x of letras(e)) { const p = polinomio(e, x); if (p) return montaPol(p, letra(x)); } return arruma(e); };
function monta({ c, fs }: Produto): N {
  let cima: N = num(1), baixo: N = num(1);
  for (const { b, e } of fs) {
    const neg = fixo(e) && val(e) < 0, k = neg ? oposto(e) : e, f = fixo(k) && val(k) === 0.5 ? chama('raiz', b) : elevado(b, k);
    if (neg) baixo = vezes(baixo, f); else cima = vezes(cima, f);
  }
  return vezes(arruma(c), sobre(cima, baixo));
}

/** Derivada de F igual a f, em números, nos pontos em que as duas existem. */
function confere(F: N, f: N, x: string, e: Letras): boolean {
  const d = derivada(F, x); if (!d) return false;
  const k = { ...e }, [a, b] = [d, f].map(compilar); let bons = 0;
  for (const v of [-7.31, -3.17, -1.83, -0.92, -0.57, -0.21, 0.13, 0.37, 0.71, 1.29, 2.23, 4.61, 8.47]) { k[x] = v; const p = a(k), q = b(k); if (!Number.isFinite(p) || !Number.isFinite(q)) continue; if (Math.abs(p - q) > 1e-6 * (Math.abs(q) + 1e-3)) return false; bons++; }
  return bons >= 2;
}

class Busca {
  contas = 0; private vistos = new Set<string>();
  private e: Letras;
  constructor(e: Letras) { this.e = e; }

  de(n: N, x: string, fundo = 0): N | null {
    if (!letras(n).has(x)) return vezes(n, letra(x));
    if (fundo > 9 || ++this.contas > 600) return null;
    if (n.k === '+' || n.k === '-') { const a = this.de(n.a, x, fundo), b = a && this.de(n.b, x, fundo); return a && b && (n.k === '+' ? mais(a, b) : menos(a, b)); }
    if (n.k === 'soma') { if (letras(n.de).has(x) || letras(n.ate).has(x)) return null; const c = this.de(n.corpo, x, fundo + 1); return c && { ...n, corpo: c }; }
    const p = fatores(n, x), corpo = monta({ c: num(1), fs: p.fs });
    if (!p.fs.length) return vezes(p.c, letra(x));
    // A mesma integral dentro dela mesma não leva a lugar nenhum.
    const k = x + chave(corpo); if (this.vistos.has(k)) return null; this.vistos.add(k);
    try { const r = this.produto(corpo, p.fs, x, fundo + 1); return r && vezes(p.c, r); } finally { this.vistos.delete(k); }
  }

  private produto(n: N, fs: Fator[], x: string, fundo: number): N | null {
    if (fs.length === 1 && fs[0].b.k === 'soma' && ehNum(fs[0].e, 1)) return this.de(fs[0].b, x, fundo);
    if (fs.length === 1) { const r = this.simples(fs[0], x); if (r) return r; }
    const pol = this.racional(fs, x) ?? this.modulo(fs, x, fundo); if (pol) return pol;
    return this.trigonometrica(fs, x, fundo) ?? this.quadratica(fs, x) ?? this.ondas(fs, x, fundo) ?? this.troca(n, fs, x, fundo) ?? this.partes(fs, x, fundo) ?? this.abre(fs, x, fundo) ?? this.reduz(fs, x, fundo);
  }

  /** Potências de a x + b e funções de a x + b. */
  private simples({ b, e }: Fator, x: string): N | null {
    const l = linear(b, x);
    if (l) { const u = b; return sobre(ehNum(e, -1) ? ln(u) : sobre(elevado(u, arruma(mais(e, num(1)))), arruma(mais(e, num(1)))), l[0]); }
    if (!ehNum(e, 1)) return null;
    if (b.k === '^' && !letras(b.a).has(x)) { const t = linear(b.b, x); return t && sobre(b, b.a.k === 'v' && b.a.nome === 'e' ? t[0] : vezes(chama('ln', b.a), t[0])); }
    if (b.k !== 'f' || b.args.length > 1) return null;
    const u = b.args[0], t = linear(u, x); if (!t) return null;
    const f = (nome: string) => chama(nome, u), um = num(1), tabela: Record<string, () => N> = {
      sen: () => oposto(f('cos')), cos: () => f('sen'), senh: () => f('cosh'), cosh: () => f('senh'), tanh: () => chama('ln', f('cosh')), ln: () => menos(vezes(u, f('ln')), u), abs: () => sobre(vezes(u, f('abs')), num(2)), sinal: () => f('abs'),
      arctan: () => menos(vezes(u, f('arctan')), sobre(chama('ln', mais(quadrado(u), um)), num(2))), arcsen: () => mais(vezes(u, f('arcsen')), raiz(menos(um, quadrado(u)))), arccos: () => menos(vezes(u, f('arccos')), raiz(menos(um, quadrado(u)))),
    };
    return Object.hasOwn(tabela, b.nome) ? sobre(tabela[b.nome](), t[0]) : null;
  }

  /** Quociente de polinômios com números: divisão e frações parciais. */
  private racional(fs: Fator[], x: string): N | null {
    let cima: Pol = [1], baixo: Pol = [1]; const zs: ReturnType<typeof raizes> = [];
    for (const { b, e } of fs) {
      const k = inteiro(e), p = k === null || Math.abs(k) > 12 ? null : polinomio(b, x); if (!p || !p.every(fixo)) return null;
      const q = p.map(val).reverse(); for (let i = 0; i < Math.abs(k!); i++) if (k! > 0) cima = mult(cima, q); else { baixo = mult(baixo, q); zs.push(...raizes(q)); } // fator por fator, a raiz repetida sai exata
    }
    if (baixo.length > 9 || cima.length > 40) return null;
    const v = letra(x), quo: number[] = []; let resto = [...cima];
    while (resto.length >= baixo.length) { const q = resto[0] / baixo[0]; quo.push(q); resto = resto.map((c, i) => c - q * (baixo[i] ?? 0)).slice(1); }
    let r = quo.reduce<N>((s, c, i) => { const g = quo.length - i; return mais(s, vezes(deNumero(c / g), elevado(v, num(g)))); }, num(0));
    resto = limpo(resto.map((c) => (Math.abs(c) < 1e-11 ? 0 : c)));
    if (baixo.length === 1 || !resto.some(Boolean)) return r;
    // Raízes repetidas saem um pouco separadas da conta numérica: juntam-se pela média.
    const grupos: { re: number; im: number; m: number }[] = [];
    for (const z of zs) { if (z.im < -1e-3) continue; const im = Math.abs(z.im) < 1e-3 ? 0 : z.im, g = grupos.find((k) => Math.hypot(k.re - z.re, k.im - im) < 3e-3); if (g) { g.re = (g.re * g.m + z.re) / (g.m + 1); g.im = (g.im * g.m + im) / (g.m + 1); g.m++; } else grupos.push({ re: z.re, im, m: 1 }); }
    if (grupos.some((g) => g.im && g.m > 1)) return null;
    const redondo = (k: number) => { const f = comoFracao(Number(k.toPrecision(7))); return f ? val(f) : k; };
    const termos = grupos.flatMap((g) => {
      const a = redondo(g.re), i2 = redondo(g.im * g.im);
      if (!g.im) return Array.from({ length: g.m }, (_, j) => { const u = menos(v, deNumero(a)); return { f: (t: number) => (t - a) ** -(j + 1), F: (c: number) => (j ? sobre(deNumero(-c / j), elevado(u, num(j))) : vezes(deNumero(c), ln(u))) }; });
      const q = mais(montaPol([deNumero(a * a + i2), deNumero(-2 * a), num(1)], v), num(0)), s = deNumero(Math.sqrt(i2));
      return [{ f: (t: number) => (2 * (t - a)) / ((t - a) ** 2 + i2), F: (c: number) => vezes(deNumero(c), chama('ln', q)) }, { f: (t: number) => 1 / ((t - a) ** 2 + i2), F: (c: number) => vezes(deNumero(c / Math.sqrt(i2)), chama('arctan', sobre(menos(v, deNumero(a)), s))) }];
    });
    const n = termos.length; if (n !== baixo.length - 1) return null;
    const em = (p: Pol, t: number) => p.reduce((s, c) => s * t + c, 0), M = Array.from({ length: n }, (_, i) => { let t = -2.37 + (i * 5.11) / n; while (grupos.some((g) => !g.im && Math.abs(g.re - t) < 0.05)) t += 0.0831; return [...termos.map((k) => k.f(t)), em(resto, t) / em(baixo, t)]; });
    const cs = resolver(M); if (!cs) return null;
    cs.forEach((c, i) => { if (Math.abs(c) > 1e-9) r = mais(r, termos[i].F(redondo(c))); });
    return r;
  }

  /** sen(u)^m cos(u)^n com u = a x + b. */
  private trigonometrica(fs: Fator[], x: string, fundo: number): N | null {
    let m = 0, n = 0, u: N | null = null;
    for (const { b, e } of fs) { const k = inteiro(e); if (k === null || b.k !== 'f' || (b.nome !== 'sen' && b.nome !== 'cos') || (u && chave(u) !== chave(b.args[0]))) return null; u = b.args[0]; if (b.nome === 'sen') m = k; else n = k; }
    const l = u && linear(u, x); if (!u || !l || Math.abs(m) + Math.abs(n) > 12) return null;
    const S = chama('sen', u), C = chama('cos', u), T = chama('tan', u), w = `w${fundo}`, W = letra(w), um = num(1), pot = (b: N, k: number) => elevado(b, num(k));
    const por = (f: N, volta: N, sinal: number) => { const F = this.de(f, w, fundo + 1); return F && sobre(vezes(num(sinal), trocar(F, { [w]: volta })), l[0]); };
    if (m > 0 && m % 2) return por(vezes(pot(menos(um, pot(W, 2)), (m - 1) / 2), pot(W, n)), C, -1);
    if (n > 0 && n % 2) return por(vezes(pot(menos(um, pot(W, 2)), (n - 1) / 2), pot(W, m)), S, 1);
    if (m >= 0 && n >= 0) { // os dois pares: baixa o grau de dois em dois
      const desce = (m: number, n: number): N => {
        if (!m && !n) return u!;
        return m ? mais(sobre(vezes(num(-1), vezes(pot(S, m - 1), pot(C, n + 1))), num(m + n)), vezes(deNumero((m - 1) / (m + n)), desce(m - 2, n))) : mais(sobre(vezes(pot(C, n - 1), S), num(n)), vezes(deNumero((n - 1) / n), desce(0, n - 2)));
      };
      return sobre(desce(m, n), l[0]);
    }
    if ((m + n) % 2 === 0) { const k = -(m + n) / 2 - 1, F = this.de(k < 0 ? sobre(pot(W, m), pot(mais(um, pot(W, 2)), -k)) : vezes(pot(W, m), pot(mais(um, pot(W, 2)), k)), w, fundo + 1), at = chave(chama('arctan', W)); return F && sobre(trocar(trocaTrecho(F, at, u), { [w]: T }), l[0]); }
    if (!m && n < 0) { const sec = (k: number): N => (k === 1 ? ln(mais(sobre(um, C), T)) : mais(sobre(sobre(T, pot(C, k - 2)), num(k - 1)), vezes(deNumero((k - 2) / (k - 1)), sec(k - 2)))); return sobre(sec(-n), l[0]); }
    return !n && m === -1 ? sobre(ln(chama('tan', sobre(u, num(2)))), l[0]) : null;
  }

  /** |a x + b| vezes o resto: tira o módulo e põe o sinal na frente, com a constante que não deixa degrau em −b/a. */
  private modulo(fs: Fator[], x: string, fundo: number): N | null {
    const i = fs.findIndex((f) => f.b.k === 'f' && f.b.nome === 'abs' && (inteiro(f.e) ?? 0) % 2 !== 0 && linear(f.b.args[0], x)); if (i < 0) return null;
    const u = (fs[i].b as { args: N[] }).args[0], [a, b] = linear(u, x)!, F = this.de(monta({ c: num(1), fs: fs.map((f, k) => (k === i ? { b: u, e: f.e } : f)) }), x, fundo + 1); if (!F) return null;
    const c = arruma(trocar(F, { [x]: arruma(sobre(oposto(b), a)) }));
    return vezes(chama('sinal', u), fixo(c) && !Number.isFinite(val(c)) ? F : menos(F, c));
  }

  /** (p x + q) vezes uma potência −1, −1/2 ou 1/2 de um trinômio, que pode ter letras. */
  private quadratica(fs: Fator[], x: string): N | null {
    const i = fs.findIndex((f) => { const e = fixo(f.e) ? val(f.e) : 0; return (e === -1 || Math.abs(e) === 0.5) && polinomio(f.b, x)?.length === 3; }); if (i < 0) return null;
    const { b: q, e } = fs[i], [C, B, A] = polinomio(q, x)!, resto = polinomio(monta({ c: num(1), fs: fs.filter((_, k) => k !== i) }), x);
    if (!resto) return null;
    if (resto.length > 2) {
      // P/√q com P de grau alto: P/√q = (Q √q)′ + k/√q, com Q achado do termo maior para o menor.
      if (Math.abs(val(e)) !== 0.5 || resto.length > 12) return null;
      const P = val(e) > 0 ? vezesPol(resto, [C, B, A]) : [...resto], Q: N[] = [], soma = (i: number, c: N) => { P[i] = arruma(menos(P[i] ?? num(0), arruma(c))); };
      for (let g = P.length - 1; g > 1; g--) { const c = arruma(sobre(P[g], vezes(num(g), A))); Q[g - 1] = c; soma(g - 1, vezes(vezes(c, B), num(g - 0.5))); soma(g - 2, vezes(vezes(c, C), num(g - 1))); }
      const sobra = this.quadratica([{ b: q, e: num(-0.5) }, { b: montaPol(P.slice(0, 2), letra(x)), e: num(1) }], x), Q1 = montaPol(Array.from({ length: Q.length }, (_, k) => Q[k] ?? num(0)), letra(x));
      const F = sobra && mais(vezes(Q1, raiz(q)), sobra); return F && confere(F, monta({ c: num(1), fs }), x, this.e) ? F : null;
    }
    const dois = num(2), v = letra(x), m = arruma(sobre(resto[1] ?? num(0), vezes(dois, A))), n = arruma(menos(resto[0], vezes(m, B))), u = mais(v, arruma(sobre(B, vezes(dois, A)))), K = arruma(menos(C, sobre(quadrado(B), vezes(num(4), A)))), k = raiz(A), kn = raiz(oposto(A)), um = num(1);
    const deRaiz = [sobre(ln(mais(vezes(k, u), raiz(q))), k), sobre(chama('arcsen', sobre(vezes(kn, u), raiz(K))), kn)], z = raiz(arruma(sobre(K, A))), zn = raiz(oposto(arruma(sobre(K, A))));
    const bases = val(e) === -1 ? [sobre(chama('arctan', sobre(u, z)), vezes(A, z)), sobre(ln(sobre(menos(u, zn), mais(u, zn))), vezes(A, vezes(dois, zn)))] : val(e) < 0 ? deRaiz : deRaiz.map((r) => mais(sobre(vezes(u, raiz(q)), dois), vezes(sobre(K, dois), r)));
    const parte = val(e) === -1 ? ln(q) : sobre(elevado(q, arruma(mais(e, um))), arruma(mais(e, um)));
    for (const b of bases) { const F = mais(vezes(m, parte), vezes(n, b)); if (confere(F, monta({ c: um, fs }), x, this.e)) return F; }
    return null;
  }

  /** e^(ax) vezes seno ou cosseno, e produtos de senos e cossenos de ângulos diferentes. */
  private ondas(fs: Fator[], x: string, fundo: number): N | null {
    const tr = fs.filter((f) => f.b.k === 'f' && (f.b.nome === 'sen' || f.b.nome === 'cos') && ehNum(f.e, 1) && linear(f.b.args[0], x)), ang = (f: Fator) => (f.b as { args: N[] }).args[0], sen = (f: Fator) => (f.b as { nome: string }).nome === 'sen';
    if (fs.length !== 2 || !tr.length) return null;
    if (tr.length === 2) {
      const [p, q] = tr, reduz = (n: N) => montaPol(polinomio(n, x)!, letra(x)), s = reduz(mais(ang(p), ang(q))), d = reduz(menos(ang(p), ang(q))), c = (n: N) => chama('cos', n), z = (n: N) => chama('sen', n);
      return this.de(sobre(sen(p) && sen(q) ? menos(c(d), c(s)) : !sen(p) && !sen(q) ? mais(c(d), c(s)) : sen(p) ? mais(z(s), z(d)) : menos(z(s), z(d)), num(2)), x, fundo);
    }
    const o = fs.find((f) => f !== tr[0])!; if (o.b.k !== '^' || !ehNum(o.e, 1) || letras(o.b.a).has(x)) return null;
    const l = linear(o.b.b, x); if (!l) return null;
    const a = o.b.a.k === 'v' && o.b.a.nome === 'e' ? l[0] : vezes(l[0], chama('ln', o.b.a)), w = linear(ang(tr[0]), x)![0], S = chama('sen', ang(tr[0])), C = chama('cos', ang(tr[0]));
    return sobre(vezes(o.b, sen(tr[0]) ? menos(vezes(a, S), vezes(w, C)) : mais(vezes(a, C), vezes(w, S))), arruma(mais(quadrado(a), quadrado(w))));
  }

  /** Substituição: procura u cuja derivada já esteja no produto. */
  private troca(n: N, fs: Fator[], x: string, fundo: number): N | null {
    const us = new Map<string, N>(), olha = (k: N) => {
      if (!letras(k).has(x) || k.k === 'v') return;
      us.set(chave(k), k);
      if (k.k === 'f') k.args.forEach(olha); else if ('a' in k) { olha(k.a); olha(k.b); }
    };
    fs.forEach((f) => olha(f.b)); us.delete(chave(n));
    const w = `w${fundo}`, W = letra(w);
    for (const [ch, u] of us) {
      const d = derivada(u, x); if (!d || ehNum(d, 0)) continue;
      const l = linear(u, x), nova = (() => {
        if (l) return fs.some((f) => chave(f.b) === ch && inteiro(f.e) === null) ? trocar(sobre(n, l[0]), { [x]: sobre(menos(W, l[1]), l[0]) }) : null;
        const p = junta(num(1), [...fs, ...fatores(d, x).fs.map((f) => ({ b: f.b, e: oposto(f.e) }))]), pu = polinomio(u, x), grau = pu && pu.slice(1, -1).every((c) => ehNum(c, 0)) ? pu.length - 1 : 0;
        // Com u = k x^m + c, o que sobrar de x^m também se escreve com u.
        const r = monta({ c: sobre(p.c, fatores(d, x).c), fs: p.fs.map((f) => { const e = inteiro(f.e); return grau && f.b.k === 'v' && f.b.nome === x && e && e % grau === 0 ? { b: sobre(menos(W, pu![0]), pu![grau]), e: num(e / grau) } : { b: trocaTrecho(trocaExp(f.b, u, x, W), ch, W), e: f.e }; }) });
        return r;
      })();
      if (!nova || letras(nova).has(x)) continue;
      const F = this.de(nova, w, fundo + 1); if (F) return trocar(F, { [w]: u });
    }
    return null;
  }

  /** Junto de outra coisa: sen² e cos² viram cos do dobro, e senh e cosh viram exponenciais. */
  private reduz(fs: Fator[], x: string, fundo: number): N | null {
    const i = fs.findIndex(({ b, e }) => b.k === 'f' && ((b.nome === 'sen' || b.nome === 'cos') ? (inteiro(e) ?? 0) > 1 : (b.nome === 'senh' || b.nome === 'cosh') && (inteiro(e) ?? 0) > 0) && linear(b.args[0], x)); if (i < 0 || fs.length < 2) return null;
    const { nome, args: [u] } = fs[i].b as { nome: string; args: N[] }, k = inteiro(fs[i].e)!, hip = nome.endsWith('h'), sinal = nome.startsWith('sen') ? -1 : 1;
    const com = (n: number, novo: Fator[]) => this.de(monta({ c: num(1), fs: junta(num(1), [...fs.filter((_, j) => j !== i), ...(k > n ? [{ b: fs[i].b, e: num(k - n) }] : []), ...novo]).fs }), x, fundo + 1), exp = (n: N): Fator => ({ b: elevado(letra('e'), n), e: num(1) });
    const A = hip ? com(1, [exp(u)]) : com(2, []), B = A && (hip ? com(1, [exp(oposto(u))]) : com(2, [{ b: chama('cos', junto(vezes(num(2), u))), e: num(1) }]));
    return A && B && sobre(sinal > 0 ? mais(A, B) : menos(A, B), num(2));
  }
  private partes(fs: Fator[], x: string, fundo: number): N | null {
    const ehPol = (f: Fator) => { const e = inteiro(f.e); return e !== null && e > 0 && !!polinomio(f.b, x); }, um = num(1);
    const vira = (u: Fator[], dv: Fator[]): N | null => { if (!u.length) return null; const U = monta({ c: um, fs: u }), V = dv.length ? this.de(monta({ c: um, fs: dv }), x, fundo + 1) : letra(x), d = V && derivada(U, x), R = d && this.de(vezes(V, d), x, fundo + 1); return V && R && menos(vezes(U, V), R); };
    // ln e as inversas derivam para coisas mais simples; senão, o polinômio.
    const inversas = fs.filter((f) => f.b.k === 'f' && ['ln', 'arctan', 'arcsen', 'arccos'].includes(f.b.nome) && (inteiro(f.e) ?? 0) > 0);
    if (inversas.length) return vira(inversas.slice(0, 1), fs.filter((f) => f !== inversas[0]));
    const pol = fs.filter(ehPol);
    return pol.length && pol.length < fs.length ? vira(pol, fs.filter((f) => !pol.includes(f))) : null;
  }

  /** Abre um fator que é soma e integra parcela por parcela. */
  private abre(fs: Fator[], x: string, fundo: number): N | null {
    const i = fs.findIndex((f) => { const e = inteiro(f.e); return e !== null && e > 0 && e <= 6 && (f.b.k === '+' || f.b.k === '-'); }); if (i < 0) return null;
    const { b, e } = fs[i] as { b: { k: '+' | '-'; a: N; b: N }; e: N }, resto = monta({ c: num(1), fs: fs.flatMap((f, k) => (k !== i ? [f] : inteiro(e)! > 1 ? [{ b: f.b, e: num(inteiro(e)! - 1) }] : [])) });
    const [p, q] = [b.a, b.b].map((t) => this.de(vezes(t, resto), x, fundo + 1)); return p && q && (b.k === '+' ? mais(p, q) : menos(p, q));
  }
}
/** Com u = e^x, e^(2x) é u². */
function trocaExp(n: N, u: N, x: string, por: N): N {
  if (u.k !== '^' || letras(u.a).has(x)) return n;
  if (n.k === '^' && chave(n.a) === chave(u.a)) { const [p, q] = [linear(n.b, x), linear(u.b, x)], k = p && q && ehNum(p[1], 0) && ehNum(q[1], 0) ? inteiro(arruma(sobre(p[0], q[0]))) : null; if (k !== null) return elevado(por, num(k)); }
  if (n.k === 'f') return { ...n, args: n.args.map((a) => trocaExp(a, u, x, por)) };
  return 'a' in n ? { ...n, a: trocaExp(n.a, u, x, por), b: trocaExp(n.b, u, x, por) } : n;
}
function trocaTrecho(n: N, ch: string, por: N): N {
  if (chave(n) === ch) return por;
  if (n.k === 'f') return { ...n, args: n.args.map((a) => trocaTrecho(a, ch, por)) };
  return 'a' in n ? { ...n, a: trocaTrecho(n.a, ch, por), b: trocaTrecho(n.b, ch, por) } : n;
}
/** Sistema linear por eliminação, com a última coluna no papel do segundo membro. */
function resolver(M: number[][]): number[] | null {
  const n = M.length;
  for (let i = 0; i < n; i++) {
    let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    if (Math.abs(M[p][i]) < 1e-13) return null;
    [M[i], M[p]] = [M[p], M[i]];
    for (let k = 0; k < n; k++) if (k !== i) { const f = M[k][i] / M[i][i]; for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j]; }
  }
  return M.map((l, i) => l[n] / l[i]);
}

/** Parcelas de uma soma, cada uma com a constante separada; as iguais se juntam. */
function parcelas(n: N, x: string, k: N, r: Map<string, { c: N; n: N }>): void {
  const poe = (c: N, m: N) => { const ch = chave(m), u = r.get(ch); r.set(ch, { c: arruma(u ? mais(u.c, c) : c), n: m }); };
  const p = polinomio(n, x);
  if (p) { p.forEach((c, i) => { if (i && !ehNum(c, 0)) poe(arruma(vezes(k, c)), elevado(letra(x), num(i))); }); return; } // a constante de um polinômio some no C
  if (n.k === '+' || n.k === '-') { parcelas(n.a, x, k, r); parcelas(n.b, x, n.k === '+' ? k : oposto(k), r); return; }
  const f = fatores(porDentro(n, x), x, false), c = arruma(vezes(k, f.c)), [u] = f.fs;
  if (f.fs.length === 1 && ehNum(u.e, 1) && (u.b.k === '+' || u.b.k === '-')) { parcelas(u.b, x, c, r); return; }
  if (u?.b.k === 'f' && u.b.nome === 'ln' && f.fs.length === 1 && ehNum(u.e, 1)) { // ln|e^x| é x, e constante dentro do ln vira constante fora
    const a = u.b.args[0], g = a.k === 'f' && a.nome === 'abs' ? fatores(a.args[0], x, false) : null;
    if (g && g.fs.length === 1 && ehNum(g.fs[0].e, 1)) { const b = g.fs[0].b; if (b.k === '^' && b.a.k === 'v' && b.a.nome === 'e') { parcelas(b.b, x, c, r); return; } poe(c, chama('ln', chama('abs', b))); return; }
  }
  poe(c, monta({ c: num(1), fs: f.fs }));
}
/** Arruma o que está dentro das funções. */
function porDentro(n: N, x: string): N {
  if (n.k === 'f') return { ...n, args: n.args.map((a) => { const p = polinomio(a, x); return p ? montaPol(p, letra(x)) : porDentro(a, x); }) };
  if (n.k === 'soma') return n;
  if ('a' in n) { const p = n.k === '+' || n.k === '-' ? polinomio(n, x) : null; return p ? montaPol(p, letra(x)) : { ...n, a: porDentro(n.a, x), b: porDentro(n.b, x) }; }
  return n;
}
function enfeita(n: N, x: string): N {
  const r = new Map<string, { c: N; n: N }>(); parcelas(n, x, num(1), r);
  const neg = (c: N) => fixo(c) && val(c) < 0, ts = [...r.values()].filter((t) => !ehNum(t.c, 0)).sort((a, b) => Number(neg(a.c)) - Number(neg(b.c)));
  const termo = (t: { c: N; n: N }) => vezesC(t.c, t.n);
  return ts.reduce<N>((s, t) => (neg(t.c) && !ehNum(s, 0) ? menos(s, termo({ c: oposto(t.c), n: t.n })) : mais(s, termo(t))), num(0));
}

/** Uma primitiva de n, ou null quando o app não acha. `e` traz os valores dos controles, usados na conferência. */
export function primitiva(n: N, x: string, e: Letras): N | null {
  const F = new Busca(e).de(n, x);
  if (!F || !confere(F, n, x, e)) return null;
  const B = enfeita(F, x);
  return confere(B, n, x, e) ? B : F;
}
