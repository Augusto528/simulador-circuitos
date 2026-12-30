// Os chips AVR das placas: onde fica cada periférico e a que pino do Arduino cada porta corresponde. Endereços e vetores dos datasheets do ATmega328P, ATmega2560 e ATtiny85.
import { adcConfig, ADCMuxInputType, ADCReference, eepromConfig, INT0, INT1, PCINT0, PCINT1, PCINT2, portAConfig, portBConfig, portCConfig, portDConfig, portEConfig, portFConfig, portGConfig, portHConfig, portJConfig, portKConfig, portLConfig,
  spiConfig, timer0Config, timer1Config, timer2Config, twiConfig, usart0Config, type ADCConfig, type AVREEPROMConfig, type AVRIOPort, type AVRPortConfig, type AVRTimerConfig, type CPU, type SPIConfig, type TWIConfig } from 'avr8js';

export interface Chip {
  nome: string; placa: string; clock: number;
  /** Tamanhos em bytes; `ram` conta do endereço 0x100 em diante, como o avr8js pede. */
  flash: number; ram: number; eeprom: number; sketch: number;
  portas: Record<string, AVRPortConfig>; timers: AVRTimerConfig[]; adc: ADCConfig; usarts: (typeof usart0Config)[]; twi?: TWIConfig; spi?: SPIConfig; ee: AVREEPROMConfig;
  /** Porta e bit de cada pino, como 'B5'; os que só leem tensão ficam de fora. */
  pinos: Record<string, string>;
  /** Canal do conversor de cada pino analógico. */
  analogicos: Record<string, number>;
  led?: string; sda: string; scl: string;
  /** RX e TX de cada porta serial, na ordem de `usarts`. */
  serie?: [string, string][];
}

const lista = (t: string, nome: (i: number) => string = String) => Object.fromEntries(t.split(' ').map((p, i) => [nome(i), p]));
const canais = (n: number, nome = (i: number) => `A${i}`) => Object.fromEntries(Array.from({ length: n }, (_, i) => [nome(i), i]));
const simples = (channel: number) => ({ type: ADCMuxInputType.SingleEnded as const, channel });
const fixo = (voltage: number) => ({ type: ADCMuxInputType.Constant as const, voltage });

const UNO: Chip = {
  nome: 'ATmega328P', placa: 'Uno', clock: 16e6, flash: 32768, ram: 2048, eeprom: 1024, sketch: 32256,
  portas: { B: portBConfig, C: portCConfig, D: portDConfig }, timers: [timer0Config, timer1Config, timer2Config], adc: adcConfig, usarts: [usart0Config], twi: twiConfig, spi: spiConfig, ee: eepromConfig,
  pinos: { ...lista('D0 D1 D2 D3 D4 D5 D6 D7 B0 B1 B2 B3 B4 B5'), ...lista('C0 C1 C2 C3 C4 C5', (i) => `A${i}`) },
  analogicos: canais(8), led: 'B5', sda: 'A4', scl: 'A5', serie: [['0', '1']],
};

