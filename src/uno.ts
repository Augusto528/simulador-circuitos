// Arduino Uno e Nano (o mesmo ATmega328P): CPU do avr8js e a ligação elétrica dos pinos.
import { CPU, AVRTimer, AVRIOPort, AVRADC, AVRUSART, avrInstruction, timer0Config, timer1Config, timer2Config,
  portBConfig, portCConfig, portDConfig, adcConfig, usart0Config, PinState } from 'avr8js';

export const CLOCK = 16e6;

export function lerHex(hex: string): Uint16Array {
  const flash = new Uint8Array(32768).fill(0xff);
  for (const l of hex.split(/\r?\n/)) {
    if (l.slice(7, 9) !== '00') continue;
    const fim = parseInt(l.slice(1, 3), 16), end = parseInt(l.slice(3, 7), 16);
    for (let i = 0; i < fim; i++) flash[end + i] = parseInt(l.slice(9 + 2 * i, 11 + 2 * i), 16);
  }
  return new Uint16Array(flash.buffer);
}

/** A6 e A7 do Nano só leem tensão: não têm porta digital. */
const soAdc = (pino: string) => pino === 'A6' || pino === 'A7';

export class Uno {
  cpu: CPU;
  led13 = false;
  aoEnviar: (byte: number) => void = () => {};
  /** Chamado logo depois de um pino mudar, antes de qualquer outra instrução. */
  aoMudar: () => void = () => {};
  private b: AVRIOPort; private c: AVRIOPort; private d: AVRIOPort;
  private adc: AVRADC; private usart: AVRUSART;
  private entrada: number[] = [];

  constructor(hex: string) {
    this.cpu = new CPU(lerHex(hex));
    for (const cfg of [timer0Config, timer1Config, timer2Config]) new AVRTimer(this.cpu, cfg);
    this.b = new AVRIOPort(this.cpu, portBConfig);
    this.c = new AVRIOPort(this.cpu, portCConfig);
    this.d = new AVRIOPort(this.cpu, portDConfig);
    this.adc = new AVRADC(this.cpu, adcConfig);
    this.usart = new AVRUSART(this.cpu, usart0Config, CLOCK);
    this.usart.onByteTransmit = (x) => this.aoEnviar(x);
    this.usart.onRxComplete = () => this.proximo();
    for (const p of [this.b, this.c, this.d]) p.addListener(() => {
      this.led13 = this.b.pinState(5) === PinState.High;
      this.aoMudar();
    });
  }

  get tempo() { return this.cpu.cycles / CLOCK; }

  /** Executa até o instante `t`. É o laço mais quente do app: 16 milhões de ciclos por segundo. */
  executarAte(t: number) {
    const { cpu } = this, fim = t * CLOCK;
    while (cpu.cycles < fim) { avrInstruction(cpu); cpu.tick(); }
  }

  private porta(pino: string): [AVRIOPort, number] {
    if (pino[0] === 'A') return [this.c, Number(pino[1])];
    const n = Number(pino);
    return n < 8 ? [this.d, n] : [this.b, n - 8];
  }

  /** Equivalente do pino: tensão e resistência. ~25 Ω na saída e ~35 kΩ no pull-up (datasheet do ATmega328P). */
  saida(pino: string): { v: number; r: number } {
    if (soAdc(pino)) return { v: 0, r: 1e9 };
    const [p, i] = this.porta(pino);
    const s = p.pinState(i);
    if (s === PinState.High) return { v: 5, r: 25 };
    if (s === PinState.Low) return { v: 0, r: 25 };
    return s === PinState.InputPullUp ? { v: 5, r: 35e3 } : { v: 0, r: 1e9 };
  }

  /** Níveis lógicos: baixo até 0,3·VCC, alto a partir de 0,6·VCC; no meio, mantém o anterior. */
  ler(pino: string, v: number) {
    if (pino[0] === 'A') this.adc.channelValues[Number(pino[1])] = Math.min(5, Math.max(0, v));
    if (soAdc(pino)) return;
    const [p, i] = this.porta(pino);
    if (v >= 3) p.setPin(i, true);
    else if (v <= 1.5) p.setPin(i, false);
  }

  receber(bytes: Uint8Array) {
    const parado = this.entrada.length === 0;
    this.entrada.push(...bytes);
    if (parado) this.proximo();
  }

  private proximo() {
    if (this.entrada.length && this.usart.writeByte(this.entrada[0])) this.entrada.shift();
  }
}
