// Transistores, amp-op, relé e motor contra conta analítica.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Analise, grau, modulo } from '../src/analise.ts';
import { linear, trecho, type Ativo } from '../src/ativos.ts';
import { familia } from '../src/curva.ts';
import { Simulacao } from '../src/simulacao.ts';
import { montar, perto } from './util.ts';

const VT = 0.02585, IS = 1e-14;
const rel = (a: number, b: number, tol: number) => perto(a, b, Math.abs(b) * tol);

test('derivadas dos transistores batem com a diferença finita nas quatro polaridades e em todas as regiões', () => {
  const nos = { a: 0, b: 0, c: 0, d: 0 };
  for (const pol of [1, -1] as const) for (const e of [{ ...nos, t: 'Q', pol, is: IS, bf: 200, br: 1, va: 100 }, { ...nos, t: 'M', pol, vth: 2, kn: 0.2, lam: 0.01 }] as Ativo[])
    for (const [vc, vo] of e.t === 'Q' ? [[0.65, 5], [0.7, 0.1], [0.2, 3], [0.1, -0.55]] : [[3, 5], [5, 1], [1, 5], [3, -2]]) {
      const f = (c: number, o: number) => linear(e, { vc: pol * c, vo: pol * o, reg: 0 }, trecho(e)), l = f(vc, vo), d = 1e-6;
      const [c1, c0, o1, o0] = [f(vc + d, vo), f(vc - d, vo), f(vc, vo + d), f(vc, vo - d)];
      for (const [k, x] of [[l.gm, (c1.i - c0.i) / 2 / d], [l.go, (o1.i - o0.i) / 2 / d], [l.gi, (c1.j - c0.j) / 2 / d], [l.gr, (o1.j - o0.j) / 2 / d]]) perto(k, pol * x, 1e-8 + 1e-5 * Math.abs(k));
    }
});

/** Emissor comum com divisor na base e emissor desviado. Referência por bisseção em VBE e VCE, sem usar o motor. */
const emissorComum = (tipo: 'npn' | 'pnp') => {
  const s = tipo === 'npn' ? 1 : -1;
  return montar([['fonte', { v: 12 * s }], ['resistor', { r: 47e3 }], ['resistor', { r: 10e3 }], ['resistor', { r: 2200 }], ['resistor', { r: 1000 }], [tipo],
    ['gerador', { amp: 1e-3, f: 1000 }], ['capacitor', { c: 1e-5 }], ['capacitor', { c: 1e-3 }], ['canal'], ['terra']],
  ['fonte1.+ resistor1.a', `resistor1.b ${tipo}1.B`, `${tipo}1.B resistor2.a`, 'fonte1.+ resistor3.a', `resistor3.b ${tipo}1.C`, `${tipo}1.E resistor4.a`, 'resistor2.b fonte1.−', 'resistor4.b fonte1.−',
    'gerador1.+ capacitor1.a', `capacitor1.b ${tipo}1.B`, 'gerador1.− fonte1.−', `${tipo}1.E capacitor2.a`, 'capacitor2.b fonte1.−', `canal1.+ ${tipo}1.C`, 'terra1.terra fonte1.−']);
};
function referencia() {
  const zero = (f: (x: number) => number, a: number, b: number) => { for (let k = 0; k < 100; k++) { const m = (a + b) / 2; if (f(m) > 0) b = m; else a = m; } return (a + b) / 2; };
  const vth = (12 * 10) / 57, rth = 470e3 / 57;
  const vceDe = (be: number) => zero((ce) => { const ib = (IS / 200) * (Math.exp(be / VT) - 1), ic = IS * Math.exp(be / VT) * (1 - (be - ce) / 100); return ce - (12 - 2200 * ic - 1000 * (ic + ib)); }, 0.3, 12);
  const icDe = (be: number) => IS * Math.exp(be / VT) * (1 - (be - vceDe(be)) / 100);
  const be = zero((x) => { const ib = (IS / 200) * (Math.exp(x / VT) - 1); return x + rth * ib + 1000 * (icDe(x) + ib) - vth; }, 0.4, 0.72);
  return { be, ce: vceDe(be), ic: icDe(be) };
}

