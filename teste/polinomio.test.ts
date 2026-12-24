import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Analise, cx, menos, modulo, sobre, vezes, type Cx } from '../src/analise.ts';
import { EXEMPLOS } from '../src/exemplos.ts';
import { avaliar, deRaizes, escreverPol, fatorar, lerRacional, raizes, resposta, type Fatores } from '../src/polinomio.ts';
import { Simulacao } from '../src/simulacao.ts';
import { montar, perto } from './util.ts';

const iguais = (a: Cx[], b: Cx[], tol = 1e-6) => { assert.equal(a.length, b.length, JSON.stringify([a, b])); const f = [...b]; for (const x of a) { const i = f.findIndex((y) => modulo(menos(x, y)) <= tol * Math.max(modulo(y), 1e-9)); assert.ok(i >= 0, `${JSON.stringify(x)} não está em ${JSON.stringify(f)}`); f.splice(i, 1); } };
const em = (f: Fatores, s: Cx) => f.zeros.reduce((r, z) => vezes(r, menos(s, z)), f.polos.reduce((r, p) => sobre(r, menos(s, p)), cx(f.ganho)));
const H = (p: ReturnType<typeof montar>, tipo = 'canal') => { const a = new Analise(p), g = p.pecas.find((q) => q.tipo === 'gerador' || q.tipo === 'fonte')!, c = p.pecas.find((q) => q.tipo === tipo)!; const j = a.ramos.findIndex((e) => e.peca === g.id); return { f: a.laplace(j, ...a.porta(c)), h: a.ganho(j, ...a.porta(c)) }; };

test('raízes: espalhadas por décadas, complexas e repetidas', () => {
  for (const rs of [[cx(-1), cx(-1e3), cx(-1e6), cx(-1e9)], [cx(-1, 2), cx(-1, -2), cx(-3), cx(0), cx(0)], [cx(-5), cx(-5), cx(-5), cx(-1)], [cx(0, 1e4), cx(0, -1e4), cx(-1e-1), cx(2)], [cx(0.5, 0.5), cx(0.5, -0.5), cx(-0.9), cx(0.2)]]) iguais(raizes(deRaizes(rs)), rs, 1e-5);
  assert.deepEqual(raizes([3]), []); iguais(raizes([1, -1e8, 1]), [cx(1e-8), cx(1e8)], 1e-12);
});

test('expressão digitada', () => {
  const v = (t: string, z?: string) => { const h = lerRacional(t, z); return sobre(avaliar(h.num, cx(2)), avaliar(h.den, cx(2))).re; };
  perto(v('10/(s^2+2s+10)'), 10 / 18, 1e-12); perto(v('5(s+1)/(s(s+2))'), 15 / 8, 1e-12); perto(v('1/2s'), 1 / 4, 1e-12); perto(v('1/(1+1e-3s)'), 1 / 1.002, 1e-12); perto(v('2 + 3/s'), 3.5, 1e-12); perto(v('-0,5s²'), -2, 1e-12); perto(v('(1+z^-1)/2', 'z'), 0.75, 1e-12); perto(v('H(s) = 1/(s+1)^2'), 1 / 9, 1e-12);
  for (const t of ['', '1/', '(s+1', 's+1)', '1/0', 's^2,5', 'x+1', 's^20']) assert.throws(() => lerRacional(t), t);
  assert.equal(escreverPol([1, -2, 0, 10]), 's^{3} − 2 s^{2} + 10'); assert.equal(escreverPol([0.5, 1]), '0,5 s + 1');
});

