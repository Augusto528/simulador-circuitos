// Raspberry Pi Pico: o firmware oficial do MicroPython rodando no emulador rp2040js, e a ligação elétrica dos pinos.
import { GPIOPinState, Simulator, USBCDC, type RPI2C } from 'rp2040js';
import type { Aba } from './compilador.ts';
import { instalarRom } from './romPico.ts';
import type { EscravoI2C } from './uno.ts';

const NS = 8; // um ciclo a 125 MHz
const VCC = 3.3;
const F_I2C = 3;
const [CTRL_A, CTRL_B, CTRL_D] = ['\x01', '\x02', '\x04'];

let firmware: Promise<Uint8Array> | undefined;
export const carregarFirmware = () => (firmware ??= fetch(new URL('/pico/micropython.bin', location.href)).then(async (r) => {
  if (!r.ok) throw new Error('Não achei o MicroPython dentro do app.');
  return new Uint8Array(await r.arrayBuffer());
}));

export interface ProgramaPico { firmware: Uint8Array; codigo: string; abas?: Aba[] }

/** SDA e SCL com peças, e onde está a conversa quando ela é feita pino a pino. */
interface Barra { sda: number; scl: number; pecas: EscravoI2C[]; d: boolean; c: boolean; n: number; byte: number; fase: 'endereco' | 'escrever' | 'ler'; peca?: EscravoI2C; puxa: boolean }

/** Número do GPIO de um pino da placa. */
const gp = (pino: string) => Number(pino.slice(2));

export class Pico {
  led13 = false;
  aoEnviar: (byte: number) => void = () => {};
  /** Chamado logo depois de um pino mudar, antes de qualquer outra instrução. */
  aoMudar: () => void = () => {};
  /** Pinos com fio; nos outros, o resistor interno decide o nível lido. */
  ligados = new Set<string>();
  private barras: Barra[] = [];
  pausada = false;
  /** Erro do Python, com a linha do programa. */
  erro?: { linha: number; aba?: string; texto: string };
  private s = new Simulator(); // só pelo relógio e pelo chip; o laço é o daqui
  private clock = this.s.clock;
  private m = this.s.rp2040;
  private niveis: boolean[] = [];
  private cdc: USBCDC;
  private daRom: () => number;
  private zero = 0;
  private fim = 0;
  private fila: number[] = [];
  private fase: 'partida' | 'programa' | 'erro' | 'saindo' | 'livre' = 'partida';
  private lido = '';

  constructor(p: ProgramaPico) {
    const { m } = this, mudo = () => {};
    m.logger = { debug: mudo, info: mudo, warn: mudo, error: mudo };
    this.daRom = instalarRom(m);
    m.flash.set(p.firmware);
    m.core.PC = 0x10000000;
    this.cdc = new USBCDC(m.usbCtrl);
    this.cdc.onSerialData = (b) => { for (const x of b) this.chegou(x); };
    this.cdc.onDeviceConnected = () => this.mandar('\r');
    m.adc.channelValues[4] = Math.round((0.706 / VCC) * 4095); // 27 °C no sensor interno
    m.i2c.forEach((c, k) => this.ligarI2C(c, k));
    this.esperar('>>> ');
    this.mandar(CTRL_A); this.esperar('exit\r\n>');
    for (const a of p.abas ?? []) { this.mandar(`f=open(${JSON.stringify(a.nome)},'w');f.write(${JSON.stringify(a.codigo)});f.close()${CTRL_D}`); this.esperar('\x04\x04>'); }
    this.mandar(p.codigo.replaceAll(CTRL_D, '') + CTRL_D); this.esperar('OK');
    this.fase = 'programa';
    this.zero = this.clock.nanos;
    m.gpio.forEach((g, k) => g.addListener(() => { 
      if (k === 25) this.led13 = g.value === GPIOPinState.High;
      if (!this.ligados.has(`GP${k}`) || g.value <= GPIOPinState.High) this.nivel(k, g.value === GPIOPinState.InputPullUp || g.value === GPIOPinState.High);
      this.aoMudar();
      for (const b of this.barras) if (g.functionSelect !== F_I2C && (k === b.sda || k === b.scl)) this.porBits(b);
    }));
  }

