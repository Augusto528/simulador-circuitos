// Fasores, Bode, Thévenin e equações contra conta analítica e contra o motor no tempo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Analise, cx, grau, menos, modulo, resolverCx, soma, sobre, type Sistema } from '../src/analise.ts';
import { bode, faixaAutomatica } from '../src/bode.ts';
import type { Projeto } from '../src/projeto.ts';
import { Simulacao } from '../src/simulacao.ts';
import { montar, perto } from './util.ts';

const linha = (a: Analise, nome: string, f: number) => a.linhas(f).find((l) => l.nome === nome)!;
const lugar = (p: Projeto, xy: [number, number, number?][]) => { p.pecas.forEach((q, i) => { [q.x, q.y] = xy[i]; q.rot = xy[i][2] ?? 0; }); return p; };
const rel = (a: number, b: number, t = 1e-6) => perto(a, b, Math.abs(b) * t + 1e-12);

const rlc = (v = {}) => montar([['gerador', { amp: 1, f: 5033, ...v }], ['resistor', { r: 10 }], ['indutor', { l: 1e-3 }], ['capacitor', { c: 1e-6 }], ['canal']],
  ['gerador1.+ resistor1.a', 'resistor1.b indutor1.a', 'indutor1.b capacitor1.a', 'capacitor1.b gerador1.−', 'canal1.+ resistor1.a', 'canal1.− resistor1.b']);

test('Bode do RLC da seção 6: ressonância em 5,033 kHz, banda R/2πL', () => {
  const a = new Analise(rlc()), q = rlc().pecas[4], H = a.ganho(0, ...a.porta(q));
  const [de, ate] = faixaAutomatica(H), b = bode(H, de, ate);
  assert.ok(de >= 10 && de <= 1000 && ate >= 1e4 && ate <= 1e7, `${de} ${ate}`);
  const f0 = 1 / (2 * Math.PI * Math.sqrt(1e-9)), banda = 10 / (2 * Math.PI * 1e-3);
  rel(b.pico.f, f0, 1e-5); perto(b.pico.db, 0, 1e-6); perto(b.pico.fase, 0, 0.01);
  assert.equal(b.cortes.length, 2);
  rel(b.cortes[1] - b.cortes[0], banda, 1e-5); rel(Math.sqrt(b.cortes[0] * b.cortes[1]), f0, 1e-5);
  // Q = 1000: o pico cabe entre duas amostras e não pode sumir
  const p = rlc(); p.pecas[1].v.r = Math.sqrt(1e3) / 1000;
  const fino = new Analise(p), h2 = bode(fino.ganho(0, ...fino.porta(p.pecas[4])), 100, 1e6);
  perto(h2.pico.db, 0, 1e-3); rel(h2.pico.f / (h2.cortes[1] - h2.cortes[0]), 1000, 1e-2);
});

test('Bode do RC: -3 dB em 1/2πRC, -20 dB por década, fase até -90°', () => {
  const p = montar([['gerador'], ['resistor', { r: 1000 }], ['capacitor', { c: 1e-6 }], ['canal']],
    ['gerador1.+ resistor1.a', 'resistor1.b capacitor1.a', 'capacitor1.b gerador1.−', 'canal1.+ capacitor1.a']);
  const a = new Analise(p), H = a.ganho(0, ...a.porta(p.pecas[3])), b = bode(H, 1, 1e6);
  assert.equal(b.cortes.length, 1); rel(b.cortes[0], 1 / (2 * Math.PI * 1e-3), 1e-4);
  perto(20 * Math.log10(modulo(H(1e5)) / modulo(H(1e6))), 20, 1e-3); perto(b.pontos.at(-1)!.fase, -90, 0.02);
});

test('fasores batem com a conta e com o motor no tempo', () => {
  const p = montar([['gerador', { amp: 10, f: 60, fase: 30 }], ['resistor', { r: 100 }], ['indutor', { l: 0.2 }], ['wattimetro']],
    ['gerador1.+ wattimetro1.I+', 'wattimetro1.I− resistor1.a', 'resistor1.b indutor1.a', 'indutor1.b gerador1.−', 'wattimetro1.V+ gerador1.+', 'wattimetro1.V− gerador1.−']);
  const i = linha(new Analise(p), 'R1', 60).i!, x = 2 * Math.PI * 60 * 0.2;
  rel(modulo(i), 10 / Math.hypot(100, x)); perto(grau(i), 30 - (Math.atan2(x, 100) * 180) / Math.PI, 1e-6);
  const s = new Simulacao(p); s.rodar(0.5);
  rel(s.leitura('wattimetro1'), (modulo(i) ** 2 * 100) / 2, 5e-3);
  // CC separado da parte alternada
  p.pecas[0].v.dc = 5;
  assert.deepEqual(new Analise(p).frequencias(), [0, 60]);
  rel(linha(new Analise(p), 'R1', 0).i!.re, 0.05);
});

