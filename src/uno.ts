// Placas com chip AVR (Uno, Nano, Mega 2560 e ATtiny85): CPU do avr8js e a ligação elétrica dos pinos.
import { ADCReference, CPU, AVRTimer, AVRIOPort, AVRADC, AVRUSART, AVRTWI, AVRSPI, AVREEPROM, EEPROMMemoryBackend, avrInstruction, PinState } from 'avr8js';
import { CHIPS, timer1Tiny, type Chip } from './chips.ts';
import { bytesDoHex } from './gravador.ts';
import { BarraI2C, type EscravoI2C } from './i2cPinos.ts';
import type { MicroPython } from './micropython.ts';
import type { Depuracao, LinhaCod } from './depurar.ts';

function lerHex(hex: string, tamanho = 32768): Uint16Array {
  const flash = new Uint8Array(tamanho).fill(0xff);
  flash.set(bytesDoHex(hex).subarray(0, tamanho));
  return new Uint16Array(flash.buffer);
}

/** Porta serial num pino: o nível de agora e se há um byte passando. */
interface Linha { u: AVRUSART; nivel: boolean; ocupada: boolean }

export class Uno {
  cpu: CPU;
  led13 = false;
  aoEnviar: (byte: number) => void = () => {};
  /** Chamado logo depois de um pino mudar, antes de qualquer outra instrução. */
  aoMudar: () => void = () => {};
  readonly chip: Chip;
  private portas: Record<string, AVRIOPort>;
  private pinos = new Map<string, [AVRIOPort, number]>();
  private adc: AVRADC; private usart?: AVRUSART;
  private entrada: number[] = [];
  /** Peças no barramento I2C agora; quem monta o circuito diz quais. */
  i2c: () => EscravoI2C[] = () => [];
  /** Leva um byte do SPI às peças; ver MicroPython. */
  aoSpi: MicroPython['aoSpi'] = () => 0xff;
  private fim = 0;
  /** Pinos com fio, que a porta serial precisa mover. */
  readonly fios = new Set<string>();
  private tx = new Map<string, Linha>(); private rx = new Map<string, Linha>();

  // Depuração
  depuracao?: Depuracao;
  pausada = false;
  linha?: LinhaCod;
  private paradas = new Set<number>();
  private passando: { sp: number; linha?: LinhaCod } | null = null;

  constructor(hex: string, eeprom?: EEPROMMemoryBackend, placa = 'uno') {
    const c = this.chip = CHIPS[placa], cpu = this.cpu = new CPU(lerHex(hex, c.flash), c.ram);
    this.portas = Object.fromEntries(Object.entries(c.portas).map(([n, p]) => [n, new AVRIOPort(cpu, p)]));
    for (const [pino, p] of Object.entries(c.pinos)) this.pinos.set(pino, [this.portas[p[0]], Number(p[1])]);
    for (const cfg of c.timers) new AVRTimer(cpu, cfg);
    if (c.nome === 'ATtiny85') timer1Tiny(cpu, this.portas.B);
    this.adc = new AVRADC(cpu, c.adc);
    // O ATtiny85 tem mais um bit de referência, em outro lugar: com ele a interna é de 2,56 V.
    if (c.nome === 'ATtiny85') Object.defineProperty(this.adc, 'referenceVoltageType', { get: () => { const m = cpu.data[c.adc.ADMUX]; return (m & 0xd0) === 0x90 ? ADCReference.Internal2V56 : c.adc.adcReferences[m >> 6]; } });
    const usarts = c.usarts.map((u) => new AVRUSART(cpu, u, c.clock));
    this.usart = usarts[0];
    if (c.spi) {
      const spi = new AVRSPI(cpu, c.spi, c.clock), [mosi, miso, sck] = placa === 'mega' ? ['51', '50', '52'] : ['11', '12', '13'], vira = (b: number) => { let r = 0; for (let i = 0; i < 8; i++) r |= ((b >> i) & 1) << (7 - i); return r; };
      spi.onByte = (b) => { const lsb = spi.dataOrder === 'lsbFirst', r = this.aoSpi((p) => p === sck, (p) => p === mosi, (p) => p === miso, lsb ? vira(b) : b); cpu.addClockEvent(() => spi.completeTransfer(lsb ? vira(r) : r), spi.transferCycles); };
    }
    new AVREEPROM(cpu, eeprom ?? new EEPROMMemoryBackend(c.eeprom), c.ee);
    if (c.twi) this.ligarI2C();
    usarts.forEach((u, k) => {
      const [rx, tx] = c.serie![k], p = { u, nivel: true, ocupada: false };
      this.tx.set(tx, p); if (k) this.rx.set(rx, { ...p });
      u.onByteTransmit = (x) => { if (!k) this.aoEnviar(x); this.transmitir(tx, x); };
      u.onConfigurationChange = () => { if (this.fios.has(tx)) this.aoMudar(); };
    });
    if (this.usart) { const mudou = this.usart.onConfigurationChange!; this.usart.onRxComplete = () => this.proximo(); this.usart.onConfigurationChange = () => { mudou(); this.proximo(); }; } // o que chega antes do Serial.begin espera por ele
    const led = c.led ? this.pinoDe(c.led) : undefined;
    for (const p of Object.values(this.portas)) p.addListener(() => {
      if (led) this.led13 = led[0].pinState(led[1]) === PinState.High;
      this.aoMudar();
      if (!c.twi) this.porBits();
    });
  }

