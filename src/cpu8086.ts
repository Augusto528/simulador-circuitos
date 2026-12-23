// Processador 8086: todas as instruções documentadas, com os ciclos do manual da Intel.
// shortcut: não soma os 4 ciclos extras de palavra em endereço ímpar nem a fila de busca; medir se algum atraso precisar ser exato.
export const [AX, CX, DX, BX, SP, BP, SI, DI] = [0, 1, 2, 3, 4, 5, 6, 7];
export const [ES, CS, SS, DS] = [0, 1, 2, 3];
const PAR = Uint8Array.from({ length: 256 }, (_, i) => { let n = 0; for (let k = i; k; k >>= 1) n += k & 1; return n & 1 ? 0 : 1; });

export class Cpu8086 {
  r = new Uint16Array(8);
  s = new Uint16Array(4);
  ip = 0;
  cf = 0; pf = 0; af = 0; zf = 0; sf = 0; tf = 0; if = 0; df = 0; of = 0;
  mem = new Uint8Array(0x100000);
  ciclos = 0;
  /** Parada em HLT até uma interrupção. */
  parada = false;
  entra: (porta: number, w: number) => number = () => 0xff;
  sai: (porta: number, v: number, w: number) => void = () => {};
  /** Interrupção de programa: devolve true se foi atendida fora da memória (DOS e BIOS). */
  servico: (n: number) => boolean = () => false;

  // operando ModR/M da instrução atual
  private mod = 0; private reg = 0; private rm = 0; private eaSeg = 0; private eaOff = 0; private ea = 0;
  private troca = -1; // prefixo de segmento
  private inibe = false; // MOV SS e POP SS seguram a interrupção por uma instrução

  get flags() { return this.cf | 2 | (this.pf << 2) | (this.af << 4) | (this.zf << 6) | (this.sf << 7) | (this.tf << 8) | (this.if << 9) | (this.df << 10) | (this.of << 11) | 0xf000; }
  set flags(v: number) {
    const b = (n: number) => (v >> n) & 1;
    this.cf = b(0); this.pf = b(2); this.af = b(4); this.zf = b(6); this.sf = b(7); this.tf = b(8); this.if = b(9); this.df = b(10); this.of = b(11);
  }

  ler8(seg: number, off: number) { return this.mem[((seg << 4) + (off & 0xffff)) & 0xfffff]; }
  ler16(seg: number, off: number) { return this.ler8(seg, off) | (this.ler8(seg, off + 1) << 8); }
  por8(seg: number, off: number, v: number) { this.mem[((seg << 4) + (off & 0xffff)) & 0xfffff] = v; }
  por16(seg: number, off: number, v: number) { this.por8(seg, off, v); this.por8(seg, off + 1, v >> 8); }
  private le(seg: number, off: number, w: number) { return w ? this.ler16(seg, off) : this.ler8(seg, off); }
  private grava(seg: number, off: number, v: number, w: number) { if (w) this.por16(seg, off, v); else this.por8(seg, off, v); }

  lerReg(i: number, w: number) { return w ? this.r[i] : (this.r[i & 3] >> (i & 4 ? 8 : 0)) & 0xff; }
  porReg(i: number, v: number, w: number) {
    if (w) this.r[i] = v;
    else this.r[i & 3] = i & 4 ? (this.r[i & 3] & 0xff) | ((v & 0xff) << 8) : (this.r[i & 3] & 0xff00) | (v & 0xff);
  }
  private busca8() { const v = this.ler8(this.s[CS], this.ip); this.ip = (this.ip + 1) & 0xffff; return v; }
  private busca16() { return this.busca8() | (this.busca8() << 8); }
  private buscaS8() { return (this.busca8() << 24) >> 24; }
  private busca(w: number) { return w ? this.busca16() : this.busca8(); }

  empilhar(v: number) { this.r[SP] -= 2; this.por16(this.s[SS], this.r[SP], v); }
  desempilhar() { const v = this.ler16(this.s[SS], this.r[SP]); this.r[SP] += 2; return v; }

