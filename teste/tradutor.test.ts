import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXEMPLOS, monta } from '../src/exemplos.ts';
import type { LcdI2C, Neopixel, Passo28, Servo } from '../src/modulos.ts';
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
void pula(int32_t &x) { x++; }
void menos(int32_t *x) { *x -= 1; }
void setup() {
  Serial.begin(115200);
  while (!Serial) { delay(1); }
  for (int32_t i = 0; i < 6; i++) { pula(i); linha("pula", i); }
  int32_t ate = 5; for (int32_t i = 0; i < ate; i++) { menos(&ate); linha("ate", ate); }
  Serial.println(B1010);
  Serial.println(media(v, sizeof(v) / sizeof(v[0])));
  linha("fat", fatorial(10));
  for (int i = 0; i < 10; i++) conta++;
  Serial.println(conta);
  int32_t x = -7;
  Serial.println(x / 2); Serial.println(x % 3); Serial.println(7 / 2.0, 3); Serial.println(x >> 1); Serial.println(x & 15); Serial.println(~x);
  Serial.println(DOBRO(3 + 1)); Serial.println(255, HEX); Serial.println(10, BIN); Serial.println('A'); Serial.println((char)66); Serial.println('A' + 1);
  String guarda; guarda.reserve(20);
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
    ['esp321.IO27 dht1.DADO', 'esp321.GND dht1.GND', 'esp321.3V3 dht1.VCC', 'esp321.IO21 lcdi2c1.SDA', 'esp321.IO22 lcdi2c1.SCL', 'esp321.GND lcdi2c1.GND', 'esp321.3V3 lcdi2c1.VCC', 'esp321.IO18 servo1.sinal', 'esp321.GND servo1.−', 'esp321.5V servo1.+', 'esp321.IO4 botao1.a', 'botao1.b esp321.GND2'], { codigo });
  Object.assign(p.pecas[1].v, { modelo: 'DHT22', temp: 10, umid: 60 });
  const { s, u } = await noEsp(p), linha = (l: number) => { const { lcd } = s.modulo('lcdi2c1') as LcdI2C; return Array.from({ length: 16 }, (_, c) => String.fromCharCode(lcd.ram[lcd.posicao(l, c, 16)])).join('').trimEnd(); };
  s.rodar(1);
  for (let k = 0; k < 2; k++) for (const on of [1, 0]) { p.pecas[4].v.on = on; s.atualizar('botao1'); s.rodar(s.circ.t + 0.05); }
  s.rodar(s.circ.t + 0.5);
  assert.equal(u.erro, undefined);
  assert.deepEqual([linha(0), linha(1)], ['T: 10.0 C', 'Apertos: 2']);
  assert.ok(Math.abs((s.modulo('servo1') as Servo).angulo - 36) < 1.5, `${(s.modulo('servo1') as Servo).angulo}`);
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
  assert.match(erros('int *p = &x;')[0], /^3: /);
  assert.match(erros('  Foo x;')[0], /^3: /);
  assert.match(erros('  digitalWrite(led, HIGH);')[0], /^3: led não foi declarada/);
  assert.match(erros('  int a = 1\n  a = 2;')[0], /^3: Falta um ;/);
  assert.match(erros('  soma(1);')[0], /^3: Não sei traduzir a função soma/);
  assert.match(erros('', '#include <SD.h>')[0], /^1: A biblioteca SD\.h/);
  assert.match(erros('', 'template<class T> T f(T x) { return x; }')[0], /^1: Ainda não sei traduzir template/);
  assert.match(erros('  char a[4] = "x"; if (a == "x") {}')[0], /^3: .*strcmp/);
  assert.match(erros('f(3);', 'void f(int &x) { x = 1; }')[0], /^3: Não sei guardar um valor aqui/);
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

