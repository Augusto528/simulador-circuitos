// Memória de partida do RP2040 escrita do zero para o simulador: só as rotinas que o MicroPython chama (datasheet, 2.8.3).
// Cada rotina é um BKPT seguido de BX LR, e a conta é feita aqui. A original tem um trecho com licença só para o chip real.
import type { RP2040 } from 'rp2040js';

const STUBS = 0x100, TABELA_F = 0x500, TABELA_D = 0x600;
const cod = (s: string) => s.charCodeAt(0) | (s.charCodeAt(1) << 8);

const dv = new DataView(new ArrayBuffer(8));
type Regs = Uint32Array | Int32Array;
type Rotina = (r: Regs, m: RP2040) => number; // devolve os ciclos gastos, aproximados

const f = (r: Regs, k: number) => { dv.setUint32(0, r[k], true); return dv.getFloat32(0, true); };
const porF = (r: Regs, x: number) => { dv.setFloat32(0, x, true); r[0] = dv.getUint32(0, true); };
const d = (r: Regs, k: number) => { dv.setUint32(0, r[k], true); dv.setUint32(4, r[k + 1], true); return dv.getFloat64(0, true); };
const porD = (r: Regs, x: number) => { dv.setFloat64(0, x, true); r[0] = dv.getUint32(0, true); r[1] = dv.getUint32(4, true); };
const i64 = (r: Regs) => { dv.setUint32(0, r[0], true); dv.setUint32(4, r[1], true); return dv; };
const porI64 = (r: Regs, x: bigint) => { dv.setBigInt64(0, BigInt.asIntN(64, x), true); r[0] = dv.getUint32(0, true); r[1] = dv.getUint32(4, true); };
/** Para inteiro: arredonda para baixo e satura, como a rotina original. */
const inteiro = (x: number, lo: number, hi: number) => (Number.isNaN(x) ? (lo ? 0 : 0) : Math.min(hi, Math.max(lo, Math.floor(x))));
const longo = (x: number, lo: bigint, hi: bigint) => (Number.isNaN(x) ? 0n : x >= Number(hi) ? hi : x <= Number(lo) ? lo : BigInt(Math.floor(x)));
const [MIN64, MAX64, MAXU64] = [-(1n << 63n), (1n << 63n) - 1n, (1n << 64n) - 1n];

/** As 32 rotinas de ponto flutuante, na ordem da tabela da ROM; `n` é o registrador depois do primeiro argumento. */
function flutuante(le: typeof f, por: typeof porF, n: 1 | 2, outra: Rotina): (Rotina | undefined)[] {
  const dois = (g: (a: number, b: number) => number): Rotina => (r) => { por(r, g(le(r, 0), le(r, n))); return 60 * n; };
  const um = (g: (a: number) => number): Rotina => (r) => { por(r, g(le(r, 0))); return 400 * n; };
  const paraInt = (lo: number, hi: number, fixo: boolean): Rotina => (r) => { r[0] = inteiro(le(r, 0) * (fixo ? 2 ** r[n] : 1), lo, hi); return 30; };
  const deInt = (sinal: boolean, fixo: boolean): Rotina => (r) => { por(r, (sinal ? r[0] | 0 : r[0] >>> 0) * (fixo ? 2 ** -(r[1] | 0) : 1)); return 40; };
  const deLongo = (sinal: boolean, fixo: boolean): Rotina => (r) => { const x = i64(r), e = r[2] | 0; por(r, Number(sinal ? x.getBigInt64(0, true) : x.getBigUint64(0, true)) * (fixo ? 2 ** -e : 1)); return 60; };
  const paraLongo = (lo: bigint, hi: bigint, fixo: boolean): Rotina => (r) => { porI64(r, longo(le(r, 0) * (fixo ? 2 ** r[n] : 1), lo, hi)); return 60; };
  const [i, u] = [[-(2 ** 31), 2 ** 31 - 1], [0, 2 ** 32 - 1]] as const;
  return [
    dois((a, b) => a + b), dois((a, b) => a - b), dois((a, b) => a * b), dois((a, b) => a / b), undefined, undefined, um(Math.sqrt),
    paraInt(...i, false), paraInt(...i, true), paraInt(...u, false), paraInt(...u, true), deInt(true, false), deInt(true, true), deInt(false, false), deInt(false, true),
    um(Math.cos), um(Math.sin), um(Math.tan), undefined, um(Math.exp), um(Math.log), undefined, dois(Math.atan2),
    deLongo(true, false), deLongo(true, true), deLongo(false, false), deLongo(false, true),
    paraLongo(MIN64, MAX64, false), paraLongo(MIN64, MAX64, true), paraLongo(0n, MAXU64, false), paraLongo(0n, MAXU64, true), outra,
  ];
}

