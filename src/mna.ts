// Motor analógico: análise nodal modificada (MNA) no tempo, passo trapezoidal, Newton nos semicondutores.
// O nó 0 é o terra. Cada elemento conduz de `a` para `b`.
import { fases, girar, norton, parada, type Dados, type Girando } from './maquina.ts';
import { alimentar, avancar, ehAtivo, limitar, linear, saida, trecho, type Ativo, type Estado, type Modo } from './ativos.ts';

export type Elemento = (
  | { t: 'R'; a: number; b: number; r: number;
      /** Contato de relé: fecha com |i| do elemento `em` posições adiante acima de `liga` e abre abaixo de `solta`; `nf` inverte. */
      bob?: { em: number; liga: number; solta: number; nf?: true } }
  | { t: 'C'; a: number; b: number; c: number }
  | { t: 'L'; a: number; b: number; l: number }
  | { t: 'V'; a: number; b: number; v: (t: number) => number; trecho?: (t: number) => number;
      /** Para a análise: parte contínua (sem ela, v(0)) e senoide fundamental, com fase em radianos sobre o seno. */
      cc?: number; ac?: { amp: number; fase: number; f: number } }
  | { t: 'I'; a: number; b: number; i: number }
  | { t: 'D'; a: number; b: number; is: number; nvt: number;
      /** Tiristor: só conduz depois de disparado, por corrente ≥ `liga` no elemento `em` posições adiante ou por `pulso`; apaga abaixo de `solta`. */
      porta?: { em: number; liga: number; solta: number; pulso?: (t: number) => boolean } }
  /** Pino de placa: tensão `v` atrás de `r`, de a para b, sem gastar nó nem linha na matriz. */
  | { t: 'P'; a: number; b: number; v: number; r: number }
  /** Máquina trifásica: três enrolamentos. Os dois elementos seguintes são pinos que ela atualiza: rotação (V por 1000 rpm) e torque (V por N·m). */
  | { t: 'X'; a: number; b: number; enrol: [number, number][]; maq: Dados }
  | Ativo
) & {
  /** De dentro de motor ou relé: não pede passo menor. */
  lento?: true;
};

/** Elemento com estado: tensão e corrente atuais, e a carga (∫i dt) desde a última leitura. */
export type Vivo = Elemento & { v0: number; i0: number; q: number; k: number; s: Estado; y: number; gira?: Girando; /** Corrente de base do bipolar. */ ib?: number; modo?: Modo };

export class ErroCircuito extends Error {}
export const CURTO = 'Curto-circuito: há uma fonte ligada direto em si mesma, em outra fonte ou num diodo ou transistor sem resistor. Ponha um resistor no caminho.';

const GMIN = 1e-10;
const apagado = (e: Vivo) => e.t === 'D' && !!e.porta && !e.y;
export const [FECHADO, ABERTO] = [0.05, 1e9];

export class Circuito {
  t = 0;
  /** Chamado ao fim de cada passo, com a duração dele. */
  aoPassar?: (h: number) => void;
  x: Float64Array;
  els: Vivo[];
  private n: number;
  private nos: number;
  private A: Float64Array;
  private z: Float64Array;
  private troca: Int32Array;
  /** A parte linear da matriz e do lado direito. A matriz só muda com o passo ou com um valor de peça, anotados em `chave`; até lá ela serve, e num circuito linear a fatoração também. */
  private A0: Float64Array; private z0: Float64Array; private chave: Float64Array;
  /** Peças que mudam a matriz a cada volta: semicondutores, amplificadores e máquinas. */
  private variam: [e: Vivo, j: number][];
  private temMaquina: boolean; private temAlim: boolean;
  suave = false; // falso: próximo passo em Euler, para não oscilar depois de um degrau
  private naoLinear: boolean;
  private ultimoTrecho: number[] = [];
  /** Sem memória (capacitor, indutor, relé, tiristor, máquina): entre dois degraus a solução é a mesma. */
  private semMemoria: boolean;
  private fontes: number[] = [];

