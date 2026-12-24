import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { avrInstruction, AVRIOPort, AVRTimer, AVRUSART, CPU } from 'avr8js';
import { CHIPS } from '../src/chips.ts';
import { exemploBlink } from '../src/projeto.ts';
import { gravarArduino, bytesDoHex, type Porta } from '../src/gravador.ts';
import { hexDe } from './util.ts';

/**
 * Uma placa com o bootloader de fábrica (arquivos do ArduinoCore-avr) rodando no avr8js, com a instrução SPM, que o avr8js não tem.
 * O tempo dos limites é o da placa.
 */
class Placa implements Porta {
  prog: Uint8Array; private cpu!: CPU; private usart!: AVRUSART; private chegou: number[] = []; private vai: number[] = []; private fifo: number[] = []; private proximo = 0;
  private baud = 0; private dtr = false; private chip; private inicio: number; private pag: number; private buf: Uint8Array;
  sabota?: (p: Uint8Array) => void;
  readonly baudDoBoot: number;
  constructor(tipo: 'uno' | 'mega', boot: string, inicio: number, baud: number) {
    this.chip = CHIPS[tipo]; this.inicio = inicio; this.baudDoBoot = baud; this.pag = tipo === 'mega' ? 256 : 128;
    this.prog = new Uint8Array(this.chip.flash).fill(0xff);
    this.prog.set(bytesDoHex(readFileSync(`teste/ref/${boot}`, 'latin1')).subarray(inicio), inicio);
    this.buf = new Uint8Array(this.pag).fill(0xff);
    this.reset();
  }
  private reset() {
    const cpu = this.cpu = new CPU(new Uint16Array(this.prog.buffer), this.chip.ram);
    cpu.pc = this.inicio / 2; cpu.data[0x54] = 2; // reset externo
    for (const p of Object.values(this.chip.portas)) new AVRIOPort(cpu, p);
    for (const t of this.chip.timers) new AVRTimer(cpu, t);
    this.usart = new AVRUSART(cpu, this.chip.usarts[0], this.chip.clock);
    // No avr8js, escrever em UCSRA apaga também os avisos que só o hardware mexe.
    const A = this.chip.usarts[0].UCSRA;
    cpu.writeHooks[A] = (v) => { cpu.data[A] = (cpu.data[A] & ~(v & 0x40) & 0xfc) | (v & 3); return true; };
    this.vai = []; this.fifo = []; this.proximo = 0;
    this.usart.onByteTransmit = (b) => { if (this.baud === this.baudDoBoot) this.chegou.push(b); };
  }
  private passo() {
    const { cpu, pag, buf } = this, d = cpu.data;
    // Os bytes chegam no ritmo da linha, e a placa guarda dois enquanto não lê; o resto se perde.
    if (this.vai.length && cpu.cycles >= this.proximo) { this.proximo = cpu.cycles + (10 * this.chip.clock) / this.baud; const b = this.vai.shift()!; if (this.fifo.length < 2) this.fifo.push(b); }
    if (this.fifo.length && !(d[this.chip.usarts[0].UCSRA] & 0x80)) this.usart.writeByte(this.fifo.shift()!, true);
    if (cpu.progMem[cpu.pc] === 0x95e8) {
      const z = d[30] + (d[31] << 8) + (pag === 256 ? (d[0x5b] & 3) << 16 : 0), em = z & ~(pag - 1), op = d[0x57] & 0x1f;
      if (op === 1) { buf[z & (pag - 1) & ~1] = d[0]; buf[(z & (pag - 1) & ~1) + 1] = d[1]; }
      if (op === 3) this.prog.fill(0xff, em, em + pag);
      if (op === 5) { assert.ok(em < this.inicio, 'escreveu no bootloader'); for (let k = 0; k < pag; k++) this.prog[em + k] &= buf[k]; buf.fill(0xff); this.sabota?.(this.prog); }
      d[0x57] &= 0xe0;
    }
    avrInstruction(cpu); cpu.tick();
  }
  private rodar(ms: number, ate = () => false) { const fim = this.cpu.cycles + (ms * this.chip.clock) / 1000; while (this.cpu.cycles < fim && !ate()) this.passo(); }
  async escrever(b: Uint8Array) { if (this.baud === this.baudDoBoot) this.vai.push(...b); }
  async ler(n: number, ms: number) { this.rodar(ms, () => this.chegou.length >= n); if (this.chegou.length < n) throw new Error('sem resposta'); return Uint8Array.from(this.chegou.splice(0, n)); }
  limpar() { this.chegou = []; }
  async velocidade(b: number) { this.baud = b; }
  async sinais(s: { dtr?: boolean }) { if (s.dtr && !this.dtr) this.reset(); this.dtr = !!s.dtr; }
  async esperar(ms: number) { this.rodar(ms); }
}
const uno = () => new Placa('uno', 'optiboot_atmega328.hex', 0x7e00, 115200);
const igual = (p: Placa, hex: string) => { const q = bytesDoHex(hex); assert.ok(q.length > 500); assert.deepEqual(p.prog.subarray(0, q.length), q); };

test('grava o Uno com o Optiboot de fábrica, por cima de outro programa', async () => {
  const p = uno(), hex = await hexDe(exemploBlink().codigo), ditos: number[] = [];
  p.prog.fill(0x5a, 0, 0x7e00);
  await gravarArduino(p, 'uno', hex, (x) => ditos.push(x));
  igual(p, hex);
  assert.ok(ditos.at(-1) === 1 && ditos.every((x, i) => !i || x >= ditos[i - 1]));
});

test('grava o Nano antigo, que só responde a 57600', async () => {
  const p = new Placa('uno', 'ATmegaBOOT_168_atmega328.hex', 0x7800, 57600), hex = await hexDe(exemploBlink().codigo);
  await gravarArduino(p, 'nano', hex);
  igual(p, hex);
});

test('grava o Mega, também acima de 64 KB', async () => {
  const p = new Placa('mega', 'stk500boot_v2_mega2560.hex', 0x3e000, 115200), linhas: string[] = [];
  const linha = (tipo: number, em: number, d: number[]) => { const b = [d.length, em >> 8, em & 0xff, tipo, ...d], s = -b.reduce((a, x) => a + x, 0) & 0xff; linhas.push(':' + [...b, s].map((x) => x.toString(16).padStart(2, '0')).join('')); };
  for (let em = 0; em < 0x20100; em += 32) { if (em % 65536 === 0) linha(4, 0, [0, em >> 16]); linha(0, em & 0xffff, Array.from({ length: 32 }, (_, i) => (em * 7 + i * 13 + (em >> 9)) & 0xff)); }
  linhas.push(':00000001FF');
  await gravarArduino(p, 'mega', linhas.join('\n'));
  igual(p, linhas.join('\n'));
});

test('recusa placa muda, chip trocado, programa grande e gravação que não confere', async () => {
  const hex = await hexDe(exemploBlink().codigo);
  await assert.rejects(gravarArduino(new Placa('mega', 'stk500boot_v2_mega2560.hex', 0x3e000, 115200), 'uno', hex), /não respondeu/);
  const p = uno(); p.sabota = (f) => { f[300] = 0; f[301] = 0; };
  await assert.rejects(gravarArduino(p, 'uno', hex), /conferência falhou no endereço 256/);
  assert.throws(() => bytesDoHex(':0400000001020304F3'), /corrompido/);
  await assert.rejects(gravarArduino(uno(), 'uno', ':0480000001020304' + '72' + '\n:00000001FF'), /cabem 32256/);
});