test('emissor comum: ponto de operação e ganho −gm·(Rc ∥ ro), NPN e PNP, na análise e no tempo', () => {
  const R = referencia(), gm = R.ic / VT, ro = 100 * (1 - (R.be - R.ce) / 100) / R.ic, ganho = gm / (1 / 2200 + 1 / ro);
  for (const tipo of ['npn', 'pnp'] as const) {
    const p = emissorComum(tipo), s = tipo === 'npn' ? 1 : -1, a = new Analise(p), q = a.pequenos()[0];
    assert.equal(q.regiao, 'ativa');
    const l = a.linhas(0), n = tipo === 'npn' ? 'QN1' : 'QP1', ce = l.find((k) => k.nome === `${n} C–E`)!, be = l.find((k) => k.nome === `${n} B–E`)!;
    perto(ce.v.re, s * R.ce, 1e-6); rel(ce.i!.re, s * R.ic, 1e-6); perto(be.v.re, s * R.be, 1e-7); rel(be.i!.re, s * (IS / 200) * Math.exp(R.be / VT), 1e-4);
    const g = a.ganho(a.ramos.findIndex((e) => e.peca === 'gerador1'), ...a.porta(p.pecas.find((k) => k.tipo === 'canal')!))(1000);
    rel(modulo(g), ganho, 1e-3); perto(Math.abs(grau(g)), 180, 1);
    // Soma das correntes nos nós, pelas equações mostradas, reproduz os fasores.
    const eq = a.nodais(1000);
    eq.A!.forEach((lin, k) => { let re = 0, im = 0; lin.forEach((c, m) => { const v = eq.valores[m]; re += c.re * v.re - c.im * v.im; im += c.re * v.im + c.im * v.re; }); perto(re, eq.z![k].re, 1e-9); perto(im, eq.z![k].im, 1e-9); });
    assert.ok(eq.equacoes.some((k) => k.texto.includes(`gm(${n})`)));
  }
  const p = emissorComum('npn'), s = new Simulacao(p); s.rodar(1);
  perto(s.tensao('npn1', 'C') - s.tensao('npn1', 'E'), R.ce, 0.3);
  let hi = -99, lo = 99; for (let k = 0; k < 200; k++) { s.rodar(1 + k * 1e-5); const v = s.tensao('npn1', 'C'); hi = Math.max(hi, v); lo = Math.min(lo, v); }
  rel((hi - lo) / 2e-3, ganho, 0.01);
});

test('BJT como chave satura; malhas avisam', () => {
  const p = montar([['fonte'], ['resistor', { r: 1000 }], ['resistor', { r: 10e3 }], ['npn', { beta: 100, va: 1e9 }]], ['fonte1.+ resistor1.a', 'resistor1.b npn1.C', 'fonte1.+ resistor2.a', 'resistor2.b npn1.B', 'npn1.E fonte1.−']);
  const s = new Simulacao(p); s.rodar(0.01);
  const ce = s.tensao('npn1', 'C'), be = s.tensao('npn1', 'B'), ic = (5 - ce) / 1000, ib = (5 - be) / 1e4;
  // Vce(sat) de Ebers-Moll com βR = 1.
  perto(ce, VT * Math.log((1 + (ic / ib + 1)) / (1 - ic / ib / 100)), 1e-4);
  const a = new Analise(p); assert.equal(a.pequenos()[0].regiao, 'saturação'); assert.throws(() => a.malhas(0), /lei dos nós/);
});

test('MOSFET: saturação e triodo pela equação quadrática, canal P espelhado, fonte comum', () => {
  for (const s of [1, -1]) for (const [rd, regiao] of [[10, 'saturação'], [1000, 'triodo']] as const) {
    const t = s > 0 ? 'nmos' : 'pmos', k = 0.2, ov = 1;
    const p = montar([['fonte', { v: 12 * s }], ['resistor', { r: rd }], ['fonte', { v: 3 * s }], [t, { vth: 2, k, lam: 0 }]], ['fonte1.+ resistor1.a', `resistor1.b ${t}1.D`, `fonte2.+ ${t}1.G`, `${t}1.S fonte1.−`, 'fonte2.− fonte1.−']);
    const sim = new Simulacao(p); sim.rodar(0.001);
    // Triodo: k(ov·v − v²/2) = (12 − v)/Rd.
    const b = ov + 1 / (k * rd), v = regiao === 'triodo' ? b - Math.sqrt(b * b - (2 * 12) / (k * rd)) : 12 - (rd * k * ov * ov) / 2;
    perto(sim.tensao(`${t}1`, 'D'), s * v, 1e-5);
    const a = new Analise(p); assert.equal(a.pequenos()[0].regiao, regiao); perto(a.linhas(0).find((l) => l.nome.endsWith('D–S'))!.v.re, s * v, 1e-6);
  }
});

const ampop = (v: Record<string, number | string>, ger: Record<string, number | string>, naoInv = false) => montar([['gerador', ger], ['resistor', { r: 1e3 }], ['resistor', { r: 10e3 }], ['ampop', v], ['canal'], ['terra']],
  ['gerador1.− terra1.terra', 'resistor1.b ampop1.−', 'ampop1.− resistor2.a', 'resistor2.b ampop1.saída', 'canal1.+ ampop1.saída', ...(naoInv ? ['gerador1.+ ampop1.+', 'resistor1.a terra1.terra'] : ['gerador1.+ resistor1.a', 'ampop1.+ terra1.terra'])]);

