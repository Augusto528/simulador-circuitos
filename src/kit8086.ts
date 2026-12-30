// Kit 8086: processador, memória de 1 MB, um 8255 (portas A, B e C), no kit completo também 8259, 8253 e 8251, e os serviços de DOS e BIOS mais usados nos exercícios.
import { AX, BX, CS, CX, Cpu8086, DS, DX, ES, SP, SS } from './cpu8086.ts';
import type { Programa } from './montador.ts';
import { Pic8259, Pit8253, Ppi8255, Usart8251 } from './perifericos8086.ts';

/** `pic`, `pit` e `usart` são endereços; `baud` é o clock do 8251 em Hz, ou 0 para a saída OUT2 do 8253. */
interface AjustesKit { base: number; passo: number; mhz: number; vetor?: number; pic?: number; pit?: number; usart?: number; clkPit?: number; baud?: number }
const SOLTO = { v: 0, r: 1e9 };
const hex = (n: number, d = 2) => n.toString(16).toUpperCase().padStart(d, '0');

export class Kit8086 {
  cpu = new Cpu8086();
  ppi = new Ppi8255();
  /** Só no kit completo. */
  pic?: Pic8259; pit?: Pit8253; usart?: Usart8251;
  private chips: { nome: string; base: number; n: number; ler: (r: number) => number; escrever: (r: number, v: number) => void }[];
  /** Pinos com fio. */
  fios = new Set<string>();
  private evento: number | undefined; private mudando = false; private deNovo = false; private fio = '';
  prog: Programa;
  led13 = false;
  /** Depuração: parado entre duas instruções. */
  pausada = false;
  private linhasParada = new Set<number>();
  /** Linhas com ponto de parada; numa linha sem instrução, vale a próxima que tiver. */
  set paradas(l: Set<number>) { const com = [...new Set(this.prog.linhas.values())].sort((a, b) => a - b); this.linhasParada = new Set([...l].map((n) => com.find((c) => c >= n) ?? 0)); }
  get paradas() { return this.linhasParada; }
  /** Por que o programa acabou, ou vazio enquanto roda. */
  fim = '';
  esperando = false;
  avisos = new Set<string>();
  aoEnviar: (byte: number) => void = () => {};
  aoMudar: () => void = () => {};
  private teclas: number[] = [];
  private buffer = 0; // letras já lidas pela função 0Ah
  private nmi = false; private intr = false; private nivel: Record<string, boolean> = {};
  private linhaDe = new Uint16Array(0x100000);
  private ultima = 0;
  private aj: AjustesKit; private clock: number;

  constructor(prog: Programa, aj: AjustesKit) {
    this.prog = prog; this.aj = aj; this.clock = aj.mhz * 1e6;
    const { cpu } = this;
    for (const b of prog.blocos) cpu.mem.set(b.bytes, b.end);
    for (const [e, l] of prog.linhas) this.linhaDe[e] = l;
    cpu.s[CS] = prog.cs; cpu.s[SS] = prog.ss; cpu.s[DS] = cpu.s[ES] = prog.ds; cpu.ip = prog.ip; cpu.r[SP] = prog.sp;
    cpu.if = 1;
    if (prog.cs === prog.ds) cpu.por16(prog.ss, prog.sp, 0); // RET no fim de um .COM cai no INT 20h do PSP
    cpu.entra = (p, w) => this.entra(p) | (w ? this.entra(p + 1) << 8 : 0);
    cpu.sai = (p, v, w) => { this.sai(p, v & 0xff); if (w) this.sai(p + 1, v >> 8); };
    cpu.servico = (n) => this.servico(n);
    this.chips = [{ nome: '8255', base: aj.base, n: 4, ler: (r) => this.ppi.ler(r), escrever: (r, v) => this.ppi.escrever(r, v) }];
    if (aj.pic === undefined) return;
    const pic = this.pic = new Pic8259(), pit = this.pit = new Pit8253(aj.clkPit!), aviso = (m: string) => { this.avisos.add(m); };
    const usart = this.usart = new Usart8251(() => { if (aj.baud) return 1 / aj.baud; const c = pit.k[2]; return (c.modo === 2 || c.modo === 3) && c.n ? c.n / pit.f : Infinity; });
    pic.aviso = pit.aviso = usart.aviso = aviso; usart.aoEnviar = (b) => this.aoEnviar(b);
    pit.aoMudar = (t) => { if (![...this.fios].some((f) => f.startsWith('OUT'))) return; this.evento = t; this.conferir(); };
    this.chips.push({ nome: '8259', base: aj.pic, n: 2, ler: (r) => pic.ler(r), escrever: (r, v) => pic.escrever(r, v) }, { nome: '8253', base: aj.pit!, n: 4, ler: (r) => pit.ler(r), escrever: (r, v) => pit.escrever(r, v) },
      { nome: '8251', base: aj.usart!, n: 2, ler: (r) => usart.ler(r), escrever: (r, v) => usart.escrever(r, v, this.tempo) });
    const donos = new Map<number, string>();
    for (const c of this.chips) for (let r = 0; r < c.n; r++) { const p = c.base + r * aj.passo; if (donos.has(p)) aviso(`O ${donos.get(p)} e o ${c.nome} dividem a porta ${hex(p)}h. Mude o endereço de um deles nos campos do kit.`); else donos.set(p, c.nome); }
  }

