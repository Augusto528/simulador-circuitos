// Matemática do gráfico: lê o que a pessoa escreve, monta a árvore da conta e a deriva. Nada do texto é executado como código.
export class ErroCalculo extends Error { /** Letra que faltou definir. */ falta?: string; }
const falha = (t: string, falta?: string): never => { throw Object.assign(new ErroCalculo(t), { falta }); };

export type N = { k: 'n'; v: number } | { k: 'v'; nome: string } | { k: '+' | '-' | '*' | '/' | '^' | '<' | '>' | '<=' | '>='; a: N; b: N } | { k: 'f'; nome: string; args: N[] } | { k: 'soma'; i: string; de: N; ate: N; corpo: N };
export type Letras = Record<string, number>;

const inteiro = (n: N, v?: number) => n.k === 'n' && Number.isInteger(n.v) && (v === undefined || n.v === v);
export const num = (v: number): N => ({ k: 'n', v });
export const letra = (nome: string): N => ({ k: 'v', nome });
const eh = (n: N, v: number) => n.k === 'n' && n.v === v;

// ---- montagem com as simplificações óbvias
export function mais(a: N, b: N): N {
  if (eh(a, 0)) return b; if (eh(b, 0)) return a;
  if (a.k === 'n' && b.k === 'n') return num(a.v + b.v);
  if (b.k === '*' && b.a.k === 'n' && b.a.v < 0) return menos(a, vezes(num(-b.a.v), b.b));
  if (b.k === 'n' && b.v < 0) return menos(a, num(-b.v));
  return { k: '+', a, b };
}
export function menos(a: N, b: N): N {
  if (eh(b, 0)) return a; if (eh(a, 0)) return vezes(num(-1), b);
  if (a.k === 'n' && b.k === 'n') return num(a.v - b.v);
  if (b.k === 'n' && b.v < 0) return mais(a, num(-b.v));
  if (b.k === '*' && b.a.k === 'n' && b.a.v < 0) return mais(a, vezes(num(-b.a.v), b.b));
  return { k: '-', a, b };
}
export function vezes(a: N, b: N): N {
  if (eh(a, 0) || eh(b, 0)) return num(0);
  if (eh(a, 1)) return b; if (eh(b, 1)) return a;
  if (a.k === 'n' && b.k === 'n') return num(a.v * b.v);
  if (b.k === 'n') return vezes(b, a);
  if (b.k === '*' && b.a.k === 'n') return vezes(vezes(b.a, a), b.b);
  if (a.k === '*' && a.a.k === 'n') return { k: '*', a: a.a, b: vezes(a.b, b) };
  if (b.k === '/' && (eh(b.a, 1) || (a.k === 'n' && b.a.k === 'n'))) return sobre(vezes(a, b.a), b.b);
  return { k: '*', a, b };
}
export function sobre(a: N, b: N): N {
  if (eh(a, 0) && !eh(b, 0)) return num(0);
  if (eh(b, 1)) return a;
  // Fração de inteiros fica como fração: x^(1/3) precisa dela.
  if (a.k === 'n' && b.k === 'n' && b.v !== 0 && (!Number.isInteger(a.v) || !Number.isInteger(b.v) || a.v % b.v === 0)) return num(a.v / b.v);
  if (b.k === 'n' && b.v !== 0 && a.k === '*' && a.a.k === 'n' && a.a.v % b.v === 0) return vezes(num(a.a.v / b.v), a.b);
  if (b.k === 'n' && b.v < 0) return sobre(vezes(num(-1), a), num(-b.v));
  return { k: '/', a, b };
}
export function elevado(a: N, b: N): N {
  if (eh(b, 1)) return a; if (eh(b, 0)) return num(1);
  if (inteiro(a) && inteiro(b) && Math.abs((b as { v: number }).v) < 20 && ((b as { v: number }).v > 0)) return num((a as { v: number }).v ** (b as { v: number }).v);
  if (a.k === '^' && inteiro(b) && inteiro(a.b)) return elevado(a.a, vezes(a.b, b));
  return { k: '^', a, b };
}
export const chama = (nome: string, ...args: N[]): N => ({ k: 'f', nome, args });

// ---- funções: quantos valores, a conta e a derivada
/** Γ(x+1) por Lanczos; para inteiros, o produto exato. */
function fatorial(x: number): number {
  if (Number.isInteger(x)) { if (x < 0) return NaN; let r = 1; for (let i = 2; i <= x && r < Infinity; i++) r *= i; return r; }
  if (x < -0.5) return Math.PI / (Math.sin(Math.PI * (x + 1)) * fatorial(-x - 1));
  const g = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7], t = x + 7.5;
  return Math.sqrt(2 * Math.PI) * t ** (x + 0.5) * Math.exp(-t) * g.reduce((s, c, i) => (i ? s + c / (x + i) : c));
}
const FUNCOES: Record<string, { n: number[]; f: (...x: number[]) => number; d?: string }> = {
  sen: { n: [1], f: Math.sin, d: 'cos(x)' }, cos: { n: [1], f: Math.cos, d: '-sen(x)' }, tan: { n: [1], f: Math.tan, d: '1/cos(x)^2' },
  sec: { n: [1], f: (x) => 1 / Math.cos(x), d: 'sec(x) tan(x)' }, cossec: { n: [1], f: (x) => 1 / Math.sin(x), d: '-cossec(x) cotg(x)' }, cotg: { n: [1], f: (x) => 1 / Math.tan(x), d: '-1/sen(x)^2' },
  arcsen: { n: [1], f: Math.asin, d: '1/raiz(1 - x^2)' }, arccos: { n: [1], f: Math.acos, d: '-1/raiz(1 - x^2)' }, arctan: { n: [1], f: Math.atan, d: '1/(1 + x^2)' },
  senh: { n: [1], f: Math.sinh, d: 'cosh(x)' }, cosh: { n: [1], f: Math.cosh, d: 'senh(x)' }, tanh: { n: [1], f: Math.tanh, d: '1/cosh(x)^2' },
  exp: { n: [1], f: Math.exp, d: 'exp(x)' }, ln: { n: [1], f: Math.log, d: '1/x' }, log: { n: [1], f: Math.log10, d: '1/(x ln(10))' },
  raiz: { n: [1], f: Math.sqrt, d: '1/(2 raiz(x))' }, abs: { n: [1], f: Math.abs, d: 'sinal(x)' }, sinal: { n: [1], f: Math.sign, d: '0' }, piso: { n: [1], f: Math.floor, d: '0' }, teto: { n: [1], f: Math.ceil, d: '0' },
  fat: { n: [1], f: fatorial }, atan2: { n: [2], f: Math.atan2 }, max: { n: [2], f: Math.max }, min: { n: [2], f: Math.min }, resto: { n: [2], f: (a, b) => a - b * Math.floor(a / b) }, se: { n: [3], f: (c, a, b) => (c ? a : b) },
};
const APELIDO: Record<string, string> = {
  sin: 'sen', tg: 'tan', cosec: 'cossec', csc: 'cossec', cot: 'cotg', cotan: 'cotg', ctg: 'cotg', asin: 'arcsen', asen: 'arcsen', arcsin: 'arcsen', acos: 'arccos', atan: 'arctan', arctg: 'arctan', atg: 'arctan', sinh: 'senh', tgh: 'tanh',
  sqrt: 'raiz', sign: 'sinal', sgn: 'sinal', floor: 'piso', ceil: 'teto', mod: 'resto', if: 'se', sum: 'soma', somatorio: 'soma',
};
const CONSTANTES: Record<string, number> = { pi: Math.PI, 'π': Math.PI, e: Math.E };
/** Letras que o gráfico entende sem ninguém definir. */
const LIVRES = ['x', 'y', 'z', 't', 'u', 'v', 'θ', 'r'];
const ehFuncao = (n: string) => Object.hasOwn(FUNCOES, n) || Object.hasOwn(APELIDO, n) || n === 'soma' || n === 'vetor' || n === 'cbrt';

