import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXEMPLOS, monta } from '../src/exemplos.ts';
import type { LcdI2C, Servo } from '../src/modulos.ts';
import type { Projeto } from '../src/projeto.ts';
import { Simulacao } from '../src/simulacao.ts';
import { ehArduino, traduzir } from '../src/tradutor.ts';
import { chipEsp32, hexDe } from './util.ts';

const saida = (s: Simulacao) => { const o = { t: '' }; s.uno!.aoEnviar = (b) => { if (b !== 13) o.t += String.fromCharCode(b); }; return o; };
const py = (codigo: string) => { const t = traduzir(codigo); assert.ok(t.ok, JSON.stringify(t)); return t; };
const noEsp = async (p: Projeto) => {
  const { codigo, abas } = py(p.codigo), s = new Simulacao(p, { esp32: await chipEsp32(p.pecas.find((q) => q.tipo.startsWith('esp32'))!.tipo), codigo, abas });
  return { s, o: saida(s), u: s.uno as { erro?: unknown; receber(b: Uint8Array): void } };
};
const erros = (corpo: string, topo = '') => { const t = traduzir(`${topo}\nvoid setup() {\n${corpo}\n}\nvoid loop() {}`); assert.ok(!t.ok, 'deveria ter erro'); return t.erros.map((e) => `${e.linha}: ${e.texto}`); };

