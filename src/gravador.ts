// Grava o programa numa placa de verdade, conversando com o bootloader dela pela serial, como o avrdude faz.

/** A serial de uma placa. `ler` devolve só depois de juntar `n` bytes; falha se passarem `ms` milissegundos. */
export interface Porta {
  escrever(b: Uint8Array): Promise<void>;
  ler(n: number, ms: number): Promise<Uint8Array>;
  /** Joga fora o que já chegou. */
  limpar(): void;
  velocidade(baud: number): Promise<void>;
  sinais(s: { dtr?: boolean; rts?: boolean }): Promise<void>;
  esperar(ms: number): Promise<void>;
}
export type Progresso = (parte: number, texto: string) => void;

/** Placas que o app grava pela USB: assinaturas aceitas, tamanho da página, espaço antes do bootloader e velocidades a tentar. */
export const GRAVAVEIS: Record<string, { nome: string; chips: number[]; pagina: number; max: number; bauds: number[]; v2?: true }> = {
  // 1E950F ATmega328P, 1E9514 ATmega328, 1E9516 ATmega328PB
  uno: { nome: 'Arduino Uno', chips: [0x1e950f, 0x1e9514, 0x1e9516], pagina: 128, max: 32256, bauds: [115200] },
  // Os Nanos antigos e muitos clones usam o bootloader de 57600 bauds, que ocupa 2 KB.
  nano: { nome: 'Arduino Nano', chips: [0x1e950f, 0x1e9514, 0x1e9516], pagina: 128, max: 30720, bauds: [115200, 57600] },
  mega: { nome: 'Arduino Mega 2560', chips: [0x1e9801], pagina: 256, max: 253952, bauds: [115200], v2: true },
};

/** Lê um arquivo Intel HEX; o que falta fica em 0xFF. */
export function bytesDoHex(hex: string): Uint8Array {
  const partes: [number, Uint8Array][] = [];
  let base = 0, fim = 0;
  for (const l of hex.split(/\r?\n/)) {
    if (l[0] !== ':') continue;
    const b = Uint8Array.from(l.slice(1).match(/../g) ?? [], (x) => parseInt(x, 16));
    if (b.length !== b[0] + 5 || b.reduce((s, x) => s + x, 0) & 0xff) throw new Error('O programa compilado está corrompido.');
    const dados = b.subarray(4, 4 + b[0]), valor = (dados[0] << 8) | dados[1];
    if (b[3] === 1) break;
    if (b[3] === 2) base = valor << 4;
    else if (b[3] === 4) base = valor * 65536;
    else if (b[3] === 0) { const em = base + (b[1] << 8) + b[2]; partes.push([em, dados]); fim = Math.max(fim, em + dados.length); }
  }
  const r = new Uint8Array(fim).fill(0xff);
  for (const [em, d] of partes) r.set(d, em);
  return r;
}

const falha = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** STK500 versão 1, dos bootloaders Optiboot e ATmegaBOOT. */
class Stk1 {
  private p: Porta;
  constructor(p: Porta) { this.p = p; }
  private async pedir(cmd: number[], n = 0, ms = 1000): Promise<Uint8Array> {
    await this.p.escrever(Uint8Array.of(...cmd, 0x20));
    const r = await this.p.ler(n + 2, ms);
    if (r[0] !== 0x14 || r[n + 1] !== 0x10) throw new Error('A placa respondeu fora do combinado.');
    return r.subarray(1, n + 1);
  }
  async ligar() {
    let erro: unknown;
    for (let k = 0; k < 8; k++) {
      this.p.limpar();
      // O Optiboot pisca o LED por uns 0,4 s antes de responder, e a placa só guarda dois bytes: insistir nesse tempo embaralha o pedido.
      try { await this.pedir([0x30], 0, k ? 250 : 600); await this.p.esperar(20); this.p.limpar(); return; } catch (e) { erro = e; }
    }
    throw erro;
  }
  async entrar() { await this.pedir([0x50]); }
  async chip() { const [a, b, c] = await this.pedir([0x75], 3); return (a << 16) | (b << 8) | c; }
  private endereco(em: number) { return this.pedir([0x55, (em >> 1) & 0xff, em >> 9]); }
  async gravar(em: number, d: Uint8Array) { await this.endereco(em); await this.pedir([0x64, d.length >> 8, d.length & 0xff, 0x46, ...d]); }
  async conferir(em: number, n: number) { await this.endereco(em); return this.pedir([0x74, n >> 8, n & 0xff, 0x46], n); }
  async sair() { await this.pedir([0x51]); }
}