test('fundamental das ondas confere com a integral de Fourier', () => {
  for (const [onda, ciclo] of [['seno', 50], ['quadrada', 50], ['quadrada', 25], ['triangular', 50], ['serra', 50]] as const) {
    const p = montar([['gerador', { onda, ciclo, amp: 3, f: 1, fase: 20, dc: 0.5 }], ['resistor', { r: 1 }]], ['gerador1.+ resistor1.a', 'gerador1.− resistor1.b']);
    const e = new Analise(p).ramos[0], N = 20000;
    assert.ok(e.t === 'V');
    let re = 0, im = 0, m = 0;
    for (let k = 0; k < N; k++) { const t = (k + 0.5) / N, v = e.v(t); m += v / N; re += (2 * v * Math.sin(2 * Math.PI * t)) / N; im += (2 * v * Math.cos(2 * Math.PI * t)) / N; }
    perto(e.cc!, m, 1e-3); perto(e.ac!.amp * Math.cos(e.ac!.fase), re, 2e-3); perto(e.ac!.amp * Math.sin(e.ac!.fase), im, 2e-3);
  }
});

test('Thévenin: divisor, RC em frequência, diodo e porta sem caminho', () => {
  const p = montar([['fonte', { v: 12 }], ['resistor', { r: 6000 }], ['resistor', { r: 3000 }], ['resistor', { r: 4000 }], ['resistor', { r: 999 }]],
    ['fonte1.+ resistor1.a', 'resistor1.b resistor2.a', 'resistor2.b fonte1.−', 'resistor1.b resistor3.a', 'resistor3.b resistor4.a', 'resistor4.b fonte1.−']);
  const a = new Analise(p, 'resistor4'), t = a.thevenin(...a.porta(p.pecas[4]), 0);
  rel(t.v.re, 4); rel(t.z!.re, 6000); // 6k ∥ 3k + 4k
  const c = montar([['gerador', { amp: 1, f: 1000 }], ['resistor', { r: 1000 }], ['capacitor', { c: 1e-6 }], ['resistor']], ['gerador1.+ resistor1.a', 'resistor1.b capacitor1.a', 'capacitor1.b gerador1.−', 'resistor2.a capacitor1.a', 'resistor2.b capacitor1.b']);
  const b = new Analise(c, 'resistor2'), u = b.thevenin(...b.porta(c.pecas[3]), 1000), z = sobre(cx(1000), cx(1, 2 * Math.PI));
  rel(u.z!.re, z.re); rel(u.z!.im, z.im); rel(modulo(u.v), 1 / Math.hypot(1, 2 * Math.PI));
  const s = montar([['fonte'], ['resistor'], ['resistor']], ['fonte1.+ resistor1.a', 'resistor1.b resistor2.a']);
  const d = new Analise(s, 'resistor2');
  assert.equal(d.thevenin(...d.porta(s.pecas[2]), 0).z, null);
});

/** Resolve o sistema escrito nas equações sem usar o resto da análise. */
function confere(s: Sistema) {
  resolverCx(s.A!.map((l) => [...l]), [...s.z!]).forEach((x, k) => assert.ok(modulo(menos(x, s.valores[k])) < 1e-6 * modulo(s.valores[k]) + 1e-10, `${s.incognitas[k]}`));
}

test('nós e malhas: as duas formas e a conta dão a mesma resposta', () => {
  // Duas malhas: 10 V, 2 Ω, 4 Ω no meio, 6 Ω, 8 V
  const p = lugar(montar([['fonte', { v: 10 }], ['resistor', { r: 2 }], ['resistor', { r: 4 }], ['resistor', { r: 6 }], ['fonte', { v: 8 }]],
    ['fonte1.+ resistor1.a', 'resistor1.b resistor2.a', 'resistor2.b fonte1.−', 'resistor1.b resistor3.a', 'resistor3.b fonte2.+', 'fonte2.− resistor2.b']),
  [[-200, 0, 1], [-100, -100], [0, 0, 1], [100, -100], [200, 0, 1]]);
  const a = new Analise(p), m = a.malhas(0), n = a.nodais(0);
  assert.equal(m.valores.length, 2);
  // 6·I1 − 4·I2 = 10 e −4·I1 + 10·I2 = −8
  const I1 = (10 * 10 - 4 * 8) / 44, I2 = (6 * -8 + 4 * 10) / 44, achou = m.valores.map((v) => v.re).sort((x, y) => y - x);
  rel(achou[0], I1); rel(achou[1], I2);
  assert.ok(m.equacoes.some((q) => /= E1$/.test(q.texto) && q.texto.includes('R1·I') && /R2·\(I\d − I\d\)/.test(q.texto)), m.equacoes.map((q) => q.texto).join(' | '));
  assert.ok(m.equacoes.some((q) => q.numeros!.endsWith('= −8')), m.equacoes.map((q) => q.numeros).join(' | '));
  confere(m); confere(n);
  assert.ok(n.equacoes.some((q) => /\(V\d − V\d\)\/R1/.test(q.texto) && /V\d\/R2/.test(q.texto)));
});