  private modrm() {
    const b = this.busca8(), r = this.r;
    this.mod = b >> 6; this.reg = (b >> 3) & 7; this.rm = b & 7; this.ea = 0;
    if (this.mod === 3) return;
    let o = 0, seg = DS;
    switch (this.rm) {
      case 0: o = r[BX] + r[SI]; this.ea = 7; break;
      case 1: o = r[BX] + r[DI]; this.ea = 8; break;
      case 2: o = r[BP] + r[SI]; this.ea = 8; seg = SS; break;
      case 3: o = r[BP] + r[DI]; this.ea = 7; seg = SS; break;
      case 4: o = r[SI]; this.ea = 5; break;
      case 5: o = r[DI]; this.ea = 5; break;
      case 6: if (this.mod) { o = r[BP]; seg = SS; this.ea = 5; } else { o = this.busca16(); this.ea = 6; } break;
      case 7: o = r[BX]; this.ea = 5;
    }
    if (this.mod === 1) o += this.buscaS8(); else if (this.mod === 2) o += this.busca16();
    if (this.mod) this.ea += 4;
    if (this.troca >= 0) this.ea += 2;
    this.eaOff = o & 0xffff; this.eaSeg = this.s[this.troca >= 0 ? this.troca : seg];
  }
  private lerRm(w: number) { return this.mod === 3 ? this.lerReg(this.rm, w) : this.le(this.eaSeg, this.eaOff, w); }
  private porRm(v: number, w: number) { if (this.mod === 3) this.porReg(this.rm, v, w); else this.grava(this.eaSeg, this.eaOff, v, w); }
  /** Ciclos com o operando em registrador ou em memória. */
  private c(reg: number, mem: number) { this.ciclos += this.mod === 3 ? reg : mem + this.ea; }

  private szp(v: number, w: number) { const m = w ? 0xffff : 0xff; v &= m; this.zf = v ? 0 : 1; this.sf = v >> (w ? 15 : 7); this.pf = PAR[v & 0xff]; return v; }
  private soma(a: number, b: number, c: number, w: number) {
    const s = a + b + c, n = w ? 15 : 7;
    this.cf = (s >> (n + 1)) & 1; this.af = ((a ^ b ^ s) >> 4) & 1; this.of = (((a ^ s) & (b ^ s)) >> n) & 1;
    return this.szp(s, w);
  }
  private sub(a: number, b: number, c: number, w: number) {
    const s = a - b - c, n = w ? 15 : 7;
    this.cf = s < 0 ? 1 : 0; this.af = ((a ^ b ^ s) >> 4) & 1; this.of = (((a ^ b) & (a ^ s)) >> n) & 1;
    return this.szp(s, w);
  }
  private logica(v: number, w: number) { this.cf = this.of = this.af = 0; return this.szp(v, w); }
  /** ADD OR ADC SBB AND SUB XOR CMP */
  private ula(op: number, a: number, b: number, w: number): number {
    switch (op) {
      case 0: return this.soma(a, b, 0, w);
      case 1: return this.logica(a | b, w);
      case 2: return this.soma(a, b, this.cf, w);
      case 3: return this.sub(a, b, this.cf, w);
      case 4: return this.logica(a & b, w);
      case 6: return this.logica(a ^ b, w);
      default: return this.sub(a, b, 0, w);
    }
  }
  private desloca(op: number, v: number, n: number, w: number) {
    const bits = w ? 16 : 8, topo = 1 << (bits - 1), m = w ? 0xffff : 0xff;
    for (; n > 0; n--) {
      const alto = v & topo ? 1 : 0, baixo = v & 1;
      switch (op) {
        case 0: v = ((v << 1) | alto) & m; this.cf = alto; break;
        case 1: v = (v >> 1) | (baixo ? topo : 0); this.cf = baixo; break;
        case 2: v = ((v << 1) | this.cf) & m; this.cf = alto; break;
        case 3: v = (v >> 1) | (this.cf ? topo : 0); this.cf = baixo; break;
        case 5: v >>= 1; this.cf = baixo; this.of = alto; break;
        case 7: v = (v >> 1) | (alto ? topo : 0); this.cf = baixo; this.of = 0; break;
        default: v = (v << 1) & m; this.cf = alto;
      }
      const novo = v & topo ? 1 : 0;
      if (op === 1 || op === 3) this.of = novo ^ (v & (topo >> 1) ? 1 : 0);
      else if (op !== 5 && op !== 7) this.of = novo ^ this.cf;
      if (op > 3) this.szp(v, w);
    }
    return v;
  }

