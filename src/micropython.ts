// O que o Pico e o ESP32 têm em comum: a conversa com o MicroPython pela serial, no modo cru, e as peças no I2C feito pino a pino.
import type { Aba } from './compilador.ts';
import { BarraI2C, type EscravoI2C } from './i2cPinos.ts';

const [CTRL_A, CTRL_B, CTRL_D] = ['\x01', '\x02', '\x04'];

export abstract class MicroPython {
  led13 = false;
  aoEnviar: (byte: number) => void = () => {};
  /** Chamado logo depois de um pino mudar, antes de qualquer outra instrução. */
  aoMudar: () => void = () => {};
  /** Pinos com fio; nos outros, o resistor interno decide o nível lido. */
  ligados = new Set<string>();
  pausada = false;
  /** Erro do Python, com a linha do programa. */
  erro?: { linha: number; aba?: string; texto: string };
  protected fila: number[] = [];
  protected barras: { sda: number; scl: number; barra: BarraI2C }[] = [];
  /** Leva um byte do SPI às peças: quais pinos são o relógio e a saída, e qual é a entrada. */
  aoSpi: (sck: (pino: string) => boolean, mosi: (pino: string) => boolean, miso: (pino: string) => boolean, b: number) => number = () => 0xff;
  private fase: 'partida' | 'programa' | 'erro' | 'saindo' | 'livre' = 'partida';
  private lido = '';

  abstract get tempo(): number;
  abstract executarAte(t: number): void;
  abstract conferirEm(s: number): void;
  abstract saida(pino: string): { v: number; r: number };
  abstract ler(pino: string, v: number): void;
  /** Um milissegundo na partida, antes do instante zero. */
  protected abstract partir(): void;
  /** Número do GPIO de um pino da placa. */
  protected abstract gpio(pino: string): number;

  /** Liga o Python, grava as abas e deixa o programa pronto para rodar. */
  protected iniciar(codigo: string, abas: Aba[] = [], antes = '') {
    this.esperar('>>> ');
    this.mandar(CTRL_A); this.esperar('exit\r\n>');
    // Em pedaços: um arquivo inteiro numa linha faz a memória do Python crescer, e falta para o rádio depois.
    const manda = (t: string) => { this.mandar(t + CTRL_D); this.esperar('\x04\x04>'); };
    if (antes) manda(antes);
    for (const a of abas) {
      manda(`f=open(${JSON.stringify(a.nome)},'w')`);
      for (const t of a.codigo.match(/[^]{1,1000}/gu) ?? []) manda(`f.write(${JSON.stringify(t)})`);
      manda('f.close()');
    }
    this.mandar(codigo.replaceAll(CTRL_D, '') + CTRL_D); this.esperar('OK');
    this.fase = 'programa';
  }

  /** Roda até a placa mandar `texto`; só na partida. */
  private esperar(texto: string) {
    this.lido = '';
    for (let ms = 0; !this.lido.includes(texto); ms++) {
      if (ms > 20e3) throw new Error('O MicroPython não respondeu ao ligar.');
      this.partir();
    }
  }

  protected mandar(t: string) { this.fila.push(...new TextEncoder().encode(t)); }
  receber(b: Uint8Array) { for (const x of b) this.fila.push(x === 10 ? 13 : x); }

  protected chegou(x: number) {
    if (this.fase === 'partida') { this.lido += String.fromCharCode(x); return; }
    if (this.fase === 'saindo') { if (x === 10) this.fase = 'livre'; return; } // o > do modo cru
    if (this.fase === 'livre') return this.aoEnviar(x);
    // No modo cru a placa manda a saída, um EOT, o erro, outro EOT.
    if (x !== 4) { if (this.fase === 'erro') this.lido += String.fromCharCode(x); if (x !== 13) this.aoEnviar(x); return; }
    if (this.fase === 'programa') { this.fase = 'erro'; this.lido = ''; return; }
    this.fase = 'saindo';
    const pilha = [...this.lido.matchAll(/File "([^"]+)", line (\d+)/g)], fim = pilha.at(-1), lib = /^arduino\d*\.py$/, onde = fim && lib.test(fim[1]) ? pilha.findLast((k) => !lib.test(k[1])) ?? fim : fim, texto = this.lido.trim().split(/\r?\n/).at(-1);
    if (onde && texto) this.erro = { linha: Number(onde[2]), texto, ...(onde[1] !== '<stdin>' && { aba: onde[1] }) };
    this.mandar(CTRL_B); // o programa acabou: deixa a linha de comando do Python aberta
  }

  ligarPeca(sda: string, scl: string, peca: EscravoI2C) {
    const [d, c] = [this.gpio(sda), this.gpio(scl)];
    let b = this.barras.find((k) => k.sda === d && k.scl === c);
    if (!b) this.barras.push(b = { sda: d, scl: c, barra: new BarraI2C() });
    b.barra.pecas.push(peca);
  }
}
