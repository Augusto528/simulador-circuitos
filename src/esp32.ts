// ESP32, ESP32-S3 e ESP32-C3: o MicroPython oficial rodando no emulador esp32sim (WebAssembly, pasta esp32/), e a ligação elétrica dos pinos.
import { RedeSimulada, redesDoPrograma, SSL_PY, usaWifi } from './wifi.ts';
import type { Aba } from './compilador.ts';
import { MicroPython } from './micropython.ts';

const VCC = 3.3;
/** Acima disto o PWM entra no circuito pelo valor médio. */
const HZ_MAX = 20e3;
const SOLTO = 2;
/** A placa guarda 260 bytes da serial e não avisa quando enche: o envio vai em lotes, um pouco mais devagar que os 115200 bauds. */
const LOTE = { n: 8, s: 1e-3 };

/** Cada chip tem três arquivos em public/esp32: o emulador (.wasm), a ROM de fábrica (.elf) e o MicroPython (.bin), que mora em `em` na flash. */
export const MODELOS: Record<string, { nome: string; em: number; clock: number; /** GPIOs com sensor de toque. */ toque: number[]; pinos: Record<string, number> }> = {
  esp32: { nome: 'ESP32', em: 0x1000, clock: 240e6, toque: [0, 2, 4, 12, 13, 14, 15, 27, 32, 33], pinos: { VP: 36, VN: 39, TX: 1, RX: 3 } },
  esp32s3: { nome: 'ESP32-S3', em: 0, clock: 240e6, toque: Array.from({ length: 14 }, (_, i) => i + 1), pinos: { TX: 43, RX: 44 } },
  esp32c3: { nome: 'ESP32-C3', em: 0, clock: 160e6, toque: [], pinos: { TX: 21, RX: 20 } },
};

interface Modulo extends WebAssembly.Exports {
  memory: WebAssembly.Memory;
  __indirect_function_table: WebAssembly.Table;
  reservar(n: number): number; liberar(p: number, n: number): void;
  tabelas(qual: number): number;
  novo(flashMb: number): number;
  carregar_rom(c: number, p: number, n: number): number;
  gravar(c: number, em: number, p: number, n: number): number;
  ligar(c: number, jit: number): void;
  reiniciar(c: number, estrapes: number): void;
  flash(c: number): number;
  ligar_i2c(c: number, n: number, sda: number, scl: number): void;
  toque(c: number, pino: number, sim: number): void;
  wifi(c: number, p: number, n: number): number;
  rodar(c: number, ate: number): number;
  ciclos(c: number): number;
  serial_saiu(c: number): number; serial_onde(): number; serial_cabe(c: number): number; serial_entra(c: number, p: number, n: number): void;
  analogico(c: number, pino: number, volts: number): void;
  olhar(c: number, m0: number, m1: number): void;
}
/** O que o módulo chama do lado de cá; a placa preenche ao ser criada. */
interface Avisos { mudou(ciclo: number, en0: number, en1: number, out0: number, out1: number): void; inicio(barra: number, end: number, leitura: number): number; escrever(barra: number, b: number): number; ler(barra: number): number; spi(sck: number[], mosi: number[], miso: number, sai: Uint8Array, entra: Uint8Array): void; rede?: Rede }
/** Quem está do outro lado do Wi-Fi: servidores para a placa acessar e clientes que acessam a placa. */
export interface Rede {
  /** A placa quer falar com `ip`:`porta`: número da conexão, ou 0 para recusar. */
  abrir(ip: number, porta: number): number;
  escrever(id: number, b: Uint8Array): number;
  /** Bytes para a placa em `b`: quantos, 0 se acabou, -1 se nada chegou. */
  ler(id: number, b: Uint8Array): number;
  fim(id: number): void; fechar(id: number): void;
  /** Conexão nova para a placa, número | porta << 16; 0 se não há. */
  aceitar(): number;
}