test('amp-op: inversor −10, não inversor 11, banda GBW/11, saturação e slew rate', () => {
  for (const naoInv of [false, true]) {
    const p = ampop({ modelo: 'LM741' }, { amp: 0.5, f: 1000 }, naoInv), a = new Analise(p), H = a.ganho(0, ...a.porta(p.pecas[4])), g = naoInv ? 11 : -10;
    rel(H(10).re, g, 1e-3); rel(modulo(H(1e6 / 11)), Math.abs(g) / Math.SQRT2, 5e-3);
    const s = new Simulacao(p); s.rodar(0.01025); perto(s.tensao('ampop1', 'saída'), g * 0.5, 0.03);
    const n = a.nodais(1000); assert.ok(n.equacoes.some((k) => k.texto.includes('A(U1)')));
  }
  const sat = new Simulacao(ampop({ modelo: 'LM741' }, { amp: 3, f: 100 })); sat.rodar(0.0025); perto(sat.tensao('ampop1', 'saída'), -14, 0.2); sat.rodar(0.0075); perto(sat.tensao('ampop1', 'saída'), 14, 0.2);
  const cc = new Analise(montar([['fonte', { v: 3 }], ['resistor', { r: 1e3 }], ['resistor', { r: 10e3 }], ['ampop']], ['fonte1.+ resistor1.a', 'resistor1.b ampop1.−', 'ampop1.− resistor2.a', 'resistor2.b ampop1.saída', 'ampop1.+ fonte1.−']));
  assert.equal(cc.pequenos()[0].regiao, 'saturado'); assert.match(cc.nodais(0).equacoes.map((e) => e.texto).join(), /Vsat\(U1\)/);
  // Degrau de 1 V no seguidor: 0,5 V/µs.
  const p = montar([['gerador', { onda: 'quadrada', amp: 5, f: 1000 }], ['ampop'], ['terra'], ['canal']], ['gerador1.+ ampop1.+', 'gerador1.− terra1.terra', 'ampop1.saída ampop1.−', 'canal1.+ ampop1.saída']);
  p.osc = { base: 2e-6, vdiv: 0, doInicio: true, gatilho: 0, borda: 1 };
  const s = new Simulacao(p); s.rodar(0.499e-3); const v0 = s.tensao('ampop1', 'saída'); perto(v0, 5, 1e-3); s.rodar(0.51e-3); perto(v0 - s.tensao('ampop1', 'saída'), 5, 0.6);
});

test('realimentação positiva: Schmitt troca em ±k·Vsat e o oscilador de relaxação tem o período da fórmula', () => {
  const p = montar([['gerador', { onda: 'triangular', amp: 10, f: 10 }], ['resistor', { r: 10e3 }], ['resistor', { r: 10e3 }], ['ampop', { modelo: 'Ideal', vp: 10, vn: -10 }], ['terra']],
    ['gerador1.+ ampop1.−', 'gerador1.− terra1.terra', 'ampop1.saída resistor1.a', 'resistor1.b ampop1.+', 'ampop1.+ resistor2.a', 'resistor2.b terra1.terra']);
  const s = new Simulacao(p), trocas: number[] = []; let antes = 0;
  for (let t = 0; t < 0.3; t += 5e-5) { s.rodar(t); const v = Math.sign(s.tensao('ampop1', 'saída')); if (antes && v !== antes) trocas.push(s.tensao('gerador1', '+')); antes = v; }
  assert.ok(trocas.length >= 4); trocas.forEach((v) => perto(Math.abs(v), 5, 0.05));
  for (const modelo of ['LM741', 'TL072', 'Ideal']) {
    const o = montar([['resistor', { r: 10e3 }], ['resistor', { r: 10e3 }], ['resistor', { r: 10e3 }], ['capacitor', { c: 1e-7 }], ['ampop', { modelo }], ['terra']],
      ['ampop1.saída resistor1.a', 'resistor1.b ampop1.+', 'ampop1.+ resistor2.a', 'resistor2.b terra1.terra', 'ampop1.saída resistor3.a', 'resistor3.b ampop1.−', 'ampop1.− capacitor1.a', 'capacitor1.b terra1.terra']);
    if (modelo === 'Ideal') o.pecas[3].v.c = 1.0001e-7;
    const r = new Simulacao(o), sobe: number[] = []; let ant = 0;
    for (let t = 0; t < 0.03; t += 1e-5) { r.rodar(t); const v = r.tensao('ampop1', 'saída'); if (ant < 0 && v > 0) sobe.push(t); if (v) ant = v; }
    if (modelo === 'Ideal') continue; // sem desvio, o ideal pode ficar parado no zero
    rel((sobe.at(-1)! - sobe[1]) / (sobe.length - 2), 2 * 1e-3 * Math.log(3), 0.04);
  }
});