  /** `nos` conta o terra. */
  constructor(nos: number, els: Elemento[]) {
    let k = nos - 1;
    this.els = els.map((e) => Object.assign({}, e, { v0: 0, i0: 0, q: 0, y: 0, s: { vc: 0, vo: 0, reg: 0 }, k: e.t === 'V' ? k++ : -1, ...(e.t === 'X' && { gira: parada(e.maq) }) }));
    this.n = k;
    this.nos = nos;
    this.x = new Float64Array(k);
    this.A = new Float64Array(k * k);
    this.z = new Float64Array(k);
    this.troca = new Int32Array(k);
    this.A0 = new Float64Array(k * k); this.z0 = new Float64Array(k);
    this.chave = new Float64Array(this.els.length + 2);
    this.temMaquina = els.some((e) => e.t === 'X'); this.temAlim = els.some((e) => e.t === 'A' && e.alim);
    this.variam = this.els.flatMap((e, j): [Vivo, number][] => (e.t === 'D' || e.t === 'X' || ehAtivo(e) ? [[e, j]] : []));
    this.semMemoria = els.every((e) => (e.t === 'R' && !e.bob) || e.t === 'P' || e.t === 'I' || e.t === 'V' || (e.t === 'D' && !e.porta));
    this.naoLinear = els.some((e) => e.t === 'D' || ehAtivo(e));
  }

  tensao(no: number): number {
    return no === 0 ? 0 : this.x[no - 1];
  }

  degrau() {
    this.suave = false;
  }

  avancar(ate: number, passoMax: number) {
    for (let falta = ate - this.t; falta > 1e-12; falta = ate - this.t) this.passo(falta > passoMax - 1e-12 ? passoMax : falta);
  }

  private mudouMatriz(h: number, m: number) {
    const { chave, els } = this;
    let mudou = chave[0] !== h || chave[1] !== m;
    chave[0] = h; chave[1] = m;
    for (let j = 0; j < els.length; j++) {
      const e = els[j], x = e.t === 'R' || e.t === 'P' ? e.r : e.t === 'C' ? e.c : e.t === 'L' ? e.l : 0;
      if (chave[j + 2] !== x) { chave[j + 2] = x; mudou = true; }
    }
    return mudou;
  }

  private g(a: number, b: number, g: number) {
    const { A, n } = this;
    if (a) A[(a - 1) * n + a - 1] += g;
    if (b) A[(b - 1) * n + b - 1] += g;
    if (a && b) {
      A[(a - 1) * n + b - 1] -= g;
      A[(b - 1) * n + a - 1] -= g;
    }
  }

  /** Fonte de corrente i de a para b. */
  private i(a: number, b: number, i: number) {
    if (a) this.z[a - 1] -= i;
    if (b) this.z[b - 1] += i;
  }

  /** Corrente i de a para b mandada pela tensão de c para d. */
  private gm(a: number, b: number, c: number, d: number, g: number) {
    const { A, n } = this;
    if (a) { if (c) A[(a - 1) * n + c - 1] += g; if (d) A[(a - 1) * n + d - 1] -= g; }
    if (b) { if (c) A[(b - 1) * n + c - 1] -= g; if (d) A[(b - 1) * n + d - 1] += g; }
  }

  /** Dispara e apaga os tiristores; `y` = 1 enquanto conduzem. */
  private disparos() {
    this.els.forEach((e, j) => {
      if (e.t !== 'D' || !e.porta) return;
      const p = e.porta, sinal = !!p.pulso?.(this.t) || Math.abs(this.els[j + p.em].i0) >= p.liga;
      if (e.y ? sinal || e.i0 >= p.solta : !sinal || e.v0 <= 0) return;
      e.y = e.y ? 0 : 1;
      e.v0 = 0; // o Newton recomeça da junção sem tensão
      this.suave = false;
    });
  }

  /** Põe rotação e torque nos dois pinos de medida de cada máquina. */
  private eixos() {
    this.els.forEach((e, j) => {
      if (e.t !== 'X') return;
      const n = this.els[j + 1], T = this.els[j + 2], g = e.gira!;
      if (n.t === 'P' && T.t === 'P') { n.v = (g.w * 30) / Math.PI / 1000; T.v = g.torque; }
    });
  }

  /** Limites e consumo dos amplificadores com pinos de alimentação, pelas tensões do passo anterior. */
  private alimentacoes() {
    this.els.forEach((e, j) => {
      if (e.t !== 'A' || !e.alim) return;
      const r = alimentar(e, e.modo ?? 0, e.s.reg, e.y, this.tensao(e.alim.p), this.tensao(e.alim.n), this.tensao(e.c) - this.tensao(e.d), e.i0), [q, p, n] = this.els.slice(j + 1, j + 4);
      e.modo = r.modo; e.y = r.y;
      if (p.t === 'I') p.i = r.ip;
      if (n.t === 'I') n.i = r.in;
      if (q.t === 'R' && Math.abs(q.r - r.r) > 0.01 * r.r) q.r = r.r; // 1 % de folga poupa fatorar a matriz a cada passo
    });
  }

