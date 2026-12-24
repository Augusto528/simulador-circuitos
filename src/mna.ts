// Motor analógico: análise nodal modificada (MNA) no tempo, passo trapezoidal, Newton nos semicondutores.
// O nó 0 é o terra. Cada elemento conduz de `a` para `b`.
import { fases, girar, norton, parada, type Dados, type Girando } from './maquina.ts';
import { avancar, ehAtivo, limitar, linear, saida, trecho, type Ativo, type Estado } from './ativos.ts';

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
export type Vivo = Elemento & { v0: number; i0: number; q: number; k: number; s: Estado; y: number; gira?: Girando; /** Corrente de base do bipolar. */ ib?: number };

export class ErroCircuito extends Error {}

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
    while (ate - this.t > 1e-12) this.passo(Math.min(passoMax, ate - this.t));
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
    for (const [l, sl] of [[a, 1], [b, -1]]) for (const [k, sk] of [[c, 1], [d, -1]]) if (l && k) A[(l - 1) * n + k - 1] += sl * sk * g;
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
    const maqs = this.els.map((e) => (e.t === 'X' ? norton(e.maq, e.gira!, h, m) : null));
    this.eixos();
    const vd = this.els.map((e) => (e.t === 'D' ? e.v0 : 0));
    const est = this.els.map((e): Estado => (e.t === 'A' ? { ...e.s, reg: e.max < Infinity ? 2 : 0 } : e.s));
    const tr = this.els.map((e) => (ehAtivo(e) ? trecho(e, e.y, h) : null));

    for (let volta = 0; ; volta++) {
      if (volta > 200) throw new ErroCircuito('A conta não convergiu. Veja se há componente ligado de forma incomum.');
      A.fill(0);
      z.fill(0);
      this.els.forEach((e, j) => {
        const { a, b } = e;
        if (e.t === 'R') this.g(a, b, 1 / e.r);
        else if (e.t === 'C') {
          const g = (m * e.c) / h;
          this.g(a, b, g);
          this.i(a, b, -(g * e.v0 + (m === 2 ? e.i0 : 0)));
        } else if (e.t === 'L') {
          const g = h / (m * e.l);
          this.g(a, b, g);
          this.i(a, b, e.i0 + (m === 2 ? g * e.v0 : 0));
        } else if (e.t === 'I') this.i(a, b, e.i);
        else if (e.t === 'P') { this.g(a, b, 1 / e.r); this.i(a, b, -e.v / e.r); }
        else if (e.t === 'X') {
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
        } else {
          if (a) { A[(a - 1) * n + e.k] += 1; A[e.k * n + a - 1] += 1; }
          if (b) { A[(b - 1) * n + e.k] -= 1; A[e.k * n + b - 1] -= 1; }
          z[e.k] = fontes[j];
        }
      });
      // Nó solto não deixa a matriz singular.
      for (let i = 0; i < this.nos - 1; i++) A[i * n + i] += GMIN;
      this.resolver();
      if (!this.naoLinear) break;
      let ok = true;
      this.els.forEach((e, j) => {
        if (ehAtivo(e)) {
          const p = avancar(e, est[j], this.tz(e.c) - this.tz(e.d), this.tz(e.a) - this.tz(e.b), tr[j]!);
          est[j] = p.s; if (!p.ok) ok = false;
        }
        if (e.t !== 'D' || apagado(e)) return;
        const novo = this.tz(e.a) - this.tz(e.b);
        const lim = limitar(novo, vd[j], e.nvt, e.nvt * Math.log(e.nvt / (Math.SQRT2 * e.is)));
        if (Math.abs(novo - vd[j]) > 1e-7 + 1e-6 * Math.abs(novo)) ok = false;
        vd[j] = lim;
      });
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

  /** Eliminação de Gauss com pivotamento; a solução fica em z. */
  private resolver() {
    const { A, z, n } = this;
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let l = c + 1; l < n; l++) if (Math.abs(A[l * n + c]) > Math.abs(A[p * n + c])) p = l;
      if (!(Math.abs(A[p * n + c]) > 1e-13)) {
        throw new ErroCircuito('Curto-circuito: há uma fonte ligada direto em si mesma ou em outra fonte.');
      }
      if (p !== c) {
        for (let k = c; k < n; k++) {
          const s = A[c * n + k]; A[c * n + k] = A[p * n + k]; A[p * n + k] = s;
        }
        const s = z[c]; z[c] = z[p]; z[p] = s;
      }
      for (let l = c + 1; l < n; l++) {
        const f = A[l * n + c] / A[c * n + c];
        if (f === 0) continue;
        for (let k = c; k < n; k++) A[l * n + k] -= f * A[c * n + k];
        z[l] -= f * z[c];
      }
    }
    for (let l = n - 1; l >= 0; l--) {
      let s = z[l];
      for (let k = l + 1; k < n; k++) s -= A[l * n + k] * z[k];
      z[l] = s / A[l * n + l];
    }
  }
}
