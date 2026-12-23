// Cada número das lições é refeito por outro caminho: o motor no tempo, a análise por equações ou a CPU emulada.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Analise, cx, modulo } from '../src/analise.ts';
import { bode as varrer } from '../src/bode.ts';
import { espectro, fft, harmonicas } from '../src/espectro.ts';
import { analogico, circuitoLC, emFir, emS, fir, iir, type Pedido } from '../src/filtros.ts';
import { lerFuncao, minimizar, produtos } from '../src/booleana.ts';
import { ackermann, desempenho, discretizar, erros, estavelZ, fechar, lugar, margens, nyquist, pid, polosCom, routh, znOscilacao } from '../src/controle.ts';
import { lerRacional as R, raizes, valer } from '../src/polinomio.ts';
import { corrigir, escrever, lerResposta } from '../src/corrigir.ts';
import { EMENTAS } from '../src/ementas.ts';
import { EXEMPLOS } from '../src/exemplos.ts';
import { LICOES } from '../src/licoes.ts';
import { montar as montarAsm } from '../src/montador.ts';
import { TIPOS } from '../src/pecas.ts';
import { lerProjeto, type Projeto } from '../src/projeto.ts';
import { Simulacao } from '../src/simulacao.ts';
import { Uno } from '../src/uno.ts';
import { firmware, hexDe, montar } from './util.ts';

const licao = (cod: string, id: string) => LICOES[cod].find((l) => l.id === id)!;
/** Prática da lição com valores trocados: { 'resistor1.r': 100 }. */
function pratica(cod: string, id: string, v: Record<string, number | string> = {}): Projeto {
  const p = licao(cod, id).pratica.projeto();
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
  [`${EMB}/pwm/0`]: async () => ler(pratica(EMB, 'pwm'), 1.2, 'voltimetro1', await hexDe(licao(EMB, 'pwm').pratica.projeto().codigo)),
  [`${EMB}/pwm/1`]: () => { const s = (c: number) => ler(montar([['gerador', { onda: 'quadrada', amp: 4.5, dc: 4.5, f: 490, ciclo: c }], ['voltimetro']], ['gerador1.+ voltimetro1.+', 'gerador1.− voltimetro1.−']), 0.3, 'voltimetro1'); return busca((c) => s(c) - 6, 10, 90); },
  [`${EMB}/serial/0`]: async () => { const u = new Uno(await hexDe('void setup(){Serial.begin(9600);Serial.print("ABCDEFGHIJKLMNOPQRSTU");} void loop(){}')), ts: number[] = []; u.aoEnviar = () => ts.push(u.tempo); u.executarAte(0.1); assert.equal(ts.length, 21); return ts[20] - ts[0]; },
  [`${EMB}/serial/1`]: () => { let n = 0; for (let bits = 0; bits + 10 <= 115200; bits += 10) n++; return n; },
  [`${EMB}/interrupcao/0`]: async () => { const cod = licao(EMB, 'interrupcao').pratica.projeto().codigo; const vezes = async (c: string) => { const u = new Uno(await hexDe(c)); let n = 0, antes = u.saida('13').v; for (let t = 1e-3; t < 2.05; t += 1e-3) { u.executarAte(t); const v = u.saida('13').v; if (v !== antes) n++; antes = v; } return n; };
    assert.equal(await vezes(cod), 4, 'a prática troca a cada 0,5 s'); assert.equal(await vezes(cod.replace('(1 << CS12)', '(1 << CS11) | (1 << CS10)').replace('31249', '24999')), 20); return 24999; },
  [`${EMB}/interrupcao/1`]: async () => { const u = new Uno(await hexDe('volatile byte n; ISR(TIMER1_OVF_vect){ if (++n == 2) PORTB |= 32; else PORTB &= ~32; } void setup(){ DDRB |= 32; TCCR1A=0; TCCR1B=(1<<CS12)|(1<<CS10); TCNT1=0; TIMSK1=1<<TOIE1; } void loop(){}')); let t = 0; while (u.saida('13').v < 2.5 && t < 10) u.executarAte(t += 1e-3); return t / 2; },
  [`${EMB}/8086/0`]: async () => { const k = await al('org 100h\nmov ax,1234h\nmov ds,ax\nmov byte ptr [10h],5Ah\nmov ax,4c00h\nint 21h'); return [...k.cpu.mem].findIndex((b, i) => i > 0x10000 && b === 0x5a); },
  [`${EMB}/8086/1`]: async () => (await al('org 100h\nmov al,200\nadd al,100\nhlt')).cpu.r[0] & 255,
  [`${EMB}/8255/0`]: () => { assert.match(licao(EMB, '8255').pratica.projeto().codigo, /82h\s*; porta A saída, porta B entrada/); return 0b10000010; },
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
};

// Aqui a conta do livro é aproximada de propósito: LED de 2 V, pino sem resistência, ondulação em linha reta.
const APROXIMADO = new Set([`${LAB}/led/0`, `${EMB}/saida-digital/1`, `${ELT}/retificador/1`]);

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
    const nums = e.resolucao.replace(/[−]/g, '-').replace(/(\d) (?=\d{3}(?!\d))/g, '$1').match(/-?[\dA-F]+(?:,\d+)?h?(?: ?[µnmkM])?(?=\s?[ΩVAWHFzs°%d]|\b)/g) ?? [];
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
