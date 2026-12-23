// Controle contra as fórmulas de livro e contra o motor no tempo.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Analise, cx, menos, modulo, type Cx } from '../src/analise.ts';
import { ackermann, desempenho, degrauZ, discretizar, erros, estavelZ, fechar, lerPolos, lugar, margens, nyquist, pid, pidZ, polosCom, porEstados, projetoPid, routh, tustin, znOscilacao, znReacao, type Pid } from '../src/controle.ts';
import { deRaizes, fatorar, lerRacional, raizes, resposta, valer } from '../src/polinomio.ts';
import { TIPOS } from '../src/pecas.ts';
import { escreverProjeto, lerProjeto } from '../src/projeto.ts';
import { Simulacao } from '../src/simulacao.ts';
import { hexDe, montar, perto } from './util.ts';

const R = lerRacional, UM = R('1');
const iguais = (a: Cx[], b: Cx[], tol = 1e-6) => { assert.equal(a.length, b.length); const f = [...b]; for (const x of a) { const i = f.findIndex((y) => modulo(menos(x, y)) <= tol * Math.max(1, modulo(y))); assert.ok(i >= 0, JSON.stringify([a, b])); f.splice(i, 1); } };

test('2ª ordem: sobressinal, tempo de pico e acomodação batem com a fórmula', () => {
  for (const [z, w] of [[0.2, 1], [0.5, 1e4], [0.7, 30], [0.9, 2]]) {
    const { T } = fechar(UM, { num: [w * w], den: [1, 2 * z * w, 0] }, UM), d = desempenho(T), wd = w * Math.sqrt(1 - z * z);
    perto(d.sobressinal, 100 * Math.exp((-Math.PI * z) / Math.sqrt(1 - z * z)), 0.01); perto(d.tPico * wd, Math.PI, 0.02); perto(d.final, 1, 1e-12);
    if (z === 0.5) perto(d.acomodacao * w, 8.076, 0.02); // tabelado, ζ = 0,5 em 2 %
  }
  const p = desempenho(R('3/(2s+1)')); perto(p.final, 3, 1e-12); perto(p.subida, 2 * Math.log(9), 1e-2); perto(p.acomodacao, 2 * Math.log(50), 1e-2); assert.equal(p.sobressinal, 0);
});

test('Routh: trocas de sinal = polos à direita, inclusive nos casos especiais', () => {
  assert.deepEqual(routh([1, 6, 11, 6]).linhas.map((l) => l.v[0]), [1, 6, 10, 6]);
  assert.equal(routh([1, 1, 2, 24]).trocas, 2);
  assert.match(routh([1, 2, 2, 4, 11, 10]).linhas.map((l) => l.nota ?? '').join(), /ε/); assert.equal(routh([1, 2, 2, 4, 11, 10]).trocas, 2);
  const nula = routh([1, 2, 8, 12, 20, 16, 16]); assert.match(nula.linhas.map((l) => l.nota ?? '').join(), /derivada/); assert.equal(nula.trocas, 0);
  let x = 7; const r = () => (x = (x * 48271) % 2147483647) / 2147483647;
  for (let k = 0; k < 200; k++) { const p = Array.from({ length: 3 + Math.floor(r() * 5) }, (_, i) => (i ? 10 * r() - 1 : 1)); assert.equal(routh(p).trocas, raizes(p).filter((q) => q.re > 0).length, String(p)); }
});

