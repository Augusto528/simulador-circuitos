// Transistores e amplificador operacional: corrente e derivadas num ponto, para o Newton dos dois motores.
// Saída de `a` para `b`, controlada pela tensão de `c` para `d`.
type Quatro = { a: number; b: number; c: number; d: number };
export type Ativo = Quatro & (
  /** Bipolar: a coletor, b e d emissor, c base. pol −1 = PNP. */
  | { t: 'Q'; pol: 1 | -1; is: number; bf: number; br: number; va: number }
  /** MOSFET: a dreno, b e d fonte, c porta. pol −1 = canal P. */
  | { t: 'M'; pol: 1 | -1; vth: number; kn: number; lam: number }
  /** Amplificador: a saída, b referência, c entrada +, d entrada −. */
  | { t: 'A'; ganho: number; min: number; max: number; ro: number; gbw: number; sr: number; alim?: Alim }
);
/** Pinos de alimentação do amplificador. Os três elementos seguintes são o consumo parado (R de p a n) e a corrente da saída tirada de p e devolvida em n (I). */
export interface Alim { p: number; n: number; /** Quanto a saída fica longe de cada um. */ alto: number; baixo: number; iq: number; ro: number }

/** Onde o Newton está. No amplificador: −1 e 1 saturado, 0 linear, 2 parado na saída anterior. */
export interface Estado { vc: number; vo: number; reg: number }
/** Saída do amplificador neste passo: base + g·vc, entre lo e hi. */
export interface Trecho { base: number; g: number; lo: number; hi: number; y0: number }
/** i de a para b e j de c para d; gm = di/dvc, go = di/dvo, gi = dj/dvc, gr = dj/dvo. */
export interface Lin { i: number; j: number; gm: number; go: number; gi: number; gr: number }

export const VT = 0.02585;
const GMIN = 1e-12;
const preso = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
export const ehAtivo = (e: { t: string }): e is Ativo => e.t === 'Q' || e.t === 'M' || e.t === 'A';

/** Em repouso (sem h) vale o ganho contínuo; no tempo, um polo em gbw/ganho e a inclinação máxima. */
export function trecho(e: Ativo, y0 = 0, h = Infinity): Trecho {
  if (e.t !== 'A') return { base: 0, g: 0, lo: 0, hi: 0, y0: 0 };
  const w = e.gbw < Infinity && h < Infinity ? (2 * Math.PI * h * e.gbw) / e.ganho : Infinity, dv = h < Infinity ? e.sr * h : Infinity;
  const g = w < Infinity ? (e.ganho * w) / (1 + w) : e.ganho;
  // Desvio de 1 µV só no tempo: sem ele um oscilador ficaria parado no zero exato.
  return { base: (w < Infinity ? y0 / (1 + w) : 0) + (h < Infinity && e.gbw < Infinity ? g * 1e-6 : 0), g, lo: Math.max(e.min, Math.min(e.max, y0 - dv)), hi: Math.min(e.max, Math.max(e.min, y0 + dv)), y0: preso(y0, e.min, e.max) };
}

/** 0 linear, 1 e −1 encostado em V+ ou V−, 2 sem alimentação. */
export type Modo = 0 | 1 | -1 | 2;
/**
 * Leva a tensão dos pinos de alimentação aos limites da saída. Encostada, a saída é um resistor até o próprio pino, e a corrente
 * já sai dele; longe, a corrente vai para `ip` e `in`. Devolve o modo novo e onde a saída está, medida a partir de `b`.
 */
export function alimentar(e: Ativo & { t: 'A' }, modo: Modo, reg: number, y: number, vp: number, vn: number, vc: number, i: number): { modo: Modo; y: number; ip: number; in: number; r: number } {
  const { p, n, alto, baixo, iq, ro } = e.alim!, hi = vp - alto, lo = vn + baixo, u = e.ganho * vc, abs = modo === 1 ? hi : modo === -1 ? lo : y;
  const novo: Modo = hi <= lo ? 2 : modo === 1 ? (u > hi ? 1 : 0) : modo === -1 ? (u < lo ? -1 : 0) : modo === 0 && reg === 1 && y >= e.max - 1e-9 ? 1 : modo === 0 && reg === -1 && y <= e.min + 1e-9 ? -1 : 0;
  e.b = novo === 1 ? p : novo === -1 ? n : 0; e.ro = novo === 2 ? 1e9 : ro;
  [e.min, e.max] = novo === 1 ? [-alto, -alto] : novo === -1 ? [baixo, baixo] : novo === 2 ? [0, 0] : [lo, hi];
  return { modo: novo, y: novo ? e.max : abs, ip: novo ? 0 : Math.max(-i, 0), in: novo ? 0 : Math.max(i, 0), r: Math.max(vp - vn, 2) / iq };
}