  interromper(n: number) {
    this.empilhar(this.flags); this.empilhar(this.s[CS]); this.empilhar(this.ip);
    this.if = this.tf = 0; this.parada = false;
    this.ip = this.ler16(0, 4 * n); this.s[CS] = this.ler16(0, 4 * n + 2);
    this.ciclos += 51;
  }
  private int(n: number) { if (!this.servico(n)) this.interromper(n); }
  podeInterromper() { return !this.inibe; }

  private salto(cond: boolean | number, sim: number, nao: number) { const d = this.buscaS8(); if (cond) { this.ip = (this.ip + d) & 0xffff; this.ciclos += sim; } else this.ciclos += nao; }

  private texto(op: number, w: number, rep: number) {
    const { r } = this, d = (this.df ? -1 : 1) * (w ? 2 : 1), seg = this.s[this.troca >= 0 ? this.troca : DS], tipo = (op >> 1) & 7;
    // índice pelo código: A4 MOVS, A6 CMPS, AA STOS, AC LODS, AE SCAS
    const [um, cada] = ({ 2: [18, 17], 3: [22, 22], 5: [11, 10], 6: [12, 13], 7: [15, 15] } as Record<number, [number, number]>)[tipo];
    if (rep < 0) this.ciclos += um; else this.ciclos += 9;
    while (rep < 0 || r[CX]) {
      if (tipo === 2) this.grava(this.s[ES], r[DI], this.le(seg, r[SI], w), w);
      else if (tipo === 3) this.sub(this.le(seg, r[SI], w), this.le(this.s[ES], r[DI], w), 0, w);
      else if (tipo === 5) this.grava(this.s[ES], r[DI], this.lerReg(AX, w), w);
      else if (tipo === 6) this.porReg(AX, this.le(seg, r[SI], w), w);
      else this.sub(this.lerReg(AX, w), this.le(this.s[ES], r[DI], w), 0, w);
      if (tipo !== 5 && tipo !== 7) r[SI] += d;
      if (tipo !== 6) r[DI] += d;
      if (rep < 0) return;
      r[CX]--; this.ciclos += cada;
      if ((tipo === 3 || tipo === 7) && this.zf !== rep) return;
    }
  }

  private divide(w: number, sinal: boolean) {
    const { r } = this, d0 = this.lerRm(w), n = w ? 16 : 8, meio = 1 << (n - 1);
    let a = w ? r[DX] * 65536 + r[AX] : r[AX], d = d0;
    if (sinal) { if (w) a |= 0; else a = (a << 16) >> 16; d = d0 & meio ? d0 - 2 * meio : d0; }
    this.c(w ? (sinal ? 175 : 153) : sinal ? 107 : 85, w ? (sinal ? 181 : 159) : sinal ? 113 : 91);
    const q = Math.trunc(a / d), resto = a % d;
    if (!d || (sinal ? q >= meio || q <= -meio : q >= 2 * meio)) return this.int(0);
    if (w) { r[AX] = q; r[DX] = resto; } else r[AX] = ((resto & 0xff) << 8) | (q & 0xff);
  }

  /** Executa uma instrução, com os prefixos dela. */
  passo() {
    if (this.parada) { this.ciclos += 1; return; }
    const { r, s } = this, armadilha = this.tf;
    this.troca = -1; this.inibe = false;
    let rep = -1, op = this.busca8();
    for (;; op = this.busca8()) {
      if ((op & 0xe7) === 0x26) this.troca = (op >> 3) & 3;
      else if (op === 0xf2 || op === 0xf3) rep = op & 1;
      else if (op !== 0xf0) break;
    }
    const w = op & 1;
    if (op < 0x40) this.grupo0(op, w);
    else if (op < 0x48) { const i = op & 7, c = this.cf; r[i] = this.soma(r[i], 1, 0, 1); this.cf = c; this.ciclos += 2; }
    else if (op < 0x50) { const i = op & 7, c = this.cf; r[i] = this.sub(r[i], 1, 0, 1); this.cf = c; this.ciclos += 2; }
    else if (op < 0x58) { r[SP] -= 2; this.por16(s[SS], r[SP], r[op & 7]); this.ciclos += 11; } // PUSH SP grava o SP já diminuído, como no 8086
    else if (op < 0x60) { const v = this.desempilhar(); r[op & 7] = v; this.ciclos += 8; }
    else if (op < 0x80) { this.salto(this.cond(op & 15), 16, 4); }
    else if (op >= 0xb0 && op < 0xc0) { const l = (op >> 3) & 1; this.porReg(op & 7, this.busca(l), l); this.ciclos += 4; }
    else if (op > 0x90 && op < 0x98) { const i = op & 7, v = r[i]; r[i] = r[AX]; r[AX] = v; this.ciclos += 3; }
    else this.resto(op, w, rep);
    if (armadilha && !this.inibe) this.interromper(1);
  }

