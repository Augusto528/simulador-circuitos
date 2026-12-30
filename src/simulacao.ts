// Junta o desenho, a conta analógica e o Uno.
import { ehAtivo } from './ativos.ts';
import { Circuito, FECHADO, type Elemento, type Vivo } from './mna.ts';
import { Neopixel, type Modulo } from './modulos.ts';
import { nomeCurto, TIPOS } from './pecas.ts';
import { OSC_PADRAO, type Projeto } from './projeto.ts';
import { CorrentesFios, MedidaFio } from './medidaFio.ts';
import { Registro } from './registro.ts';
import { Uno } from './uno.ts';
import type { EEPROMMemoryBackend } from 'avr8js';
import { comProtoboard } from './protoboard.ts';
import { Kit8086 } from './kit8086.ts';
import type { Programa } from './montador.ts';
import { Esp32, type ProgramaEsp32 } from './esp32.ts';
import { MicroPython } from './micropython.ts';
import { Pico, type ProgramaPico } from './pico.ts';

/** Pinos de alimentação das placas; VBUS são os 5 V da USB no Pico. */
export const ALIMENTA: Record<string, number> = { '5V': 5, VBUS: 5, VCC: 5, '3V3': 3.3 };
const PASSO_MAX = 50e-6;
const chave = (peca: string, pino: string) => `${peca}.${pino}`;

/** Número do nó de cada pino; o terra é 0. */
export function numerarNos(p: Projeto): { no: Map<string, number>; total: number } {
  p = comProtoboard(p);
  const pai = new Map<string, string>();
  const raiz = (k: string): string => { while (pai.get(k) !== k) k = pai.get(k)!; return k; };
  const unir = (a: string, b: string) => pai.set(raiz(a), raiz(b));
  pai.set('terra', 'terra');
  for (const q of p.pecas) if (q.tipo !== 'protoboard') for (const k of TIPOS[q.tipo].pinos) pai.set(chave(q.id, k.n), chave(q.id, k.n));
  for (const f of p.fios) for (const e of [f.a, f.b]) if (!pai.has(chave(e.peca, e.pino))) pai.set(chave(e.peca, e.pino), chave(e.peca, e.pino)); // da protoboard, só os furos em uso
  for (const f of p.fios) unir(chave(f.a.peca, f.a.pino), chave(f.b.peca, f.b.pino));
  let temTerra = false;
  for (const q of p.pecas) {
    if (q.tipo === 'terra') { unir(chave(q.id, 'terra'), 'terra'); temTerra = true; }
    if (TIPOS[q.tipo].placa) { for (const { n: g } of TIPOS[q.tipo].pinos) if (g.startsWith('GND')) unir(chave(q.id, g), 'terra'); temTerra = true; }
  }
  // Sem terra desenhado, o negativo da primeira fonte vira a referência.
  if (!temTerra) {
    const f = p.pecas.find((q) => ['fonte', 'gerador', 'trifasica'].includes(q.tipo));
    if (f) unir(chave(f.id, f.tipo === 'trifasica' ? 'N' : '−'), 'terra');
  }
  const num = new Map<string, number>([[raiz('terra'), 0]]);
  const no = new Map<string, number>();
  for (const k of pai.keys()) {
    const r = raiz(k);
    if (!num.has(r)) num.set(r, num.size);
    no.set(k, num.get(r)!);
  }
  return { no, total: num.size };
}

export class Simulacao {
  circ: Circuito;
  uno?: Uno | Kit8086 | Pico | Esp32;
  avisos = new Set<string>();
  passoMax = PASSO_MAX;
  private no: Map<string, number>;
  private faixa = new Map<string, [number, number]>();
  private elsPlaca: [string, number][] = [];
  private pinosUno: { pino: string; no: number; el: number }[] = [];
  private carga = new Map<string, { q: number[]; t: number; i: number[] }>();
  registro: Registro | null = null;
  private canais: { a: number; b: number }[] = [];
  private medidores: { id: string; valor: () => number; rms: boolean; s: number; antes: number; lido: number | null; /** Wattímetro: tensão, corrente e as somas dos quadrados. */ ui?: { u: () => number; i: () => number; su: number; si: number } }[] = [];
  private modulos = new Map<string, Modulo>();
  private ativos: { e: Vivo; nome: string }[] = [];
  private medidoEm = 0;
  private tMedida = 0.1;
  private fio: MedidaFio | null = null;
  private fluxo: CorrentesFios | null = null;
  private p: Projeto;
  private olhar: string[] = [];
  /** Pinos que o programa já usou como saída desde que ligou, e onde eles chegam. */
  readonly saidas = new Map<string, 'fio' | 'led' | 'nada'>();