export function saida(s: Estado, r: Trecho) { return s.reg === 2 ? r.y0 : s.reg === 1 ? r.hi : s.reg === -1 ? r.lo : r.base + r.g * s.vc; }

export function linear(e: Ativo, s: Estado, r: Trecho): Lin {
  if (e.t === 'A') return { i: (s.vo - saida(s, r)) / e.ro, j: 0, gm: s.reg ? 0 : -r.g / e.ro, go: 1 / e.ro, gi: 0, gr: 0 };
  const vc = e.pol * s.vc, vo = e.pol * s.vo;
  if (e.t === 'M') {
    // Com o dreno abaixo da fonte os dois trocam de papel.
    const troca = vo < 0, ds = Math.abs(vo), ov = (troca ? vc - vo : vc) - e.vth, m = 1 + e.lam * ds;
    let i = 0, f1 = 0, f2 = 0;
    if (ov > 0 && ds < ov) { const q = ov * ds - (ds * ds) / 2; i = e.kn * q * m; f1 = e.kn * ds * m; f2 = e.kn * ((ov - ds) * m + e.lam * q); }
    else if (ov > 0) { const q = (ov * ov) / 2; i = e.kn * q * m; f1 = e.kn * ov * m; f2 = e.kn * q * e.lam; }
    return { i: e.pol * (troca ? -i : i) + GMIN * s.vo, j: 0, gm: troca ? -f1 : f1, go: (troca ? f1 + f2 : f2) + GMIN, gi: 0, gr: 0 };
  }
  // Ebers-Moll na forma de transporte, com efeito Early.
  const bc = vc - vo, ef = Math.exp(vc / VT), er = Math.exp(bc / VT), m = 1 - bc / e.va;
  const icBe = (e.is * ef * m) / VT, icBc = (-e.is * er * m) / VT - (e.is * (ef - er)) / e.va - (e.is * er) / (e.br * VT) - GMIN;
  const ibBe = (e.is * ef) / (e.bf * VT) + GMIN, ibBc = (e.is * er) / (e.br * VT) + GMIN;
  return {
    i: e.pol * (e.is * (ef - er) * m - (e.is / e.br) * (er - 1) - GMIN * bc),
    j: e.pol * ((e.is / e.bf) * (ef - 1) + (e.is / e.br) * (er - 1) + GMIN * (vc + bc)),
    gm: icBe + icBc, go: -icBc, gi: ibBe + ibBc, gr: -ibBc,
  };
}

/** Próximo ponto do Newton a partir das tensões achadas; `ok` quando não mudou. */
export function avancar(e: Ativo, s: Estado, vc: number, vo: number, r: Trecho): { s: Estado; ok: boolean } {
  if (e.t === 'A') {
    const u = r.base + r.g * vc;
    let reg = s.reg === 2 ? Math.sign(u - r.y0) : u > r.hi ? 1 : u < r.lo ? -1 : 0;
    if (s.reg * reg === -1) reg = 0; // não pula a região linear, senão a realimentação negativa fica em pingue-pongue
    return { s: { vc, vo, reg }, ok: reg === s.reg };
  }
  const perto = (n: number, v: number) => Math.abs(n - v) <= 1e-7 + 1e-6 * Math.abs(n), ok = perto(vc, s.vc) && perto(vo, s.vo);
  if (e.t === 'M') return { s: { vc, vo, reg: 0 }, ok };
  const vcrit = VT * Math.log(VT / (Math.SQRT2 * e.is));
  const be = limitar(e.pol * vc, e.pol * s.vc, VT, vcrit), bc = limitar(e.pol * (vc - vo), e.pol * (s.vc - s.vo), VT, vcrit);
  return { s: { vc: e.pol * be, vo: e.pol * (be - bc), reg: 0 }, ok };
}

/** Evita que a exponencial da junção estoure entre duas voltas do Newton. */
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

export function regiao(e: Ativo, s: Estado): string {
  if (e.t === 'A') return s.reg ? 'saturado' : 'linear';
  const vc = e.pol * s.vc, vo = e.pol * s.vo;
  if (e.t === 'M') return vo < 0 ? 'dreno e fonte invertidos' : vc <= e.vth ? 'corte' : vo < vc - e.vth ? 'triodo' : 'saturação';
  const bc = vc - vo;
  return vc < 0.5 && bc < 0.5 ? 'corte' : vc < bc ? 'ativa reversa' : bc > 0.4 ? 'saturação' : 'ativa';
}
