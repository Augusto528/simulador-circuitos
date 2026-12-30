// Módulos digitais: leem a tensão dos pinos a cada passo do circuito e respondem por eles, como o circuito integrado de verdade.
import { ABERTO, FECHADO } from './mna.ts';
import type { EscravoI2C } from './i2cPinos.ts';

export interface Ligacao {
  v: (pino: string) => number;
  /** Muda o elemento `k` da peça; repetir o mesmo valor não custa nada. */
  aciona: (k: number, m: { v?: number; r?: number }) => void;
  /** Valores da ficha, sempre os atuais. */
  campos: Record<string, number | string>;
  /** Posição deste módulo entre os `total` do circuito. */
  ordem: number; total: number;
}
export interface Modulo {
  /** Fim de um passo do circuito que durou `h` e chegou em `t`. */
  passo?: (t: number, h: number) => void;
  /** Quando o módulo vai mudar uma saída sozinho: a simulação para exatamente ali. */
  proximo?: number;
  i2c?: EscravoI2C;
  /** Pinos do SPI e a troca de um byte com o controlador do chip, o bit mais alto primeiro. Devolve o que saiu em `dout`, ou nada se a peça não está selecionada. */
  spi?: { clk: string; din: string; dout: string; byte: (b: number) => number | undefined };
}
const ALTO = 2, LIGADO = 3;

// ---- LCD de caracteres (HD44780)
// shortcut: não responde leitura (RW em 1) nem demora a executar; na bancada, sem as esperas da folha de dados, ele perde comandos.
export class Hd44780 {
  ram = new Uint8Array(128).fill(32);
  /** Desenhos do usuário: 8 de 8 linhas. */
  cg = new Uint8Array(64);
  ligado = false; cursor = false; pisca = false;
  /** Posição da RAM que aparece na primeira coluna. */
  desloca = 0;
  end = 0;
  private noCg = false; private soma = 1; private anda = false;
  private oito = true; private duas = false; private meio = -1;

  zerar() { Object.assign(this, new Hd44780()); }

  /** Descida de E: `alto` são D7 a D4 e `baixo` são D3 a D0. */
  borda(rs: boolean, alto: number, baixo: number) {
    let b = (alto << 4) | baixo;
    if (!this.oito) {
      if (this.meio < 0) { this.meio = alto; return; }
      b = (this.meio << 4) | alto; this.meio = -1;
    }
    if (rs) this.dado(b); else this.comando(b);
  }
  private avancar(d: number) {
    if (this.noCg) { this.end = (this.end + d) & 63; return; }
    const n = this.duas ? [0, 0x28, 0x40, 0x68] : [0, 0x50];
    let e = this.end + d;
    if (this.duas) e = e === n[1] ? n[2] : e === n[3] ? 0 : e === -1 ? n[3] - 1 : e === n[2] - 1 ? n[1] - 1 : e;
    else e = (e + n[1]) % n[1];
    this.end = e;
  }
  private dado(b: number) {
    if (this.noCg) this.cg[this.end] = b & 31;
    else { this.ram[this.end] = b; if (this.anda) this.desloca += this.soma; }
    this.avancar(this.soma);
  }
  private comando(b: number) {
    if (b & 0x80) { this.noCg = false; this.end = b & 0x7f; }
    else if (b & 0x40) { this.noCg = true; this.end = b & 0x3f; }
    else if (b & 0x20) { this.oito = !!(b & 0x10); this.duas = !!(b & 8); this.meio = -1; }
    else if (b & 0x10) { const d = b & 4 ? 1 : -1; if (b & 8) this.desloca -= d; else this.avancar(d); }
    else if (b & 8) { this.ligado = !!(b & 4); this.cursor = !!(b & 2); this.pisca = !!(b & 1); }
    else if (b & 4) { this.soma = b & 2 ? 1 : -1; this.anda = !!(b & 1); }
    else if (b) { if (b === 1) { this.ram.fill(32); this.soma = 1; } this.noCg = false; this.end = 0; this.desloca = 0; }
  }
  /** Endereço mostrado em cada casa do visor. */
  posicao(l: number, c: number, colunas: number) {
    const por = this.duas ? 40 : 80, base = this.duas && l & 1 ? 0x40 : 0, x = c + (l > 1 ? colunas : 0) + this.desloca;
    return base + (((x % por) + por) % por);
  }
  get cursorEm() { return this.noCg ? -1 : this.end; }
}