test('margens e faixa de K', () => {
  // K/(s(s+1)(s+5)): limite em K = 30, ω = √5
  const m = margens(R('1/(s(s+1)(s+5))')); assert.equal(m.faixas.length, 1); assert.equal(m.faixas[0][0], 0); perto(m.faixas[0][1], 30, 1e-6); perto(m.ganho!.k, 30, 1e-6); perto(m.ganho!.w, Math.sqrt(5), 1e-6);
  // 1/(s(s+1)): cruza 1 em ω² = (√5 − 1)/2 e a margem de fase é 90 − arctg ω
  const a = margens(R('1/(s(s+1))')), w = Math.sqrt((Math.sqrt(5) - 1) / 2); perto(a.fase!.w, w, 1e-9); perto(a.fase!.graus, 90 - (Math.atan(w) * 180) / Math.PI, 1e-9); assert.equal(a.ganho, undefined);
  // Condicionalmente estável e planta instável: as faixas contra as raízes
  for (const t of ['(s+1)^2/s^3', '1/(s-1)', '(s+2)/(s(s-1))', '4(s+3)/((s-2)(s+8))', '1/((s+1)(s+2)(s+3))', '-1/(s+1)', '(1-s)/(s+1)^2', '10(s+0.1)/(s^2(s+1)(s+20))']) {
    const L = R(t), f = margens(L).faixas; for (const k of [0.01, 0.1, 0.45, 0.55, 0.9, 1.1, 1.9, 2.1, 5, 59, 61, 500]) assert.equal(f.some(([x, y]) => k > x && k < y), polosCom(L, k).every((p) => p.re < 0), `${t} com K = ${k}: ${JSON.stringify(f)}`);
  }
  perto(margens(R('1/(s-1)')).faixas[0][0], 1, 1e-6); assert.equal(margens(R('2/(s-1)')).ganho!.w, 0);
});

test('Nyquist: voltas contadas na curva = Z − P', () => {
  for (const t of ['60/((s+1)(s+2)(s+3))', '100/((s+1)(s+2)(s+3))', '2/(s-1)', '0,5/(s-1)', '20(s+2)/((s-1)(s+5))', '9/((s+1)^4)']) {
    const n = nyquist(R(t)); let volta = 0, a = Math.atan2(n.pontos[0].v.im, 1 + n.pontos[0].v.re);
    for (const { v } of n.pontos.slice(1)) { const b = Math.atan2(v.im, 1 + v.re); let d = b - a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; volta += d; a = b; }
    assert.ok(-Math.round(volta / Math.PI) === n.N, t); // meia curva vale metade; horário positivo
  }
});

test('lugar das raízes: ramos contínuos, assíntotas e ruptura', () => {
  const l = lugar(R('1/(s(s+1)(s+5))')); perto(l.assintotas.centro, -2, 1e-9); assert.deepEqual(l.assintotas.angulos, [60, 180, 300]);
  assert.equal(l.rupturas.length, 1); perto(l.rupturas[0].s, -2 + Math.sqrt(7 / 3), 1e-6);
  for (const t of ['1/(s(s+1)(s+5))', '(s+3)/(s(s+1))', '(s^2+2s+5)/(s(s+4)(s+10))', '1/(s+1)^4']) {
    const g = R(t), u = lugar(g); assert.ok(u.ks.length > 340, `${t}: ${u.ks.length}`);
    const passo = (k: number) => Math.max(...u.ramos.map((r) => modulo(menos(r[k], r[k - 1])) / (modulo(r[k]) + 1))); let pior = 0; for (let k = 1; k < u.ks.length; k++) pior = Math.max(pior, passo(k)); assert.ok(pior < 0.35, `${t}: salto de ${pior}`);
  }
  assert.deepEqual(lugar(R('-1/(s(s+2))')).assintotas.angulos, [0, 180]);
});

test('erros em regime contra a resposta à rampa', () => {
  const L = R('10(s+2)/(s(s+1)(s+5))'), e = erros(L); assert.equal(e.tipo, 1); perto(e.Kv, 4, 1e-12); assert.equal(e.degrau, 0); assert.equal(e.parabola, Infinity);
  // O erro à rampa em regime é a área do erro ao degrau.
  const { v } = resposta(fatorar(fechar(UM, L, UM).T), 'degrau'); let area = 0; for (let k = 0; k < 40000; k++) area += (1 - v((k + 0.5) * 1e-3)) * 1e-3; perto(area, e.rampa, 1e-4);
  assert.deepEqual([erros(R('4/(s+1)')).tipo, erros(R('4/(s+1)')).degrau], [0, 0.2]);
});