// struct, classe, referência, ponteiro para variável e int que dá a volta: a saída vem do avr-gcc, não de mim.
const OBJETOS = [
  `struct P{ int x; float y; }; P p={1,2.5}; P ps[2];
struct Cor{ byte r,g,b; }; const int N=3; struct Est { Cor c; int v[N]; const char* nome; bool on; } est={{1,2,3},{4,5},"abc",true};
typedef struct { int pino; unsigned long ult; bool estado; } Botao; Botao bs[]={{2,0,false},{4,0,true}};
void muda(P &q){ q.x=99; } void naomuda(P q){ q.x=77; } P faz(int a){ P r; r.x=a; r.y=a/2.0; return r; } void ptr(P *q){ q->x+=1; (*q).y=0.5; }
int soma(const P &q){ return q.x+(int)q.y; }
void setup(){ Serial.begin(115200); p.x+=2; Serial.println(p.x*p.y); ps[1].x=7; ps[0]=ps[1]; ps[1].x=8; Serial.println(ps[0].x); muda(p); Serial.println(p.x); naomuda(p); Serial.println(p.x); P z=faz(5); Serial.println(z.y); ptr(&z); Serial.println(z.x); Serial.println(z.y); Serial.println(soma(z)); P w=z; w.x=1; Serial.println(z.x);
 Serial.println(est.c.g); Serial.println(est.v[1]); Serial.println(est.v[2]); Serial.println(est.nome); est.c.r=250; est.c.r+=10; Serial.println(est.c.r); Est e2=est; e2.v[0]=77; e2.c.b=9; Serial.println(est.v[0]); Serial.println(est.c.b);
 for(Botao &b: bs){ b.ult+=5; b.estado=!b.estado; } Serial.println(bs[1].ult); Serial.println(bs[0].estado); Serial.println(bs[1].pino++); Serial.println(++bs[1].pino); Serial.println(sizeof(bs)/sizeof(bs[0])); struct Loc{int a; int b;}; Loc l={3}; Serial.println(l.a+l.b); int k=est.v[0]=6; Serial.println(k+est.v[0]);
 Serial.println("FIM"); }
void loop(){}`,
  `int g1=10; int lista[3]={1,2,3}; struct S{int a;}; S s={5};
void troca(int &a,int &b){ int t=a;a=b;b=t; } int divide2(int n,int &r){ r=n%3; return n/3; } void zera(int *p){ *p=0; } bool le(float &t, float *h){ t=1.5; *h=2.5; if(g1>100) return false; return true; } void acr(String &s){ s+="x"; } void cresce(byte &b){ b+=200; if(b<100) return; b=1; }
int rec(int n,int &c){ c++; if(n<=0) return 0; return rec(n-1,c)+n; } void dobra(int v[],int n){ for(int i=0;i<n;i++) v[i]*=2; } void ds(int *v,int n){ for(int i=0;i<n;i++) v[i]+=1; }
void setup(){ Serial.begin(115200); int a=1,b=2; troca(a,b); Serial.println(a); Serial.println(b); int r; int q=divide2(11,r); Serial.println(q); Serial.println(r); zera(&a); Serial.println(a); float t,h; if(le(t,&h)){ Serial.println(t+h);} String st="a"; acr(st); acr(st); Serial.println(st); byte y=100; cresce(y); Serial.println(y); int c=0; Serial.println(rec(4,c)); Serial.println(c);
 troca(g1,lista[1]); Serial.println(g1); Serial.println(lista[1]); troca(lista[0],s.a); Serial.println(lista[0]); Serial.println(s.a); if(divide2(8,s.a)==2) Serial.println(s.a); Serial.println(divide2(7,lista[2])+lista[2]); dobra(lista,3); ds(lista,3); Serial.println(lista[2]); divide2(5,g1); Serial.println(g1); zera(&g1); Serial.println(g1);
 int x=6,yy=3; x+=yy*=2; Serial.println(x); Serial.println(yy); int m=1; m=yy-=2;  Serial.println(m); Serial.println(word(1,2)); Serial.println(String(255,HEX)); Serial.println(String(5,BIN)); Serial.println(highByte(word(0x1234)));
 Serial.println("FIM"); }
void loop(){}`,
  `void inc(int *c){ (*c)++; *c+=2; if(*c>10) *c=0; } int g=0; void h(int *c){ inc(c); inc(c); }
void setup(){ Serial.begin(115200); int a=1; inc(&a); Serial.println(a); h(&a); Serial.println(a); inc(&g); Serial.println(g); Serial.println("FIM"); }
void loop(){}`,
  `long sem=12345; int prox(){ sem=sem*1103+12345; return (sem>>8)&0x7fff; }
void setup(){ Serial.begin(115200); for(int i=0;i<12;i++) Serial.println(prox()); long x=7; x=x*5+1; Serial.println(x); int k=3; k=k*2; Serial.println(k); Serial.println("FIM"); }
void loop(){}`,
  `int total=0;
class Conta { private: float saldo; int n = 0; int v[3]; public: Conta(float s = 10) : saldo(s) { n++; for(int i=0;i<3;i++) v[i]=i*i; } void poe(float v); float ler() const { return saldo; } int vezes(){ return n++; } bool tira(float v, float &resto){ static int usos=0; usos++; Serial.println(usos); if(v>saldo){ resto=saldo; return false; } saldo-=v; resto=saldo; ++n; total++; return true; } int dobro(int saldo){ this->saldo=saldo; return ajuda()*2; } int ajuda(){ return (int)saldo; } int item(int i){ return v[i]; } void troca(Conta &o){ float t=saldo; saldo=o.saldo; o.saldo=t; } };
void Conta::poe(float v){ saldo+=v; n+=1; if(n>100) n=0; }
struct Ponto { int x, y; Ponto(int a, int b){ x=a; y=b; } Ponto mais(const Ponto &o) const { return Ponto(x+o.x, y+o.y); } int norma1(){ return abs(x)+abs(y); } };
Conta a(50), c; Conta cs[2]={Conta(1),Conta(2)}; Ponto o(1,2);
void mostra(const Conta &k){ Serial.println(k.ler()); }
void setup(){ Serial.begin(115200); a.poe(2.5); Serial.println(a.ler()); Serial.println(c.ler()); float r; if(a.tira(10,r)) Serial.println(r); a.tira(1000,r); Serial.println(r); Serial.println(total); Serial.println(a.vezes()); Serial.println(a.vezes()+1); Serial.println(a.dobro(7)); mostra(a); a.troca(c); mostra(a); mostra(c); Serial.println(cs[1].ler()); cs[0].poe(4); mostra(cs[0]); Ponto p=o.mais(Ponto(3,-9)); Serial.println(p.x); Serial.println(p.norma1()); Serial.println(o.x); Conta k(5); k.poe(1); mostra(k); Serial.println(k.item(2)); Conta w=k; w.poe(1); mostra(k); p=Ponto(8,8); Serial.println(p.y); Ponto q={4,5}; Serial.println(q.mais(p).x);
 Serial.println("FIM"); }
void loop(){}`,
];
test('tradutor: struct, classe e passagem por referência dão a mesma saída no Uno e no ESP32', async () => {
  for (const c of OBJETOS) {
    const uno = new Simulacao(monta('t', [['uno', 0, 0]], []), await hexDe(c)), a = saida(uno), { s, o, u } = await noEsp(monta('t', [['esp32', 0, 0]], [], { codigo: c }));
    while (!a.t.includes('FIM') && uno.circ.t < 3) uno.rodar(uno.circ.t + 0.02);
    while (!o.t.includes('FIM') && !u.erro && s.circ.t < 6) s.rodar(s.circ.t + 0.02);
    assert.equal(u.erro, undefined);
    assert.ok(a.t.includes('FIM')); assert.equal(o.t.split('FIM')[0], a.t.split('FIM')[0]);
  }
});