test('circuitos: polos e zeros contra a teoria', () => {
  const rc = H(montar([['gerador'], ['resistor', { r: 1000 }], ['capacitor', { c: 1e-6 }], ['canal']], ['gerador1.+ resistor1.a', 'resistor1.b capacitor1.a', 'capacitor1.b gerador1.−', 'canal1.+ capacitor1.a', 'canal1.− capacitor1.b'])).f;
  iguais(rc.polos, [cx(-1000)]); assert.equal(rc.zeros.length, 0); perto(rc.ganho, 1000, 1e-3);
  // RLC série com saída no resistor: s·R/L ÷ (s² + s·R/L + 1/LC)
  const rlc = H(EXEMPLOS.map((e) => e.projeto()).find((p) => p.nome === 'Filtro RLC')!).f, w = Math.sqrt(1e9 - 25e6);
  iguais(rlc.polos, [cx(-5000, w), cx(-5000, -w)]); assert.equal(rlc.zeros.length, 1); assert.ok(modulo(rlc.zeros[0]) < 1e-3); perto(rlc.ganho, 1e4, 1e-2);
  // Rejeita-faixa: LC em paralelo com a saída, zeros em ±j/√LC
  const rej = H(montar([['gerador'], ['resistor', { r: 100 }], ['indutor', { l: 1e-3 }], ['capacitor', { c: 1e-6 }], ['canal']], ['gerador1.+ resistor1.a', 'resistor1.b indutor1.a', 'indutor1.b capacitor1.a', 'capacitor1.b gerador1.−', 'canal1.+ resistor1.b', 'canal1.− gerador1.−'])).f;
  iguais(rej.zeros, [cx(0, 31622.7766), cx(0, -31622.7766)]);
});

test('todos os exemplos: os fatores dão o mesmo que os fasores', () => {
  let n = 0;
  for (const e of EXEMPLOS) {
    const p = e.projeto(); if (!p.pecas.some((q) => q.tipo === 'canal') || !p.pecas.some((q) => q.tipo === 'gerador') || p.pecas.some((q) => q.tipo === 'm8086')) continue;
    const { f, h } = H(p); n++;
    for (const w of [10, 1e3, 1e4, 1e5]) { const x = em(f, cx(0, 2 * Math.PI * w)), y = h(w); assert.ok(modulo(menos(x, y)) <= 1e-5 * modulo(y) + 1e-9, `${p.nome} em ${w} Hz: ${JSON.stringify([x, y])}`); }
  }
  assert.ok(n >= 4, String(n));
});

test('resposta ao degrau: fórmula, polo repetido e motor no tempo', () => {
  const h = (t: string) => resposta(fatorar(lerRacional(t)), 'degrau').v;
  for (const t of [0.1, 0.5, 1, 3]) { perto(h('1/(s+1)')(t), 1 - Math.exp(-t), 1e-12); perto(h('1/(s+1)^2')(t), 1 - (1 + t) * Math.exp(-t), 1e-4); perto(h('1/s')(t), t, 1e-3); perto(h('s/(s+1)')(t), Math.exp(-t), 1e-12); }
  perto(resposta(fatorar(lerRacional('s/(s+1)')), 'impulso').direto, 1, 1e-12); assert.throws(() => resposta(fatorar(lerRacional('s^2')), 'impulso'));
  const p = montar([['fonte', { v: 1 }], ['resistor', { r: 100 }], ['indutor', { l: 0.01 }], ['capacitor', { c: 1e-6 }], ['canal']], ['fonte1.+ resistor1.a', 'resistor1.b indutor1.a', 'indutor1.b capacitor1.a', 'capacitor1.b fonte1.−', 'canal1.+ capacitor1.a', 'canal1.− capacitor1.b']);
  const d = resposta(H(p).f, 'degrau').v, s = new Simulacao(p);
  for (const t of [1e-4, 3.6e-4, 8e-4]) { s.rodar(t); perto(s.tensao('canal1', '+'), d(t), 3e-3); }
});
test('polinômio: número que estoura vira aviso, e não gráfico sem fim', () => {
  for (const t of ['1e999', '1/(s+1e999)', '(1e60 s)^3', '1/(1e-90 s)^2']) assert.throws(() => lerRacional(t), /grande ou pequeno demais|divisão por zero/, t);
});