  private grupo0(op: number, w: number) {
    const { s } = this, k = (op >> 3) & 7;
    switch (op & 7) {
      case 0: case 1: { this.modrm(); const v = this.ula(k, this.lerRm(w), this.lerReg(this.reg, w), w); if (k < 7) this.porRm(v, w); this.c(3, k < 7 ? 16 : 9); return; }
      case 2: case 3: { this.modrm(); const v = this.ula(k, this.lerReg(this.reg, w), this.lerRm(w), w); if (k < 7) this.porReg(this.reg, v, w); this.c(3, 9); return; }
      case 4: case 5: { const v = this.ula(k, this.lerReg(AX, w), this.busca(w), w); if (k < 7) this.porReg(AX, v, w); this.ciclos += 4; return; }
      case 6: this.empilhar(s[k]); this.ciclos += 10; return;
      default:
        if (op === 0x27 || op === 0x2f) this.dec(op === 0x2f);
        else if (op === 0x37 || op === 0x3f) this.ascii(op === 0x3f);
        else { s[k] = this.desempilhar(); this.inibe = k === SS; this.ciclos += 8; } // inclui 0F, POP CS no 8086
    }
  }
  private dec(menos: boolean) {
    const al = this.lerReg(AX, 0), c = this.cf;
    let v = al;
    const baixo = (al & 15) > 9 || this.af, alto = al > 0x99 || c;
    if (baixo) v += menos ? -6 : 6;
    if (alto) v += menos ? -0x60 : 0x60;
    this.cf = alto || (baixo && (menos ? al < 6 : al > 0xf9)) ? 1 : 0; this.af = baixo ? 1 : 0;
    this.porReg(AX, this.szp(v, 0), 0); this.ciclos += 4;
  }
  private ascii(menos: boolean) {
    const { r } = this;
    if ((r[AX] & 15) > 9 || this.af) {
      const al = (r[AX] & 0xff) + (menos ? -6 : 6), ah = (r[AX] >> 8) + (menos ? -1 : 1);
      r[AX] = ((ah & 0xff) << 8) | (al & 0xff); this.af = this.cf = 1;
    } else this.af = this.cf = 0;
    r[AX] &= 0xff0f; this.ciclos += 8;
  }
  private cond(k: number) {
    const v = [this.of, this.cf, this.zf, this.cf | this.zf, this.sf, this.pf, this.sf ^ this.of, this.zf | (this.sf ^ this.of)][k >> 1];
    return v ^ (k & 1);
  }

