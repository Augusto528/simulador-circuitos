// Eletrônica de potência e transformadores contra as fórmulas de livro.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Analise, modulo } from '../src/analise.ts';
import { Simulacao } from '../src/simulacao.ts';
import { montar, perto } from './util.ts';
import type { Projeto } from '../src/projeto.ts';

/** Média, eficaz e pico de f entre t0 e t1. */
const medida = (p: Projeto, t0: number, t1: number, f: (s: Simulacao) => number, n = 4000) => { const s = new Simulacao(p); s.rodar(t0); let m = 0, q = 0, pico = 0; for (let i = 1; i <= n; i++) { s.rodar(t0 + ((t1 - t0) * i) / n); const x = f(s); m += x / n; q += x * x / n; pico = Math.max(pico, Math.abs(x)); } return { m, rms: Math.sqrt(q), pico, s }; };
const V = (a: string, b: string) => (s: Simulacao) => { const [p, q] = a.split('.'), [r, t] = b.split('.'); return s.tensao(p, q) - s.tensao(r, t); };
const T = 1 / 60, r = (x: number) => (x * Math.PI) / 180;

test('transformador: relação, impedância refletida e modelo real nos fasores e no tempo', () => {
  const p = (v = {}, carga = 8) => montar([['gerador', { amp: 100, f: 60 }], ['trafo', { v1: 100, v2: 20, ...v }], ['resistor', { r: carga }], ['amperimetro'], ['terra']], ['gerador1.+ amperimetro1.+', 'amperimetro1.− trafo1.P1', 'gerador1.− trafo1.P2', 'trafo1.S1 resistor1.a', 'trafo1.S2 resistor1.b', 'gerador1.− terra1.terra']);
  const l = new Analise(p()).linhas(60), i = (n: string, ls = l) => modulo(ls.find((k) => k.nome === n)!.i!), v = (n: string, ls = l) => modulo(ls.find((k) => k.nome === n)!.v);
  perto(v('R1'), 20, 0.01); perto(i('A1'), 100 / (25 * 8), 1e-3); // 8 Ω vistos como 200 Ω
  // Real, contra o circuito equivalente resolvido à mão com complexos
  const w = 120 * Math.PI, m = new Analise(p({ modelo: 'real' })).linhas(60); type C = [number, number];
  const mul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], div = (a: C, b: C): C => { const d = b[0] ** 2 + b[1] ** 2; return mul(a, [b[0] / d, -b[1] / d]); }, som = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]], par = (a: C, b: C) => div(mul(a, b), som(a, b));
  const z2: C = [25 * 8.02, 25 * w * 5e-5], zm = par(par([2000, 0], [0, w * 2]), z2), z = som([2, w * 5e-3], zm), i1 = div([100, 0], z), vs = mul(div(mul(i1, zm), z2), [5 * 8, 0]);
  perto(i('A1', m), Math.hypot(...i1), 1e-4); perto(v('R1', m), Math.hypot(...vs), 1e-3);
  const t = medida(p({ modelo: 'real' }), 2, 2 + T, V('resistor1.a', 'resistor1.b')); perto(t.rms, Math.hypot(...vs) / Math.SQRT2, 0.02);
  // Tap: as duas metades em série somam
  const tap = new Analise(montar([['gerador', { amp: 100 }], ['trafoTap', { v1: 100, v2: 10 }], ['resistor', { r: 10 }], ['terra']], ['gerador1.+ trafoTap1.P1', 'gerador1.− trafoTap1.P2', 'trafoTap1.S1 resistor1.a', 'trafoTap1.S2 resistor1.b', 'gerador1.− terra1.terra'])).linhas(60); perto(v('R1', tap), 20, 0.02);
});

