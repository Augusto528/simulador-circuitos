// Funções lógicas: ler expressão ou lista de mintermos, tabela-verdade e simplificação exata (Quine-McCluskey).
/** Valor em cada linha da tabela: 0, 1 ou 2 (tanto faz). A primeira variável é o bit mais alto. */
export interface Funcao { vars: string[]; saida: number[] }
/** Produto: nos bits de `mascara` a variável não aparece; nos outros vale o bit de `valor`. */
export interface Termo { valor: number; mascara: number }

export class ErroLogico extends Error {}
const MAX = 6;

/** Aceita A'B + C, !A & B | C, A ⊕ B, NAO/NOT não; ou mintermos: m(1,3,5) d(0,2), com Σ opcional. */
export function lerFuncao(texto: string): Funcao {
  const t = texto.replace(/\s+/g, '').replace(/^[A-Z]\w*=/i, '');
  if (!t) throw new ErroLogico("Escreva uma expressão, como A'B + C, ou os mintermos, como m(1,3,5,7).");
  const m = /^(?:Σ|S)?m\(([\d,]*)\)(?:\+?(?:Σ|S)?d\(([\d,]*)\))?$/i.exec(t);
  if (m) {
    const lista = (s = '') => s.split(',').filter(Boolean).map(Number), um = lista(m[1]), dc = lista(m[2]), maior = Math.max(3, ...um, ...dc), n = Math.ceil(Math.log2(maior + 1));
    if (n > MAX) throw new ErroLogico(`Até ${MAX} variáveis: o maior mintermo é ${2 ** MAX - 1}.`);
    if (um.some((k) => dc.includes(k))) throw new ErroLogico('Um mintermo não pode estar em m e em d ao mesmo tempo.');
    return { vars: [...'ABCDEF'].slice(0, n), saida: Array.from({ length: 2 ** n }, (_, i) => (um.includes(i) ? 1 : dc.includes(i) ? 2 : 0)) };
  }
  const s = t.toUpperCase(), vars = [...new Set(s.match(/[A-Z]/g) ?? [])].sort();
  if (!vars.length) throw new ErroLogico('A expressão não tem variável. Use letras de A a Z.');
  if (vars.length > MAX) throw new ErroLogico(`Até ${MAX} variáveis; esta tem ${vars.length}.`);
  let p = 0;
  type No = (l: number) => boolean;
  const ou = (): No => { let a = xou(); while (/[+|∨]/.test(s[p] ?? '')) { p++; if (s[p] === '|') p++; const x = a, y = xou(); a = (l) => x(l) || y(l); } return a; };
  const xou = (): No => { let a = e(); while (/[\^⊕]/.test(s[p] ?? '')) { p++; const x = a, y = e(); a = (l) => x(l) !== y(l); } return a; };
  const e = (): No => {
    let a = nao();
    for (;;) {
      if (/[*·.&∧]/.test(s[p] ?? '')) { p++; if (s[p] === '&') p++; } else if (!/[A-Z(!~¬01]/.test(s[p] ?? '')) return a;
      const x = a, y = nao(); a = (l) => x(l) && y(l);
    }
  };
  const nao = (): No => {
    if (/[!~¬]/.test(s[p] ?? '')) { p++; const x = nao(); return (l) => !x(l); }
    let a: No;
    const c = s[p];
    if (c === '(') { p++; a = ou(); if (s[p] !== ')') throw new ErroLogico('Falta fechar um parêntese.'); p++; }
    else if (c === '0' || c === '1') { p++; a = () => c === '1'; }
    else if (c && /[A-Z]/.test(c)) { p++; const b = vars.length - 1 - vars.indexOf(c); a = (l) => ((l >> b) & 1) === 1; }
    else throw new ErroLogico(c ? `Não esperava "${c}" na posição ${p + 1}.` : 'A expressão terminou antes da hora.');
    while (/['’]/.test(s[p] ?? '')) { p++; const x = a; a = (l) => !x(l); }
    return a;
  };
  const f = ou();
  if (p < s.length) throw new ErroLogico(`Não esperava "${s[p]}" na posição ${p + 1}.`);
  return { vars, saida: Array.from({ length: 2 ** vars.length }, (_, l) => Number(f(l))) };
}

const bits = (x: number) => { let n = 0; for (; x; x &= x - 1) n++; return n; };
export const cobre = (t: Termo, m: number) => (m & ~t.mascara) === t.valor;

/** Menor soma de produtos: menos termos e, no empate, menos letras. */
export function minimizar(n: number, saida: number[], alvo: 0 | 1 = 1): Termo[] {
  const um = saida.flatMap((v, i) => (v === alvo ? [i] : []));
  let atual = new Map(saida.flatMap((v, i): [string, Termo][] => (v === alvo || v === 2 ? [[`${i},0`, { valor: i, mascara: 0 }]] : [])));
  const primos: Termo[] = [];
  while (atual.size) {
    const usados = new Set<string>(), prox = new Map<string, Termo>();
    for (const [k, t] of atual) for (let b = 1; b < 1 << n; b <<= 1) {
      if (t.mascara & b || t.valor & b) continue;
      const par = `${t.valor | b},${t.mascara}`;
      if (!atual.has(par)) continue;
      usados.add(k); usados.add(par);
      const novo = { valor: t.valor, mascara: t.mascara | b };
      prox.set(`${novo.valor},${novo.mascara}`, novo);
    }
    for (const [k, t] of atual) if (!usados.has(k)) primos.push(t);
    atual = prox;
  }
  const custo = (ts: Termo[]) => ts.length * 100 + ts.reduce((s, t) => s + n - bits(t.mascara), 0);
  // Cobertura exata: sempre pelo mintermo que menos termos cobrem. Termos maiores primeiro, para cortar cedo.
  const uteis = primos.filter((t) => um.some((m) => cobre(t, m))).sort((a, b) => bits(b.mascara) - bits(a.mascara));
  let melhor: Termo[] = uteis, voltas = 0;
  const busca = (falta: number[], tem: Termo[]) => {
    if (!falta.length) { if (custo(tem) < custo(melhor)) melhor = tem; return; }
    // shortcut: com 5 ou 6 variáveis há funções com muitas saídas empatadas; passado o limite, vale a melhor achada até ali.
    if (custo(tem) + 100 >= custo(melhor) + n || ++voltas > 200000) return;
    let op: Termo[] | null = null;
    for (const m of falta) { const c = uteis.filter((t) => cobre(t, m)); if (!op || c.length < op.length) op = c; }
    for (const t of op!) busca(falta.filter((m) => !cobre(t, m)), [...tem, t]);
  };
  busca(um, []);
  return melhor;
}

/** Soma de produtos, como A'B + C. */
export function produtos(vars: string[], ts: Termo[]): string {
  if (!ts.length) return '0';
  const n = vars.length;
  return ts.map((t) => vars.map((v, i) => { const b = 1 << (n - 1 - i); return t.mascara & b ? '' : t.valor & b ? v : `${v}'`; }).join('') || '1').join(' + ');
}
/** Produto de somas, a partir dos termos que cobrem os zeros. */
export function somas(vars: string[], zeros: Termo[]): string {
  if (!zeros.length) return '1';
  const n = vars.length;
  return zeros.map((t) => {
    const l = vars.flatMap((v, i) => { const b = 1 << (n - 1 - i); return t.mascara & b ? [] : [t.valor & b ? `${v}'` : v]; });
    return !l.length ? '0' : l.length > 1 && zeros.length > 1 ? `(${l.join(' + ')})` : l.join(' + ');
  }).join('');
}

/** Ordem de Gray das linhas e colunas do mapa. */
export const GRAY = [0, 1, 3, 2];
/** Mapa de 2 a 4 variáveis: as primeiras nas linhas, as outras nas colunas. */
export function mapa(n: number) {
  const nl = n >> 1, nc = n - nl, lin = GRAY.slice(0, 2 ** nl), col = GRAY.slice(0, 2 ** nc);
  return { nl, nc, lin, col, casa: (l: number, c: number) => (lin[l] << nc) | col[c] };
}