// ---- Mega 2560: o vetor n fica na palavra 2n
const v = (n: number) => 2 * n;
const comC = { OCFC: 8, OCIEC: 8 };
/** Timers 1, 3, 4 e 5, iguais entre si; `base` é o TCCRnA. */
const de16 = (base: number, TIMSK: number, vetor: number, porta: number, [a, b, c]: number[], relogio: [number, number], portaC = porta): AVRTimerConfig => ({
  ...timer1Config, ...comC, TCCRA: base, TCCRB: base + 1, TCCRC: base + 2, TCNT: base + 4, ICR: base + 6, OCRA: base + 8, OCRB: base + 10, OCRC: base + 12, TIMSK, TIFR: TIMSK - 0x39,
  captureInterrupt: v(vetor), compAInterrupt: v(vetor + 1), compBInterrupt: v(vetor + 2), compCInterrupt: v(vetor + 3), ovfInterrupt: v(vetor + 4),
  compPortA: porta, compPinA: a, compPortB: porta, compPinB: b, compPortC: portaC, compPinC: c, externalClockPort: relogio[0], externalClockPin: relogio[1],
});
const serie = (base: number, vetor: number): typeof usart0Config => ({ UCSRA: base, UCSRB: base + 1, UCSRC: base + 2, UBRRL: base + 4, UBRRH: base + 5, UDR: base + 6, rxCompleteInterrupt: v(vetor), dataRegisterEmptyInterrupt: v(vetor + 1), txCompleteInterrupt: v(vetor + 2) });
const externa = (n: number) => ({ ...INT0, EICR: n < 4 ? 0x69 : 0x6a, iscOffset: 2 * (n % 4), index: n, interrupt: v(n + 1) });
const [pB, pD, pE, pG, pH, pL] = [portBConfig, portDConfig, portEConfig, portGConfig, portHConfig, portLConfig].map((c) => c.PORT);
const MEGA: Chip = {
  nome: 'ATmega2560', placa: 'Mega', clock: 16e6, flash: 262144, ram: 0x2100, eeprom: 4096, sketch: 253952,
  portas: {
    A: portAConfig, B: { ...portBConfig, pinChange: { ...PCINT0, pinChangeInterrupt: v(9) } }, C: { ...portCConfig, pinChange: undefined },
    D: { ...portDConfig, pinChange: undefined, externalInterrupts: [0, 1, 2, 3].map(externa) },
    E: { ...portEConfig, externalInterrupts: [null, null, null, null, ...[4, 5, 6, 7].map(externa)] }, F: portFConfig, G: portGConfig, H: portHConfig,
    J: { ...portJConfig, pinChange: { ...PCINT1, pinChangeInterrupt: v(10), mask: 0x7f, offset: 1 } }, K: { ...portKConfig, pinChange: { ...PCINT2, pinChangeInterrupt: v(11) } }, L: portLConfig,
  },
  timers: [
    { ...timer0Config, compAInterrupt: v(21), compBInterrupt: v(22), ovfInterrupt: v(23), compPortA: pB, compPinA: 7, compPortB: pG, compPinB: 5, externalClockPort: pD, externalClockPin: 7 },
    de16(0x80, 0x6f, 16, pB, [5, 6, 7], [pD, 6]),
    { ...timer2Config, compAInterrupt: v(13), compBInterrupt: v(14), ovfInterrupt: v(15), compPortA: pB, compPinA: 4, compPortB: pH, compPinB: 6 },
    de16(0x90, 0x71, 31, pE, [3, 4, 5], [pE, 6]), de16(0xa0, 0x72, 41, pH, [3, 4, 5], [pH, 7]), de16(0x120, 0x73, 46, pL, [3, 4, 5], [pL, 2]),
  ],
  adc: { ...adcConfig, adcInterrupt: v(29), numChannels: 16, muxInputMask: 0x3f, adcReferences: [ADCReference.AREF, ADCReference.AVCC, ADCReference.Internal1V1, ADCReference.Internal2V56],
    muxChannels: { ...Object.fromEntries(Array.from({ length: 16 }, (_, i) => [i < 8 ? i : i + 24, simples(i)])), 0x1e: fixo(1.1), 0x1f: fixo(0) } },
  usarts: [serie(0xc0, 25), serie(0xc8, 36), serie(0xd0, 51), serie(0x130, 54)], twi: { ...twiConfig, twiInterrupt: v(39) }, spi: { ...spiConfig, spiInterrupt: v(24) }, ee: { ...eepromConfig, eepromReadyInterrupt: v(30) },
  pinos: { ...lista('E0 E1 E4 E5 G5 E3 H3 H4 H5 H6 B4 B5 B6 B7 J1 J0 H1 H0 D3 D2 D1 D0 A0 A1 A2 A3 A4 A5 A6 A7 C7 C6 C5 C4 C3 C2 C1 C0 D7 G2 G1 G0 L7 L6 L5 L4 L3 L2 L1 L0 B3 B2 B1 B0'),
    ...lista('F0 F1 F2 F3 F4 F5 F6 F7 K0 K1 K2 K3 K4 K5 K6 K7', (i) => `A${i}`) },
  analogicos: canais(16), led: 'B7', sda: '20', scl: '21', serie: [['0', '1'], ['19', '18'], ['17', '16'], ['15', '14']],
};

