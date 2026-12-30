import test from 'node:test';
import assert from 'node:assert/strict';
import { EXEMPLOS } from '../src/exemplos.ts';
import { exemploBlink } from '../src/projeto.ts';
import { velocidade } from '../src/esquema.ts';
import { Simulacao } from '../src/simulacao.ts';
import { descrever } from '../src/telaFio.ts';
import { hexDe, montar, perto } from './util.ts';

const medir = (s: Simulacao, k: number, t = 0.25) => { s.medirFio(k); s.rodar(s.circ.t + t); return s.leituraFio()!; };

test('fio num divisor com dois ramos: tensão, corrente com sentido e potência', () => {
  // 10 V, 1 kΩ em série com 2 kΩ // 2 kΩ: 5 mA no total, 2,5 mA em cada ramo e 5 V no meio.
  const p = montar([['fonte', { v: 10 }], ['resistor', { r: 1000 }], ['resistor', { r: 2000 }], ['resistor', { r: 2000 }], ['terra']],
    ['fonte1.+ resistor1.a', 'resistor1.b resistor2.a', 'resistor2.a resistor3.a', 'resistor3.b resistor2.b', 'fonte1.− resistor2.b', 'fonte1.− terra1.terra']);
  const s = new Simulacao(p);
  const [f, meio, ramo, volta, retorno, terra] = p.fios.map((_, k) => medir(s, k));
  perto(f.v.media, 10, 1e-6); perto(f.i!.media, 5e-3, 1e-8); perto(f.p, 0.05, 1e-7);
  perto(meio.v.media, 5, 1e-5); perto(meio.i!.media, 5e-3, 1e-8);
  perto(ramo.i!.media, 2.5e-3, 1e-8); perto(volta.i!.media, 2.5e-3, 1e-8);
  perto(retorno.i!.media, -5e-3, 1e-8); // da fonte para o resistor: o real é o contrário
  perto(terra.i!.media, 0, 1e-8);
});

test('senoide num fio: média zero, RMS = pico/√2', () => {
  const s = new Simulacao(montar([['gerador', { onda: 'seno', amp: 10, dc: 0, f: 60 }], ['resistor', { r: 100 }]], ['gerador1.+ resistor1.a', 'gerador1.− resistor1.b']));
  const l = medir(s, 0);
  perto(l.v.media, 0, 0.01); perto(l.v.rms, 10 / Math.SQRT2, 0.01); perto(l.i!.rms, 0.1 / Math.SQRT2, 1e-4); perto(l.p, 0.5, 2e-3); perto(l.v.max, 10, 0.01);
});

test('fios em anel: a corrente não é inventada, a tensão vale', () => {
  const p = montar([['fonte', { v: 9 }], ['resistor'], ['resistor']], ['fonte1.+ resistor1.a', 'resistor1.a resistor2.a', 'resistor2.a fonte1.+', 'resistor1.b fonte1.−', 'resistor2.b fonte1.−']);
  const l = medir(new Simulacao(p), 1);
  assert.equal(l.i, null); assert.match(l.motivo, /outro caminho/); perto(l.v.media, 9, 1e-6);
});

test('base do transistor e LED no Arduino: o fio leva a corrente da peça', async () => {
  // Base por 100 kΩ em 5 V: corrente do resistor = corrente do fio até a base.
  const q = montar([['fonte', { v: 5 }], ['resistor', { r: 1e5 }], ['npn'], ['resistor', { r: 1000 }], ['terra']],
    ['fonte1.+ resistor1.a', 'resistor1.b npn1.B', 'fonte1.+ resistor2.a', 'resistor2.b npn1.C', 'npn1.E terra1.terra', 'fonte1.− terra1.terra']);
  const s = new Simulacao(q), ib = medir(s, 1), ic = medir(s, 3), ie = medir(s, 4);
  perto(ib.i!.media, (5 - ib.v.media) / 1e5, 1e-9); perto(ic.i!.media, (5 - ic.v.media) / 1000, 1e-8);
  perto(ie.i!.media, ib.i!.media + ic.i!.media, 1e-8);
  const p = exemploBlink(), u = new Simulacao(p, await hexDe(p.codigo));
  u.rodar(0.2);
  for (const k of p.fios.keys()) { const l = medir(u, k, 0.21); perto(Math.abs(l.i!.media), u.correnteAgora('led1'), 1e-6); }
});

