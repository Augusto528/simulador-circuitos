import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Simulacao } from '../src/simulacao.ts';
import { CENAS, freqRelaxacao, limiteDetector, onda, partePotencia, sobressinal } from '../src/vitrine.ts';
import { perto } from './util.ts';

const cena = (nome: RegExp) => CENAS.find((c) => nome.test(c.nome))!;
const media = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;

test('RLC: o sobressinal bate com exp(−πζ/√(1−ζ²))', () => {
  for (const r of [60, 100, 140]) {
    const z = (r / 2) * Math.sqrt(1e-6 / 10e-3), conta = 100 * Math.exp((-Math.PI * z) / Math.sqrt(1 - z * z)), s = sobressinal(onda(cena(/RLC/), r).v[0]);
    assert.ok(Math.abs(s - conta) < 0.5, `${r} Ω: ${s} e ${conta}`);
  }
  assert.ok(sobressinal(onda(cena(/RLC/), 300).v[0]) < 0.01);
});

test('dimmer: potência medida na onda = 1 − α/π + sen 2α/2π', () => {
  for (const a of [30, 90, 135]) perto(media(onda(cena(/Dimmer/), a).v[0].map((x) => x * x)) / (180 * 180 / 2), partePotencia(a), 0.02);
});

test('ponte: ondulação perto de Vp/(2fRC) e saída sempre positiva', () => {
  for (const c of [400e-6, 1000e-6]) {
    const v = onda(cena(/ponte/), c).v[0], pp = Math.max(...v) - Math.min(...v), conta = Math.max(...v) / (2 * 60 * 100 * c);
    assert.ok(pp < conta && pp > 0.7 * conta, `${pp} e ${conta}`); // a conta supõe descarga pelo meio ciclo inteiro: é o teto
    assert.ok(Math.min(...v) > 8);
  }
});

test('oscilador de relaxação: T = 2RC·ln 3', () => {
  for (const r of [3000, 6000]) {
    const { t, v: [v] } = onda(cena(/Oscilador/), r), sobe = t.filter((_, i) => i && v[i - 1] < 0 && v[i] >= 0);
    perto((sobe.length - 1) / (sobe.at(-1)! - sobe[0]), freqRelaxacao(r, 1e-6), 0.02 * freqRelaxacao(r, 1e-6));
  }
});

test('batimento, distorção e rádio: a frase diz o que a onda mostra', () => {
  const b = onda(cena(/Batimento/), 110), em = (t: number) => Math.max(...b.v[0].filter((_, i) => Math.abs(b.t[i] - t) < 0.006).map(Math.abs));
  assert.ok(em(0.05) < 0.8 && em(0.1) > 3.8 && em(0.15) < 0.8); // 10 Hz de diferença: some em 50 ms e em 150 ms
  const d = cena(/Distorção/), corte = Math.max(...onda(d, 10).v[0]);
  assert.ok(corte > 5.4 && corte < 6, String(corte)); assert.match(d.frase(3, onda(d, 3)), /limpo/); assert.match(d.frase(10, onda(d, 10)), /cortam/);
  const a = cena(/Rádio/), erro = (c: number) => { const { t, v: [v] } = onda(a, c); return Math.max(...v.map((x, i) => x - 5 * (1 + 0.5 * Math.cos(2 * Math.PI * 100 * (0.01 + t[i]))))); };
  perto(limiteDetector(0.5, 100), 2.757e-3, 1e-6);
  assert.ok(erro(100e-9) < 0.5, String(erro(100e-9))); assert.ok(erro(600e-9) > erro(200e-9) + 0.5, `${erro(600e-9)} e ${erro(200e-9)}`); // acima do limite fica preso no alto
});

test('todas as cenas: abrem, rodam sem aviso e cabem na tela em todo o curso', () => {
  for (const c of CENAS) {
    for (const x of [c.min, c.padrao, c.max]) {
      const v = x * (c.escala ?? 1), t0 = performance.now(), o = onda(c, v), ms = performance.now() - t0;
      assert.ok(o.v.flat().every((y) => y >= c.y[0] && y <= c.y[1]), `${c.nome} ${x}: ${Math.min(...o.v.flat())} a ${Math.max(...o.v.flat())}`);
      assert.ok(c.frase(v, o).length > 20); assert.ok(ms < 1500, `${c.nome}: ${ms} ms`);
      console.log(c.nome, x, `${ms.toFixed(0)} ms`, c.frase(v, o));
    }
    const s = new Simulacao(c.projeto(c.padrao * (c.escala ?? 1)));
    s.rodar(0.05); s.medir();
    assert.deepEqual([...s.avisos], [], c.nome);
  }
});