/** Um chip novo, ainda desligado. Cada simulação usa um. */
interface ChipEsp32 { tipo: string; w: Modulo; avisos: Avisos; rom: Uint8Array; firmware: Uint8Array }
export interface ProgramaEsp32 { esp32: ChipEsp32; codigo: string; abas?: Aba[] }

export async function criarChip(tipo: string, modulo: WebAssembly.Module, rom: Uint8Array, firmware: Uint8Array): Promise<ChipEsp32> {
  const avisos: Avisos = { mudou() {}, inicio: () => 0, escrever: () => 0, ler: () => 0xff, spi() {} };
  let w: Modulo;
  const livres: number[] = [];
  const env = {
    // O emulador traduz os trechos mais usados do firmware para WebAssembly; o que não compilar ele interpreta.
    host_jit_compile(p: number, n: number) {
      try {
        const { exports } = new WebAssembly.Instance(new WebAssembly.Module(new Uint8Array(w.memory.buffer, p, n).slice()), { env: { memory: w.memory, table: w.__indirect_function_table } });
        const onde = livres.pop() ?? w.__indirect_function_table.grow(1);
        w.__indirect_function_table.set(onde, exports.run);
        return onde;
      } catch { return 0; }
    },
    host_jit_release(onde: number) { w.__indirect_function_table.set(onde, null); livres.push(onde); },
    aviso(p: number, n: number) { console.error('ESP32:', new TextDecoder().decode(new Uint8Array(w.memory.buffer, p, n).slice())); },
    mudou: (...a: Parameters<Avisos['mudou']>) => avisos.mudou(...a),
    i2c_inicio: (n: number, e: number, l: number) => avisos.inicio(n, e, l),
    i2c_escrever: (n: number, b: number) => avisos.escrever(n, b),
    i2c_ler: (n: number) => avisos.ler(n),
    spi: (s0: number, s1: number, o0: number, o1: number, miso: number, p: number, n: number, r: number, k: number) => avisos.spi([s0, s1], [o0, o1], miso, new Uint8Array(w.memory.buffer, p, n), new Uint8Array(w.memory.buffer, r, k)),
    rede_abrir: (ip: number, porta: number) => avisos.rede?.abrir(ip >>> 0, porta) ?? 0,
    rede_escrever: (id: number, p: number, n: number) => avisos.rede?.escrever(id, new Uint8Array(w.memory.buffer, p, n)) ?? n,
    rede_ler: (id: number, p: number, n: number) => avisos.rede?.ler(id, new Uint8Array(w.memory.buffer, p, n)) ?? 0,
    rede_fim: (id: number) => avisos.rede?.fim(id),
    rede_fechar: (id: number) => avisos.rede?.fechar(id),
    rede_aceitar: () => avisos.rede?.aceitar() ?? 0,
  };
  w = (await WebAssembly.instantiate(modulo, { env })).exports as Modulo;
  return { tipo, w, avisos, rom, firmware };
}

/** Arquivo de um chip, guardado no app. */
export async function arquivoEsp(nome: string) {
  const r = await fetch(new URL(`/esp32/${nome}`, location.href));
  if (!r.ok) throw new Error('Não achei os arquivos do ESP32 dentro do app.');
  return new Uint8Array(await r.arrayBuffer());
}
const partes = new Map<string, Promise<[WebAssembly.Module, Uint8Array, Uint8Array]>>();
export async function carregarEsp32(tipo: string): Promise<ChipEsp32> {
  if (!partes.has(tipo)) partes.set(tipo, Promise.all([arquivoEsp(`${tipo}.wasm`).then((b) => WebAssembly.compile(b)), arquivoEsp(`${tipo}.elf`), arquivoEsp(`${tipo}.bin`)]));
  return criarChip(tipo, ...await partes.get(tipo)!);
}

/** `modo` como o módulo informa: 0 solto, 1 saída, 2 dreno aberto, 3 PWM, 4 DAC. */
interface Pino { n: number; nome: string; modo: number; alto: boolean; puxa: number; v: number; hz: number; parte: number; t0: number; volts: number; volts0: number }