  /** `programa`: o .hex do Arduino, o que o montador do 8086 devolveu ou o código em Python do Pico ou do ESP32. */
  constructor(p: Projeto, programa?: string | Programa | ProgramaPico | ProgramaEsp32, eeprom?: EEPROMMemoryBackend) {
    this.p = p;
    p = this.p = comProtoboard(p);
    const { no, total } = numerarNos(p);
    this.no = no;
    let nos = total;
    const els: Elemento[] = [];
    const uno = p.pecas.find((q) => TIPOS[q.tipo].placa);
    if (uno && programa) this.uno = typeof programa === 'string' ? new Uno(programa, eeprom, uno.tipo) : 'esp32' in programa ? new Esp32(programa) : 'firmware' in programa ? new Pico(programa) : new Kit8086(programa, { base: Number(uno.v.base), passo: Number(uno.v.passo), mhz: Number(uno.v.mhz), vetor: Number(uno.v.vetor), ...(uno.tipo === 'm8086c' && { pic: Number(uno.v.pic), pit: Number(uno.v.pit), usart: Number(uno.v.usart), clkPit: Number(uno.v.clkPit), baud: Number(uno.v.baud) }) });
    const ligados = new Set(p.fios.flatMap((f) => [chave(f.a.peca, f.a.pino), chave(f.b.peca, f.b.pino)]));

    for (const q of p.pecas) {
      const ini = els.length;
      els.push(...TIPOS[q.tipo].elementos(q.v, this.noDe(q.id, () => nos++)));
      this.faixa.set(q.id, [ini, els.length]);
    }
    if (uno) for (const { n } of TIPOS[uno.tipo].pinos) {
      if (!ligados.has(chave(uno.id, n)) || n.startsWith('GND')) continue;
      const a = no.get(chave(uno.id, n))!;
      if (!ALIMENTA[n]) this.pinosUno.push({ pino: n, no: a, el: els.length });
      const v = ALIMENTA[n] ?? 0;
      this.elsPlaca.push([n, els.length]);
      els.push({ t: 'P', a, b: 0, v, r: v ? 0.05 : 1e9 });
    }
    if (uno && this.uno && !this.kit) this.olhar = TIPOS[uno.tipo].pinos.map((k) => k.n).filter((n) => this.uno instanceof Uno || /^(GP|IO)\d/.test(n));
    this.circ = new Circuito(nos, els);
    const canais: { a: number; b: number }[] = [], sondas: typeof canais = [];
    for (const q of p.pecas) {
      if (q.tipo === 'canal') canais.push({ a: no.get(chave(q.id, '+'))!, b: no.get(chave(q.id, '−'))! });
      if (q.tipo === 'sonda') sondas.push({ a: no.get(chave(q.id, 'A'))!, b: 0 });
      const e = this.circ.els[this.faixa.get(q.id)![0]], e2 = this.circ.els[this.faixa.get(q.id)![0] + 1];
      if (e && ehAtivo(e) && q.tipo !== 'lm35' && (!TIPOS[q.tipo].partes?.includes('interno') || q.tipo === 'ampop5')) this.ativos.push({ e, nome: nomeCurto(q) });
      const valor = q.tipo === 'voltimetro' ? () => e.v0 : q.tipo === 'amperimetro' ? () => e.i0 : q.tipo === 'wattimetro' ? () => e.i0 * e2.v0 : null;
      if (valor) this.medidores.push({ id: q.id, valor, rms: q.v.modo === 'rms', s: 0, antes: NaN, lido: null, ...(q.tipo === 'wattimetro' && { ui: { u: () => e2.v0, i: () => e.i0, su: 0, si: 0 } }) });
    }
    this.canais = [...canais, ...sondas]; // o registro guarda primeiro os canais e depois as pontas lógicas
    this.configurarOsc();
    for (const q of p.pecas) if (TIPOS[q.tipo].modulo) this.modulos.set(q.id, this.ligar(q));
    for (const [a, m] of this.modulos) if (m instanceof Neopixel) for (const [b, k] of this.modulos) if (k instanceof Neopixel && k !== m && no.get(chave(a, 'DOUT')) === no.get(chave(b, 'DIN'))) m.segue = k;
    const modulos = [...this.modulos.values()].filter((m) => m.passo);
    this.circ.aoPassar = (h) => { this.registrar(h); for (const m of modulos) m.passo!(this.circ.t, h); };
    if (this.uno instanceof Kit8086) for (const { pino } of this.pinosUno) this.uno.fios.add(pino);
    if (this.uno instanceof Uno && uno) {
      for (const { pino } of this.pinosUno) this.uno.fios.add(pino);
      const { chip } = this.uno, no2 = (id: string, a: string, b: string) => no.get(chave(id, a)) === no.get(chave(uno.id, b));
      const noFio = [...this.modulos].flatMap(([id, m]) => (m.i2c && no2(id, 'SDA', chip.sda) && no2(id, 'SCL', chip.scl) ? [m.i2c] : []));
      this.uno.i2c = () => noFio;
    }
    if (this.uno instanceof MicroPython && uno) {
      const { uno: pico } = this, gps = TIPOS[uno.tipo].pinos.map((k) => k.n).filter((n) => /^(GP|IO)\d/.test(n)), no2 = (id: string, a: string) => gps.filter((g) => no.get(chave(id, a)) === no.get(chave(uno.id, g)));
      for (const { pino } of this.pinosUno) pico.ligados.add(pino);
      for (const [id, m] of this.modulos) if (m.i2c) for (const sda of no2(id, 'SDA')) for (const scl of no2(id, 'SCL')) pico.ligarPeca(sda, scl, m.i2c);
    }
    if (uno && (this.uno instanceof Uno || this.uno instanceof MicroPython)) this.ligarSpi(this.uno);
    for (const q of p.pecas) if (q.tipo === 'toque') this.tocar(q);
    if (this.uno) {
      this.uno.aoMudar = () => {
        // O circuito chega até agora com os níveis antigos; só então os novos entram.
        this.circ.avancar(this.uno!.tempo, this.passoMax);
        this.acionarPinos();
        // O ESP32 está no meio de uma instrução, e no kit completo um chip pode comandar outro por fio: o circuito responde na hora, 10 ns adiante.
        if (this.uno instanceof Esp32 || this.kit?.pic) { this.circ.avancar(Math.max(this.circ.t, this.uno!.tempo) + 1e-8, this.passoMax); this.lerPinos(); }
        if (!(this.uno instanceof Kit8086) && this.pinosUno.some(({ el }) => { const e = this.circ.els[el]; return e.t === 'P' && e.r > 1e4; })) this.uno!.conferirEm(1e-6);
      };
      this.acionarPinos();
    }
  }

