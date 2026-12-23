// Motor analógico: análise nodal modificada (MNA) no tempo, passo trapezoidal, Newton nos diodos.
// O nó 0 é o terra. Cada elemento conduz de `a` para `b`.
export type Elemento =
  | { t: 'R'; a: number; b: number; r: number }
  | { t: 'C'; a: number; b: number; c: number }
  | { t: 'L'; a: number; b: number; l: number }
  | { t: 'V'; a: number; b: number; v: (t: number) => number; trecho?: (t: number) => number;
      /** Para a análise: parte contínua (sem ela, v(0)) e senoide fundamental, com fase em radianos sobre o seno. */
      cc?: number; ac?: { amp: number; fase: number; f: number } }
  | { t: 'I'; a: number; b: number; i: number }
  | { t: 'D'; a: number; b: number; is: number; nvt: number };

/** Elemento com estado: tensão e corrente atuais, e a carga (∫i dt) desde a última leitura. */
export type Vivo = Elemento & { v0: number; i0: number; q: number; k: number };

export class ErroCircuito extends Error {}

const GMIN = 1e-10;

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
  private suave = false; // falso: próximo passo em Euler, para não oscilar depois de um degrau
  private naoLinear: boolean;
  private ultimoTrecho: number[] = [];

  /** `nos` conta o terra. */
  constructor(nos: number, els: Elemento[]) {
    let k = nos - 1;
    this.els = els.map((e) => Object.assign({}, e, { v0: 0, i0: 0, q: 0, k: e.t === 'V' ? k++ : -1 }));
    this.n = k;
    this.nos = nos;
    this.x = new Float64Array(k);
    this.A = new Float64Array(k * k);
    this.z = new Float64Array(k);
    this.naoLinear = els.some((e) => e.t === 'D');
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
    const m = this.suave ? 2 : 1;
    const vd = this.els.map((e) => (e.t === 'D' ? e.v0 : 0));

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
        else if (e.t === 'D') {
          const ex = Math.exp(vd[j] / e.nvt);
          const g = (e.is / e.nvt) * ex + GMIN;
          this.g(a, b, g);
          this.i(a, b, e.is * (ex - 1) + GMIN * vd[j] - g * vd[j]);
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
        if (e.t !== 'D') return;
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
      else if (e.t === 'C') i = ((m * e.c) / h) * (v - e.v0) - (m === 2 ? e.i0 : 0);
      else if (e.t === 'L') i = e.i0 + (h / (m * e.l)) * (v + (m === 2 ? e.v0 : 0));
      else if (e.t === 'D') i = e.is * (Math.exp(vd[j] / e.nvt) - 1);
      else i = e.t === 'I' ? e.i : this.x[e.k];
      e.v0 = v;
      e.i0 = i;
      e.q += i * h;
    });
    this.t = t;
    this.suave = true;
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

/** Evita que a exponencial do diodo estoure entre duas voltas do Newton. */
export function limitar(novo: number, velho: number, vt: number, vcrit: number): number {
  if (novo > vcrit && Math.abs(novo - velho) > 2 * vt) {
    if (velho > 0) {
      const arg = 1 + (novo - velho) / vt;
      return arg > 0 ? velho + vt * Math.log(arg) : vcrit;
    }
    return vt * Math.log(novo / vt);
  }
  return novo;
}