/** O módulo neopixel do MicroPython, trocado: o emulador não tem o RMT nem conta o tempo com precisão de 0,4 µs. Os bytes vêm pela serial entre dois 0xFE, que texto em UTF-8 não tem, e o app faz os pulsos no pino. */
const NEO_PY = `import sys, time
class NeoPixel:
    ORDER = (1, 0, 2, 3)
    def __init__(self, pin, n, bpp=3, timing=1):
        self.pin = pin; self.n = n; self.bpp = bpp; self.buf = bytearray(n * bpp); self._io = int(str(pin).split('(')[1].split(',')[0].split(')')[0]); pin.init(pin.OUT, value=0)
    def __len__(self): return self.n
    def __setitem__(self, i, v):
        if not -self.n <= i < self.n: raise IndexError
        for k in range(self.bpp): self.buf[i % self.n * self.bpp + self.ORDER[k]] = v[k]
    def __getitem__(self, i): return tuple(self.buf[i % self.n * self.bpp + self.ORDER[k]] for k in range(self.bpp))
    def fill(self, v):
        for i in range(self.n): self[i] = v
    def write(self):
        w = sys.stdout.buffer.write
        w(b'\\xfeN%02x' % self._io)
        for i in range(0, len(self.buf), 32): w(''.join('%02x' % x for x in self.buf[i:i + 32]))
        w(b'\\xfe'); time.sleep_us(len(self.buf) * 10 + 300)
`;

export class Esp32 extends MicroPython {
  /** Quem fala com a placa pelo Wi-Fi; só existe se o programa importa o network. */
  rede?: RedeSimulada;
  avisosRede: string[] = [];
  readonly modelo: (typeof MODELOS)[string];
  private clock: number;
  private w: Modulo;
  private c: number;
  private zero = 0;
  /** Ciclo em que o chip está; durante um aviso do módulo, o ciclo do aviso. */
  private agora = 0;
  private enviaEm = 0;
  private pare = false;
  private pinos = new Map<number, Pino>();
  private porNome = new Map<string, Pino>();
  private mascara = [0, 0];
  private ens = [0, 0]; private outs = [0, 0];
  private mem!: DataView; private bytes!: Uint8Array;
  private tab: number[];
  private nivelDe: number[] = Array(49).fill(SOLTO);

  constructor(p: ProgramaEsp32) {
    super();
    const { tipo, w, avisos, rom, firmware } = p.esp32, { em, clock } = this.modelo = MODELOS[tipo];
    this.clock = clock;
    this.w = w;
    this.c = w.novo(4);
    if (this.dar(rom, (q, n) => w.carregar_rom(this.c, q, n)) || this.dar(firmware, (q, n) => w.gravar(this.c, em, q, n))) throw new Error('O ESP32 não aceitou o MicroPython.');
    this.tab = [0, 1, 2, 3, 4, 5].map((k) => w.tabelas(k));
    if (usaWifi(p.codigo, p.abas)) {
      const { texto, avisos: a } = redesDoPrograma(p.codigo, p.abas);
      this.avisosRede = a;
      if (this.dar(new TextEncoder().encode(texto), (q, n) => w.wifi(this.c, q, n))) throw new Error('O Wi-Fi do simulador não ligou com as redes deste programa.');
      avisos.rede = this.rede = new RedeSimulada();
    }
    w.ligar(this.c, 1);
    const fita = [p.codigo, ...(p.abas ?? []).filter((a) => a.nome !== 'arduino.py').map((a) => a.codigo)].some((c) => /neopixel/i.test(c));
    this.iniciar(p.codigo, p.abas, [this.rede && SSL_PY, fita && `f=open('neopixel.py','w');f.write(${JSON.stringify(NEO_PY)});f.close()`].filter(Boolean).join('\n'));
    this.zero = this.agora;
    avisos.mudou = (ciclo, ...x) => this.mudou(ciclo, x);
    const pecaEm: (ReturnType<Esp32['achar']>)[] = [];
    avisos.inicio = (b, end, leitura) => Number(!!(pecaEm[b] = this.achar(b, end, !leitura)));
    avisos.escrever = (b, x) => Number(pecaEm[b]?.escrever(x) ?? false);
    avisos.spi = (sck, mosi, miso, sai, entra) => {
      const em = (m: number[]) => (pino: string) => { const n = this.gpio(pino); return !!((m[n >> 5] >>> (n & 31)) & 1); };
      for (let k = 0; k < Math.max(sai.length, entra.length); k++) { const r = this.aoSpi(em(sck), em(mosi), (p) => this.gpio(p) === miso, sai[k] ?? 0); if (k < entra.length) entra[k] = r; }
    };
    if (tipo === 'esp32s3') for (const n of this.modelo.toque) w.toque(this.c, n, 0); // a contagem de um pino sem dedo não é zero
    avisos.ler = (b) => pecaEm[b]?.ler() ?? 0xff;
  }
  private achar(b: number, end: number, escrita: boolean) { return this.barras[b].barra.pecas.find((q) => q.inicio(end, escrita)); }