  /** Durante uma mudança nos chips, o instante dela. */
  get tempo() { return this.evento ?? this.cpu.ciclos / this.clock; }
  private get pedido() { return this.pic ? this.pic.pedido >= 0 : this.intr; }

  /** Leva contadores e serial até `t`, ou até algo acordar o processador parado. */
  private andar(t: number, parar?: () => boolean): number {
    const { pit, usart } = this;
    if (!pit || !usart) return t;
    for (;;) {
      const u = usart.proximo, vai = Math.min(u, t), foi = pit.ate(vai, parar);
      if (foi < vai) { this.evento = undefined; return foi; }
      if (u > t) { this.evento = undefined; return t; }
      this.evento = u; usart.passo(); this.conferir();
      if (parar?.()) { this.evento = undefined; return u; }
    }
  }
  /** Avisa o circuito se algum fio dos chips mudou. O circuito pode responder na hora e mudar outro. */
  private conferir() {
    const f = `${this.ppi.fio},${this.pit?.k.map((c) => +c.saida)},${this.usart && [+this.usart.txd, +this.usart.rxrdy, +this.usart.txrdy]}`;
    if (f === this.fio) return;
    this.fio = f;
    if (this.mudando) { this.deNovo = true; return; }
    this.mudando = true;
    for (let n = 0; n < 100; n++) { this.deNovo = false; this.aoMudar(); if (!this.deNovo) break; }
    this.mudando = false;
  }
  /** Linha do texto da próxima instrução. */
  get linha() { const c = this.cpu; return this.linhaDe[((c.s[CS] << 4) + c.ip) & 0xfffff]; }

  executarAte(t: number) {
    const { cpu } = this, fim = t * this.clock;
    while (cpu.ciclos < fim && !this.pausada) {
      if (this.fim || (cpu.parada && !this.nmi && !(this.pedido && cpu.if))) {
        const foi = this.andar(t, this.fim ? undefined : () => this.nmi || (this.pedido && !!cpu.if));
        cpu.ciclos = Math.max(cpu.ciclos, Math.floor(foi * this.clock) + 1);
        if (foi < t) continue;
        return;
      }
      this.instrucao();
      if (this.paradas.size && !this.esperando && this.paradas.has(this.linha)) this.pausada = true;
    }
  }

  /** Uma instrução, para o passo a passo. */
  instrucao() {
    if (this.fim) return;
    const { cpu } = this;
    if (cpu.podeInterromper()) {
      if (this.nmi) { this.nmi = false; this.atende(2, 'NMI'); if (this.fim) return; }
      else if (this.pedido && cpu.if) { this.intr = false; this.atende(this.pic ? this.pic.atender() : this.aj.vetor!, this.pic ? 'INTR, pedido pelo 8259' : 'INTR'); if (this.fim) return; }
    }
    const e = ((cpu.s[CS] << 4) + cpu.ip) & 0xfffff, l = this.linhaDe[e];
    if (l) this.ultima = l;
    else if (e !== this.prog.ds * 16) {
      this.acaba(`O programa saiu do código depois da linha ${this.ultima}, para ${hex(cpu.s[CS], 4)}:${hex(cpu.ip, 4)}. Termine com MOV AH,4Ch e INT 21h, HLT ou um JMP.`);
      return;
    }
    this.esperando = false;
    cpu.passo();
    this.andar(cpu.ciclos / this.clock);
  }
  private atende(n: number, pino: string) {
    if (!this.temRotina(n)) return this.acaba(`Chegou um sinal em ${pino} e não há rotina no vetor ${hex(n)}h. Grave o endereço dela em 0000:${hex(4 * n, 4)}.`);
    this.cpu.interromper(n);
  }
  private temRotina(n: number) { return !!(this.cpu.ler16(0, 4 * n) | this.cpu.ler16(0, 4 * n + 2)); }
  private acaba(m: string) { this.fim = m; }