export class LcdParalelo implements Modulo {
  lcd = new Hd44780();
  aceso = false; contraste = 0;
  private e = false; private lido = { rs: false, rw: false, d: 0 };
  private l: Ligacao;
  constructor(l: Ligacao) { this.l = l; }
  passo() {
    const v = this.l.v, vdd = v('VDD') - v('VSS');
    this.aceso = v('A') - v('K') > 2.5;
    // Entre VDD e V0 o cristal precisa de uns 3,5 V a 4,5 V para o texto aparecer.
    this.contraste = Math.max(0, Math.min(1, v('VDD') - v('V0') - 3.2));
    if (vdd < LIGADO) { if (this.lcd.ligado) this.lcd.zerar(); this.contraste = 0; return; }
    const e = v('E') > ALTO;
    if (this.e && !e && !this.lido.rw) this.lcd.borda(this.lido.rs, this.lido.d >> 4, this.lido.d & 15);
    // Vale o que estava nos pinos enquanto E ainda estava em 1.
    if (e) { let d = 0; for (let i = 0; i < 8; i++) if (v(`D${i}`) > ALTO) d |= 1 << i; this.lido = { rs: v('RS') > ALTO, rw: v('RW') > ALTO, d }; }
    this.e = e;
  }
}

/** O mesmo LCD atrás de um PCF8574, a plaquinha I2C comum: P0 RS, P1 RW, P2 E, P3 luz, P4 a P7 dados. */
export class LcdI2C implements Modulo {
  lcd = new Hd44780();
  aceso = false; contraste = 1;
  private b = 0xff; private l: Ligacao;
  i2c: EscravoI2C;
  constructor(l: Ligacao) {
    this.l = l;
    this.i2c = {
      inicio: (end) => this.vivo() && end === Number(l.campos.end),
      escrever: (b) => { if (this.b & 4 && !(b & 4) && !(b & 2)) this.lcd.borda(!!(b & 1), b >> 4, 0); this.b = b; return true; },
      ler: () => this.b,
    };
  }
  private vivo() { return this.l.v('VCC') - this.l.v('GND') > LIGADO; }
  passo() {
    const on = this.vivo();
    if (!on && this.lcd.ligado) { this.lcd.zerar(); this.b = 0xff; }
    this.aceso = on && !!(this.b & 8); this.contraste = on ? 1 : 0;
  }
}

