// Contas dos componentes em JSON. O texto vira funções montadas aqui mesmo: nada dele é executado como código.
export class ErroExpressao extends Error {}

/** O que as contas enxergam enquanto o circuito roda. */
export interface Ambiente {
  /** Tensão do nó em relação à referência do componente. */
  v: (no: string) => number;
  campo: (id: string) => number;
  mem: Record<string, number>; vetor: Record<string, Float64Array>;
  alto: Record<string, boolean>; antes: Record<string, boolean>;
  t: number; dt: number; byte: number; indice: number;
}
export interface Nomes { nos: string[]; pinos: string[]; campos: string[]; memoria: string[]; vetores: string[]; /** Opções de texto dos campos. */ textos: string[]; i2c?: boolean }
export interface Conta { (a: Ambiente): number; /** Depende do que acontece no circuito, e não só dos campos. */ viva: boolean }

type F = (a: Ambiente) => number;
const FUNCOES: Record<string, [n: number, f: (...x: number[]) => number]> = {
  sen: [1, Math.sin], cos: [1, Math.cos], tan: [1, Math.tan], atan: [1, Math.atan], atan2: [2, Math.atan2], exp: [1, Math.exp], ln: [1, Math.log], log10: [1, Math.log10],
  raiz: [1, Math.sqrt], abs: [1, Math.abs], sinal: [1, Math.sign], piso: [1, Math.floor], teto: [1, Math.ceil], arredonda: [1, Math.round],
  min: [2, Math.min], max: [2, Math.max], pot: [2, Math.pow], limita: [3, (x, a, b) => Math.min(b, Math.max(a, x))], bit: [2, (x, n) => Math.floor(x / 2 ** n) & 1], xou: [2, (a, b) => a ^ b],
};
// Quem escreve em inglês, como fazem os chats, também acerta.
const APELIDO: Record<string, string> = { sin: 'sen', sqrt: 'raiz', floor: 'piso', ceil: 'teto', round: 'arredonda', pow: 'pot', clamp: 'limita', sign: 'sinal', log: 'ln', xor: 'xou', high: 'alto', rising: 'sobe', falling: 'desce', v: 'V', if: 'se' };
const NIVEL = ['alto', 'sobe', 'desce'];
export const RESERVADOS = new Set([...Object.keys(FUNCOES), ...Object.keys(APELIDO), ...NIVEL, 'V', 'se', 't', 'dt', 'byte', 'indice', 'verdadeiro', 'falso', 'true', 'false', 'pi', 'acorda']);
export const FUNCOES_ACEITAS = ['V(PINO)', 'alto(PINO)', 'sobe(PINO)', 'desce(PINO)', 'se(cond, a, b)', ...Object.entries(FUNCOES).map(([n, [k]]) => `${n}(${['x', 'x, y', 'x, y, z'][k - 1]})`)];
/** Texto de opção vira um número que nenhuma conta comum alcança. */
export const numeroDoTexto = (textos: string[], s: string) => (/^-?\d+(\.\d+)?$/.test(s) ? Number(s) : 1e12 + textos.indexOf(s));

const BIN: Record<string, [nivel: number, f: (x: number, y: number) => number]> = {
  '|': [3, (x, y) => x | y], '&': [4, (x, y) => x & y], '==': [5, (x, y) => +(x === y)], '!=': [5, (x, y) => +(x !== y)], '<': [6, (x, y) => +(x < y)], '<=': [6, (x, y) => +(x <= y)], '>': [6, (x, y) => +(x > y)], '>=': [6, (x, y) => +(x >= y)],
  '<<': [7, (x, y) => x << y], '>>': [7, (x, y) => x >> y], '+': [8, (x, y) => x + y], '-': [8, (x, y) => x - y], '*': [9, (x, y) => x * y], '/': [9, (x, y) => x / y], '%': [9, (x, y) => x % y],
};