  /** Abre e fecha os contatos de relé conforme a corrente da bobina. */
  private contatos() {
    this.els.forEach((e, j) => {
      if (e.t !== 'R' || !e.bob) return;
      const i = Math.abs(this.els[j + e.bob.em].i0), ligado = (e.r === FECHADO) !== !!e.bob.nf;
      if (ligado ? i >= e.bob.solta : i <= e.bob.liga) return;
      e.r = e.r === FECHADO ? ABERTO : FECHADO;
      this.suave = false;
    });
  }

  passo(h: number) {
    const { A, z, n } = this;
    const t = this.t + h;
    const fontes = this.els.map((e) => (e.t === 'V' ? e.v(t) : 0));
    // Onda que salta (quadrada, dente de serra) muda de trecho: é um degrau.
    this.els.forEach((e, i) => {
      if (e.t !== 'V' || !e.trecho) return;
      const n = e.trecho(t);
      if (n !== this.ultimoTrecho[i]) this.suave = false;
      this.ultimoTrecho[i] = n;
    });
    if (this.semMemoria && this.suave && fontes.every((v, i) => v === this.fontes[i])) {
      for (const e of this.els) e.q += e.i0 * h;
      this.t = t;
      this.aoPassar?.(h);
      return;
    }
    this.fontes = fontes;
    const m = this.suave ? 2 : 1;
    const maqs = this.temMaquina ? this.els.map((e) => (e.t === 'X' ? norton(e.maq, e.gira!, h, m) : null)) : [];
    if (this.temMaquina) this.eixos();
    if (this.temAlim) this.alimentacoes();
    const nl = this.naoLinear ? this.els : [];
    const vd = nl.map((e) => (e.t === 'D' ? e.v0 : 0));
    const est = nl.map((e): Estado => (e.t === 'A' ? { ...e.s, reg: e.max < Infinity ? 2 : 0 } : e.s));
    const tr = nl.map((e) => (ehAtivo(e) ? trecho(e, e.y, h) : null));
    const nova = this.mudouMatriz(h, m), { A0, z0, variam } = this;
    if (nova) {
      A.fill(0);
      for (const e of this.els) {
        const { a, b } = e;
        if (e.t === 'R' || e.t === 'P') this.g(a, b, 1 / e.r);
        else if (e.t === 'C') this.g(a, b, (m * e.c) / h);
        else if (e.t === 'L') this.g(a, b, h / (m * e.l));
        else if (e.t === 'V') {
          if (a) { A[(a - 1) * n + e.k] += 1; A[e.k * n + a - 1] += 1; }
          if (b) { A[(b - 1) * n + e.k] -= 1; A[e.k * n + b - 1] -= 1; }
        }
      }
      // Nó solto não deixa a matriz singular.
      for (let i = 0; i < this.nos - 1; i++) A[i * n + i] += GMIN;
      A0.set(A);
    }
    z.fill(0);
    this.els.forEach((e, j) => {
      const { a, b } = e;
      if (e.t === 'C') this.i(a, b, -(((m * e.c) / h) * e.v0 + (m === 2 ? e.i0 : 0)));
      else if (e.t === 'L') this.i(a, b, e.i0 + (m === 2 ? (h / (m * e.l)) * e.v0 : 0));
      else if (e.t === 'I') this.i(a, b, e.i);
      else if (e.t === 'P') this.i(a, b, -e.v / e.r);
      else if (e.t === 'V') z[e.k] = fontes[j];
    });
    z0.set(z);

    for (let volta = 0; ; volta++) {
      if (volta > 200) throw new ErroCircuito('A conta não convergiu. Veja se há componente ligado de forma incomum.');
      if (variam.length) { A.set(A0); z.set(z0); }
      for (const [e, j] of variam) {
        const { a, b } = e;
        if (e.t === 'X') {
          const { y, j: inj, y0, j0 } = maqs[j]!, i = fases(inj, j0);
          // i = T⁻¹·Y·T·v: a parte real reparte por fase e a imaginária cruza as outras duas.
          e.enrol.forEach(([a, b], p) => {
            this.i(a, b, i[p]);
            e.enrol.forEach(([c, d], q) => {
              const cruz = [0, -1, 1][(q - p + 3) % 3] / Math.sqrt(3);
              this.gm(a, b, c, d, p === q ? (2 * y.re + y0) / 3 : (y0 - y.re) / 3 + y.im * cruz);
            });
          });
        }
        else if (apagado(e)) this.g(a, b, GMIN);
        else if (e.t === 'D') {
          const ex = Math.exp(vd[j] / e.nvt);
          const g = (e.is / e.nvt) * ex + GMIN;
          this.g(a, b, g);
          this.i(a, b, e.is * (ex - 1) + GMIN * vd[j] - g * vd[j]);
        } else if (ehAtivo(e)) {
          const s = est[j], l = linear(e, s, tr[j]!);
          this.g(a, b, l.go);
          this.gm(a, b, e.c, e.d, l.gm);
          this.i(a, b, l.i - l.go * s.vo - l.gm * s.vc);
          if (e.t === 'Q') {
            this.g(e.c, e.d, l.gi);
            this.gm(e.c, e.d, a, b, l.gr);
            this.i(e.c, e.d, l.j - l.gi * s.vc - l.gr * s.vo);
          }
        }
      }
      if (nova || variam.length) this.fatorar();
      this.substituir();
      if (!this.naoLinear) break;
      let ok = true;
      for (const [e, j] of variam) {
        if (ehAtivo(e)) {
          const p = avancar(e, est[j], this.tz(e.c) - this.tz(e.d), this.tz(e.a) - this.tz(e.b), tr[j]!);
          est[j] = p.s; if (!p.ok) ok = false;
        }
        if (e.t !== 'D' || apagado(e)) continue;
        const novo = this.tz(e.a) - this.tz(e.b);
        const lim = limitar(novo, vd[j], e.nvt, e.nvt * Math.log(e.nvt / (Math.SQRT2 * e.is)));
        if (Math.abs(novo - vd[j]) > 1e-7 + 1e-6 * Math.abs(novo)) ok = false;
        vd[j] = lim;
      }
      if (ok) break;
    }

    this.x.set(z);
    this.els.forEach((e, j) => {
      const v = this.tensao(e.a) - this.tensao(e.b);
      let i: number;
      if (e.t === 'R') i = v / e.r;
      else if (e.t === 'P') i = (v - e.v) / e.r;
      else if (e.t === 'C') i = ((m * e.c) / h) * (v - e.v0) - (m === 2 ? e.i0 : 0);
      else if (e.t === 'L') i = e.i0 + (h / (m * e.l)) * (v + (m === 2 ? e.v0 : 0));
      else if (e.t === 'X') {
        e.gira = girar(e.maq, e.gira!, maqs[j]!, e.enrol.map(([c, d]) => this.tensao(c) - this.tensao(d)), h);
        i = fases(e.gira.is, e.gira.i0)[0];
      }
      else if (apagado(e)) i = GMIN * v;
      else if (e.t === 'D') i = e.is * (Math.exp(vd[j] / e.nvt) - 1);
      else if (ehAtivo(e)) {
        e.s = est[j];
        const l = linear(e, e.s, tr[j]!);
        i = l.i; e.ib = l.j;
        e.y = saida(e.s, tr[j]!);
      }
      else i = e.t === 'I' ? e.i : this.x[e.k];
      e.v0 = v;
      e.i0 = i;
      e.q += i * h;
    });
    this.t = t;
    this.suave = true;
    this.contatos();
    this.disparos();
    this.aoPassar?.(h);
  }