// ---- OLED 128 x 64 (SSD1306)
const COM_ARG: Record<number, number> = { 0x20: 1, 0x21: 2, 0x22: 2, 0x81: 1, 0x8d: 1, 0xa8: 1, 0xd3: 1, 0xd5: 1, 0xd9: 1, 0xda: 1, 0xdb: 1, 0x26: 6, 0x27: 6, 0x29: 5, 0x2a: 5, 0xa3: 2 };
// shortcut: sem rolagem automática nem deslocamento vertical do painel; nenhum exemplo comum usa.
export class Oled implements Modulo {
  ram = new Uint8Array(1024);
  ligado = false; inverso = false; tudo = false; espelhoX = true; espelhoY = true;
  private modo = 2; private col = 0; private pag = 0; private c = [0, 127]; private p = [0, 7];
  private com: number[] = []; private controle = -1;
  i2c: EscravoI2C;
  private l: Ligacao;
  constructor(l: Ligacao) {
    this.l = l;
    this.i2c = {
      inicio: (end) => { this.controle = -1; return this.vivo() && end === Number(l.campos.end); },
      escrever: (b) => {
        if (this.controle < 0) { this.controle = b; return true; }
        if (this.controle & 0x40) this.dado(b); else this.comando(b);
        if (this.controle & 0x80) this.controle = -1; // Co = 1: vem outro byte de controle
        return true;
      },
      ler: () => (this.ligado ? 0 : 0x40),
    };
  }
  private vivo() { return this.l.v('VCC') - this.l.v('GND') > 2.5; }
  passo() { if (this.ligado && !this.vivo()) { this.ligado = false; this.ram.fill(0); } }
  private dado(b: number) {
    this.ram[this.pag * 128 + this.col] = b;
    if (this.modo === 1) { if (this.pag++ >= this.p[1]) { this.pag = this.p[0]; this.col = this.col >= this.c[1] ? this.c[0] : this.col + 1; } }
    else if (this.modo === 0) { if (this.col++ >= this.c[1]) { this.col = this.c[0]; this.pag = this.pag >= this.p[1] ? this.p[0] : this.pag + 1; } }
    else this.col = (this.col + 1) & 127;
  }
  private comando(b: number) {
    this.com.push(b);
    const [k, x, y] = this.com;
    if (this.com.length <= (COM_ARG[k] ?? 0)) return;
    this.com = [];
    if (k < 0x10) this.col = (this.col & 0xf0) | k;
    else if (k < 0x20) this.col = ((k & 7) << 4) | (this.col & 15);
    else if (k === 0x20) this.modo = x & 3;
    else if (k === 0x21) { this.c = [x & 127, y & 127]; this.col = this.c[0]; }
    else if (k === 0x22) { this.p = [x & 7, y & 7]; this.pag = this.p[0]; }
    else if (k >= 0xb0 && k < 0xb8) this.pag = k & 7;
    else if ((k & 0xfe) === 0xa0) this.espelhoX = !(k & 1);
    else if ((k & 0xf0) === 0xc0) this.espelhoY = !(k & 8);
    else if ((k & 0xfe) === 0xa4) this.tudo = !!(k & 1);
    else if ((k & 0xfe) === 0xa6) this.inverso = !!(k & 1);
    else if ((k & 0xfe) === 0xae) this.ligado = !!(k & 1);
  }
  ponto(x: number, y: number) {
    if (this.tudo) return true;
    const c = this.espelhoX ? 127 - x : x, l = this.espelhoY ? 63 - y : y;
    return !!((this.ram[(l >> 3) * 128 + c] >> (l & 7)) & 1) !== this.inverso;
  }
}

// ---- matriz de LEDs 8 x 8 com MAX7219, no SPI
// shortcut: sem o modo que decodifica números, feito para displays de 7 segmentos; ligar quando houver um com este chip.
export class Max7219 implements Modulo {
  /** Uma linha por posição, o bit 7 à esquerda. */
  linhas = new Uint8Array(8);
  /** De 0 a 1; 0 com o chip desligado. */
  brilho = 0;
  private s = 0; private ligado = false; private teste = false; private forca = 0; private ate = 0;
  private clk = false; private cs = true; private l: Ligacao;
  constructor(l: Ligacao) { this.l = l; }
  spi = { clk: 'CLK', din: 'DIN', dout: 'DOUT', byte: (b: number) => { const sai = this.s >> 8; this.s = ((this.s << 8) | b) & 0xffff; return sai; } };
  passo() {
    const v = this.l.v, on = v('VCC') - v('GND') > LIGADO, clk = v('CLK') > ALTO, cs = v('CS') > ALTO;
    if (!on) { this.linhas.fill(0); this.ligado = this.teste = false; this.forca = this.ate = 0; }
    if (on && clk && !this.clk) this.s = ((this.s << 1) | Number(v('DIN') > ALTO)) & 0xffff;
    if (on && cs && !this.cs) this.guardar((this.s >> 8) & 15, this.s & 255);
    // DOUT muda na descida do relógio, para o próximo da fila ler na subida.
    if (!clk) this.l.aciona(0, { v: this.s >> 15 ? 5 : 0 });
    this.clk = clk; this.cs = cs;
  }
  private guardar(r: number, x: number) {
    if (r >= 1 && r <= 8) this.linhas[r - 1] = x;
    else if (r === 10) this.forca = x & 15;
    else if (r === 11) this.ate = x & 7;
    else if (r === 12) this.ligado = !!(x & 1);
    else if (r === 15) this.teste = !!(x & 1);
    this.brilho = this.teste ? 1 : this.ligado ? (2 * this.forca + 1) / 32 : 0;
  }
  aceso(l: number, c: number) { return this.teste || (this.ligado && l <= this.ate && !!((this.linhas[l] >> (7 - c)) & 1)); }
}

