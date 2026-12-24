// Raspberry Pi Pico: o firmware oficial do MicroPython rodando no emulador rp2040js, e a ligação elétrica dos pinos.
import { GPIOPinState, Simulator, USBCDC, type RPI2C } from 'rp2040js';
import type { Aba } from './compilador.ts';
import { instalarRom } from './romPico.ts';
import type { EscravoI2C } from './i2cPinos.ts';
import { MicroPython } from './micropython.ts';

const NS = 8; // um ciclo a 125 MHz
const VCC = 3.3;
const F_I2C = 3, F_SPI = 1;

let firmware: Promise<Uint8Array> | undefined;
export const carregarFirmware = () => (firmware ??= fetch(new URL('/pico/micropython.bin', location.href)).then(async (r) => {
  if (!r.ok) throw new Error('Não achei o MicroPython dentro do app.');
  return new Uint8Array(await r.arrayBuffer());
}));

export interface ProgramaPico { firmware: Uint8Array; codigo: string; abas?: Aba[] }

/** Número do GPIO de um pino da placa. */
const gp = (pino: string) => Number(pino.slice(2));

export class Pico extends MicroPython {
  private s = new Simulator(); // só pelo relógio e pelo chip; o laço é o daqui
  private clock = this.s.clock;
  private m = this.s.rp2040;
  private niveis: boolean[] = [];
  private cdc: USBCDC;
  private daRom: () => number;
  private zero = 0;
  private fim = 0;

  constructor(p: ProgramaPico) {
    super();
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
    m.spi.forEach((c, k) => {
      const em = (papel: number) => (pino: string) => { const n = gp(pino); return m.gpio[n].functionSelect === F_SPI && n % 4 === papel && (n >> 3) % 2 === k; };
      c.onTransmit = (b) => { const r = this.aoSpi(em(2), em(3), em(0), b); this.clock.createAlarm(() => c.completeTransmit(r)).schedule((c.dataBits * 1e9) / c.clockFrequency); };
    });
    this.iniciar(p.codigo, p.abas);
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

  protected partir() {
    const { clock } = this;
    this.fim = clock.nanos + 1e6;
    this.abastecer();
    while (clock.nanos < this.fim - 1e-3) this.passo();
  }
  protected gpio(pino: string) { return gp(pino); }

  /** Executa até o instante `t`. */
  executarAte(t: number) {
    const { clock } = this;
    this.fim = this.zero + t * 1e9;
    this.abastecer();
    while (clock.nanos < this.fim - 1e-3) this.passo();
  }
  conferirEm(s: number) { this.fim = Math.min(this.fim, this.clock.nanos + s * 1e9); }

  // ---- serial, pela USB
  private abastecer() { while (this.fila.length && !this.cdc.txFIFO.full) this.cdc.sendSerialByte(this.fila.shift()!); }

  // shortcut: o controlador I2C troca bytes inteiros com as peças, com SDA e SCL parados no osciloscópio; mover os pinos quando for estudar o protocolo.
  private ligarI2C(c: RPI2C, k: number) {
    let peca: EscravoI2C | undefined;
    const { clock, m: { gpio } } = this;
    const daqui = (bits: number, g: () => void) => clock.createAlarm(g).schedule(bits * Math.max(1e3, (c.sclLowPeriod + c.sclHighPeriod) * NS));
    const daqui2 = (n: number, resto: number) => gpio[n].functionSelect === F_I2C && n % 4 === 2 * k + resto;
    c.onStart = () => daqui(1, () => c.completeStart());
    c.onStop = () => { peca = undefined; daqui(1, () => c.completeStop()); };
    c.onConnect = (end, modo) => daqui(9, () => { peca = this.barras.filter((b) => daqui2(b.sda, 0) && daqui2(b.scl, 1)).flatMap((b) => b.barra.pecas).find((q) => q.inicio(end, modo === 0)); c.completeConnect(!!peca); });
    c.onWriteByte = (b) => daqui(9, () => c.completeWrite(peca?.escrever(b) ?? false));
    c.onReadByte = () => daqui(9, () => c.completeRead(peca?.ler() ?? 0xff));
  }

  private porBits(b: MicroPython['barras'][number]) {
    const alto = (n: number) => this.m.gpio[n].value !== GPIOPinState.Low;
    if (b.barra.passo(alto(b.sda), alto(b.scl))) this.nivel(b.sda, !b.barra.puxa);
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
    if (this.barras.some((b) => b.barra.puxa && b.sda === n)) return this.nivel(n, false);
    if (v >= 2 || v <= 0.8) this.nivel(n, v >= 2);
  }
  private nivel(n: number, x: boolean) { if (x !== this.niveis[n]) this.m.gpio[n].setInputValue(this.niveis[n] = x); }
}