  /** Um dedo encostou no fio deste pino, ou saiu. Falso se o pino não sente toque. */
  tocar(pino: string, sim: boolean) { const n = this.gpio(pino), tem = this.modelo.toque.includes(n); if (tem) this.w.toque(this.c, n, Number(sim)); return tem; }
  private dar<T>(b: Uint8Array, f: (p: number, n: number) => T): T {
    const p = this.w.reservar(b.length);
    new Uint8Array(this.w.memory.buffer, p, b.length).set(b);
    const r = f(p, b.length);
    this.w.liberar(p, b.length);
    return r;
  }
  /** A memória do módulo muda de lugar quando cresce. */
  private ver() {
    const { buffer } = this.w.memory;
    if (this.mem?.buffer !== buffer) { this.mem = new DataView(buffer); this.bytes = new Uint8Array(buffer); }
  }

  get tempo() { return (this.agora - this.zero) / this.clock; }
  protected gpio(pino: string) { return this.modelo.pinos[pino] ?? Number(pino.slice(2)); }

  /** Mensagem do NEO_PY que está chegando. */
  private msg: string | null = null;
  private fitas = new Map<number, { bordas: { em: number; alto: boolean }[]; alto: boolean }>();
  protected chegou(x: number) {
    if (this.msg === null) { if (x !== 0xfe) return super.chegou(x); this.msg = ''; return; }
    if (x !== 0xfe) { this.msg += String.fromCharCode(x); if (this.msg[0] !== 'N') { super.chegou(0xfe); super.chegou(x); this.msg = null; } return; }
    const [io, ...bytes] = (this.msg.slice(1).match(/../g) ?? []).map((t) => parseInt(t, 16)), us = this.clock / 1e6;
    this.msg = null;
    let em = this.agora + us;
    const bordas = bytes.flatMap((b) => [7, 6, 5, 4, 3, 2, 1, 0].flatMap((i) => { const um = (b >> i) & 1, t = em; em += 1.25 * us; return [{ em: t, alto: true }, { em: t + (um ? 0.8 : 0.4) * us, alto: false }]; }));
    if (this.pinos.has(io)) this.fitas.set(io, { bordas, alto: false });
  }
  /** Põe no pino as bordas que já passaram, cada uma no instante dela. */
  private pulsar() {
    for (const [io, f] of this.fitas) {
      const { agora } = this;
      while (f.bordas.length && f.bordas[0].em <= agora) { const b = f.bordas.shift()!; f.alto = b.alto; this.agora = b.em; this.aoMudar(); }
      this.agora = agora;
      if (!f.bordas.length) this.fitas.delete(io);
    }
  }