// ---- conversor analógico-digital de 8 canais e 10 bits MCP3008, no SPI
export class Mcp3008 implements Modulo {
  /** Bits desde que CS desceu: -1 espera o bit de partida; depois conta os do pedido e os da resposta. */
  private n = -1; private pedido = 0; private valor = 0; private sai = 0;
  private clk = false; private l: Ligacao;
  constructor(l: Ligacao) { this.l = l; }
  spi = { clk: 'CLK', din: 'DIN', dout: 'DOUT', byte: (b: number) => { if (!this.vivo()) return undefined; let r = 0; for (let i = 7; i >= 0; i--) { r = (r << 1) | this.sai; this.bit((b >> i) & 1); } return r; } };
  private vivo() { const v = this.l.v; return v('VDD') - v('AGND') > 2.6 && v("CS'") < 1; }
  /** Subida do relógio com `d` na entrada; `sai` já é o que o mestre lê na próxima. */
  private bit(d: number) {
    if (this.n < 0) { if (d) { this.n = 0; this.pedido = 0; } return; }
    if (++this.n <= 4) this.pedido = (this.pedido << 1) | d;
    if (this.n === 4) {
      const v = this.l.v, k = this.pedido & 7, ch = (c: number) => v(`CH${c}`) - v('AGND'), tensao = this.pedido & 8 ? ch(k) : ch(k) - ch(k ^ 1);
      this.valor = Math.max(0, Math.min(1023, Math.floor((1024 * tensao) / Math.max(1e-3, v('VREF') - v('AGND')))));
    }
    // Um pulso de espera, um zero, os 10 bits do maior para o menor e de novo do segundo menor para o maior.
    const k = this.n - 6;
    this.sai = k < 0 ? 0 : k < 10 ? (this.valor >> (9 - k)) & 1 : k < 19 ? (this.valor >> (k - 9)) & 1 : 0;
  }
  passo() {
    const on = this.vivo(), clk = this.l.v('CLK') > ALTO;
    if (!on) { this.n = -1; this.sai = 0; }
    else if (clk && !this.clk) this.bit(Number(this.l.v('DIN') > ALTO));
    if (!on || !clk) this.l.aciona(0, { v: this.sai ? this.l.v('VDD') : 0, r: on ? 100 : ABERTO });
    this.clk = clk;
  }
}

// ---- servo
/** Pulso de 544 µs a 2400 µs = 0° a 180°, como a biblioteca Servo; anda 60° em 0,1 s. */
export class Servo implements Modulo {
  angulo = 90; alvo = 90;
  private subiu = -1; private ultimo = -1; private l: Ligacao;
  constructor(l: Ligacao) { this.l = l; }
  passo(t: number, h: number) {
    const v = this.l.v, on = v('+') - v('−') > LIGADO, alto = v('sinal') - v('−') > ALTO;
    if (alto && this.subiu < 0) this.subiu = t - h;
    if (!alto && this.subiu >= 0) {
      const us = (t - h - this.subiu) * 1e6;
      this.subiu = -1;
      if (on && us > 400 && us < 2700) { this.alvo = Math.max(0, Math.min(180, ((us - 544) * 180) / 1856)); this.ultimo = t; }
    }
    // Sem pulso há 100 ms o motor desliga e fica onde está.
    const falta = on && this.ultimo >= 0 && t - this.ultimo < 0.1 ? this.alvo - this.angulo : 0;
    this.angulo += Math.sign(falta) * Math.min(Math.abs(falta), 600 * h);
    this.l.aciona(0, { r: Math.abs(falta) > 1 ? 33 : 1000 });
  }
}