test('indutores acoplados: L de cada lado e tensão induzida', () => {
  const p = (carga: number) => new Analise(montar([['gerador', { amp: 1, f: 1000 }], ['acoplados', { l1: 1e-3, l2: 4e-3, k: 0.9, r: 1e-4 }], ['resistor', { r: carga }], ['amperimetro'], ['terra']], ['gerador1.+ amperimetro1.+', 'amperimetro1.− acoplados1.P1', 'gerador1.− acoplados1.P2', 'acoplados1.S1 resistor1.a', 'acoplados1.S2 resistor1.b', 'gerador1.− terra1.terra'])).linhas(1000), w = 2000 * Math.PI;
  perto(modulo(p(1e8).find((k) => k.nome === 'A1')!.i!), 1 / (w * 1e-3), 1e-4); perto(modulo(p(1e8).find((k) => k.nome === 'R1')!.v), 0.9 * 2, 1e-3); // M/L1 = k·√(L2/L1)
  perto(modulo(p(1e-3).find((k) => k.nome === 'A1')!.i!), 1 / (w * 1e-3 * 0.19), 2e-2); // secundário em curto: L1(1 − k²)
});

const VM = 180, ponte = (el: string, alfa: number, carga: [string, Record<string, number>][], fios: string[]) => montar([['gerador', { amp: VM, f: 60 }], [el, alfa >= 0 ? { modo: 'angulo', alfa, ini: 0 } : {}], [el, alfa >= 0 ? { modo: 'angulo', alfa, ini: 180 } : {}], [el, alfa >= 0 ? { modo: 'angulo', alfa, ini: 180 } : {}], [el, alfa >= 0 ? { modo: 'angulo', alfa, ini: 0 } : {}], ...carga],
  [`gerador1.+ ${el}1.A`, `gerador1.− ${el}2.A`, `${el}1.K ${el}2.K`, `${el}3.K gerador1.+`, `${el}4.K gerador1.−`, `${el}3.A ${el}4.A`, `${el}3.A terra1.terra`, ...fios].map((f) => (el === 'diodo' ? f.replaceAll('.A', '.a').replaceAll('.K', '.b') : f)));
const RL: [string, Record<string, number>][] = [['resistor', { r: 10 }], ['indutor', { l: 0.3 }], ['terra', {}]], fRL = (k: string) => [`${k} resistor1.a`, 'resistor1.b indutor1.a', 'indutor1.b terra1.terra'];

test('tensão média dos retificadores monofásicos bate com a conta', () => {
  const d = medida(ponte('diodo', -1, [['resistor', { r: 10 }], ['terra', {}]], ['diodo1.K resistor1.a', 'resistor1.b terra1.terra']), T, 2 * T, V('resistor1.a', 'resistor1.b')); perto(d.m, (2 * VM) / Math.PI - 1.7, 0.5);
  // Meia onda controlada com carga R: Vm(1 + cos α)/2π
  for (const a of [30, 90, 135]) { const m = medida(montar([['gerador', { amp: VM }], ['scr', { modo: 'angulo', alfa: a }], ['resistor', { r: 10 }], ['terra']], ['gerador1.+ scr1.A', 'scr1.K resistor1.a', 'resistor1.b gerador1.−', 'gerador1.− terra1.terra']), T, 2 * T, V('resistor1.a', 'resistor1.b')); perto(m.m, (VM * (1 + Math.cos(r(a)))) / 2 / Math.PI, 0.9); }
  // Ponte controlada com corrente contínua: 2Vm·cos α/π, menos dois tiristores
  for (const a of [0, 30, 60]) { const m = medida(ponte('scr', a, RL, fRL('scr1.K')), 0.3, 0.3 + T, V('scr1.K', 'terra1.terra')); perto(m.m, ((2 * VM) / Math.PI) * Math.cos(r(a)) - 2.3, 1.2); }
});