  /** Entrega cada byte do SPI às peças no mesmo relógio, da que está no fio do chip até a última da fila. */
  private ligarSpi(chip: Uno | MicroPython) {
    const no = (id: string, pino: string) => this.no.get(chave(id, pino))!, pecas = [...this.modulos].flatMap(([id, m]) => (m.spi ? [{ spi: m.spi, clk: no(id, m.spi.clk), din: no(id, m.spi.din), dout: no(id, m.spi.dout) }] : []));
    if (!pecas.length) return;
    chip.aoSpi = (sck, mosi, miso, b) => {
      const { circ } = this, nos = (e: (pino: string) => boolean) => new Set(this.pinosUno.filter((k) => e(k.pino)).map((k) => k.no)), relogio = nos(sck), volta = nos(miso);
      // O chip pode ter baixado o CS há um instante: o circuito precisa sentir isso antes do byte.
      circ.avancar(Math.max(circ.t, chip.tempo) + 1e-8, this.passoMax);
      const fios = new Map([...nos(mosi)].map((n) => [n, b])), falta = new Set(pecas.filter((k) => relogio.has(k.clk)));
      let r = 0xff;
      for (let achou = true; achou;) {
        achou = false;
        for (const k of falta) if (fios.has(k.din)) {
          falta.delete(k); achou = true;
          const sai = k.spi.byte(fios.get(k.din)!);
          if (sai === undefined) continue;
          fios.set(k.dout, sai);
          if (volta.has(k.dout)) r = sai;
        }
      }
      return r;
    };
  }