test('Ziegler-Nichols', () => {
  const o = znOscilacao(R('1/(s(s+1)(s+5))'), 'PID'); perto(o.Ku, 30, 1e-6); perto(o.Tu, (2 * Math.PI) / Math.sqrt(5), 1e-6); perto(o.pid.kp, 18, 1e-6); perto(o.pid.ki, 18 / (o.Tu / 2), 1e-6); perto(o.pid.kd, (18 * o.Tu) / 8, 1e-6);
  // 1/(s+1)²: inflexão em t = 1, y = 1 − 2/e, inclinação 1/e
  const c = znReacao(R('2/(s+1)^2'), 'PI'); perto(c.T, Math.E, 1e-3); perto(c.atraso, 1 - (1 - 2 / Math.E) * Math.E, 1e-3); perto(c.K, 2, 1e-9); perto(c.pid.kp, (0.9 * c.T) / 2 / c.atraso, 1e-9);
  assert.throws(() => znOscilacao(R('1/(s+1)'), 'P'), /não chega a oscilar/); assert.throws(() => znReacao(R('1/(s+1)'), 'P'), /curva de reação/);
});

test('espaço de estados: Ackermann põe os polos onde se pediu', () => {
  const G = R('10(s+4)/((s+1)(s-2)(s+5))'), alvo = deRaizes(lerPolos('-2±3j; -10')), obs = deRaizes(lerPolos('-20; −21; -22')), e = porEstados(G, alvo, obs);
  const car = (M: number[][]) => { // det(sI − M) em três pontos, por fora do código testado
    const d = (s: number) => { const A = M.map((l, i) => l.map((x, j) => (i === j ? s - x : -x))); return A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]); }; return d; };
  const em = (p: number[], s: number) => p.reduce((t, c) => t * s + c, 0), f = car(e.A.map((l, i) => l.map((x, j) => x - e.B[i][0] * e.K[j]))), o = car(e.A.map((l, i) => l.map((x, j) => x - e.L[i] * e.C[0][j])));
  for (const s of [0, 1.5, -7]) { perto(f(s), em(alvo, s), 1e-6); perto(o(s), em(obs, s), 1e-3); }
  perto(desempenho(e.T).final, 1, 1e-9); assert.deepEqual(ackermann([[0, 1], [0, 0]], [[0], [1]], [1, 4, 8]), [8, 4]);
  assert.throws(() => porEstados(R('(s+1)/((s+1)(s+2))'), [1, 3, 2], [1, 3, 2]), /cancelado/);
  iguais(lerPolos('1-2j; 1+2j; -.5'), [cx(1, -2), cx(1, 2), cx(-0.5)]); for (const t of ['', 'x', '1+2j', '2 3x']) assert.throws(() => lerPolos(t), /polo/i, t);
});

test('digital: segurador de ordem zero, Tustin e resposta nas amostras', () => {
  const z = discretizar(R('1/(s+1)'), 0.1); perto(z.num[0], 1 - Math.exp(-0.1), 1e-12); perto(z.den[1], -Math.exp(-0.1), 1e-12);
  const i = discretizar(R('1/s^2'), 0.2); perto(i.num[0], 0.02, 1e-12); perto(i.num[1], 0.02, 1e-12); iguais(raizes(i.den), [cx(1), cx(1)]);
  for (const t of ['10/(s^2+2s+10)', '1e9/((s+1000)(s+1e6))', '(s+3)/((s+1)(s+2)(s+5))']) { // sem controle, as amostras caem em cima da resposta contínua
    const G = R(t), Ts = t.includes('1e9') ? 2e-4 : 0.1, y = degrauZ(discretizar(G, Ts), 30), { v } = resposta(fatorar(G), 'degrau'); y.forEach((q, k) => perto(q, v(k * Ts), 1e-6 * Math.max(1, Math.abs(v(9)))));
  }
  const C = R('(s+2)/(s+20)'), q = tustin(C, 1e-3), w = 5, a = valer(C, cx(0, w)), b = valer(q, cx(Math.cos(w * 1e-3), Math.sin(w * 1e-3))); perto(modulo(menos(a, b)), 0, 1e-5);
  // Amostrar devagar derruba a margem: 1/(s+1) com K = 5 deixa de ser estável em T = ln(6/4)
  const est = (T: number) => { const g = discretizar(R('1/(s+1)'), T); return estavelZ(fechar(R('5'), g, UM).den); }; assert.ok(est(Math.log(1.5) - 1e-3)); assert.ok(!est(Math.log(1.5) + 1e-3));
  const p: Pid = { kp: 2, ki: 3, kd: 0.4, tf: 0.05 }, s = cx(0.3, 0.8), zz = cx(Math.exp(s.re * 1e-5) * Math.cos(s.im * 1e-5), Math.exp(s.re * 1e-5) * Math.sin(s.im * 1e-5)); perto(modulo(menos(valer(pid(p), s), valer(pidZ(p, 1e-5), zz))), 0, 1e-3);
});