  get tempo() { return (this.clock.nanos - this.zero) / 1e9; }

  private passo() {
    const { clock, m: { core } } = this;
    if (core.waiting) {
      // Dormindo: pula direto para o próximo acontecimento, sem passar do combinado.
      const falta = this.fim - clock.nanos, d = clock.nanosToNextAlarm;
      clock.tick(d > 0 ? Math.min(d, falta) : falta);
    } else clock.tick(core.executeInstruction() * NS);
    const c = this.daRom();
    if (c) clock.tick(c * NS);
  }

  /** Roda até a placa mandar `texto`; só na partida, antes do instante zero. */
  private esperar(texto: string) {
    const { clock } = this, limite = clock.nanos + 20e9;
    this.lido = '';
    while (!this.lido.includes(texto)) {
      if (clock.nanos > limite) throw new Error('O MicroPython não respondeu ao ligar.');
      this.fim = clock.nanos + 1e6;
      this.abastecer();
      for (let k = 0; k < 256; k++) this.passo();
    }
  }

  /** Executa até o instante `t`. */
  executarAte(t: number) {
    const { clock } = this;
    this.fim = this.zero + t * 1e9;
    this.abastecer();
    while (clock.nanos < this.fim - 1e-3) this.passo();
  }
  conferirEm(s: number) { this.fim = Math.min(this.fim, this.clock.nanos + s * 1e9); }

  // ---- serial, pela USB
  private mandar(t: string) { this.fila.push(...new TextEncoder().encode(t)); }
  private abastecer() { while (this.fila.length && !this.cdc.txFIFO.full) this.cdc.sendSerialByte(this.fila.shift()!); }
  receber(b: Uint8Array) { for (const x of b) this.fila.push(x === 10 ? 13 : x); }

  private chegou(x: number) {
    if (this.fase === 'partida') { this.lido += String.fromCharCode(x); return; }
    if (this.fase === 'saindo') { if (x === 10) this.fase = 'livre'; return; } // o > do modo cru
    if (this.fase === 'livre') return this.aoEnviar(x);
    // No modo cru a placa manda a saída, um EOT, o erro, outro EOT.
    if (x !== 4) { if (this.fase === 'erro') this.lido += String.fromCharCode(x); if (x !== 13) this.aoEnviar(x); return; }
    if (this.fase === 'programa') { this.fase = 'erro'; this.lido = ''; return; }
    this.fase = 'saindo';
    const onde = [...this.lido.matchAll(/File "([^"]+)", line (\d+)/g)].at(-1), texto = this.lido.trim().split(/\r?\n/).at(-1);
    if (onde && texto) this.erro = { linha: Number(onde[2]), texto, ...(onde[1] !== '<stdin>' && { aba: onde[1] }) };
    this.mandar(CTRL_B); // o programa acabou: deixa a linha de comando do Python aberta
  }

  ligarPeca(sda: string, scl: string, peca: EscravoI2C) {
    const [d, c] = [gp(sda), gp(scl)];
    let b = this.barras.find((k) => k.sda === d && k.scl === c);
    if (!b) this.barras.push(b = { sda: d, scl: c, pecas: [], d: true, c: true, n: -1, byte: 0, fase: 'endereco', puxa: false });
    b.pecas.push(peca);
  }

  // shortcut: o controlador I2C troca bytes inteiros com as peças, com SDA e SCL parados no osciloscópio; mover os pinos quando for estudar o protocolo.
  private ligarI2C(c: RPI2C, k: number) {
    let peca: EscravoI2C | undefined;
    const { clock, m: { gpio } } = this;
    const daqui = (bits: number, g: () => void) => clock.createAlarm(g).schedule(bits * Math.max(1e3, (c.sclLowPeriod + c.sclHighPeriod) * NS));
    const daqui2 = (n: number, resto: number) => gpio[n].functionSelect === F_I2C && n % 4 === 2 * k + resto;
    c.onStart = () => daqui(1, () => c.completeStart());
    c.onStop = () => { peca = undefined; daqui(1, () => c.completeStop()); };
    c.onConnect = (end, modo) => daqui(9, () => { peca = this.barras.filter((b) => daqui2(b.sda, 0) && daqui2(b.scl, 1)).flatMap((b) => b.pecas).find((q) => q.inicio(end, modo === 0)); c.completeConnect(!!peca); });
    c.onWriteByte = (b) => daqui(9, () => c.completeWrite(peca?.escrever(b) ?? false));
    c.onReadByte = () => daqui(9, () => c.completeRead(peca?.ler() ?? 0xff));
  }