interface Definida { params: string[]; corpo: N }
/** O que já foi definido nas outras linhas. */
interface Contexto { funcao: (nome: string) => Definida | undefined; valor: (nome: string) => N | undefined; nomes: string[] }
const VAZIO: Contexto = { funcao: () => undefined, valor: () => undefined, nomes: [] };

// ---- do texto para a árvore
/** Vírgula entre algarismos é decimal (0,5); para separar valores, ponto e vírgula ou vírgula com espaço. */
export function ler(texto: string, c: Contexto = VAZIO, locais: string[] = []): N[] {
  // (1,2) escrito sem espaço só pode ser um ponto.
  if (/^\s*\(\s*-?[\d.]+(?:,-?[\d.]+)+\s*\)\s*$/.test(texto)) return analisar(texto, c, locais, false);
  try { return analisar(texto, c, locais, true); } catch (e) { if (!/\d,\d/.test(texto)) throw e; try { return analisar(texto, c, locais, false); } catch { throw e; } }
}
export function lerUm(texto: string, c?: Contexto, locais?: string[]): N { const r = ler(texto, c, locais); return r.length === 1 ? r[0] : falha('Aqui cabe um valor só.'); }

function analisar(original: string, c: Contexto, locais: string[], decimal: boolean): N[] {
  if (original.length > 500) falha('A conta passou de 500 letras.');
  const s = original.replace(/[−–]/g, '-').replace(/[·×]/g, '*').replace(/÷/g, '/').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (t) => `^${[...t].map((c) => SOBE.indexOf(c)).join('')}`).replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/\*\*/g, '^').replace(/\bteta\b|\btheta\b/g, 'θ').replace(/√/g, ' raiz ');
  locais = [...locais, ...[...s.matchAll(/\b(?:soma|sum|somatorio)\s*\(\s*([A-Za-z])\s*[;,]/g)].map((m) => m[1])];
  const toks: { t: 'n' | 'i' | 'o'; v: string }[] = [];
  const conhecidas = [...locais, ...c.nomes, ...LIVRES, ...Object.keys(CONSTANTES), ...Object.keys(FUNCOES), ...Object.keys(APELIDO), 'soma', 'vetor', 'cbrt'];
  const conhece = (n: string) => conhecidas.includes(n);
  const re = decimal ? /\s*(?:(\d+(?:[.,]\d+)?|[.,]\d+)|([A-Za-zÀ-ÿΑ-ω][A-Za-zÀ-ÿΑ-ω]*[0-9_]*)|(<=|>=|[-+*/^()|;,<>!'=]))/y : /\s*(?:(\d+(?:\.\d+)?|\.\d+)|([A-Za-zÀ-ÿΑ-ω][A-Za-zÀ-ÿΑ-ω]*[0-9_]*)|(<=|>=|[-+*/^()|;,<>!'=]))/y;
  const cortado = s.trimEnd();
  while (re.lastIndex < cortado.length) {
    const p = re.lastIndex, m = re.exec(cortado);
    if (!m) return falha(`Não entendi "${cortado.slice(p).trim()[0]}".`);
    if (m[1]) { toks.push({ t: 'n', v: m[1].replace(',', '.') }); continue; }
    if (m[3]) { toks.push({ t: 'o', v: m[3] }); continue; }
    // xy é x·y e 2asen(x) é 2·a·sen(x): o nome inteiro primeiro, depois o maior começo conhecido.
    let r = m[2];
    while (r) {
      let k = r.length;
      while (k && !conhece(r.slice(0, k))) k--;
      if (!k) { const n = /^\p{L}(?:[0-9_]+$)?/u.exec(r)?.[0] ?? r; const curta = r.length < 4 || conhecidas.some((k) => r.startsWith(k, n.length)); return falha(`Não conheço ${curta ? n : r}.`, curta ? n : undefined); }
      toks.push({ t: /^[0-9]/.test(r) ? 'n' : 'i', v: r.slice(0, k) }); r = r.slice(k);
      if (/^[0-9]/.test(r)) { toks.push({ t: 'n', v: r.replace(/_/g, '') }); r = ''; }
    }
  }
  let p = 0, fundo = 0, modulo = 0;
  const ve = (v: string) => toks[p]?.t === 'o' && toks[p].v === v, come = (v: string) => ve(v) && !!++p;
  const exige = (v: string) => { if (!come(v)) falha(p < toks.length ? `Esperava ${v} antes de "${toks[p].v}".` : `Falta ${v} no fim.`); };
  const conta = (): N => {
    if (++fundo > 60) falha('Há parênteses demais, um dentro do outro.');
    let a = soma();
    for (const o of ['<=', '>=', '<', '>'] as const) if (come(o)) { a = { k: o, a, b: soma() }; break; }
    fundo--;
    return a;
  };
  const soma = (): N => { let a = produto(); for (;;) if (come('+')) a = mais(a, produto()); else if (come('-')) a = menos(a, produto()); else return a; };
  const comeca = () => toks[p] && (toks[p].t !== 'o' || ve('(') || (ve('|') && !modulo));
  const produto = (): N => { let a = sinal(); for (;;) if (come('*')) a = vezes(a, sinal()); else if (come('/')) a = sobre(a, sinal()); else if (comeca()) a = vezes(a, potencia()); else return a; };
  const sinal = (): N => { if (come('-')) { if (++fundo > 60) falha('Há sinais demais em sequência.'); const a = sinal(); fundo--; return vezes(num(-1), a); } return come('+') ? sinal() : potencia(); };
  const potencia = (): N => {
    let a = atomo();
    while (come('!')) a = chama('fat', a);
    return come('^') ? elevado(a, expoente()) : a;
  };
  const expoente = (): N => (come('-') ? vezes(num(-1), expoente()) : potencia());
  const args = (): N[] => { const r = [conta()]; while (come(';') || come(',')) r.push(conta()); return r; };
  /** sen 2x: sem parênteses, a função pega o produto até outra função. */
  const semParenteses = (): N => { let a = sinal(); while (comeca() && !(toks[p].t === 'i' && (ehFuncao(toks[p].v) || c.funcao(toks[p].v))) && !ve('(')) a = vezes(a, potencia()); return a; };
  const atomo = (): N => {
    const k = toks[p++];
    if (!k) return falha('A conta terminou antes da hora.');
    if (k.t === 'n') return num(Number(k.v));
    if (k.t === 'o') {
      if (k.v === '(') { const guarda = modulo; modulo = 0; const a = conta(); exige(')'); modulo = guarda; return a; }
      if (k.v === '|') { modulo++; const a = conta(); exige('|'); modulo--; return chama('abs', a); }
      return falha(`Não esperava "${k.v}" aqui.`);
    }
    if (locais.includes(k.v)) return letra(k.v);
    const u = c.funcao(k.v);
    if (u) {
      let d = u.corpo;
      while (come("'")) { if (u.params.length > 1) falha(`${k.v}' só vale para função de uma variável.`); d = derivar(d, u.params[0]); }
      if (!ve('(')) return falha(`Escreva ${k.v}(${u.params.join('; ')}).`);
      p++; const a = args(); exige(')');
      if (a.length !== u.params.length) falha(`${k.v} precisa de ${u.params.length} valor${u.params.length > 1 ? 'es' : ''}.`);
      return trocar(d, Object.fromEntries(u.params.map((n, i) => [n, a[i]])));
    }
    const v = c.valor(k.v);
    if (v) return v;
    if (Object.hasOwn(CONSTANTES, k.v)) return letra(k.v === 'pi' ? 'π' : k.v);
    if (!ehFuncao(k.v)) return letra(k.v);
    const nome = Object.hasOwn(APELIDO, k.v) ? APELIDO[k.v] : k.v;
    if (nome === 'vetor') return falha('vetor(…) fica sozinho na linha.');
    if (nome === 'soma') {
      exige('(');
      const i = toks[p++]?.v ?? '';
      if (toks[p - 1]?.t !== 'i') falha('Escreva soma(k; 1; 10; conta com k).');
      const sep = () => { if (!come(';')) exige(','); };
      sep(); const de = conta(); sep(); const ate = conta(); sep(); const corpo = conta(); exige(')');
      return { k: 'soma', i, de, ate, corpo };
    }
    let e: N | null = null;
    if (come('^')) e = expoente(); // sen²(x)
    let a: N[];
    if (come('(')) { const guarda = modulo; modulo = 0; a = args(); exige(')'); modulo = guarda; } else a = [semParenteses()];
    if (nome === 'cbrt') a = [num(3), a[0]];
    let r: N;
    if ((nome === 'raiz' || nome === 'cbrt') && a.length === 2) r = elevado(a[1], sobre(num(1), a[0]));
    else if (nome === 'log' && a.length === 2) r = sobre(chama('ln', a[1]), chama('ln', a[0]));
    else if ((nome === 'max' || nome === 'min') && a.length > 2) r = a.reduce((x, y) => chama(nome, x, y));
    else { if (!FUNCOES[nome].n.includes(a.length)) falha(`${k.v} precisa de ${FUNCOES[nome].n[0]} valor${FUNCOES[nome].n[0] > 1 ? 'es' : ''}, separados por ponto e vírgula.`); r = chama(nome, ...a); }
    return e ? elevado(r, e) : r;
  };
  // (a; b) e (a; b; c) sozinhos são pontos ou curvas.
  if (ve('(')) {
    let n = 0, sep = false, q = p;
    for (; q < toks.length; q++) { const { t, v } = toks[q]; if (t !== 'o') continue; if (v === '(') n++; if (v === ')' && !--n) break; if (n === 1 && (v === ';' || v === ',')) sep = true; }
    if (sep && q === toks.length - 1) { p++; const r = args(); exige(')'); return r; }
  }
  const r = conta();
  if (p < toks.length) falha(toks[p].v === '=' ? 'Há um = a mais.' : `Não esperava "${toks[p].v}" aqui.`);
  return [r];
}

