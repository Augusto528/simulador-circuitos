// Números complexos, usados na análise e nas máquinas trifásicas.
export interface Cx { re: number; im: number }
export const cx = (re: number, im = 0): Cx => ({ re, im });
export const soma = (a: Cx, b: Cx) => cx(a.re + b.re, a.im + b.im);
export const menos = (a: Cx, b: Cx) => cx(a.re - b.re, a.im - b.im);
export const vezes = (a: Cx, b: Cx) => cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
export const sobre = (a: Cx, b: Cx) => { const d = b.re * b.re + b.im * b.im; return cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d); };
export const modulo = (a: Cx) => Math.hypot(a.re, a.im);
export const grau = (a: Cx) => (Math.atan2(a.im, a.re) * 180) / Math.PI;
export const polar = (m: number, rad: number) => cx(m * Math.cos(rad), m * Math.sin(rad));
