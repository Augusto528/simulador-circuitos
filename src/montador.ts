// Montador do 8086. Aceita a sintaxe MASM/TASM/emu8086 e a do NASM, reconhecida pelo próprio texto.
import type { ErroLinha } from './compilador.ts';
import { BP, BX, CS, DI, DS, ES, SI, SS } from './cpu8086.ts';

export interface Simbolo { nome: string; seg: number; off: number; tam: number }
export interface Programa {
  blocos: { end: number; bytes: Uint8Array }[]; cs: number; ip: number; ss: number; sp: number; ds: number;
  /** Endereço linear do começo de cada instrução e a linha dela no texto. */
  linhas: Map<number, number>; simbolos: Simbolo[]; nasm: boolean; bytes: number;
}
export type Montagem = { ok: true; prog: Programa } | { ok: false; erros: ErroLinha[] };

/** Onde o programa é carregado: PSP em 0700:0000, como no emu8086. */
export const PSP = 0x700;

interface Tok { t: 'id' | 'num' | 'str' | 'op'; s: string; n: number }
interface Linha { n: number; k: Tok[] }
/** Valor de uma expressão ou operando. */
interface E { v: number; regs: number[]; reg?: number; w?: number; sreg?: number; over?: number; mem?: boolean; tam?: number; seg?: string; para?: string; indef?: boolean; str?: string; dist?: 'short' | 'near' | 'far'; longe?: number }
interface Simb { seg?: string; v: number; tam: number; far?: boolean; toks?: Tok[]; linha: number; nome: string; n?: number }
interface Seg { nome: string; grupo: string; pos: number; base: number; max: number; min: number; bytes: number[]; pilha: boolean; codigo: boolean; para: number }

class Erro extends Error {}
const erro = (m: string): never => { throw new Erro(m); };

const R16: Record<string, number> = { AX: 0, CX: 1, DX: 2, BX: 3, SP: 4, BP: 5, SI: 6, DI: 7 };
const R8: Record<string, number> = { AL: 0, CL: 1, DL: 2, BL: 3, AH: 4, CH: 5, DH: 6, BH: 7 };
const SR: Record<string, number> = { ES: 0, CS: 1, SS: 2, DS: 3 };
const TAM: Record<string, number> = { BYTE: 1, WORD: 2, DWORD: 4, DB: 1, DW: 2, DD: 4, RESB: 1, RESW: 2, RESD: 4 };
const ULA = ['ADD', 'OR', 'ADC', 'SBB', 'AND', 'SUB', 'XOR', 'CMP'];
const DESL: Record<string, number> = { ROL: 0, ROR: 1, RCL: 2, RCR: 3, SHL: 4, SAL: 4, SHR: 5, SAR: 7 };
const UM: Record<string, number> = { NOT: 2, NEG: 3, MUL: 4, IMUL: 5, DIV: 6, IDIV: 7 };
const SEM: Record<string, number> = {
  DAA: 0x27, DAS: 0x2f, AAA: 0x37, AAS: 0x3f, NOP: 0x90, CBW: 0x98, CWD: 0x99, WAIT: 0x9b, PUSHF: 0x9c, POPF: 0x9d, SAHF: 0x9e, LAHF: 0x9f,
  MOVSB: 0xa4, MOVSW: 0xa5, CMPSB: 0xa6, CMPSW: 0xa7, STOSB: 0xaa, STOSW: 0xab, LODSB: 0xac, LODSW: 0xad, SCASB: 0xae, SCASW: 0xaf,
  INTO: 0xce, IRET: 0xcf, HLT: 0xf4, CMC: 0xf5, CLC: 0xf8, STC: 0xf9, CLI: 0xfa, STI: 0xfb, CLD: 0xfc, STD: 0xfd,
};
const PREF: Record<string, number> = { LOCK: 0xf0, REPNE: 0xf2, REPNZ: 0xf2, REP: 0xf3, REPE: 0xf3, REPZ: 0xf3 };
const COND: Record<string, number> = {};
'JO JNO JB,JC,JNAE JNB,JNC,JAE JZ,JE JNZ,JNE JBE,JNA JA,JNBE JS JNS JP,JPE JNP,JPO JL,JNGE JNL,JGE JLE,JNG JG,JNLE'.split(' ').forEach((g, i) => g.split(',').forEach((k) => { COND[k] = i; }));
const LACO: Record<string, number> = { LOOPNE: 0xe0, LOOPNZ: 0xe0, LOOPE: 0xe1, LOOPZ: 0xe1, LOOP: 0xe2, JCXZ: 0xe3 };
const OUTRAS = ['MOV', 'PUSH', 'POP', 'XCHG', 'LEA', 'LDS', 'LES', 'TEST', 'INC', 'DEC', 'JMP', 'CALL', 'RET', 'RETN', 'RETF', 'INT', 'IN', 'OUT', 'XLAT', 'XLATB', 'AAM', 'AAD'];
const MNEM = new Set([...ULA, ...OUTRAS, ...[DESL, UM, SEM, PREF, COND, LACO].flatMap((t) => Object.keys(t))]);
const DADO = new Set(['DB', 'DW', 'DD', 'RESB', 'RESW', 'RESD']);
/** Segunda palavra que mostra que a primeira é um nome. */
const DEPOIS = new Set([...DADO, 'EQU', '=', 'PROC', 'ENDP', 'SEGMENT', 'ENDS', 'LABEL', 'MACRO', 'TIMES']);
const NOVAS: Record<string, string> = { PUSHA: 'PUSH de cada registrador', POPA: 'POP de cada registrador', ENTER: 'PUSH BP e MOV BP,SP', LEAVE: 'MOV SP,BP e POP BP', MOVZX: 'MOV e zerar a parte alta', MOVSX: 'CBW' };

function numero(s: string): number | null {
  const t = s.replace(/_/g, '');
  const p = (re: RegExp, b: number, c: string) => (re.test(c) ? parseInt(c, b) : null);
  if (/^0x/i.test(t)) return p(/^[0-9a-f]+$/i, 16, t.slice(2));
  if (/h$/i.test(t)) return p(/^[0-9a-f]+$/i, 16, t.slice(0, -1));
  if (/^0b[01]+$/i.test(t)) return parseInt(t.slice(2), 2);
  if (/b$/i.test(t)) return p(/^[01]+$/, 2, t.slice(0, -1));
  if (/[oq]$/i.test(t)) return p(/^[0-7]+$/, 8, t.slice(0, -1));
  return p(/^\d+$/, 10, t.replace(/d$/i, ''));
}