  // shortcut: a Serial (RX no pino 0) só recebe do Monitor Serial, porque é a USB que manda nesse pino; peça serial vai na Serial1 a Serial3 ou na SoftwareSerial.
  /** Põe um byte no pino TX, bit a bit: partida em 0, dados do menor para o maior, paridade e parada em 1. */
  private transmitir(pino: string, b: number) {
    if (!this.fios.has(pino)) return;
    const l = this.tx.get(pino)!, { u } = l, dados = Array.from({ length: u.bitsPerChar }, (_, i) => !!((b >> i) & 1)), bit = this.chip.clock / u.baudRate;
    const bits = [false, ...dados, ...(u.parityEnabled ? [dados.filter(Boolean).length % 2 === (u.parityOdd ? 0 : 1)] : []), true];
    bits.forEach((n, i) => this.cpu.addClockEvent(() => { if (l.nivel !== n) { l.nivel = n; this.aoMudar(); } }, i * bit + 1));
  }
  /** Descida no RX com a porta parada: é a partida, e cada bit é lido no meio dele. */
  private escutar(l: Linha, nivel: boolean) {
    const desceu = l.nivel && !nivel, { u } = l;
    l.nivel = nivel;
    if (!desceu || l.ocupada || !u.rxEnable) return;
    l.ocupada = true;
    const bit = this.chip.clock / u.baudRate, n = u.bitsPerChar, para = n + 1 + Number(u.parityEnabled);
    let b = 0;
    for (let i = 0; i <= para; i++) this.cpu.addClockEvent(() => {
      if (!l.ocupada) return;
      if (!i && l.nivel) l.ocupada = false; // foi só um ruído
      if (i >= 1 && i <= n && l.nivel) b |= 1 << (i - 1);
      if (i === para) { l.ocupada = false; if (l.nivel) u.writeByte(b, true); }
    }, Math.round((i + 0.5) * bit));
  }

  private pinoDe(p: string): [AVRIOPort, number] { return [this.portas[p[0]], Number(p[1])]; }

  get tempo() { return this.cpu.cycles / this.chip.clock; }

  // shortcut: o I2C troca bytes inteiros com as peças, no tempo certo, mas SDA e SCL ficam parados no osciloscópio; mover os pinos quando for estudar o protocolo.
  private ligarI2C() {
    const twi = new AVRTWI(this.cpu, this.chip.twi!, this.chip.clock);
    let peca: EscravoI2C | undefined;
    const daqui = (bits: number, f: () => void) => { this.cpu.addClockEvent(f, Math.max(1, Math.round((bits * this.chip.clock) / twi.sclFrequency))); };
    twi.eventHandler = {
      start: () => daqui(1, () => twi.completeStart()),
      stop: () => { peca = undefined; daqui(1, () => twi.completeStop()); },
      connectToSlave: (end, escrita) => daqui(9, () => { peca = this.i2c().find((k) => k.inicio(end, escrita)); twi.completeConnect(!!peca); }),
      writeByte: (b) => daqui(9, () => twi.completeWrite(peca?.escrever(b) ?? false)),
      readByte: () => daqui(9, () => twi.completeRead(peca?.ler() ?? 0xff)),
    };
  }

  /** Executa até o instante `t`. É o laço mais quente do app: 16 milhões de ciclos por segundo. */
  executarAte(t: number) {
    const { cpu } = this;
    this.fim = t * this.chip.clock;
    if (this.passando || this.paradas.size) return this.vigiar();
    // Nos 8 KB do ATtiny85 os saltos relativos dão a volta na memória, e o compilador conta com isso.
    if (!this.chip.twi) while (cpu.cycles < this.fim) { avrInstruction(cpu); cpu.pc &= 0xfff; cpu.tick(); }
    else while (cpu.cycles < this.fim) { avrInstruction(cpu); cpu.tick(); }
  }

