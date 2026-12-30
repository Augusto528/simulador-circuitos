// Chips do kit 8086: 8255 (portas), 8259 (interrupções), 8253 (contadores) e 8251 (serial). Tempos em segundos.
const liga = (v: number, b: number, on: unknown) => (on ? v | b : v & ~b);

/** 8255 nos modos 0, 1 e 2, com liga e desliga de bit na porta C. */
export class Ppi8255 {
  controle = 0x9b; // depois do reset, tudo é entrada
  saida = [0, 0, 0];
  pinos = [0, 0, 0];
  private inte = 0; // nos bits de STB e ACK: PC2, PC4 e PC6
  private cheio = [false, false]; // IBF de A e de B
  private vazio = [true, true]; // OBF barrado de A e de B
  private trava = [0, 0];
  private mao = 0xff; // STB e ACK como o chip os vê; soltos, ficam em repouso

  get modoA() { return this.controle & 0x40 ? 2 : (this.controle >> 5) & 1; }
  get modoB() { return (this.controle >> 2) & 1; }
  private get entraA() { return this.modoA === 2 || (this.modoA === 1 && (this.controle & 0x10) !== 0); }
  private get saiA() { return this.modoA === 2 || (this.modoA === 1 && !(this.controle & 0x10)); }
  /** Bits da porta C usados no aperto de mão. */
  private get reservados() { return (this.modoA ? 8 : 0) | (this.entraA ? 0x30 : 0) | (this.saiA ? 0xc0 : 0) | (this.modoB ? 7 : 0); }
  private get sinais() {
    const { inte, mao, cheio, vazio } = this, bIn = this.controle & 2;
    const a = (this.entraA && inte & 0x10 && cheio[0] && mao & 0x10) || (this.saiA && inte & 0x40 && vazio[0] && mao & 0x40);
    const b = this.modoB && inte & 4 && mao & 4 && (bIn ? cheio[1] : vazio[1]);
    return (this.saiA && vazio[0] ? 0x80 : 0) | (this.entraA && cheio[0] ? 0x20 : 0) | (a ? 8 : 0) | (this.modoB && (bIn ? cheio[1] : vazio[1]) ? 2 : 0) | (b ? 1 : 0);
  }
  /** Bits que são entrada em cada porta. */
  entradas(p: number) {
    const c = this.controle;
    if (p === 0) return this.modoA === 2 ? (this.mao & 0x40 ? 0xff : 0) : c & 0x10 ? 0xff : 0;
    if (p === 1) return c & 2 ? 0xff : 0;
    const r = this.reservados;
    return (((c & 8 ? 0xf0 : 0) | (c & 1 ? 0x0f : 0)) & ~r) | (0x54 & r);
  }
  /** O que o chip põe nos fios de cada porta. */
  fora(p: number) { return p < 2 ? this.saida[p] : (this.saida[2] & ~this.reservados) | this.sinais; }
  /** O que o programa lê, sem mexer no aperto de mão. */
  ver(r: number) {
    if (r === 3) return this.controle;
    if (r === 0 && this.entraA) return this.trava[0];
    if (r === 1 && this.modoB && this.controle & 2) return this.trava[1];
    const e = this.entradas(r), v = (this.pinos[r] & e) | (this.fora(r) & ~e), m = 0x54 & this.reservados;
    return r === 2 ? (v & ~m) | (this.inte & m) : v;
  }
  ler(r: number) {
    const v = this.ver(r);
    if (r === 0 && this.entraA) this.cheio[0] = false;
    if (r === 1 && this.modoB) this.cheio[1] = false;
    return v;
  }
  escrever(r: number, v: number) {
    if (r < 3) {
      this.saida[r] = v;
      if (r === 0 && this.saiA) this.vazio[0] = false;
      if (r === 1 && this.modoB && !(this.controle & 2)) this.vazio[1] = false;
    } else if (v & 0x80) { this.controle = v; this.saida = [0, 0, 0]; this.inte = 0; this.cheio = [false, false]; this.vazio = [true, true]; }
    else {
      const b = 1 << ((v >> 1) & 7);
      if (b & 0x54 & this.reservados) this.inte = liga(this.inte, b, v & 1);
      else this.saida[2] = liga(this.saida[2], b, v & 1);
    }
  }
  /** Nível de um pino. */
  pino(p: number, b: number, alto: boolean) {
    this.pinos[p] = liga(this.pinos[p], b, alto);
    if (p < 2 || !(b & 0x54 & this.reservados)) { this.mao |= p === 2 ? b : 0; return; }
    const antes = this.mao;
    this.mao = liga(antes, b, alto);
    if (antes === this.mao) return;
    const k = b === 4 ? 1 : 0;
    if (b === 0x10 || (b === 4 && this.controle & 2)) { this.trava[k] = this.pinos[k]; if (!alto) this.cheio[k] = true; } else if (!alto) this.vazio[k] = true;
  }
  /** Muda sempre que algo nos fios muda. */
  get fio() { return `${this.controle},${this.entradas(0)},${this.saida[0]},${this.saida[1]},${this.fora(2)}`; }
}