// ---- ATtiny85: o vetor n fica na palavra n
const portaTiny: AVRPortConfig = {
  PIN: 0x36, DDR: 0x37, PORT: 0x38, externalInterrupts: [null, null, { ...INT1, EICR: 0x55, EIMSK: 0x5b, EIFR: 0x5a, iscOffset: 0, index: 6, interrupt: 1 }],
  pinChange: { PCIE: 5, PCICR: 0x5b, PCIFR: 0x5a, PCMSK: 0x35, pinChangeInterrupt: 2, mask: 0x3f, offset: 0 },
};
const TINY: Chip = {
  nome: 'ATtiny85', placa: 'ATtiny85', clock: 8e6, flash: 8192, ram: 0x160, eeprom: 512, sketch: 8192, portas: { B: portaTiny }, usarts: [],
  timers: [{ ...timer0Config, TCCRA: 0x4a, TCCRB: 0x53, TCNT: 0x52, OCRA: 0x49, OCRB: 0x48, TIMSK: 0x59, TIFR: 0x58, TOV: 2, OCFA: 16, OCFB: 8, TOIE: 2, OCIEA: 16, OCIEB: 8,
    ovfInterrupt: 5, compAInterrupt: 10, compBInterrupt: 11, compPortA: 0x38, compPinA: 0, compPortB: 0x38, compPinB: 1, externalClockPort: 0x38, externalClockPin: 2 }],
  adc: { ...adcConfig, ADMUX: 0x27, ADCSRA: 0x26, ADCH: 0x25, ADCL: 0x24, ADCSRB: 0x23, DIDR0: 0x34, adcInterrupt: 8, numChannels: 4, muxInputMask: 0xf,
    adcReferences: [ADCReference.AVCC, ADCReference.AREF, ADCReference.Internal1V1, ADCReference.Reserved],
    muxChannels: { 0: simples(0), 1: simples(1), 2: simples(2), 3: simples(3), 12: fixo(1.1), 13: fixo(0), 15: { type: ADCMuxInputType.Temperature } } },
  ee: { ...eepromConfig, eepromReadyInterrupt: 6, EECR: 0x3c, EEDR: 0x3d, EEARL: 0x3e, EEARH: 0x3f, eraseCycles: 14400, writeCycles: 14400 },
  pinos: lista('B0 B1 B2 B3 B4', (i) => `PB${i}`), analogicos: { PB2: 1, PB4: 2, PB3: 3 }, sda: 'PB0', scl: 'PB2',
};

/** Placa do desenho para o chip dela. */
export const CHIPS: Record<string, Chip> = { uno: UNO, nano: { ...UNO, placa: 'Nano' }, mega: MEGA, tiny: TINY };

/** PinOverrideMode do avr8js, que ele não exporta. */
const [SOLTO, LIGADO, UM, ZERO, TROCA] = [0, 1, 2, 3, 4];

/**
 * Timer 1 do ATtiny85. O do avr8js conta o PWM subindo e descendo e parte de OCR1C = 0; o datasheet pede subida só e 255. São 8 bits, topo em OCR1C, saídas OC1A (PB1) e OC1B (PB4).
 * shortcut: só pelo clock do sistema, sem o PLL de 64 MHz nem as saídas invertidas; acrescentar quando alguém precisar de PWM rápido.
 */