// O mesmo sketch no Uno, pelo compilador de verdade, e traduzido no ESP32. Os inteiros têm tamanho escrito, porque int é de 16 bits no Uno.
const CONTAS = `// Contas, laços e textos
#include <Arduino.h>
#define DOBRO(x) ((x)*2)
#define LIMITE 6
#ifdef ESP32
#define ONDE 1
#else
#define ONDE 1
#endif
enum Fase { PARADO, ANDANDO = 5, FIM };
int32_t v[] = {1, 2, 3};
const char* nomes[] = {"zero", "um", "dois"};
byte conta = 250;
bool estado = LOW;
Fase fase = PARADO;
float media(int32_t x[], int n) { int32_t soma = 0; for (int i = 0; i < n; i++) soma += x[i]; return (float)soma / n; }
int32_t fatorial(int32_t n) { if (n <= 1) return 1; return n * fatorial(n - 1); }
int32_t passos = 0;
bool conta1(bool x) { passos++; return x; }
int32_t escolhe(int32_t a) {
  int32_t r = 0;
  switch (a) {
    case 1: case 8: r += 10;
    case 9: r += 100; break;
    case 4: if (conta > 200) break; r = 7; break;
    case 5: { r = 55; return r; }
    default: r = -1;
  }
  return r;
}
void linha(const char* nome, int32_t x) { Serial.print(nome); Serial.print('='); Serial.println(x); }
void setup() {
  Serial.begin(115200);
  Serial.println(media(v, sizeof(v) / sizeof(v[0])));
  linha("fat", fatorial(10));
  for (int i = 0; i < 10; i++) conta++;
  Serial.println(conta);
  int32_t x = -7;
  Serial.println(x / 2); Serial.println(x % 3); Serial.println(7 / 2.0, 3); Serial.println(x >> 1); Serial.println(x & 15); Serial.println(~x);
  Serial.println(DOBRO(3 + 1)); Serial.println(255, HEX); Serial.println(10, BIN); Serial.println('A'); Serial.println((char)66); Serial.println('A' + 1);
  String s = "Oi " + String(3) + '!'; s += 5; s += " fim "; s.trim(); Serial.println(s); Serial.println(s.length());
  Serial.println(s.substring(0, 2)); Serial.println(s.indexOf("fim")); s.replace("fim", "FIM"); Serial.println(s); Serial.println(s == "Oi 3!5 FIM"); Serial.println(s[1]);
  char b[24]; sprintf(b, "%03d|%s|%lu|%c|%%", 7, "ok", 5UL, 'z'); Serial.println(b); b[1] = 'X'; Serial.println(b); Serial.println(strlen(b));
  int32_t k = 0; while (true) { k++; if (k == 3) continue; if (k > 5) break; Serial.print(k); } Serial.println();
  int32_t p, q; p = q = 7; Serial.println(p++ + ++q); Serial.println(p);
  for (int i = 10; i >= 0; i -= 5) { Serial.print(i); Serial.print(" "); } Serial.println();
  for (int i = 0; i < LIMITE; i++) { if (i % 2) continue; if (i == 4) i++; Serial.print(i); } Serial.println();
  for (int i = 1; i < 10; i++) Serial.println(escolhe(i));
  int32_t i = 0; do { i++; if (i == 2) continue; Serial.print(i); } while (i < 4); Serial.println();
  uint32_t u = 0; u--; Serial.println(u); u += 11; Serial.println(u); u = 5; Serial.println((uint32_t)(u - 6) > 100);
  Serial.println(map(512, 0, 1023, 0, 180)); Serial.println(map(-5, 0, 10, 0, 7)); Serial.println(constrain(300, 0, 255)); Serial.println(estado); estado = !estado; Serial.println(estado);
  uint8_t bits = 0b0101; bitSet(bits, 3); bitClear(bits, 0); bitWrite(bits, 7, 1); Serial.println(bits, BIN); Serial.println(bitRead(bits, 3)); bits <<= 1; Serial.println(bits);
  int16_t y = 0; y = 32767; y++; Serial.println(y);
  int8_t z = (int8_t)200; Serial.println(z);
  Serial.println(1.0f / 3, 4); Serial.println(sqrt(2)); Serial.println((int)3.99); Serial.println((int)-3.99); Serial.println(round(-2.6));
  int32_t m[2][3] = {{1, 2, 3}, {4, 5, 6}}; m[1][2] += 4; Serial.println(m[1][2]);
  int32_t w[5] = {9, 8}; Serial.println(w[1] + w[4]); int32_t j = 0; w[j++] = 3; w[j] = w[0] * 2; Serial.println(w[1]); Serial.println(j);
  if (conta1(false) && conta1(true)) {} Serial.println(passos);
  fase = ANDANDO; Serial.println(fase == ANDANDO ? "anda" : "para"); Serial.println(FIM); Serial.println(nomes[2]);
  float f = 7; f /= 2; Serial.println(f); int32_t c = f; Serial.println(c); c *= 1.5; Serial.println(c);
  { int32_t x = 1; x++; Serial.println(x); } Serial.println(x);
  Serial.println(0x1F); Serial.println(017); Serial.println(ONDE); Serial.println("\\"aspas\\" \\\\ 'x'");
}
void loop() {
  static int32_t voltas = 0;
  if (Serial.available()) {
    String t = Serial.readStringUntil('\\n');
    if (t.startsWith("some")) Serial.println(t.substring(4).toInt() + 1); else for (unsigned int i = 0; i < t.length(); i++) Serial.print((char)toupper(t[i]));
    voltas++; Serial.println(voltas);
  }
}`;
test('tradutor: o mesmo sketch dá a mesma saída no Uno e no ESP32', async () => {
  const uno = new Simulacao(monta('t', [['uno', 0, 0]], []), await hexDe(CONTAS)), a = saida(uno), { s: esp, o: b, u } = await noEsp(monta('t', [['esp32', 0, 0]], [], { codigo: CONTAS }));
  for (const s of [uno, esp]) { s.rodar(0.5); (s.uno as { receber(b: Uint8Array): void }).receber(new TextEncoder().encode('some 41\nabc\n')); s.rodar(1.5); }
  assert.equal(u.erro, undefined);
  assert.ok(a.t.split('\n').length > 70 && a.t.endsWith('42\n1\nABC2\n'), a.t);
  assert.deepEqual(b.t.split('\n'), a.t.split('\n'));
});