  /** Lado das peças no I2C feito pino a pino: SoftI2C e a busca de endereços, que o MicroPython faz assim. */
  private porBits(b: Barra) {
    const alto = (n: number) => this.m.gpio[n].value !== GPIOPinState.Low, [d, c] = [alto(b.sda), alto(b.scl)], [d0, c0] = [b.d, b.c];
    b.d = d; b.c = c;
    if (c && c0) { // SDA mexeu com SCL em 1: começo ou fim
      if (d0 && !d) { b.n = 0; b.byte = 0; b.fase = 'endereco'; b.peca = undefined; }
      else if (d && !d0) { b.n = -1; b.peca = undefined; }
      return;
    }
    if (c === c0 || b.n < 0) return;
    if (c) { // subida: vale o bit
      if (b.n < 8 && b.fase !== 'ler') b.byte = (b.byte << 1) | Number(d);
      if (b.n === 8 && b.fase === 'ler' && d) b.n = -2; // sem confirmação: a leitura acabou
      b.n++;
      return;
    }
    let puxa = false; // descida: a peça prepara o próximo bit
    if (b.n === 8 && b.fase !== 'ler') {
      if (b.fase === 'endereco') { b.peca = b.pecas.find((q) => q.inicio(b.byte >> 1, !(b.byte & 1))); puxa = !!b.peca; }
      else puxa = !!b.peca?.escrever(b.byte);
      if (!puxa) b.peca = undefined;
    } else if (b.n >= 9) {
      if (b.fase === 'endereco') b.fase = b.byte & 1 ? 'ler' : 'escrever';
      b.n = 0; b.byte = b.fase === 'ler' ? b.peca?.ler() ?? 0xff : 0;
    }
    if (b.fase === 'ler' && b.n < 8) puxa = !((b.byte >> (7 - b.n)) & 1);
    b.puxa = puxa;
    this.nivel(b.sda, !puxa);
  }

  // ---- pinos
  /** Equivalente do pino: uns 40 Ω na saída (acionamento padrão de 4 mA) e 60 kΩ nos resistores internos (50 a 80 kΩ no datasheet). */
  saida(pino: string): { v: number; r: number } {
    const s = this.m.gpio[gp(pino)].value;
    if (s === GPIOPinState.High) return { v: VCC, r: 40 };
    if (s === GPIOPinState.Low) return { v: 0, r: 40 };
    return s === GPIOPinState.InputPullUp ? { v: VCC, r: 60e3 } : s === GPIOPinState.InputPullDown ? { v: 0, r: 60e3 } : { v: 0, r: 1e9 };
  }

  /** Níveis lógicos com 3,3 V: baixo até 0,8 V, alto a partir de 2,0 V; no meio, mantém o anterior. */
  ler(pino: string, v: number) {
    const n = gp(pino);
    if (n >= 26) this.m.adc.channelValues[n - 26] = Math.round(Math.min(1, Math.max(0, v / VCC)) * 4095);
    if (this.m.gpio[n].value <= GPIOPinState.High) return; // saída: já lê o que ela mesma escreve
    if (this.barras.some((b) => b.puxa && b.sda === n)) return this.nivel(n, false);
    if (v >= 2 || v <= 0.8) this.nivel(n, v >= 2);
  }
  private nivel(n: number, x: boolean) { if (x !== this.niveis[n]) this.m.gpio[n].setInputValue(this.niveis[n] = x); }
}