/** Troca letras por contas. */
export function trocar(n: N, por: Record<string, N>): N {
  const t = (k: N) => trocar(k, por);
  switch (n.k) {
    case 'n': return n;
    case 'v': return Object.hasOwn(por, n.nome) ? por[n.nome] : n;
    case 'f': return { ...n, args: n.args.map(t) };
    case 'soma': { const { [n.i]: _, ...resto } = por; return { ...n, de: t(n.de), ate: t(n.ate), corpo: trocar(n.corpo, resto) }; }
    case '+': return mais(t(n.a), t(n.b)); case '-': return menos(t(n.a), t(n.b)); case '*': return vezes(t(n.a), t(n.b)); case '/': return sobre(t(n.a), t(n.b)); case '^': return elevado(t(n.a), t(n.b));
    default: return { ...n, a: t(n.a), b: t(n.b) };
  }
}
/** Letras soltas da conta. */
export function letras(n: N): Set<string> {
  if (n.k === 'n') return new Set();
  if (n.k === 'v') return new Set(Object.hasOwn(CONSTANTES, n.nome) ? [] : [n.nome]);
  if (n.k === 'f') return new Set(n.args.flatMap((a) => [...letras(a)]));
  if (n.k === 'soma') { const c = letras(n.corpo); c.delete(n.i); return new Set([...c, ...letras(n.de), ...letras(n.ate)]); }
  return new Set([...letras(n.a), ...letras(n.b)]);
}

export function derivar(n: N, x: string): N {
  if (!letras(n).has(x)) return num(0);
  const d = (k: N) => derivar(k, x);
  switch (n.k) {
    case 'n': return num(0);
    case 'v': return num(1);
    case '+': return mais(d(n.a), d(n.b));
    case '-': return menos(d(n.a), d(n.b));
    case '*': return mais(vezes(d(n.a), n.b), vezes(n.a, d(n.b)));
    case '/': return letras(n.b).has(x) ? sobre(menos(vezes(d(n.a), n.b), vezes(n.a, d(n.b))), elevado(n.b, num(2))) : sobre(d(n.a), n.b);
    case '^': {
      if (!letras(n.b).has(x)) return vezes(vezes(n.b, elevado(n.a, n.b.k === '/' && n.b.a.k === 'n' && n.b.b.k === 'n' ? sobre(num(n.b.a.v - n.b.b.v), n.b.b) : menos(n.b, num(1)))), d(n.a));
      const l = n.a.k === 'v' && n.a.nome === 'e' ? num(1) : chama('ln', n.a);
      return vezes(n, mais(vezes(d(n.b), l), vezes(n.b, sobre(d(n.a), n.a))));
    }
    case 'soma': if (letras(n.de).has(x) || letras(n.ate).has(x)) falha('Não sei derivar uma soma que muda de tamanho com a variável.'); return { ...n, corpo: d(n.corpo) };
    case 'f': {
      const [a, b, c] = n.args;
      if (n.nome === 'se') return chama('se', a, d(b), d(c));
      if (n.nome === 'max') return chama('se', { k: '>', a, b }, d(a), d(b));
      if (n.nome === 'min') return chama('se', { k: '<', a, b }, d(a), d(b));
      const regra = FUNCOES[n.nome].d ?? falha(`Não sei derivar ${n.nome === 'fat' ? 'o fatorial' : n.nome}.`);
      return vezes(d(a), trocar(lerUm(regra), { x: a }));
    }
  }
  return num(0); // comparação vale 0 ou 1 e não varia
}