  // ---- chips e pinos
  private achar(porta: number) { for (const c of this.chips) { const r = (porta - c.base) / this.aj.passo; if (r >= 0 && r < c.n && Number.isInteger(r)) return { c, r }; } }
  private entra(porta: number) {
    porta &= 0xffff;
    const a = this.achar(porta);
    if (!a) { this.semPorta(porta); return 0xff; }
    const v = a.c.ler(a.r);
    this.conferir();
    return v;
  }
  private sai(porta: number, v: number) {
    porta &= 0xffff;
    const a = this.achar(porta);
    if (!a) return this.semPorta(porta);
    a.c.escrever(a.r, v);
    this.conferir(); // refazer o circuito a cada OUT repetido é o que mais custa
  }
  private semPorta(p: number) { this.avisos.add(`Não há nada na porta ${hex(p)}h. ${this.chips.map((c) => `O ${c.nome} está em ${Array.from({ length: c.n }, (_, k) => `${hex(c.base + k * this.aj.passo)}h`).join(', ')}`).join('. ')}: toque no kit para mudar.`); }

  /** 82C55A: cerca de 150 Ω na saída (0,4 V com 2,5 mA); os outros chips do kit são da mesma família. */
  saida(pino: string): { v: number; r: number } {
    const nivel = (on: unknown) => ({ v: on ? 5 : 0, r: 150 }), { pit, usart } = this;
    if (pino[0] === 'P') { const p = 'ABC'.indexOf(pino[1]), b = 1 << Number(pino[2]); return this.ppi.entradas(p) & b ? SOLTO : nivel(this.ppi.fora(p) & b); }
    if (pit && pino.startsWith('OUT')) return nivel(pit.k[Number(pino[3])].saida);
    if (usart && pino === 'TXD') return nivel(usart.txd);
    if (usart && pino === 'RXRDY') return nivel(usart.rxrdy);
    if (usart && pino === 'TXRDY') return nivel(usart.txrdy);
    return SOLTO;
  }
  /** Níveis TTL: baixo até 0,8 V e alto a partir de 2 V; no meio, mantém. */
  ler(pino: string, v: number) {
    const alto = v >= 2 ? true : v <= 0.8 ? false : undefined;
    if (alto === undefined) return;
    if (pino[0] === 'P') { this.ppi.pino('ABC'.indexOf(pino[1]), 1 << Number(pino[2]), alto); if (this.ppi.modoA || this.ppi.modoB) this.conferir(); return; }
    const antes = this.nivel[pino], k = Number(pino.at(-1));
    this.nivel[pino] = alto;
    if (pino.startsWith('CLK')) this.pit!.externo[k] = true;
    if (antes === alto) return;
    if (pino.startsWith('IR')) this.pic!.pino(k, alto);
    else if (pino.startsWith('GATE')) { this.pit!.k[k].gate(alto); this.conferir(); }
    else if (pino.startsWith('CLK')) { if (antes && !alto) { this.pit!.k[k].tique(); this.conferir(); } }
    else if (pino === 'RXD') { this.semFio = false; this.usart!.pinoRx(alto, this.tempo); }
    else if (alto && antes === false) { if (pino === 'NMI') this.nmi = true; else if (pino === 'INTR') this.intr = true; }
  }
  /** RXD sem fio: o que se escreve na tela chega nele. */
  private semFio = true;

  // ---- DOS e BIOS
  receber(bytes: Uint8Array) { this.teclas.push(...bytes); if (this.usart && this.semFio) for (const b of bytes) this.usart.receber(b, this.tempo); }
  /** Repete a instrução INT até chegar uma tecla. */
  private espera() { this.cpu.ip = (this.cpu.ip - 2) & 0xffff; this.esperando = true; return true; }

