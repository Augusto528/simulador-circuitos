// Lê do .elf o que a depuração precisa: endereço de cada linha e variáveis globais. O avr-gcc escreve isso no formato stabs.
export interface LinhaCod { aba: string; linha: number }
export interface Variavel { nome: string; end: number; tipo: string }
/** Bytes que `mostrar` lê da RAM do Uno. */
type Ler = (end: number, n: number) => DataView;

export class Depuracao {
  /** Endereço (em palavras) onde começa cada linha do sketch. */
  linhas = new Map<number, LinhaCod>();
  variaveis: Variavel[] = [];
  private tipos = new Map<string, string>();
  private fimRam = 0;
  private ler: Ler = () => new DataView(new ArrayBuffer(0));

  constructor(elf: Uint8Array) {
    const d = new DataView(elf.buffer, elf.byteOffset, elf.byteLength), u32 = (p: number) => d.getUint32(p, true), u16 = (p: number) => d.getUint16(p, true);
    const texto = (p: number) => { let f = p; while (elf[f]) f++; return new TextDecoder().decode(elf.subarray(p, f)); };
    const cab = u32(32), sec = Array.from({ length: u16(48) }, (_, i) => { const p = cab + 40 * i; return { nome: u32(p), ini: u32(p + 16), tam: u32(p + 20) }; });
    const nomes = sec[u16(50)].ini, achar = (n: string) => sec.find((s) => texto(nomes + s.nome) === n);
    const stab = achar('.stab'), str = achar('.stabstr'), sym = achar('.symtab'), strtab = achar('.strtab');
    if (!stab || !str || !sym || !strtab) return;
    const simbolo = new Map<string, number>();
    for (let p = sym.ini; p < sym.ini + sym.tam; p += 16) if ((elf[p + 12] & 15) === 1) simbolo.set(texto(strtab.ini + u32(p)), u32(p + 4));

    let aba = '', funcao = 0, ultima = '', parte = '';
    for (let p = stab.ini + 12; p < stab.ini + stab.tam; p += 12) {
      const s = parte + texto(str.ini + u32(p)), tipo = elf[p + 4], desc = u16(p + 6), valor = u32(p + 8);
      if (s.endsWith('\\')) { parte = s.slice(0, -1); continue; } // texto longo segue na próxima entrada
      parte = '';
      if (tipo === 0x84) aba = s; // N_SOL
      else if (tipo === 0x24 && s) { funcao = valor; ultima = ''; } // N_FUN
      else if (tipo === 0x44) { // N_SLINE
        const chave = `${aba}:${desc}`;
        if (chave !== ultima && !aba.startsWith('/')) this.linhas.set((funcao + valor) >> 1, { aba, linha: desc });
        ultima = chave;
      }
      for (const m of s.matchAll(/\((\d+,\d+)\)=/g)) if (!(this.tipos.get(m[1]) ?? 'x').startsWith('x')) continue; else this.tipos.set(m[1], s.slice(m.index + m[0].length));
      const v = /^([A-Za-z_]\w*):([GSV])(.*)/.exec(s);
      if (!v || ![0x20, 0x26, 0x28].includes(tipo)) continue; // N_GSYM, N_STSYM, N_LCSYM
      const end = (tipo === 0x20 ? simbolo.get(v[1]) : valor) ?? 0;
      // Na RAM; o que ficou na flash (PROGMEM) não entra.
      if (end >= 0x800060 && !this.variaveis.some((k) => k.end === end - 0x800000)) this.variaveis.push({ nome: v[1], end: end - 0x800000, tipo: v[3] });
    }
    this.variaveis.sort((a, b) => a.nome.localeCompare(b.nome));
  }