test('nos exemplos sem placa, o fio sozinho num resistor leva a corrente do resistor', () => {
  let conferidos = 0;
  for (const e of EXEMPLOS) {
    if (e.grupo !== 'circuitos') continue;
    const p = e.projeto(), pontas = (id: string) => p.fios.flatMap((f, k) => (f.a.peca === id && f.a.pino === 'a' ? [[k, 1]] : f.b.peca === id && f.b.pino === 'a' ? [[k, -1]] : []));
    const r = p.pecas.find((q) => q.tipo === 'resistor' && pontas(q.id).length === 1);
    if (!r) continue;
    const [[k, sinal]] = pontas(r.id), s = new Simulacao(p), l = medir(s, k, 2.1);
    if (!l.i || l.i.max - l.i.min > 1e-9) continue; // só o que já assentou: a leitura é média, a da peça é do instante
    perto(-l.i.media * sinal, s.correnteAgora(r.id), 1e-7); conferidos++;
  }
  assert.ok(conferidos >= 2, `só ${conferidos}`);
});

test('cartão do fio: sentido, unidades e o que não se sabe', () => {
  const g = (x: number) => ({ media: x, rms: Math.abs(x), min: x, max: x });
  const d = Object.fromEntries(descrever({ v: g(5), i: g(-0.01), p: -0.05, motivo: '' }, true, ['R1', 'D1']));
  assert.deepEqual(d, { Tensão: '5 V', Corrente: '10 mA', Sentido: 'D1 → R1', Potência: '50 mW', 'Tensão ÷ corrente': '500 Ω' });
  const ac = Object.fromEntries(descrever({ v: { media: 0, rms: 7.07, min: -10, max: 10 }, i: { media: 1e-9, rms: 0.0707, min: -0.1, max: 0.1 }, p: 0.5, motivo: '' }, true, ['A', 'B']));
  assert.equal(ac.Sentido, 'vai e volta'); assert.equal(ac['Corrente RMS'], '70,7 mA');
  assert.deepEqual(descrever({ v: g(9), i: null, p: 0, motivo: 'porque' }, true, ['', '']), [['Tensão', '9 V'], ['Corrente', 'porque']]);
});

test('corrente de todos os fios de uma vez, para a animação', () => {
  const p = montar([['fonte', { v: 10 }], ['resistor', { r: 1000 }], ['resistor', { r: 2000 }], ['resistor', { r: 2000 }], ['terra']],
    ['fonte1.+ resistor1.a', 'resistor1.b resistor2.a', 'resistor2.a resistor3.a', 'resistor3.b resistor2.b', 'fonte1.− resistor2.b', 'fonte1.− terra1.terra']);
  const s = new Simulacao(p);
  s.correntesFios(); s.rodar(0.01);
  s.correntesFios().forEach((c, k) => perto(c!.media, [5e-3, 5e-3, 2.5e-3, 2.5e-3, -5e-3, 0][k], 1e-7));
  assert.deepEqual(s.correntesFios(), []); // parado
  // Senoide de 10 V em 100 Ω: média zero e RMS de 70,7 mA em 3 períodos; os pontos vão e voltam.
  const a = new Simulacao(montar([['gerador', { onda: 'seno', amp: 10, dc: 0, f: 60 }], ['resistor', { r: 100 }]], ['gerador1.+ resistor1.a', 'gerador1.− resistor1.b']));
  a.correntesFios(); a.rodar(0.05);
  const [c] = a.correntesFios(); perto(c!.rms, 0.1 / Math.SQRT2, 1e-3); assert.equal(velocidade(c!.media, c!.rms), 'alternada');
  assert.equal(velocidade(1e-7, 1e-7), 0); assert.ok(velocidade(-0.01, 0.01) < velocidade(-1e-4, 1e-4)); assert.equal(velocidade(50, 50), 110);
});