  private servico(n: number): boolean {
    const { cpu } = this, { r, s } = cpu, ah = r[AX] >> 8, dl = r[DX] & 0xff, al = (v: number) => cpu.porReg(0, v, 0);
    if (this.temRotina(n)) return false;
    cpu.ciclos += 51;
    if (n === 0) { this.acaba(`Divisão por zero, ou quociente que não cabe, na linha ${this.ultima}. Antes de DIV, confira o DX (16 bits) ou o AH (8 bits).`); return true; }
    if (n === 3) { this.pausada = true; return true; }
    if (n === 4) return true;
    if (n === 0x20) { this.acaba('Programa terminado.'); return true; }
    if (n === 0x21) switch (ah) {
      case 0x00: this.acaba('Programa terminado.'); return true;
      case 0x01: case 0x07: case 0x08: if (!this.teclas.length) return this.espera(); al(this.teclas.shift()!); if (ah === 1) this.aoEnviar(r[AX] & 0xff); return true;
      case 0x02: this.aoEnviar(dl); al(dl); return true;
      case 0x06: if (dl !== 0xff) { this.aoEnviar(dl); return true; } cpu.zf = this.teclas.length ? 0 : 1; al(this.teclas.shift() ?? 0); return true;
      case 0x09: {
        for (let i = 0; ; i++) {
          const b = cpu.ler8(s[DS], r[DX] + i);
          if (b === 0x24) break;
          if (i > 0xffff) { this.acaba(`INT 21h, AH=09h na linha ${this.ultima}: o texto em DS:DX não termina com "$".`); break; }
          if (i > 4000) { this.acaba(`INT 21h, AH=09h na linha ${this.ultima}: 4.000 letras sem achar "$". Falta o "$" no fim do texto ou carregar o DS.`); break; }
          this.aoEnviar(b);
        }
        al(0x24); return true;
      }
      case 0x0a: {
        const max = cpu.ler8(s[DS], r[DX]);
        while (this.teclas.length) {
          const t = this.teclas.shift()!;
          if (t === 13) { cpu.por8(s[DS], r[DX] + 1, this.buffer); cpu.por8(s[DS], r[DX] + 2 + this.buffer, 13); this.buffer = 0; this.aoEnviar(13); return true; }
          if (t === 8) { if (this.buffer) { this.buffer--; this.aoEnviar(8); } } else if (this.buffer < max - 1) { cpu.por8(s[DS], r[DX] + 2 + this.buffer++, t); this.aoEnviar(t); }
        }
        return this.espera();
      }
      case 0x0b: al(this.teclas.length ? 0xff : 0); return true;
      case 0x25: cpu.por16(0, 4 * (r[AX] & 0xff), r[DX]); cpu.por16(0, 4 * (r[AX] & 0xff) + 2, s[DS]); return true;
      case 0x2c: { const c = Math.floor(this.tempo * 100); r[CX] = ((Math.floor(c / 360000) % 24) << 8) | Math.floor(c / 6000) % 60; r[DX] = ((Math.floor(c / 100) % 60) << 8) | c % 100; return true; }
      case 0x30: r[AX] = 5; return true;
      case 0x35: { const k = 4 * (r[AX] & 0xff); r[BX] = cpu.ler16(0, k); s[ES] = cpu.ler16(0, k + 2); return true; }
      case 0x4c: { const c = r[AX] & 0xff; this.acaba(c ? `Programa terminado com código ${c}.` : 'Programa terminado.'); return true; }
    }
    if (n === 0x10) {
      if (ah === 0x0e) this.aoEnviar(r[AX] & 0xff);
      else if (ah === 0 || (ah === 6 && !(r[AX] & 0xff))) this.aoEnviar(12);
      else if (ah === 9 || ah === 0x0a) for (let i = Math.min(r[CX], 2000); i--;) this.aoEnviar(r[AX] & 0xff);
      else this.avisos.add(`A saída daqui é só texto corrido: INT 10h, AH=${hex(ah)}h, foi ignorada.`);
      if (ah === 0 && (r[AX] & 0xff) > 7) this.avisos.add('Modo gráfico não existe aqui: a saída é só texto.');
      return true;
    }
    if (n === 0x15 && ah === 0x86) { cpu.ciclos += Math.round((r[CX] * 65536 + r[DX]) * 1e-6 * this.clock); cpu.cf = 0; return true; }
    if (n === 0x16) {
      if (ah === 0) { if (!this.teclas.length) return this.espera(); r[AX] = this.teclas.shift()!; return true; }
      if (ah === 1) { cpu.zf = this.teclas.length ? 0 : 1; if (this.teclas.length) r[AX] = this.teclas[0]; return true; }
    }
    if (n === 0x1a && ah === 0) { const k = Math.floor(this.tempo * 18.2065); r[CX] = k >>> 16; r[DX] = k; al(0); return true; }
    this.acaba(n === 0x21 || n === 0x10 || n === 0x15 || n === 0x16 || n === 0x1a ? `INT ${hex(n)}h com AH=${hex(ah)}h não existe neste simulador (linha ${this.ultima}).` : `INT ${hex(n)}h na linha ${this.ultima}, e não há rotina nesse vetor.`);
    return true;
  }
}