test('tradutor: DHT22, LCD por I2C, servo e botão com interrupção', async () => {
  const codigo = `#include <LiquidCrystal_I2C.h>
#include <DHT.h>
#include <ESP32Servo.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);
DHT dht(27, DHT22);
Servo servo;
volatile int apertos = 0;
void IRAM_ATTR apertou() { apertos++; }
void setup() {
  lcd.init(); lcd.backlight(); dht.begin(); servo.attach(18);
  pinMode(4, INPUT_PULLUP); attachInterrupt(digitalPinToInterrupt(4), apertou, FALLING);
}
void loop() {
  float t = dht.readTemperature();
  if (isnan(t)) { lcd.print("erro"); return; }
  lcd.setCursor(0, 0); lcd.print("T: "); lcd.print(t, 1); lcd.print(" C");
  lcd.setCursor(0, 1); lcd.print("Apertos: "); lcd.print(apertos);
  servo.write(map(t, 0, 50, 0, 180));
  delay(200);
}`, p = monta('t', [['esp32', 0, 0], ['dht', 0, -200], ['lcdi2c', 0, 300], ['servo', 300, 0], ['botao', 0, 400]],
    ['esp321.IO27 dht1.DADO', 'esp321.GND dht1.GND', 'esp321.3V3 dht1.VCC', 'esp321.IO21 lcdi2c1.SDA', 'esp321.IO22 lcdi2c1.SCL', 'esp321.GND lcdi2c1.GND', 'esp321.3V3 lcdi2c1.VCC', 'esp321.IO18 servo1.sinal', 'esp321.GND servo1.−', 'esp321.VIN servo1.+', 'esp321.IO4 botao1.a', 'botao1.b esp321.GND2'], { codigo });
  Object.assign(p.pecas[1].v, { modelo: 'DHT22', temp: 25, umid: 60 });
  const { s, u } = await noEsp(p), linha = (l: number) => { const { lcd } = s.modulo('lcdi2c1') as LcdI2C; return Array.from({ length: 16 }, (_, c) => String.fromCharCode(lcd.ram[lcd.posicao(l, c, 16)])).join('').trimEnd(); };
  s.rodar(1);
  for (let k = 0; k < 2; k++) for (const on of [1, 0]) { p.pecas[4].v.on = on; s.atualizar('botao1'); s.rodar(s.circ.t + 0.05); }
  s.rodar(s.circ.t + 0.5);
  assert.equal(u.erro, undefined);
  assert.deepEqual([linha(0), linha(1)], ['T: 25.0 C', 'Apertos: 2']);
  assert.ok(Math.abs((s.modulo('servo1') as Servo).angulo - 90) < 1.5, `${(s.modulo('servo1') as Servo).angulo}`);
});

test('tradutor: o exemplo do potenciômetro', async () => {
  const p = EXEMPLOS.map((e) => e.projeto()).find((q) => q.nome === 'ESP32: sketch do Arduino')!;
  p.pecas.find((q) => q.tipo === 'pot')!.v.pos = 50;
  const { s, o, u } = await noEsp(p);
  s.rodar(0.5);
  assert.equal(u.erro, undefined);
  const [, lido, brilho] = /Lido (\d+), brilho (\d+)/.exec(o.t)!.map(Number);
  assert.ok(lido > 1800 && lido < 2050 && brilho === Math.trunc((lido * 255) / 4095), o.t);
});

test('tradutor: o que não tem tradução vira erro com a linha', () => {
  assert.match(erros('int *p = &x;')[0], /^3: Ponteiros/);
  assert.match(erros('  Foo x;')[0], /^3: /);
  assert.match(erros('  digitalWrite(led, HIGH);')[0], /^3: led não foi declarada/);
  assert.match(erros('  int a = 1\n  a = 2;')[0], /^3: Falta um ;/);
  assert.match(erros('  soma(1);')[0], /^3: Não sei traduzir a função soma/);
  assert.match(erros('', '#include <SD.h>')[0], /^1: A biblioteca SD\.h/);
  assert.match(erros('', 'struct P { int x; };')[0], /^1: Ainda não sei traduzir struct/);
  assert.match(erros('  char a[4] = "x"; if (a == "x") {}')[0], /^3: .*strcmp/);
  assert.match(erros('', 'void f(int &x) { x = 1; }')[0], /^1: O parâmetro x é passado por referência/);
  assert.match(erros('  const int k = 1; k = 2;')[0], /^3: k é const/);
  // Vários erros de uma vez, cada um na sua linha, e o resto do sketch continua lido.
  assert.deepEqual(erros('  aa = 1;\n  int b = 2;\n  b = cc;\n  if (b) { dd(); }').map((e) => e.slice(0, 2)), ['3:', '5:', '6:']);
  const t = traduzir('#include "a.h"\nvoid setup() { f(); }\nvoid loop() {}', [{ nome: 'a.h', codigo: 'int k;\nvoid f() { k = zz; }' }]);
  assert.deepEqual(!t.ok && t.erros, [{ linha: 2, texto: 'zz não foi declarada.', aba: 'a.h' }]);
});

test('tradutor: nomes do Python, comentários e linhas do sketch', () => {
  const t = py('int in = 3; // fica\nint lista = 2;\nvoid setup() {\n  int print = in;\n  /* antes */\n  in = print + lista;\n}\nvoid loop() {}');
  assert.match(t.codigo, /^in_ = 3  # fica$/m);
  assert.match(t.codigo, /^ {4}# antes\n {4}in_ = print_ \+ lista$/m);
  assert.match(t.codigo, /^ {4}global in_$/m);
  assert.equal(t.linhas[t.codigo.split('\n').indexOf('    in_ = print_ + lista')]?.linha, 6);
  assert.ok(ehArduino('void setup() {}') && ehArduino('void loop(void) {}') && !ehArduino('# void setup()\ndef setup(): pass'));
});