/** STK500 versão 2, do bootloader do Mega 2560. */
class Stk2 {
  private p: Porta;
  private seq = 0;
  constructor(p: Porta) { this.p = p; }
  private async pedir(corpo: number[], ms = 1000): Promise<Uint8Array> {
    const seq = (this.seq = (this.seq + 1) & 0xff), m = [0x1b, seq, corpo.length >> 8, corpo.length & 0xff, 0x0e, ...corpo];
    await this.p.escrever(Uint8Array.of(...m, m.reduce((a, x) => a ^ x, 0)));
    const c = await this.p.ler(5, ms);
    if (c[0] !== 0x1b || c[1] !== seq || c[4] !== 0x0e) throw new Error('A placa respondeu fora do combinado.');
    const n = (c[2] << 8) | c[3], r = await this.p.ler(n + 1, ms);
    if ([...c, ...r].reduce((a, x) => a ^ x, 0)) throw new Error('A resposta da placa chegou com erro.');
    if (r[0] !== corpo[0] || r[1] !== 0) throw new Error(`A placa recusou um comando (${r[1]}).`);
    return r.subarray(2, n);
  }
  async ligar() {
    let erro: unknown;
    for (let k = 0; k < 8; k++) {
      this.p.limpar();
      try { await this.pedir([0x01], 300); return; } catch (e) { erro = e; }
    }
    throw erro;
  }
  async entrar() { await this.pedir([0x10, 200, 100, 25, 32, 0, 0x53, 3, 0xac, 0x53, 0, 0]); }
  async chip() {
    let s = 0;
    for (const k of [0, 1, 2]) s = (s << 8) | (await this.pedir([0x1b, 4, 0x30, 0, k, 0]))[0];
    return s;
  }
  private endereco(em: number) { const w = (em >>> 1) | 0x80000000; return this.pedir([0x06, w >>> 24, (w >> 16) & 0xff, (w >> 8) & 0xff, w & 0xff]); }
  async gravar(em: number, d: Uint8Array) { await this.endereco(em); await this.pedir([0x13, d.length >> 8, d.length & 0xff, 0xc1, 10, 0x40, 0x4c, 0x20, 0, 0, ...d]); }
  async conferir(em: number, n: number) { await this.endereco(em); return (await this.pedir([0x14, n >> 8, n & 0xff, 0x20])).subarray(0, n); }
  async sair() { await this.pedir([0x11, 1, 1]); }
}

/** Reinicia a placa pelo DTR, grava o programa, lê tudo de volta e o põe para rodar. */
export async function gravarArduino(porta: Porta, placa: string, hex: string, diz: Progresso = () => {}): Promise<void> {
  const g = GRAVAVEIS[placa], prog = bytesDoHex(hex);
  if (!prog.length) throw new Error('O programa está vazio.');
  if (prog.length > g.max) throw new Error(`O programa tem ${prog.length} bytes e no ${g.nome} cabem ${g.max}.`);
  let stk: Stk1 | Stk2 | undefined, erro: unknown;
  for (const baud of g.bauds) {
    diz(0, 'Chamando a placa…');
    await porta.velocidade(baud);
    await porta.sinais({ dtr: false, rts: false });
    await porta.esperar(250);
    await porta.sinais({ dtr: true, rts: true });
    await porta.esperar(100);
    const s = g.v2 ? new Stk2(porta) : new Stk1(porta);
    try { await s.ligar(); stk = s; break; } catch (e) { erro = e; }
  }
  if (!stk) throw new Error(`O ${g.nome} não respondeu. Confira se a placa do projeto é a mesma que está no cabo e tire o que estiver ligado nos pinos 0 e 1. (${falha(erro)})`);
  const chip = await stk.chip();
  if (!g.chips.includes(chip)) throw new Error(`Esta placa tem outro chip (${chip.toString(16).toUpperCase()}). O projeto é para ${g.nome}.`);
  await stk.entrar();
  const paginas = Math.ceil(prog.length / g.pagina);
  for (let k = 0; k < paginas; k++) {
    const d = new Uint8Array(g.pagina).fill(0xff);
    d.set(prog.subarray(k * g.pagina, (k + 1) * g.pagina));
    await stk.gravar(k * g.pagina, d);
    diz((0.6 * (k + 1)) / paginas, 'Gravando…');
  }
  for (let k = 0; k < paginas; k++) {
    const em = k * g.pagina, n = Math.min(g.pagina, prog.length - em), par = n + (n & 1), lido = await stk.conferir(em, par);
    if (prog.subarray(em, em + n).some((x, i) => x !== lido[i])) throw new Error(`A conferência falhou no endereço ${em}. Tente de novo, com outro cabo se repetir.`);
    diz(0.6 + (0.4 * (k + 1)) / paginas, 'Conferindo…');
  }
  await stk.sair();
}
