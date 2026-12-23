// Curva I-V: liga a peça a uma fonte e varre a tensão, como no traçador de curvas do laboratório.
import { Circuito } from './mna.ts';
import { TIPOS, type Peca } from './pecas.ts';
import { mostrarValor } from './valor.ts';

export const TEM_CURVA = new Set(['resistor', 'led', 'diodo', 'zener', 'npn', 'pnp', 'nmos', 'pmos']);
export const TRANSISTOR = new Set(['npn', 'pnp', 'nmos', 'pmos']);
const I_MAX = 0.05; // 50 mA: depois disso um diodo real pequeno já estaria no limite
const PASSOS = 400;

export function curvaIV(p: Pick<Peca, 'tipo' | 'v'>, vMin = -5, vMax = 5): { v: number; i: number }[] {
  const varrer = (ate: number) => {
    const nos = new Map([['a', 1], ['b', 0]]);
    let v = 0;
    const c = new Circuito(3, [
      { t: 'V', a: 1, b: 0, v: () => v },
      ...TIPOS[p.tipo].elementos(p.v, (n) => nos.get(n) ?? 2),
    ]);
    const r: { v: number; i: number }[] = [];
    for (let k = 0; k <= PASSOS; k++) {
      v = (ate * k) / PASSOS;
      c.passo(1e-3);
      const i = -c.els[0].i0;
      r.push({ v, i });
      if (p.tipo !== 'resistor' && Math.abs(i) > I_MAX) break;
    }
    return r;
  };
  return [...varrer(vMin).reverse(), ...varrer(vMax).slice(1)];
}

/** Família de saída do transistor: corrente por tensão, uma curva para cada IB ou VGS. PNP e canal P saem em módulo. */
export function familia(p: Pick<Peca, 'tipo' | 'v'>, vMax = 10): { nome: string; pts: { v: number; i: number }[] }[] {
  const bjt = p.tipo === 'npn' || p.tipo === 'pnp', s = p.tipo === 'npn' || p.tipo === 'nmos' ? 1 : -1;
  return [1, 2, 3, 4, 5].map((k) => {
    const x = bjt ? k * 1e-5 : Number(p.v.vth) + k / 2, nos: Record<string, number> = { C: 1, D: 1, B: 2, G: 2 };
    let v = 0;
    const c = new Circuito(3, [{ t: 'V', a: 1, b: 0, v: () => s * v }, bjt ? { t: 'I', a: 0, b: 2, i: s * x } : { t: 'V', a: 2, b: 0, v: () => s * x }, ...TIPOS[p.tipo].elementos(p.v, (n) => nos[n] ?? 0)]);
    const pts = [];
    for (let n = 0; n <= 100; n++) { v = vMax * (n / 100) ** 2; c.passo(1e-3); pts.push({ v, i: -s * c.els[0].i0 }); }
    return { nome: bjt ? `IB ${mostrarValor(x, 'A')}` : `VGS ${mostrarValor(x, 'V')}`, pts };
  });
}