  /** Um pino de saída mudou: para logo adiante, para as entradas verem o efeito no circuito. */
  conferirEm(s: number) { this.fim = Math.min(this.fim, this.cpu.cycles + s * this.chip.clock); }

  // ---- depuração
  /** Linhas com ponto de parada; numa linha sem código, vale a próxima da mesma aba que tiver. */
  parar(em: LinhaCod[]) {
    this.paradas.clear();
    const linhas = [...(this.depuracao?.linhas ?? [])];
    for (const p of em) {
      const alvo = Math.min(...linhas.flatMap(([, l]) => (l.aba === p.aba && l.linha >= p.linha ? [l.linha] : [])));
      for (const [end, l] of linhas) if (l.aba === p.aba && l.linha === alvo) this.paradas.add(end);
    }
  }
  get pedidoDePausa() { return !!this.passando && !this.passando.linha; }
  continuar() { this.pausada = false; this.passando = null; }
  /** Roda até a próxima linha do sketch; `porCima` não entra nas funções chamadas. */
  proximaLinha(porCima: boolean) { this.pausada = false; this.passando = { sp: porCima ? this.cpu.SP : 0, linha: this.linha }; }

  private vigiar() {
    const { cpu } = this, linhas = this.depuracao?.linhas;
    while (cpu.cycles < this.fim) {
      avrInstruction(cpu); if (!this.chip.twi) cpu.pc &= 0xfff; cpu.tick();
      const l = linhas?.get(cpu.pc);
      if (!l) continue;
      const p = this.passando, nova = l.aba !== p?.linha?.aba || l.linha !== p.linha.linha;
      if (!this.paradas.has(cpu.pc) && !(p && nova && cpu.SP >= p.sp)) continue;
      this.linha = l; this.pausada = true; this.passando = null;
      return;
    }
  }

  // ---- I2C pino a pino, no chip sem TWI
  private barra = new BarraI2C();
  private porBits() {
    this.barra.pecas = this.i2c();
    if (!this.barra.pecas.length) return;
    const alto = (n: string) => { const [p, i] = this.pinos.get(n)!; return p.pinState(i) !== PinState.Low; }, { sda, scl } = this.chip;
    if (this.barra.passo(alto(sda), alto(scl)) && this.barra.puxa) { const [p, i] = this.pinos.get(sda)!; p.setPin(i, false); }
  }

  /** Equivalente do pino: tensão e resistência. ~25 Ω na saída e ~35 kΩ no pull-up (datasheets do ATmega328P, ATmega2560 e ATtiny85). */
  saida(pino: string): { v: number; r: number } {
    const p = this.pinos.get(pino);
    if (!p) return { v: 0, r: 1e9 }; // A6 e A7 do Nano só leem tensão
    const t = this.tx.get(pino);
    if (t?.u.txEnable && this.fios.has(pino)) return { v: t.nivel ? 5 : 0, r: 25 };
    const s = p[0].pinState(p[1]);
    if (s === PinState.High) return { v: 5, r: 25 };
    if (s === PinState.Low) return { v: 0, r: 25 };
    return s === PinState.InputPullUp ? { v: 5, r: 35e3 } : { v: 0, r: 1e9 };
  }

  /** Níveis lógicos: baixo até 0,3·VCC, alto a partir de 0,6·VCC; no meio, mantém o anterior. */
  ler(pino: string, v: number) {
    const canal = this.chip.analogicos[pino], p = this.pinos.get(pino);
    const l = this.rx.get(pino);
    if (l && (v >= 3 || v <= 1.5)) this.escutar(l, v >= 3);
    if (canal !== undefined) this.adc.channelValues[canal] = Math.min(5, Math.max(0, v));
    if (!p) return;
    if (this.barra.puxa && pino === this.chip.sda) p[0].setPin(p[1], false);
    else if (v >= 3) p[0].setPin(p[1], true);
    else if (v <= 1.5) p[0].setPin(p[1], false);
  }

  receber(bytes: Uint8Array) {
    this.entrada.push(...bytes);
    this.proximo(); // ocupado ou desligado, o chip recusa e o byte fica na fila
  }

  private proximo() {
    if (this.entrada.length && this.usart?.writeByte(this.entrada[0])) this.entrada.shift();
  }
}