test('ponte com reativos em 1 kHz: correntes de malha reconstroem as dos ramos', () => {
  const p = lugar(montar([['gerador', { amp: 5, f: 1000 }], ['resistor', { r: 100 }], ['capacitor', { c: 1e-6 }], ['indutor', { l: 0.01 }], ['resistor', { r: 330 }], ['resistor', { r: 50 }]],
    ['gerador1.+ resistor1.a', 'gerador1.+ capacitor1.a', 'resistor1.b indutor1.a', 'capacitor1.b resistor2.a', 'indutor1.b gerador1.−', 'resistor2.b gerador1.−', 'resistor3.a resistor1.b', 'resistor3.b capacitor1.b']),
  [[-300, 0, 1], [-100, -100, 1], [100, -100, 1], [-100, 100, 1], [100, 100, 1], [0, 0]]);
  const a = new Analise(p), m = a.malhas(1000), n = a.nodais(1000), s = a.fasores(1000);
  assert.equal(m.valores.length, 3);
  confere(m); confere(n);
  // Lei dos nós em todo nó
  for (let k = 1; k < s.v.length; k++) {
    const r = a.ramos.reduce((t, e, j) => (e.a === k ? soma(t, s.i[j]) : e.b === k ? menos(t, s.i[j]) : t), cx(0));
    assert.ok(modulo(r) < 1e-10);
  }
  // Corrente do gerador = corrente da única malha que passa por ele
  const q = m.equacoes.findIndex((e) => /: .*G1/.test(e.titulo)), iG = s.i[0];
  assert.equal(m.equacoes.filter((e) => /G1/.test(e.titulo)).length, 1);
  rel(modulo(m.valores[q]), modulo(iG), 1e-6);
});

test('LED: ponto de operação igual ao do motor no tempo, e malhas no ponto', () => {
  const p = montar([['fonte'], ['resistor', { r: 220 }], ['led']], ['fonte1.+ resistor1.a', 'resistor1.b led1.a', 'led1.b fonte1.−']);
  const a = new Analise(p), i = linha(a, 'R1', 0).i!.re, s = new Simulacao(p);
  s.rodar(0.01);
  rel(i, s.correnteAgora('led1'), 1e-6);
  rel(Math.abs(a.malhas(0).valores[0].re), i, 1e-5);
  assert.equal(a.nodais(0).A, undefined);
});

test('trifásica: 220 V de linha, neutro sem corrente no equilíbrio, sequência', () => {
  const p = montar([['trifasica'], ['resistor', { r: 10 }], ['resistor', { r: 10 }], ['resistor', { r: 10 }], ['amperimetro'], ['canal'], ['canal']],
    ['trifasica1.A resistor1.a', 'trifasica1.B resistor2.a', 'trifasica1.C resistor3.a', 'resistor1.b resistor2.b', 'resistor2.b resistor3.b', 'resistor3.b amperimetro1.+', 'amperimetro1.− trifasica1.N', 'canal1.+ trifasica1.A', 'canal1.− trifasica1.B']);
  const a = new Analise(p), ab = linha(a, 'CH1', 60).v;
  rel(modulo(ab) / Math.SQRT2, 220, 1e-9); perto(grau(ab), 30, 1e-9);
  perto(modulo(linha(a, 'A1', 60).i!), 0, 1e-9);
  p.pecas[3].v.r = 20; // desequilíbrio: In = Vc/10 − Vc/20
  rel(modulo(linha(new Analise(p), 'A1', 60).i!), (220 * Math.sqrt(2 / 3)) / 20, 1e-6);
  p.pecas[0].v.seq = 'acb';
  perto(grau(linha(new Analise(p), 'CH1', 60).v), -30, 1e-9);
  const s = new Simulacao(p); s.rodar(0.2);
  assert.ok(s.passoMax <= 1.7e-4);
});

test('parte solta e malha só de fontes avisam', () => {
  const p = montar([['fonte'], ['resistor'], ['fonte'], ['resistor']], ['fonte1.+ resistor1.a', 'resistor1.b fonte1.−', 'fonte2.+ resistor2.a', 'resistor2.b fonte2.−']);
  assert.throws(() => new Analise(p).nodais(0), /terra/);
  const c = montar([['fonte'], ['indutor']], ['fonte1.+ indutor1.a', 'indutor1.b fonte1.−']);
  assert.throws(() => new Analise(c).linhas(0), /solução única/);
});
