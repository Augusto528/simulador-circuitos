// Cada número das lições é refeito por outro caminho: o motor no tempo, a análise por equações ou a CPU emulada.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { menos, polar, sobre, soma } from '../src/complexo.ts';
import { bessel } from '../src/espectro.ts';
import { campoDe, eixoBobina, entradaLinha, fresnel, laplace, meio } from '../src/ferramentasOndas.ts';
import { erroBit } from '../src/ferramentasSinal.ts';
import { Analise, cx, grau, modulo } from '../src/analise.ts';
import { bode as varrer } from '../src/bode.ts';
import { espectro, fft, harmonicas } from '../src/espectro.ts';
import { analogico, circuitoLC, emFir, emS, fir, iir, type Pedido } from '../src/filtros.ts';
import { lerFuncao, minimizar, produtos } from '../src/booleana.ts';
import { ackermann, desempenho, discretizar, erros, estavelZ, fechar, lugar, margens, nyquist, pid, polosCom, routh, znOscilacao } from '../src/controle.ts';
import { lerRacional as R, raizes, valer } from '../src/polinomio.ts';
import { corrigir, escrever, lerResposta } from '../src/corrigir.ts';
import { EMENTAS } from '../src/ementas.ts';
import { EXEMPLOS } from '../src/exemplos.ts';
import { LICOES, type Licao } from '../src/licoes.ts';
import { montar as montarAsm } from '../src/montador.ts';
import { dadosInducao, TIPOS } from '../src/pecas.ts';
import { regime } from '../src/maquina.ts';
import { falta, fluxoCA, fluxoCC, ybarra, type Barra, type Ramal, type TipoFalta } from '../src/rede.ts';
import { calcular, FERRAMENTAS } from '../src/ferramentas.ts';
import { lerProjeto, type Projeto } from '../src/projeto.ts';
import { Simulacao } from '../src/simulacao.ts';
import { Uno } from '../src/uno.ts';
import { firmware, hexDe, montar } from './util.ts';

const licao = (cod: string, id: string) => LICOES[cod].find((l) => l.id === id)!;
const projetoDe = (l: Licao) => { assert.ok('projeto' in l.pratica); return l.pratica.projeto(); };
/** Prática da lição com valores trocados: { 'resistor1.r': 100 }. */
function pratica(cod: string, id: string, v: Record<string, number | string> = {}): Projeto {
  const p = projetoDe(licao(cod, id));
  for (const [k, x] of Object.entries(v)) { const [q, c] = k.split('.'); p.pecas.find((m) => m.id === q)!.v[c] = x; }
  return p;
}
const corrida = (p: Projeto, t: number, hex?: string) => { const s = new Simulacao(p, hex); s.rodar(t); s.medir(); return s; };
const ler = (p: Projeto, t: number, m: string, hex?: string) => corrida(p, t, hex).leitura(m);
const vCanal = (s: Simulacao, c = 'canal1') => s.tensao(c, '+') - s.tensao(c, '−');
const bode = (p: Projeto, f: number) => { const a = new Analise(p), g = p.pecas.find((q) => q.tipo === 'gerador')!, c = p.pecas.find((q) => q.tipo === 'canal')!; return modulo(a.ganho(a.ramos.findIndex((e) => e.peca === g.id), ...a.porta(c))(f)); };
const busca = (f: (x: number) => number, a: number, b: number) => { const s = Math.sign(f(a)); for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (Math.sign(f(m)) === s) a = m; else b = m; } return a; };
const divisorV = (e: number, r1: number, r2: number, r3 = 1e12) => ler(montar([['fonte', { v: e }], ['resistor', { r: r1 }], ['resistor', { r: r2 }], ['resistor', { r: r3 }], ['voltimetro']], ['fonte1.+ resistor1.a', 'resistor1.b resistor2.a', 'resistor2.b fonte1.−', 'resistor3.a resistor2.a', 'resistor3.b resistor2.b', 'voltimetro1.+ resistor2.a', 'voltimetro1.− resistor2.b']), 0.01, 'voltimetro1');
const ac = (cod: string, id: string, v = {}) => { const a = new Analise(pratica(cod, id, v)); return (nome: string) => a.linhas(60).find((l) => l.nome === nome)!; };
const RL = { R: 30, X: 40 };
const cargaRL = () => montar([['gerador', { amp: 220 * Math.SQRT2, f: 60 }], ['resistor', { r: RL.R }], ['indutor', { l: RL.X / (120 * Math.PI) }], ['wattimetro'], ['amperimetro', { modo: 'rms' }], ['capacitor', { c: 40 * 4.4 ** 2 / (2 * Math.PI * 60 * 220 ** 2) }], ['chave']],
  ['gerador1.+ amperimetro1.+', 'amperimetro1.− wattimetro1.I+', 'wattimetro1.I+ wattimetro1.V+', 'wattimetro1.I− resistor1.a', 'resistor1.b indutor1.a', 'indutor1.b gerador1.−', 'wattimetro1.V− gerador1.−', 'chave1.a resistor1.a', 'chave1.b capacitor1.a', 'capacitor1.b gerador1.−']);
const C1 = 'ELE15934', C2 = 'ELE15940', LAB = 'ELE15924', DIG = 'ELE15935', EMB = 'ELE15942', ELT = 'ELE15943';
const divide = (n: number) => { let q = 1; for (let i = 0; i < n; i++) q *= 2; return q; };
const al = async (codigo: string) => { const r = montarAsm(codigo); assert.ok(r.ok, JSON.stringify(r)); const p = montar([['m8086']], []); const s = new Simulacao(p, r.prog); s.rodar(0.01); return s.kit!; };
/** Emissor comum com 1 mA fixo no emissor: isola gm e rπ da polarização. */
const ec = (rc: number, va: number) => { const p = montar([['fonte', { v: 12 }], ['resistor', { r: rc }], ['npn', { beta: 200, va }], ['corrente', { i: 1e-3 }], ['capacitor', { c: 1 }], ['gerador', { amp: 1e-3, f: 1000, dc: 2 }], ['canal']],
  ['fonte1.+ resistor1.a', 'resistor1.b npn1.C', 'npn1.B gerador1.+', 'npn1.E corrente1.entra', 'corrente1.sai fonte1.−', 'capacitor1.a npn1.E', 'capacitor1.b fonte1.−', 'gerador1.− fonte1.−', 'canal1.+ npn1.C', 'canal1.− fonte1.−', 'terra1.terra fonte1.−'].filter((f) => !f.startsWith('terra'))); return p; };

const SIS = 'ELE15947', FIL = 'ELE15954';
/** Harmônicas de um canal da prática, já em regime. */
const harm = (id: string, v: Record<string, number | string>, c = 0) => { const p = pratica(SIS, id, v); return harmonicas(corrida(p, 0.12).registro!, c, 0.06, 0.12)!; };
const polosDe = (cod: string, id: string, v: Record<string, number | string> = {}) => { const p = pratica(cod, id, v), a = new Analise(p); return a.laplace(a.ramos.findIndex((e) => e.peca === 'gerador1'), ...a.porta(p.pecas.find((q) => q.id === 'canal1')!)); };
const ped = (m: Partial<Pedido>): Pedido => ({ faixa: 'baixas', n: 3, ond: 0, f1: 1000, f2: 2000, fs: 1000, ...m }), aten = (p: Pedido, f: number) => -20 * Math.log10(modulo(emS(analogico(p), cx(0, 2 * Math.PI * f))));
const menorOrdem = (ond: number) => [1, 2, 3, 4, 5, 6, 7].find((n) => aten(ped({ n, ond }), 3000) >= 40)!;
/** Frequência mais baixa que dá as mesmas amostras. */
const vista = (f: number, fs: number) => { for (let g = 0; g <= fs / 2; g++) if (Array.from({ length: 50 }, (_, n) => Math.abs(Math.cos((2 * Math.PI * f * n) / fs) - Math.cos((2 * Math.PI * g * n) / fs))).every((d) => d < 1e-9)) return g; return NaN; };
/** Raia da FFT em que cai um tom. */
const raia = (f: number, fs: number, n: number) => { const re = Float64Array.from({ length: n }, (_, i) => Math.cos((2 * Math.PI * f * i) / fs)), im = new Float64Array(n); fft(re, im); const m = Array.from(re.subarray(0, n / 2), (x, k) => Math.hypot(x, im[k])), k = m.indexOf(Math.max(...m)); return m.every((x, i) => i === k || x < 1e-6 * m[k]) ? k : -1; };
const pulso = (t: number) => { const s = corrida(pratica(SIS, 'convolucao'), 0.0201); return s.registro!.valorEm(0, t)!; };