/** 8259: oito pedidos com prioridade. */
export class Pic8259 {
  irr = 0; isr = 0; imr = 0; base = 0; pronto = false;
  aviso: (m: string) => void = () => {};
  private nivel = 0; private icw = 0; private i1 = 0; private auto = false; private gira = false; private especial = false; private leIsr = false; private consulta = false;
  private ultimo = 7; // o de menor prioridade

  pino(k: number, alto: boolean) {
    const b = 1 << k, subiu = alto && !(this.nivel & b);
    this.nivel = liga(this.nivel, b, alto);
    if (!alto) this.irr &= ~b; else if (subiu || this.i1 & 8) this.irr |= b;
  }
  /** O pedido a atender, ou -1. */
  get pedido() {
    if (!this.pronto || !(this.irr & ~this.imr)) return -1;
    for (let i = 1; i <= 8; i++) {
      const k = (this.ultimo + i) & 7, b = 1 << k;
      if (this.isr & b && !(this.especial && this.imr & b)) return -1;
      if (this.irr & ~this.imr & ~this.isr & b) return k;
    }
    return -1;
  }
  private aceita(k: number) {
    const b = 1 << k;
    if (!(this.i1 & 8)) this.irr &= ~b;
    if (!this.auto) this.isr |= b; else if (this.gira) this.ultimo = k;
  }
  atender() { const k = this.pedido; this.aceita(k); return this.base + k; }
  ler(a0: number) {
    if (this.consulta) { this.consulta = false; const k = this.pedido; if (k < 0) return 0; this.aceita(k); return 0x80 | k; }
    return a0 ? this.imr : this.leIsr ? this.isr : this.irr;
  }
  escrever(a0: number, v: number) {
    if (!a0 && v & 0x10) {
      this.i1 = v; this.icw = 2; this.imr = this.isr = this.irr = 0; this.ultimo = 7; this.auto = this.gira = this.especial = this.leIsr = this.pronto = false;
      if (v & 8) this.irr = this.nivel;
      if (!(v & 1)) this.aviso('8259: o 8086 precisa do ICW4 com o bit 0 em 1. Ponha 1 no bit 0 do ICW1 e mande o ICW4.');
      if (!(v & 2)) this.aviso('8259: só há um no kit. Ligue o bit 1 do ICW1 (SNGL); o ICW3 é lido e não faz nada.');
    } else if (a0 && this.icw) {
      if (this.icw === 2) { this.base = v & 0xf8; this.icw = !(this.i1 & 2) ? 3 : this.i1 & 1 ? 4 : 0; }
      else if (this.icw === 3) this.icw = this.i1 & 1 ? 4 : 0;
      else { this.auto = (v & 2) !== 0; this.icw = 0; if (!(v & 1)) this.aviso('8259: o ICW4 veio com o bit 0 em 0, que é o modo do 8085. No 8086, use 1.'); }
      this.pronto = !this.icw;
    } else if (a0) this.imr = v;
    else if (v & 8) {
      if (v & 0x40) this.especial = (v & 0x20) !== 0;
      if (v & 4) this.consulta = true; else if (v & 2) this.leIsr = (v & 1) !== 0;
    } else {
      const op = v >> 5; let k = v & 7;
      if (op === 0 || op === 4) this.gira = op === 4;
      if (op === 1 || op === 5) { k = -1; for (let i = 1; i <= 8 && k < 0; i++) if (this.isr & (1 << ((this.ultimo + i) & 7))) k = (this.ultimo + i) & 7; if (k < 0) return; }
      if (op & 1) this.isr &= ~(1 << k);
      if (op === 5 || op === 6 || op === 7) this.ultimo = k;
    }
  }
}