// ---- encoder rotativo
const FASES = [[1, 1], [0, 1], [0, 0], [1, 0]]; // CLK e DT; no sentido horário CLK muda primeiro
const QUARTO = 4e-3;
export class Encoder implements Modulo {
  /** Quartos de volta entre dois encaixes, contando com o sinal do sentido. */
  pos = 0;
  proximo = Infinity;
  private alvo = 0; private volta = 0; private l: Ligacao;
  constructor(l: Ligacao) { this.l = l; }
  passo(t: number) {
    // Segurar a seta gira um encaixe a cada 120 ms.
    const on = Number(this.l.campos.on);
    if (on >= 2 && this.pos === this.alvo && t >= this.volta) { this.alvo += on === 2 ? 4 : -4; this.volta = t + 0.12; this.proximo = t; }
    if (on < 2) this.volta = 0;
    if (t >= this.proximo - 1e-9) { this.pos += Math.sign(this.alvo - this.pos); this.proximo = this.pos === this.alvo ? Infinity : t + QUARTO; }
    const [c, d] = FASES[this.pos & 3];
    this.l.aciona(2, { r: c ? ABERTO : FECHADO });
    this.l.aciona(3, { r: d ? ABERTO : FECHADO });
  }
}

// ---- ultrassom HC-SR04
export class Ultrassom implements Modulo {
  proximo = Infinity;
  private subiu = -1; private eco = 0; private l: Ligacao;
  constructor(l: Ligacao) { this.l = l; }
  passo(t: number, h: number) {
    const v = this.l.v, on = v('VCC') - v('GND') > 4, trig = v('TRIG') > ALTO;
    if (trig && this.subiu < 0) this.subiu = t - h;
    if (!trig && this.subiu >= 0) {
      if (on && !this.eco && this.proximo === Infinity && t - h - this.subiu >= 9.5e-6) this.proximo = t + 250e-6; // 8 ciclos de 40 kHz e a partida
      this.subiu = -1;
    }
    if (t >= this.proximo - 1e-9) {
      this.eco = this.eco ? 0 : 5;
      // Ida e volta a 343 m/s, a velocidade do som a 20 °C.
      this.proximo = this.eco ? t + (2 * Number(this.l.campos.dist)) / 34300 : Infinity;
    }
    this.l.aciona(0, { v: on ? this.eco : 0 });
  }
}

// ---- temperatura e umidade DHT11 e DHT22
export class Dht implements Modulo {
  proximo = Infinity;
  private desceu = -1; private fila: [number, boolean][] = []; private baixo = false; private l: Ligacao;
  constructor(l: Ligacao) { this.l = l; }
  private bytes() {
    const { modelo, temp, umid } = this.l.campos, T = Number(temp), U = Number(umid);
    const t10 = Math.round(Math.abs(T) * 10), b = modelo === 'DHT11' ? [Math.round(U), 0, Math.max(0, Math.round(T)), 0] : [Math.round(U * 10) >> 8, Math.round(U * 10) & 255, (t10 >> 8) | (T < 0 ? 128 : 0), t10 & 255];
    return [...b, b.reduce((s, x) => s + x) & 255];
  }
  passo(t: number, h: number) {
    if (!this.fila.length) {
      const alto = this.l.v('DADO') > ALTO;
      if (!alto && this.desceu < 0) this.desceu = t - h;
      if (alto && this.desceu >= 0) {
        // O Arduino segurou a linha em 0 por 1 ms ou mais e soltou: é o pedido.
        if (t - h - this.desceu > 0.8e-3 && this.l.v('VCC') - this.l.v('GND') > LIGADO) {
          let k = t + 30e-6;
          const por = (us: number, baixo: boolean) => { this.fila.push([k, baixo]); k += us * 1e-6; };
          por(80, true); por(80, false);
          for (const x of this.bytes()) for (let i = 7; i >= 0; i--) { por(50, true); por((x >> i) & 1 ? 70 : 27, false); }
          por(50, true); por(0, false);
          this.proximo = this.fila[0][0];
        }
        this.desceu = -1;
      }
    } else if (t >= this.proximo - 1e-9) {
      this.baixo = this.fila.shift()![1];
      this.proximo = this.fila[0]?.[0] ?? Infinity;
    }
    this.l.aciona(1, { r: this.baixo ? 25 : ABERTO });
  }
}