  private resto(op: number, w: number, rep: number) {
    const { r, s } = this;
    switch (op) {
      case 0x80: case 0x81: case 0x82: case 0x83: { this.modrm(); const b = op === 0x81 ? this.busca16() : op === 0x83 ? this.buscaS8() & 0xffff : this.busca8(), v = this.ula(this.reg, this.lerRm(w), b, w); if (this.reg < 7) this.porRm(v, w); this.c(4, this.reg < 7 ? 17 : 10); return; }
      case 0x84: case 0x85: this.modrm(); this.logica(this.lerRm(w) & this.lerReg(this.reg, w), w); return this.c(3, 9);
      case 0x86: case 0x87: { this.modrm(); const v = this.lerRm(w); this.porRm(this.lerReg(this.reg, w), w); this.porReg(this.reg, v, w); return this.c(4, 17); }
      case 0x88: case 0x89: this.modrm(); this.porRm(this.lerReg(this.reg, w), w); return this.c(2, 9);
      case 0x8a: case 0x8b: this.modrm(); this.porReg(this.reg, this.lerRm(w), w); return this.c(2, 8);
      case 0x8c: this.modrm(); this.porRm(s[this.reg & 3], 1); return this.c(2, 9);
      case 0x8e: this.modrm(); s[this.reg & 3] = this.lerRm(1); this.inibe = (this.reg & 3) === SS; return this.c(2, 8);
      case 0x8d: this.modrm(); r[this.reg] = this.eaOff; return this.c(2, 2);
      case 0xc4: case 0xc5: this.modrm(); { const o = this.lerRm(1); s[op === 0xc4 ? ES : DS] = this.ler16(this.eaSeg, this.eaOff + 2); r[this.reg] = o; } return this.c(16, 16);
      case 0x8f: { const v = this.desempilhar(); this.modrm(); this.porRm(v, 1); return this.c(8, 17); }
      case 0x90: this.ciclos += 3; return;
      case 0x98: r[AX] = (r[AX] << 24) >> 24; this.ciclos += 2; return;
      case 0x99: r[DX] = r[AX] & 0x8000 ? 0xffff : 0; this.ciclos += 5; return;
      case 0x9a: { const o = this.busca16(), g = this.busca16(); this.empilhar(s[CS]); this.empilhar(this.ip); this.ip = o; s[CS] = g; this.ciclos += 28; return; }
      case 0x9b: this.ciclos += 3; return;
      case 0x9c: this.empilhar(this.flags); this.ciclos += 10; return;
      case 0x9d: this.flags = this.desempilhar(); this.ciclos += 8; return;
      case 0x9e: this.flags = (this.flags & 0xff00) | (r[AX] >> 8); this.ciclos += 4; return;
      case 0x9f: this.porReg(4, this.flags & 0xff, 0); this.ciclos += 4; return;
      case 0xa0: case 0xa1: this.porReg(AX, this.le(s[this.troca >= 0 ? this.troca : DS], this.busca16(), w), w); this.ciclos += 10; return;
      case 0xa2: case 0xa3: this.grava(s[this.troca >= 0 ? this.troca : DS], this.busca16(), this.lerReg(AX, w), w); this.ciclos += 10; return;
      case 0xa8: case 0xa9: this.logica(this.lerReg(AX, w) & this.busca(w), w); this.ciclos += 4; return;
      case 0xa4: case 0xa5: case 0xa6: case 0xa7: case 0xaa: case 0xab: case 0xac: case 0xad: case 0xae: case 0xaf: return this.texto(op, w, rep);
      case 0xc2: case 0xc0: { const n = this.busca16(); this.ip = this.desempilhar(); r[SP] += n; this.ciclos += 12; return; }
      case 0xc3: case 0xc1: this.ip = this.desempilhar(); this.ciclos += 8; return;
      case 0xca: case 0xc8: { const n = this.busca16(); this.ip = this.desempilhar(); s[CS] = this.desempilhar(); r[SP] += n; this.ciclos += 17; return; }
      case 0xcb: case 0xc9: this.ip = this.desempilhar(); s[CS] = this.desempilhar(); this.ciclos += 18; return;
      case 0xc6: case 0xc7: this.modrm(); this.porRm(this.busca(w), w); return this.c(4, 10);
      case 0xcc: this.int(3); return;
      case 0xcd: this.int(this.busca8()); return;
      case 0xce: if (this.of) this.int(4); else this.ciclos += 4; return;
      case 0xcf: this.ip = this.desempilhar(); s[CS] = this.desempilhar(); this.flags = this.desempilhar(); this.ciclos += 24; return;
      case 0xd0: case 0xd1: this.modrm(); this.porRm(this.desloca(this.reg, this.lerRm(w), 1, w), w); return this.c(2, 15);
      case 0xd2: case 0xd3: { this.modrm(); const n = r[CX] & 0xff; this.porRm(this.desloca(this.reg, this.lerRm(w), n, w), w); return this.c(8 + 4 * n, 20 + 4 * n); }
      case 0xd4: { const b = this.busca8(), al = r[AX] & 0xff; this.ciclos += 83; if (!b) return this.int(0); r[AX] = (Math.floor(al / b) << 8) | al % b; this.szp(r[AX], 0); return; }
      case 0xd5: { const b = this.busca8(); r[AX] = ((r[AX] & 0xff) + (r[AX] >> 8) * b) & 0xff; this.szp(r[AX], 0); this.ciclos += 60; return; }
      case 0xd6: this.porReg(AX, this.cf ? 0xff : 0, 0); this.ciclos += 3; return; // SALC, não documentada
      case 0xd7: this.porReg(AX, this.ler8(s[this.troca >= 0 ? this.troca : DS], r[BX] + (r[AX] & 0xff)), 0); this.ciclos += 11; return;
      case 0xe0: r[CX]--; return this.salto(r[CX] && !this.zf, 19, 5);
      case 0xe1: r[CX]--; return this.salto(r[CX] && this.zf, 18, 6);
      case 0xe2: r[CX]--; return this.salto(r[CX], 17, 5);
      case 0xe3: return this.salto(!r[CX], 18, 6);
      case 0xe4: case 0xe5: { const p = this.busca8(); this.ciclos += 10; this.porReg(AX, this.entra(p, w), w); return; }
      case 0xe6: case 0xe7: { const p = this.busca8(); this.ciclos += 10; this.sai(p, this.lerReg(AX, w), w); return; }
      case 0xec: case 0xed: this.ciclos += 8; this.porReg(AX, this.entra(r[DX], w), w); return;
      case 0xee: case 0xef: this.ciclos += 8; this.sai(r[DX], this.lerReg(AX, w), w); return;
      case 0xe8: { const d = this.busca16(); this.empilhar(this.ip); this.ip = (this.ip + d) & 0xffff; this.ciclos += 19; return; }
      case 0xe9: { const d = this.busca16(); this.ip = (this.ip + d) & 0xffff; this.ciclos += 15; return; }
      case 0xea: { const o = this.busca16(); s[CS] = this.busca16(); this.ip = o; this.ciclos += 15; return; }
      case 0xeb: return this.salto(1, 15, 15);
      case 0xf4: this.parada = true; this.ciclos += 2; return;
      case 0xf5: this.cf ^= 1; this.ciclos += 2; return;
      case 0xf6: case 0xf7: return this.grupo3(w);
      case 0xf8: case 0xf9: this.cf = w; this.ciclos += 2; return;
      case 0xfa: case 0xfb: this.if = w; this.inibe = w === 1; this.ciclos += 2; return;
      case 0xfc: case 0xfd: this.df = w; this.ciclos += 2; return;
      case 0xfe: case 0xff: return this.grupo5(w);
      default: // ESC, do coprocessador 8087: só calcula o endereço
        if ((op & 0xf8) === 0xd8) { this.modrm(); return this.c(2, 8); }
        this.ciclos += 2;
    }
  }
  private grupo3(w: number) {
    const { r } = this;
    this.modrm();
    switch (this.reg) {
      case 0: case 1: this.logica(this.lerRm(w) & this.busca(w), w); return this.c(5, 11);
      case 2: this.porRm(~this.lerRm(w), w); return this.c(3, 16);
      case 3: this.porRm(this.sub(0, this.lerRm(w), 0, w), w); return this.c(3, 16);
      case 4: case 5: {
        const sg = this.reg === 5, x = this.lerReg(AX, w), y = this.lerRm(w), n = w ? 16 : 24, p = sg ? ((x << n) >> n) * ((y << n) >> n) : x * y;
        if (w) { r[AX] = p; r[DX] = Math.floor(p / 65536); this.cf = this.of = (sg ? p !== (p << 16) >> 16 : r[DX]) ? 1 : 0; }
        else { r[AX] = p; this.cf = this.of = (sg ? p !== (p << 24) >> 24 : p > 255) ? 1 : 0; }
        return this.c(w ? (sg ? 141 : 126) : sg ? 89 : 74, w ? (sg ? 147 : 132) : sg ? 95 : 80);
      }
      default: this.divide(w, this.reg === 7);
    }
  }
  private grupo5(w: number) {
    const { r, s } = this;
    this.modrm();
    switch (this.reg) {
      case 0: case 1: { const c = this.cf, v = this.lerRm(w); this.porRm(this.reg ? this.sub(v, 1, 0, w) : this.soma(v, 1, 0, w), w); this.cf = c; return this.c(3, 15); }
      case 2: { const v = this.lerRm(1); this.empilhar(this.ip); this.ip = v; return this.c(16, 21); }
      case 3: { const o = this.lerRm(1), g = this.ler16(this.eaSeg, this.eaOff + 2); this.empilhar(s[CS]); this.empilhar(this.ip); this.ip = o; s[CS] = g; return this.c(37, 37); }
      case 4: this.ip = this.lerRm(1); return this.c(11, 18);
      case 5: { const o = this.lerRm(1); s[CS] = this.ler16(this.eaSeg, this.eaOff + 2); this.ip = o; return this.c(24, 24); }
      default: r[SP] -= 2; this.por16(s[SS], r[SP], this.lerRm(1)); return this.c(11, 16);
    }
  }
}