export function compilar(texto: string | number, n: Nomes): Conta {
  if (typeof texto === 'number') { if (!Number.isFinite(texto)) throw new ErroExpressao('o número não é válido.'); return Object.assign(() => texto, { viva: false }); }
  if (typeof texto !== 'string' || !texto.trim()) throw new ErroExpressao('falta a conta: escreva um número ou um texto como "V(A) * 2".');
  if (texto.length > 2000) throw new ErroExpressao('a conta passou de 2000 letras. Divida usando a memória.');
  let p = 0, viva = false, fundo = 0;
  const erro = (m: string) => new ErroExpressao(`${m} Está em "${texto.slice(0, 120)}", posição ${p + 1}.`);
  const espaco = () => { while (/\s/.test(texto[p] ?? '')) p++; };
  const come = (s: string) => { espaco(); if (!texto.startsWith(s, p)) return false; p += s.length; return true; };
  const exige = (s: string) => { if (!come(s)) throw erro(p < texto.length ? `Esperava "${s}" e encontrei "${texto[p]}".` : `Faltou "${s}".`); };
  const operador = () => { espaco(); const o = texto.slice(p, p + 2); if (o === '**') return ''; return BIN[o] ? o : BIN[texto[p]] && !['&&', '||'].includes(o) ? texto[p] : ''; };
  const lista = <T extends string>(xs: T[]) => xs.join(', ') || 'nenhum';

  const conta = (): F => {
    if (++fundo > 60) throw erro('Há parênteses demais, um dentro do outro.');
    const c = ou();
    let r = c;
    if (come('?')) { const a = conta(); exige(':'); const b = conta(); r = (e) => (c(e) ? a(e) : b(e)); }
    fundo--;
    return r;
  };
  const ou = (): F => { let a = eLogico(); while (come('||')) { const x = a, y = eLogico(); a = (e) => +(!!x(e) || !!y(e)); } return a; };
  const eLogico = (): F => { let a = binario(3); while (come('&&')) { const x = a, y = binario(3); a = (e) => +(!!x(e) && !!y(e)); } return a; };
  const binario = (nivel: number): F => {
    let a = unario();
    for (;;) {
      const o = operador();
      if (!o || BIN[o][0] < nivel) return a;
      p += o.length;
      const x = a, y = binario(BIN[o][0] + 1), f = BIN[o][1];
      a = (e) => f(x(e), y(e));
    }
  };
  const unario = (): F => {
    if (++fundo > 60) throw erro('Há sinais demais em sequência.');
    try {
      if (come('-')) { const a = unario(); return (e) => -a(e); }
      if (come('+')) return unario();
      if (texto.slice(p, p + 2) !== '!=' && come('!')) { const a = unario(); return (e) => +!a(e); }
      const a = atomo();
      if (come('**')) { const b = unario(); return (e) => a(e) ** b(e); }
      return a;
    } finally { fundo--; }
  };
  const noDe = (aceitos: string[], f: string) => {
    exige('(');
    const fim = texto.indexOf(')', p);
    if (fim < 0) throw erro('Faltou ")".');
    const nome = texto.slice(p, fim).trim().replace(/^["'](.*)["']$/, '$1');
    if (!aceitos.includes(nome)) throw erro(`${f}(${nome}): não existe esse nome. Existem: ${lista(aceitos)}.`);
    p = fim + 1; viva = true;
    return nome;
  };
  const atomo = (): F => {
    espaco();
    if (come('(')) { const a = conta(); exige(')'); return a; }
    const resto = texto.slice(p), num = /^(?:0x[\da-f]+|0b[01]+|(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/i.exec(resto);
    if (num) {
      p += num[0].length;
      if (/[A-Za-z_]/.test(texto[p] ?? '')) throw erro(`"${num[0]}${texto[p]}" não é um número. Escreva sem prefixo nem unidade: 4700 ou 4.7e3.`);
      const v = Number(num[0]); return () => v;
    }
    const str = /^(["'])(.*?)\1/.exec(resto);
    if (str) {
      if (!n.textos.includes(str[2])) throw erro(`O texto "${str[2]}" não é opção de nenhum campo. Opções: ${lista(n.textos)}.`);
      p += str[0].length; const v = numeroDoTexto(n.textos, str[2]); return () => v;
    }
    const id = /^[A-Za-z_]\w*/.exec(resto)?.[0];
    if (!id) throw erro(p >= texto.length ? 'A conta terminou antes da hora.' : texto[p] === '=' ? 'Para comparar, use ==.' : `Não esperava "${texto[p]}".`);
    p += id.length;
    if (n.memoria.includes(id)) { viva = true; return (e) => e.mem[id]; }
    if (n.campos.includes(id)) return (e) => e.campo(id);
    if (n.vetores.includes(id)) { exige('['); const i = conta(); exige(']'); viva = true; return (e) => e.vetor[id][Math.trunc(i(e))] ?? 0; }
    if (id === 't') { viva = true; return (e) => e.t; }
    if (id === 'dt') { viva = true; return (e) => e.dt; }
    if (id === 'pi' || id === 'PI') return () => Math.PI;
    if (id === 'true' || id === 'verdadeiro') return () => 1;
    if (id === 'false' || id === 'falso') return () => 0;
    if (id === 'byte' || id === 'indice') { if (!n.i2c) throw erro(`"${id}" só existe dentro de i2c.`); viva = true; return id === 'byte' ? (e) => e.byte : (e) => e.indice; }
    const f = Object.hasOwn(APELIDO, id) ? APELIDO[id] : id;
    if (f === 'V') { const k = noDe(n.nos, 'V'); return (e) => e.v(k); }
    if (NIVEL.includes(f)) { const k = noDe(n.pinos, f); return f === 'alto' ? (e) => +e.alto[k] : f === 'sobe' ? (e) => +(e.alto[k] && !e.antes[k]) : (e) => +(!e.alto[k] && e.antes[k]); }
    if (f === 'se' || Object.hasOwn(FUNCOES, f)) {
      const quer = f === 'se' ? 3 : FUNCOES[f][0], args: F[] = [];
      exige('('); do args.push(conta()); while (come(',') || come(';')); exige(')');
      // min e max aceitam quantos vierem.
      if (f === 'min' || f === 'max' ? args.length < 2 : args.length !== quer) throw erro(`${id} precisa de ${quer} valores e recebeu ${args.length}.`);
      if (f === 'se') return (e) => (args[0](e) ? args[1](e) : args[2](e));
      const g = f === 'min' ? Math.min : f === 'max' ? Math.max : FUNCOES[f][1];
      const [a, b, c] = args;
      return args.length === 1 ? (e) => g(a(e)) : args.length === 2 ? (e) => g(a(e), b(e)) : args.length === 3 ? (e) => g(a(e), b(e), c(e)) : (e) => g(...args.map((x) => x(e)));
    }
    if (n.pinos.includes(id)) throw erro(`"${id}" é um pino. Use V(${id}) para a tensão ou alto(${id}) para o nível.`);
    throw erro(`Não conheço "${id}". Campos: ${lista(n.campos)}. Memória: ${lista([...n.memoria, ...n.vetores.map((x) => `${x}[…]`)])}. Funções: ${FUNCOES_ACEITAS.map((x) => x.replace(/\(.*/, '')).join(', ')}.`);
  };

  const f = conta();
  espaco();
  if (p < texto.length) throw erro(texto[p] === '^' ? 'Use ** para potência e xou(a, b) para o ou-exclusivo.' : texto[p] === '=' ? 'Para comparar, use ==.' : `Não esperava "${texto[p]}".`);
  // Divisão por zero e afins não podem contaminar o circuito.
  return Object.assign((e: Ambiente) => { const x = f(e); return Number.isFinite(x) ? x : 0; }, { viva });
}