test('relé: atraca, comuta NA e NF, solta com histerese; sem diodo, avisa o pico', () => {
  const p = montar([['fonte', { v: 0 }], ['rele'], ['resistor', { r: 100 }], ['resistor', { r: 100 }], ['fonte', { v: 10 }]], ['fonte1.+ rele1.A1', 'rele1.A2 fonte1.−', 'fonte2.+ rele1.COM', 'rele1.NA resistor1.a', 'rele1.NF resistor2.a', 'resistor1.b fonte1.−', 'resistor2.b fonte1.−', 'fonte2.− fonte1.−']);
  const s = new Simulacao(p), em = (v: number) => { p.pecas[0].v.v = v; s.atualizar('fonte1'); s.rodar(s.circ.t + 0.02); return s.ligado('rele1'); };
  assert.deepEqual([0, 3, 4, 2, 0.5, 3].map(em), [false, false, true, true, false, false]);
  perto(s.tensao('rele1', 'NF'), 10, 0.01); perto(s.tensao('rele1', 'NA'), 0, 0.01);
  p.pecas[0].v.v = 5; const a = new Analise(p); perto(a.linhas(0).find((l) => l.nome === 'R1')!.v.re, 10, 0.01);
  const chave = (diodo: boolean) => montar([['fonte'], ['rele'], ['npn'], ['resistor', { r: 1000 }], ['gerador', { onda: 'quadrada', amp: 5, f: 20 }], ...(diodo ? [['diodo'] as [string]] : [])],
    ['fonte1.+ rele1.A1', 'rele1.A2 npn1.C', 'npn1.E fonte1.−', 'gerador1.+ resistor1.a', 'resistor1.b npn1.B', 'gerador1.− fonte1.−', ...(diodo ? ['diodo1.a npn1.C', 'diodo1.b fonte1.+'] : [])]);
  for (const d of [true, false]) { const k = new Simulacao(chave(d)); k.rodar(0.024); assert.ok(k.ligado('rele1')); k.rodar(0.049); assert.ok(!k.ligado('rele1')); assert.equal(k.avisos.size, d ? 0 : 1); }
});

test('motor: velocidade final, corrente e constante de tempo mecânica', () => {
  const [K, R, J, B, V] = [0.01, 4, 1e-6, 2e-6, 6], p = montar([['fonte', { v: V }], ['motor']], ['fonte1.+ motor1.+', 'motor1.− fonte1.−']), s = new Simulacao(p);
  const w = () => (s.tensao('motor1', '#e') - s.tensao('motor1', '−')) / K, final = (K * V) / (K * K + R * B), tau = (J * R) / (K * K + R * B);
  s.rodar(tau); const w1 = w(); s.rodar(0.6); rel(w(), final, 1e-4); rel(s.correnteAgora('motor1'), (B * final) / K, 1e-3);
  rel(w1, final * (1 - Math.exp(-1)), 0.02); // a conta despreza L/R = 0,5 ms diante de 37 ms
});

test('LM35 depende da alimentação', () => {
  for (const [v, sai] of [[5, 0.3], [0, 0]]) { const p = montar([['fonte', { v }], ['lm35', { temp: 30 }]], ['fonte1.+ lm351.VS', 'lm351.GND fonte1.−']); const s = new Simulacao(p); s.rodar(0.001); perto(s.tensao('lm351', 'OUT'), sai, 1e-4); perto(new Analise(p).linhas(0).find((l) => l.nome === 'LM1 saída')!.v.re, sai, 1e-4); }
});

test('curvas de saída: IC = β·IB·(1 + (VCE − VBE)/VA) e ID quadrática, P em módulo', () => {
  for (const t of ['npn', 'pnp']) { const c = familia({ tipo: t, v: { beta: 200, va: 100 } })[2], k = c.pts.at(-1)!, be = VT * Math.log((200 * 3e-5) / IS); assert.equal(c.nome, 'IB 30 µA'); rel(k.i, 200 * 3e-5 * (1 + (k.v - be) / 100), 1e-3); }
  for (const t of ['nmos', 'pmos']) rel(familia({ tipo: t, v: { vth: 2, k: 0.2, lam: 0 } })[1].pts.at(-1)!.i, 0.1, 1e-4);
});