test('disparo pela porta: trava, e apaga quando a corrente cai', () => {
  const p = montar([['fonte', { v: 12 }], ['chave'], ['resistor', { r: 1000 }], ['scr'], ['resistor', { r: 100 }], ['chave'], ['terra']], ['fonte1.+ chave1.a', 'chave1.b resistor1.a', 'resistor1.b scr1.G', 'fonte1.+ chave2.a', 'chave2.b resistor2.a', 'resistor2.b scr1.A', 'scr1.K fonte1.−', 'fonte1.− terra1.terra']), s = new Simulacao(p), liga = (id: string, on: number) => { p.pecas.find((q) => q.id === id)!.v.on = on; s.atualizar(id); s.rodar(s.circ.t + 0.01); return s.tensao('scr1', 'A'); };
  assert.ok(liga('chave2', 1) > 11.9); assert.ok(liga('chave1', 1) < 1.3); assert.ok(liga('chave1', 0) < 1.3); liga('chave2', 0); assert.ok(liga('chave2', 1) > 11.9);
});

test('TRIAC em controle de fase: valor eficaz na carga', () => {
  for (const a of [45, 90]) { const m = medida(montar([['gerador', { amp: VM }], ['triac', { modo: 'angulo', alfa: a }], ['resistor', { r: 20 }], ['terra']], ['gerador1.+ triac1.MT2', 'triac1.MT1 resistor1.a', 'resistor1.b gerador1.−', 'gerador1.− terra1.terra']), T, 2 * T, V('resistor1.a', 'resistor1.b')); perto(m.rms, (VM / Math.SQRT2) * Math.sqrt(1 - r(a) / Math.PI + Math.sin(2 * r(a)) / 2 / Math.PI), 1.8); perto(m.m, 0, 0.6); }
});

test('ponte trifásica: 1,35·VL com diodos e vezes cos α com tiristores', () => {
  const seis = (el: string, alfa: number) => montar([['trifasica', { u: 220 }], ...[30, 150, 270, 210, 330, 90].map((ini): [string, Record<string, number | string>] => [el, el === 'scr' ? { modo: 'angulo', alfa, ini } : {}]), ['resistor', { r: 10 }], ['indutor', { l: 0.05 }], ['terra']],
    [...['A', 'B', 'C'].flatMap((f, i) => [`trifasica1.${f} ${el}${i + 1}.A`, `${el}${i + 4}.K trifasica1.${f}`, `${el}${i + 1}.K resistor1.a`, `${el}${i + 4}.A terra1.terra`]), 'resistor1.b indutor1.a', 'indutor1.b terra1.terra'].map((f) => (el === 'diodo' ? f.replace(/(diodo\d)\.A/, '$1.a').replace(/(diodo\d)\.K/, '$1.b') : f)));
  const ideal = (3 * Math.SQRT2 * 220) / Math.PI;
  perto(medida(seis('diodo', 0), 0.1, 0.1 + T, V('resistor1.a', 'terra1.terra')).m, ideal - 1.8, 1.5);
  for (const a of [0, 30, 60]) perto(medida(seis('scr', a), 0.1, 0.1 + T, V('resistor1.a', 'terra1.terra')).m, ideal * Math.cos(r(a)) - 2.5, 3);
});

test('wattímetro: potência aparente e fator de potência com onda distorcida', () => {
  const p = (modo: string) => montar([['gerador', { amp: VM }], ['wattimetro', { modo }], ['triac', { modo: 'angulo', alfa: 90 }], ['resistor', { r: 20 }], ['terra']], ['gerador1.+ wattimetro1.I+', 'wattimetro1.I+ wattimetro1.V+', 'wattimetro1.V− gerador1.−', 'wattimetro1.I− triac1.MT2', 'triac1.MT1 resistor1.a', 'resistor1.b gerador1.−', 'gerador1.− terra1.terra']), ler = (modo: string) => { const s = new Simulacao(p(modo)); s.rodar(0.25); return s.leitura('wattimetro1'); };
  perto(ler('fp'), Math.SQRT1_2, 0.01); perto(ler('s'), (VM / Math.SQRT2) * (VM / 20 / Math.SQRT2) * Math.SQRT1_2, 15); perto(ler('p'), VM ** 2 / 20 / 4, 15);
});