// ---- da árvore para a conta
type F = (e: Letras) => number;
export function compilar(n: N): F {
  switch (n.k) {
    case 'n': { const { v } = n; return () => v; }
    case 'v': { const { nome } = n; if (Object.hasOwn(CONSTANTES, nome)) { const v = CONSTANTES[nome]; return () => v; } return (e) => e[nome]; }
    case 'f': { const { f } = FUNCOES[n.nome], [a, b, c] = n.args.map(compilar); return n.nome === 'se' ? (e) => (a(e) ? b(e) : c(e)) : b ? (e) => f(a(e), b(e)) : (e) => f(a(e)); }
    case 'soma': {
      const de = compilar(n.de), ate = compilar(n.ate), corpo = compilar(n.corpo), { i } = n;
      return (e) => {
        const a = Math.ceil(de(e)), b = Math.floor(ate(e)), antes = e[i];
        if (!(b - a < 2000)) return NaN;
        let s = 0;
        for (let k = a; k <= b; k++) { e[i] = k; s += corpo(e); }
        e[i] = antes;
        return s;
      };
    }
  }
  const a = compilar(n.a), b = compilar(n.b);
  switch (n.k) {
    case '+': return (e) => a(e) + b(e); case '-': return (e) => a(e) - b(e); case '*': return (e) => a(e) * b(e); case '/': return (e) => a(e) / b(e);
    case '<': return (e) => +(a(e) < b(e)); case '>': return (e) => +(a(e) > b(e)); case '<=': return (e) => +(a(e) <= b(e)); case '>=': return (e) => +(a(e) >= b(e));
  }
  // Raiz de índice ímpar existe para números negativos: (−8)^(1/3) = −2.
  if (n.b.k === '/' && inteiro(n.b.a) && inteiro(n.b.b) && (n.b.b as { v: number }).v % 2) {
    const p = (n.b.a as { v: number }).v, q = (n.b.b as { v: number }).v;
    return (e) => { const x = a(e); return x < 0 ? (p % 2 ? -1 : 1) * (-x) ** (p / q) : x ** (p / q); };
  }
  return (e) => a(e) ** b(e);
}
/** Função de uma letra só, com as outras (os controles) valendo o que está em `e`. */
export const funcaoDe = (n: N, x: string, e: Letras) => { const f = compilar(n), k = { ...e }; return (v: number) => { k[x] = v; return f(k); }; };