  /** Tamanho em bytes e leitura de um tipo; null quando não há como mostrar. */
  private tipo(t: string, nivel = 0): { n: number; ver: (d: DataView, p: number) => string; char?: true } | null {
    if (nivel > 12) return null;
    let m = /^\((\d+,\d+)\)(=?)/.exec(t);
    if (m) {
      const corpo = m[2] ? t.slice(m[0].length) : this.tipos.get(m[1]);
      return corpo === undefined ? null : this.tipo(corpo, nivel + 1);
    }
    if (/^[Bk]/.test(t)) return this.tipo(t.slice(1), nivel + 1); // volatile, const
    if ((m = /^@s(\d+);/.exec(t))) {
      const n = Number(m[1]) / 8, resto = t.slice(m[0].length);
      if (resto.startsWith('-16')) return { n, ver: (d, p) => (d.getUint8(p) ? 'true' : 'false') };
      const r = /^r\([\d,]+\);(-?\d+)/.exec(resto);
      if (!r) return this.tipo(resto, nivel + 1);
      const sinal = r[1] !== '0'; // em octal, o mínimo com sinal é grande
      return { n, ver: (d, p) => String(inteiro(d, p, n, sinal)) };
    }
    if ((m = /^r\([\d,]+\);(-?\d+);(\d+);/.exec(t))) {
      const [lo, hi] = [m[1], m[2]];
      if (hi === '0' && Number(lo) > 0) return { n: Number(lo), ver: (d, p) => (lo === '4' ? numero(d.getFloat32(p, true)) : '?') };
      if (hi === '127') return { n: 1, char: true, ver: (d, p) => { const c = d.getUint8(p); return c >= 32 && c < 127 ? `'${String.fromCharCode(c)}' ${c}` : String(d.getInt8(p)); } };
      return { n: 2, ver: (d, p) => String(inteiro(d, p, 2, lo[0] === '-')) };
    }
    if (t[0] === '*' && this.tipo(t.slice(1), nivel + 1)?.char) return { n: 2, ver: (d, p) => this.texto(d.getUint16(p, true), 40) };
    if (/^[*&]/.test(t)) return { n: 2, ver: (d, p) => `→ 0x${d.getUint16(p, true).toString(16).padStart(4, '0')}` };
    if ((m = /^e/.exec(t))) return { n: 2, ver: (d, p) => { const v = d.getInt16(p, true); return new RegExp(`(\\w+):${v},`).exec(t.slice(1))?.[1] ?? String(v); } };
    if ((m = /^ar\([\d,]+\)(?:=r\([\d,]+\);\d+;\d+;)?;(\d+);(-?\d+);/.exec(t))) {
      const k = Number(m[2]) + 1, e = this.tipo(t.slice(m[0].length), nivel + 1);
      if (!e || k <= 0) return null;
      return { n: k * e.n, ver: (d, p) => {
        if (e.char) { let s = ''; for (let i = 0; i < k && d.getUint8(p + i); i++) s += String.fromCharCode(d.getUint8(p + i)); return JSON.stringify(s); }
        return `{${Array.from({ length: Math.min(k, 20) }, (_, i) => e.ver(d, p + i * e.n)).join(', ')}${k > 20 ? ', …' : ''}}`;
      } };
    }
    if (/^s6(?=.*StringIfHelper)/.test(t)) return { n: 6, ver: (d, p) => this.texto(d.getUint16(p, true), d.getUint16(p + 4, true)) }; // String
    if ((m = /^s(\d+)/.exec(t))) {
      if (t.includes('::')) return { n: Number(m[1]), ver: () => '(objeto)' };
      const campos: { nome: string; pos: number; tipo: string }[] = [];
      // Campos simples: nome:tipo,posição,tamanho. Um tipo escrito ali dentro é pulado até a vírgula do próprio campo.
      for (let r = t.slice(m[0].length), c; (c = /^(\w+):(?:\/\d)?([^:]*?),(\d+),(\d+);/.exec(r)); r = r.slice(c[0].length)) campos.push({ nome: c[1], pos: Number(c[3]) / 8, tipo: c[2] });
      const vs = campos.flatMap((c) => { const e = Number.isInteger(c.pos) ? this.tipo(c.tipo, nivel + 1) : null; return e ? [{ ...c, e }] : []; });
      return { n: Number(m[1]), ver: (d, p) => (vs.length ? `{${vs.map((c) => `${c.nome}: ${c.e.ver(d, p + c.pos)}`).join(', ')}}` : '(objeto)') };
    }
    return null;
  }

  private texto(end: number, max: number) {
    let s = '';
    for (let i = 0, c; i < max && end + i < this.fimRam && (c = this.ler(end + i, 1).getUint8(0)); i++) s += String.fromCharCode(c);
    return JSON.stringify(s);
  }

  /** Uma linha por variável, com o valor agora. */
  mostrar(ler: Ler, fimRam: number): string[] {
    this.ler = ler; this.fimRam = fimRam;
    return this.variaveis.flatMap((v) => {
      const t = this.tipo(v.tipo);
      // Objetos de biblioteca (Serial, Servo) só encheriam a lista.
      if (!t) return [];
      const x = t.ver(ler(v.end, t.n), 0);
      return x === '(objeto)' ? [] : [`${v.nome.padEnd(12)} ${x}`];
    });
  }
}
function inteiro(d: DataView, p: number, n: number, sinal: boolean): bigint {
  let v = 0n;
  for (let i = n - 1; i >= 0; i--) v = v * 256n + BigInt(d.getUint8(p + i));
  return sinal ? BigInt.asIntN(8 * n, v) : v;
}
const numero = (x: number) => (Number.isFinite(x) ? String(Number(x.toPrecision(7))).replace('.', ',') : String(x));
