// Lado das peças no I2C feito pino a pino: SoftI2C e busca de endereços do MicroPython, e o Wire do ATtiny85.

/** Peça ligada ao barramento I2C. `inicio` diz se ela responde àquele endereço. */
export interface EscravoI2C { inicio(endereco: number, escrita: boolean): boolean; escrever(b: number): boolean; ler(): number }

export class BarraI2C {
  pecas: EscravoI2C[] = [];
  /** Uma peça está segurando SDA em 0. */
  puxa = false;
  private d = true; private c = true;
  private n = -1; private byte = 0; private fase: 'endereco' | 'escrever' | 'ler' = 'endereco'; private peca?: EscravoI2C;

  /** Níveis que a placa põe em SDA e SCL agora. Devolve true quando `puxa` pode ter mudado. */
  passo(d: boolean, c: boolean): boolean {
    const [d0, c0] = [this.d, this.c];
    this.d = d; this.c = c;
    if (c && c0) { // SDA mexeu com SCL em 1: começo ou fim
      if (d0 && !d) { this.n = 0; this.byte = 0; this.fase = 'endereco'; this.peca = undefined; }
      else if (d && !d0) { this.n = -1; this.peca = undefined; }
      return false;
    }
    if (c === c0 || this.n < 0) return false;
    if (c) { // subida: vale o bit
      if (this.n < 8 && this.fase !== 'ler') this.byte = (this.byte << 1) | Number(d);
      if (this.n === 8 && this.fase === 'ler' && d) this.n = -2; // sem confirmação: a leitura acabou
      this.n++;
      return false;
    }
    let puxa = false; // descida: a peça prepara o próximo bit
    if (this.n === 8 && this.fase !== 'ler') {
      if (this.fase === 'endereco') { this.peca = this.pecas.find((q) => q.inicio(this.byte >> 1, !(this.byte & 1))); puxa = !!this.peca; }
      else puxa = !!this.peca?.escrever(this.byte);
      if (!puxa) this.peca = undefined;
    } else if (this.n >= 9) {
      if (this.fase === 'endereco') this.fase = this.byte & 1 ? 'ler' : 'escrever';
      this.n = 0; this.byte = this.fase === 'ler' ? this.peca?.ler() ?? 0xff : 0;
    }
    if (this.fase === 'ler' && this.n < 8) puxa = !((this.byte >> (7 - this.n)) & 1);
    this.puxa = puxa;
    return true;
  }
}