export function timer1Tiny(cpu: CPU, porta: AVRIOPort) {
  const [TCCR1, GTCCR, TCNT1, OCR1A, OCR1B, OCR1C, TIMSK, TIFR] = [0x50, 0x4c, 0x4f, 0x4e, 0x4b, 0x4d, 0x59, 0x58], d = cpu.data;
  const int = (address: number, bit: number) => ({ address, flagRegister: TIFR, flagMask: bit, enableRegister: TIMSK, enableMask: bit });
  const [ovf, ca, cb] = [int(4, 4), int(3, 64), int(9, 32)];
  let divisor = 0, zero = 0; // instante em que a contagem valia 0
  d[OCR1C] = 255;
  const pwm = (b: boolean) => !!(b ? d[GTCCR] & 64 : d[TCCR1] & 64), modo = (b: boolean) => (d[b ? GTCCR : TCCR1] >> 4) & 3;
  const topo = () => (d[TCCR1] & 128 || pwm(false) || pwm(true) ? d[OCR1C] : 255);
  const conta = () => (divisor ? Math.floor((cpu.cycles - zero) / divisor) : zero);
  const saida = (b: boolean, noTopo: boolean) => {
    const m = modo(b);
    if (!m || (noTopo && !pwm(b))) return;
    // Em PWM a saída sobe no começo e desce na comparação; com COM = 3 é o contrário.
    porta.timerOverridePin(b ? 4 : 1, pwm(b) ? ((m === 3) !== noTopo ? UM : ZERO) : [SOLTO, TROCA, ZERO, UM][m]);
  };
  let feito = -1; // última contagem já tratada nesta volta
  const agir = () => {
    for (;;) {
      const t = topo(), n = conta(), prox = [d[OCR1A], d[OCR1B], t].filter((x) => x > feito && x <= t).concat(t + 1).sort((a, b) => a - b)[0];
      // A comparação vale no fim da contagem igual, como no PWM de verdade: OCR = 127 dá 128 de 256.
      if (n <= prox && prox <= t) break;
      if (prox > t) {
        if (n <= t) break;
        zero += (t + 1) * divisor; feito = -1;
        if (!(d[TCCR1] & 128)) cpu.setInterruptFlag(ovf);
        saida(false, true); saida(true, true);
        continue;
      }
      feito = prox;
      if (prox === d[OCR1A]) { cpu.setInterruptFlag(ca); if (prox < t || !pwm(false)) saida(false, false); }
      if (prox === d[OCR1B]) { cpu.setInterruptFlag(cb); if (prox < t || !pwm(true)) saida(true, false); }
    }
    agendar();
  };
  const marcar = () => { cpu.clearClockEvent(agir); agendar(); };
  const agendar = () => { // o avr8js tira da fila sozinho o evento que está rodando
    if (!divisor) return;
    const t = topo(), prox = Math.min(...[d[OCR1A], d[OCR1B], t].filter((x) => x > feito && x <= t), t + 1);
    cpu.addClockEvent(agir, zero + Math.min(prox + 1, t + 1) * divisor - cpu.cycles);
  };
  cpu.readHooks[TCNT1] = () => (d[TCNT1] = conta() & 255);
  cpu.writeHooks[TCNT1] = (x) => { zero = divisor ? cpu.cycles - x * divisor : x; feito = x - 1; marcar(); };
  cpu.writeHooks[TCCR1] = (x) => {
    const n = conta(), cs = x & 15;
    d[TCCR1] = x;
    if (divisor !== (cs ? 1 << (cs - 1) : 0)) { divisor = cs ? 1 << (cs - 1) : 0; zero = divisor ? cpu.cycles - n * divisor : n; feito = n - 1; }
    porta.timerOverridePin(1, modo(false) ? LIGADO : SOLTO);
    marcar();
    return true;
  };
  cpu.writeHooks[GTCCR] = (x) => { const antes = modo(true); d[GTCCR] = x & 0x71; if (!antes !== !modo(true)) porta.timerOverridePin(4, modo(true) ? LIGADO : SOLTO); marcar(); return true; };
  for (const r of [OCR1A, OCR1B, OCR1C]) cpu.writeHooks[r] = (x) => { d[r] = x; marcar(); return true; };
  // TIMSK e TIFR são divididos com o Timer 0, que já pôs os ganchos dele.
  const [mascara, bandeiras] = [cpu.writeHooks[TIMSK], cpu.writeHooks[TIFR]];
  cpu.writeHooks[TIMSK] = (x, ...r) => { for (const i of [ovf, ca, cb]) cpu.updateInterruptEnable(i, x); return mascara(x, ...r); };
  cpu.writeHooks[TIFR] = (x, ...r) => { const antes = d[TIFR]; bandeiras(x, ...r); d[TIFR] = antes & ~x; for (const i of [ovf, ca, cb]) cpu.clearInterruptByFlag(i, x); return true; };
}
