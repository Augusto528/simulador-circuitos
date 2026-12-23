import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Analise, cx, modulo } from '../src/analise.ts';
import { espectro, fft, harmonicas } from '../src/espectro.ts';
import { analogico, circuitoLC, emFir, emS, emZ, fir, iir, projetoSketch, secoes, type Faixa, type Pedido } from '../src/filtros.ts';
import { Simulacao } from '../src/simulacao.ts';
import { hexDe, montar, perto } from './util.ts';

const FAIXAS: Faixa[] = ['baixas', 'altas', 'faixa', 'rejeita'], db = (x: number) => 20 * Math.log10(x), ped = (m: Partial<Pedido> = {}): Pedido => ({ faixa: 'baixas', n: 4, ond: 0, f1: 1000, f2: 2000, fs: 8000, ...m });
const cortes = (p: Pedido) => (p.faixa === 'faixa' || p.faixa === 'rejeita' ? [p.f1, p.f2] : [p.f1]);

test('Butterworth: −3 dB no corte, no analógico, no IIR e na rede LC', () => {
  for (const faixa of FAIXAS) for (let n = 1; n <= 8; n++) {
    const p = ped({ faixa, n }), a = analogico(p), d = iir(p);
    for (const f of cortes(p)) { perto(db(modulo(emS(a, cx(0, 2 * Math.PI * f)))), -3.0103, 1e-6); perto(db(modulo(emZ(d, f, p.fs))), -3.0103, 1e-6); }
    assert.ok(a.polos.every((q) => q.re < 0) && d.polos.every((q) => modulo(q) < 1)); assert.equal(a.polos.length, faixa === 'baixas' || faixa === 'altas' ? n : 2 * n);
  }
  // Fórmula fechada em qualquer frequência: 1/√(1 + (f/fc)^2n)
  const a = analogico(ped({ n: 5 })); for (const f of [100, 700, 1500, 9000]) perto(modulo(emS(a, cx(0, 2 * Math.PI * f))), 1 / Math.sqrt(1 + (f / 1000) ** 10), 1e-12);
});

test('Chebyshev: ondula dentro da faixa e chega ao corte no fundo da ondulação', () => {
  for (const ond of [0.5, 1, 3]) for (const n of [2, 3, 5, 6]) {
    const h = (f: number) => db(modulo(emS(analogico(ped({ n, ond })), cx(0, 2 * Math.PI * f))));
    perto(h(1000), -ond, 1e-9); let lo = 0, hi = -9; for (let f = 1; f <= 1000; f++) { lo = Math.min(lo, h(f)); hi = Math.max(hi, h(f)); } perto(lo, -ond, 1e-4); perto(hi, 0, 1e-3);
  }
});

test('rede LC: o Bode do circuito é o do projeto, com 6 dB das terminações', () => {
  for (const faixa of FAIXAS) for (const [n, ond] of [[1, 0], [2, 0], [3, 0], [5, 0], [3, 1], [5, 0.5]]) {
    const p = ped({ faixa, n, ond }), c = circuitoLC(p, 50), a = new Analise(c), H = a.ganho(a.ramos.findIndex((e) => e.peca === 'gerador1'), ...a.porta(c.pecas.at(-1)!)), f = analogico(p);
    for (const w of [300, 990, 1000, 1400, 2000, 5000]) perto(modulo(H(w)) * 2, modulo(emS(f, cx(0, 2 * Math.PI * w))), 1e-6);
  }
  assert.throws(() => circuitoLC(ped({ ond: 1 }), 50), /ímpar/);
});

test('seções de 2ª ordem somam o mesmo filtro', () => {
  for (const faixa of FAIXAS) for (const n of [1, 3, 6]) {
    const p = ped({ faixa, n, ond: 1 }), f = iir(p), s = secoes(f), m1 = s.map(() => 0), m2 = s.map(() => 0);
    // Resposta ao impulso pelas seções; a transformada dela tem de dar H.
    const h = Array.from({ length: 4000 }, (_, k) => { let x = k ? 0 : 1; s.forEach(({ b, a }, i) => { const y = b[0] * x + m1[i]; m1[i] = b[1] * x - a[0] * y + m2[i]; m2[i] = b[2] * x - a[1] * y; x = y; }); return x; });
    for (const w of [50, 900, 1500, 3000]) perto(modulo(emFir(h, w, p.fs)), modulo(emZ(f, w, p.fs)), 1e-6);
  }
});