// ---- fita de LEDs endereçáveis WS2812B (NeoPixel)
// shortcut: só cor de 24 bits na ordem verde, vermelho, azul; o tipo com LED branco (RGBW) fica para quando alguém pedir.
export class Neopixel implements Modulo {
  /** Verde, vermelho e azul de cada LED. */
  cores = new Uint8Array(0);
  /** Fita ligada no DOUT. shortcut: recebe os dados direto, sem pulsos no pino; mover o DOUT quando for olhar a fila no osciloscópio. */
  segue?: Neopixel;
  private subiu = -1; private desceu = -1; private bits: number[] = []; private l: Ligacao;
  constructor(l: Ligacao) { this.l = l; }
  private get n() { return Math.max(1, Math.min(64, Math.round(Number(this.l.campos.n)))); }
  passo(t: number, h: number) {
    const v = this.l.v, vdd = v('VCC') - v('GND'), on = vdd > 3.3, alto = v('DIN') - v('GND') > 0.6 * vdd;
    if (this.cores.length !== 3 * this.n) this.cores = new Uint8Array(3 * this.n);
    if (!on) { this.cores.fill(0); this.bits = []; this.subiu = -1; }
    else if (alto && this.subiu < 0) this.subiu = t - h;
    else if (!alto && this.subiu >= 0) {
      // Pulso de 0,4 µs é 0 e de 0,8 µs é 1.
      this.bits.push(Number(t - h - this.subiu > 0.6e-6)); this.subiu = -1; this.desceu = t - h;
    }
    if (this.bits.length && !alto && t - this.desceu > 50e-6) { const b = this.bits; this.bits = []; this.receber(b); }
    // Por LED: 0,6 mA apagado e até 20 mA em cada cor.
    const i = this.n * 0.6e-3 + this.cores.reduce((s, x) => s + x, 0) * (0.02 / 255);
    this.l.aciona(0, { r: Math.round((Math.max(3.3, vdd) / i) * 10) / 10 });
  }
  private receber(b: number[]) {
    for (let k = 0; k + 24 <= b.length && k < 24 * this.n; k += 24) for (let c = 0; c < 3; c++) { let x = 0; for (let i = 0; i < 8; i++) x = (x << 1) | b[k + 8 * c + i]; this.cores[k / 8 + c] = x; }
    if (b.length > 24 * this.n) this.segue?.receber(b.slice(24 * this.n));
  }
}