  /** Leva o dedo da peça de toque ao chip, que mede isso sozinho. */
  private tocar(q: Projeto['pecas'][number]) {
    const { uno } = this, n = this.no.get(chave(q.id, 'pad'));
    if (!uno) return;
    if (!(uno instanceof Esp32) || !uno.modelo.toque.length) { this.avisos.add(`${nomeCurto(q)}: esta placa não tem entrada de toque. Use o ESP32 ou o ESP32-S3.`); return; }
    for (const { pino, no } of this.pinosUno) if (no === n && !uno.tocar(pino, !!q.v.on)) this.avisos.add(`${nomeCurto(q)}: o ${pino} não sente toque. No ${uno.modelo.nome}, use ${uno.modelo.toque.map((k) => `IO${k}`).join(', ')}.`);
  }

  private ligar(q: Projeto['pecas'][number]): Modulo {
    const { circ } = this, [ini] = this.faixa.get(q.id)!, no = new Map(TIPOS[q.tipo].pinos.map((k) => [k.n, this.no.get(chave(q.id, k.n))!]));
    return TIPOS[q.tipo].modulo!({
      campos: q.v, ordem: this.modulos.size, total: this.p.pecas.filter((k) => TIPOS[k.tipo].modulo).length, // Componente em JSON também lê nós de dentro dele.
      v: (pino) => circ.tensao(no.get(pino) ?? this.no.get(chave(q.id, pino))!),
      aciona: (k, m) => {
        const e = circ.els[ini + k];
        if (e.t === 'P' && m.v !== undefined && e.v !== m.v) { e.v = m.v; circ.degrau(); }
        if ((e.t === 'P' || e.t === 'R') && m.r !== undefined && e.r !== m.r) { e.r = m.r; circ.degrau(); }
      },
    });
  }
  modulo(id: string) { return this.modulos.get(id); }

  private calcularPasso() {
    const fs = this.circ.els.flatMap((e) => (e.t === 'V' && e.ac ? [e.ac.f] : [])), f = Math.max(0, ...fs);
    // Mede em períodos inteiros da fonte mais lenta, para o número não tremer.
    // shortcut: abaixo de 0,5 Hz a janela para em 2 s e o número oscila; usar o osciloscópio nesses casos.
    const fMin = Math.min(...fs);
    this.tMedida = fMin < Infinity ? Math.min(2, Math.ceil(0.1 * fMin) / fMin) : 0.1;
    const tela = this.registro ? this.registro.janela / 400 : Infinity;
    return Math.min(passoPara(this.circ.els), Math.max(1e-6, Math.min(1 / (100 * f), tela)));
  }

  /** Aplica os ajustes do osciloscópio do projeto e recomeça a gravação. */
  configurarOsc() {
    const o = this.p.osc ?? OSC_PADRAO;
    this.registro = this.canais.length ? new Registro(this.canais.length, 10 * o.base, o.doInicio) : null;
    this.passoMax = this.calcularPasso();
  }

  private registrar(h: number) {
    const { circ } = this;
    this.registro?.por(circ.t, this.canais.map((c) => circ.tensao(c.a) - circ.tensao(c.b)));
    for (const m of this.medidores) {
      const x = m.valor();
      if (Number.isNaN(m.antes)) m.antes = x;
      m.s += h * (m.rms ? (m.antes * m.antes + m.antes * x + x * x) / 3 : (m.antes + x) / 2);
      m.antes = x;
      if (m.ui) { m.ui.su += h * m.ui.u() ** 2; m.ui.si += h * m.ui.i() ** 2; }
    }
    for (const { e, nome } of this.ativos) {
      if (e.t === 'A') { if (Math.abs(e.i0) > 0.04) this.avisos.add(`Saída de ${nome} acima de 40 mA: um amp-op comum não fornece isso. Use um transistor.`); }
      else if (Math.abs(e.v0) > 60) this.avisos.add(`Mais de 60 V em ${nome}: na bancada um transistor comum queimaria. Com relé ou motor, ponha um diodo em paralelo com a bobina.`);
    }
    this.fio?.passo(circ.t, h, this.tMedida); this.fluxo?.passo(h);
    const dt = circ.t - this.medidoEm;
    if (dt < this.tMedida - 1e-9) return;
    for (const m of this.medidores) { m.lido = this.fechar(m, dt); m.s = 0; if (m.ui) m.ui.su = m.ui.si = 0; }
    this.medidoEm = circ.t;
  }