/** Trecho de memória comum que contém `n` bytes a partir de `end`. */
function trecho(m: RP2040, end: number, n: number): Uint8Array | null {
  const [base, v] = end >>> 28 === 2 ? [0x20000000, m.sram] : end >>> 28 === 1 ? [0x10000000, m.flash] : [0, null];
  const i = end - base;
  return v && i >= 0 && i + n <= v.length ? v.subarray(i, i + n) : null;
}
const copiar = (de4: boolean): Rotina => (r, m) => {
  const [para, de, n] = [r[0] >>> 0, r[1] >>> 0, r[2] >>> 0], a = trecho(m, para, n), b = trecho(m, de, n);
  if (a && b && para >>> 28 === 2) a.set(b);
  else if (de4) for (let k = 0; k < n; k += 4) m.writeUint32(para + k, m.readUint32(de + k));
  else for (let k = 0; k < n; k++) m.writeUint8(para + k, m.readUint8(de + k));
  return 20 + n;
};
const encher = (de4: boolean): Rotina => (r, m) => {
  const [para, c, n] = [r[0] >>> 0, r[1] & 255, r[2] >>> 0], a = trecho(m, para, n);
  if (a && para >>> 28 === 2) a.fill(c);
  else if (de4) for (let k = 0; k < n; k += 4) m.writeUint32(para + k, (c * 0x1010101) >>> 0);
  else for (let k = 0; k < n; k++) m.writeUint8(para + k, c);
  return 20 + n;
};
const bits = (g: (x: number) => number): Rotina => (r) => { r[0] = g(r[0] >>> 0); return 15; };
const clz = (x: number) => Math.clz32(x);
const inverter = (x: number) => { let y = 0; for (let k = 0; k < 32; k++) y = (y << 1) | ((x >>> k) & 1); return y >>> 0; };
const uns = (x: number) => { let n = 0; for (; x; x = (x & (x - 1)) >>> 0) n++; return n; };
const nada: Rotina = () => 10;

const FUNCOES: Record<string, Rotina> = {
  P3: bits(uns), R3: bits(inverter), L3: bits(clz), T3: bits((x) => (x ? 31 - clz((x & -x) >>> 0) : 32)),
  MS: encher(false), S4: encher(true), MC: copiar(false), C4: copiar(true),
  IF: nada, EX: nada, FC: nada, CX: nada,
  RE: (r, m) => { m.flash.fill(0xff, r[0], r[0] + r[1]); return 5e6 * Math.ceil(r[1] / 4096); }, // uns 45 ms por setor
  RP: (r, m) => { const de = trecho(m, r[1] >>> 0, r[2]); if (de) for (let k = 0; k < r[2]; k++) m.flash[r[0] + k] &= de[k]; return 5e4 * Math.ceil(r[2] / 256); },
};

export class ErroPico extends Error {}

/** Grava a ROM no chip e devolve a conta dos ciclos das rotinas desde a última pergunta. */
export function instalarRom(m: RP2040): () => number {
  const rom = new Uint32Array(4096), b = new DataView(rom.buffer), rotinas: Rotina[] = [], onde: Record<number, number> = {};
  const stub = (x: Rotina) => { const e = STUBS + 4 * rotinas.push(x) - 4; b.setUint16(e, 0xbe00 | (rotinas.length - 1), true); b.setUint16(e + 2, 0x4770, true); return e | 1; };
  const falta: Rotina = () => { throw new ErroPico('O programa usou uma rotina do Pico que o simulador não tem.'); };
  b.setUint32(0, 0x20041f00, true); b.setUint32(4, stub(falta), true);
  b.setUint8(0x13, 3); // versão B2
  b.setUint16(0x14, 0x80, true); b.setUint16(0x16, 0x90, true);
  b.setUint16(0x18, stub((r) => { r[0] = onde[r[1] & 0xffff] ?? 0; return 40; }), true);
  for (const [k, x] of Object.entries(FUNCOES)) onde[cod(k)] = stub(x);
  onde[cod('UB')] = stub(falta);
  const simples = flutuante(f, porF, 1, (r) => { porD(r, f(r, 0)); return 40; }), duplo = flutuante(d, porD, 2, (r) => { porF(r, d(r, 0)); return 60; });
  for (const [tab, xs, k] of [[TABELA_F, simples, 'SF'], [TABELA_D, duplo, 'SD']] as const) {
    onde[cod(k)] = tab; b.setUint8(tab - 2, 32);
    xs.forEach((x, i) => b.setUint32(tab + 4 * i, stub(x ?? falta), true));
  }
  m.loadBootrom(rom);
  let ciclos = 0;
  m.onBreak = (k) => { ciclos += (rotinas[k] ?? falta)(m.core.registers, m); };
  return () => { const c = ciclos; ciclos = 0; return c; };
}
