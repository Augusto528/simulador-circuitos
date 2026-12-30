// Memória do osciloscópio: guarda as amostras e mede em cima delas. Não sabe desenhar.
export interface Medida { max: number; min: number; media: number; rms: number; freq: number | null }

const CAPACIDADE = 6000;
const PONTOS = 2000; // por janela; amostras mais juntas que isso viram um ponto com mínimo e máximo

export class Registro {
  n = 0;
  completo = false;
  janela: number;
  doInicio: boolean;
  private canais: number;
  private ini = 0;
  private abriu = -Infinity;
  private t = new Float64Array(CAPACIDADE);
  private v: Float64Array[]; private lo: Float64Array[]; private hi: Float64Array[];
  // Integrais de v e v² desde o começo: a diferença entre dois instantes dá média e RMS exatos,
  // mesmo quando o ponto junta muitas amostras.
  private s1: Float64Array[]; private s2: Float64Array[];

  constructor(canais: number, janela: number, doInicio: boolean) {
    const faz = () => Array.from({ length: canais }, () => new Float64Array(CAPACIDADE));
    this.canais = canais; this.janela = janela; this.doInicio = doInicio;
    this.v = faz(); this.lo = faz(); this.hi = faz(); this.s1 = faz(); this.s2 = faz();
  }

  private k(i: number) { return (this.ini + i) % CAPACIDADE; }
  tempo(i: number) { return this.t[this.k(i)]; }
  valor(c: number, i: number) { return this.v[c][this.k(i)]; }
  faixa(c: number, i: number): [number, number] { const k = this.k(i); return [this.lo[c][k], this.hi[c][k]]; }
  get fim() { return this.n ? this.tempo(this.n - 1) : 0; }
  get comeco() { return this.n ? this.tempo(0) : 0; }

  por(t: number, valores: number[]) {
    if (this.completo) return;
    const ant = this.n ? this.k(this.n - 1) : -1;
    const junta = ant >= 0 && t - this.abriu < this.janela / PONTOS;
    if (!junta) {
      if (this.n === CAPACIDADE) this.ini = (this.ini + 1) % CAPACIDADE; else this.n++;
      this.abriu = t;
    }
    const k = this.k(this.n - 1);
    const h = ant >= 0 ? t - this.t[ant] : 0;
    for (let c = 0; c < this.canais; c++) {
      const x = valores[c], a = ant >= 0 ? this.v[c][ant] : x;
      this.s1[c][k] = (ant >= 0 ? this.s1[c][ant] : 0) + ((a + x) / 2) * h;
      this.s2[c][k] = (ant >= 0 ? this.s2[c][ant] : 0) + ((a * a + a * x + x * x) / 3) * h;
      this.lo[c][k] = junta ? Math.min(this.lo[c][k], x) : x;
      this.hi[c][k] = junta ? Math.max(this.hi[c][k], x) : x;
      this.v[c][k] = x;
    }
    this.t[k] = t;
    if (this.doInicio && t >= this.janela) this.completo = true;
  }

  /** Primeiro ponto com tempo >= t. */
  indice(t: number) {
    let a = 0, b = this.n;
    while (a < b) { const m = (a + b) >> 1; if (this.tempo(m) < t) a = m + 1; else b = m; }
    return a;
  }

  private interp(vet: Float64Array, t: number) {
    const i = Math.min(this.n - 1, this.indice(t));
    if (i <= 0) return vet[this.k(0)];
    const t0 = this.tempo(i - 1), t1 = this.tempo(i), f = Math.min(1, (t - t0) / (t1 - t0 || 1));
    return vet[this.k(i - 1)] + (vet[this.k(i)] - vet[this.k(i - 1)]) * f;
  }
  valorEm(c: number, t: number): number | null {
    return this.n && t >= this.comeco - 1e-12 && t <= this.fim + 1e-12 ? this.interp(this.v[c], t) : null;
  }

  private extremos(c: number, i0: number, i1: number): [number, number] {
    let lo = Infinity, hi = -Infinity;
    for (let i = i0; i < i1; i++) { const k = this.k(i); lo = Math.min(lo, this.lo[c][k]); hi = Math.max(hi, this.hi[c][k]); }
    return [lo, hi];
  }

  /** Instantes em que o sinal cruza o meio da excursão subindo. A folga de 10 % ignora ruído. */
  private cruzamentos(c: number, i0: number, i1: number, sinal: 1 | -1): number[] {
    const [lo, hi] = this.extremos(c, i0, i1), pp = hi - lo;
    if (!(pp > 1e-6 + 1e-6 * Math.max(Math.abs(lo), Math.abs(hi)))) return [];
    const meio = (sinal * (lo + hi)) / 2, r: number[] = [];
    let armado = false, tc = NaN, antes = NaN;
    for (let i = i0; i < i1; i++) {
      const x = sinal * this.valor(c, i);
      if (x < meio - 0.1 * pp) { armado = true; tc = NaN; }
      if (antes < meio && x >= meio) tc = this.tempo(i - 1) + ((this.tempo(i) - this.tempo(i - 1)) * (meio - antes)) / (x - antes);
      if (armado && x > meio + 0.1 * pp && !Number.isNaN(tc)) { r.push(tc); armado = false; }
      antes = x;
    }
    return r;
  }

  medir(c: number, t0: number, t1: number): Medida | null {
    const i0 = this.indice(t0), i1 = this.indice(t1 + 1e-12);
    if (i1 - i0 < 2) return null;
    const [min, max] = this.extremos(c, i0, i1), cr = this.cruzamentos(c, i0, i1, 1);
    // Com um período ou mais na tela, mede só períodos inteiros.
    const inteiro = cr.length > 1, a = inteiro ? cr[0] : this.tempo(i0), b = inteiro ? cr[cr.length - 1] : this.tempo(i1 - 1);
    const dif = (v: Float64Array) => (this.interp(v, b) - this.interp(v, a)) / (b - a);
    return { max, min, media: dif(this.s1[c]), rms: Math.sqrt(Math.max(0, dif(this.s2[c]))), freq: inteiro ? (cr.length - 1) / (b - a) : null };
  }

  /** Começo da tela: o último gatilho com a tela já preenchida, a 10 % da borda; sem gatilho recente, o fim do sinal, para a tela não congelar. */
  inicioDaTela(c: number, borda: 1 | -1): number {
    if (this.doInicio) return 0;
    const cr = c < this.canais ? this.cruzamentos(c, 0, this.n, borda) : [];
    const t = cr.findLast((x) => x + 0.9 * this.janela <= this.fim);
    return t !== undefined && this.fim - t < Math.max(2 * this.janela, 0.5) ? t - 0.1 * this.janela : Math.max(0, this.fim - this.janela);
  }
}

/** Amostras entre dois instantes, com ponto e vírgula e vírgula decimal, como a planilha em português espera. */
export function emCsv(r: Registro, nomes: string[], t0: number, t1: number): string {
  const n = (x: number) => String(Number(x.toPrecision(9))).replace('.', ','), ls = [['Tempo (s)', ...nomes.map((k) => `${k} (V)`)].join(';')];
  for (let i = r.indice(t0); i < r.n && r.tempo(i) <= t1; i++) ls.push([r.tempo(i), ...nomes.map((_, c) => r.valor(c, i))].map(n).join(';'));
  return `${ls.join('\r\n')}\r\n`;
}