  private fechar(m: Simulacao['medidores'][number], dt: number) {
    const x = m.rms ? Math.sqrt(m.s / dt) : m.s / dt, modo = m.ui && this.p.pecas.find((q) => q.id === m.id)!.v.modo, S = m.ui ? Math.sqrt(m.ui.su * m.ui.si) / dt : 0;
    return modo === 's' ? S : modo === 'fp' ? (S > 1e-9 ? x / S : 0) : x;
  }

  /** Leitura de voltímetro, amperímetro ou wattímetro. Antes do primeiro período completo, a parcial. */
  leitura(id: string): number {
    const m = this.medidores.find((k) => k.id === id), dt = this.circ.t - this.medidoEm;
    if (!m) return 0;
    return m.lido ?? (dt > 0 ? this.fechar(m, dt) : 0);
  }

  /** Começa a medir o fio de número `k`; null para de medir. */
  medirFio(k: number | null) {
    const f = k === null ? null : this.p.fios[k], no = f && this.no.get(chave(f.a.peca, f.a.pino))!;
    this.fio = f && new MedidaFio(this.p, k!, this.circ.els, () => this.circ.tensao(no!), (id) => this.faixa.get(id)![0], this.daPlaca());
  }
  private daPlaca() {
    const placa = this.p.pecas.find((q) => TIPOS[q.tipo].placa);
    return new Map(placa ? this.elsPlaca.map(([n, el]) => [chave(placa.id, n), el]) : []);
  }
  /** Corrente de cada fio desde a última chamada. A conta só roda depois da primeira. */
  /** Na ordem dos fios do projeto; depois deles vêm as ligações de dentro da protoboard. */
  correntesFios() { return (this.fluxo ??= new CorrentesFios(this.p, this.circ.els, (id) => this.faixa.get(id)![0], this.daPlaca())).ler(); }
  semCorrentesFios() { this.fluxo = null; }
  leituraFio() { return this.fio?.lido ?? null; }

  private noDe(id: string, novo: () => number) {
    return (pino: string) => {
      const k = chave(id, pino);
      if (!this.no.has(k)) this.no.set(k, novo()); // nó interno da peça
      return this.no.get(k)!;
    };
  }

  get kit() { return this.uno instanceof Kit8086 ? this.uno : undefined; }

  /** Uma instrução do 8086; o circuito acompanha. */
  passo() {
    const k = this.kit!;
    k.instrucao();
    this.circ.avancar(k.tempo, this.passoMax);
    this.lerPinos();
  }

  private acionarPinos() {
    for (const { pino, el } of this.pinosUno) {
      const { v, r } = this.uno!.saida(pino);
      const e = this.circ.els[el];
      if (e.t !== 'P') continue;
      if (e.v !== v || e.r !== r) {
        e.v = v; e.r = r;
        this.circ.degrau();
      }
    }
  }

  private lerPinos() {
    for (const { pino, no } of this.pinosUno) this.uno!.ler(pino, this.circ.tensao(no));
  }

  /** Avança até o instante `ate` (segundos simulados), ou até `parar` pedir. */
  rodar(ate: number, parar: () => boolean = () => false) {
    const { circ, uno, passoMax } = this;
    while (ate - circ.t > 1e-12 && !parar()) {
      let alvo = Math.min(ate, circ.t + passoMax);
      for (const m of this.modulos.values()) if (m.proximo !== undefined && m.proximo < alvo) alvo = m.proximo;
      // Algo acabou de mudar: passo curto, para os módulos e o Arduino verem a borda no tempo certo.
      if (alvo <= circ.t) alvo = circ.t + 1e-6;
      else if (this.modulos.size && !circ.suave) alvo = Math.min(alvo, circ.t + 1e-6);
      if (uno) {
        uno.executarAte(alvo);
        const pausa = uno.pausada;
        // O Uno pode parar antes de `alvo` para conferir as entradas; o circuito não passa na frente dele.
        circ.avancar(pausa || !(uno instanceof Kit8086) ? uno.tempo : Math.max(alvo, uno.tempo), passoMax);
        this.lerPinos();
        if (pausa) return;
      } else circ.avancar(alvo, passoMax);
    }
  }