// Controle: a bancada de blocos no tempo ou as raízes, contra a conta de cada lição.
const DIN = 'ELE15951', REA = 'ELE15956', UM = R('1'), saidaEm = (cod: string, id: string, t: number, v = {}) => vCanal(corrida(pratica(cod, id, v), t));
/** Pico e instante do pico da saída, passo a passo. */
const picoDe = (cod: string, id: string, T: number) => { const s = new Simulacao(pratica(cod, id)); let m = 0, tm = 0; for (let t = 0; t < T; t += 2e-3) { s.rodar(t); const v = vCanal(s); if (v > m) { m = v; tm = t; } } return { m, tm }; };
const zetaDe = (g: string, k = 1) => { const p = polosCom(R(g), k)[0]; return -p.re / modulo(p); };
const L10 = R('10/(s(s+5))'), avanco = R('(s+2)/(s+18)');
const CONFERE_CONTROLE: Record<string, () => number | Promise<number>> = {
  [`${DIN}/modelo/0`]: () => saidaEm(DIN, 'modelo', 0.6),
  [`${DIN}/modelo/1`]: () => { const f = saidaEm(DIN, 'modelo', 0.6), s = new Simulacao(pratica(DIN, 'modelo')); let t = 0; while (vCanal(s) < f * (1 - Math.exp(-1))) s.rodar(t += 1e-4); return t - 1e-3; }, // o atraso elétrico L/R é 1 ms
  [`${DIN}/blocos/0`]: () => saidaEm(DIN, 'blocos', 0.9),
  [`${DIN}/blocos/1`]: () => { const i = fechar(UM, R('5'), R('0,2')).T; return valer(fechar(R('10'), i, UM).T, cx(0)).re; },
  [`${DIN}/primeira/0`]: () => { const s = corrida(montar([['fonte', { v: 1 }], ['bloco', { h: '3/(0,5s+1)' }], ['terra']], ['fonte1.+ bloco1.u', 'fonte1.− terra1.terra']), 1); return s.tensao('bloco1', 'y'); },
  [`${DIN}/primeira/1`]: () => -1 / raizes(fechar(R('5'), R('1/(0,5s+1)'), UM).den)[0].re,
  [`${DIN}/primeira/2`]: () => saidaEm(DIN, 'primeira', 0.9),
  [`${DIN}/segunda/0`]: () => zetaDe('25/(s(s+4))'),
  [`${DIN}/segunda/1`]: () => 100 * (picoDe(DIN, 'segunda', 1.2).m - 1),
  [`${DIN}/segunda/2`]: () => picoDe(DIN, 'segunda', 1.2).tm,
  [`${DIN}/segunda/3`]: () => busca((k) => zetaDe('25/(s(s+4))', k) - 0.7, 0.2, 2),
  [`${DIN}/erro/0`]: () => 1 - saidaEm(DIN, 'erro', 0.9),
  [`${DIN}/erro/1`]: () => erros(R('8(s+2)/(s(s+4))')).rampa,
  [`${DIN}/erro/2`]: () => 100 * (saidaEm(DIN, 'erro', 0.9, { 'bloco2.h': '1,1/(0,5s+1)' }) / saidaEm(DIN, 'erro', 0.9) - 1),
  [`${DIN}/routh/0`]: () => busca((k) => Math.max(...polosCom(R('1/(s(s+1)(s+5))'), k).map((p) => p.re)), 1, 100),
  [`${DIN}/routh/1`]: () => Math.max(...polosCom(R('1/(s(s+1)(s+5))'), 30).map((p) => p.im)),
  [`${DIN}/routh/2`]: () => { assert.equal(routh([1, 1, 2, 24]).trocas, 2); return raizes([1, 1, 2, 24]).filter((p) => p.re > 0).length; },
  [`${DIN}/pid/0`]: () => busca((kp) => 0.1 * Math.log(9) - desempenho(fechar(pid({ kp, ki: kp / 0.5, kd: 0, tf: 0 }), R('2/(0,5s+1)'), UM).T).subida, 1, 6),
  [`${DIN}/pid/1`]: () => { const s = saidaEm(DIN, 'pid', 0.1), c = pratica(DIN, 'pid').pecas.find((q) => q.id === 'bloco1')!; assert.ok(Math.abs(s - (1 - Math.exp(-1))) < 2e-3); return valer(R(`(${c.v.h})*s`), cx(1e-9)).re; },
  [`${DIN}/pid/2`]: () => { const z = znOscilacao(R('1/(s(s+1)(s+5))'), 'PID').pid; return z.kp / z.ki; },
  [`${REA}/lugar/0`]: () => { const p = polosCom(R('1/(s(s+4)(s+8))'), 1e9); return p.reduce((t, q) => t + q.re, 0) / 3; },
  [`${REA}/lugar/1`]: () => { const g = R('1/(s(s+4)(s+8))'), k = busca((x) => Number(polosCom(g, x).some((p) => p.im)) - 0.5, 1, 100), s = lugar(g).rupturas; assert.equal(s.length, 1); assert.ok(Math.abs(s[0].k - k) < 1e-3); return s[0].s; },
  [`${REA}/lugar/2`]: () => { assert.ok(Math.abs(picoDe(REA, 'lugar', 1.5).m - 1.163) < 3e-3); return busca((k) => zetaDe('1/(s(s+4))', k) - 0.5, 5, 100); },
  [`${REA}/nyquist/0`]: () => Math.max(...polosCom(R('1/(s+1)^3'), 8).map((p) => p.im)),
  [`${REA}/nyquist/1`]: () => margens(R('1/(s+1)^3')).ganho!.k,
  [`${REA}/nyquist/2`]: () => { assert.equal(nyquist(R('2/(s-1)')).P, 1); return polosCom(R('2/(s-1)'), 1).filter((p) => p.re > 0).length; },
  [`${REA}/margens/0`]: () => busca((w) => modulo(valer(L10, cx(0, w))) - 1, 0.1, 10),
  [`${REA}/margens/1`]: () => margens(L10).fase!.graus,
  [`${REA}/margens/2`]: () => margens(L10).fase!.atraso,
  [`${REA}/compensador/0`]: () => Math.max(...Array.from({ length: 2000 }, (_, i) => { const v = valer(avanco, cx(0, i / 100)); return (Math.atan2(v.im, v.re) * 180) / Math.PI; })),
  [`${REA}/compensador/1`]: () => { const m = margens(R(String(pratica(REA, 'compensador').pecas.find((q) => q.id === 'bloco1')!.v.h) + '/s^2')); assert.ok(Math.abs(m.fase!.w - 6) < 1e-6 && Math.abs(m.fase!.graus - 53.13) < 0.01); return 36 / modulo(valer(avanco, cx(0, 6))); },
  [`${REA}/compensador/2`]: () => erros(R('(s+0,5)/((s+0,05)s)')).Kv / erros(R('1/s')).Kv,
  [`${REA}/digital/0`]: () => raizes(discretizar(R('1/(s+10)'), 0.05).den)[0].re,
  [`${REA}/digital/1`]: () => busca((T) => Number(estavelZ(fechar(R('5'), discretizar(R('1/(s+1)'), T), UM).den)) - 0.5, 0.1, 1),
  [`${REA}/digital/2`]: () => { const c = pratica(REA, 'digital').codigo, n = (k: string) => Number(new RegExp(`${k} = ([\\d.]+)`).exec(c)![1]); return n('Ki') * n('PERIODO') * 1e-6; },
  [`${REA}/estados/0`]: () => ackermann([[0, 1], [0, 0]], [[0], [1]], [1, 5.6, 16])[1],
  [`${REA}/estados/1`]: () => { assert.ok(Math.abs(picoDe(REA, 'estados', 1.8).m - 1 - Math.exp((-0.7 * Math.PI) / Math.sqrt(0.51))) < 2e-3); return ackermann([[0, 1], [0, 0]], [[0], [1]], [1, 5.6, 16])[0]; },
  [`${REA}/estados/2`]: () => ackermann([[0, 0], [1, 0]], [[1], [0]], [1, 20, 100])[1],
};
// Potência: tensões 100 vezes maiores deixam desprezível a queda dos diodos e tiristores, e o resultado volta dividido.
const CEE = 'ELE15946', POT = 'ELE15960', EL2 = 'ELE15949', T60 = 1 / 60, MU0 = 4e-7 * Math.PI;
const medida = (p: Projeto, t0: number, t1: number, f: (s: Simulacao) => number = vCanal, n = 4000) => {
  const s = new Simulacao(p); s.rodar(t0); let m = 0, q = 0, max = -Infinity, min = Infinity;
  for (let i = 1; i <= n; i++) { s.rodar(t0 + ((t1 - t0) * i) / n); const x = f(s); m += x / n; q += (x * x) / n; max = Math.max(max, x); min = Math.min(min, x); }
  return { m, rms: Math.sqrt(q), max, min };
};
const v2 = (a: string, b: string) => (s: Simulacao) => { const [p, q] = a.split('.'), [r, t] = b.split('.'); return s.tensao(p, q) - s.tensao(r, t); };
const todos = (el: string, n: number, alfa: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${el}${i + 1}.alfa`, alfa]));
const mono = (alfa: number) => medida(pratica(POT, 'scr-mono', { 'gerador1.amp': 12700 * Math.SQRT2, 'indutor1.l': 1, ...todos('scr', 4, alfa) }), 0.8, 0.8 + T60).m / 100;
const tri = (alfa: number) => medida(pratica(POT, 'scr-tri', { 'trifasica1.u': 22000, ...todos('scr', 6, alfa) }), 0.1, 0.1 + T60).m / 100;
const dimmer = (alfa: number) => medida(pratica(POT, 'gradador', { 'gerador1.amp': 12700 * Math.SQRT2, 'triac1.alfa': alfa }), T60, 2 * T60).rms / 100;
/** Tensão média do canal de um conversor CC-CC, com ×10 na tensão e na impedância. */
const conv = (id: string, ciclo: number, vi: number, z: Record<string, number>, t: number, f = vCanal) => { const r = medida(pratica(POT, id, { 'fonte1.v': vi * 100, 'gerador1.ciclo': ciclo, ...z }), t, t + 4e-4, f, 400); return { m: r.m / 100, pp: (r.max - r.min) / 100 }; };
const entreferro = (n: number, i: number, g: number, a: number) => { const phi = corrida(montar([['fonte', { v: n * i }], ['resistor', { r: g / (MU0 * a) }], ['amperimetro'], ['terra']], ['fonte1.+ resistor1.a', 'resistor1.b amperimetro1.+', 'amperimetro1.− fonte1.−', 'terra1.terra fonte1.−']), 1e-3).leitura('amperimetro1'); return { phi, b: phi / a, l: (n * phi) / i }; };
const trafoAC = (carga: number) => { const l = new Analise(pratica(CEE, 'trafo-ideal', { 'gerador1.amp': 127 * Math.SQRT2, 'resistor1.r': carga })).linhas(60), a = l.find((k) => k.nome === 'A1')!; return modulo(a.i!) / Math.SQRT2; };
const potClasseB = () => { // seguidor ideal no lugar dos transistores: cada fonte entrega meia senoide
  let po = 0, pf = 0; const n = 1e5; for (let i = 0; i < n; i++) { const v = 10 * Math.sin((2 * Math.PI * i) / n), c = v / 8; po += (v * c) / n; pf += (12 * Math.abs(c)) / n; } return { po, pf };
};
const CONFERE_POTENCIA: Record<string, () => number | Promise<number>> = {
  [`${CEE}/magneticos/0`]: () => entreferro(100, 2, 1e-3, 4e-4).l,
  [`${CEE}/magneticos/1`]: () => entreferro(100, 2, 1e-3, 4e-4).b,
  [`${CEE}/magneticos/2`]: () => { const B = entreferro(100, 2, 1e-3, 4e-4).b; return (B * B) / (2 * MU0) * 4e-7; }, // densidade de energia vezes volume do entreferro
  [`${CEE}/trafo-ideal/0`]: () => trafoAC(6),
  [`${CEE}/trafo-ideal/1`]: () => 127 / trafoAC(6),
  [`${CEE}/trafo-real/0`]: () => { const l = divisorV(127, 1e-3, 127 ** 2 / 8.06); return (l * l) / 8.06; },
  [`${CEE}/trafo-real/1`]: () => { const z = 4.8, x = Math.sqrt(z * z - 4.25 ** 2), p = montar([['gerador', { amp: 9.6 * Math.SQRT2, f: 60 }], ['resistor', { r: 4.25 }], ['indutor', { l: x / (120 * Math.PI) }], ['wattimetro'], ['terra']], ['gerador1.+ wattimetro1.I+', 'wattimetro1.V+ wattimetro1.I+', 'wattimetro1.I− resistor1.a', 'resistor1.b indutor1.a', 'indutor1.b gerador1.−', 'wattimetro1.V− gerador1.−', 'terra1.terra gerador1.−']); return ler(p, 0.2, 'wattimetro1') / 4; },
  [`${CEE}/trafo-real/2`]: () => busca((x) => 9.6 / Math.hypot(4.25, x) - 2, 0.1, 10),
  [`${CEE}/trafo-real/3`]: () => { const r = busca((q) => divisorV(12, q, 10) - 11.2, 1e-3, 10); return 100 * (12 / divisorV(12, r, 10) - 1); },
  [`${CEE}/pu/0`]: () => busca((z) => 220 ** 2 / z - 1e4, 0.1, 100),
  [`${CEE}/pu/1`]: () => ler(pratica(CEE, 'pu'), 0.1, 'amperimetro1'),
  [`${CEE}/trifasico/0`]: () => medida(pratica(CEE, 'trifasico'), T60, 2 * T60).rms,
  [`${CEE}/trifasico/1`]: () => { const p = pratica(CEE, 'trifasico'); return medida(p, T60, 2 * T60, (s) => (127 / 220) * (v2('resistor1.a', 'resistor1.b')(s) - v2('resistor3.a', 'resistor3.b')(s)) / 50).rms; }, // linha A = enrolamento 1 menos enrolamento 3
  [`${CEE}/forca/0`]: () => { const w = (x: number) => (1 / (2 * MU0)) * 1e-4 * x; return (w(1.001e-3) - w(1e-3)) / 1e-6; }, // trabalho para abrir o entreferro com B fixo
  [`${CEE}/forca/1`]: () => entreferro(1000, 0.1, 5e-4, 1e-4).b,
  [`${CEE}/maquina-cc/0`]: () => 12 - divisorV(12, 1.5, 4.5) / 4.5 * 1.5,
  [`${CEE}/maquina-cc/1`]: () => { const p = pratica(CEE, 'maquina-cc', { 'chave1.on': 1, 'motor1.r': 1.5, 'resistor1.r': 1e-6, 'motor1.b': (0.03 * 2) / 300 }), i = vCanal(corrida(p, 1)) / 1e-6; return (12 - 1.5 * i) / 0.03; },
  [`${CEE}/maquina-cc/2`]: () => { const p = pratica(CEE, 'maquina-cc', { 'chave1.on': 1, 'motor1.r': 1.45, 'resistor1.r': 1e-6, 'motor1.j': 1 }); return vCanal(corrida(p, 0.02)) / 1e-6; }, // rotor pesado: ainda parado, e a chave soma 0,05 Ω
  [`${CEE}/maquina-cc/3`]: () => { // direção da soma dos três campos girando no tempo, com 2 pares de polos
    const ang = (t: number) => { let x = 0, y = 0; for (let k = 0; k < 3; k++) { const a = (2 * Math.PI * k) / 3, i = Math.cos(120 * Math.PI * t - a); x += i * Math.cos(a); y += i * Math.sin(a); } return Math.atan2(y, x); }; return (ang(1e-3) / 1e-3 / 2) * (60 / (2 * Math.PI)); },
  [`${POT}/nao-senoidal/0`]: () => { const h = 0.5 * 4; let q = 0; for (let i = 0; i < 1e4; i++) { const w = (2 * Math.PI * i) / 1e4; q += (Math.SQRT2 * (4 * Math.sin(w) + h * Math.sin(3 * w))) ** 2 / 1e4; } return Math.sqrt(q); },
  [`${POT}/nao-senoidal/1`]: () => { let q = 0, p = 0; for (let i = 0; i < 1e4; i++) { const w = (2 * Math.PI * i) / 1e4, c = Math.SQRT2 * (4 * Math.sin(w) + 2 * Math.sin(3 * w)); q += c * c / 1e4; p += (c * 127 * Math.SQRT2 * Math.sin(w)) / 1e4; } return p / (127 * Math.sqrt(q)); },
  [`${POT}/semicondutores/0`]: () => { let p = 0; for (let i = 0; i < 1e4; i++) { const c = Math.max(0, 20 * Math.sin((2 * Math.PI * i) / 1e4)); p += (0.9 * c + 0.01 * c * c) / 1e4; } return p; },
  [`${POT}/semicondutores/1`]: () => { let e = 0; for (let i = 0; i < 1e4; i++) e += 2 * (400 * (1 - (i + 0.5) / 1e4) * 10) * (1e-7 / 1e4); return e * 5e4; }, // corrente cheia enquanto a tensão muda em linha reta
  [`${POT}/diodo-mono/0`]: () => medida(pratica(POT, 'scr-mono', { 'gerador1.amp': 12700 * Math.SQRT2, 'indutor1.l': 1e-6, ...todos('scr', 4, 0) }), T60, 2 * T60).m / 100,
  [`${POT}/diodo-mono/1`]: () => { const p = pratica(POT, 'diodo-mono', { 'gerador1.amp': 17960, 'resistor1.r': 1600 }), r = medida(p, 0.2, 0.2 + T60); return (r.max - r.min) / (r.m / 1600); },
  [`${POT}/diodo-tri/0`]: () => medida(pratica(POT, 'diodo-tri', { 'trifasica1.u': 22000 }), 0.1, 0.1 + T60).m / 100,
  [`${POT}/diodo-tri/1`]: () => harmonicas(corrida(pratica(POT, 'diodo-tri'), 0.2).registro!, 0, 0.1, 0.2)!.f,
  [`${POT}/scr-mono/0`]: () => mono(60),
  [`${POT}/scr-mono/1`]: () => busca((a) => mono(a) - 100, 10, 60),
  [`${POT}/scr-mono/2`]: () => medida(montar([['gerador', { amp: 12700 * Math.SQRT2, f: 60 }], ['scr', { modo: 'angulo', alfa: 90, ini: 0 }], ['resistor', { r: 1000 }], ['canal']], ['gerador1.+ scr1.A', 'scr1.K resistor1.a', 'resistor1.b gerador1.−', 'canal1.+ resistor1.a', 'canal1.− resistor1.b', 'terra1.terra gerador1.−']), T60, 2 * T60).m / 100,
  [`${POT}/scr-tri/0`]: () => tri(30),
  [`${POT}/scr-tri/1`]: () => { // a carga precisa de uma fonte que empurre a corrente contra a tensão negativa
    const p = pratica(POT, 'scr-tri', { 'trifasica1.u': 22000, 'indutor1.l': 1, ...todos('scr', 6, 120) }); p.pecas.push({ id: 'fonte1', tipo: 'fonte', x: 0, y: 0, rot: 0, v: { v: 25000 } });
    const f = p.fios.find((k) => k.b.peca === 'resistor1' && k.b.pino === 'a')!; const el = f.a; f.a = { peca: 'fonte1', pino: '+' }; p.fios.push({ a: el, b: { peca: 'fonte1', pino: '−' }, dobras: [] });
    return medida(p, 0.6, 0.6 + T60).m / 100; },
  [`${POT}/gradador/0`]: () => dimmer(90),
  [`${POT}/gradador/1`]: () => 100 * (dimmer(90) / 127) ** 2,
  [`${POT}/buck/0`]: () => conv('buck', 40, 24, { 'indutor1.l': 0.1, 'resistor1.r': 600, 'capacitor1.c': 1e-6 }, 0.02).m,
  [`${POT}/buck/1`]: () => { const p = pratica(POT, 'buck', { 'fonte1.v': 2400, 'indutor1.l': 0.1, 'resistor1.r': 600, 'capacitor1.c': 1e-5 }), s = new Simulacao(p); s.rodar(0.2); let i = 0, max = 0, min = 0; for (let k = 0; k < 400; k++) { s.rodar(0.2 + (k + 1) * 1e-6); i += (v2('indutor1.a', 'indutor1.b')(s) * 1e-6) / 0.1; max = Math.max(max, i); min = Math.min(min, i); } return max - min; },
  [`${POT}/boost/0`]: () => conv('boost', 50, 12, { 'indutor1.l': 0.1, 'resistor1.r': 2400, 'capacitor1.c': 2.2e-6 }, 0.06).m,
  [`${POT}/boost/1`]: () => busca((d) => conv('boost', 100 * d, 12, { 'indutor1.l': 0.1, 'resistor1.r': 2400, 'capacitor1.c': 2.2e-6 }, 0.06).m - 20, 0.2, 0.6),
  [`${POT}/boost/2`]: () => { const p = pratica(POT, 'boost', { 'fonte1.v': 1200, 'gerador1.ciclo': 40, 'indutor1.l': 0.1, 'resistor1.r': 2000, 'capacitor1.c': 2.2e-6 }); p.pecas.push({ id: 'amperimetro1', tipo: 'amperimetro', x: 0, y: 0, rot: 0, v: { modo: 'dc' } });
    const f = p.fios[0], b = f.b; f.b = { peca: 'amperimetro1', pino: '+' }; p.fios.push({ a: { peca: 'amperimetro1', pino: '−' }, b, dobras: [] }); return ler(p, 0.4, 'amperimetro1'); },
  [`${POT}/isolados/0`]: () => conv('isolados', 40, 24, { 'acoplados1.l1': 0.1, 'acoplados1.l2': 0.025, 'resistor1.r': 500, 'capacitor1.c': 4.7e-6 }, 0.08).m,
  [`${POT}/isolados/1`]: () => conv('buck', 40, 31.1, { 'indutor1.l': 0.1, 'resistor1.r': 600, 'capacitor1.c': 1e-6 }, 0.02).m, // o secundário entrega 31,1 V ao mesmo filtro do buck
  [`${EL2}/diferencial/0`]: () => bode(pratica(EL2, 'diferencial'), 1000),
  [`${EL2}/diferencial/1`]: () => { const p = pratica(EL2, 'diferencial'); p.fios.find((f) => f.a.peca === 'canal1' && f.a.pino === '−')!.b = { peca: 'terra1', pino: 'terra' }; return bode(p, 1000); },
  [`${EL2}/multiestagio/0`]: () => { const p = pratica(EL2, 'multiestagio'); return busca((f) => bode(p, f) - Math.SQRT1_2, 10, 5000); },
  [`${EL2}/multiestagio/1`]: () => 1 / (2 * Math.PI * 1000 * miller()),
  [`${EL2}/multiestagio/2`]: () => miller(),
  [`${EL2}/realimentado/0`]: () => { const s = corrida(montar([['fonte', { v: 1 }], ['soma'], ['ganho', { k: 1e5 }], ['ganho', { k: 0.01 }], ['terra']], ['fonte1.+ soma1.1', 'soma1.y ganho1.u', 'ganho1.y ganho2.u', 'ganho2.y soma1.2', 'terra1.terra fonte1.−']), 1e-3); return s.tensao('ganho1', 'y'); },
  [`${EL2}/realimentado/1`]: () => { const p = pratica(EL2, 'realimentado'), g = bode(p, 1); return busca((f) => bode(p, f) - g * Math.SQRT1_2, 10, 1e6); },
  [`${EL2}/osciladores/0`]: () => busca((f) => faseWien(f), 200, 1e4),
  [`${EL2}/osciladores/1`]: () => 1e4 * (1 / wien(1e4 / 2 / Math.PI) - 1),
  [`${EL2}/ondas/0`]: () => divisorV(13.5, 1e4, 1e4),
  [`${EL2}/ondas/1`]: () => { const r = corrida(pratica(EL2, 'ondas'), 0.03), h = harmonicas(r.registro!, 0, 0.01, 0.03)!; return 1 / h.f; },
  [`${EL2}/potencia/0`]: () => potClasseB().po,
  [`${EL2}/potencia/1`]: () => potClasseB().pf,
  [`${EL2}/potencia/2`]: () => { const { po, pf } = potClasseB(); return (100 * po) / pf; },
};
/** Corte da fonte com 1 kΩ num inversor ideal de ganho −100 com 4 pF entre entrada e saída. */
function miller() {
  const p = montar([['gerador', { amp: 1, f: 1000 }], ['resistor', { r: 1000 }], ['ganho', { k: -100 }], ['capacitor', { c: 4e-12 }], ['canal']], ['gerador1.+ resistor1.a', 'resistor1.b ganho1.u', 'capacitor1.a ganho1.u', 'capacitor1.b ganho1.y', 'canal1.+ ganho1.y', 'canal1.− gerador1.−', 'terra1.terra gerador1.−']);
  return busca((f) => bode(p, f) - 100 * Math.SQRT1_2, 1e4, 1e7);
}
const redeWien = (f: number) => { const p = montar([['gerador', { amp: 1, f: 1000 }], ['resistor', { r: 1e4 }], ['capacitor', { c: 1e-8 }], ['resistor', { r: 1e4 }], ['capacitor', { c: 1e-8 }], ['canal']], ['gerador1.+ resistor1.a', 'resistor1.b capacitor1.a', 'capacitor1.b resistor2.a', 'capacitor2.a resistor2.a', 'resistor2.b gerador1.−', 'capacitor2.b gerador1.−', 'canal1.+ resistor2.a', 'canal1.− gerador1.−', 'terra1.terra gerador1.−']), a = new Analise(p); return a.ganho(a.ramos.findIndex((e) => e.peca === 'gerador1'), ...a.porta(p.pecas.find((q) => q.id === 'canal1')!))(f); };
const faseWien = (f: number) => redeWien(f).im, wien = (f: number) => modulo(redeWien(f));

// Máquinas e sistemas de potência: a peça no tempo, a calculadora ou a rede em pu.
const MAQ = 'ELE15950', GTD = 'ELE15955', SEP = 'ELE15962';
const rad = (g: number) => (g * Math.PI) / 180, num = (id: string, rotulo: string, v: Record<string, number | string> = {}) => { const t = calcular(id, v).numeros!.find(([a]) => a.startsWith(rotulo))![1]; return Number(t.replace('−', '-').replace(',', '.').match(/-?[\d.]+/)![0]); };
/** Média do último décimo de segundo de rpm e de torque numa prática de máquina. */
const eixo = (id: string, maq: string, v: Record<string, number | string>, t: number) => { const p = pratica(MAQ, id, v), s = new Simulacao(p); s.rodar(t - 0.1); let n = 0, T = 0; for (let k = 1; k <= 120; k++) { s.rodar(t - 0.1 + k / 1200); n += (s.tensao(maq, 'rpm') * 1000) / 120; T += s.tensao(maq, 'T') / 120; } s.rodar(t + 0.2); return { n, T, i: s.leitura('amperimetro1') }; };
/** Sequências pela média das fases giradas em 120°, somando senos amostrados. */
const amostrado = (f: (k: number, t: number) => number, seq: number) => { let c = 0, d = 0; for (let k = 0; k < 3; k++) for (let i = 0; i < 360; i++) { const t = rad(i); c += f(k, t) * Math.cos(t + seq * k * rad(-120)); d += f(k, t) * Math.sin(t + seq * k * rad(-120)); } return Math.hypot(c, d) / 540; };
const barra = (m: Partial<Barra>): Barra => ({ tipo: 'PQ', v: 1, pg: 0, qg: 0, pd: 0, qd: 0, b: 0, xg: 0, xg0: 0, ...m }), ramal = (de: number, para: number, x: number, m: Partial<Ramal> = {}): Ramal => ({ de, para, r: 0, x, b: 0, tap: 1, x0: 0, zero: 'aberta', ...m });
const gera = (tipo: TipoFalta) => falta([barra({ tipo: 'ref', xg: 0.2, xg0: 0.05 }), barra({})], [ramal(0, 1, 0.1, { x0: 0.3, zero: 'serie' })], 1, tipo, cx(0), [cx(1), cx(1)]);
const CONFERE_ENERGIA: Record<string, () => number | Promise<number>> = {
  [`${MAQ}/cc-regime/0`]: () => { const g = (i: number) => { const p = pratica(CEE, 'maquina-cc', { 'fonte1.v': 220, 'chave1.on': 1, 'motor1.r': 0.45, 'resistor1.r': 1e-6, 'motor1.k': 200 / (50 * Math.PI), 'motor1.j': 1, 'motor1.b': i ? ((200 / (50 * Math.PI)) * i) / (50 * Math.PI) : 1e-9 }), s = corrida(p, 3); return s.circ.els.find((e) => e.t === 'C')!.v0 / (200 / (50 * Math.PI)) * (30 / Math.PI); }; assert.ok(Math.abs(g(40) - 1500) < 5); return g(0); },
  [`${MAQ}/cc-regime/1`]: () => busca((r) => divisorV(220, r, 0.5) / 0.5 - 80, 0.1, 10),
  [`${MAQ}/cc-regime/2`]: () => { const k = 10 / 20 ** 2; let T = 0; for (let i = 0; i < 30; i += 0.001) T += 2 * k * i * 0.001; return T; },
  [`${MAQ}/inducao-partida/0`]: () => 100 * (1 - 1140 / eixo('inducao-partida', 'inducao1', { 'inducao1.polos': '6' }, 3).n),
  [`${MAQ}/inducao-partida/1`]: () => { const s = busca((x) => regime(dadosDe({ polos: 6 }), 127, 60, x).ws * (1 - x) - (1140 * Math.PI) / 30, 1e-3, 0.5); return s * 60; },
  [`${MAQ}/inducao-partida/2`]: () => 90 * (num('inducao', 'Corrente de partida', { lig: 'Y' }) / num('inducao', 'Corrente de partida', { lig: 'D' })),
  [`${MAQ}/inducao-curva/0`]: () => { const r = regime(dadosDe({ r1: 1e-6 }), 127, 60, 0.04), pg = r.torque * r.ws; return ((pg - r.pMec) / pg) * 1e4; },
  [`${MAQ}/inducao-curva/1`]: () => { const r = regime(dadosDe({}), 127, 60, 0.04); return (1e4 * r.torque) / (r.pMec / 0.96); },
  [`${MAQ}/inducao-curva/2`]: () => 60 * (num('inducao', 'Torque máximo', { u: 198, carga: 1 }) / num('inducao', 'Torque máximo', { carga: 1 })),
  [`${MAQ}/inducao-velocidade/0`]: () => { const im = (u: number, f: number) => regime(dadosDe({ r1: 1e-9 }), u / Math.sqrt(3), 60, 1e-9).i * (60 / f); return busca((u) => im(u, 45) - im(220, 60), 50, 300); },
  [`${MAQ}/inducao-velocidade/1`]: () => { let p = 0; const n = 1400 / 1750; for (let k = 0; k < 1e4; k++) p += 3 * ((n * k) / 1e4) ** 2 * (n / 1e4); return p * 1e4; },
  [`${MAQ}/sincrona-regime/0`]: () => 1e3 * num('sincrona', 'Potência máxima', { i: 0 }),
  [`${MAQ}/sincrona-regime/1`]: () => { const e = eixo('sincrona-regime', 'sincrona1', { 'sincrona1.carga': 4840 / (60 * Math.PI), 'sincrona1.r1': 1e-3 }, 4); return (2 * Math.asin((e.i * 5) / 2 / (220 / Math.sqrt(3))) * 180) / Math.PI; }, // E = V: a corrente é 2V·sen(δ/2)/Xs
  [`${MAQ}/sincrona-regime/2`]: () => num('sincrona', 'Tensão interna E'),
  [`${MAQ}/salientes/0`]: () => { let m = 0; for (let d = 0; d < Math.PI; d += 1e-3) { const id = (127 * Math.cos(d)) / 5, iq = (127 * Math.sin(d)) / 3; m = Math.max(m, 3 * 127 * (iq * Math.cos(d) - id * Math.sin(d))); } return m; }, // P = 3·V·I·cos φ com E = 0
  [`${MAQ}/especiais/0`]: () => { let g = 0; for (let k = 0; k < 1000; k++) g += 1.8; return (g / 360) * 60; },
  [`${MAQ}/especiais/1`]: () => busca((c) => 1 / (120 * Math.PI * c) - 120 * Math.PI * 0.05, 1e-6, 1e-3),
  [`${GTD}/panorama/0`]: () => busca((i) => 3 * (138e3 / Math.sqrt(3)) * i - 1e8, 1, 1e4),
  [`${GTD}/panorama/1`]: () => { let e = 0; for (let k = 0; k < 100; k++) e += 1000 * 9.81 * 50; return 0.9 * e; }, // 100 m³ por segundo, um de cada vez
  [`${GTD}/panorama/2`]: () => { const massa = (v: number) => 1.2 * v, p = (v: number) => (massa(v) * v * v) / 2; return p(9) / p(6); },
  [`${GTD}/pu-rede/0`]: () => { const i = 1e8 / (Math.sqrt(3) * 230e3); return 230e3 / Math.sqrt(3) / i; },
  [`${GTD}/pu-rede/1`]: () => { const ohm = (0.08 * 230 ** 2) / 50; return ohm / (230 ** 2 / 100); },
  [`${GTD}/parametros/0`]: () => num('linha', 'Distância média'),
  [`${GTD}/parametros/1`]: () => 1e-3 * num('linha', 'L', { feixe: '1' }),
  [`${GTD}/parametros/2`]: () => 1e-9 * num('linha', 'C', { feixe: '1' }),
  [`${GTD}/modelos/0`]: () => num('linha', 'Impedância de surto', { dado: 'direto' }),
  [`${GTD}/modelos/1`]: () => 1e6 * num('linha', 'Potência natural', { dado: 'direto' }),
  [`${GTD}/modelos/2`]: () => { const a = new Analise(montar([['gerador', { amp: 100, f: 60 }], ['indutor', { l: 75.4 / (120 * Math.PI) }], ['capacitor', { c: 829e-6 / 2 / (120 * Math.PI) }], ['canal']], ['gerador1.+ indutor1.a', 'indutor1.b capacitor1.a', 'capacitor1.b gerador1.−', 'canal1.+ capacitor1.a', 'canal1.− gerador1.−', 'terra1.terra gerador1.−'])); return 100 / modulo(a.linhas(60).find((l) => l.nome === 'C1')!.v); },
  [`${GTD}/distribuicao/0`]: () => { const i = [80, -60]; return Math.sqrt(3) * (0.5 * i[0] - 0.4 * i[1]); }, // parte real de Z·I
  [`${GTD}/distribuicao/1`]: () => Array.from({ length: 1000 }, (_, k) => (k < 200 ? 3 : k < 250 ? 8 : 0)).reduce((a: number, h) => a + h, 0) / 1000,
  [`${SEP}/ybarra/0`]: () => modulo(ybarra([barra({}), barra({}), barra({})], [ramal(0, 1, 0.1), ramal(0, 2, 0.2)])[0][0]),
  [`${SEP}/ybarra/1`]: () => modulo(gera('3F').z1),
  [`${SEP}/fluxo-ca/0`]: () => -grau(fluxoCA([barra({ tipo: 'ref' }), barra({ tipo: 'PV', pd: 1 })], [ramal(0, 1, 0.2)]).v[1]),
  [`${SEP}/fluxo-ca/1`]: () => { const t = ['ref', 'PV', 'PV', 'PV', ...Array(6).fill('PQ')]; return t.reduce((a, k) => a + (k === 'ref' ? 0 : k === 'PV' ? 1 : 2), 0); },
  [`${SEP}/fluxo-ca/2`]: () => modulo(fluxoCA([barra({ tipo: 'ref' }), barra({ pd: 1, qd: 0.4 })], [ramal(0, 1, 0.2)]).v[1]),
  [`${SEP}/fluxo-cc/0`]: () => ler(pratica(SEP, 'fluxo-cc'), 0.2, 'amperimetro1'),
  [`${SEP}/fluxo-cc/1`]: () => (fluxoCC([barra({ tipo: 'ref' }), barra({ pd: 1 }), barra({})], [ramal(0, 1, 0.1), ramal(0, 2, 0.1), ramal(2, 1, 0.1)]).th[1] * 180) / Math.PI,
  [`${SEP}/simetricas/0`]: () => amostrado((k, t) => [10, -10, 0][k] * Math.cos(t), 1),
  [`${SEP}/simetricas/1`]: () => { let m = 0; for (let t = 0; t < 7; t += 1e-3) m = Math.max(m, 3 * 5 * Math.sin(t)); return m; },
  [`${SEP}/faltas-sim/0`]: () => modulo(gera('3F').i[0]),
  [`${SEP}/faltas-sim/1`]: () => { const r = montar([['trifasica', { u: 138e3 }], ...[1, 2, 3].map((): [string, Record<string, number>] => ['indutor', { l: (0.3 * 190.44) / (120 * Math.PI) }]), ['amperimetro', { modo: 'rms' }]], ['trifasica1.A amperimetro1.+', 'amperimetro1.− indutor1.a', 'trifasica1.B indutor2.a', 'trifasica1.C indutor3.a', 'indutor1.b indutor2.b', 'indutor2.b indutor3.b']); return modulo(new Analise(r).linhas(60).find((l) => l.nome === 'A1')!.i!) / Math.SQRT2; },
  [`${SEP}/faltas-sim/2`]: () => modulo(gera('3F').v[0][0]),
  [`${SEP}/faltas-assim/0`]: () => modulo(gera('FT').i[0]),
  [`${SEP}/faltas-assim/1`]: () => modulo(gera('FF').i[1]),
  [`${SEP}/faltas-assim/2`]: () => busca((x) => 3 / (0.95 + 3 * x) - 2, 0, 1),
};
const dadosDe = (v: Record<string, number | string>) => dadosInducao({ ...Object.fromEntries(TIPOS.inducao.campos.map((c) => [c.id, c.padrao])), ...v });

// Instalações e eficiência: a calculadora, o circuito ou a soma passo a passo.
const IEP = 'ELE15961', IEI = 'ELE15967', EFI = 'ELE15965';
const somaAte = (n: number, f: (k: number) => number) => Array.from({ length: n }, (_, k) => f(k)).reduce((a, b) => a + b, 0);
const taxa = (f: (t: number) => number, alvo: number, dt: number) => { let q = 0, t = 0; while (q < alvo) { q += f(t) * dt; t += dt; } return t; };
const semTaxa = { p1: 0, h: 1000, t: 1 };
const CONFERE_INSTALACOES: Record<string, () => number | Promise<number>> = {
  [`${IEP}/previsao/0`]: () => { let va = 100, a = 20 - 6; while (a >= 4) { va += 60; a -= 4; } return va; },
  [`${IEP}/previsao/1`]: () => { let t = 0; for (let m = 0; m < 2 * (5 + 4); m += 5) t++; return t; },
  [`${IEP}/previsao/2`]: () => { let t = 0; for (let m = 0; m < 12; m += 3.5) t++; return somaAte(t, (k) => (k < 3 ? 600 : 100)); },
  [`${IEP}/condutores/0`]: () => num('condutor', 'Corrente da carga', { p: 7500 }),
  [`${IEP}/condutores/1`]: () => num('condutor', 'Capacidade corrigida', { p: 5500, temp: '40', grupo: 2, l: 1 }),
  [`${IEP}/condutores/2`]: () => { const fio = divisorV(127, 0.03 * 8.87 * 2, 127 / 20 - 0.03 * 8.87 * 2); return 100 * (1 - fio / 127); },
  [`${IEP}/protecao/0`]: () => busca((i) => i / 20 - 10, 1, 1e3),
  [`${IEP}/protecao/1`]: () => divisorV(127, 1e-6, 1000) / 1000,
  [`${IEP}/protecao/2`]: () => (8000 - 7960) / 1000,
  [`${IEP}/luminotecnica/0`]: () => num('luz', 'Fluxo total', { c: 10, l: 8, u: 0.5, d: 0.8 }),
  [`${IEP}/luminotecnica/1`]: () => num('luz', 'Índice', { c: 10, l: 8, h: 2.75, ht: 0.75 }),
  [`${IEP}/luminotecnica/2`]: () => { const w = 1e-3; return (900 * (w / 9)) / w; }, // lúmens no ângulo sólido sobre a área
  [`${IEP}/aterramento/0`]: () => { let r = 0; const a = 0.008, L = 3, N = 4000; for (let k = 0; k < N; k++) { const z = ((k + 0.5) * L) / N; r += (Math.asinh((L - z) / a) + Math.asinh((L + z) / a)) / N; } return (200 / (4 * Math.PI * L)) * (r + 2 - 2 * Math.log(2)); }, // potencial médio da haste e da imagem; o formulário brasileiro troca o −1 da fórmula de Dwight por −ln 2
  [`${IEP}/aterramento/1`]: () => num('aterra', 'Resistividade', { dado: 'wenner', a: 2, r: 8 }),
  [`${IEP}/aterramento/2`]: () => divisorV(220, 10, 40) / 40,
  [`${IEP}/spda/0`]: () => { let d = 0; const p = 0.1; for (let x = -45; x < 45; x += p) for (let y = -40; y < 40; y += p) { const u = Math.max(0, Math.abs(x) - 10), w = Math.max(0, Math.abs(y) - 5); if (u * u + w * w <= 900) d += p * p; } return d; }, // tudo a menos de 3H do prédio
  [`${IEP}/spda/1`]: () => num('spda', 'Alcance', { cl: 'II', hm: 10 }),
  [`${IEP}/spda/2`]: () => num('spda', 'Descidas', { l: 30, w: 15 }),
  [`${IEI}/demanda/0`]: () => busca((f) => f * 500 - 300, 0, 1),
  [`${IEI}/demanda/1`]: () => num('tarifa', 'Fator de carga', { dm: 300, ef: 87600, ep: 0 }),
  [`${IEI}/demanda/2`]: () => (num('partida', 'Corrente nominal', { cv: 20, rend: 0.9, fp: 0.85, u: 1000 }) * Math.sqrt(3) * 1000) / 1000,
  [`${IEI}/curto/0`]: () => 1e3 * num('curto', 'Curto no quadro', { st: 500, u: 380, z: 5, pcu: 0, scc: 1e9 }),
  [`${IEI}/curto/1`]: () => { let q = 0; for (let t = 0; t < 0.2; t += 1e-5) q += 1e8 * 1e-5; return Math.sqrt(q) / 115; },
  [`${IEI}/curto/2`]: () => { const z = 0.05, st = 1e6, x = z / Math.hypot(1, 0.2), u = 380, k = num('curto', 'Pico no quadro', { st: 1000, u, z: 5, pcu: 0.2 * x * st, scc: 1e9 }) / num('curto', 'Curto no quadro', { st: 1000, u, z: 5, pcu: 0.2 * x * st, scc: 1e9 }); return 12e3 * k; },
  [`${IEI}/partida/0`]: () => { const s = divisorV(0.65, 1e-9, 1) * 420; return 0.65 * s; }, // o autotransformador reduz a tensão e depois a corrente
  [`${IEI}/partida/1`]: () => Number(calcular('partida', { scc: 1e9, cp: 2 }).tabelas![0].linhas[1][3].replace(' %', '')),
  [`${IEI}/partida/2`]: () => Number(calcular('partida', { scc: 1e9, cp: 2 }).tabelas![0].linhas[3][3].replace(' %', '')),
  [`${IEI}/fp-industrial/0`]: () => num('fp', 'Capacitores', { p: 2e5, a: 0.8, b: 0.95 }),
  [`${IEI}/fp-industrial/1`]: () => busca((h) => h * 0.01 - 1 / h, 1, 100), // reatância da rede igual à do capacitor
  [`${IEI}/coordenacao/0`]: () => num('rele', 'Relé da carga', { icc: 2000 }),
  [`${IEI}/coordenacao/1`]: () => num('rele', 'Relé da carga', { icc: 2000, ca: 'mi' }),
  [`${IEI}/coordenacao/2`]: () => busca((i) => (i * 5) / 400 - 3, 1, 1e4),
  [`${IEI}/subestacao/0`]: () => taxa(() => 50e3 / (100 * 490), 800, 0.01),
  [`${IEI}/subestacao/1`]: () => { const q = 240 * Math.tan(Math.acos(0.92)); return (100 * Math.hypot(240, q)) / 300; },
  [`${EFI}/tarifas/0`]: () => calcular('tarifa', { dc: 200, dm: 209 }).tabelas![0].linhas.filter(([a]) => a.startsWith('Ultra')).length,
  [`${EFI}/tarifas/1`]: () => { const l = calcular('tarifa', { ef: 10000, ep: 0, fp: 0.8, tr: 1 }).tabelas![0].linhas.find(([a]) => a.startsWith('Reativo'))![1]; return Number(l.replace('R$ ', '').replace('.', '').replace(',', '.')); },
  [`${EFI}/tarifas/2`]: () => busca((t) => t - 0.22 * t - 780, 0, 1e4),
  [`${EFI}/gestao/0`]: () => 100 * (1 - 54000 / 150 / (60000 / 150)),
  [`${EFI}/gestao/1`]: () => busca((c) => c * 180 - 66600, 0, 1e4),
  [`${EFI}/equipamentos/0`]: () => { let m = 0, x = 0; for (let c = 0.01; c < 1; c += 1e-3) { const r = (c * 1e5) / (c * 1e5 + 900 + 3600 * c * c); if (r > m) { m = r; x = c; } } return x * 100; },
  [`${EFI}/equipamentos/1`]: () => num('viavel', 'Energia', { p0: 30000 / 0.9, p1: 30000 / 0.94, h: 6000 }),
  [`${EFI}/equipamentos/2`]: () => 15000 * somaAte(1e4, (k) => (3 * (0.7 * (k + 0.5) / 1e4) ** 2 * 0.7) / 1e4),
  [`${EFI}/termicos/0`]: () => busca((c) => 3517 / c - 1000, 0.1, 100),
  [`${EFI}/termicos/1`]: () => { const s = 1; return (280 * s) / (315 * s - 280 * s); }, // mesma entropia nos dois lados
  [`${EFI}/termicos/2`]: () => 100 * (1 - (1000 - 380 - 450) / 1000),
  [`${EFI}/viabilidade/0`]: () => num('viavel', 'Retorno simples', { inv: 12000, p0: 3000, ...semTaxa }),
  [`${EFI}/viabilidade/1`]: () => somaAte(5, (k) => 3000 / 1.1 ** (k + 1)),
  [`${EFI}/viabilidade/2`]: () => Number(calcular('viavel', { inv: 12000, p0: 3000, ...semTaxa, i: 10, n: 5 }).numeros!.find(([a]) => a.startsWith('Valor'))![1].replace('R$ ', '').replace('−', '-').replace(',', '.')),
};

// Eletromagnetismo, comunicações e Laboratório de Controle: integral numérica, circuito, contagem ou calculadora.
const EM1 = 'ELE15941', EM2 = 'ELE15944', LEM = 'ELE15945', COM = 'ELE15952', RED = 'ELE15958', LCO = 'ELE15957';
const LUZ = 299792458, M0 = 4e-7 * Math.PI, E0 = 1 / (M0 * LUZ * LUZ), TAU = 2 * Math.PI;
const integra = (f: (x: number) => number, a: number, b: number, n = 2000) => (somaAte(n, (k) => f(a + ((k + 0.5) * (b - a)) / n)) * (b - a)) / n;
const nc = (q: number, x: number, y: number) => campoDe([{ q, x: 0, y: 0 }], x, y);
/** Resposta ao degrau de um primeiro polo com atraso, por passos. */
const passoRC = (alvo: number, tau: number) => taxa((t) => Math.exp(-t / tau) / tau, alvo, tau * 1e-4);
/** Z0 pela média geométrica das impedâncias com o fim aberto e em curto, numa escada de mil seções. */
const linhaLC = (l: number, c: number) => { const w = 1e7, d = 1e-3, z = (fim: number) => { let v = cx(fim); for (let k = 0; k < 1000; k++) v = soma(cx(0, d * w * l), sobre(cx(1), soma(sobre(cx(1), v), cx(0, d * w * c)))); return modulo(v); }; return Math.sqrt(z(1e12) * z(1e-9)); };
const CONFERE_ONDAS: Record<string, () => number | Promise<number>> = {
  [`${EM1}/coulomb/0`]: () => 1e-6 * nc(1e-6, 0.3, 0).ex,
  [`${EM1}/coulomb/1`]: () => nc(5e-9, 0, 0.1).ey,
  [`${EM1}/coulomb/2`]: () => 100 * busca((x) => -campoDe([{ q: 1e-9, x: 0, y: 0 }, { q: 4e-9, x: 0.3, y: 0 }], x, 0).ex, 0.01, 0.29),
  [`${EM1}/gauss/0`]: () => integra((z) => (20e-9 * 0.05) / (4 * Math.PI * E0 * (0.05 ** 2 + z * z) ** 1.5), -20, 20, 2e5),
  [`${EM1}/gauss/1`]: () => 2 * integra((r) => (1e-6 * r * 1e-3) / (2 * E0 * (r * r + 1e-6) ** 1.5), 0, 20, 4e5), // anéis de carga, os dois planos
  [`${EM1}/potencial/0`]: () => integra((u) => nc(3e-9, 1 / u, 0).ex / (u * u), 1e-9, 5),
  [`${EM1}/potencial/1`]: () => integra(() => 500, 0, 0.04),
  [`${EM1}/potencial/2`]: () => integra((e) => E0 * e, 0, 3e6),
  [`${EM1}/capacitancia/0`]: () => 1 / integra(() => 1 / (E0 * 0.01), 0, 1e-3), // fatias em série
  [`${EM1}/capacitancia/1`]: () => 1e12 / integra((r) => 1 / (TAU * r * 2.25 * E0), 0.5e-3, 1.75e-3),
  [`${EM1}/capacitancia/2`]: () => { const s = corrida(pratica(EM1, 'capacitancia', { 'chave1.on': 1 }), 0.5); return s.tensao('capacitor1', 'a') - s.tensao('capacitor1', 'b'); },
  [`${EM1}/corrente/0`]: () => integra(() => 1 / (5.8e7 * 2.5e-6), 0, 100),
  [`${EM1}/corrente/1`]: () => { const L = 1e-10 / (4 * E0), R = 1 / integra(() => 1, 0, 1) / (1e-12 * L); return R; },
  [`${EM1}/biot/0`]: () => integra((z) => (M0 * 10 * 0.02) / (4 * Math.PI * (4e-4 + z * z) ** 1.5), -10, 10, 2e5),
  [`${EM1}/biot/1`]: () => somaAte(4000, (k) => eixoBobina(1, 0.5, 1e-3, 0, -0.125 + ((k + 0.5) * 0.25) / 4000)) * 4 * (1000 / 4000), // espiras uma a uma
  [`${EM1}/biot/2`]: () => integra(() => 4 * 0.2, 0, 0.5),
  [`${EM1}/materiais-mag/0`]: () => 1e-3 * num('nucleo', 'Indutância', { n: 200, g: 2, l: 0 }),
  [`${EM1}/materiais-mag/1`]: () => { const w = (g: number) => (1 / (2 * M0)) * 1e-3 * g; return (w(1.001e-3) - w(1e-3)) / 1e-6; },
  [`${EM1}/maxwell/0`]: () => { const f = (t: number) => 200 * 0.003 * (t / 0.02); return (f(0.011) - f(0.01)) / 1e-3; },
  [`${EM1}/maxwell/1`]: () => { let m = 0; const f = (t: number) => 0.5 * 0.01 * Math.cos(TAU * 60 * t); for (let t = 0; t < 1 / 60; t += 1e-6) m = Math.max(m, (f(t) - f(t + 1e-7)) / 1e-7); return m; },
  [`${EM1}/maxwell/2`]: () => (10e-9 * 2) / 1e-6,
  [`${EM2}/ondas-planas/0`]: () => { const m = meio(1, 1, 0, 2.4e9); return (100 * TAU) / m.b; },
  [`${EM2}/ondas-planas/1`]: () => { const m = meio(4.4, 1, 0, 2.4e9); return (100 * TAU) / m.b; },
  [`${EM2}/ondas-planas/2`]: () => integra((x) => (10 * Math.sin(x)) ** 2 / modulo(meio(1, 1, 0, 1e6).eta), 0, TAU) / TAU,
  [`${EM2}/perdas/0`]: () => 1e3 / meio(1, 1, 5.8e7, 60).a,
  [`${EM2}/perdas/1`]: () => 1e6 / meio(1, 1, 5.8e7, 1e6).a,
  [`${EM2}/perdas/2`]: () => { const m = meio(1, 1, 5.8e7, 1e6); let e = 1; for (let k = 0; k < 1e4; k++) e -= (e * m.a * (1 / m.a)) / 1e4; return -20 * Math.log10(e); },
  [`${EM2}/reflexao/0`]: () => 100 * modulo(fresnel(1, 4, 0).perp) ** 2,
  [`${EM2}/reflexao/1`]: () => { let m = 1, g = 0; for (let a = 0; a < 90; a += 0.01) { const r = modulo(fresnel(1, 1.33 ** 2, a).par); if (r < m) { m = r; g = a; } } return g; },
  [`${EM2}/reflexao/2`]: () => { let a = 0; while (fresnel(1.33 ** 2, 1, a).trans !== null) a += 0.01; return a; },
  [`${EM2}/linhas-tx/0`]: () => linhaLC(250e-9, 100e-12),
  [`${EM2}/linhas-tx/1`]: () => { let hi = 0, lo = 9; for (let d = 0; d < 0.5; d += 1e-4) { const g = 0.5, u = Math.hypot(1 + g * Math.cos(2 * TAU * d), g * Math.sin(2 * TAU * d)); hi = Math.max(hi, u); lo = Math.min(lo, u); } return hi / lo; },
  [`${EM2}/linhas-tx/2`]: () => busca((z) => z * modulo(entradaLinha(cx(200 / z), 0.25)) - 50, 10, 500),
  [`${EM2}/transitorio/0`]: () => divisorV(10, 50, 75),
  [`${EM2}/transitorio/1`]: () => { let x = 0; const dt = 1e-12; for (let t = 0; t < 100e-9; t += dt) x += 0.66 * LUZ * dt; return x; },
  [`${EM2}/guias/0`]: () => 1e9 * Number(calcular('guia', { a: 50, b: 20 }).numeros![0][1].match(/em ([\d,]+) GHz/)![1].replace(',', '.')),
  [`${EM2}/guias/1`]: () => num('fibra', 'Abertura', { n1: 1.48, n2: 1.46 }),
  [`${EM2}/guias/2`]: () => { const a = 0.05, fc = LUZ / 2 / a, f = 2 * fc, kx = Math.PI / a, k = (TAU * f) / LUZ; return TAU / Math.sqrt(k * k - kx * kx) / (LUZ / f); },
  [`${EM2}/antenas/0`]: () => num('enlace', 'Perda', { f: 2.4e9, d: 1 }),
  [`${EM2}/antenas/1`]: () => { const f = (LUZ * 1e5) / (4 * Math.PI * 1000); return num('enlace', 'Potência recebida', { f, d: 1, pt: 0.1, gt: 10, gr: 10, per: 0 }); },
  [`${EM2}/antenas/2`]: () => { const l = LUZ / 6e9; return busca((r) => 2 * (Math.hypot(2500, r) - 2500) - l / 2, 0.1, 100); },
  [`${LEM}/mapa/0`]: () => (4.2 - 3.9) / 5e-3,
  [`${LEM}/mapa/1`]: () => laplace(10, 0, 5, 5).V[20][20],
  [`${LEM}/capacitor-lab/0`]: () => busca((c) => passoRC(0.632, 1e6 * c) - 230e-6, 1e-12, 1e-9),
  [`${LEM}/capacitor-lab/1`]: () => (270 - 10) / (90 - 10),
  [`${LEM}/inducao-lab/0`]: () => busca((l) => modulo(sobre(cx(0, TAU * 8000 * l), cx(1000))) - 1, 1e-4, 1),
  [`${LEM}/inducao-lab/1`]: () => { const v = (b: number) => Math.sqrt(integra((t) => (100 * 1e-4 * b * TAU * 60 * Math.cos(TAU * 60 * t)) ** 2, 0, 1 / 60) * 60); return 1e3 * busca((b) => v(b) - 0.0266, 1e-4, 1); },
  [`${LEM}/linha-lab/0`]: () => busca((vf) => 1e9 * 2 * (20 / (vf * LUZ)) - 202, 1, 0.1),
  [`${LEM}/linha-lab/1`]: () => 1e9 * busca((f) => { const q = calcular('guia', { f: f * 1e9 }).numeros!.find(([a]) => a.startsWith('Comprimento')); return q ? -Number(q[1].split(' ')[0].replace(',', '.')) + 39.7 : -1; }, 7, 13),
  [`${COM}/am/0`]: () => 100 * integra((t) => 2 * ((1 + 0.8 * Math.cos(t)) * Math.cos(50 * t)) ** 2, 0, TAU, 20000) / TAU,
  [`${COM}/am/1`]: () => num('modula', 'Eficiência', { m: 0.8 }),
  [`${COM}/am/2`]: () => busca((m) => (1 + m) / (1 - m) - 5, 0, 0.99),
  [`${COM}/fm/0`]: () => 1e3 * num('modula', 'Banda', { tipo: 'fm', df: 75e3, fm: 15e3, fc: 1e8 }),
  [`${COM}/fm/1`]: () => 100 * bessel(0, 1) ** 2,
  [`${COM}/pcm/0`]: () => 44100 * 16 * 2,
  [`${COM}/pcm/1`]: () => { const q = 2 / 4096; let s = 0, e = 0; for (let i = 0; i < 2e5; i++) { const x = Math.sin(i * 0.61803), y = Math.round(x / q) * q; s += x * x; e += (x - y) ** 2; } return 10 * Math.log10(s / e); },
  [`${COM}/pcm/2`]: () => num('digital', 'Banda ocupada', { tipo: 'bpsk', rb: 9600, ro: 0.5 }) * 500, // a banda base é metade da passante
  [`${COM}/ruido/0`]: () => num('enlace', 'Ruído', { b: 1e6, nf: 0 }),
  [`${COM}/ruido/1`]: () => (3100 * Math.log(1 + 1000)) / Math.LN2,
  [`${COM}/ruido/2`]: () => { const no = 1, g1 = 100, g2 = 50, ruido = ((no * g1 + 0.5 * no * g1) * g2 + 9 * no * g2); return ruido / (no * g1 * g2); },
  [`${COM}/digital/0`]: () => 1e6 * num('digital', 'Banda ocupada', { tipo: 'q64', rb: 60e6, ro: 0.2 }),
  [`${COM}/digital/1`]: () => 1e6 * erroBit('bpsk', 6),
  [`${COM}/multiplexacao/0`]: () => 1e3 * somaAte(10, () => num('modula', 'Banda', { tipo: 'ssb', fm: 4000 })),
  [`${COM}/multiplexacao/1`]: () => (48 * 6 * 0.75) / 4,
  [`${RED}/panorama-tele/0`]: () => num('trafego', 'Tráfego oferecido', { c: 120, t: 4 }),
  [`${RED}/panorama-tele/1`]: () => { let cheio = 0, n = 0; const r = () => (semente = (semente * 48271) % 2147483647) / 2147483647; let semente = 7, fins: number[] = [], t = 0; for (let k = 0; k < 4e5; k++) { t -= Math.log(r()); fins = fins.filter((f) => f > t); n++; if (fins.length < 2) { fins.push(t - Math.log(r())); } else cheio++; } return (100 * cheio) / n; }, // chamadas sorteadas
  [`${RED}/celular/0`]: () => { const [a, b] = [Math.sqrt(3) * 2 * 2 + Math.sqrt(3) * 2 * 0.5, Math.sqrt(3) * 2 * (Math.sqrt(3) / 2)]; return Math.hypot(a, b); }, // i = 2, j = 1 na malha de hexágonos
  [`${RED}/celular/1`]: () => 10 * Math.log10(2 ** 4),
  [`${RED}/celular/2`]: () => (395 - (395 % 7)) / 7,
  [`${RED}/satelite/0`]: () => integra(() => 1 / LUZ, 0, 2 * 35786e3),
  [`${RED}/satelite/1`]: () => num('enlace', 'Perda', { f: 1.2e10, d: 36000 }),
  [`${RED}/optica/0`]: () => somaAte(5, () => 10 * Math.log10(2)),
  [`${RED}/optica/1`]: () => num('fibra', 'Alcance', { pt: 0, pr: -30, con: 5, at: 0.25 }),
  [`${RED}/desempenho/0`]: () => 1e-3 * num('trafego', 'Tempo de transmissão', { mod: 'q', l: 1500 }),
  [`${RED}/desempenho/1`]: () => 1e-3 * num('trafego', 'Atraso', { mod: 'q', p: 900, l: 1000, r: 8e6 }),
  [`${RED}/desempenho/2`]: () => (somaAte(65536, () => 8) / 0.1) / 1e6,
  [`${LCO}/identificacao/0`]: () => (6 - 1) / 2,
  [`${LCO}/identificacao/1`]: () => { const f = (tau: number) => passoRC(0.632, tau) - passoRC(0.283, tau); return busca((x) => f(x) - 0.8, 0.1, 10); },
  [`${LCO}/identificacao/2`]: () => 2 - passoRC(0.632, 1.2),
  [`${LCO}/elementos/0`]: () => 5 / 2 ** 10,
  [`${LCO}/elementos/1`]: () => 5 / 2 ** 10 / 0.01,
  [`${LCO}/sintonia/0`]: () => (0.9 * 10) / (2 * 2),
  [`${LCO}/sintonia/1`]: () => 10 / (2 * (3 + 2)),
  [`${LCO}/implementacao/0`]: () => -grau(sobre(menos(cx(1), polar(1, -20 * 0.02)), cx(0, 20 * 0.02))), // fase do retentor de ordem zero
  [`${LCO}/implementacao/1`]: () => 0.4 / 20,
};

const CONFERE: Record<string, () => number | Promise<number>> = {
  [`${SIS}/fourier/0`]: () => harm('fourier', {}).amp[2],
  [`${SIS}/fourier/1`]: () => harm('fourier', { 'gerador1.onda': 'triangular' }).amp[0],
  [`${SIS}/fourier/2`]: () => { const h = harm('fourier', {}); return 100 * Math.sqrt((25 / (h.amp[0] ** 2 / 2)) - 1); }, // RMS da quadrada é 5 V
  [`${SIS}/frequencia/0`]: () => harm('frequencia', {}).amp[2],
  [`${SIS}/frequencia/1`]: () => { const p = pratica(SIS, 'frequencia'), a = new Analise(p), H = a.ganho(a.ramos.findIndex((e) => e.peca === 'gerador1'), ...a.porta(p.pecas.find((q) => q.id === 'canal1')!))(1 / (2 * Math.PI * 1e-3)); return (Math.atan2(H.im, H.re) * 180) / Math.PI; },
  [`${SIS}/convolucao/0`]: () => pulso(2e-3),
  [`${SIS}/convolucao/1`]: () => pulso(3e-3),
  [`${SIS}/laplace/0`]: () => modulo(polosDe(SIS, 'laplace').polos[0]),
  [`${SIS}/laplace/1`]: () => { const p = polosDe(SIS, 'laplace').polos[0]; return -p.re / modulo(p); },
  [`${SIS}/laplace/2`]: () => { const s = corrida(pratica(SIS, 'laplace'), 4.9e-3); return 100 * (s.registro!.medir(0, 0, 4.9e-3)!.max - 1); },
  [`${SIS}/amostragem/0`]: async () => { const p = pratica(SIS, 'amostragem'), s = new Simulacao(p, await hexDe(p.codigo)); s.rodar(0.45); const e = espectro(s.registro!, 0, 0.05, 0.45); let k = 2; for (let i = 2; i * e.df < 50; i++) if (e.amp[i] > e.amp[k]) k = i; return k * e.df; },
  [`${SIS}/amostragem/1`]: () => vista(2300, 1000),
  [`${SIS}/amostragem/2`]: () => { let fs = 5000; while (vista(3400, fs) !== 3400) fs += 100; return fs; },
  [`${SIS}/dft/0`]: () => 1000 / raia(1000, 8000, 1024),
  [`${SIS}/dft/1`]: () => { let n = 8; while (raia(0.5, 64, n) !== 1) n *= 2; return n / 64; },
  [`${SIS}/transformada-z/0`]: () => { let y = 0; for (let i = 0; i < 10; i++) y = 0.9 * y + 0.1; return y; },
  [`${SIS}/transformada-z/1`]: () => { const s = corrida(pratica(SIS, 'convolucao', { 'capacitor1.c': 1e-5, 'gerador1.f': 10, 'gerador1.ciclo': 50 }), 0.04), r = s.registro!; return (5 - r.valorEm(0, 0.03)!) / (5 - r.valorEm(0, 0.029)!); },
  [`${FIL}/butterworth/0`]: () => aten(ped({}), 2000),
  [`${FIL}/butterworth/1`]: () => menorOrdem(0),
  [`${FIL}/chebyshev/0`]: () => menorOrdem(1),
  [`${FIL}/chebyshev/1`]: () => { let m = 1; for (let f = 1; f <= 1000; f++) m = Math.min(m, 10 ** (-aten(ped({ ond: 1 }), f) / 20)); return m; },
  [`${FIL}/escada/0`]: () => busca((c) => { const p = pratica(FIL, 'escada', { 'capacitor1.c': c, 'capacitor2.c': c }); return bode(p, 1e4) - Math.SQRT1_2 / 2; }, 2e-8, 4e-8),
  [`${FIL}/escada/1`]: () => { const b = circuitoLC(ped({ f1: 1e4 }), 600); return Number(b.pecas.find((q) => q.tipo === 'indutor')!.v.l); },
  [`${FIL}/transformacao/0`]: () => varrer((f) => emS(analogico(ped({ faixa: 'faixa', n: 1, f1: 300, f2: 3400 })), cx(0, 2 * Math.PI * f)), 100, 1e4).pico.f,
  [`${FIL}/transformacao/1`]: () => Number(circuitoLC(ped({ faixa: 'altas', f1: 1e4 }), 600).pecas.find((q) => q.tipo === 'indutor')!.v.l),
  [`${FIL}/ativo/0`]: () => busca((c) => bode(pratica(FIL, 'ativo', { 'capacitor1.c': c, 'capacitor2.c': c / 2, 'ampop1.modelo': 'Ideal' }), 1000) - Math.SQRT1_2, 1e-8, 5e-8),
  [`${FIL}/ativo/1`]: () => { const p = polosDe(FIL, 'ativo', { 'capacitor1.c': 9e-8, 'capacitor2.c': 1e-8, 'ampop1.modelo': 'Ideal' }).polos[0]; return modulo(p) / (-2 * p.re); },
  [`${FIL}/iir/0`]: () => busca((f) => { const k = 2000, w = 2 * Math.PI * f, z = Math.atan(w / k) * 2; return z / (2 * Math.PI) * 1000 - 250; }, 200, 500),
  [`${FIL}/iir/1`]: () => iir(ped({ n: 1, f1: 100 })).ganho,
  [`${FIL}/fir/0`]: () => { const h = fir(ped({ n: 21, f1: 100 }), 'Hamming'), H = emFir(h, 10, 1000); return -Math.atan2(H.im, H.re) / (2 * Math.PI * 10); },
  [`${FIL}/fir/1`]: () => { let s = 0; const N = 2e4; for (let i = 0; i < N; i++) { const f = -100 + (200 * (i + 0.5)) / N; s += Math.cos((2 * Math.PI * f) / 1000) * (200 / N) / 1000; } return s; },
  [`${LAB}/medir/0`]: () => ler(pratica(LAB, 'medir'), 0.3, 'amperimetro1'),
  [`${LAB}/medir/1`]: () => divisorV(12, 1000, 2000, 10000),
  [`${LAB}/led/0`]: () => { const v = corrida(montar([['corrente', { i: 0.01 }], ['led']], ['corrente1.sai led1.a', 'led1.b corrente1.entra']), 1e-3); return (9 - Math.abs(v.tensao('led1', 'a') - v.tensao('led1', 'b'))) / 0.01; },
  [`${LAB}/led/1`]: () => ler(montar([['corrente', { i: 0.01 }], ['resistor', { r: 700 }], ['voltimetro']], ['corrente1.sai resistor1.a', 'resistor1.b corrente1.entra', 'voltimetro1.+ resistor1.a', 'voltimetro1.− resistor1.b']), 0.01, 'voltimetro1') * 0.01,
  [`${LAB}/osciloscopio/0`]: () => ler(pratica(LAB, 'osciloscopio', { 'gerador1.onda': 'triangular', 'gerador1.amp': 6 }), 0.3, 'voltimetro1'),
  [`${LAB}/osciloscopio/1`]: () => 127 * 5 / ler(pratica(LAB, 'osciloscopio'), 0.3, 'voltimetro1'),
  [`${C1}/kirchhoff/0`]: () => ler(pratica(C1, 'kirchhoff'), 0.3, 'amperimetro2'),
  [`${C1}/kirchhoff/1`]: () => divisorV(10, 1e4, 1e4, 1e4),
  [`${C1}/nos-malhas/0`]: () => { const s = corrida(pratica(C1, 'nos-malhas'), 1e-3); return s.tensao('resistor2', 'a') - s.tensao('resistor2', 'b'); },
  [`${C1}/nos-malhas/1`]: () => { const s = corrida(pratica(C1, 'nos-malhas'), 1e-3); return (s.tensao('resistor1', 'a') - s.tensao('resistor1', 'b')) / 2; },
  [`${C1}/superposicao/0`]: () => ler(pratica(C1, 'superposicao', { 'fonte2.v': 0 }), 0.3, 'voltimetro1'),
  [`${C1}/superposicao/1`]: () => { const s = corrida(montar([['corrente', { i: 3 }], ['corrente', { i: 1 }], ['resistor', { r: 2 }]], ['corrente1.sai resistor1.a', 'corrente2.sai resistor1.a', 'corrente1.entra resistor1.b', 'corrente2.entra resistor1.b']), 1e-3); return (s.tensao('resistor1', 'a') - s.tensao('resistor1', 'b')) ** 2 / 2; },
  [`${C1}/thevenin/0`]: () => { const p = pratica(C1, 'thevenin'), a = new Analise(p, 'resistor3'); return a.thevenin(...a.porta(p.pecas.find((q) => q.id === 'resistor3')!), 0).v.re; },
  [`${C1}/thevenin/1`]: () => { const p = pratica(C1, 'thevenin'), a = new Analise(p, 'resistor3'); return a.thevenin(...a.porta(p.pecas.find((q) => q.id === 'resistor3')!), 0).z!.re; },
  [`${C1}/thevenin/2`]: () => Math.max(...[500, 1000, 1500, 1900, 2000, 2100, 3000, 5000].map((r) => ler(pratica(C1, 'thevenin', { 'resistor3.r': r }), 0.01, 'voltimetro1') ** 2 / r)),
  [`${C1}/fasores/0`]: () => 10 / modulo(ac(C1, 'fasores')('R1').i!),
  [`${C1}/fasores/1`]: () => { const i = ac(C1, 'fasores')('R1').i!; return -Math.atan2(i.im, i.re) * 180 / Math.PI; },
  [`${C1}/fasores/2`]: () => { const p = montar([['gerador', { amp: 1, f: 60 }], ['capacitor', { c: 1e-5 }]], ['gerador1.+ capacitor1.a', 'gerador1.− capacitor1.b']); return 1 / modulo(new Analise(p).linhas(60).find((l) => l.nome === 'C1')!.i!); },
  [`${C1}/potencia/0`]: () => ler(cargaRL(), 1, 'wattimetro1'),
  [`${C1}/potencia/1`]: () => { const s = corrida(cargaRL(), 1); return s.leitura('wattimetro1') / (220 * s.leitura('amperimetro1')); },
  // Com o capacitor certo, a corrente cai ao mínimo, P/V.
  [`${C1}/potencia/2`]: () => { const p = cargaRL(); p.pecas.at(-1)!.v.on = 1; const s = corrida(p, 1); assert.ok(Math.abs(s.leitura('amperimetro1') - 580.8 / 220) < 0.02, String(s.leitura('amperimetro1'))); return 40 * (580.8 / 30) / (120 * Math.PI * 48400); },
  [`${C1}/trifasico/0`]: () => { const p = pratica(C1, 'trifasico', { 'resistor3.r': 10 }); return modulo(new Analise(p).linhas(60).find((l) => l.nome === 'R1')!.i!) / Math.SQRT2; },
  [`${C1}/trifasico/1`]: () => 3 * 10 * modulo(new Analise(pratica(C1, 'trifasico', { 'resistor3.r': 10 })).linhas(60).find((l) => l.nome === 'R1')!.i!) ** 2 / 2,
  [`${C1}/trifasico/2`]: () => ler(pratica(C1, 'trifasico'), 0.3, 'amperimetro1'),
  [`${DIG}/combinacionais/0`]: () => { const s = corrida(montar([['ci74283'], ...['A1', 'A2', 'A4', 'B2', 'B3'].map((): [string, Record<string, number>] => ['nivel', { on: 1 }])], ['A1', 'A2', 'A4', 'B2', 'B3'].map((k, i) => `nivel${i + 1}.Y ci742831.${k}`)), 1e-3); return [1, 2, 3, 4].reduce((x, k) => x + (s.tensao('ci742831', `S${k}`) > 2.5 ? 2 ** (k - 1) : 0), 0); },
  [`${DIG}/flip-flops/0`]: () => {
    // Mede a divisão nos três estágios da prática e estende para dez.
    const s = new Simulacao(pratica(DIG, 'flip-flops')); let n = 0, antes = false;
    for (let t = 0.01; t < 4; t += 0.01) { s.rodar(t); const v = s.tensao('fft3', 'Q') > 2.5; if (v && !antes) n++; antes = v; }
    assert.equal(n, 4, '1 Hz em 4 s'); return 1e6 / (8 / (n / 4)) / divide(7);
  },
  [`${DIG}/flip-flops/1`]: () => { let n = 0; while (divide(n) < 32768) n++; return n; },
  [`${DIG}/contador/0`]: () => { let n = 0; while (divide(n) < 1000) n++; return n; },
  [`${C2}/amp-op/0`]: () => { const p = pratica(C2, 'amp-op', { 'resistor2.r': 22000, 'gerador1.amp': 0.2 }), s = new Simulacao(p); let m = 0; for (let t = 1e-3; t < 4e-3; t += 1e-5) { s.rodar(t); m = Math.max(m, vCanal(s)); } return m; },
  [`${C2}/amp-op/1`]: () => { const s = corrida(montar([['fonte', { v: 0.2 }], ['ampop'], ['resistor', { r: 1000 }], ['resistor', { r: 22000 }]], ['fonte1.+ ampop1.+', 'ampop1.− resistor1.a', 'resistor1.b fonte1.−', 'resistor2.a ampop1.−', 'resistor2.b ampop1.saída']), 0.01); return s.tensao('ampop1', 'saída') / 0.2; },
  [`${C2}/primeira-ordem/0`]: () => vCanal(corrida(pratica(C2, 'primeira-ordem', { 'resistor1.r': 2200 }), 2e-3)),
  [`${C2}/primeira-ordem/1`]: () => { const s = new Simulacao(pratica(C2, 'primeira-ordem', { 'resistor1.r': 2200 })); let t = 0; while (vCanal(s) < 4) s.rodar(t += 1e-5); return t; },
  [`${C2}/segunda-ordem/0`]: () => { const passa = (r: number) => { const s = new Simulacao(pratica(C2, 'segunda-ordem', { 'resistor1.r': r })); let m = 0; for (let t = 1e-5; t < 3e-3; t += 1e-5) { s.rodar(t); m = Math.max(m, vCanal(s)); } return m > 5 + 1e-4; }; assert.ok(passa(170) && !passa(202)); return 200; },
  [`${C2}/segunda-ordem/1`]: () => { const s = new Simulacao(pratica(C2, 'segunda-ordem')); let m = 0; for (let t = 1e-6; t < 2e-3; t += 1e-6) { s.rodar(t); m = Math.max(m, vCanal(s)); } return m; },
  [`${C2}/frequencia/0`]: () => busca((r) => bode(pratica(C2, 'frequencia', { 'resistor1.r': r }), 1000) - Math.SQRT1_2, 100, 1e4),
  [`${C2}/frequencia/1`]: () => 20 * Math.log10(bode(pratica(C2, 'frequencia'), 10 / (2 * Math.PI * 1000 * 1e-7))),
  [`${C2}/ressonancia/0`]: () => { let f = 0, m = 0; for (let k = 4000; k < 6000; k++) { const g = bode(pratica(C2, 'ressonancia'), k); if (g > m) { m = g; f = k; } } return f; },
  [`${C2}/ressonancia/1`]: () => { const g = (f: number) => bode(pratica(C2, 'ressonancia'), f) - Math.SQRT1_2; return 5032.9 / (busca(g, 5033, 2e4) - busca(g, 1000, 5033)); },
  [`${C2}/quadripolos/0`]: () => { const s = corrida(montar([['corrente', { i: 0.01 }], ['resistor', { r: 100 }], ['resistor', { r: 200 }], ['resistor', { r: 300 }]], ['corrente1.sai resistor3.b', 'resistor3.a resistor2.a', 'resistor1.b resistor2.a', 'resistor2.b corrente1.entra']), 1e-3); return (s.tensao('resistor3', 'b') - s.tensao('resistor2', 'b')) / 0.01; },
  [`${C2}/quadripolos/1`]: () => { const p = pratica(C2, 'quadripolos'); p.pecas.push({ id: 'resistor4', tipo: 'resistor', x: 0, y: 0, rot: 0, v: { r: 500 } }); p.fios.push({ a: { peca: 'resistor4', pino: 'a' }, b: { peca: 'voltimetro2', pino: '+' }, dobras: [] }, { a: { peca: 'resistor4', pino: 'b' }, b: { peca: 'voltimetro2', pino: '−' }, dobras: [] }); return ler(p, 0.01, 'voltimetro2'); },
  [`${EMB}/saida-digital/0`]: async () => { const u = new Uno(await hexDe('void setup(){pinMode(13,OUTPUT);} void loop(){digitalWrite(13,HIGH);delay(250);digitalWrite(13,LOW);delay(750);}')); let n = 0, antes = false; for (let t = 0.001; t < 4; t += 0.001) { u.executarAte(t); const v = u.saida('13').v > 2.5; if (v && !antes) n++; antes = v; } return n / 4; },
  [`${EMB}/saida-digital/1`]: async () => ler(montar([['uno'], ['resistor', { r: 220 }], ['amperimetro'], ['led']], ['uno1.13 resistor1.a', 'resistor1.b amperimetro1.+', 'amperimetro1.− led1.a', 'led1.b uno1.GND']), 0.3, 'amperimetro1', await hexDe('void setup(){pinMode(13,OUTPUT);digitalWrite(13,HIGH);} void loop(){}')),
  [`${EMB}/botao/0`]: () => { const p = montar([['fonte', { v: 5 }], ['resistor', { r: 1e4 }], ['amperimetro'], ['botao', { on: 1 }]], ['fonte1.+ resistor1.a', 'resistor1.b amperimetro1.+', 'amperimetro1.− botao1.a', 'botao1.b fonte1.−']); p.pecas[3].v.on = 1; return ler(p, 0.3, 'amperimetro1'); },
  [`${EMB}/botao/1`]: () => { let n = 1, t = 0; while (t < 5) { t++; n++; } return n; },
  [`${EMB}/adc/0`]: async () => { const s = new Simulacao(pratica(EMB, 'adc', { 'pot1.pos': 60 }), await hexDe('void setup(){Serial.begin(115200);Serial.print(analogRead(A0));} void loop(){}')); let t = ''; (s.uno as Uno).aoEnviar = (b) => { t += String.fromCharCode(b); }; s.rodar(0.05); return Number(t); },
  [`${EMB}/adc/1`]: () => (100 / 1024) * 1.1, // 1,1 V em 1024 degraus, a 100 °C por volt
  [`${EMB}/pwm/0`]: async () => ler(pratica(EMB, 'pwm'), 1.2, 'voltimetro1', await hexDe(projetoDe(licao(EMB, 'pwm')).codigo)),
  [`${EMB}/pwm/1`]: () => { const s = (c: number) => ler(montar([['gerador', { onda: 'quadrada', amp: 4.5, dc: 4.5, f: 490, ciclo: c }], ['voltimetro']], ['gerador1.+ voltimetro1.+', 'gerador1.− voltimetro1.−']), 0.3, 'voltimetro1'); return busca((c) => s(c) - 6, 10, 90); },
  [`${EMB}/serial/0`]: async () => { const u = new Uno(await hexDe('void setup(){Serial.begin(9600);Serial.print("ABCDEFGHIJKLMNOPQRSTU");} void loop(){}')), ts: number[] = []; u.aoEnviar = () => ts.push(u.tempo); u.executarAte(0.1); assert.equal(ts.length, 21); return ts[20] - ts[0]; },
  [`${EMB}/serial/1`]: () => { let n = 0; for (let bits = 0; bits + 10 <= 115200; bits += 10) n++; return n; },
  [`${EMB}/interrupcao/0`]: async () => { const cod = projetoDe(licao(EMB, 'interrupcao')).codigo; const vezes = async (c: string) => { const u = new Uno(await hexDe(c)); let n = 0, antes = u.saida('13').v; for (let t = 1e-3; t < 2.05; t += 1e-3) { u.executarAte(t); const v = u.saida('13').v; if (v !== antes) n++; antes = v; } return n; };
    assert.equal(await vezes(cod), 4, 'a prática troca a cada 0,5 s'); assert.equal(await vezes(cod.replace('(1 << CS12)', '(1 << CS11) | (1 << CS10)').replace('31249', '24999')), 20); return 24999; },
  [`${EMB}/interrupcao/1`]: async () => { const u = new Uno(await hexDe('volatile byte n; ISR(TIMER1_OVF_vect){ if (++n == 2) PORTB |= 32; else PORTB &= ~32; } void setup(){ DDRB |= 32; TCCR1A=0; TCCR1B=(1<<CS12)|(1<<CS10); TCNT1=0; TIMSK1=1<<TOIE1; } void loop(){}')); let t = 0; while (u.saida('13').v < 2.5 && t < 10) u.executarAte(t += 1e-3); return t / 2; },
  [`${EMB}/8086/0`]: async () => { const k = await al('org 100h\nmov ax,1234h\nmov ds,ax\nmov byte ptr [10h],5Ah\nmov ax,4c00h\nint 21h'); return [...k.cpu.mem].findIndex((b, i) => i > 0x10000 && b === 0x5a); },
  [`${EMB}/8086/1`]: async () => (await al('org 100h\nmov al,200\nadd al,100\nhlt')).cpu.r[0] & 255,
  [`${EMB}/8255/0`]: () => { assert.match(projetoDe(licao(EMB, '8255')).codigo, /82h\s*; porta A saída, porta B entrada/); return 0b10000010; },
  [`${EMB}/8255/1`]: () => 128 + 16 + 8 + 2 + 1,
  [`${ELT}/retificador/0`]: () => ler(montar([['gerador', { amp: 1200, f: 60 }], ['diodo'], ['resistor', { r: 1e5 }], ['voltimetro']], ['gerador1.+ diodo1.a', 'diodo1.b resistor1.a', 'resistor1.b gerador1.−', 'voltimetro1.+ resistor1.a', 'voltimetro1.− resistor1.b']), 0.3, 'voltimetro1') / 100,
  [`${ELT}/retificador/1`]: () => { const s = new Simulacao(pratica(ELT, 'retificador', { 'capacitor1.c': 1e-3 })); let a = 1e9, b = 0; for (let t = 0.3; t < 0.35; t += 1e-4) { s.rodar(t); a = Math.min(a, vCanal(s)); b = Math.max(b, vCanal(s)); } return b - a; },
  [`${ELT}/zener/0`]: () => ler(pratica(ELT, 'zener'), 0.3, 'amperimetro1'),
  // Sem o joelho do zener: a carga em que o divisor sozinho dá 5,1 V.
  [`${ELT}/zener/1`]: () => busca((r) => divisorV(12, 470, r) - 5.1, 100, 1000),
  [`${ELT}/polarizacao/0`]: () => { const p = pratica(ELT, 'polarizacao', { 'npn1.beta': 5000 }); return new Analise(p).linhas(0).find((l) => l.nome === 'R4')!.v.re / 1000; },
  [`${ELT}/polarizacao/1`]: () => { const l = new Analise(pratica(ELT, 'polarizacao', { 'npn1.beta': 5000 })).linhas(0); return 12 - l.find((k) => k.nome === 'R3')!.v.re; },
  [`${ELT}/pequenos-sinais/0`]: () => bode(ec(4700, 1e6), 1000),
  [`${ELT}/pequenos-sinais/1`]: () => { const p = ec(4700, 1e6), a = new Analise(p); return 1e-3 / modulo(a.linhas(1000).find((l) => l.nome.startsWith('G'))!.i!); },
  [`${ELT}/chave/0`]: () => { const s = corrida(montar([['fonte', { v: 5 }], ['rele'], ['amperimetro']], ['fonte1.+ amperimetro1.+', 'amperimetro1.− rele1.A1', 'rele1.A2 fonte1.−']), 0.5); return s.leitura('amperimetro1'); },
  [`${ELT}/chave/1`]: () => { const rb = 4.3 / (2 * 5 / 70 / 100), s = corrida(montar([['fonte', { v: 5 }], ['resistor', { r: rb }], ['npn', { beta: 100 }], ['resistor', { r: 70 }]], ['fonte1.+ resistor1.a', 'resistor1.b npn1.B', 'fonte1.+ resistor2.a', 'resistor2.b npn1.C', 'npn1.E fonte1.−']), 1e-3); assert.ok(s.tensao('npn1', 'C') - s.tensao('npn1', 'E') < 0.3, 'saturado'); return (5 - (s.tensao('npn1', 'B') - s.tensao('npn1', 'E'))) / (2 * 5 / 70 / 100); },
  ...CONFERE_CONTROLE,
  ...CONFERE_POTENCIA,
  ...CONFERE_ENERGIA,
  ...CONFERE_INSTALACOES,
  ...CONFERE_ONDAS,
};

// Aqui a conta do livro é aproximada de propósito: LED de 2 V, pino sem resistência, ondulação em linha reta.
const APROXIMADO = new Set([`${LAB}/led/0`, `${EMB}/saida-digital/1`, `${ELT}/retificador/1`, `${POT}/diodo-mono/1`]);

test('todo exercício numérico confere com o simulador', async () => {
  const usados = new Set<string>(), erros: string[] = [];
  for (const [cod, ls] of Object.entries(LICOES)) for (const l of ls) for (const [i, e] of l.exercicios.entries()) {
    if ('logica' in e) continue;
    const k = `${cod}/${l.id}/${i}`; usados.add(k);
    if (!CONFERE[k]) { erros.push(`${k}: sem conferência`); continue; }
    let v = NaN; try { v = await CONFERE[k](); } catch (x) { erros.push(`${k}: ${(x as Error).message}`); continue; }
    if (!(Math.abs(v - e.resposta) <= Math.abs(e.resposta) * (APROXIMADO.has(k) ? 0.08 : e.tol || (e.tol === 0 ? 0 : 0.01)) + 1e-9)) erros.push(`${k}: o app dá ${v}, a lição diz ${e.resposta}`);
  }
  for (const k of Object.keys(CONFERE)) if (!usados.has(k)) erros.push(`${k}: conferência sem exercício`);
  assert.deepEqual(erros, []);
});

test('o número escrito na resolução é o da resposta, e a correção aceita', () => {
  const erros: string[] = [];
  for (const ls of Object.values(LICOES)) for (const l of ls) for (const e of l.exercicios) {
    if ('logica' in e) { if (!corrigir(e, e.logica).certo) erros.push(e.pergunta); if (!e.resolucao.replace(/\s/g, '').includes(e.logica.replace(/\s/g, ''))) erros.push(`resolução sem ${e.logica}`); continue; }
    assert.ok(corrigir(e, String(e.resposta).replace('.', ',')).certo, e.pergunta);
    // Algum "número unidade" da resolução tem de ser aceito como resposta.
    const nums = e.resolucao.replace(/[−]/g, '-').replace(/(\d) (?=\d{3}(?!\d))/g, '$1').match(/-?[\dA-F]+(?:,\d+)?h?(?: ?[pµnmkMG])?(?=\s?[ΩVAWHFzs°%d]|\b)/g) ?? [];
    if (!nums.some((n) => { const v = lerResposta(n); return v !== null && corrigir(e, n).certo; })) erros.push(`${e.pergunta} → ${nums.join(' | ')}`);
  }
  assert.deepEqual(erros, []);
});

test('correção: aceita jeitos de escrever e explica o erro', () => {
  const r = { pergunta: '', unidade: 'A', resposta: 4e-3, resolucao: '' }, f = { pergunta: '', logica: 'A + BC', resolucao: '' };
  for (const t of ['4m', '4 mA', '0,004', '0.004', '4,05 mA']) assert.ok(corrigir(r, t).certo, t);
  assert.match(corrigir(r, '4').dica, /prefixo/); assert.match(corrigir(r, '-4m').dica, /sinal/); assert.match(corrigir(r, 'x').dica, /número/); assert.ok(!corrigir(r, '5m').certo);
  assert.equal(lerResposta('12350h'), 0x12350); assert.equal(lerResposta('0x82'), 130); assert.ok(Math.abs(lerResposta('20,8 ms')! - 20.8e-3) < 1e-9);
  for (const t of ['A+BC', 'CB + A', 'F = A + B*C']) assert.ok(corrigir(f, t).certo, t);
  assert.match(corrigir(f, '(A+B)(A+C)').dica, /simples/); assert.match(corrigir(f, 'A+B').dica, /tabela/); assert.match(corrigir(f, 'A+').dica, /terminou/); assert.match(corrigir(f, 'm(1,2)').dica, /expressão/);
  assert.ok(!corrigir({ pergunta: '', logica: "A'B + AB'", resolucao: '' }, 'A ⊕ B').certo);
});

test('as respostas lógicas são mínimas', () => {
  for (const [ms, resp] of [['m(1,3,5,7)', 'C'], ['m(0,2,8,10)', "B'D'"], ['m(3,5,6,7)', 'BC + AC + AB']] as const) { const f = lerFuncao(ms); assert.equal(produtos(f.vars, minimizar(f.vars.length, f.saida)), resp); }
  const f = lerFuncao('m(5) d(6,7)'); assert.equal(produtos(f.vars, minimizar(3, f.saida)), 'AC');
});

test('lições: ementa existe, contas bem escritas e práticas rodam sem aviso', async () => {
  const jaTestados = new Set(EXEMPLOS.map((e) => e.projeto().nome));
  for (const [cod, ls] of Object.entries(LICOES)) {
    assert.ok(EMENTAS.some((e) => e.codigo === cod), cod); assert.equal(new Set(ls.map((l) => l.id)).size, ls.length);
    for (const l of ls) {
      for (const t of [...l.teoria, ...l.exercicios.flatMap((e) => [e.pergunta, e.resolucao])]) { const s = escrever(t); assert.doesNotMatch(s.replace(/<[^>]*>|INPUT_PULLUP|\[[nk\d]( ?− ?[k\d])?\]/g, ''), /\/\/|[{}[\]_^]/, `${l.id}: ${s}`); }
      if (!('projeto' in l.pratica)) { const q = l.pratica, f = FERRAMENTAS.find((k) => k.id === q.ferramenta); assert.ok(f, q.ferramenta); for (const k of Object.keys(q.v ?? {})) assert.ok(f.campos.some((c) => c.id === k), `${q.ferramenta}.${k}`); calcular(q.ferramenta, q.v); continue; }
      const p = lerProjeto(JSON.stringify(l.pratica.projeto()));
      if (jaTestados.has(p.nome)) continue;
      const placa = p.pecas.some((q) => TIPOS[q.tipo].placa), s = corrida(p, 0.1, placa ? (await firmware(p.codigo, p.abas)).hex : undefined);
      assert.deepEqual([...s.avisos], [], l.id);
      // Todo pino das peças de dois terminais está ligado.
      const ligados = new Set(p.fios.flatMap((f) => [`${f.a.peca}.${f.a.pino}`, `${f.b.peca}.${f.b.pino}`]));
      for (const q of p.pecas) if (TIPOS[q.tipo].pinos.length <= 2) for (const k of TIPOS[q.tipo].pinos) assert.ok(ligados.has(`${q.id}.${k.n}`), `${l.id}: ${q.id}.${k.n} solto`);
    }
  }
});