/** Realimentação unitária desenhada com blocos: degrau, somador, C, G. */
const malha = (C: string, G: string, pecas = 'bloco') => montar([['fonte', { v: 1 }], ['soma'], ['bloco', { h: C }], [pecas, { h: G }], ['canal'], ['terra']], ['fonte1.+ soma1.1', 'soma1.y bloco1.u', 'bloco1.y bloco2.u', 'bloco2.y soma1.2', 'canal1.+ bloco2.y', 'canal1.− terra1.terra', 'fonte1.− terra1.terra']);
test('blocos na bancada: no tempo, no Bode e em H(s) dão a malha fechada', () => {
  for (const [C, G, t] of [['2 + 1/s', '10/((s+1)(s+5))', 1], ['50', '1/(s(s+1)(s+20))', 2], ['0,5+0,2s/(0,05s+1)', '(s+3)/(s^2+s+4)', 1.5], ['3', '2e6/((s+1000)(s+3000))', 1e-3]] as const) {
    const p = malha(C, G), { T } = fechar(R(C), R(G), UM), v = resposta(fatorar(T), 'degrau').v, s = new Simulacao(p); s.rodar(t); perto(s.tensao('bloco2', 'y'), v(t), 5e-3);
    const a = new Analise(p), j = a.ramos.findIndex((e) => e.peca === 'fonte1'), f = a.laplace(j, ...a.porta(p.pecas[4])), w = t < 0.1 ? 2000 : 2, H = a.ganho(j, ...a.porta(p.pecas[4]))(w / 2 / Math.PI); perto(modulo(menos(H, valer(T, cx(0, w)))), 0, 1e-6);
    iguais(f.polos.filter((q) => modulo(q)), raizes(T.den), 1e-4);
  }
  const g = montar([['fonte', { v: 3 }], ['ganho', { k: 4, lim: 'sim', min: -1, max: 5 }], ['resistor', { r: 100 }], ['terra']], ['fonte1.+ ganho1.u', 'ganho1.y resistor1.a', 'resistor1.b terra1.terra', 'fonte1.− terra1.terra']), s = new Simulacao(g); s.rodar(0.01); perto(s.tensao('ganho1', 'y'), 5, 1e-3); assert.equal(s.avisos.size, 0);
  assert.match(TIPOS.bloco.campos[0].texto!('s'), /zeros/); assert.match(TIPOS.bloco.campos[0].texto!('1/(s'), /./); assert.equal(TIPOS.bloco.campos[0].texto!('1/s'), '');
  const p = malha('1', '1/s'); assert.equal(lerProjeto(escreverProjeto(p)).pecas[2].v.h, '1'); p.pecas[2].v.h = 's^2'; assert.throws(() => lerProjeto(escreverProjeto(p)), /H\(s\)/);
});

test('PID no Uno controla o circuito como a conta digital previu', async () => {
  const G = R('2/((0,05s+1)(0,02s+1))'), p: Pid = { kp: 1, ki: 12, kd: 0.01, tf: 0.004 }, Ts = 2e-3, proj = projetoPid(G, p, Ts, 0.8), { T } = fechar(pidZ(p, Ts), discretizar(G, Ts), UM); assert.ok(estavelZ(T.den));
  const s = new Simulacao(proj, await hexDe(proj.codigo)), y = degrauZ(T, 401); s.rodar(0.79); perto(s.tensao('canal1', '+'), 1, 0.03);
  for (const dt of [0.03, 0.06, 0.1, 0.3]) { s.rodar(0.8 + dt); perto(s.tensao('canal1', '+'), 1 + y[Math.round(dt / Ts)], 0.06); }
  perto(s.tensao('canal2', '+'), 2, 0.03);
  assert.throws(() => projetoPid(R('1/(s^2+s+1)'), p, Ts, 1), /polos reais/); assert.throws(() => projetoPid(R('0,01/(s+1)'), p, Ts, 1), /ganho/);
});