function separar(texto: string): Tok[] {
  const r: Tok[] = [], re = /\s+|;.*|(?<str>'(?:[^']|'')*'|"(?:[^"]|"")*")|(?<num>\d\w*)|(?<id>\$\$|%?%?[A-Za-z_@?.][\w@?.$]*|%%?\d+|\$)|(?<op><<|>>|[-+*/%&|^~[\](),:=<>!])/gy;
  let fim = 0;
  for (let m; (m = re.exec(texto)); ) {
    fim = re.lastIndex;
    const g = m.groups!;
    if (g.str !== undefined) { const a = g.str[0]; r.push({ t: 'str', s: g.str.slice(1, -1).replaceAll(a + a, a), n: 0 }); }
    else if (g.num !== undefined) { const n = numero(g.num); if (n === null) erro(`Não entendi o número "${g.num}". Hexadecimal termina com h, binário com b.`); r.push({ t: 'num', s: g.num, n: n! }); }
    else if (g.id !== undefined) r.push({ t: 'id', s: g.id, n: 0 });
    else if (g.op !== undefined) r.push({ t: 'op', s: g.op, n: 0 });
  }
  if (fim < texto.length) erro(/^['"]/.test(texto.slice(fim)) ? 'Faltou fechar as aspas.' : `Não entendi "${texto[fim]}".`);
  return r;
}

/** Tira as macros do texto e escreve o corpo no lugar de cada uso, com o número da linha de quem usou. */
function macros(ls: Linha[], erros: ErroLinha[]): Linha[] {
  const def = new Map<string, { par: string[]; corpo: Tok[][]; locais: string[] }>(), r: Linha[] = [];
  const up = (k?: Tok) => (k?.t === 'id' ? k.s.toUpperCase() : '');
  let aberta: { par: string[]; corpo: Tok[][]; locais: string[] } | null = null, uso = 0;
  const poe = (l: Linha, nivel: number) => {
    const k0 = l.k[0]?.s, rot = l.k[1]?.s === ':' ? 2 : 0, m = def.get(up(l.k[rot]));
    if (!m) { r.push(l); return; }
    if (nivel > 20) return void erros.push({ linha: l.n, texto: `A macro ${k0} chama a si mesma.` });
    if (rot) r.push({ n: l.n, k: l.k.slice(0, 2) });
    const args: Tok[][] = [[]]; let par = 0;
    for (const t of l.k.slice(rot + 1)) { if (t.s === '(' || t.s === '[') par++; if (t.s === ')' || t.s === ']') par--; if (t.t === 'op' && t.s === ',' && !par) args.push([]); else args.at(-1)!.push(t); }
    uso++;
    const troca = new Map<string, Tok[]>([...m.par.map((p, i): [string, Tok[]] => [p, args[i] ?? []]), ...m.locais.map((p): [string, Tok[]] => [p, [{ t: 'id', s: `??${uso}_${p}`, n: 0 }]])]);
    for (const c of m.corpo) poe({ n: l.n, k: c.flatMap((t) => (t.t !== 'id' ? [t] : troca.get(t.s.toUpperCase()) ?? (t.s.startsWith('%%') ? [{ ...t, s: `??${uso}_${t.s.slice(2)}` }] : [t]))) }, nivel + 1);
  };
  for (const l of ls) {
    const a = up(l.k[0]), b = up(l.k[1]);
    if (b === 'MACRO' || a === '%MACRO') {
      const n = l.k[2]?.n ?? 0;
      aberta = { par: a === '%MACRO' ? Array.from({ length: n }, (_, i) => `%${i + 1}`) : l.k.slice(2).filter((t) => t.t === 'id').map((t) => t.s.toUpperCase()), corpo: [], locais: [] };
      def.set(a === '%MACRO' ? b : a, aberta);
    } else if (a === 'ENDM' || a === '%ENDMACRO') aberta = null;
    else if (aberta) { if (a === 'LOCAL') aberta.locais.push(...l.k.slice(1).filter((t) => t.t === 'id').map((t) => t.s.toUpperCase())); else aberta.corpo.push(l.k); }
    else poe(l, 0);
  }
  return r;
}

export function montar(texto: string): Montagem {
  const erros: ErroLinha[] = [];
  let linhas: Linha[] = [];
  texto.split(/\r?\n/).forEach((t, i) => { try { const k = separar(t); if (k.length) linhas.push({ n: i + 1, k }); } catch (e) { erros.push({ linha: i + 1, texto: (e as Error).message }); } });
  linhas = macros(linhas, erros);
  if (erros.length) return { ok: false, erros };
  const m = new Montador(linhas);
  return m.montar();
}

class Montador {
  private simb = new Map<string, Simb>();
  private segs = new Map<string, Seg>();
  private longas = new Set<number>(); // linhas cujo salto ou deslocamento já precisou da forma longa
  private atual!: Seg;
  private nasm: boolean;
  private erros: ErroLinha[] = [];
  private final = false;
  private linhas: Linha[];
  private modelo = ''; private entrada: E | null = null; private proc: string[] = []; private assume = new Map<number, string>();
  private pai = ''; private i = 0; private k: Tok[] = []; private p = 0; private mapa: { seg: Seg; pos: number; linha: number }[] = [];
  private org100 = false; private acabou = false;

  constructor(linhas: Linha[]) {
    this.linhas = linhas;
    const up = (t?: Tok) => (t?.t === 'id' ? t.s.toUpperCase() : '');
    this.nasm = linhas.some(({ k }) => ['SEGMENT', 'SECTION', 'RESB', 'RESW', 'BITS', 'GLOBAL', 'TIMES', '..START'].includes(up(k[0])) || up(k[0])[0] === '%' || ['RESB', 'RESW', 'TIMES'].includes(up(k[1])) || (k[1]?.s === ':' && ['RESB', 'RESW', 'TIMES', 'DB', 'DW'].includes(up(k[2])))
      || k.some((t, i) => ['BYTE', 'WORD'].includes(up(t)) && k[i + 1]?.s === '['));
  }

  montar(): Montagem {
    let antes = '';
    for (let volta = 0; volta < 40; volta++) {
      this.passada();
      this.arrumar();
      const agora = JSON.stringify([[...this.simb].map(([k, s]) => [k, s.v, s.seg]), [...this.segs.values()].map((s) => [s.max, s.para, s.base]), this.longas.size]);
      if (agora === antes) break;
      antes = agora;
    }
    this.final = true;
    this.passada();
    if (!this.erros.length && !this.mapa.length) this.erros.push({ linha: 1, texto: 'Não há nenhuma instrução para executar.' });
    if (this.erros.length) return { ok: false, erros: this.erros };
    return { ok: true, prog: this.programa() };
  }

  private chave(n: string) { return this.nasm ? n : n.toUpperCase(); }
  private seg(nome: string, grupo = '', codigo = false): Seg {
    const c = nome.toUpperCase();
    let s = this.segs.get(c);
    if (!s) { s = { nome: c, grupo, pos: 0, base: 0, max: 0, min: Infinity, bytes: [], pilha: false, codigo, para: 0 }; this.segs.set(c, s); }
    return s;
  }
  /** Endereço de cada segmento: grupos (um segmento só, como num .COM) têm as partes em sequência. */
  private arrumar() {
    const lista = [...this.segs.values()], grupos = lista.filter((s) => s.grupo), ordem = (s: Seg) => (s.codigo ? 0 : /BSS/.test(s.nome) ? 2 : 1);
    let off = 0;
    for (const s of [...grupos].sort((a, b) => ordem(a) - ordem(b))) { s.base = off; off = (off + s.max + 1) & ~1; s.para = PSP; }
    let para = grupos.length ? PSP + 0x1000 : this.org100 && !lista.some((s) => s.pilha) && lista.length === 1 ? PSP : PSP + 0x10;
    for (const s of lista) if (!s.grupo) { s.para = para; para += (s.max + 15) >> 4; }
  }

  private passada() {
    for (const s of this.segs.values()) { s.pos = 0; s.max = 0; s.min = Infinity; s.bytes = []; }
    this.modelo = ''; this.entrada = null; this.proc = []; this.assume.clear(); this.pai = ''; this.mapa = []; this.acabou = false; this.org100 = false;
    if (this.final) this.erros = [];
    const vistos = new Set<string>();
    this.atual = undefined as unknown as Seg;
    for (this.i = 0; this.i < this.linhas.length && !this.acabou; this.i++) {
      const l = this.linhas[this.i];
      this.k = l.k; this.p = 0;
      try { this.linha(vistos); if (this.p < this.k.length) erro(`Sobrou "${this.k[this.p].s}" no fim da linha.`); }
      catch (e) { if (!(e instanceof Erro)) throw e; if (this.final) this.erros.push({ linha: l.n, texto: e.message }); }
    }
  }

  // ---- texto da linha
  private ver(d = 0) { return this.k[this.p + d]; }
  private pal(d = 0) { const t = this.k[this.p + d]; return t?.t === 'id' ? t.s.toUpperCase() : t?.t === 'op' && t.s === '=' ? '=' : ''; }
  private come(s: string) { const t = this.ver(); if (t && t.t !== 'str' && t.s.toUpperCase() === s) { this.p++; return true; } return false; }
  private exige(s: string) { if (!this.come(s)) erro(`Faltou "${s}"${this.ver() ? ` antes de "${this.ver().s}"` : ''}.`); }

  private aqui(): Seg {
    if (!this.atual) { this.atual = this.seg('_TEXT', 'COM', true); this.atual.pos = 0x100; this.org100 = true; }
    return this.atual;
  }
  private byte(...bs: number[]) {
    const s = this.aqui();
    for (const b of bs) { s.min = Math.min(s.min, s.pos); s.bytes[s.pos++] = b & 0xff; }
    s.max = Math.max(s.max, s.pos);
    if (s.pos > 0x10000) erro('O segmento passou de 64 KB.');
  }
  private pula(n: number) { const s = this.aqui(); if (n < 0 || s.pos + n > 0x10000) erro('Tamanho inválido.'); s.pos += n; s.max = Math.max(s.max, s.pos); }

  private define(nome: string, vistos: Set<string>, s: Omit<Simb, 'linha' | 'nome'>, livre = false) {
    if (nome.startsWith('.') && nome !== '..start') nome = this.pai + nome; else if (s.seg) this.pai = nome;
    const c = this.chave(nome), up = nome.toUpperCase();
    if (up in R16 || up in R8 || up in SR || MNEM.has(up)) erro(`"${nome}" é nome do processador e não pode ser rótulo.`);
    if (vistos.has(c) && !livre) erro(`"${nome}" já foi definido na linha ${this.simb.get(c)!.linha}.`);
    vistos.add(c);
    this.simb.set(c, { ...s, linha: this.linhas[this.i].n, nome });
  }

  private linha(vistos: Set<string>): void {
    // rótulo
    let tam = 0;
    const p0 = this.pal(), p1 = this.pal(1);
    const nomeado = this.ver().t === 'id' && !MNEM.has(p0) && !(p0 in PREF);
    if (nomeado && this.ver(1)?.s === ':' && this.ver(1).t === 'op') {
      const nome = this.ver().s; this.p += 2;
      const s = this.aqui();
      const d = this.pal();
      if (DADO.has(d) || (d === 'TIMES')) tam = TAM[d] ?? 1;
      this.define(nome, vistos, { seg: s.nome, v: s.base + s.pos, tam });
      if (nome.toUpperCase() === '..START') this.entrada = { v: s.base + s.pos, regs: [], seg: s.nome };
      if (!this.ver()) return;
    } else if (nomeado && DEPOIS.has(p1) && !DADO.has(p0) && !(this.nasm && (p0 === 'SEGMENT' || p0 === 'SECTION'))) {
      const nome = this.ver().s; this.p++;
      const d = p1;
      if (DADO.has(d) || d === 'TIMES') { const s = this.aqui(); this.define(nome, vistos, { seg: s.nome, v: s.base + s.pos, tam: TAM[d] ?? 1, n: 1 }); }
      else { this.p++; return this.nomeada(d, nome, vistos); }
    }
    if (this.come('TIMES')) {
      const n = this.constante(), ini = this.p;
      if (n < 0 || n > 0x10000) erro('Quantidade inválida no TIMES.');
      for (let k = 0; k < n; k++) { this.p = ini; this.instrucao(vistos); }
      if (!n) this.p = this.k.length;
      return;
    }
    this.instrucao(vistos);
  }

  /** nome EQU, PROC, SEGMENT… */
  private nomeada(d: string, nome: string, vistos: Set<string>) {
    const s = d === 'PROC' || d === 'LABEL' ? this.aqui() : this.atual;
    switch (d) {
      case 'EQU': case '=': {
        const resto = this.k.slice(this.p);
        if (!resto.length) erro('Faltou o valor.');
        // Com $ ou redefinível, o valor é o deste ponto; o resto vale onde for usado, e pode ser registrador ou memória.
        if (d === '=' || resto.some((t) => t.s === '$' || t.s === '$$')) { const e = this.expr(); this.define(nome, vistos, { v: e.v, seg: e.seg, tam: 0 }, d === '='); }
        else { this.define(nome, vistos, { v: 0, tam: 0, toks: resto }); this.p = this.k.length; }
        return;
      }
      case 'PROC': { const far = this.come('FAR'); if (!far) this.come('NEAR'); this.proc.push(far ? 'far' : 'near'); this.define(nome, vistos, { seg: s.nome, v: s.base + s.pos, tam: 0, far }); return; }
      case 'ENDP': this.proc.pop(); return;
      case 'LABEL': { const t = this.pal(); this.p++; this.define(nome, vistos, { seg: s.nome, v: s.base + s.pos, tam: TAM[t] ?? 0, far: t === 'FAR' }); return; }
      case 'SEGMENT': {
        const r = this.k.slice(this.p).map((t) => t.s.toUpperCase()); this.p = this.k.length;
        this.atual = this.seg(nome); if (r.includes('STACK')) this.atual.pilha = true; if (r.includes('CODE') || /COD|TEXT/i.test(nome)) this.atual.codigo = true;
        return;
      }
      case 'ENDS': return;
    }
  }

  private instrucao(vistos: Set<string>): void {
    const t = this.ver();
    if (!t) return;
    if (t.t !== 'id') erro(`Não entendi "${t.s}" no começo da linha.`);
    const d = this.pal(); this.p++;
    if (DADO.has(d)) return this.dados(d);
    if (!MNEM.has(d)) return this.diretiva(d, t.s, vistos);
    const s = this.aqui();
    if (this.final) this.mapa.push({ seg: s, pos: s.pos, linha: this.linhas[this.i].n });
    s.codigo = true;
    let m = d;
    while (m in PREF) { this.byte(PREF[m]); m = this.pal(); this.p++; if (!m) erro('Faltou a instrução depois do prefixo.'); if (!MNEM.has(m)) erro(`"${m}" não é uma instrução do 8086.`); }
    const ops: E[] = [];
    if (this.ver()) do ops.push(this.expr()); while (this.come(','));
    this.codifica(m, ops);
  }

  private diretiva(d: string, original: string, vistos: Set<string>): void {
    const resto = () => { this.p = this.k.length; };
    switch (d) {
      case 'ORG': { const v = this.constante(), s = this.atual ?? this.aqui(); s.pos = v - s.base; if (s.pos < 0) erro('ORG volta para trás.'); if (v === 0x100) this.org100 = true; return; }
      case '.MODEL': this.modelo = this.pal(); return resto();
      case '.CODE': case '.DATA': case '.DATA?': case '.CONST': {
        const cod = d === '.CODE', nome = cod ? '_TEXT' : '_DATA';
        this.atual = this.seg(nome, this.modelo === 'TINY' ? 'COM' : '', cod);
        if (this.modelo === 'TINY' && cod) this.org100 = true;
        return resto();
      }
      case '.STACK': { const s = this.seg('STACK'); s.pilha = true; s.max = this.ver() ? this.constante() : 1024; return; }
      case 'SEGMENT': case 'SECTION': {
        const nome = this.ver()?.s ?? erro('Faltou o nome do segmento.'); this.p++;
        const r = this.k.slice(this.p).map((t) => t.s.toUpperCase()), cod = /COD|TEXT/i.test(nome); resto();
        const novo = !this.segs.has(nome.toUpperCase()), org = this.org100;
        const ponto = nome.startsWith('.');
        // ORG antes de "section .text" vale para ela.
        if (ponto && org && this.segs.get('_TEXT')?.max === 0) this.segs.delete('_TEXT');
        this.atual = this.seg(nome, ponto ? 'COM' : '', cod);
        if (ponto && cod && !this.atual.pos) { this.atual.pos = 0x100; this.org100 = true; }
        if (novo && r.includes('STACK')) this.atual.pilha = true;
        return;
      }
      case 'END': if (this.ver()) this.entrada = this.expr(); this.acabou = true; return;
      case 'ENDS': case 'ENDP': return;
      case 'ASSUME':
        do { const r = SR[this.pal()]; this.p++; this.exige(':'); const n = this.pal(); this.p++; if (n === 'SEG') this.p++; if (r !== undefined) this.assume.set(r, n); } while (this.come(','));
        return;
      case '%DEFINE': { const n = this.ver()?.s ?? erro('Faltou o nome.'); this.p++; const k = this.k.slice(this.p); resto(); return this.define(n, vistos, { v: 0, tam: 0, toks: k }, true); }
      case '.STARTUP': { const s = this.aqui(); this.entrada = { v: s.base + s.pos, regs: [], seg: s.nome }; if (this.modelo !== 'TINY') { const p = this.segs.get('_DATA')?.para ?? 0; this.byte(0xb8, p, p >> 8, 0x8e, 0xd8); } return; }
      case '.EXIT': this.byte(0xb8, this.ver() ? this.constante() : 0, 0x4c, 0xcd, 0x21); return;
      case 'EVEN': case 'ALIGN': { const n = d === 'EVEN' ? 2 : this.constante(), s = this.aqui(); while (n > 1 && s.pos % n) this.byte(s.codigo ? 0x90 : 0); return; }
      case 'BITS': case 'USE16': case 'CPU': case 'GLOBAL': case 'PUBLIC': case 'TITLE': case 'PAGE': case 'NAME': case 'GROUP': case '.8086': case 'SUBTTL': return resto();
      case 'INCLUDE': case '%INCLUDE': return erro('Este app monta um arquivo só: cole aqui o conteúdo do arquivo incluído.');
      case 'EXTRN': case 'EXTERN': return erro('Este app monta um arquivo só: escreva aqui a rotina externa.');
    }
    if (d in NOVAS) erro(`${d} não existe no 8086. Use ${NOVAS[d]}.`);
    if (/^\.[1-6]86/.test(d)) erro('Este simulador é do 8086: tire esta linha.');
    if (/^(MOVS|CMPS|LODS|STOS|SCAS)$/.test(d)) erro(`Use ${d}B para byte ou ${d}W para palavra.`);
    if (this.ver() || !/^[a-z_]\w*$/i.test(original)) erro(`"${original}" não é uma instrução do 8086 nem uma diretiva que eu conheça.`);
    erro(`"${original}" não é uma instrução. Se for um rótulo, ponha dois-pontos: ${original}:`);
  }

  // ---- dados
  private dados(d: string) {
    const n = TAM[d];
    if (d.startsWith('RES')) return this.pula(n * this.constante());
    do this.item(n); while (this.come(','));
  }
  private item(n: number): void {
    const t = this.ver();
    if (!t) erro('Faltou um valor.');
    if (t.t === 'id' && t.s === '?') { this.p++; return this.byte(...Array(n).fill(0)); }
    if (t.t === 'str' && (t.s.length > n || (n === 1 && t.s.length !== 1)) && (!this.ver(1) || this.ver(1).s === ',' || this.ver(1).s === ')')) {
      if (n > 1 && !this.nasm) erro('Texto só cabe em DB.');
      this.p++;
      const b = latin(t.s); while (b.length % n) b.push(0);
      return this.byte(...b);
    }
    const e = this.expr();
    if (this.come('DUP')) {
      if (e.v < 0 || e.v > 0x10000) erro('Quantidade inválida no DUP.');
      this.exige('(');
      const ini = this.p;
      for (let k = 0; k < Math.max(1, e.v); k++) { this.p = ini; const s = this.aqui(), pos = s.pos; do this.item(n); while (this.come(',')); if (!e.v) s.pos = pos; }
      return this.exige(')');
    }
    if (e.regs.length || e.reg !== undefined || e.sreg !== undefined) erro('Registrador não pode entrar em dados.');
    if (n === 1 && (e.v < -128 || e.v > 255) && !e.indef) erro(`${e.v} não cabe em um byte.`);
    if (n === 2 && (e.v < -32768 || e.v > 65535)) erro(`${e.v} não cabe em uma palavra.`);
    if (n === 4 && e.seg) { const p = this.segs.get(e.seg)!.para; return this.byte(e.v, e.v >> 8, p, p >> 8); }
    this.byte(...Array.from({ length: n }, (_, k) => Math.floor(e.v / 256 ** k)));
  }

  // ---- expressões
  private constante(): number { const e = this.expr(); if (e.regs.length || e.reg !== undefined || (e.indef && this.final)) erro('Aqui precisa ser um número já conhecido.'); return e.v; }
  private expr(): E { return this.binario(0); }
  private binario(nivel: number): E {
    if (nivel === 5) return this.unario();
    const ops = [['OR', '|', 'XOR', '^'], ['AND', '&'], ['SHL', '<<', 'SHR', '>>'], ['+', '-'], ['*', '/', 'MOD', '%']][nivel];
    let a = this.binario(nivel + 1);
    for (;;) {
      const t = this.ver(), o = t && t.t !== 'str' ? t.s.toUpperCase() : '';
      if (!ops.includes(o)) return a;
      this.p++;
      const b = this.binario(nivel + 1);
      if (o === '+') { a = this.mais(a, b); continue; }
      if (o === '-') { if (b.regs.length || b.reg !== undefined) erro('Não dá para subtrair registrador num endereço.'); a = a.seg && a.seg === b.seg ? { v: a.v - b.v, regs: a.regs, indef: a.indef || b.indef } : { ...a, v: a.v - b.v, indef: a.indef || b.indef }; continue; }
      if (a.regs.length || b.regs.length || a.reg !== undefined || b.reg !== undefined) erro(`"${o}" não funciona com registrador: a conta é feita ao montar.`);
      const [x, y] = [a.v, b.v];
      if ('/%MOD'.includes(o) && !y) { if (this.final) erro('Divisão por zero na expressão.'); return { v: 0, regs: [], indef: true }; }
      const v = ({ OR: x | y, '|': x | y, XOR: x ^ y, '^': x ^ y, AND: x & y, '&': x & y, SHL: x << y, '<<': x << y, SHR: x >>> y, '>>': x >>> y, '*': x * y, '/': Math.trunc(x / y), MOD: x % y, '%': x % y } as Record<string, number>)[o];
      a = { v, regs: [], indef: a.indef || b.indef };
    }
  }
  private mais(a: E, b: E): E {
    if (a.reg !== undefined || b.reg !== undefined || a.sreg !== undefined || b.sreg !== undefined) erro('Registrador só entra em conta dentro de colchetes.');
    return { ...b, ...a, v: a.v + b.v, regs: [...a.regs, ...b.regs], mem: a.mem || b.mem, seg: a.seg ?? b.seg, over: a.over ?? b.over, tam: a.tam ?? b.tam, indef: a.indef || b.indef, para: a.para ?? b.para, dist: a.dist ?? b.dist };
  }
  private unario(): E {
    const t = this.ver();
    if (!t) return erro('Faltou um operando.');
    const s = t.t === 'str' ? '' : t.s.toUpperCase();
    const nega = (f: (v: number) => number): E => { this.p++; const e = this.unario(); if (e.regs.length || e.reg !== undefined) erro('Registrador não aceita esta conta.'); return { ...e, v: f(e.v), seg: undefined, mem: false }; };
    switch (s) {
      case '-': return nega((v) => -v);
      case '+': this.p++; return this.unario();
      case 'NOT': case '~': return nega((v) => ~v);
      case 'LOW': return nega((v) => v & 0xff);
      case 'HIGH': return nega((v) => (v >> 8) & 0xff);
      case 'OFFSET': { this.p++; const e = this.unario(); return { v: e.v, regs: [], seg: e.seg, indef: e.indef, ...(e.seg && { tam: undefined }) }; }
      case 'SEG': { this.p++; const e = this.unario(); return { v: e.seg ? this.segs.get(e.seg)?.para ?? 0 : e.v, regs: [], para: e.seg ?? '?', indef: e.indef }; }
      case 'TYPE': { this.p++; return { v: this.unario().tam ?? 0, regs: [] }; }
      case 'BYTE': case 'WORD': case 'DWORD': case 'NEAR': case 'FAR': case 'SHORT': {
        this.p++; this.come('PTR');
        const e = this.binario(3); // vale para "BYTE PTR x+1"
        if (s in TAM) { if (e.reg !== undefined && e.w !== TAM[s] - 1) erro(`O registrador não é do tamanho ${s}.`); return { ...e, tam: TAM[s], ...(!this.nasm && !e.mem && e.seg && { mem: true }) }; }
        return { ...e, dist: s.toLowerCase() as E['dist'] };
      }
      case 'STRICT': this.p++; return this.unario();
    }
    let e = this.primario();
    // var[bx], [bx][si], [bx].campo não existe; soma o que vier entre colchetes.
    while (this.ver()?.s === '[' && this.ver().t === 'op') e = this.mais(e, this.primario());
    return e;
  }
  private primario(): E {
    const t = this.ver();
    this.p++;
    if (t.t === 'num') return this.depois({ v: t.n, regs: [] });
    if (t.t === 'str') { const b = latin(t.s); if (b.length > 2 || !b.length) erro('Texto longo só pode aparecer em DB.'); return { v: b.length === 1 ? b[0] : this.nasm ? b[0] | (b[1] << 8) : (b[0] << 8) | b[1], regs: [] }; }
    if (t.t === 'op') {
      if (t.s === '(') { const e = this.expr(); this.exige(')'); return e; }
      if (t.s === '[') {
        const dentro = this.dentro(); this.exige(']');
        return { ...dentro, mem: true };
      }
      return erro(`Não entendi "${t.s}".`);
    }
    const n = t.s.toUpperCase();
    if (n in R16) return { v: 0, regs: [], reg: R16[n], w: 1 };
    if (n in R8) return { v: 0, regs: [], reg: R8[n], w: 0 };
    if (n in SR) { if (this.come(':')) { const e = this.unario(); return { ...e, over: SR[n], mem: true }; } return { v: 0, regs: [], sreg: SR[n] }; }
    if (/^E(AX|BX|CX|DX|SI|DI|SP|BP|IP)$|^[FG]S$|^R[A-Z0-9]X$/.test(n)) erro(`${n} não existe no 8086, que só tem registradores de 16 e 8 bits.`);
    if (n === '$') { const s = this.aqui(); return { v: s.base + s.pos, regs: [], seg: s.nome }; }
    if (n === '$$') { const s = this.aqui(); return { v: s.base, regs: [], seg: s.nome }; }
    if (n === '@DATA' || n === '@CODE') { const nome = n === '@DATA' ? '_DATA' : '_TEXT'; return { v: this.segs.get(nome)?.para ?? (this.final ? erro(`Não há ${n === '@DATA' ? '.DATA' : '.CODE'} no programa.`) : 0), regs: [], para: nome }; }
    const nome = t.s.startsWith('.') && !t.s.startsWith('..') ? this.pai + t.s : t.s, s = this.simb.get(this.chave(nome));
    if (s?.toks) {
      const [k, p] = [this.k, this.p]; this.k = s.toks; this.p = 0;
      if (++this.fundo > 30) { this.fundo = 0; erro(`"${t.s}" é definido por ele mesmo.`); }
      let e: E;
      try { e = this.expr(); if (this.p < this.k.length) erro(`Não entendi a definição de "${t.s}".`); } finally { this.k = k; this.p = p; this.fundo = Math.max(0, this.fundo - 1); }
      return e;
    }
    if (s) return this.depois({ v: s.v, regs: [], seg: s.seg, ...(!this.nasm && s.tam && { mem: true, tam: s.tam }), ...(s.far && { dist: 'far' }) });
    const g = this.segs.get(n);
    if (g) return { v: g.para, regs: [], para: g.nome };
    if (this.final) erro(MNEM.has(n) ? `"${t.s}" está no lugar de um operando.` : `"${t.s}" não foi definido.`);
    return { v: 0, regs: [], indef: true };
  }
  private fundo = 0;
  /** segmento:deslocamento com números. */
  private depois(e: E): E { if (this.ver()?.s === ':' && this.ver().t === 'op') { this.p++; const o = this.expr(); return { v: o.v, regs: [], longe: e.v }; } return e; }
  /** Dentro dos colchetes os registradores somam ao endereço. */
  private dentro(): E {
    const era = this.k, ini = this.p;
    let fim = ini, n = 0;
    for (; fim < era.length; fim++) { if (era[fim].t !== 'op') continue; if (era[fim].s === '[') n++; if (era[fim].s === ']' && !n--) break; }
    if (fim >= era.length) erro('Faltou fechar o colchete.');
    let over: number | undefined;
    if (this.pal() in SR && this.ver(1)?.s === ':') { over = SR[this.pal()]; this.p += 2; }
    const regs: number[] = [], troca: Tok[] = [];
    for (let k = this.p; k < fim; k++) {
      const t = era[k], r = t.t === 'id' ? this.registrador(t.s) : undefined;
      if (r === undefined) { troca.push(t); continue; }
      const ant = era[k - 1];
      if (k > this.p && ant.t === 'op' && !['+', '('].includes(ant.s)) erro('Só dá para somar registrador num endereço.');
      if (![BX, BP, SI, DI].includes(r)) erro(`[${t.s}] não endereça memória no 8086. Só BX, BP, SI e DI.`);
      regs.push(r); troca.push({ t: 'num', s: '0', n: 0 });
    }
    this.k = troca; this.p = 0;
    let e: E;
    try { e = this.expr(); if (this.p < troca.length) erro(`Não entendi "${troca[this.p].s}" dentro dos colchetes.`); } finally { this.k = era; this.p = fim; }
    return { ...e, regs: [...e.regs, ...regs], over: over ?? e.over, reg: undefined };
  }
  private registrador(s: string): number | undefined {
    const u = s.toUpperCase();
    if (u in R16) return R16[u];
    if (u in R8 || u in SR) return erro(`[${s}] não endereça memória no 8086. Só BX, BP, SI e DI.`);
    const d = this.simb.get(this.chave(s))?.toks;
    return d?.length === 1 && d[0].t === 'id' && d[0].s.toUpperCase() in R16 ? R16[d[0].s.toUpperCase()] : undefined;
  }

  // ---- código
  private assumido(seg: string): number | undefined {
    const m = new Map(this.assume);
    if (this.modelo && this.modelo !== 'TINY') { m.set(DS, m.get(DS) ?? '_DATA'); m.set(CS, m.get(CS) ?? '_TEXT'); }
    return [DS, ES, SS, CS].find((r) => { const a = m.get(r); return a === seg || (a === '@DATA' && seg === '_DATA') || (a === '@CODE' && seg === '_TEXT'); });
  }
  private modrm(op: number[], reg: number, e: E, depois: number[] = []) {
    if (e.reg !== undefined) return this.byte(...op, 0xc0 | (reg << 3) | e.reg, ...depois);
    const g = [...e.regs].sort((a, b) => a - b).join(), rm = { '3,6': 0, '3,7': 1, '5,6': 2, '5,7': 3, '6': 4, '7': 5, '5': 6, '3': 7 }[g];
    if (g && rm === undefined) erro('Endereço impossível no 8086: some no máximo um entre BX e BP com um entre SI e DI.');
    const padrao = e.regs.includes(BP) ? SS : DS;
    let over = e.over;
    if (over === undefined && e.seg && !this.nasm && !e.regs.includes(BP)) over = this.assumido(e.seg);
    if (over !== undefined && (this.nasm || over !== padrao)) this.byte(0x26 | (over << 3));
    const d = (e.v << 16) >> 16, l = this.linhas[this.i].n;
    if (!g) return this.byte(...op, (reg << 3) | 6, d, d >> 8, ...depois);
    if (d < -128 || d > 127) this.longas.add(-l);
    if (this.longas.has(-l)) return this.byte(...op, 0x80 | (reg << 3) | rm!, d, d >> 8, ...depois);
    if (d || g === '5') return this.byte(...op, 0x40 | (reg << 3) | rm!, d, ...depois);
    this.byte(...op, (reg << 3) | rm!, ...depois);
  }
  private imediato(e: E, w: number): number[] {
    if (e.longe !== undefined) erro('segmento:deslocamento só serve em JMP e CALL.');
    if (w ? e.v < -32768 || e.v > 65535 : e.v < -128 || e.v > 255) { if (this.final) erro(`${e.v} não cabe em ${w ? '16' : '8'} bits.`); }
    if (!w && (e.seg || e.para)) erro('Endereço tem 16 bits e não cabe num registrador ou byte de 8.');
    return w ? [e.v, e.v >> 8] : [e.v];
  }
  private relativo(e: E, tam: number) { const s = this.aqui(); return e.v - (s.base + s.pos + tam); }

  private codifica(m: string, ops: E[]) {
    const [a, b] = ops, n = ops.length, q = (k: number) => { if (n !== k) erro(`${m} usa ${k === 0 ? 'nenhum operando' : k === 1 ? '1 operando' : `${k} operandos`}.`); };
    const rm = (e: E) => e.reg !== undefined || !!e.mem, imm = (e: E) => !rm(e) && e.sreg === undefined;
    /** Largura do par: 0 byte, 1 palavra. */
    const larg = (...es: E[]): number => {
      const ws = es.filter((e) => e.reg !== undefined).map((e) => e.w!), ts = es.filter((e) => e.reg === undefined && e.mem && e.tam).map((e) => (e.tam === 1 ? 0 : 1));
      if (new Set(ws).size > 1) erro('Os dois registradores precisam ter o mesmo tamanho.');
      if (ws.length) { if (ts.length && ts[0] !== ws[0] && this.final) erro(`O registrador tem ${ws[0] ? 16 : 8} bits e a variável tem ${ts[0] ? 16 : 8}. Se for de propósito, use ${ws[0] ? 'WORD' : 'BYTE'}${this.nasm ? '' : ' PTR'}.`); return ws[0]; }
      const im = es.find((e) => imm(e) && e.tam);
      if (ts.length) return ts[0];
      if (im) return im.tam === 1 ? 0 : 1;
      if (this.final) erro(`Não sei se é byte ou palavra: escreva ${this.nasm ? 'BYTE ou WORD' : 'BYTE PTR ou WORD PTR'} antes do operando de memória.`);
      return 1;
    };
    const dupla = () => { if (a.mem && b.mem && a.reg === undefined && b.reg === undefined) erro(`${m} não aceita memória nos dois operandos. Passe por um registrador.`); };
    const fixo = (e: E) => !!(e.seg || e.para || e.indef);

    if (m in SEM) { q(0); return this.byte(SEM[m]); }
    if (m === 'AAM' || m === 'AAD') { if (n > 1) q(1); return this.byte(m === 'AAM' ? 0xd4 : 0xd5, a ? a.v : 10); }
    if (m === 'XLAT' || m === 'XLATB') return this.byte(0xd7);
    if (m in COND || m in LACO) {
      q(1);
      if (rm(a)) erro(`${m} precisa de um rótulo.`);
      const l = this.linhas[this.i].n, d = this.relativo(a, 2), cabe = d >= -128 && d <= 127;
      if (m in LACO) { if (!cabe && this.final && !a.indef) erro(`O destino está a ${d} bytes e ${m} só alcança 127.`); return this.byte(LACO[m], d); }
      if (!cabe && !a.indef) this.longas.add(l);
      if (!this.longas.has(l)) return this.byte(0x70 | COND[m], d);
      // Longe demais para o 8086: condição contrária pulando um JMP.
      const g = this.relativo(a, 5);
      return this.byte(0x70 | (COND[m] ^ 1), 3, 0xe9, g, g >> 8);
    }
    const alu = ULA.indexOf(m);
    if (alu >= 0) {
      q(2); dupla();
      if (!rm(a)) erro('O primeiro operando precisa ser registrador ou memória.');
      if (b.sreg !== undefined) erro(`${m} não aceita registrador de segmento.`);
      const w = larg(a, b);
      if (b.reg !== undefined) return this.modrm([8 * alu + w], b.reg, a);
      if (b.mem) return this.modrm([8 * alu + 2 + w], a.reg!, b);
      const im = this.imediato(b, w), curto = w && !fixo(b) && ((b.v << 16) >> 16) >= -128 && ((b.v << 16) >> 16) <= 127;
      if (curto && !(b.tam === 2)) return this.modrm([0x83], alu, a, [b.v]);
      if (a.reg === 0) return this.byte(8 * alu + 4 + w, ...im);
      return this.modrm([0x80 + w], alu, a, im);
    }
    if (m in DESL) {
      q(2);
      if (!rm(a)) erro('O primeiro operando precisa ser registrador ou memória.');
      const cl = b.reg === 1 && b.w === 0;
      if (!cl && !(imm(b) && b.v === 1)) { if (this.final) erro(`No 8086, ${m} desloca 1 ou CL. Ponha a quantidade em CL.`); }
      return this.modrm([(cl ? 0xd2 : 0xd0) + larg(a)], DESL[m], a);
    }
    if (m in UM) { q(1); if (!rm(a)) erro(`${m} precisa de registrador ou memória.`); return this.modrm([0xf6 + larg(a)], UM[m], a); }

    switch (m) {
      case 'MOV': {
        q(2); dupla();
        if (a.sreg !== undefined || b.sreg !== undefined) {
          const [s, o, op] = a.sreg !== undefined ? [a.sreg, b, 0x8e] : [b.sreg!, a, 0x8c];
          if (o.sreg !== undefined) erro('Não há MOV entre dois registradores de segmento. Passe por AX.');
          if (!rm(o)) erro(op === 0x8e ? 'Registrador de segmento não recebe número direto. Passe por AX.' : 'O destino precisa ser registrador ou memória.');
          if (op === 0x8e && s === CS) erro('MOV para CS não é permitido.');
          if (o.reg !== undefined && !o.w) erro('Registrador de segmento tem 16 bits.');
          return this.modrm([op], s, o);
        }
        if (!rm(a)) erro('O destino do MOV precisa ser registrador ou memória.');
        const w = larg(a, b), direto = (e: E) => e.reg === undefined && !e.regs.length;
        const over = (e: E) => { const o = e.over ?? (e.seg && !this.nasm ? this.assumido(e.seg) : undefined); if (o !== undefined && (this.nasm || o !== DS)) this.byte(0x26 | (o << 3)); };
        if (b.mem && a.reg === 0 && direto(b)) { over(b); return this.byte(0xa0 + w, b.v, b.v >> 8); }
        if (a.mem && b.reg === 0 && direto(a)) { over(a); return this.byte(0xa2 + w, a.v, a.v >> 8); }
        if (b.reg !== undefined) return this.modrm([0x88 + w], b.reg, a);
        if (b.mem) return this.modrm([0x8a + w], a.reg!, b);
        if (a.reg !== undefined) return this.byte(0xb0 | (w << 3) | a.reg, ...this.imediato(b, w));
        return this.modrm([0xc6 + w], 0, a, this.imediato(b, w));
      }
      case 'PUSH': case 'POP': {
        q(1);
        const po = m === 'POP';
        if (a.sreg !== undefined) { if (po && a.sreg === CS) erro('POP CS não é permitido.'); return this.byte((po ? 7 : 6) | (a.sreg << 3)); }
        if (!rm(a)) erro(`O 8086 não tem ${m} de número. Passe por um registrador.`);
        if (a.reg !== undefined) { if (!a.w) erro(`${m} trabalha com 16 bits.`); return this.byte((po ? 0x58 : 0x50) | a.reg); }
        if (a.tam === 1) erro(`${m} trabalha com 16 bits.`);
        return this.modrm([po ? 0x8f : 0xff], po ? 0 : 6, a);
      }
      case 'XCHG': {
        q(2); dupla();
        if (!rm(a) || !rm(b)) erro('XCHG troca registrador com registrador ou memória.');
        const w = larg(a, b);
        if (w && a.reg !== undefined && b.reg !== undefined && (a.reg === 0 || b.reg === 0)) return this.byte(0x90 | (a.reg || b.reg));
        return a.reg !== undefined ? this.modrm([0x86 + w], a.reg, b) : this.modrm([0x86 + w], b.reg!, a);
      }
      case 'TEST': {
        q(2); dupla();
        const w = larg(a, b);
        if (b.reg !== undefined) return this.modrm([0x84 + w], b.reg, a);
        if (b.mem) return this.modrm([0x84 + w], a.reg!, b);
        if (a.reg === 0) return this.byte(0xa8 + w, ...this.imediato(b, w));
        return this.modrm([0xf6 + w], 0, a, this.imediato(b, w));
      }
      case 'LEA': case 'LDS': case 'LES':
        q(2);
        if (a.reg === undefined || !a.w || !(b.mem || (b.seg && m === 'LEA')) || b.reg !== undefined) erro(`${m} usa um registrador de 16 bits e um endereço de memória.`);
        return this.modrm([m === 'LEA' ? 0x8d : m === 'LES' ? 0xc4 : 0xc5], a.reg!, m === 'LEA' ? { ...b, over: undefined, seg: undefined } : b);
      case 'INC': case 'DEC': {
        q(1);
        if (!rm(a)) erro(`${m} precisa de registrador ou memória.`);
        const k = m === 'DEC' ? 1 : 0;
        if (a.reg !== undefined && a.w) return this.byte(0x40 | (k << 3) | a.reg);
        return this.modrm([0xfe + larg(a)], k, a);
      }
      case 'JMP': case 'CALL': return this.vai(m === 'CALL', a, n);
      case 'RET': case 'RETN': case 'RETF': {
        const far = m === 'RETF' || (m === 'RET' && this.proc.at(-1) === 'far');
        if (!n) return this.byte(far ? 0xcb : 0xc3);
        q(1); return this.byte(far ? 0xca : 0xc2, ...this.imediato(a, 1));
      }
      case 'INT': q(1); if (!imm(a) || a.v < 0 || a.v > 255) erro('INT usa um número de 0 a 255.'); return a.v === 3 && !this.nasm ? this.byte(0xcc) : this.byte(0xcd, a.v);
      case 'IN': case 'OUT': {
        q(2);
        const [ac, porta] = m === 'IN' ? [a, b] : [b, a], dx = porta.reg === 2 && porta.w === 1, op = m === 'IN' ? 0xe4 : 0xe6;
        if (ac.reg !== 0) erro(`${m} só ${m === 'IN' ? 'lê para' : 'escreve de'} AL ou AX.`);
        if (dx) return this.byte(op + 8 + ac.w!);
        if (rm(porta)) erro('A porta precisa ser um número ou DX.');
        if (porta.v < 0 || porta.v > 255) erro('Porta acima de 255 precisa ir em DX.');
        return this.byte(op + ac.w!, porta.v);
      }
    }
  }

  private vai(chama: boolean, a: E, n: number) {
    if (n !== 1) erro('Diga só o destino.');
    if (a.reg !== undefined) { if (!a.w) erro('O destino precisa ter 16 bits.'); return this.modrm([0xff], chama ? 2 : 4, a); }
    if (a.mem) { const far = a.tam === 4 || a.dist === 'far'; return this.modrm([0xff], (chama ? 2 : 4) + Number(far), a); }
    if (a.longe !== undefined) return this.byte(chama ? 0x9a : 0xea, a.v, a.v >> 8, a.longe, a.longe >> 8);
    const s = this.aqui(), g = a.seg ? this.segs.get(a.seg)! : s;
    if (a.dist === 'far' || g.para !== s.para) return this.byte(chama ? 0x9a : 0xea, a.v, a.v >> 8, g.para, g.para >> 8);
    const l = this.linhas[this.i].n;
    if (!chama && a.dist !== 'near') {
      const d = this.relativo(a, 2), cabe = d >= -128 && d <= 127;
      if (!cabe && !a.indef) { if (a.dist === 'short' && this.final) erro(`O destino está a ${d} bytes e o salto curto só alcança 127.`); this.longas.add(l); }
      if (!this.longas.has(l)) return this.byte(0xeb, d);
    }
    const d = this.relativo(a, 3);
    this.byte(chama ? 0xe8 : 0xe9, d, d >> 8);
  }

  private programa(): Programa {
    const lista = [...this.segs.values()], cod = lista.find((s) => s.codigo && this.mapa.some((m) => m.seg === s)) ?? this.mapa[0].seg;
    const eseg = this.entrada?.seg ? this.segs.get(this.entrada.seg)! : cod;
    const pilha = lista.find((s) => s.pilha), com = eseg.para === PSP;
    const fim = Math.max(...lista.map((s) => s.para * 16 + s.base + s.max));
    const psp = new Uint8Array(256); psp.set([0xcd, 0x20]);
    const blocos = [{ end: PSP * 16, bytes: psp }, ...lista.filter((s) => s.bytes.length).map((s) => ({ end: s.para * 16 + s.base + s.min, bytes: Uint8Array.from({ length: s.bytes.length - s.min }, (_, i) => s.bytes[s.min + i] ?? 0) }))];
    // Sem segmento de pilha, ela fica depois do programa; num .COM, no topo do segmento.
    const ss = com ? PSP : pilha ? pilha.para : (fim + 15) >> 4;
    const off = (s: Simb) => ({ nome: s.nome, seg: this.segs.get(s.seg!)!.para, off: s.v, tam: s.tam });
    return {
      blocos, cs: eseg.para, ip: this.entrada?.v ?? (cod.min + cod.base), ss, sp: com ? 0xfffe : pilha ? pilha.max & 0xfffe : 0x400, ds: PSP, nasm: this.nasm,
      linhas: new Map(this.mapa.map((m) => [m.seg.para * 16 + m.seg.base + m.pos, m.linha])),
      simbolos: [...this.simb.values()].filter((s) => s.seg && !s.toks).map(off), bytes: lista.reduce((t, s) => t + (s.bytes.length ? s.bytes.length - s.min : 0), 0),
    };
  }
}

/** Texto nos códigos da página 437 do DOS para os acentos do português; o resto vira "?". */
const CP437 = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ ';
function latin(s: string): number[] { return [...s].map((c) => { const n = c.charCodeAt(0); if (n < 128) return n; const i = CP437.indexOf(c); return i < 0 ? 63 : 128 + i; }); }
export const doDos = (b: number) => (b < 128 ? String.fromCharCode(b) : CP437[b - 128]);