class Contador {
  modo = -1; saida = true; n = 0; porta = true;
  valor = 0; // o que o contador mostra
  private bcd = false; private rw = 3; private baixo: number | undefined; private lidoBaixo = false; private preso: number | undefined;
  private novo = false; private carregado = false; private resta = 0; private armado = false;
  private get max() { return this.bcd ? 10000 : 65536; }
  controlar(v: number): string | undefined {
    if (!(v & 0x30)) { this.preso ??= this.codigo(); return; }
    this.rw = (v >> 4) & 3; this.modo = (v >> 1) & 7; if (this.modo > 5) this.modo -= 4;
    this.bcd = (v & 1) !== 0; this.baixo = this.preso = undefined; this.lidoBaixo = this.novo = this.carregado = this.armado = false; this.n = 0;
    this.saida = this.modo !== 0;
  }
  escrever(v: number): string | undefined {
    if (this.modo < 0) return '8253: mande a palavra de controle antes da contagem.';
    if (this.rw === 3 && this.baixo === undefined) { this.baixo = v; if (this.modo === 0) { this.carregado = false; this.saida = false; } return; }
    const c = this.rw === 1 ? v : this.rw === 2 ? v << 8 : v << 8 | this.baixo!;
    this.baixo = undefined;
    this.n = (this.bcd ? (c >> 12) * 1000 + (c >> 8 & 15) * 100 + (c >> 4 & 15) * 10 + (c & 15) : c) || this.max;
    if (this.modo === 0) this.saida = false;
    if (this.modo === 0 || this.modo === 4 || !this.carregado) this.novo = this.modo !== 1 && this.modo !== 5;
    return this.n === 1 && (this.modo === 2 || this.modo === 3) ? `8253: contagem 1 não vale no modo ${this.modo}. O mínimo é 2.` : undefined;
  }
  private codigo() { const v = this.valor % this.max; return this.bcd ? parseInt(String(v), 16) : v; }
  ler() {
    const v = this.preso ?? this.codigo(), alto = this.rw === 2 || (this.rw === 3 && this.lidoBaixo);
    if (this.rw === 3) this.lidoBaixo = !this.lidoBaixo;
    if (this.rw !== 3 || alto) this.preso = undefined;
    return alto ? v >> 8 : v & 0xff;
  }
  gate(alto: boolean) {
    const subiu = alto && !this.porta; this.porta = alto;
    if (this.modo === 2 || this.modo === 3) { if (!alto) this.saida = true; else if (subiu && this.n) this.novo = true; }
    if ((this.modo === 1 || this.modo === 5) && subiu && this.n) this.novo = true;
  }
  private metade() { this.resta = this.saida ? Math.ceil(this.n / 2) : Math.floor(this.n / 2); this.valor = 2 * (this.saida && this.n & 1 ? this.resta - 1 : this.resta); }
  /** Uma descida do CLK. */
  tique() {
    const { modo } = this;
    if (this.novo) {
      this.novo = false; this.carregado = this.armado = true; this.valor = this.n;
      if (modo === 1) this.saida = false;
      if (modo === 3) { this.saida = true; this.metade(); }
      return;
    }
    if (!this.carregado) return;
    if (modo === 4 || modo === 5) this.saida = true;
    if (!this.porta && modo !== 1 && modo !== 5) return;
    if (modo === 3) {
      if (--this.resta > 0) { this.valor -= 2; return; }
      this.saida = !this.saida || this.n < 2; this.metade(); return;
    }
    if (modo === 2 && this.valor <= 1) { this.valor = this.n; this.saida = this.n > 1; return; }
    this.valor = this.valor ? this.valor - 1 : this.max - 1;
    if (modo === 2) { if (this.valor === 1) this.saida = false; return; }
    if (!this.valor && this.armado) { this.armado = false; this.saida = modo < 2; }
  }
}