// ---- da árvore para o texto
const FORCA: Record<string, number> = { '<': 0, '>': 0, '<=': 0, '>=': 0, '+': 1, '-': 1, '*': 2, '/': 2, '^': 4 };
const SOBE = '⁰¹²³⁴⁵⁶⁷⁸⁹';
export function escrever(n: N): string {
  /** Começa com sinal de menos: só leva parênteses se vier depois de outra coisa. */
  const negativo = (k: N): boolean => (k.k === 'n' ? k.v < 0 : (k.k === '*' || k.k === '/') && negativo(k.a));
  const forca = (k: N): number => (negativo(k) ? 1 : k.k in FORCA ? FORCA[k.k] : 9);
  const s = (k: N, min: number) => (forca(k) < min ? `(${escrever(k)})` : escrever(k));
  switch (n.k) {
    case 'n': return mostrar(n.v, 10);
    case 'v': return n.nome;
    case 'f': return n.nome === 'abs' ? `|${escrever(n.args[0])}|` : n.nome === 'fat' ? `${s(n.args[0], 9)}!` : n.nome === 'raiz' ? `√${/^[\d,]+$|^\p{L}$/u.test(escrever(n.args[0])) ? escrever(n.args[0]) : `(${escrever(n.args[0])})`}` : `${n.nome}(${n.args.map(escrever).join('; ')})`;
    case 'soma': return `soma(${n.i}; ${escrever(n.de)}; ${escrever(n.ate)}; ${escrever(n.corpo)})`;
    case '^': if (n.a.k === 'f' && n.a.nome === 'raiz') return `(${escrever(n.a)})^${s(n.b, 9)}`; // √x⁴ se leria √(x⁴)
      return inteiro(n.b) && (n.b as { v: number }).v >= 0 ? `${s(n.a, 5)}${[...String((n.b as { v: number }).v)].map((c) => SOBE[+c]).join('')}` : `${s(n.a, 5)}^${s(n.b, 9)}`;
    case '*': {
      if (eh(n.a, -1)) return `−${s(n.b, 2)}`;
      const a = n.a.k === 'n' ? escrever(n.a) : s(n.a, 2), b = s(n.b, 2);
      // 2x, mas 2 · 3^x e x · sen(x) com ponto, para ninguém ler errado.
      return n.a.k === 'n' && /^[\p{L}(√|]/u.test(b) ? `${a}${b}` : `${a} · ${b}`;
    }
    case '/': return `${negativo(n.a) ? escrever(n.a) : s(n.a, 2)}/${s(n.b, 3)}`;
    default: return `${s(n.a, FORCA[n.k])} ${n.k.replace('-', '−').replace('<=', '≤').replace('>=', '≥')} ${s(n.b, FORCA[n.k] + 1)}`;
  }
}
export function mostrar(x: number, casas = 6): string {
  if (Number.isNaN(x)) return 'não existe';
  if (!Number.isFinite(x)) return x > 0 ? '∞' : '−∞';
  if (Math.abs(x) < 1e-12) return '0';
  const t = Math.abs(x) >= 1e7 || Math.abs(x) < 1e-4 ? x.toExponential(casas - 1).replace(/\.?0+e/, 'e').replace(/e\+?(-?)(\d+)/, (_, m: string, d: string) => ` · 10${m && '⁻'}${[...d].map((c) => SOBE[+c]).join('')}`) : String(Number(x.toPrecision(casas)));
  return t.replace('.', ',').replace(/^-/, '−');
}
/** Forma exata conhecida, se o número for uma fração, um múltiplo de π ou uma raiz pequena; senão, vazio. */
export function exato(x: number): string {
  const perto = (v: number) => Math.abs(v - Math.round(v)) < 1e-9 * Math.max(1, Math.abs(v)), m = x < 0 ? '−' : '', a = Math.abs(x);
  if (!Number.isFinite(x) || a < 1e-9 || a > 1e4 || perto(a)) return '';
  for (let q = 2; q <= 30; q++) if (perto(a * q)) return `${m}${Math.round(a * q)}/${q}`;
  for (let q = 1; q <= 12; q++) if (perto((a / Math.PI) * q)) { const p = Math.round((a / Math.PI) * q); return `${m}${p === 1 ? '' : p}π${q > 1 ? `/${q}` : ''}`; }
  for (let q = 1; q <= 12; q++) if (perto((a * q) ** 2)) { let r = Math.round((a * q) ** 2), k = 1; for (let d = Math.floor(Math.sqrt(r)); d > 1; d--) if (r % (d * d) === 0) { r /= d * d; k = d; break; } return `${m}${k > 1 ? k : ''}√${r}${q > 1 ? `/${q}` : ''}`; }
  return '';
}
export const comExato = (x: number) => { const e = exato(x); return e ? `${e} ≈ ${mostrar(x)}` : mostrar(x); };

// ---- contas sobre uma função
type G = (x: number) => number;
interface Extremo { x: number; y: number; tipo: 'máximo' | 'mínimo' }
/** Fecha o cerco sobre a troca de sinal. */
function bissecar(f: G, a: number, b: number): number {
  let fa = f(a);
  for (let i = 0; i < 100; i++) { const m = (a + b) / 2, fm = f(m); if (m === a || m === b || fm === 0) return m; if (fm < 0 === fa < 0) { a = m; fa = fm; } else b = m; }
  return (a + b) / 2;
}
const PASSOS = 3000;
/** Trocas de sinal de `f`, incluindo zeros exatos isolados. */
function trocas(f: G, a: number, b: number): number[] {
  const r: number[] = [], h = (b - a) / PASSOS, fs = Array.from({ length: PASSOS + 1 }, (_, i) => f(a + i * h));
  for (let i = 0; i <= PASSOS; i++) {
    if (fs[i] === 0) { if (fs[i - 1] !== 0 && fs[i + 1] !== 0) r.push(a + i * h); } else if (i && fs[i - 1] * fs[i] < 0) r.push(bissecar(f, a + (i - 1) * h, a + i * h));
  }
  return r;
}
const juntar = (xs: number[], folga: number) => xs.sort((p, q) => p - q).filter((x, i) => !i || x - xs[i - 1] > folga);
// shortcut: dois zeros a menos de 1/3000 da tela um do outro podem passar por um só; aproximar a tela resolve.
export function raizes(f: G, d: G | null, a: number, b: number): number[] {
  const h = (b - a) / PASSOS, r = trocas(f, a, b).filter((x) => Math.abs(f(x)) <= 1e-6 * (1 + Math.min(Math.abs(f(x - h)), Math.abs(f(x + h))) * 1e4) && Math.abs(f(x)) < Math.max(Math.abs(f(x - h)), Math.abs(f(x + h)), 1e-300));
  // Raiz em que o gráfico só encosta no eixo, como em x².
  if (d) for (const { x, y } of extremos(f, d, a, b)) if (Math.abs(y) < 1e-10 * (Math.abs(f(x - h * 30)) + Math.abs(f(x + h * 30)) + 1e-9)) r.push(x);
  return juntar(r, h / 10).map(limpa);
}
export function extremos(f: G, d: G, a: number, b: number): Extremo[] {
  const h = (b - a) / PASSOS;
  return juntar(trocas(d, a, b), h / 10).map(limpa).flatMap((x): Extremo[] => {
    const y = f(x), [e, g] = [f(x - h / 50), f(x + h / 50)], [E, D] = [f(x - h), f(x + h)];
    if (!Number.isFinite(y) || Math.max(Math.abs(e - y), Math.abs(g - y)) > 0.3 * Math.max(Math.abs(E - y), Math.abs(D - y))) return []; // polo ou salto
    return E > y && D > y ? [{ x, y, tipo: 'mínimo' }] : E < y && D < y ? [{ x, y, tipo: 'máximo' }] : [];
  });
}
/** 1,0000000000002 vira 1. */
const limpa = (x: number) => { const r = Number(x.toPrecision(10)); return (Math.abs(x - r) < 1e-11 * Math.max(1, Math.abs(x)) ? r : x) + 0; };

/** Integral por Simpson adaptativo. */
export function integrar(f: G, a: number, b: number): number {
  if (a === b) return 0;
  let contas = 0;
  const v = (x: number) => { const y = f(x); if (!Number.isFinite(y)) falha('A função não existe em todo o intervalo, ou vai ao infinito.'); return y; };
  const lado = (a: number, fa: number, b: number, fb: number, m: number, fm: number, s: number, tol: number, n: number): number => {
    const p = (a + m) / 2, q = (m + b) / 2, fp = v(p), fq = v(q), e = ((m - a) / 6) * (fa + 4 * fp + fm), d = ((b - m) / 6) * (fm + 4 * fq + fb), dif = e + d - s;
    if (n > 8 && Math.abs(dif) <= 15 * tol) return e + d + dif / 15;
    if (n > 60 || ++contas > 2e5) return falha('Esta integral não fecha num número: a função vai ao infinito no intervalo.');
    return lado(a, fa, m, fm, p, fp, e, tol / 2, n + 1) + lado(m, fm, b, fb, q, fq, d, tol / 2, n + 1);
  };
  // Oito pedaços desiguais, para uma onda não coincidir com os pontos da conta.
  const cortes = [0, 0.1132, 0.2371, 0.3617, 0.4983, 0.6129, 0.7414, 0.8877, 1].map((k) => a + k * (b - a));
  const escala = Math.abs(b - a) * Math.max(...cortes.map((x) => Math.abs(v(x)))) || 1;
  let s = 0;
  for (let i = 0; i < 8; i++) { const [x, z] = [cortes[i], cortes[i + 1]], m = (x + z) / 2, [fx, fz, fm] = [v(x), v(z), v(m)]; s += lado(x, fx, z, fz, m, fm, ((z - x) / 6) * (fx + 4 * fm + fz), 1e-10 * escala, 5); }
  return s;
}

/** Pontos comuns de F = 0 e G = 0 no retângulo, por Newton a partir das casas em que os dois trocam de sinal. */
export function cruzamentos(F: N, G: N, [x0, x1, y0, y1]: [number, number, number, number], e: Letras): [number, number][] {
  const k = { ...e }, conta = (n: N) => { const f = compilar(n); return (x: number, y: number) => { k.x = x; k.y = y; return f(k); }; };
  const [f, g, fx, fy, gx, gy] = [F, G, derivar(F, 'x'), derivar(F, 'y'), derivar(G, 'x'), derivar(G, 'y')].map(conta), n = 120, dx = (x1 - x0) / n, dy = (y1 - y0) / n, r: [number, number][] = [];
  const linha = (h: typeof f, j: number) => Array.from({ length: n + 1 }, (_, i) => h(x0 + i * dx, y0 + j * dy));
  let fa = linha(f, 0), ga = linha(g, 0);
  for (let j = 1; j <= n; j++) {
    const fb = linha(f, j), gb = linha(g, j);
    for (let i = 1; i <= n; i++) {
      const zero = (a: number[], b: number[]) => { const q = [a[i - 1], a[i], b[i - 1], b[i]]; return Math.min(...q) <= 0 && Math.max(...q) >= 0; };
      if (!zero(fa, fb) || !zero(ga, gb)) continue;
      let x = x0 + (i - 0.5) * dx, y = y0 + (j - 0.5) * dy;
      for (let v = 0; v < 40; v++) {
        const p = f(x, y), q = g(x, y), a = fx(x, y), b = fy(x, y), c = gx(x, y), d = gy(x, y), det = a * d - b * c, sx = (p * d - q * b) / det, sy = (a * q - c * p) / det;
        x -= sx; y -= sy;
        if (!(Math.abs(sx) + Math.abs(sy) > 1e-14 * (Math.abs(x) + Math.abs(y) + dx))) break;
      }
      const cx = x0 + (i - 0.5) * dx, cy = y0 + (j - 0.5) * dy, folga = Math.abs(f(cx, cy)) + Math.abs(g(cx, cy)) + 1e-9;
      if (Math.abs(x - cx) < 2 * dx && Math.abs(y - cy) < 2 * dy && Math.abs(f(x, y)) + Math.abs(g(x, y)) < 1e-6 * folga + 1e-12 && !r.some(([a, b]) => Math.abs(a - x) < dx / 50 && Math.abs(b - y) < dy / 50)) r.push([limpa(x), limpa(y)]);
    }
    fa = fb; ga = gb;
  }
  return r.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

// ---- desenho de curvas: listas de pontos seguidos, em coordenadas do gráfico
type Pontos = [number, number][];
/** y = f(x) em `n` passos, com a linha interrompida nos saltos e levada até a beirada do domínio. */
export function tracar(f: G, a: number, b: number, n: number, altura: number): Pontos[] {
  const r: Pontos[] = []; let atual: Pontos = [];
  const fecha = () => { if (atual.length) r.push(atual); atual = []; };
  const ok = Number.isFinite;
  let xa = a, ya = f(a);
  if (ok(ya)) atual.push([xa, ya]);
  for (let i = 1; i <= n; i++) {
    const x = a + ((b - a) * i) / n, y = f(x);
    if (ok(y) !== ok(ya)) {
      let [d, fora] = ok(y) ? [x, xa] : [xa, x];
      for (let k = 0; k < 30; k++) { const m = (d + fora) / 2; if (ok(f(m))) d = m; else fora = m; }
      atual.push([d, f(d)]);
      if (!ok(y)) fecha();
    } else if (ok(y) && Math.abs(y - ya) > altura / 100) {
      // Subida forte ou salto? Num salto, a diferença não encolhe quando o intervalo encolhe.
      let [e, d, fe, fd] = [xa, x, ya, y];
      for (let k = 0; k < 40; k++) { const m = (e + d) / 2, fm = f(m); if (!ok(fm)) break; if (Math.abs(fm - fe) > Math.abs(fd - fm)) { d = m; fd = fm; } else { e = m; fe = fm; } }
      if (Math.abs(fd - fe) > Math.abs(y - ya) / 3) { atual.push([e, fe]); fecha(); atual.push([d, fd]); }
    }
    if (ok(y)) atual.push([x, y]);
    xa = x; ya = y;
  }
  fecha();
  return r;
}
/** Segmentos de F(x, y) = 0 numa malha de nx por ny casas; `dentro` recebe as casas em que F < 0. */
export function contorno(F: (x: number, y: number) => number, [x0, x1, y0, y1]: [number, number, number, number], nx: number, ny: number): { segs: [number, number, number, number][]; cheias: Pontos[] } {
  const dx = (x1 - x0) / nx, dy = (y1 - y0) / ny, segs: [number, number, number, number][] = [], cheias: Pontos[] = [], v = Array.from({ length: ny + 1 }, (_, j) => Float64Array.from({ length: nx + 1 }, (_, i) => F(x0 + i * dx, y0 + j * dy)));
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const X = x0 + i * dx, Y = y0 + j * dy, X2 = x0 + (i + 1) * dx, Y2 = y0 + (j + 1) * dy, q: [number, number, number][] = [[X, Y, v[j][i]], [X2, Y, v[j][i + 1]], [X2, Y2, v[j + 1][i + 1]], [X, Y2, v[j + 1][i]]];
    if (q.some((k) => Number.isNaN(k[2]))) continue;
    const neg = q.filter((k) => k[2] < 0).length;
    if (neg === 4) { cheias.push(q.map(([x, y]) => [x, y])); continue; }
    if (!neg) continue;
    const corte: Pontos = [], parte: Pontos = [];
    q.forEach((a, k) => {
      const b = q[(k + 1) % 4];
      if (a[2] < 0) parte.push([a[0], a[1]]);
      if (a[2] < 0 === b[2] < 0) return;
      const t = (s: number): [number, number] => [a[0] + s * (b[0] - a[0]), a[1] + s * (b[1] - a[1])], fim = bissecar((s) => F(...t(s)), 0, 1), p = t(fim);
      parte.push(p);
      if (Math.abs(F(...p)) <= Math.max(Math.abs(a[2]), Math.abs(b[2]))) corte.push(p); // num polo o valor cresce em vez de zerar
    });
    if (parte.length > 2) cheias.push(parte);
    for (let k = 0; k + 1 < corte.length; k += 2) segs.push([...corte[k], ...corte[k + 1]]);
  }
  return { segs, cheias };
}

// ---- linhas do gráfico
export type Objeto =
  | { tipo: 'controle'; nome: string; valor: number }
  | { tipo: 'conta'; nome?: string; n: N }
  | { tipo: 'funcao'; nome: string; n: N; x: [N, N] | null }
  | { tipo: 'curva'; xs: N[]; t: [N, N]; letra: string } // paramétrica, polar ou x = g(y)
  | { tipo: 'deitada'; n: N }
  | { tipo: 'ponto' | 'vetor'; nome: string; xs: N[] }
  | { tipo: 'implicita'; n: N; op: '=' | '<'; tres: boolean }
  | { tipo: 'superficie'; n: N; nome: string }
  | { tipo: 'malha'; xs: N[]; u: [N, N]; v: [N, N] }
  | { tipo: 'vazia' } | { tipo: 'erro'; texto: string; falta?: string };

const NOME = /^\s*([A-Za-zΑ-ω][A-Za-z0-9_]*)\s*=(?![=])/, COM = /^\s*([A-Za-zΑ-ω][A-Za-z0-9_]*)\s*\(\s*([a-zθ])\s*(?:[,;]\s*([a-zθ])\s*)?\)\s*=(?![=])/;
const DOIS_PI: [N, N] = [num(0), vezes(num(2), letra('π'))];

/** Lê todas as linhas. Uma pode usar o que a outra define, em qualquer ordem. */
export function interpretar(linhas: string[]): Objeto[] {
  const funcoes = new Map<string, () => Definida>(), valores = new Map<string, () => N | undefined>(), repetido = new Set<number>(), abertas = new Set<string>();
  const semDominio = (s: string) => s.replace(/\{.*$/, '');
  /** Calcula uma vez; se a linha depende dela mesma, avisa. */
  const umaVez = <T>(nome: string, f: () => T) => { let r: { v: T } | undefined; return () => { if (r) return r.v; if (abertas.has(nome)) falha(`${nome} depende dela mesma.`); abertas.add(nome); try { r = { v: f() }; return r.v; } finally { abertas.delete(nome); } }; };
  const c: Contexto = { funcao: (n) => funcoes.get(n)?.(), valor: (n) => (valores.has(n) ? valores.get(n)!() ?? falha(`${n} não é um número.`) : undefined), nomes: [] };
  linhas.forEach((l, i) => {
    const s = semDominio(l), f = COM.exec(s), a = f ? null : NOME.exec(s), nome = (f ?? a)?.[1];
    if (!nome || ['x', 'y', 'z', 'r', 'θ'].includes(nome) || ehFuncao(nome) || Object.hasOwn(CONSTANTES, nome)) return;
    if (c.nomes.includes(nome)) { repetido.add(i); return; }
    c.nomes.push(nome);
    if (f) { const ps = [f[2], f[3]].filter(Boolean); funcoes.set(nome, umaVez(nome, () => ({ params: ps, corpo: lerUm(s.slice(f[0].length), c, ps) }))); }
    // Número escrito vira controle deslizante e entra nas contas como letra; o resto entra por extenso.
    else valores.set(nome, umaVez(nome, () => { const t = s.slice(a![0].length); if (/^\s*vetor\b/.test(t)) return undefined; const r = ler(t, c); return r.length > 1 ? undefined : constante(r[0]) === null ? r[0] : letra(nome); }));
  });
  return linhas.map((l, i): Objeto => {
    if (!l.trim()) return { tipo: 'vazia' };
    try { if (repetido.has(i)) falha('Já existe outra linha com este nome.'); return objeto(l, c); } catch (e) { if (!(e instanceof ErroCalculo)) throw e; return { tipo: 'erro', texto: e.message, falta: e.falta }; }
  });
}
const constante = (n: N): number | null => (n.k === 'n' ? n.v : null);
const sobra = (n: N, quais: string[], c: Contexto) => { for (const x of letras(n)) if (!quais.includes(x) && !c.nomes.includes(x)) falha(`Aqui só ${quais.length ? `cabe ${quais.join(' e ')}` : 'cabem números'}, e apareceu ${x}.`); return n; };
const usa = (ns: N[]) => new Set(ns.flatMap((n) => [...letras(n)]));

/** { 0 <= t <= 2pi } no fim da linha; vale também com { x > 0 }, aberto de um lado. */
function dominio(s: string, c: Contexto): Record<string, [N, N]> {
  const r: Record<string, [N, N]> = {}, m = /\{(.*)\}\s*$/.exec(s);
  if (!m) { if (s.includes('{')) falha('Falta fechar a chave }.'); return r; }
  for (const parte of m[1].split(/;/)) {
    const p = parte.replace(/≤/g, '<=').replace(/≥/g, '>=').split(/<=|>=|<|>/).map((k) => k.trim()), maior = /[>≥]/.test(parte);
    if (p.length === 3) { const [a, b] = [p[0], p[2]].map((k) => sobra(lerUm(k, c), [], c)); r[p[1]] = maior ? [b, a] : [a, b]; }
    else if (p.length === 2) { const inf = num(Infinity), li = num(-Infinity), esq = /^[a-zθ]$|^teta$/.test(p[0]) && !c.nomes.includes(p[0]), v = sobra(lerUm(esq ? p[1] : p[0], c), [], c); r[esq ? p[0] : p[1]] = maior === esq ? [v, inf] : [li, v]; } else falha('Escreva o intervalo como {0 < x < 2}.');
  }
  if (r.teta) r['θ'] = r.teta;
  return r;
}

function objeto(l: string, c: Contexto): Objeto {
  const s = l.replace(/\{.*$/, ''), d = dominio(l, c), f = COM.exec(s), a = f ? null : NOME.exec(s);
  const doXY = (n: N, nome: string): Objeto => {
    const u = letras(n);
    if (u.has('y') || (f?.[3])) return { tipo: 'superficie', n: sobra(n, ['x', 'y'], c), nome };
    return { tipo: 'funcao', nome, n: sobra(n, ['x'], c), x: d.x ?? null };
  };
  if (f && c.nomes.includes(f[1])) { const { params, corpo } = c.funcao(f[1])!; sobra(corpo, params, c); return doXY(trocar(corpo, params.length > 1 ? { [params[0]]: letra('x'), [params[1]]: letra('y') } : { [params[0]]: letra('x') }), f[1]); }
  const nome = a && c.nomes.includes(a[1]) ? a[1] : '', resto = nome ? s.slice(a![0].length) : s, vet = /^\s*vetor\s*(\(.*\))\s*$/.exec(resto);
  if (vet) { const xs = ler(vet[1], c).map((n) => sobra(n, [], c)); return xs.length < 2 || xs.length > 3 ? falha('Escreva vetor(2; 1) ou vetor(1; 2; 3).') : { tipo: 'vetor', nome, xs }; }
  if (!nome && f && !ehFuncao(f[1]) && !/^[xyz]$/.test(f[1])) falha(`${f[1]} já é um nome do gráfico. Escolha outro, como f.`);
  const partes = nome || !/=/.test(s.replace(/[<>]=/g, '')) ? null : s.split(/(?<![<>])=/);
  if (partes) {
    if (partes.length > 2) falha('Há um = a mais.');
    const [e, w] = partes.map((k) => k.trim());
    if (e === 'y' || w === 'y') { const n = lerUm(e === 'y' ? w : e, c); if (!letras(n).has('y') && !letras(n).has('z')) return { tipo: 'funcao', nome: 'y', n: sobra(n, ['x'], c), x: d.x ?? null }; }
    if (e === 'z' || w === 'z') { const n = lerUm(e === 'z' ? w : e, c); if (!letras(n).has('z')) return { tipo: 'superficie', n: sobra(n, ['x', 'y'], c), nome: 'z' }; }
    if (e === 'x') { const n = lerUm(w, c), u = letras(n); if (!u.has('x') && !u.has('z')) return { tipo: 'deitada', n: sobra(n, ['y'], c) }; }
    if (e === 'r') { const n = lerUm(w, c), u = letras(n), t = u.has('t') ? 't' : 'θ'; sobra(n, [t], c); return { tipo: 'curva', xs: [vezes(n, chama('cos', letra(t))), vezes(n, chama('sen', letra(t)))], t: d[t] ?? DOIS_PI, letra: t }; }
    const n = sobra(menos(lerUm(e, c), lerUm(w, c)), ['x', 'y', 'z'], c);
    if (!letras(n).size) falha('Falta o x ou o y nesta equação.');
    return { tipo: 'implicita', n, op: '=', tres: letras(n).has('z') };
  }
  const xs = ler(resto, c);
  if (xs.length > 3) falha('Um ponto tem duas ou três coordenadas.');
  if (xs.length > 1) {
    const u = usa(xs);
    if (u.has('u') || u.has('v')) { xs.forEach((n) => sobra(n, ['u', 'v'], c)); if (xs.length < 3) falha('Uma superfície precisa de três coordenadas.'); return { tipo: 'malha', xs, u: d.u ?? DOIS_PI, v: d.v ?? DOIS_PI }; }
    const t = u.has('θ') ? 'θ' : 't';
    xs.forEach((n) => sobra(n, [t], c));
    return u.has(t) ? { tipo: 'curva', xs, t: d[t] ?? DOIS_PI, letra: t } : { tipo: 'ponto', nome, xs };
  }
  const [n] = xs, k = constante(n);
  if (nome && k !== null) return { tipo: 'controle', nome, valor: k };
  if ((n.k === '<' || n.k === '>' || n.k === '<=' || n.k === '>=') && letras(n).size) {
    const m = sobra(n.k[0] === '<' ? menos(n.a, n.b) : menos(n.b, n.a), ['x', 'y'], c);
    return { tipo: 'implicita', n: m, op: '<', tres: false };
  }
  const u = [...letras(n)].filter((x) => !c.nomes.includes(x));
  if (nome || !u.length) return { tipo: 'conta', nome, n: sobra(n, [], c) };
  return doXY(n, 'y');
}
/** Valores dos controles, para as contas. */
export const controles = (os: Objeto[]): Letras => Object.fromEntries(os.flatMap((o) => (o.tipo === 'controle' ? [[o.nome, o.valor]] : [])));

type Tela = [number, number, number, number];
export const derivada = (n: N, x: string): N | null => { try { return derivar(n, x); } catch (e) { if (e instanceof ErroCalculo) return null; throw e; } };
/** y = f(x) já com os controles e o intervalo da linha: fora dele, não existe. */
export function funcaoDaLinha(o: Extract<Objeto, { tipo: 'funcao' }>, e: Letras, n = o.n): G {
  const f = funcaoDe(n, 'x', e);
  if (!o.x) return f;
  const [a, b] = o.x.map((k) => compilar(k)(e));
  return (x) => (x >= a && x <= b ? f(x) : NaN);
}
/** A mesma curva escrita como F(x, y) = 0. */
function igualZero(o: Objeto): N | null {
  if (o.tipo === 'funcao') return menos(letra('y'), o.n);
  if (o.tipo === 'deitada') return menos(letra('x'), o.n);
  return o.tipo === 'implicita' && !o.tres ? o.n : null;
}
/** Pontos comuns de duas linhas dentro da tela; null quando o app não sabe achar. */
export function encontros(p: Objeto, q: Objeto, tela: Tela, e: Letras): [number, number][] | null {
  const [x0, x1, y0, y1] = tela;
  if (p.tipo === 'funcao' && q.tipo === 'funcao') {
    const f = funcaoDaLinha(p, e), g = funcaoDaLinha(q, e), d = derivada(menos(p.n, q.n), 'x');
    return raizes((x) => f(x) - g(x), d && funcaoDe(d, 'x', e), x0, x1).map((x) => [x, limpa(f(x))]);
  }
  if (q.tipo === 'curva') [p, q] = [q, p];
  if (p.tipo === 'curva' && p.xs.length === 2) {
    const F = igualZero(q);
    if (!F) return null;
    const t = p.letra, h = trocar(F, { x: p.xs[0], y: p.xs[1] }), d = derivada(h, t), [X, Y] = p.xs.map((n) => funcaoDe(n, t, e)), [a, b] = p.t.map((n) => compilar(n)(e)), r: [number, number][] = [];
    for (const v of raizes(funcaoDe(h, t, e), d && funcaoDe(d, t, e), a, b)) { const x = limpa(X(v)), y = limpa(Y(v)); if (!r.some((k) => Math.hypot(k[0] - x, k[1] - y) < 1e-7 * (x1 - x0))) r.push([x, y]); }
    return r;
  }
  const F = igualZero(p), G = igualZero(q);
  if (!F || !G) return null;
  const dentro = [p, q].flatMap((o) => (o.tipo === 'funcao' ? [funcaoDaLinha(o, e)] : []));
  return cruzamentos(F, G, tela, e).filter(([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && dentro.every((f) => Number.isFinite(f(x))));
}

/** Pontos em que o plano tangente a z = f(x, y) é horizontal, classificados pela matriz hessiana. */
export function criticos(n: N, tela: Tela, e: Letras): { x: number; y: number; z: number; tipo: string }[] {
  const fx = derivar(n, 'x'), fy = derivar(n, 'y');
  if (!letras(fx).size || !letras(fy).size) return [];
  const k = { ...e }, [f, a, b, c] = [n, derivar(fx, 'x'), derivar(fx, 'y'), derivar(fy, 'y')].map(compilar);
  return cruzamentos(fx, fy, tela, e).map(([x, y]) => {
    k.x = x; k.y = y;
    const xx = a(k), d = xx * c(k) - b(k) ** 2;
    return { x, y, z: limpa(f(k)), tipo: Math.abs(d) < 1e-9 || Number.isNaN(d) ? 'não decidido pela hessiana' : d < 0 ? 'ponto de sela' : xx > 0 ? 'mínimo' : 'máximo' };
  });
}
const GAUSS = [[0.1834346424956498, 0.362683783378362], [0.525532409916329, 0.3137066458778873], [0.7966664774136267, 0.2223810344533745], [0.9602898564975363, 0.1012285362903763]].flatMap(([x, w]) => [[x, w], [-x, w]]);
/** Integral dupla num retângulo, por Gauss-Legendre; repete com a malha mais fina para saber se fechou. */
export function integralDupla(f: (x: number, y: number) => number, a: number, b: number, c: number, d: number): number {
  const conta = (n: number) => {
    const hx = (b - a) / n / 2, hy = (d - c) / n / 2; let s = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (const [p, w] of GAUSS) for (const [q, v] of GAUSS) s += w * v * f(a + hx * (2 * i + 1 + p), c + hy * (2 * j + 1 + q));
    return s * hx * hy;
  };
  const [g, h] = [conta(8), conta(21)];
  if (!Number.isFinite(h)) falha('A função não existe em todo o retângulo.');
  if (Math.abs(g - h) > 1e-4 * (Math.abs(h) + Math.abs((b - a) * (d - c)) * 1e-3)) falha('A conta não se acertou neste retângulo: a função muda depressa demais ou vai ao infinito.');
  return h;
}