test('timers do ESP32, nas duas versões da biblioteca, e memória livre', async () => {
  const base = (monta: string) => `hw_timer_t *timer = NULL;
portMUX_TYPE trava = portMUX_INITIALIZER_UNLOCKED;
volatile int n = 0;
void IRAM_ATTR conta() { portENTER_CRITICAL_ISR(&trava); n++; portEXIT_CRITICAL_ISR(&trava); }
void setup() {
  Serial.begin(115200);
  ${monta}
  delay(105);
  Serial.println(n);
  Serial.println(ESP.getFreeHeap() > 20000 && ESP.getFreeHeap() < ESP.getHeapSize());
}
void loop() {}`;
  for (const m of ['timer = timerBegin(0, 80, true);\n  timerAttachInterrupt(timer, &conta, true);\n  timerAlarmWrite(timer, 10000, true);\n  timerAlarmEnable(timer);', 'timer = timerBegin(1000000);\n  timerAttachInterrupt(timer, &conta);\n  timerAlarm(timer, 10000, true, 0);']) {
    const { s, o, u } = await noEsp(monta('t', [['esp32', 0, 0]], [], { codigo: base(m) }));
    s.rodar(0.4); assert.equal(u.erro, undefined); assert.equal(o.t, '10\n1\n');
  }
});

