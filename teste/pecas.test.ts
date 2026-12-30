import { readFileSync } from 'node:fs';
// Peças da 0.3 contra conta analítica, Nano e exemplos da tela inicial.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Analise } from '../src/analise.ts';
import { EXEMPLOS } from '../src/exemplos.ts';
import { TIPOS } from '../src/pecas.ts';
import { montar as montarAsm } from '../src/montador.ts';
import { lerProjeto } from '../src/projeto.ts';
import { Simulacao } from '../src/simulacao.ts';
import { chipEsp32, firmware, hexDe, montar, perto } from './util.ts';

const VT = 0.02585, IS = 1e-14;

test('zener regula: tensão obedece à curva nos dois motores; direto, é um diodo', () => {
  const p = montar([['fonte', { v: 12 }], ['resistor', { r: 470 }], ['zener', { vz: 5.1 }]], ['fonte1.+ resistor1.a', 'resistor1.b zener1.b', 'zener1.a fonte1.−']);
  const s = new Simulacao(p); s.rodar(0.01);
  const v = s.tensao('zener1', 'b'), i = (12 - v) / 470;
  perto(v, 5.1 + VT * Math.log(i / 5e-3), 1e-5);
  const a = new Analise(p), l = a.linhas(0).find((k) => k.nome === 'R1')!;
  perto(l.i!.re, i, 1e-9);
  p.pecas[0].v.v = -5; const d = new Simulacao(p); d.rodar(0.01);
  const vd = -d.tensao('zener1', 'b'); perto((5 - vd) / 470, IS * (Math.exp(vd / VT) - 1), 1e-8);
});

test('fonte de corrente: tensão, nós, Thévenin e aviso nas malhas', () => {
  const p = montar([['corrente', { i: 2e-3 }], ['resistor', { r: 1000 }], ['terra']], ['corrente1.sai resistor1.a', 'corrente1.entra resistor1.b', 'terra1.terra resistor1.b']);
  const s = new Simulacao(p); s.rodar(0.001); perto(s.tensao('resistor1', 'a'), 2, 1e-6);
  const a = new Analise(p), n = a.nodais(0);
  perto(n.valores[0].re, 2, 1e-6); assert.equal(n.equacoes[0].numeros, '0,001·V1 = 0,002'); assert.match(n.equacoes[0].texto, /−IF1 \+ V1\/R1 = 0/);
  const t = new Analise(p, 'resistor1').thevenin(...new Analise(p).porta(p.pecas[1]), 0);
  assert.equal(t.z, null);
  assert.throws(() => a.malhas(0), /fonte de corrente/);
});

test('sensores: LDR, NTC pelo beta e LM35 lido pelo A7 do Nano', async () => {
  const r = (t: string, v: Record<string, number>) => { const e = TIPOS[t].elementos({ ...Object.fromEntries(TIPOS[t].campos.map((c) => [c.id, c.padrao])), ...v }, () => 1)[0]; assert.ok(e.t === 'R'); return e.r; };
  perto(r('ldr', { luz: 0 }), 1e6, 1); perto(r('ldr', { luz: 100 }), 1e3, 1e-6);
  perto(r('ntc', { temp: 25 }), 1e4, 1e-6); perto(r('ntc', { temp: 50 }), 1e4 * Math.exp(3950 * (1 / 323.15 - 1 / 298.15)), 1e-6);
  const p = montar([['nano'], ['lm35', { temp: 30 }], ['led'], ['resistor', { r: 220 }]], ['nano1.5V lm351.VS', 'nano1.A7 lm351.OUT', 'nano1.GND lm351.GND', 'nano1.13 resistor1.a', 'resistor1.b led1.a', 'led1.b nano1.GND2']);
  const s = new Simulacao(p, await hexDe('void setup(){Serial.begin(9600);pinMode(13,OUTPUT);digitalWrite(13,HIGH);Serial.println(analogRead(A7));} void loop(){}'));
  let saida = ''; s.uno!.aoEnviar = (b) => { saida += String.fromCharCode(b); };
  s.rodar(0.05); s.medir();
  perto(Number(saida), (0.3 / 5) * 1023, 1); assert.ok(s.corrente('led1') > 0.01);
  assert.equal(p.pecas[1].id, 'lm351');
});

test('display e RGB: só o segmento ligado conduz, nos dois tipos de comum', () => {
  for (const comum of ['K', 'A']) {
    const p = montar([['fonte'], ['resistor', { r: 220 }], ['display7', { comum }]], comum === 'K'
      ? ['fonte1.+ resistor1.a', 'resistor1.b display71.b', 'display71.comum fonte1.−'] : ['fonte1.+ resistor1.a', 'resistor1.b display71.comum', 'display71.b fonte1.−']);
    const s = new Simulacao(p); s.rodar(0.01); s.medir();
    const i = s.correntes('display71').filter((_, k) => k % 2 === 0);
    assert.ok(i[1] > 0.012 && i[1] < 0.016, String(i[1])); assert.ok(i.every((x, k) => k === 1 || Math.abs(x) < 1e-6));
  }
  const q = montar([['fonte'], ['resistor', { r: 220 }], ['rgb']], ['fonte1.+ resistor1.a', 'resistor1.b rgb1.G', 'rgb1.K fonte1.−']);
  const s = new Simulacao(q); s.rodar(0.01); s.medir();
  const [r, , g, , b] = s.correntes('rgb1'); assert.ok(g > 0.005 && Math.abs(r) < 1e-6 && Math.abs(b) < 1e-6);
});

test('exemplos abrem, compilam e rodam sem aviso', async () => {
  for (const e of EXEMPLOS) {
    const p = lerProjeto(JSON.stringify(e.projeto())), placa = p.pecas.find((q) => TIPOS[q.tipo].placa);
    let prog: ConstructorParameters<typeof Simulacao>[1];
    if (p.pecas.some((q) => /^m8086/.test(q.tipo))) { const r = montarAsm(p.codigo); assert.ok(r.ok, JSON.stringify(r)); prog = r.prog; } else if (e.grupo === 'pico') prog = { firmware: readFileSync('public/pico/micropython.bin'), codigo: p.codigo, abas: p.abas }; else if (e.grupo === 'esp32') prog = { esp32: await chipEsp32(placa!.tipo), codigo: p.codigo, abas: p.abas }; else if (placa) prog = await (await firmware(p.codigo, p.abas, placa.tipo === 'nano' ? 'uno' : placa.tipo)).hex;
    const s = new Simulacao(p, prog);
    s.rodar(0.05); s.medir();
    assert.deepEqual([...s.avisos], [], p.nome); if (s.uno) assert.equal(s.resumoSaidas().alerta, false, p.nome);
    const a = new Analise(p); if (!placa) for (const f of a.frequencias()) { a.linhas(f); a.nodais(f); if (!a.ativos.length) a.malhas(f); }
  }
});
