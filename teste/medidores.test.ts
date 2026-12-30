// Osciloscópio, medidores, ondas e curva I-V contra conta analítica.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { curvaIV } from '../src/curva.ts';
import { Simulacao } from '../src/simulacao.ts';
import { lerProjeto, OSC_PADRAO, type Osc } from '../src/projeto.ts';
import { Registro } from '../src/registro.ts';
import { maisNova } from '../src/versao.ts';
import { escala125 } from '../src/grafico.ts';
import { montar, perto } from './util.ts';

const osc = (o: Partial<Osc>): Osc => ({ ...OSC_PADRAO, ...o });
const onda = (v: Record<string, number | string>, o: Partial<Osc> = {}, t = 0.3) => {
  const p = montar([['gerador', v], ['resistor'], ['canal'], ['terra']],
    ['gerador1.+ resistor1.a', 'resistor1.b gerador1.−', 'gerador1.− terra1.terra', 'canal1.+ gerador1.+']);
  p.osc = osc(o);
  const s = new Simulacao(p);
  s.rodar(t);
  const r = s.registro!, t0 = r.inicioDaTela(0, o.borda ?? 1);
  return { r, t0, m: r.medir(0, t0, t0 + r.janela)! };
};

test('RC da seção 6 lido na tela: 3,161 V em 1 ms', () => {
  const p = montar([['fonte', { v: 5 }], ['resistor', { r: 1000 }], ['capacitor', { c: 1e-6 }], ['canal']],
    ['fonte1.+ resistor1.a', 'resistor1.b capacitor1.a', 'capacitor1.b fonte1.−', 'canal1.+ capacitor1.a', 'canal1.− fonte1.−']);
  p.osc = osc({ base: 5e-4, doInicio: true });
  const s = new Simulacao(p);
  s.rodar(0.02);
  const r = s.registro!;
  assert.ok(r.completo && r.fim < 5.1e-3 && r.inicioDaTela(0, 1) === 0);
  for (const t of [5e-4, 1e-3, 2e-3, 4e-3]) perto(r.valorEm(0, t)!, 5 * (1 - Math.exp(-t / 1e-3)), 0.01);
});

test('ondas: pico a pico, média, RMS e frequência', () => {
  const casos: [string, number][] = [['seno', 1 / Math.SQRT2], ['quadrada', 1], ['triangular', 1 / Math.sqrt(3)], ['serra', 1 / Math.sqrt(3)]];
  for (const [nome, k] of casos) {
    const { m } = onda({ onda: nome, amp: 4, f: 60, dc: 0 });
    perto(m.max, 4, 0.03); perto(m.min, -4, 0.03); perto(m.media, 0, 0.02); perto(m.rms, 4 * k, 0.02); perto(m.freq!, 60, 0.1);
  }
  // Pulso de 0 a 5 V com 25 %: média 1,25 V e RMS 5·√0,25 = 2,5 V
  const { m } = onda({ onda: 'quadrada', amp: 2.5, f: 100, dc: 2.5, ciclo: 25 });
  perto(m.media, 1.25, 0.03); perto(m.rms, 2.5, 0.03);
  assert.equal(onda({ onda: 'seno', amp: 0, dc: 3 }).m.freq, null);
});

test('gatilho para a onda na subida ou na descida; fase desloca', () => {
  for (const borda of [1, -1] as const) for (const t of [0.3, 0.3071, 0.3113]) {
    const { r, t0 } = onda({ onda: 'seno', amp: 4, f: 60 }, { borda }, t), tg = t0 + 0.1 * r.janela;
    perto(r.valorEm(0, tg)!, 0, 0.02);
    assert.ok(borda * (r.valorEm(0, tg + 1e-3)! - r.valorEm(0, tg)!) > 1);
  }
  const { r } = onda({ onda: 'seno', amp: 4, f: 50, fase: 90 }, { doInicio: true });
  perto(r.valorEm(0, 0.02)!, 4, 0.01); perto(r.valorEm(0, 0.005)!, 0, 0.05);
});

test('pico estreito não some quando a tela junta amostras, e a memória não estoura', () => {
  const r = new Registro(1, 1, false);
  for (let i = 1; i <= 2e5; i++) r.por(i * 5e-5, [i === 195000 ? 9 : 0]);
  assert.equal(r.n, 6000);
  assert.equal(r.medir(0, r.fim - 1, r.fim)!.max, 9);
  assert.ok(r.fim - r.comeco > 1.9);
});