  /** Aplica valores editados (potenciômetro, botão, resistência) sem reiniciar. */
  atualizar(id: string) {
    const q = this.p.pecas.find((k) => k.id === id)!;
    const m = this.medidores.find((k) => k.id === id);
    if (m) {
      m.rms = q.v.modo === 'rms'; m.lido = null;
      for (const k of this.medidores) { k.s = 0; if (k.ui) k.ui.su = k.ui.si = 0; }
      this.medidoEm = this.circ.t;
    }
    const [ini] = this.faixa.get(id)!;
    TIPOS[q.tipo].elementos(q.v, this.noDe(id, () => 0)).forEach((e, i) => {
      const vivo = this.circ.els[ini + i];
      Object.assign(vivo, e, e.t === 'R' && e.bob && vivo.t === 'R' ? { r: vivo.r } : {}); // contato de relé fica como está
    });
    if (q.tipo === 'toque') this.tocar(q);
    this.modulos.get(id)?.passo?.(this.circ.t, 0); // as saídas do módulo continuam como estavam
    this.passoMax = this.calcularPasso();
    this.circ.degrau();
  }

  tensao(peca: string, pino: string) { return this.circ.tensao(this.no.get(chave(peca, pino)) ?? 0); }

  /** Corrente média desde a última chamada, que é o brilho que o olho enxerga, e os avisos. */
  medir() {
    this.kit?.avisos.forEach((a) => this.avisos.add(a));
    if (this.uno instanceof Esp32) {
      this.uno.avisosRede.forEach((a) => this.avisos.add(a));
      this.uno.rede?.recusadas.forEach((p) => this.avisos.add(`O programa tentou a porta ${p} de um servidor. A internet do simulador tem servidores de testes de http (80), https (443) e MQTT (1883 e 8883).`));
    }
    for (const n of this.olhar) if (!this.saidas.has(n) && this.uno!.saida(n).r < 1000) this.saidas.set(n, this.pinosUno.some((k) => k.pino === n) ? 'fio' : this.uno instanceof Uno && this.uno.chip.led && this.uno.chip.pinos[n] === this.uno.chip.led ? 'led' : 'nada');
    for (const q of this.p.pecas) {
      const [ini, fim] = this.faixa.get(q.id)!;
      if (ini === fim) continue;
      const els = this.circ.els.slice(ini, fim), antes = this.carga.get(q.id), dt = this.circ.t - (antes?.t ?? 0);
      const i = els.map((e, k) => (dt > 0 ? (e.q - (antes?.q[k] ?? 0)) / dt : antes?.i[k] ?? 0));
      this.carga.set(q.id, { q: els.map((e) => e.q), t: this.circ.t, i });
      if (['led', 'rgb', 'display7'].includes(q.tipo) && i.some((x) => x > 0.03)) this.avisos.add('Corrente acima de 30 mA num LED: na bancada ele queimaria. Aumente o resistor.');
    }
    const pico = this.uno instanceof MicroPython && (this.uno instanceof Pico ? { nome: 'Pico', mA: 12, max: 'o máximo que ele fornece' } : { nome: (this.uno as Esp32).modelo.nome, mA: 20, max: 'o que o pino fornece com folga' });
    for (const [n, el] of this.elsPlaca) if ((n === '5V' || n === 'VBUS') && Math.abs(this.circ.els[el].i0) > 0.5) this.avisos.add(`Mais de 500 mA no pino ${n} da placa: a USB não fornece isso. Alimente a peça com uma fonte de 5 V e junte os GNDs.`);
    for (const { pino, no, el } of this.pinosUno) {
      const i = Math.abs(this.circ.els[el].i0);
      if (pico && this.circ.tensao(no) > 3.7) this.avisos.add(`${pino} do ${pico.nome} recebeu mais de 3,3 V. Na bancada isso queima a placa: use um divisor de tensão.`);
      if (!pico && (this.circ.tensao(no) > 5.5 || this.circ.tensao(no) < -0.5)) this.avisos.add(`Pino ${pino} ${this.kit ? (pino[0] === 'P' ? 'do 8255' : 'do kit 8086') : `do ${(this.uno as Uno).chip.nome}`} recebeu ${this.circ.tensao(no) < 0 ? 'tensão negativa' : 'mais de 5,5 V'}. Na bancada isso queima o chip: ele aceita de 0 a 5 V. Use um divisor de tensão ou um diodo.`);
      if (pico && i > pico.mA / 1e3) this.avisos.add(`${pino} do ${pico.nome} passou de ${pico.mA} mA, ${pico.max}. Aumente o resistor ou use um transistor.`);
      if (!pico && (this.kit ? i > 0.01 : i > 0.04)) this.avisos.add(this.kit ? `Pino ${pino} ${pino[0] === 'P' ? 'do 8255' : 'do kit 8086'} passou de 10 mA. Ele foi feito para uns 2,5 mA: use resistor maior ou um transistor.` : `Pino ${pino} passou de 40 mA, o limite do ${(this.uno as Uno).chip.nome}.`);
    }
  }