  private rodar(ate: number) {
    const { w, c } = this;
    if (this.fila.length && this.agora >= this.enviaEm) {
      this.enviaEm = this.agora + LOTE.s * this.clock;
      const n = Math.min(this.fila.length, w.serial_cabe(c), LOTE.n);
      if (n) this.dar(Uint8Array.from(this.fila.splice(0, n)), (p, k) => w.serial_entra(c, p, k));
    }
    if (w.rodar(c, Math.ceil(ate))) throw new Error('O chip parou numa instrução que o emulador não conhece.');
    this.agora = w.ciclos(c);
    const n = w.serial_saiu(c);
    if (n) for (const x of new Uint8Array(w.memory.buffer, w.serial_onde(), n).slice()) this.chegou(x);
  }
  protected partir() { this.rodar(this.agora + 1e-3 * this.clock); }

  /** Executa até o instante `t`. */
  executarAte(t: number) {
    const fim = this.zero + t * this.clock;
    for (const p of this.pinos.values()) if (p.volts !== p.volts0) this.w.analogico(this.c, p.n, p.volts0 = p.volts);
    this.pare = false;
    while (this.agora < fim && !this.pare) {
      this.olhar();
      let ate = fim;
      for (const p of this.pinos.values()) if (p.modo === 3) ate = Math.min(ate, this.proximaBorda(p));
      for (const f of this.fitas.values()) ate = Math.min(ate, Math.max(this.agora + 1, f.bordas[0].em));
      this.rodar(ate);
      if (this.fitas.size) this.pulsar();
    }
    this.olhar();
  }
  /** Para em até 5 µs, para as peças responderem no tempo delas; o efeito direto no circuito já voltou dentro de `mudou`. */
  conferirEm() { this.pare = true; this.ver(); this.bytes[this.tab[5]] = 1; }

  // ---- pinos
  /** Novo pino com fio, criado na primeira vez em que o circuito pergunta por ele. */
  private pino(nome: string): Pino {
    let p = this.porNome.get(nome);
    if (!p) {
      const n = this.gpio(nome);
      p = { n, nome, modo: 0, alto: false, puxa: 0, v: 0, hz: 0, parte: 0, t0: 0, volts: 0, volts0: 0 };
      this.pinos.set(n, p); this.porNome.set(nome, p);
      this.mascara[n >> 5] |= 1 << (n & 31);
      this.olhar(false);
    }
    return p;
  }

  /** Traz do chip a configuração dos pinos com fio e gera as bordas do PWM. */
  private olhar(avisa = true) {
    const { w, tab: [modos, hz, valor] } = this;
    if (!this.pinos.size) return;
    w.olhar(this.c, this.mascara[0], this.mascara[1]);
    this.ver();
    let mudou = false;
    for (const p of this.pinos.values()) {
      const x = this.bytes[modos + p.n], modo = x & 7, puxa = (x >> 3) & 3;
      let alto = !!(x & 32), v = VCC;
      if (modo === 3) {
        const h = this.mem.getFloat64(hz + 8 * p.n, true);
        if (p.modo !== 3 || p.hz !== h) { p.hz = h; p.t0 = this.agora; }
        p.parte = this.mem.getFloat64(valor + 8 * p.n, true);
        alto = true;
        // shortcut: acima de 20 kHz sai o valor médio, sem as bordas; baixar o passo se alguém for estudar um conversor chaveado.
        if (h > HZ_MAX) v = VCC * p.parte;
        else alto = this.fracao(p) < p.parte;
      } else if (modo === 4) v = this.mem.getFloat64(valor + 8 * p.n, true);
      if (modo !== p.modo || puxa !== p.puxa || alto !== p.alto || v !== p.v) { p.modo = modo; p.puxa = puxa; p.alto = alto; p.v = v; mudou = true; }
    }
    if (mudou && avisa) this.aoMudar();
  }
  /** Parte do período do PWM que já passou. O chip não diz a fase: ela conta de quando o PWM foi visto. */
  private fracao(p: Pino) { const x = ((this.agora - p.t0) / this.clock) * p.hz + 1e-9; return x - Math.floor(x); }
  private proximaBorda(p: Pino) {
    if (p.hz > HZ_MAX || p.parte <= 0 || p.parte >= 1) return Infinity;
    const f = this.fracao(p);
    return Math.max(this.agora + 1, this.agora + (((f < p.parte ? p.parte : 1) - f) / p.hz) * this.clock);
  }