test('FIR: simétrico, −6 dB no corte e atenuação da janela', () => {
  for (const faixa of FAIXAS) { const p = ped({ faixa, n: 101 }), h = fir(p, 'Hamming'); h.forEach((x, i) => perto(x, h[100 - i], 1e-12)); for (const f of cortes(p)) perto(modulo(emFir(h, f, p.fs)), 0.5, 0.005); }
  const pior = (j: string) => { const h = fir(ped({ n: 51 }), j); let m = 0; for (let f = 1500; f <= 4000; f += 10) m = Math.max(m, modulo(emFir(h, f, 8000))); return db(m); };
  assert.ok(pior('Retangular') > -35 && pior('Hamming') < -50 && pior('Blackman') < -70, [pior('Retangular'), pior('Hamming'), pior('Blackman')].join());
  assert.throws(() => fir(ped({ n: 10 }), 'Hann'), /ímpar/); assert.throws(() => iir(ped({ f1: 5000 })), /Nyquist/); assert.throws(() => analogico(ped({ faixa: 'faixa', f2: 500 })), /maior/); assert.throws(() => analogico(ped({ n: 2.5 })), /ordem/);
});

test('sketch do IIR no Uno filtra como o projeto', async () => {
  const p = ped({ n: 2, f1: 50, fs: 1000 }), alvo = iir(p), proj = projetoSketch(p, secoes(alvo)), hex = await hexDe(proj.codigo);
  for (const f of [25, 100]) {
    const q = structuredClone(proj); q.pecas[1].v.f = f; q.pecas[1].v.amp = 2.4; // sinal grande: o degrau do PWM é de 20 mV
    q.osc = { ...q.osc!, base: 1e-2 };
    const s = new Simulacao(q, hex); s.rodar(0.25); const e = espectro(s.registro!, 0, 0.13, 0.25);
    perto(e.amp[Math.round(f / e.df)] / 2.4, modulo(emZ(alvo, f, 1000)) * Math.sin(Math.PI * f / 1000) / (Math.PI * f / 1000), 0.004); assert.equal((s.uno!.saida('13')).v, 0, 'coube no período');
  }
});

test('FFT contra a soma direta; espectro e harmônicas da onda quadrada', () => {
  const n = 64, x = Float64Array.from({ length: n }, (_, i) => Math.sin(i * i)), re = x.slice(), im = new Float64Array(n); fft(re, im);
  for (let k = 0; k < n; k++) { let a = 0, b = 0; x.forEach((v, i) => { a += v * Math.cos((2 * Math.PI * k * i) / n); b -= v * Math.sin((2 * Math.PI * k * i) / n); }); perto(re[k], a, 1e-9); perto(im[k], b, 1e-9); }
  const roda = (v: Record<string, number | string>) => { const p = montar([['gerador', { f: 100, amp: 1, ...v }], ['canal']], ['gerador1.+ canal1.+', 'gerador1.− canal1.−']); const s = new Simulacao(p); s.rodar(0.06); return s.registro!; };
  const q = harmonicas(roda({ onda: 'quadrada' }), 0, 0.01, 0.06)!;
  perto(q.f, 100, 0.1); [1, 3, 5, 7].forEach((h) => perto(q.amp[h - 1], 4 / Math.PI / h, 0.02)); [2, 4, 6].forEach((h) => perto(q.amp[h - 1], 0, 0.01)); perto(q.dht, 0.4834, 0.02);
  const s = harmonicas(roda({ dc: 2 }), 0, 0.01, 0.06)!; perto(s.dc, 2, 1e-3); perto(s.amp[0], 1, 1e-3); assert.ok(s.dht < 2e-3, String(s.dht));
  const e = espectro(roda({}), 0, 0.01, 0.06); perto(e.amp[Math.round(100 / e.df)], 1, 0.01);
});