// ---- motores de passo
/** Leva `pos` até `alvo` a no máximo `max` por segundo. O ímã só segue o campo até meio ciclo atrás: além disso ele perde o passo. */
export class Passo28 implements Modulo {
  /** Em meios passos; 4096 por volta do eixo, no sentido horário. */
  pos = 0; bobinas = 0;
  private l: Ligacao;
  constructor(l: Ligacao) { this.l = l; }
  passo(_: number, h: number) {
    const v = this.l.v, on = v('+') - v('−') > 3.5;
    this.bobinas = on ? [1, 2, 3, 4].reduce((m, k) => m | (Number(v(`IN${k}`) - v('−') > ALTO) << (k - 1)), 0) : 0;
    let x = 0, y = 0, n = 0;
    for (let k = 0; k < 4; k++) if ((this.bobinas >> k) & 1) { x += [1, 0, -1, 0][k]; y += [0, 1, 0, -1][k]; n++; }
    // Cada bobina gasta uns 80 mA em 5 V, já com a queda do ULN2003.
    this.l.aciona(0, { r: n ? 62 / n : 1e5 });
    if (!x && !y) return; // sem bobina, ou com duas opostas, não há para onde girar
    const campo = (Math.atan2(y, x) * 4) / Math.PI, d = ((((campo - this.pos) % 8) + 12) % 8) - 4;
    if (Math.abs(d) < 3.99) this.pos += Math.sign(d) * Math.min(Math.abs(d), 1200 * h);
  }
  get angulo() { return (this.pos * 360) / 4096; }
}

/** Driver A4988 com motor de 200 passos por volta: um pulso em STEP, um passo ou uma fração dele. */
export class PassoA4988 implements Modulo {
  /** Em passos inteiros, no sentido horário. */
  pos = 0; preso = false;
  private alvo = 0; private step = false; private l: Ligacao;
  constructor(l: Ligacao) { this.l = l; }
  passo(_: number, h: number) {
    const v = this.l.v, em = (p: string) => v(p) - v('GND') > ALTO, step = em('STEP');
    this.preso = v('VDD') - v('GND') > LIGADO - 0.1 && v('VMOT') - v('GND') > 7.5 && !em("EN'");
    if (!this.preso) this.alvo = this.pos;
    else if (step && !this.step) this.alvo += (em('DIR') ? 1 : -1) / ({ 1: 2, 2: 4, 3: 8, 7: 16 }[Number(em('MS1')) + 2 * Number(em('MS2')) + 4 * Number(em('MS3'))] ?? 1);
    this.step = step;
    // Sem rampa de aceleração, o motor acompanha uns 1000 passos por segundo.
    const d = this.alvo - this.pos;
    if (Math.abs(d) > 2) this.alvo -= 4 * Math.sign(d);
    else this.pos += Math.sign(d) * Math.min(Math.abs(d), 1000 * h);
    // shortcut: consumo fixo de 0,4 A em 12 V com o motor preso; ligar ao ajuste de corrente do módulo quando houver conta de fonte.
    this.l.aciona(0, { r: this.preso ? 30 : 1e5 });
  }
  get angulo() { return this.pos * 1.8; }
}

// ---- acelerômetro e giroscópio MPU6050
// shortcut: sem fila (FIFO), interrupção nem o processador de movimento (DMP); as leituras não têm ruído.
export class Mpu6050 implements Modulo {
  i2c: EscravoI2C;
  private r = new Uint8Array(128); private em = 0; private novo = true; private l: Ligacao;
  constructor(l: Ligacao) {
    this.l = l; this.zerar();
    this.i2c = {
      inicio: (end, escrita) => { if (escrita) this.novo = true; else this.medir(); return this.vivo() && end === (l.v('AD0') - l.v('GND') > ALTO ? 0x69 : 0x68); },
      escrever: (b) => {
        if (this.novo) { this.em = b & 127; this.novo = false; return true; }
        if (this.em === 0x6b && b & 0x80) this.zerar(); else if (this.em !== 0x75 && (this.em < 0x3b || this.em > 0x48)) this.r[this.em] = b;
        this.em = (this.em + 1) & 127;
        return true;
      },
      ler: () => { const b = this.r[this.em]; this.em = (this.em + 1) & 127; return b; },
    };
  }
  private zerar() { this.r.fill(0); this.r[0x6b] = 0x40; this.r[0x75] = 0x68; } // acorda dormindo
  private vivo() { return this.l.v('VCC') - this.l.v('GND') > 2.3; }
  private medir() {
    if (this.r[0x6b] & 0x40) return;
    const { rol, arf, gx, gy, gz, temp } = this.l.campos, rad = (g: number | string) => (Number(g) * Math.PI) / 180, [a, b] = [rad(rol), rad(arf)];
    const g = 16384 >> ((this.r[0x1c] >> 3) & 3), w = 131 / 2 ** ((this.r[0x1b] >> 3) & 3);
    [-Math.sin(b) * g, Math.sin(a) * Math.cos(b) * g, Math.cos(a) * Math.cos(b) * g, (Number(temp) - 36.53) * 340, Number(gx) * w, Number(gy) * w, Number(gz) * w].forEach((x, k) => {
      const n = Math.max(-32768, Math.min(32767, Math.round(x))) & 0xffff;
      this.r[0x3b + 2 * k] = n >> 8; this.r[0x3c + 2 * k] = n & 255;
    });
  }
  passo() { if (!this.vivo()) this.zerar(); }
}