  /** O programa mexeu numa saída. Roda no meio de uma instrução do chip: aqui só se mexe nas tabelas do módulo. */
  private mudou(ciclo: number, x: number[]) {
    this.agora = ciclo;
    const { ens, outs } = this, dif = [0, 1].map((k) => (x[k] ^ ens[k]) | (x[k + 2] ^ outs[k]));
    this.ens = [x[0], x[1]]; this.outs = [x[2], x[3]];
    let mudou = false;
    for (const p of this.pinos.values()) {
      const k = p.n >> 5, bit = p.n & 31;
      if (!((dif[k] >>> bit) & 1) || p.modo >= 3) continue;
      p.modo = (x[k] >>> bit) & 1 ? (p.modo === 2 ? 2 : 1) : p.modo === 2 ? 2 : 0;
      p.alto = !!((x[k + 2] >>> bit) & 1) || (p.modo === 2 && !((x[k] >>> bit) & 1));
      p.v = VCC;
      mudou = true;
    }
    if (!mudou) return;
    this.aoMudar();
    for (const b of this.barras) {
      const alto = (n: number) => { const p = this.pinos.get(n)!; return !((p.modo === 1 || p.modo === 2) && !p.alto); };
      if (this.pinos.has(b.sda) && this.pinos.has(b.scl) && b.barra.passo(alto(b.sda), alto(b.scl))) this.nivel(b.sda, Number(!b.barra.puxa));
    }
  }

  ligarPeca(...a: Parameters<MicroPython['ligarPeca']>) {
    const antes = this.barras.length;
    super.ligarPeca(...a);
    if (this.barras.length > antes) this.w.ligar_i2c(this.c, antes, this.gpio(a[0]), this.gpio(a[1]));
  }

  /** Equivalente do pino. */
  saida(nome: string): { v: number; r: number } {
    const p = this.pino(nome), fita = this.fitas.get(p.n);
    if (fita) return { v: fita.alto ? VCC : 0, r: R_SAIDA };
    if (p.modo === 1 || p.modo === 3 || p.modo === 4 || (p.modo === 2 && !p.alto)) return { v: p.alto || p.modo === 4 ? p.v : 0, r: R_SAIDA };
    if (p.puxa === 1) return { v: VCC, r: R_PUXA };
    if (p.puxa === 2) return { v: 0, r: R_PUXA };
    return { v: VCC / 2, r: 1e8 }; // solto: o nível fica indefinido
  }

  /** Níveis lógicos: baixo até 0,25 VDD, alto a partir de 0,75 VDD; no meio, mantém o anterior. */
  ler(nome: string, v: number) {
    const p = this.pino(nome);
    if (Math.abs(v - p.volts) > 1e-4) p.volts = v;
    if (this.barras.some((b) => b.barra.puxa && b.sda === p.n)) return this.nivel(p.n, 0);
    if (v >= 0.75 * VCC) this.nivel(p.n, 1);
    else if (v <= 0.25 * VCC) this.nivel(p.n, 0);
    else if (!p.modo && !p.puxa) this.nivel(p.n, SOLTO); // sem nada ligado, vale o resistor interno no instante em que o programa o ligar
  }
  private nivel(n: number, x: number) {
    if (x === this.nivelDe[n]) return;
    this.nivelDe[n] = x;
    this.ver();
    this.bytes[this.tab[3] + n] = x;
    this.bytes[this.tab[4]] = 1;
  }
}
/** Com o acionamento no máximo o fabricante dá 0,66 V em 40 mA e 0,495 V em 28 mA, uns 17 Ω; o de fábrica é metade disso. Resistores internos de 45 kΩ. */
const R_SAIDA = 35, R_PUXA = 45e3;
