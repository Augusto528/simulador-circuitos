import test from 'node:test';
import assert from 'node:assert/strict';
import { exemploBlink, lerProjeto } from '../src/projeto.ts';
import { Simulacao } from '../src/simulacao.ts';
import { lerValor, mostrarValor } from '../src/valor.ts';
import { prepararSketch } from '../src/compilador.ts';
import { hexDe, montar, perto } from './util.ts';

test('divisor desenhado: voltímetro e amperímetro', () => {
  const p = montar([['fonte', { v: 10 }], ['resistor'], ['resistor'], ['voltimetro'], ['amperimetro']],
    ['fonte1.+ amperimetro1.+', 'amperimetro1.− resistor1.a', 'resistor1.b resistor2.a', 'resistor2.b fonte1.−', 'voltimetro1.+ resistor2.a', 'voltimetro1.− fonte1.−']);
  const s = new Simulacao(p);
  s.rodar(0.01); s.medir();
  perto(s.leitura('voltimetro1'), 5, 0.001); // 10 MΩ do voltímetro em paralelo
  perto(s.leitura('amperimetro1'), 5e-3, 1e-6);
});

test('Blink pisca o LED com 1 s e a corrente esperada', async () => {
  const p = exemploBlink();
  const s = new Simulacao(p, await hexDe(p.codigo));
  s.rodar(0.5); s.medir();
  s.rodar(0.9); s.medir();
  // (5 V − Vd) / (25 + 220 + 5 Ω), com Vd do LED por volta de 1,8 V
  const vd = s.tensao('led1', 'a') - s.corrente('led1') * 5;
  perto(s.corrente('led1'), (5 - vd) / 250, 1e-5);
  assert.ok(s.corrente('led1') > 0.012 && s.corrente('led1') < 0.014);
  const viradas: number[] = [];
  let antes = s.uno!.led13;
  while (s.circ.t < 4.2) { s.rodar(s.circ.t + 5e-5); if (s.uno!.led13 !== antes) { antes = !antes; viradas.push(s.circ.t); } }
  for (let i = 1; i < viradas.length; i++) perto(viradas[i] - viradas[i - 1], 1, 2e-4);
  assert.equal(viradas.length, 4);
});

test('ADC lê o potenciômetro e o Serial responde', async () => {
  const p = montar([['uno'], ['pot', { pos: 25 }]], ['uno1.5V pot1.b', 'uno1.GND2 pot1.a', 'uno1.A0 pot1.cursor']);
  const hex = await hexDe(`void setup(){Serial.begin(9600);}
void loop(){ if(Serial.available()){ char c=Serial.read(); if(c=='x') mostra(); } }
void mostra(){ Serial.println(analogRead(A0)); }`);
  const s = new Simulacao(p, hex);
  let saida = '';
  s.uno!.aoEnviar = (b) => { saida += String.fromCharCode(b); };
  s.rodar(0.05);
  s.uno!.receber(new TextEncoder().encode('axx'));
  s.rodar(0.1);
  assert.deepEqual(saida.trim().split('\r\n').map((n) => Math.abs(Number(n) - 1023 * 0.25) <= 1), [true, true]);
  p.pecas[1].v.pos = 75; s.atualizar('pot1'); saida = '';
  s.rodar(0.11);
  s.uno!.receber(new TextEncoder().encode('x'));
  s.rodar(0.15);
  perto(Number(saida), 1023 * 0.75, 1);
});

test('texto enviado antes do Serial.begin não trava a serial', async () => {
  const s = new Simulacao(montar([['uno']], []), await hexDe('void setup(){delay(50);Serial.begin(9600);} void loop(){if(Serial.available())Serial.write(Serial.read());}'));
  let saida = '';
  s.uno!.aoEnviar = (b) => { saida += String.fromCharCode(b); };
  s.rodar(0.01);
  s.uno!.receber(new TextEncoder().encode('ab'));
  s.rodar(0.1);
  s.uno!.receber(new TextEncoder().encode('cd'));
  s.rodar(0.15);
  assert.equal(saida, 'abcd');
});

test('botão com INPUT_PULLUP e PWM filtrado por RC', async () => {
  const p = montar([['uno'], ['botao'], ['resistor', { r: 10000 }], ['capacitor', { c: 1e-5 }]],
    ['uno1.2 botao1.a', 'botao1.b uno1.GND', 'uno1.9 resistor1.a', 'resistor1.b capacitor1.a', 'capacitor1.b uno1.GND2']);
  const s = new Simulacao(p, await hexDe('void setup(){pinMode(2,INPUT_PULLUP);pinMode(13,OUTPUT);analogWrite(9,64);} void loop(){digitalWrite(13,!digitalRead(2));}'));
  s.rodar(0.01);
  assert.equal(s.uno!.led13, false);
  p.pecas[1].v.on = 1; s.atualizar('botao1');
  s.rodar(0.02);
  assert.equal(s.uno!.led13, true);
  s.rodar(1);
  perto(s.tensao('capacitor1', 'a'), (5 * 64) / 255, 0.02); // média do PWM depois de 10 τ
});

test('valores, projeto e protótipos', () => {
  assert.equal(lerValor('4k7'), 4700);
  assert.equal(lerValor('-4k7'), -4700);
  assert.equal(lerValor('1e+3'), 1000);
  assert.equal(mostrarValor(0.9996, 'V'), '1 V');
  assert.equal(lerValor('1e999'), null);
  perto(lerValor('10 uF')!, 1e-5, 1e-12);
  assert.equal(lerValor('1,5M'), 1.5e6);
  assert.equal(lerValor('abc'), null);
  assert.equal(mostrarValor(4700, 'Ω'), '4,7 kΩ');
  const p = exemploBlink();
  assert.deepEqual(lerProjeto(JSON.stringify(p)), p);
  assert.throws(() => lerProjeto('{}'));
  assert.throws(() => lerProjeto(JSON.stringify({ ...p, fios: [{ a: { peca: 'x', pino: '1' }, b: { peca: 'x', pino: '1' }, dobras: [] }] })));
  const c = prepararSketch('int n = 0; // void x() {\nvoid loop() { if (n) { a(1); } }\nint a(int k) { return k; }\nvoid setup() {}');
  assert.match(c, /void loop\(\);\nint a\(int k\);\nvoid setup\(\);\n#line 2/);
});
