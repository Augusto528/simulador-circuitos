import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { importar } from '../src/importar.ts';
import { pinoNoMundo, TIPOS } from '../src/pecas.ts';
import { escreverProjeto, exemploBlink, type Projeto } from '../src/projeto.ts';
import { Simulacao } from '../src/simulacao.ts';
import { converterWokwi } from '../src/wokwi.ts';
import { hexDe, perto } from './util.ts';

const arq = (nome: string, t: string | object) => ({ nome, dados: new TextEncoder().encode(typeof t === 'string' ? t : JSON.stringify(t)) });
const BLINK = 'void setup() { pinMode(8, OUTPUT); digitalWrite(8, HIGH); }\nvoid loop() {}\n';
/** Monta um .zip de verdade, com índice; um arquivo comprimido e outro não. */
function zip(arqs: ReturnType<typeof arq>[]): Uint8Array {
  const locais: Buffer[] = [], indice: Buffer[] = [];
  let pos = 0;
  arqs.forEach((a, i) => {
    const met = i % 2 ? 0 : 8, d = met ? deflateRawSync(a.dados) : Buffer.from(a.dados), n = Buffer.from(a.nome);
    const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(met, 8); l.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(met, 10); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(a.dados.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(pos, 42);
    locais.push(l, n, d); indice.push(c, n); pos += 30 + n.length + d.length;
  });
  const ind = Buffer.concat(indice), f = Buffer.alloc(22);
  f.writeUInt32LE(0x06054b50, 0); f.writeUInt16LE(arqs.length, 8); f.writeUInt16LE(arqs.length, 10); f.writeUInt32LE(ind.length, 12); f.writeUInt32LE(pos, 16);
  return new Uint8Array(Buffer.concat([...locais, ind, f]));
}
const junta = (p: Projeto, a: string, b: string) => {
  const viz = (x: string) => p.fios.flatMap((f) => { const k = [f.a, f.b].map((q) => `${q.peca}.${q.pino}`); return k[0] === x ? [k[1]] : k[1] === x ? [k[0]] : []; });
  const vistos = new Set([a]); for (const x of vistos) for (const y of viz(x)) vistos.add(y);
  return vistos.has(b);
};
const LED = {
  version: 1, author: 'x', editor: 'wokwi',
  parts: [
    { type: 'wokwi-arduino-uno', id: 'uno', top: 200, left: 20, attrs: {} }, { type: 'wokwi-breadboard-half', id: 'bb1', top: 0, left: 0, attrs: {} },
    { type: 'wokwi-resistor', id: 'r1', top: 40, left: 60, rotate: 90, attrs: { value: '330' } }, { type: 'wokwi-led', id: 'led1', top: 20, left: 140, attrs: { color: 'green' } },
  ],
  connections: [['uno:8', 'bb1:3t.a', 'green', ['v0']], ['r1:1', 'bb1:3t.c', '', ['$bb']], ['r1:2', 'bb1:9t.c', '', ['$bb']], ['led1:A', 'bb1:9t.e', '', ['$bb']], ['led1:C', 'bb1:12b.f', '', ['$bb']], ['bb1:12b.j', 'bb1:bn.4', 'black', []], ['bb1:bn.1', 'uno:GND.1', 'black', []]],
};

test('.zip do Wokwi: protoboard vira ligação, e o LED acende com a corrente da conta', async () => {
  const { projeto: p, avisos } = await importar([{ nome: 'pisca.zip', dados: zip([arq('diagram.json', LED), arq('sketch.ino', BLINK), arq('config.h', '#define X 1\n'), arq('libraries.txt', '# nada')]) }]);
  assert.deepEqual(avisos, []);
  assert.equal(p.nome, 'pisca');
  assert.deepEqual(p.pecas.map((q) => q.tipo), ['uno', 'resistor', 'led']);
  assert.deepEqual([p.pecas[1].v.r, p.pecas[1].rot, p.pecas[2].v.cor, p.abas?.[0].nome, p.codigo], [330, 1, 'verde', 'config.h', BLINK]);
  assert.equal(p.fios.length, 3);
  const s = new Simulacao(p, await hexDe(p.codigo));
  s.rodar(0.05); s.medir();
  const vd = s.tensao('led1', 'a') - s.corrente('led1') * 5; // 5 V, 25 Ω do pino, 330 Ω e 5 Ω do LED
  perto(s.corrente('led1'), (5 - vd - 5 * s.corrente('led1') - 25 * s.corrente('led1')) / 330, 5e-5);
  assert.ok(s.corrente('led1') > 5e-3);
});

test('sensores de luz e de temperatura dão as tensões da documentação do Wokwi', () => {
  const tensao = (type: string, attrs: object, pino: string) => {
    const c = converterWokwi({ parts: [{ type: 'wokwi-vcc', id: 'v' }, { type: 'wokwi-gnd', id: 'g', top: 100 }, { type, id: 's', left: 200, attrs }], connections: [['v:VCC', 's:VCC', '', []], ['g:GND', 's:GND', '', []]] });
    assert.deepEqual(c.avisos, []);
    const s = new Simulacao({ ...exemploBlink(), pecas: c.pecas, fios: c.fios });
    s.rodar(0.001);
    return s.tensao(pino, 'b') - 0;
  };
  // Tabela do módulo LDR: 400 lux, 1,37 V; 50 lux, 3,09 V.
  perto(tensao('wokwi-photoresistor-sensor', { lux: '400' }, 'resistor1'), 1.37, 0.04);
  perto(tensao('wokwi-photoresistor-sensor', { lux: '50' }, 'resistor1'), 3.09, 0.04);
  // A conta que a documentação do NTC manda fazer no código devolve a temperatura.
  const a = (1023 * tensao('wokwi-ntc-temperature-sensor', { temperature: '40' }, 'resistor1')) / 5;
  perto(1 / (Math.log(1 / (1023 / a - 1)) / 3950 + 1 / 298.15) - 273.15, 40, 0.05);
});

test('módulo de relé: liga com 5 V na entrada, ou com 0 V no tipo PNP', () => {
  for (const [transistor, entrada, on] of [['npn', 'v:VCC', true], ['npn', 'g:GND', false], ['pnp', 'g:GND', true], ['pnp', 'v:VCC', false]] as const) {
    const c = converterWokwi({ parts: [{ type: 'wokwi-vcc', id: 'v' }, { type: 'wokwi-gnd', id: 'g' }, { type: 'wokwi-relay-module', id: 'k', attrs: { transistor } }], connections: [['v:VCC', 'k:VCC'], ['g:GND', 'k:GND'], ['k:IN', entrada]] });
    const s = new Simulacao({ ...exemploBlink(), pecas: c.pecas, fios: c.fios });
    s.rodar(0.05); s.medir();
    assert.equal(Math.abs(s.corrente('rele1')) > 0.05, on, `${transistor} ${entrada}`);
  }
});

test('tudo que tem troca vira projeto válido, com fios fora das peças e avisos do que ficou', () => {
  const tipos = ['resistor', 'led', 'pushbutton', 'potentiometer', 'slide-switch', 'dip-switch-8', 'led-bar-graph', 'logic-analyzer', 'buzzer', 'servo', 'ky-040', 'hc-sr04', 'dht22', 'membrane-keypad', '74hc595', 'lcd1602', 'lcd2004', 'ssd1306', 'clock-generator', 'gate-and-2', 'gate-not', 'flip-flop-d', 'rgb-led', '7segment', 'analog-joystick', 'photoresistor-sensor', 'ntc-temperature-sensor', 'relay-module', 'ks2e-m-dc5', 'neopixel', 'neopixel', 'mpu6050', 'ili9341', 'ili9341', 'microsd-card'];
  const pinos: Record<string, string> = { 'dip-switch-8': '3a', 'led-bar-graph': 'A10', 'logic-analyzer': 'D7', servo: 'PWM', 'membrane-keypad': 'C4', '7segment': 'DIG2', 'gate-not': 'IN', 'ks2e-m-dc5': 'NO2', pushbutton: '1.l', ssd1306: 'DATA', '74hc595': 'DS', 'clock-generator': 'CLK', dht22: 'SDA', lcd1602: 'RS', lcd2004: 'SDA', led: 'A', 'gate-and-2': 'A', 'flip-flop-d': 'D', 'rgb-led': 'COM', resistor: '1', 'slide-switch': '2', buzzer: '2', 'relay-module': 'IN', 'photoresistor-sensor': 'AO', 'ntc-temperature-sensor': 'OUT', 'analog-joystick': 'HORZ', 'ky-040': 'CLK', 'hc-sr04': 'TRIG', potentiometer: 'SIG', mpu6050: 'SDA', neopixel: 'DIN', ili9341: 'CS', 'microsd-card': 'CS' };
  const c = converterWokwi({
    parts: [{ type: 'wokwi-arduino-mega', id: 'm', left: 0, top: 0 }, ...tipos.map((t, i) => ({ type: `wokwi-${t}`, id: `p${i}`, left: 60 * (i % 8), top: -400 + 90 * Math.floor(i / 8), attrs: t === '7segment' ? { digits: '3' } : t === 'lcd2004' ? { pins: 'i2c', i2cAddress: '0x3f' } : {} }))],
    connections: [...tipos.map((t, i) => [`m:${22 + (i % 30)}`, `p${i}:${pinos[t]}`, 'red', ['h1']]), ['p0:9', 'm:5V'], ['m:RESET', 'p2:2.r']],
  });
  assert.deepEqual(c.avisos, ['Peças que o app não tem e ficaram de fora: ili9341 (2), microsd-card.', 'Pinos de resistor sem equivalente, com o fio solto: 9.', 'Pinos de arduino-mega sem equivalente, com o fio solto: RESET.']);
  assert.equal(c.pecas.filter((p) => p.tipo === 'display7').length, 3);
  assert.equal(c.pecas.filter((p) => p.tipo === 'chave').length, 1);
  assert.equal(c.pecas.find((p) => p.tipo === 'lcdi2c')?.v.end, '63');
  const p = { ...exemploBlink(), pecas: c.pecas, fios: c.fios };
  assert.ok(junta(p, 'mega1.51', 'neopixel1.DIN') && junta(p, 'mega1.23', 'mpu60501.SDA'));
  assert.ok(junta(p, 'mega1.22', 'resistor1.a') && junta(p, 'display71.a', 'display73.a'));
  new Simulacao(p);
  // Nenhum trecho de fio passa por dentro do corpo de uma peça, fora as pontas.
  for (const f of c.fios) {
    const pos = (t: typeof f.a) => { const q = c.pecas.find((k) => k.id === t.peca)!; const w = pinoNoMundo(q, TIPOS[q.tipo].pinos.find((k) => k.n === t.pino)!); return [w.x, w.y]; };
    const pts = [pos(f.a), ...f.dobras, pos(f.b)];
    for (let i = 1; i < pts.length; i++) assert.ok(pts[i][0] === pts[i - 1][0] || pts[i][1] === pts[i - 1][1], 'trecho inclinado');
  }
});

test('.ino, .py, projeto do app e arquivos ruins', async () => {
  const ino = await importar([{ nome: 'Farol.ino', dados: new Uint8Array(Buffer.from('// Sem\xe1foro\r\nvoid setup() {}\r\nvoid loop() {}\r\n', 'latin1')) }]);
  assert.deepEqual([ino.projeto.nome, ino.projeto.pecas.map((q) => q.tipo), ino.projeto.codigo], ['Farol', ['uno'], '// Semáforo\nvoid setup() {}\nvoid loop() {}\n']);
  const doEsp = await importar([arq('a.ino', 'void setup(){ ledcAttach(4, 5000, 8); }\nvoid loop(){}')]);
  assert.equal(doEsp.projeto.pecas[0].tipo, 'esp32'); assert.match(doEsp.projeto.codigo, /^void setup/); assert.match(doEsp.avisos[0], /traduzido/);
  assert.deepEqual((await importar([arq('main.py', 'print(1)')])).projeto.pecas.map((q) => q.tipo), ['pico']);
  assert.deepEqual((await importar([arq('main.py', 'import network')])).projeto.pecas.map((q) => q.tipo), ['esp32']);
  const b = exemploBlink();
  assert.deepEqual((await importar([arq('b.json', escreverProjeto(b))])).projeto, b);
  const dois = await importar([arq('diagram.json', LED), arq('sketch.ino', BLINK)]);
  assert.equal(dois.projeto.codigo, BLINK);
  assert.match((await importar([arq('diagram.json', LED)])).avisos[0], /só tem o desenho/);
  const esp = await importar([arq('diagram.json', { parts: [{ type: 'board-esp32-c6-devkitc-1', id: 'e' }, { type: 'wokwi-led', id: 'l' }], connections: [['e:2', 'l:A']] })]);
  assert.match(esp.avisos[0], /esp32-c6-devkitc-1 não existe/);
  for (const [tipo, daqui] of [['s3-devkitc-1', 'esp32s3'], ['c3-devkitm-1', 'esp32c3']]) {
    const { projeto, avisos } = await importar([arq('main.py', 'print(1)'), arq('diagram.json', { parts: [{ type: `board-esp32-${tipo}`, id: 'e' }, { type: 'wokwi-led', id: 'l' }], connections: [['e:2', 'l:A'], ['e:GND.4', 'l:C'], ['e:3V3.2', 'e:4']] })]);
    assert.deepEqual([projeto.pecas[0].tipo, projeto.fios.length, avisos], [daqui, 3, []]);
  }
  const mp = await importar([arq('main.py', 'print(1)'), arq('diagram.json', { parts: [{ type: 'board-esp32-devkit-c-v4', id: 'e' }, { type: 'wokwi-led', id: 'l' }, { type: 'wokwi-esp32-devkit-v1', id: 'x' }], connections: [['e:23', 'l:A'], ['e:GND.2', 'l:C']] })]);
  assert.equal(mp.projeto.codigo, 'print(1)');
  assert.deepEqual(mp.projeto.fios.map((f) => f.a.pino).sort(), ['GND2', 'IO23']);
  const v1 = await importar([arq('diagram.json', { parts: [{ type: 'wokwi-esp32-devkit-v1', id: 'e' }, { type: 'wokwi-led', id: 'l' }], connections: [['e:D2', 'l:A'], ['e:GND.1', 'l:C']] })]);
  assert.deepEqual(v1.projeto.fios.map((f) => f.a.pino).sort(), ['GND', 'IO2']);
  await assert.rejects(importar([arq('foto.png', 'PNG')]), /Não achei nada/);
  await assert.rejects(importar([arq('diagram.json', '{"parts": [')]), /quebrado/);
  await assert.rejects(importar([{ nome: 'x.zip', dados: new Uint8Array([0x50, 0x4b, 3, 4, 0, 0]) }]), /Não consegui abrir o .zip/);
});

test('o código entra pela extensão, qualquer que seja o nome', async () => {
  const LED = { parts: [{ type: 'wokwi-arduino-uno', id: 'u' }, { type: 'wokwi-led', id: 'l' }], connections: [['u:13', 'l:A'], ['u:GND.1', 'l:C']] };
  const COD = 'void setup() {}\nvoid loop() {}\n', arq = (nome: string, t: unknown) => ({ nome, dados: new TextEncoder().encode(typeof t === 'string' ? t : JSON.stringify(t)) });
  const abre = async (...a: [string, unknown][]) => (await importar(a.map(([n, t]) => arq(n, t))));
  for (const n of ['main.ino', 'sketches.ino', 'Meu projeto.INO', 'main.ino (1)', 'main.ino.txt', 'main.cpp', 'src/main.cpp', 'codigo/farol.ino']) {
    const { projeto, avisos } = await abre(['diagram.json', LED], [n, COD]);
    assert.deepEqual([projeto.codigo, projeto.abas, projeto.pecas[0].tipo, avisos], [COD, undefined, 'uno', []], n);
  }
  assert.equal((await abre(['robo.cpp', COD])).projeto.codigo, COD);
  // Dois sketches completos: o nome desempata e o outro é avisado. Aba .ino sem setup entra junto.
  const dois = await abre(['antigo.ino', COD + '// velho'], ['main.ino', COD], ['zeta.ino', 'int f() { return 1; }']);
  assert.equal(dois.projeto.codigo, COD + '\nint f() { return 1; }'); assert.match(dois.avisos[0], /antigo\.ino/);
  const py = await abre(['farol.py', 'import led\nled.liga()'], ['ajuda.txt', 'x'], ['led.py', 'def liga(): pass']);
  assert.equal(py.projeto.codigo, 'import led\nled.liga()'); assert.deepEqual(py.projeto.abas?.map((a) => a.nome), ['led.py']);
});