/** 8253: três contadores de 16 bits, nos modos 0 a 5. */
export class Pit8253 {
  k = [new Contador(), new Contador(), new Contador()];
  /** Contadores com o CLK ligado a um fio; os outros usam o clock interno. */
  externo = [false, false, false];
  aoMudar: (t: number) => void = () => {};
  aviso: (m: string) => void = () => {};
  readonly f: number;
  private n = 0;
  constructor(f: number) { this.f = f; }
  ler(r: number) { return r < 3 ? this.k[r].ler() : 0xff; }
  escrever(r: number, v: number) {
    const q = r < 3 ? r : v >> 6;
    if (q === 3) return this.aviso('A leitura de volta (bits 7 e 6 em 1) é do 8254. O 8253 não tem.');
    const m = r < 3 ? this.k[q].escrever(v) : this.k[q].controlar(v);
    if (m) this.aviso(m);
  }
  /** Conta até `t`; com `parar`, volta assim que ele disser sim. Devolve o instante em que ficou. */
  ate(t: number, parar?: () => boolean): number {
    const { k, externo, f } = this, fim = Math.floor(t * f), vivos = k.filter((c, i) => !externo[i] && c.modo >= 0);
    if (!vivos.length) { this.n = Math.max(this.n, fim); return t; }
    while (this.n < fim) {
      this.n++;
      let mudou = false;
      for (const c of vivos) { const a = c.saida; c.tique(); if (c.saida !== a) mudou = true; }
      if (mudou) { this.aoMudar(this.n / f); if (parar?.()) return this.n / f; }
    }
    return t;
  }
}

/** 8251 no modo assíncrono. */
export class Usart8251 {
  txd = true; aviso: (m: string) => void = () => {};
  /** Byte que saiu inteiro pelo TXD. */
  aoEnviar: (b: number) => void = () => {};
  /** Segundos de um período do TxC e RxC. */
  periodo: () => number;
  /** Bytes que chegam prontos, da tela. */
  fila: number[] = [];
  private estado: 'modo' | 'sinc' | 'comando' = 'modo'; private sincs = 0; private modo = 0; private cmd = 0;
  private espera: number | undefined; private bits: number[] = []; private byteTx = 0; private tTx = Infinity;
  private dado = 0; private chegou = false; private erros = 0;
  private rx = true; private tRx = Infinity; private recebidos: number[] = []; private tFila = Infinity;
  constructor(periodo: () => number) { this.periodo = periodo; }

  private get tamanho() { return 5 + (this.modo >> 2 & 3); }
  private get bit() { return this.periodo() * [1, 1, 16, 64][this.modo & 3]; }
  private get paridade() { return (this.modo & 0x10) !== 0; }
  private par(v: number) { let p = this.modo & 0x20 ? 0 : 1; for (; v; v >>= 1) p ^= v & 1; return p; }
  get rxrdy() { return this.chegou && (this.cmd & 4) !== 0; }
  get txrdy() { return this.espera === undefined && (this.cmd & 1) !== 0; }
  get status() { return (this.espera === undefined ? 1 : 0) | (this.chegou ? 2 : 0) | (this.espera === undefined && !this.bits.length ? 4 : 0) | this.erros; }
  get proximo() { return Math.min(this.tTx, this.tRx, this.tFila); }
  get resumo() { return this.estado !== 'comando' ? 'à espera do modo' : `${(1 / this.bit).toFixed(0)} baud, ${this.tamanho}${this.paridade ? (this.modo & 0x20 ? 'E' : 'O') : 'N'}${['?', '1', '1,5', '2'][this.modo >> 6]}`; }

