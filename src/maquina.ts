// Máquinas trifásicas de indução e síncrona no tempo, em eixos αβ parados no estator.
// α + jβ vira um número complexo só: a máquina é simétrica, e as duas equações (estator e rotor) resolvem as três fases.
import { cx, menos, modulo, sobre, soma, vezes, type Cx } from './complexo.ts';

/** Valores por fase, da estrela equivalente ou de cada enrolamento do triângulo; o rotor já referido ao estator. */
export interface Dados {
  rs: number; lls: number; lm: number; rr: number; llr: number;
  /** Fluxo do campo ou do ímã (V·s, de pico); 0 na de indução. */ fluxo: number;
  polos: number; j: number; b: number;
  /** Torque resistente (N·m). Positivo freia, em qualquer sentido; negativo empurra o eixo, como uma turbina. */ carga: number;
  /** Carga de ventilador: o torque cresce com o quadrado da velocidade e vale `carga` na velocidade `nom` (rad/s). */ nom: number;
  /** Velocidade (rad/s no eixo) e ângulo elétrico do rotor no início. */ w0: number; th0: number;
}
export interface Girando { is: Cx; ir: Cx; v: Cx; i0: number; v0: number; w: number; th: number; torque: number }
/** i = y·v + j nos eixos αβ, e o mesmo para a componente zero. */
export interface Norton { y: Cx; j: Cx; y0: number; j0: number; e: Cx; k: number; m: number }

const esc = (a: Cx, k: number) => cx(a.re * k, a.im * k);
export const parada = (d: Dados): Girando => ({ is: cx(0), ir: cx(0), v: cx(0), i0: 0, v0: 0, w: d.w0, th: d.th0, torque: 0 });
export const alfaBeta = (v: number[]): [Cx, number] => [cx((2 * v[0] - v[1] - v[2]) / 3, (v[1] - v[2]) / Math.sqrt(3)), (v[0] + v[1] + v[2]) / 3];
export const fases = (x: Cx, zero: number) => [x.re + zero, -x.re / 2 + (Math.sqrt(3) / 2) * x.im + zero, -x.re / 2 - (Math.sqrt(3) / 2) * x.im + zero];

const matriz = (d: Dados, we: number) => ({ // tensão = L·di/dt + A·i
  ls: d.lls + d.lm, lr: d.llr + d.lm, a21: cx(0, -we * d.lm), a22: cx(d.rr, -we * (d.llr + d.lm)),
});
const forca = (d: Dados, we: number, th: number) => vezes(cx(0, we * d.fluxo), cx(Math.cos(th), Math.sin(th)));

/** Circuito equivalente da máquina para um passo h, com a velocidade do passo anterior: ela muda devagar perto de h. */
export function norton(d: Dados, s: Girando, h: number, m: number): Norton {
  const we = (s.w * d.polos) / 2, k = m / h, M = matriz(d, we), e = forca(d, we, s.th + we * h);
  let hs = soma(esc(s.is, k * M.ls), esc(s.ir, k * d.lm)), hr = soma(esc(s.ir, k * M.lr), esc(s.is, k * d.lm));
  if (m === 2) {
    hs = soma(hs, menos(menos(s.v, esc(s.is, d.rs)), forca(d, we, s.th)));
    hr = menos(menos(hr, vezes(M.a21, s.is)), vezes(M.a22, s.ir));
  }
  const m11 = cx(d.rs + k * M.ls), m12 = cx(k * d.lm), m21 = soma(M.a21, m12), m22 = soma(M.a22, cx(k * M.lr));
  const y = sobre(cx(1), menos(m11, sobre(vezes(m12, m21), m22)));
  const g0 = 1 / (d.rs + k * d.lls);
  return { y, j: vezes(y, menos(menos(hs, e), sobre(vezes(m12, hr), m22))), y0: g0, j0: g0 * (k * d.lls * s.i0 + (m === 2 ? s.v0 - d.rs * s.i0 : 0)), e: sobre(hr, m22), k, m };
}

/** Fecha o passo com as tensões dos enrolamentos e devolve o novo estado. */
export function girar(d: Dados, s: Girando, n: Norton, tensoes: number[], h: number): Girando {
  const [v, v0] = alfaBeta(tensoes), we = (s.w * d.polos) / 2, M = matriz(d, we);
  const is = soma(vezes(n.y, v), n.j), ir = menos(n.e, sobre(vezes(soma(M.a21, cx(n.k * d.lm)), is), soma(M.a22, cx(n.k * M.lr))));
  const th = (s.th + we * h) % (2 * Math.PI), fl = soma(esc(ir, d.lm), esc(cx(Math.cos(th), Math.sin(th)), d.fluxo));
  const torque = 1.5 * (d.polos / 2) * vezes(cx(fl.re, -fl.im), is).im;
  const freio = d.nom ? d.carga * (s.w / d.nom) * Math.abs(s.w / d.nom) : d.carga > 0 ? d.carga * Math.tanh(s.w) : d.carga;
  // O atrito entra implícito e o freio seco é contínuo perto de zero: o eixo para sem tremer.
  const rigidez = d.b + (!d.nom && d.carga > 0 ? d.carga / Math.cosh(Math.min(50, Math.abs(s.w))) ** 2 : 0);
  return { is, ir, v, v0, i0: n.y0 * v0 + n.j0, th, torque, w: s.w + (h * (torque - freio - d.b * s.w)) / (d.j + h * rigidez) };
}

/** Regime permanente do motor de indução pelo circuito equivalente: corrente (eficaz) e torque no escorregamento s. */
export function regime(d: Dados, vFase: number, f: number, s: number) {
  const w = 2 * Math.PI * f, zr = cx(d.rr / (s || 1e-9), w * d.llr), zm = cx(0, w * d.lm), z = soma(cx(d.rs, w * d.lls), sobre(vezes(zm, zr), soma(zm, zr)));
  const i = sobre(cx(vFase), z), ir = vezes(i, sobre(zm, soma(zm, zr))), pg = 3 * modulo(ir) ** 2 * (d.rr / (s || 1e-9)), ws = (2 * w) / d.polos;
  return { i: modulo(i), fp: i.re / modulo(i), torque: pg / ws, pMec: pg * (1 - s), pEnt: 3 * vFase * i.re, ws };
}