  /** O que o programa aciona, em palavras. `alerta`: aciona um pino solto enquanto outro, com fio, fica sem uso. */
  resumoSaidas(): { texto: string; curto: string; alerta: boolean } {
    const de = (k: string) => [...this.saidas].flatMap(([n, v]) => (v === k ? [n] : [])), lista = (a: string[]) => `${a.slice(0, 6).join(', ')}${a.length > 6 ? '…' : ''}`;
    const soltos = de('nada'), parados = this.pinosUno.map((k) => k.pino).filter((n) => !this.saidas.has(n));
    if (soltos.length && parados.length) return { alerta: true, curto: `Pino ${lista(soltos)} sem fio`, texto: `O programa aciona o pino ${lista(soltos)}, que está sem fio. Há fio no pino ${lista(parados)}, que o programa não aciona.` };
    const partes = [...this.saidas].map(([n, v]) => (v === 'fio' ? n : `${n} (${v === 'led' ? 'LED da placa' : 'sem fio'})`));
    const n = this.saidas.size;
    return { alerta: false, curto: n ? `Rodando, ${n > 1 ? 'pinos' : 'pino'} ${lista([...this.saidas.keys()])}` : 'Rodando', texto: partes.length ? `Pinos que o programa aciona: ${lista(partes)}.` : '' };
  }

  ligado(id: string) {
    const [ini, fim] = this.faixa.get(id)!, na = this.circ.els.slice(ini, fim).find((e) => e.t === 'R' && e.bob);
    return na?.t === 'R' && na.r === FECHADO;
  }

  correnteAgora(id: string) { return this.circ.els[this.faixa.get(id)![0]].i0; }
  corrente(id: string) { return this.correntes(id)[0] ?? 0; }
  /** Corrente média de cada elemento da peça. */
  correntes(id: string) { return this.carga.get(id)?.i ?? []; }
}

/** Passo pequeno o bastante para a oscilação ou onda mais rápida do circuito. */
function passoPara(els: Elemento[]): number {
  let h = PASSO_MAX, lMin = Infinity, cMin = Infinity, rMin = Infinity;
  for (const e of els) {
    if (e.lento) continue;
    if (e.t === 'L') lMin = Math.min(lMin, e.l);
    if (e.t === 'C') cMin = Math.min(cMin, e.c);
    if (e.t === 'R' && e.r >= 10) rMin = Math.min(rMin, e.r);
  }
  if (lMin < Infinity && cMin < Infinity) h = Math.min(h, (2 * Math.PI * Math.sqrt(lMin * cMin)) / 100);
  if (cMin < Infinity && rMin < Infinity) h = Math.min(h, (rMin * cMin) / 20);
  if (lMin < Infinity && rMin < Infinity) h = Math.min(h, lMin / rMin / 5);
  return Math.max(h, 1e-6);
}
