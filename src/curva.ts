// Curva I-V: liga a peça a uma fonte e varre a tensão, como no traçador de curvas do laboratório.
import { Circuito } from './mna.ts';
import { TIPOS, type Peca } from './pecas.ts';

export const TEM_CURVA = new Set(['resistor', 'led', 'diodo', 'zener']);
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