// ---- receptor de GPS com saída serial
const nmea = (t: string) => `$${t}*${[...t].reduce((x, c) => x ^ c.charCodeAt(0), 0).toString(16).toUpperCase().padStart(2, '0')}\r\n`;
/** As duas frases que os programas usam, com a posição da ficha. */
export function frasesGps(c: Record<string, number | string>, quando: Date): string {
  const dois = (n: number) => String(n).padStart(2, '0'), hora = `${dois(quando.getUTCHours())}${dois(quando.getUTCMinutes())}${dois(quando.getUTCSeconds())}.00`, dia = `${dois(quando.getUTCDate())}${dois(quando.getUTCMonth() + 1)}${dois(quando.getUTCFullYear() % 100)}`;
  const grau = (x: number, casas: number, [mais, menos]: string) => { const m = Math.round(Math.abs(x) * 6e6), g = Math.floor(m / 6e6); return `${String(g).padStart(casas, '0')}${((m - g * 6e6) / 1e5).toFixed(5).padStart(8, '0')},${x < 0 ? menos : mais}`; };
  const onde = `${grau(Number(c.lat), 2, 'NS')},${grau(Number(c.lon), 3, 'EW')}`;
  return nmea(`GPRMC,${hora},A,${onde},${(Number(c.vel) / 1.852).toFixed(3)},${Number(c.rumo).toFixed(2)},${dia},,,A`) + nmea(`GPGGA,${hora},${onde},1,08,1.01,${Number(c.alt).toFixed(1)},M,-6.0,M,,`);
}
// shortcut: já liga com a posição fixada e não obedece a comandos no RX; na bancada a primeira posição leva cerca de meio minuto.
export class Gps implements Modulo {
  proximo = 0.2;
  private bits: number[] = []; private nivel = 1; private volta = 0.2; private l: Ligacao; private inicio = Date.now();
  constructor(l: Ligacao) { this.l = l; }
  passo(t: number) {
    const v = this.l.v, on = v('VCC') - v('GND') > 2.7;
    if (t >= this.proximo - 1e-9) {
      if (!this.bits.length) {
        // Uma vez por segundo, 9600 bauds: partida em 0, oito bits do menor para o maior e parada em 1.
        if (on) for (const c of frasesGps(this.l.campos, new Date(this.inicio + t * 1000))) { const b = c.charCodeAt(0); this.bits.push(0); for (let i = 0; i < 8; i++) this.bits.push((b >> i) & 1); this.bits.push(1); }
        this.volta += 1; this.nivel = 1; this.proximo = this.bits.length ? t : this.volta;
      }
      if (this.bits.length) { this.nivel = this.bits.shift()!; this.proximo += 1 / 9600; if (!this.bits.length) this.proximo = Math.max(this.volta, this.proximo); }
    }
    this.l.aciona(0, { v: on ? 3.3 * this.nivel : 0 });
  }
}