test('voltímetro e amperímetro em RMS e wattímetro com carga RL', () => {
  // 10 V de pico, 60 Hz, 100 Ω + 0,2 H
  const p = montar([['gerador', { amp: 10, f: 60 }], ['wattimetro'], ['amperimetro', { modo: 'rms' }], ['resistor', { r: 100 }], ['indutor', { l: 0.2 }], ['voltimetro', { modo: 'rms' }]],
    ['gerador1.+ wattimetro1.I+', 'wattimetro1.I− amperimetro1.+', 'amperimetro1.− resistor1.a', 'resistor1.b indutor1.a', 'indutor1.b gerador1.−',
      'wattimetro1.V+ gerador1.+', 'wattimetro1.V− gerador1.−', 'voltimetro1.+ gerador1.+', 'voltimetro1.− gerador1.−']);
  const s = new Simulacao(p);
  s.rodar(0.5);
  const v = 10 / Math.SQRT2, i = v / Math.hypot(100, 2 * Math.PI * 60 * 0.2);
  perto(s.leitura('voltimetro1'), v, 0.005);
  perto(s.leitura('amperimetro1'), i, i * 2e-3);
  perto(s.leitura('wattimetro1'), i * i * 100, i * i * 100 * 4e-3);
  // Mudar um medidor no meio de uma janela recomeça a conta de todos: o fator de potência não pode sair torto.
  p.pecas[1].v.modo = 'fp'; s.atualizar('wattimetro1'); s.rodar(0.55);
  p.pecas[5].v.modo = 'media'; s.atualizar('voltimetro1');
  s.rodar(0.66);
  perto(s.leitura('wattimetro1'), 100 / Math.hypot(100, 2 * Math.PI * 60 * 0.2), 0.004);
  s.rodar(0.8);
  perto(s.leitura('voltimetro1'), 0, 0.01);
});

test('curva I×V: Ohm no resistor e Shockley no diodo', () => {
  for (const k of curvaIV({ tipo: 'resistor', v: { r: 220 } })) perto(k.i, k.v / 220, 1e-8);
  const d = curvaIV({ tipo: 'diodo', v: {} }, -1);
  for (const k of d) perto(k.i, 1e-14 * (Math.exp(k.v / 0.02585) - 1), 1e-9 + 1e-4 * Math.abs(k.i));
  assert.ok(d[0].v === -1 && d.at(-1)!.i > 0.05 && d.at(-1)!.v < 0.8);
});

test('ajustes do osciloscópio e projeto antigo', () => {
  const p = montar([['canal'], ['gerador']], []);
  p.osc = osc({ base: 1e-3, vdiv: 2, doInicio: true });
  assert.deepEqual(lerProjeto(JSON.stringify(p)).osc, p.osc);
  delete p.osc; delete p.pecas[1].v.fase; delete p.pecas[1].v.ciclo; // arquivo da 0.1
  assert.equal(lerProjeto(JSON.stringify(p)).pecas[1].v.ciclo, 50);
  assert.equal(lerProjeto(JSON.stringify({ ...p, osc: { base: 1e9, vdiv: -1, gatilho: 'x' } })).osc!.base, OSC_PADRAO.base);
  assert.throws(() => lerProjeto(JSON.stringify(montar(Array(5).fill(['canal']), []))), /4 canais/);
});

test('versão nova e número da versão igual nos dois lugares', () => {
  assert.ok(maisNova('v0.10', '0.2.0') && maisNova('v1.0', '0.9.9') && !maisNova('v0.2', '0.2.0') && !maisNova('v0.1', '0.2.0'));
  const pacote = JSON.parse(readFileSync('package.json', 'utf8')).version;
  assert.equal(`${/versionName "(.+)"/.exec(readFileSync('android/app/build.gradle', 'utf8'))![1]}.0`, pacote);
  assert.deepEqual([0.3, 1, 2.1, 7, 0].map(escala125).map((x) => Number(x.toPrecision(3))), [0.5, 1, 5, 10, 1]);
});

test('sem borda nova, a tela acompanha o sinal em vez de congelar no último gatilho', () => {
  const p = montar([['fonte', { v: 5 }], ['chave'], ['resistor', { r: 1000 }], ['canal']], ['fonte1.+ chave1.a', 'chave1.b resistor1.a', 'resistor1.b fonte1.−', 'canal1.+ resistor1.a', 'canal1.− resistor1.b', 'terra1.terra fonte1.−']);
  const s = new Simulacao(p), chave = p.pecas.find((q) => q.id === 'chave1')!; s.rodar(0.1); chave.v.on = 1; s.atualizar('chave1'); s.rodar(0.2);
  const r = s.registro!; assert.ok(r.inicioDaTela(0, 1) < 0.1); s.rodar(1); assert.ok(Math.abs(r.inicioDaTela(0, 1) - (r.fim - r.janela)) < 1e-9);
});