  private tz(no: number) {
    return no === 0 ? 0 : this.z[no - 1];
  }

  /** Eliminação de Gauss com pivotamento. Os fatores ficam em A, no lugar dos zeros, e as trocas de linha em `troca`. */
  private fatorar() {
    const { A, n, troca } = this;
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let l = c + 1; l < n; l++) if (Math.abs(A[l * n + c]) > Math.abs(A[p * n + c])) p = l;
      if (!(Math.abs(A[p * n + c]) > 1e-13)) { this.chave[0] = 0; throw new ErroCircuito(CURTO); }
      troca[c] = p;
      if (p !== c) for (let k = 0; k < n; k++) { const s = A[c * n + k]; A[c * n + k] = A[p * n + k]; A[p * n + k] = s; }
      for (let l = c + 1; l < n; l++) {
        const f = (A[l * n + c] /= A[c * n + c]);
        if (f !== 0) for (let k = c + 1; k < n; k++) A[l * n + k] -= f * A[c * n + k];
      }
    }
  }
  /** A solução fica em z. */
  private substituir() {
    const { A, z, n, troca } = this;
    for (let c = 0; c < n; c++) { const p = troca[c]; if (p !== c) { const s = z[c]; z[c] = z[p]; z[p] = s; } }
    for (let l = 1; l < n; l++) { let s = z[l]; for (let k = 0; k < l; k++) s -= A[l * n + k] * z[k]; z[l] = s; }
    for (let l = n - 1; l >= 0; l--) {
      let s = z[l];
      for (let k = l + 1; k < n; k++) s -= A[l * n + k] * z[k];
      z[l] = s / A[l * n + l];
    }
  }
}