  ler(r: number) { if (r) return this.status; this.chegou = false; return this.dado; }
  escrever(r: number, v: number, t: number) {
    if (!r) {
      if (this.estado !== 'comando') return this.aviso('8251: mande a palavra de modo e a de comando na porta de controle antes do dado.');
      if (!(this.cmd & 1)) this.aviso('8251: dado escrito com o transmissor desligado. Ligue o bit 0 (TxEN) do comando.');
      this.espera = v; this.carregar(t); return;
    }
    if (this.estado === 'modo') { this.modo = v; this.sincs = v & 3 ? 0 : v & 0x80 ? 1 : 2; this.estado = this.sincs ? 'sinc' : 'comando'; return; }
    if (this.estado === 'sinc') { if (!--this.sincs) this.estado = 'comando'; return; }
    if (v & 0x40) { this.estado = 'modo'; this.cmd = this.erros = 0; this.chegou = false; this.espera = undefined; this.bits = []; this.txd = true; this.tTx = this.tRx = Infinity; return; }
    this.cmd = v;
    if (v & 0x10) this.erros = 0;
    if (!(this.modo & 3)) { if (v & 5) this.aviso('8251: o modo síncrono não existe aqui. Use o assíncrono, com 01, 10 ou 11 nos bits 1 e 0 do modo.'); this.cmd = 0; return; }
    if (v & 8) this.txd = false; else if (!this.bits.length) this.txd = true;
    this.carregar(t); this.puxar(t);
  }
  private carregar(t: number) {
    if (this.bits.length || this.espera === undefined || !(this.cmd & 1)) return;
    if (!Number.isFinite(this.bit)) return this.aviso('8251: o clock dele vem do OUT2 do 8253, que ainda não tem contagem no modo 2 ou 3. Programe o contador 2 antes.');
    const v = this.byteTx = this.espera & ((1 << this.tamanho) - 1);
    this.espera = undefined;
    this.bits = [0, ...Array.from({ length: this.tamanho }, (_, i) => v >> i & 1), ...(this.paridade ? [this.par(v)] : []), 1];
    this.txd = false; this.tTx = t + this.bit;
  }
  /** Byte da tela: chega inteiro depois do tempo de um quadro. */
  receber(b: number, t: number) { this.fila.push(b); this.puxar(t); }
  private puxar(t: number) { if (this.fila.length && this.tFila === Infinity && this.cmd & 4) this.tFila = t + 10 * this.bit; }
  private entrega(v: number) { if (this.chegou) this.erros |= 0x10; this.dado = v; this.chegou = true; }
  pinoRx(alto: boolean, t: number) {
    if (!alto && this.rx && this.tRx === Infinity && this.cmd & 4) { this.recebidos = []; this.tRx = t + this.bit / 2; }
    this.rx = alto;
  }
  /** O que está marcado para `proximo`. */
  passo() {
    const t = this.proximo;
    if (t === this.tFila) { this.tFila = Infinity; this.entrega(this.fila.shift()! & ((1 << this.tamanho) - 1)); this.puxar(t); return; }
    if (t === this.tRx) {
      this.recebidos.push(this.rx ? 1 : 0);
      const n = this.tamanho, q = this.recebidos;
      if (q.length === 1 && q[0]) { this.tRx = Infinity; return; } // foi só um ruído
      if (q.length < n + (this.paridade ? 3 : 2)) { this.tRx = t + this.bit; return; }
      const v = q.slice(1, n + 1).reduce((a, b, i) => a | b << i, 0);
      if (this.paridade && q[n + 1] !== this.par(v)) this.erros |= 8;
      if (!q.at(-1)) this.erros |= 0x20;
      this.tRx = Infinity; this.entrega(v); return;
    }
    this.bits.shift();
    if (this.bits.length) { this.txd = !!this.bits[0] && !(this.cmd & 8); this.tTx = t + this.bit * (this.bits.length > 1 ? 1 : [1, 1, 1.5, 2][this.modo >> 6]); return; }
    this.tTx = Infinity; this.aoEnviar(this.byteTx); this.carregar(t);
  }
}