test('no ESP32: NeoPixel da Adafruit, Stepper e MPU6050 pela Wire', async () => {
  const p = monta('t', [['esp32', 0, 0], ['neopixel', 0, 300, 0, { n: 3 }], ['passo28', 0, 500], ['mpu6050', 300, 300, 0, { rol: 90 }], ['fonte', 500, 0, 0, { v: 5 }]],
    ['esp321.IO5 neopixel1.DIN', 'fonte1.+ neopixel1.VCC', 'neopixel1.GND esp321.GND', 'fonte1.− esp321.GND', 'fonte1.+ passo281.+', 'passo281.− esp321.GND', 'esp321.IO13 passo281.IN1', 'esp321.IO12 passo281.IN2', 'esp321.IO14 passo281.IN3', 'esp321.IO27 passo281.IN4', 'esp321.3V3 mpu60501.VCC', 'mpu60501.GND esp321.GND', 'esp321.IO21 mpu60501.SDA', 'esp321.IO22 mpu60501.SCL'], { codigo: `#include <Adafruit_NeoPixel.h>
#include <Stepper.h>
#include <Wire.h>
Adafruit_NeoPixel fita(3, 5, NEO_GRB + NEO_KHZ800);
Stepper motor(2048, 13, 14, 12, 27);
int16_t le(int r) { Wire.beginTransmission(0x68); Wire.write(r); Wire.endTransmission(false); Wire.requestFrom(0x68, 2, true); int16_t v = Wire.read() << 8; v |= Wire.read(); return v; }
void setup() {
  Serial.begin(115200); Wire.begin();
  fita.begin(); fita.setPixelColor(0, 255, 0, 0); fita.setPixelColor(1, fita.Color(1, 128, 254)); fita.setPixelColor(2, Adafruit_NeoPixel::ColorHSV(21845)); fita.show();
  Wire.beginTransmission(0x68); Wire.write(0x6B); Wire.write(0); Serial.println(Wire.endTransmission());
  Serial.println(le(0x3D));
  motor.setSpeed(12); motor.step(64);
}
void loop() {}` });
  const { s, o, u } = await noEsp(p);
  s.rodar(0.8); assert.equal(u.erro, undefined); assert.equal(o.t, '0\n16384\n');
  assert.deepEqual([...(s.modulo('neopixel1') as Neopixel).cores], [0, 255, 0, 128, 1, 254, 255, 0, 0]);
  assert.ok(Math.abs((s.modulo('passo281') as Passo28).angulo - 64 * 360 / 2048) < 0.5);
});
