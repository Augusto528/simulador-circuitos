// Circuitos prontos da tela inicial.
import { SSD1306_PY } from './ssd1306py.ts';
import { colorir } from './fios.ts';
import { TIPOS } from './pecas.ts';
import { exemploBlink, novaPeca, novoProjeto, OSC_PADRAO, type Osc, type Projeto } from './projeto.ts';

export type P = [tipo: string, x: number, y: number, rot?: number, v?: Record<string, number | string>];

export function monta(nome: string, pecas: P[], fios: string[], mais: { codigo?: string; abas?: Projeto['abas']; osc?: Partial<Osc> } = {}): Projeto {
  const p = novoProjeto(nome);
  for (const [tipo, x, y, rot = 0, v] of pecas) { const q = novaPeca(tipo, x, y, p.pecas); q.rot = rot; Object.assign(q.v, v); p.pecas.push(q); }
  const ponta = (s: string) => { const i = s.indexOf('.'); return { peca: s.slice(0, i), pino: s.slice(i + 1) }; };
  p.fios = fios.map((f) => { const [a, b, ...d] = f.split(' '); return { a: ponta(a), b: ponta(b), dobras: d.map((k) => k.split(',').map(Number) as [number, number]) }; });
  if (p.pecas.some((q) => TIPOS[q.tipo].placa)) colorir(p);
  if (mais.codigo) p.codigo = mais.codigo;
  if (mais.abas) p.abas = mais.abas;
  if (mais.osc) p.osc = { ...OSC_PADRAO, ...mais.osc };
  return p;
}

const POT = `// Lê o potenciômetro e escreve a tensão na serial
void setup() {
  Serial.begin(9600);
}

void loop() {
  int leitura = analogRead(A0);
  float volts = leitura * 5.0 / 1023.0;
  Serial.print(volts);
  Serial.println(" V");
  delay(500);
}
`;

const RGB = `// Passeia pelas cores com PWM
int pinos[] = {11, 10, 9};

void setup() {
  for (int i = 0; i < 3; i++) pinMode(pinos[i], OUTPUT);
}

void loop() {
  for (int i = 0; i < 3; i++) {
    for (int k = 0; k < 256; k++) {
      analogWrite(pinos[i], 255 - k);
      analogWrite(pinos[(i + 1) % 3], k);
      delay(5);
    }
  }
}
`;

const MOTOR = `// Acelera e freia o motor com PWM
void setup() {
  pinMode(9, OUTPUT);
}

void loop() {
  for (int k = 0; k < 256; k++) {
    analogWrite(9, k);
    delay(8);
  }
  for (int k = 255; k >= 0; k--) {
    analogWrite(9, k);
    delay(8);
  }
}
`;

const TEMPERATURA = `// DHT22 no pino 2 e LCD por I2C. Mude a temperatura tocando no sensor.
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <DHT.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);
DHT dht(2, DHT22);
float temperatura, umidade;
byte gota[8] = {4, 4, 10, 10, 17, 17, 17, 14};

void setup() {
  dht.begin();
  lcd.init();
  lcd.backlight();
  lcd.createChar(0, gota);
}

void loop() {
  temperatura = dht.readTemperature();
  umidade = dht.readHumidity();
  lcd.setCursor(0, 0);
  lcd.print("Temp. ");
  lcd.print(temperatura, 1);
  lcd.print((char)223);
  lcd.print("C  ");
  lcd.setCursor(0, 1);
  lcd.write(byte(0));
  lcd.print(" ");
  lcd.print(umidade, 1);
  lcd.print(" %  ");
  delay(2000);
}
`;

const GIRA = `// O encoder escolhe o ângulo do servo; o botão dele volta para 90 graus
#include <Servo.h>

Servo servo;
volatile int angulo = 90;

void gira() {
  if (digitalRead(3) == HIGH) angulo += 10;
  else angulo -= 10;
  angulo = constrain(angulo, 0, 180);
}

void setup() {
  pinMode(4, INPUT_PULLUP);
  servo.attach(9);
  attachInterrupt(digitalPinToInterrupt(2), gira, FALLING);
}

void loop() {
  if (digitalRead(4) == LOW) angulo = 90;
  servo.write(angulo);
  delay(15);
}
`;

const TRENA = `// Trena com ultrassom e OLED. A medida fica na aba trena.h.
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include "trena.h"

Adafruit_SSD1306 tela(128, 64, &Wire, -1);
float distancia;

void setup() {
  prepararTrena();
  tela.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  tela.setTextColor(WHITE);
}

void loop() {
  distancia = medirCm();
  tela.clearDisplay();
  tela.setTextSize(1);
  tela.setCursor(0, 0);
  tela.print("Distancia");
  tela.setTextSize(3);
  tela.setCursor(0, 18);
  tela.print(distancia, 1);
  tela.drawRect(0, 54, 128, 10, WHITE);
  tela.fillRect(0, 54, map(distancia, 0, 400, 0, 128), 10, WHITE);
  tela.display();
  delay(200);
}
`;
const TRENA_H = `#pragma once
#include <Arduino.h>

const int TRIG = 7;
const int ECO = 6;

void prepararTrena() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECO, INPUT);
}

// O som vai e volta a 343 m/s: 0,0343 cm por microssegundo
float medirCm() {
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long duracao = pulseIn(ECO, HIGH);
  return duracao * 0.0343 / 2;
}
`;

const CHAVES = `; Lê as chaves em PB0 a PB3 e mostra o valor nos LEDs de PA0 a PA3
PORTA_A  equ 60h
PORTA_B  equ 61h
CONTROLE equ 63h

    org 100h
    mov al, 82h         ; porta A saída, porta B entrada, modo 0
    out CONTROLE, al

volta:
    in al, PORTA_B
    and al, 0fh         ; só os 4 bits das chaves
    out PORTA_A, al
    jmp volta
`;

const SOMA = `; Soma os números de um vetor e escreve o total
; Toque em Passo na aba CPU para ver cada instrução
.model small
.stack 100h

.data
vetor  dw 12, 30, 7, 101, 50
QUANT  equ ($ - vetor) / 2
total  dw ?
texto  db 'Total: $'

.code
principal proc
    mov ax, @data
    mov ds, ax

    xor ax, ax          ; acumulador
    mov cx, QUANT
    mov si, offset vetor
soma:
    add ax, [si]
    add si, 2
    loop soma
    mov total, ax

    mov ah, 9
    mov dx, offset texto
    int 21h
    mov ax, total
    call escreve

    mov ax, 4c00h
    int 21h
principal endp

; Escreve AX em decimal: empilha os restos da divisão por 10
escreve proc
    mov bx, 10
    xor cx, cx
divide:
    xor dx, dx
    div bx
    push dx
    inc cx
    cmp ax, 0
    jne divide
mostra:
    pop dx
    add dl, '0'
    mov ah, 2
    int 21h
    loop mostra
    ret
escreve endp
end principal
`;

const CONTADOR = `; Conta de 0 a 9 no display a cada pulso em INTR (sintaxe do NASM)
segment code
..start:
    mov ax, data
    mov ds, ax
    mov ax, stack
    mov ss, ax
    mov sp, stacktop

    mov al, 80h             ; 8255: todas as portas como saída
    out 63h, al

    xor ax, ax              ; vetor 08h: endereço 0000:0020h
    mov es, ax
    cli
    mov word [es:8*4], conta
    mov word [es:8*4+2], cs
    sti
    call mostra

.espera:
    hlt                     ; dorme até a interrupção
    jmp .espera

conta:                      ; rotina de interrupção
    push ax
    inc byte [numero]
    cmp byte [numero], 10
    jb .ok
    mov byte [numero], 0
.ok:
    call mostra
    pop ax
    iret

mostra:
    push bx
    mov bx, tabela
    mov al, [numero]
    xlatb                   ; AL = tabela[AL]
    out 60h, al
    pop bx
    ret

segment data
numero: db 0
tabela: db 3Fh, 06h, 5Bh, 4Fh, 66h, 6Dh, 7Dh, 07h, 7Fh, 6Fh

segment stack stack
    resb 256
stacktop:
`;

/** Placas em que o app roda MicroPython. */
export const emPython = (placa: string) => placa === 'pico' || placa.startsWith('esp32');
const VAZIO_PICO = 'from machine import Pin\nimport time\n\n';
const PICO_PISCA = `# Pisca o LED do GP15 e o da placa, que é o 25
from machine import Pin
import time

led = Pin(15, Pin.OUT)
placa = Pin(25, Pin.OUT)

while True:
    led.toggle()
    placa.toggle()
    print("LED", led.value())
    time.sleep(0.5)
`;
const PICO_BRILHO = `# O potenciômetro no GP26 ajusta o brilho do LED por PWM
from machine import ADC, PWM, Pin
import time

pot = ADC(26)
led = PWM(Pin(15))
led.freq(1000)

while True:
    x = pot.read_u16()          # de 0 a 65535
    led.duty_u16(x)
    print("%.2f V, brilho %d %%" % (x * 3.3 / 65535, x * 100 // 65535))
    time.sleep(0.2)
`;
const ESP_PISCA = `# Pisca o LED do pino 23
from machine import Pin
import time

led = Pin(23, Pin.OUT)

while True:
    led.value(not led.value())
    print("LED", led.value())
    time.sleep(0.5)
`;
const ESP_BRILHO = `# O potenciômetro no pino 34 ajusta o brilho do LED por PWM
from machine import ADC, PWM, Pin
import time

pot = ADC(Pin(34), atten=ADC.ATTN_11DB)   # sem a atenuação, a escala termina perto de 1 V
led = PWM(Pin(23), freq=1000)

while True:
    mv = pot.read_uv() // 1000
    led.duty_u16(min(65535, mv * 65535 // 3300))
    print("%d mV, brilho %d %%" % (mv, mv * 100 // 3300))
    time.sleep(0.2)
`;
const ESP_PAGINA = `# A placa entra no Wi-Fi e serve uma página que acende o LED e mostra a temperatura.
# Rode, espere "pronto" na serial e toque em Página da placa.
import network, socket, time, dht
from machine import Pin

led = Pin(23, Pin.OUT)
sensor = dht.DHT22(Pin(27))

wifi = network.WLAN(network.STA_IF)
wifi.active(True)
wifi.connect("Simulador")          # na placa de verdade: o nome da sua rede e a senha
while not wifi.isconnected():
    time.sleep_ms(100)

PAGINA = """HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8

<meta name=viewport content="width=device-width">
<body style="font-family:sans-serif;text-align:center">
<h1>Minha placa</h1>
<p>Temperatura: <b>%.1f °C</b>, umidade: <b>%.1f %%</b></p>
<p>LED: <b>%s</b></p>
<p><a href="/liga">Ligar</a> &nbsp; <a href="/desliga">Desligar</a> &nbsp; <a href="/">Atualizar</a></p>
"""

s = socket.socket()
s.bind(("", 80))
s.listen(2)
print("pronto em http://" + wifi.ifconfig()[0])

while True:
    c, de = s.accept()
    pedido = c.recv(1024).decode()
    caminho = pedido.split(" ")[1] if " " in pedido else "/"
    print("pediram", caminho)
    if caminho == "/liga":
        led(1)
    if caminho == "/desliga":
        led(0)
    sensor.measure()
    c.sendall((PAGINA % (sensor.temperature(), sensor.humidity(), "ligado" if led() else "desligado")).replace("\\n", "\\r\\n"))
    c.close()
`;
const ESP_MQTT = `# A placa publica a temperatura por MQTT e obedece ao tópico casa/luz.
# Rode, espere "pronto" na serial, toque em MQTT e publique 1 ou 0 em casa/luz.
import network, time, dht
from machine import Pin
from umqtt.simple import MQTTClient

led = Pin(23, Pin.OUT)
sensor = dht.DHT22(Pin(27))

wifi = network.WLAN(network.STA_IF)
wifi.active(True)
wifi.connect("Simulador")          # na placa de verdade: o nome da sua rede e a senha
while not wifi.isconnected():
    time.sleep_ms(100)

def chegou(topico, mensagem):
    print("chegou", topico.decode(), mensagem.decode())
    led(mensagem == b"1")

mqtt = MQTTClient("minha-placa", "test.mosquitto.org")   # na placa de verdade: o seu servidor
mqtt.set_callback(chegou)
mqtt.connect()
mqtt.subscribe(b"casa/luz")
print("pronto")

antes = time.ticks_ms()
while True:
    mqtt.check_msg()               # chama a função chegou se houver mensagem
    if time.ticks_diff(time.ticks_ms(), antes) > 2000:
        antes = time.ticks_ms()
        sensor.measure()
        mqtt.publish(b"casa/temperatura", b"%.1f" % sensor.temperature())
    time.sleep_ms(20)
`;
const ESP_TOQUE = `# Encoste o dedo no sensor: o LED acende enquanto você segura.
from machine import Pin, TouchPad
import time

sensor = TouchPad(Pin(4))
led = Pin(23, Pin.OUT)

while True:
    valor = sensor.read()          # no ESP32 o número cai com o dedo; no S3 ele sobe
    led(valor < 600)
    print(valor)
    time.sleep_ms(100)
`;
const MATRIZ = `// Um rosto que pisca na matriz de 8 x 8, pelo SPI do Arduino.
#include <SPI.h>

const int CS = 10;
const byte ABERTO[8]  = {0x3C, 0x42, 0xA5, 0x81, 0xA5, 0x99, 0x42, 0x3C};
const byte FECHADO[8] = {0x3C, 0x42, 0x81, 0xE7, 0x81, 0x99, 0x42, 0x3C};

// Cada mensagem tem dois bytes: o registrador e o valor.
void manda(byte registrador, byte valor) {
  digitalWrite(CS, LOW);
  SPI.transfer(registrador);
  SPI.transfer(valor);
  digitalWrite(CS, HIGH);
}

void desenha(const byte *linhas) {
  for (int i = 0; i < 8; i++) manda(i + 1, linhas[i]);
}

void setup() {
  pinMode(CS, OUTPUT);
  digitalWrite(CS, HIGH);
  SPI.begin();
  manda(15, 0);   // sai do modo de teste
  manda(9, 0);    // usa os bits como LEDs, sem decodificar números
  manda(11, 7);   // mostra as oito linhas
  manda(10, 4);   // brilho, de 0 a 15
  manda(12, 1);   // liga
}

void loop() {
  desenha(ABERTO);
  delay(1200);
  desenha(FECHADO);
  delay(200);
}
`;
const ESP_ARDUINO = `// O mesmo brilho por PWM, escrito como no Arduino.
// O app traduz para Python ao rodar: veja em "Ver em Python".
const int POT = 34;
const int LED = 23;
unsigned long antes = 0;

void setup() {
  Serial.begin(115200);
}

void loop() {
  int lido = analogRead(POT);          // 0 a 4095: o ESP32 lê com 12 bits
  int brilho = map(lido, 0, 4095, 0, 255);
  analogWrite(LED, brilho);
  if (millis() - antes >= 200) {
    antes = millis();
    Serial.print("Lido ");
    Serial.print(lido);
    Serial.print(", brilho ");
    Serial.println(brilho);
  }
  delay(10);
}
`;
const BARRA = `// Barra de LEDs no Mega: gire o potenciômetro. O A8 não existe no Uno.
const int LEDS = 5;   // pinos 23, 29, 35, 41 e 47

void setup() {
  Serial.begin(9600);
  for (int i = 0; i < LEDS; i++) pinMode(23 + 6 * i, OUTPUT);
}

void loop() {
  int lido = analogRead(A8);
  int acesos = map(lido, 0, 1024, 0, LEDS + 1);
  for (int i = 0; i < LEDS; i++) digitalWrite(23 + 6 * i, i < acesos);
  Serial.print(lido);
  Serial.print(" -> ");
  Serial.println(acesos);
  delay(100);
}
`;
const TINY_LCD = `// ATtiny85: LM35 no PB4 e LCD por I2C (SDA no PB0, SCL no PB2).
// Mude a temperatura tocando no sensor. O chip roda a 8 MHz.
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);
const int LED = 1;   // PB1, com PWM

void setup() {
  pinMode(LED, OUTPUT);
  lcd.init();
  lcd.backlight();
  lcd.print("ATtiny85");
  analogReference(INTERNAL2V56);   // 2,56 V: mede até 255 °C, em passos de 0,25 °C
}

void loop() {
  int soma = 0;
  for (byte i = 0; i < 8; i++) soma += analogRead(A2);   // A2 fica no PB4
  float temperatura = soma / 8.0 * 256.0 / 1024;
  lcd.setCursor(0, 1);
  lcd.print(temperatura, 1);
  lcd.print(" C  ");
  analogWrite(LED, constrain(map(temperatura, 20, 50, 0, 255), 0, 255));
  delay(200);
}
`;
const PICO_TEMPERATURA = `# DHT22 no GP22 e OLED no I2C 0 (SDA no GP4, SCL no GP5)
from machine import I2C, Pin
from ssd1306 import SSD1306_I2C
import dht
import time

sensor = dht.DHT22(Pin(22, Pin.IN, Pin.PULL_UP))
i2c = I2C(0, sda=Pin(4), scl=Pin(5), freq=400000)
tela = SSD1306_I2C(128, 64, i2c)

while True:
    sensor.measure()
    t, u = sensor.temperature(), sensor.humidity()
    tela.fill(0)
    tela.text("Pico", 48, 0)
    tela.hline(0, 12, 128, 1)
    tela.text("Temp. %.1f C" % t, 8, 24)
    tela.text("Umid. %.0f %%" % u, 8, 42)
    tela.show()
    print(t, u)
    time.sleep(2)
`;

const ESP_TEMPERATURA = PICO_TEMPERATURA.replace('no GP22 e', 'no pino 27 e').replace('SDA no GP4, SCL no GP5', 'SDA no 21, SCL no 22').replace('Pin(22, Pin.IN', 'Pin(27, Pin.IN')
  .replace('sda=Pin(4), scl=Pin(5)', 'sda=Pin(21), scl=Pin(22)').replace('"Pico", 48', '"ESP32", 44');

const SEMAFORO = `// Semáforo: verde 4 s, amarelo 1 s, vermelho 5 s
const int VERMELHO = 12, AMARELO = 11, VERDE = 10;

void setup() {
  pinMode(VERMELHO, OUTPUT);
  pinMode(AMARELO, OUTPUT);
  pinMode(VERDE, OUTPUT);
}

void acende(int pino, int ms) {
  digitalWrite(pino, HIGH);
  delay(ms);
  digitalWrite(pino, LOW);
}

void loop() {
  acende(VERDE, 4000);
  acende(AMARELO, 1000);
  acende(VERMELHO, 5000);
}
`;

const THEREMIN = `// Theremin de luz: a luz no LDR muda a nota do buzzer
void setup() {
  Serial.begin(9600);
}

void loop() {
  int luz = analogRead(A0);
  int nota = map(luz, 0, 1023, 100, 1500);
  tone(8, nota);
  Serial.print(nota);
  Serial.println(" Hz");
  delay(100);
}
`;

const POSTE = `// Luz de poste: acende quando escurece, com folga para não piscar
const int LED = 9;
bool acesa = false;

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  int luz = analogRead(A0);
  if (luz < 300) acesa = true;
  if (luz > 500) acesa = false;
  digitalWrite(LED, acesa);
  delay(50);
}
`;

export const EXEMPLOS: { grupo: 'arduino' | 'pico' | 'esp32' | 'circuitos' | 'digital'; sobre: string; projeto: () => Projeto }[] = [
  { grupo: 'arduino', sobre: 'Primeiro programa do Arduino', projeto: () => { const p = exemploBlink(); colorir(p); return p; } },
  { grupo: 'arduino', sobre: 'Três LEDs com o tempo de cada fase', projeto: () => monta('Semáforo', [['uno', 0, 0], ...['vermelho', 'amarelo', 'verde'].flatMap((cor, i): P[] => [['resistor', -100 + 140 * i, -210, 3, { r: 220 }], ['led', -100 + 140 * i, -310, 3, { cor }]])],
    ['uno1.12 resistor1.a', 'uno1.11 resistor2.a -80,-150 40,-150', 'uno1.10 resistor3.a -60,-130 180,-130', ...[1, 2, 3].map((k) => `resistor${k}.b led${k}.a`), 'led1.b led2.b', 'led2.b led3.b', 'led1.b uno1.GND -190,-350 -190,-130 -140,-130'], { codigo: SEMAFORO }) },
  { grupo: 'arduino', sobre: 'Toque no sensor e mude a luz: a nota do buzzer muda', projeto: () => monta('Theremin de luz', [['uno', 0, 0], ['ldr', 160, 180], ['resistor', 40, 180, 0, { r: 10000 }], ['buzzer', 40, -180]],
    ['uno1.5V ldr1.b -40,240 200,240', 'resistor1.b ldr1.a', 'uno1.A0 resistor1.b 60,140 80,140', 'resistor1.a uno1.GND3', 'uno1.8 buzzer1.+ 0,-130', 'buzzer1.− uno1.GND 80,-240 -140,-240'], { codigo: THEREMIN }) },
  { grupo: 'arduino', sobre: 'O LED acende quando você escurece o sensor', projeto: () => monta('Luz de poste automática', [['uno', 0, 0], ['ldr', 160, 180], ['resistor', 40, 180, 0, { r: 10000 }], ['resistor', 40, -170, 0, { r: 220 }], ['led', 160, -170]],
    ['uno1.5V ldr1.b -40,240 200,240', 'resistor1.b ldr1.a', 'uno1.A0 resistor1.b 60,140 80,140', 'resistor1.a uno1.GND3', 'uno1.9 resistor2.a -40,-130 0,-130', 'resistor2.b led1.a', 'led1.b uno1.GND 200,-230 -140,-230'], { codigo: POSTE }) },
  { grupo: 'arduino', sobre: 'Entrada analógica e monitor serial', projeto: () => monta('Potenciômetro na serial', [['uno', 0, 0], ['pot', 0, 190]], ['uno1.5V pot1.a', 'uno1.GND3 pot1.b', 'uno1.A0 pot1.cursor'], { codigo: POT }) },
  { grupo: 'arduino', sobre: 'PWM com Arduino Nano', projeto: () => monta('Cores com LED RGB', [['nano', 0, 0], ['resistor', -200, 130, 1, { r: 220 }], ['resistor', -100, 130, 1, { r: 220 }], ['resistor', 0, 130, 1, { r: 220 }], ['rgb', 160, 230]],
    ['nano1.11 resistor1.a', 'nano1.10 resistor2.a', 'nano1.9 resistor3.a', 'resistor1.b rgb1.B', 'resistor2.b rgb1.G', 'resistor3.b rgb1.R', 'nano1.GND2 rgb1.K 80,90 200,90'], { codigo: RGB }) },
  { grupo: 'arduino', sobre: 'Arduino Mega: cinco LEDs e um potenciômetro no A8', projeto: () => monta('Barra de LEDs no Mega', [['mega', 0, 0], ['pot', 60, 290], ...[0, 1, 2, 3, 4].map((i): P => ['resistor', 380, 60 * i - 140, 0, { r: 220 }]), ...[0, 1, 2, 3, 4].map((i): P => ['led', 500, 60 * i - 140, 0, { cor: i < 3 ? 'verde' : i < 4 ? 'amarelo' : 'vermelho' }])],
    ['mega1.A8 pot1.cursor', 'mega1.5V pot1.a -180,290', 'mega1.GND2 pot1.b -160,340 120,340 120,290', ...[0, 1, 2, 3, 4].flatMap((i) => [`mega1.${23 + 6 * i} resistor${i + 1}.a`, `resistor${i + 1}.b led${i + 1}.a`, i < 4 ? `led${i + 1}.b led${i + 2}.b` : 'led5.b mega1.GND5 540,230 260,230'])], { codigo: BARRA }) },
  { grupo: 'arduino', sobre: 'ATtiny85: LM35 e LCD por I2C num chip de 8 pinos', projeto: () => monta('Termômetro com ATtiny85', [['tiny', 0, 0], ['lm35', 20, 180, 2], ['lcdi2c', 340, 60], ['resistor', 20, -200, 3, { r: 330 }], ['led', 100, -260]],
    ['tiny1.PB4 lm351.OUT', 'tiny1.VCC lm351.VS -60,-90 -130,-90 -130,240 60,240', 'tiny1.GND lm351.GND 60,100 -20,100', 'tiny1.PB1 resistor1.a', 'resistor1.b led1.a 20,-260', 'led1.b lcdi2c1.GND 140,-40 200,-40',
      'tiny1.PB0 lcdi2c1.SDA 60,-80 240,-80', 'tiny1.PB2 lcdi2c1.SCL -20,-110 260,-110', 'tiny1.VCC lcdi2c1.VCC -60,-140 220,-140', 'tiny1.GND lcdi2c1.GND 140,60 140,-40 200,-40'], { codigo: TINY_LCD }) },
  { grupo: 'pico', sobre: 'Primeiro programa em MicroPython', projeto: () => monta('Pico: pisca LED', [['pico', 0, 0], ['resistor', 180, 160, 1, { r: 220 }], ['led', 180, 260, 1]],
    ['pico1.GP15 resistor1.a', 'resistor1.b led1.a', 'led1.b pico1.GND8 140,300'], { codigo: PICO_PISCA }) },
  { grupo: 'pico', sobre: 'Entrada analógica e PWM: gire o potenciômetro', projeto: () => monta('Pico: brilho do LED', [['pico', 0, 0], ['pot', -20, -190, 2], ['resistor', 180, 160, 1, { r: 220 }], ['led', 180, 260, 1], ['canal', 280, 210, 1]],
    ['pico1.GP26 pot1.cursor', 'pico1.GND2 pot1.b', 'pico1.3V3 pot1.a -120,-240 20,-240', 'pico1.GP15 resistor1.a', 'resistor1.b led1.a', 'led1.b pico1.GND8 140,300', 'pico1.GP15 canal1.+ 180,90 280,90', 'canal1.− led1.b 280,300'], { codigo: PICO_BRILHO, osc: { base: 5e-4 } }) },
  { grupo: 'pico', sobre: 'DHT22 e OLED por I2C: toque no sensor e mude a temperatura', projeto: () => monta('Pico: temperatura no OLED', [['pico', 0, 0], ['dht', 20, -190], ['oled', 60, 270]],
    ['pico1.GP22 dht1.DADO', 'pico1.GND3 dht1.GND', 'pico1.3V3 dht1.VCC -120,-95 0,-95', 'pico1.GP4 oled1.SDA -100,135 80,135', 'pico1.GP5 oled1.SCL -80,115 60,115', 'pico1.GND6 oled1.GND -60,155 20,155', 'pico1.3V3 oled1.VCC -120,-110 -260,-110 -260,175 40,175'],
    { codigo: PICO_TEMPERATURA, abas: [{ nome: 'ssd1306.py', codigo: SSD1306_PY }] }) },
  { grupo: 'esp32', sobre: 'Primeiro programa no ESP32', projeto: () => monta('ESP32: pisca LED', [['esp32', 0, 0], ['resistor', 160, 180, 1, { r: 220 }], ['led', 160, 280, 1]],
    ['esp321.IO23 resistor1.a', 'resistor1.b led1.a', 'led1.b esp321.GND3 240,320 240,110 180,110'], { codigo: ESP_PISCA }) },
  { grupo: 'esp32', sobre: 'Primeiro programa no ESP32-S3', projeto: () => monta('ESP32-S3: pisca LED', [['esp32s3', 0, 0], ['resistor', 160, 180, 1, { r: 220 }], ['led', 160, 280, 1]],
    ['esp32s31.IO1 resistor1.a', 'resistor1.b led1.a', 'led1.b esp32s31.GND4 280,320 280,110 220,110'], { codigo: ESP_PISCA.replaceAll('23', '1') }) },
  { grupo: 'esp32', sobre: 'Primeiro programa no ESP32-C3', projeto: () => monta('ESP32-C3: pisca LED', [['esp32c3', 0, 0], ['resistor', 0, 180, 1, { r: 220 }], ['led', 0, 280, 1]],
    ['esp32c31.IO7 resistor1.a', 'resistor1.b led1.a', 'led1.b esp32c31.GND8 120,320 120,110 20,110'], { codigo: ESP_PISCA.replaceAll('23', '7') }) },
  { grupo: 'esp32', sobre: 'Entrada analógica e PWM: gire o potenciômetro', projeto: () => monta('ESP32: brilho do LED', [['esp32', 0, 0], ['pot', 100, -210, 2], ['resistor', 160, 180, 1, { r: 220 }], ['led', 160, 280, 1], ['canal', 300, 230, 1]],
    ['esp321.IO34 pot1.cursor', 'esp321.GND pot1.b -80,-210', 'esp321.3V3 pot1.a 180,-210', 'esp321.IO23 resistor1.a', 'resistor1.b led1.a', 'led1.b esp321.GND3 240,320 240,130 180,130', 'esp321.IO23 canal1.+ 160,110 300,110', 'canal1.− led1.b 300,320'], { codigo: ESP_BRILHO, osc: { base: 5e-4 } }) },
  { grupo: 'esp32', sobre: 'Código do Arduino, traduzido para Python ao rodar', projeto: () => monta('ESP32: sketch do Arduino', [['esp32', 0, 0], ['pot', 100, -210, 2], ['resistor', 160, 180, 1, { r: 220 }], ['led', 160, 280, 1]],
    ['esp321.IO34 pot1.cursor', 'esp321.GND pot1.b -80,-210', 'esp321.3V3 pot1.a 180,-210', 'esp321.IO23 resistor1.a', 'resistor1.b led1.a', 'led1.b esp321.GND3 240,320 240,130 180,130'], { codigo: ESP_ARDUINO }) },
  { grupo: 'esp32', sobre: 'Wi-Fi: uma página que acende o LED e mostra a temperatura', projeto: () => monta('ESP32: página web', [['esp32', 0, 0], ['dht', -20, -210], ['resistor', 160, 180, 1, { r: 220 }], ['led', 160, 280, 1]],
    ['esp321.IO27 dht1.DADO', 'esp321.GND dht1.GND -80,-105 0,-105', 'esp321.3V3 dht1.VCC 180,-120 -40,-120', 'esp321.IO23 resistor1.a', 'resistor1.b led1.a', 'led1.b esp321.GND3 240,320 240,130 180,130'], { codigo: ESP_PAGINA }) },
  { grupo: 'esp32', sobre: 'MQTT: publica a temperatura e acende o LED por mensagem', projeto: () => monta('ESP32: MQTT', [['esp32', 0, 0], ['dht', -20, -210], ['resistor', 160, 180, 1, { r: 220 }], ['led', 160, 280, 1]],
    ['esp321.IO27 dht1.DADO', 'esp321.GND dht1.GND -80,-105 0,-105', 'esp321.3V3 dht1.VCC 180,-120 -40,-120', 'esp321.IO23 resistor1.a', 'resistor1.b led1.a', 'led1.b esp321.GND3 240,320 240,130 180,130'], { codigo: ESP_MQTT }) },
  { grupo: 'esp32', sobre: 'Encoste o dedo no sensor e o LED acende', projeto: () => monta('ESP32: sensor de toque', [['esp32', 0, 0], ['toque', -60, 180, 2], ['resistor', 160, 180, 1, { r: 220 }], ['led', 160, 280, 1]],
    ['esp321.IO4 toque1.pad', 'esp321.IO23 resistor1.a', 'resistor1.b led1.a', 'led1.b esp321.GND3 240,320 240,130 180,130'], { codigo: ESP_TOQUE }) },
  { grupo: 'esp32', sobre: 'DHT22 e OLED por I2C: toque no sensor e mude a temperatura', projeto: () => monta('ESP32: temperatura no OLED', [['esp32', 0, 0], ['dht', -20, -210], ['oled', 100, 290]],
    ['esp321.IO27 dht1.DADO', 'esp321.GND dht1.GND -80,-105 0,-105', 'esp321.3V3 dht1.VCC 180,-120 -40,-120', 'esp321.IO21 oled1.SDA 80,130 120,130', 'esp321.IO22 oled1.SCL 140,150 100,150', 'esp321.GND2 oled1.GND', 'esp321.3V3 oled1.VCC 180,-120 290,-120 290,170 80,170'],
    { codigo: ESP_TEMPERATURA, abas: [{ nome: 'ssd1306.py', codigo: SSD1306_PY }] }) },
  { grupo: 'circuitos', sobre: 'Peças espetadas nos furos: cada meia coluna é um ponto só', projeto: () => monta('LED na protoboard', [['protoboard', 0, 0], ['fonte', -420, 40, 1], ['resistor', -120, -60, 0, { r: 220 }], ['led', -80, 0, 1], ['botao', 0, 80]],
    ['fonte1.+ protoboard1.+c1 -420,-140', 'fonte1.− protoboard1.−b1 -420,160', 'protoboard1.+c7 protoboard1.j7', 'protoboard1.b11 protoboard1.b13', 'protoboard1.a17 protoboard1.−b17']) },
  { grupo: 'circuitos', sobre: 'Transitório no osciloscópio', projeto: () => monta('Carga do capacitor', [['fonte', -120, 60, 1], ['resistor', 0, 0], ['capacitor', 100, 60, 1], ['canal', 200, 60, 1], ['terra', -120, 140]],
    ['fonte1.+ resistor1.a', 'resistor1.b capacitor1.a', 'fonte1.− capacitor1.b', 'canal1.+ capacitor1.a', 'canal1.− capacitor1.b', 'terra1.terra fonte1.−'], { osc: { base: 5e-4, doInicio: true } }) },
  { grupo: 'circuitos', sobre: 'Diodo, filtro e ondulação', projeto: () => monta('Retificador de meia onda', [['gerador', -160, 60, 1, { amp: 12 }], ['diodo', -60, 0], ['capacitor', 40, 60, 1, { c: 1e-4 }], ['resistor', 160, 60, 1], ['canal', 260, 60, 1], ['canal', -260, 60, 1], ['terra', -160, 140]],
    ['gerador1.+ diodo1.a', 'diodo1.b capacitor1.a', 'capacitor1.a resistor1.a', 'gerador1.− capacitor1.b', 'capacitor1.b resistor1.b', 'canal1.+ resistor1.a', 'canal1.− resistor1.b', 'canal2.+ gerador1.+', 'canal2.− gerador1.−', 'terra1.terra gerador1.−'], { osc: { gatilho: 1 } }) },
  { grupo: 'circuitos', sobre: 'Ressonância: abra Análise, Bode', projeto: () => monta('Filtro RLC', [['gerador', -200, 60, 1, { amp: 1, f: 5033 }], ['indutor', -120, 0], ['capacitor', 0, 0], ['resistor', 100, 60, 1, { r: 10 }], ['canal', 200, 60, 1], ['terra', -200, 140]],
    ['gerador1.+ indutor1.a', 'indutor1.b capacitor1.a', 'capacitor1.b resistor1.a', 'gerador1.− resistor1.b', 'canal1.+ resistor1.a', 'canal1.− resistor1.b', 'terra1.terra gerador1.−'], { osc: { base: 1e-4 } }) },
  { grupo: 'circuitos', sobre: 'Nós e malhas: abra Análise, Equações', projeto: () => monta('Duas malhas', [['fonte', -180, 60, 1, { v: 10 }], ['resistor', -90, 0, 0, { r: 2 }], ['resistor', 0, 60, 1, { r: 4 }], ['resistor', 90, 0, 0, { r: 6 }], ['fonte', 180, 60, 1, { v: 8 }], ['terra', 0, 140]],
    ['fonte1.+ resistor1.a', 'resistor1.b resistor2.a', 'resistor2.a resistor3.a', 'resistor3.b fonte2.+', 'fonte1.− resistor2.b', 'resistor2.b fonte2.−', 'terra1.terra resistor2.b']) },
  { grupo: 'circuitos', sobre: 'Estrela desequilibrada e corrente de neutro', projeto: () => monta('Carga trifásica', [['trifasica', -120, 0], ['resistor', 0, -80, 0, { r: 10 }], ['resistor', 0, 0, 0, { r: 10 }], ['resistor', 0, 80, 0, { r: 20 }], ['amperimetro', -60, 160, 0, { modo: 'rms' }]],
    ['trifasica1.A resistor1.a', 'trifasica1.B resistor2.a', 'trifasica1.C resistor3.a', 'resistor1.b resistor2.b', 'resistor2.b resistor3.b', 'amperimetro1.− resistor3.b', 'trifasica1.N amperimetro1.+']) },
  { grupo: 'circuitos', sobre: 'Transistor: veja o ganho no Bode e as curvas', projeto: () => monta('Emissor comum', [['fonte', -300, 0, 1, { v: 12 }], ['resistor', -80, -100, 1, { r: 47000 }], ['resistor', -80, 100, 1, { r: 10000 }], ['resistor', 40, -100, 1, { r: 2200 }], ['npn', 20, 0], ['resistor', 40, 100, 1, { r: 1000 }],
    ['gerador', -220, 100, 1, { amp: 0.005, f: 1000 }], ['capacitor', -160, 0, 0, { c: 1e-5 }], ['capacitor', 160, 100, 1, { c: 1e-3 }], ['canal', 280, 0, 1], ['terra', -80, 180]],
    ['fonte1.+ resistor1.a -300,-140', 'resistor1.a resistor3.a', 'resistor3.b npn1.C', 'resistor1.b npn1.B', 'npn1.B resistor2.a -80,0', 'npn1.E resistor4.a', 'resistor4.a capacitor2.a', 'gerador1.+ capacitor1.a -220,0', 'capacitor1.b npn1.B', 'fonte1.− gerador1.− -300,140', 'gerador1.− resistor2.b', 'resistor2.b resistor4.b', 'resistor4.b capacitor2.b', 'canal1.+ npn1.C 280,-60 40,-60', 'canal1.− capacitor2.b 280,140', 'terra1.terra resistor2.b'], { osc: { base: 2e-4 } }) },
  { grupo: 'circuitos', sobre: 'Amp-op com ganho −10', projeto: () => monta('Amplificador inversor', [['gerador', -240, 60, 1, { amp: 0.5, f: 1000 }], ['resistor', -160, -20, 0, { r: 1000 }], ['resistor', 0, -100, 0, { r: 10000 }], ['ampop', 0, 0], ['canal', 140, 60, 1], ['canal', -320, 60, 1], ['terra', -240, 160]],
    ['gerador1.+ resistor1.a -240,-20', 'resistor1.b ampop1.−', 'ampop1.− resistor2.a -80,-20 -80,-100', 'resistor2.b ampop1.saída 80,-100 80,0', 'gerador1.− ampop1.+ -60,100', 'canal1.+ ampop1.saída 140,0', 'canal1.− gerador1.−', 'canal2.+ gerador1.+', 'canal2.− gerador1.−', 'terra1.terra gerador1.−'], { osc: { base: 2e-4 } }) },
  { grupo: 'arduino', sobre: 'PWM, MOSFET e diodo de roda livre', projeto: () => monta('Motor com PWM', [['uno', 0, 0], ['resistor', 60, -180, 0, { r: 220 }], ['resistor', 200, -80, 1, { r: 10000 }], ['nmos', 280, -180], ['motor', 300, -300, 1], ['diodo', 440, -300, 3], ['fonte', 520, -180, 1, { v: 6 }]],
    ['uno1.9 resistor1.a -40,-180', 'resistor1.b nmos1.G', 'nmos1.G resistor2.a 200,-180', 'resistor2.b nmos1.S 200,-20 300,-20', 'nmos1.D motor1.−', 'motor1.+ diodo1.b', 'diodo1.a motor1.− 440,-240 300,-240', 'diodo1.b fonte1.+ 520,-340', 'fonte1.− nmos1.S 520,-20 300,-20', 'uno1.GND2 resistor2.b -20,130 200,130'], { codigo: MOTOR }) },
  { grupo: 'arduino', sobre: 'O Arduino liga uma carga de 12 V', projeto: () => monta('Relé com transistor', [['uno', 0, 0], ['resistor', 60, -160, 0, { r: 1000 }], ['npn', 180, -160], ['rele', 300, -260], ['diodo', 200, -260, 3], ['fonte', 460, -180, 1, { v: 12 }], ['resistor', 400, -300, 0, { r: 1000 }], ['led', 500, -300]],
    ['uno1.13 resistor1.a -120,-160', 'resistor1.b npn1.B', 'npn1.C rele1.A2', 'diodo1.a npn1.C', 'diodo1.b rele1.A1', 'uno1.5V rele1.A1 -40,150 -190,150 -190,-300 240,-300', 'npn1.E uno1.GND2 200,130 -20,130', 'rele1.COM fonte1.+', 'rele1.NA resistor2.a', 'resistor2.b led1.a', 'led1.b fonte1.− 560,-300 560,-140', 'fonte1.− npn1.E 460,-100 200,-100']) },
  { grupo: 'arduino', sobre: 'DHT22 e LCD por I2C: toque no sensor e mude a temperatura', projeto: () => monta('Termômetro no LCD', [['uno', 0, 0], ['dht', 120, -260], ['lcdi2c', 240, 300]],
    ['uno1.2 dht1.DADO 100,-150 120,-150', 'uno1.GND dht1.GND -140,-130 140,-130', 'uno1.5V dht1.VCC -40,130 -200,130 -200,-170 100,-170',
      'uno1.A4 lcdi2c1.SDA 120,135 140,135', 'uno1.A5 lcdi2c1.SCL 140,115 160,115', 'uno1.GND3 lcdi2c1.GND 0,170 100,170', 'uno1.5V lcdi2c1.VCC -40,190 120,190'], { codigo: TEMPERATURA }) },
  { grupo: 'arduino', sobre: 'Um rosto que pisca numa matriz 8 x 8, por SPI', projeto: () => monta('Matriz de LEDs', [['uno', 0, 0], ['matriz', 60, -300]],
    ['uno1.13 matriz1.CLK -120,-260', 'uno1.10 matriz1.CS -60,-120 -160,-120 -160,-280', 'uno1.11 matriz1.DIN -80,-140 -180,-140 -180,-300', 'uno1.GND matriz1.GND -140,-160 -200,-160 -200,-320', 'uno1.5V matriz1.VCC -40,130 -220,130 -220,-340'], { codigo: MATRIZ }) },
  { grupo: 'arduino', sobre: 'Toque nas setas do encoder com ele rodando', projeto: () => monta('Servo com encoder', [['uno', 0, 0], ['encoder', 60, -230], ['servo', 280, -60]],
    ['uno1.4 encoder1.SW', 'uno1.3 encoder1.DT', 'uno1.2 encoder1.CLK', 'uno1.GND encoder1.GND -140,-140 20,-140', 'uno1.5V encoder1.+ -40,130 -190,130 -190,-155 40,-155',
      'uno1.9 servo1.sinal -40,-120 180,-120 180,-40', 'uno1.GND2 servo1.− -20,150 200,150 200,-80', 'uno1.5V servo1.+ -40,130 190,130 190,-60'], { codigo: GIRA }) },
  { grupo: 'arduino', sobre: 'HC-SR04 e OLED, com o código em duas abas', projeto: () => monta('Trena ultrassônica', [['uno', 0, 0], ['hcsr04', 20, -230], ['oled', 140, 300]],
    ['uno1.7 hcsr041.TRIG', 'uno1.6 hcsr041.ECHO', 'uno1.GND hcsr041.GND -140,-130 40,-130', 'uno1.5V hcsr041.VCC -40,130 -190,130 -190,-150 -20,-150',
      'uno1.A5 oled1.SCL', 'uno1.A4 oled1.SDA 120,150 160,150', 'uno1.GND3 oled1.GND 0,170 100,170', 'uno1.5V oled1.VCC -40,190 120,190'], { codigo: TRENA, abas: [{ nome: 'trena.h', codigo: TRENA_H }] }) },
  { grupo: 'digital', sobre: 'Toque nas entradas; em Análise, Lógica há a tabela e o mapa', projeto: () => monta('Somador completo com portas', [['nivel', -240, -20], ['nivel', -240, 60], ['nivel', -240, 140], ['xou', 0, 0], ['xou', 200, 20], ['e', 200, 240], ['e', 200, 340], ['ou', 380, 290], ['indicador', 340, 20], ['indicador', 500, 290]],
    ['nivel1.Y xou1.A', 'nivel2.Y xou1.B -100,60 -100,20', 'xou1.Y xou2.A', 'nivel3.Y xou2.B 120,140 120,40', 'xou2.Y indicador1.A', 'xou1.Y e1.A 80,0 80,220', 'nivel3.Y e1.B 60,140 60,260', 'nivel1.Y e2.A -140,-20 -140,320', 'nivel2.Y e2.B -120,60 -120,360',
      'e1.Y ou1.A 280,240 280,270', 'e2.Y ou1.B 280,340 280,310', 'ou1.Y indicador2.A']) },
  { grupo: 'digital', sobre: 'Flip-flops JK no analisador lógico', projeto: () => monta('Contador síncrono de 4 bits', [['nivel', -180, -40, 0, { on: 1 }], ['relogio', -180, 120, 0, { f: 10 }], ...[0, 1, 2, 3].map((k): P => ['ffjk', 240 * k, 0]), ['e', 360, -140], ['e', 600, -160], ...[0, 1, 2, 3].map((k): P => ['sonda', 240 * k + 80, 220, 1])],
    [...[0, 1, 2, 3].flatMap((k) => [`ffjk${k + 1}.J ffjk${k + 1}.K ${240 * k - 100},-40 ${240 * k - 100},40`, `relogio1.CLK ffjk${k + 1}.CLK ${240 * k - 80},120 ${240 * k - 80},0`, `ffjk${k + 1}.Q sonda${k + 1}.A ${240 * k + 80},-40`]),
      'nivel1.Y ffjk1.J', 'ffjk1.Q ffjk2.J', 'ffjk1.Q e1.A 60,-160', 'ffjk2.Q e1.B', 'e1.Y ffjk3.J', 'e1.Y e2.A 420,-180', 'ffjk3.Q e2.B', 'e2.Y ffjk4.J'], { osc: { base: 0.2, gatilho: 3, borda: -1 } }) },
  { grupo: 'digital', sobre: '74163, 4511 e display de 7 segmentos', projeto: () => monta('Contador de 0 a 9', [['relogio', -200, -80], ['ci74161', 0, 0, 0, { clr: '163' }], ['ne', 0, -180, 2], ['ci4511', 200, 20], ...[0, 1, 2, 3, 4, 5, 6].map((i): P => ['resistor', 420, 60 * i - 160, 0, { r: 330 }]), ['display7', 640, 20], ['terra', 640, 140]],
    ['relogio1.CLK ci741611.CLK', ...['A', 'B', 'C', 'D'].map((k) => `ci741611.Q${k} ci45111.${k}`), 'ci741611.QA ne1.A 110,-40 110,-160', 'ci741611.QD ne1.B 90,20 90,-200', "ne1.Y ci741611.CLR' -100,-180 -100,-60",
      ...[300, 320, 340, 0, 340, 320, 300].map((x, i) => `ci45111.${'abcdefg'[i]} resistor${i + 1}.a${x ? ` ${x},${20 * i - 40} ${x},${60 * i - 160}` : ''}`), ...[560, 540, 520, 500].map((x, i) => `resistor${i + 1}.b display71.${'abcd'[i]} ${x},${60 * i - 160} ${x},${40 * i - 40}`),
      'resistor5.b display71.e 480,80 480,240 760,240 760,-40', 'resistor6.b display71.f 500,140 500,220 740,220 740,0', 'resistor7.b display71.g 720,200 720,40', 'display71.comum terra1.terra']) },
  { grupo: 'digital', sobre: 'Assembly 8086: toque nas chaves com ele rodando', projeto: () => monta('8086: chaves e LEDs', [['m8086', 0, 0],
    ...[0, 1, 2, 3].map((i): P => ['resistor', -20 - 100 * i, -160, 1, { r: 470 }]), ...[0, 1, 2, 3].map((i): P => ['led', -20 - 100 * i, -240, 3]),
    ...[0, 1, 2, 3].map((i): P => ['chave', 160 + 130 * i, -240, 1]), ...[0, 1, 2, 3].map((i): P => ['resistor', 160 + 130 * i, -160, 1, { r: 10000 }])],
    [...[0, 1, 2, 3].flatMap((i) => [`m80861.PA${i} resistor${i + 1}.b ${-20 - 20 * i},${-110 + 8 * i} ${-20 - 100 * i},${-110 + 8 * i}`, `resistor${i + 1}.a led${i + 1}.a`, ...(i ? [`led${i}.b led${i + 1}.b`] : []),
      `chave${i + 1}.b resistor${i + 5}.a`, ...(i ? [`chave${i}.a chave${i + 1}.a`, `resistor${i + 4}.b resistor${i + 5}.b`] : []),
      `m80861.PB${i} chave${i + 1}.b ${160 - 20 * i},${-76 - 8 * i} ${134 + 130 * i},${-76 - 8 * i} ${134 + 130 * i},-200`]),
    'm80861.5V chave4.a 100,110 660,110 660,-280', 'm80861.GND resistor8.b 120,90 550,90', 'led4.b m80861.GND2 -360,-280 -360,120 140,120'], { codigo: CHAVES }) },
  { grupo: 'digital', sobre: 'Assembly 8086 no estilo MASM: siga passo a passo', projeto: () => monta('8086: soma de um vetor', [['m8086', 0, 0]], [], { codigo: SOMA }) },
  { grupo: 'digital', sobre: 'Assembly 8086 no estilo NASM, com interrupção', projeto: () => monta('8086: contador no display', [['m8086', 0, 0], ['display7', 180, -300], ...[0, 1, 2, 3, 4, 5, 6].map((i): P => ['resistor', 20 - 100 * i, -170, 1, { r: 330 }]), ['gerador', 60, 160, 1, { onda: 'quadrada', amp: 2.5, dc: 2.5, f: 1 }]],
    [...[0, 1, 2, 3, 4, 5, 6].flatMap((i) => [`m80861.PA${i} resistor${i + 1}.b ${-20 - 20 * i},${-120 + 7 * i} ${20 - 100 * i},${-120 + 7 * i}`,
      `resistor${i + 1}.a display71.${'abcdefg'[i]} ${i < 4 ? `${20 - 100 * i},${-360 + 40 * i}` : `${20 - 100 * i},${-380 - 20 * (i - 4)} ${260 + 20 * (i - 4)},${-380 - 20 * (i - 4)} ${260 + 20 * (i - 4)},${-360 + 40 * (i - 4)}`}`]),
    'display71.comum m80861.GND3 180,-200 220,-200 220,90 160,90', 'gerador1.+ m80861.INTR', 'gerador1.− m80861.GND 60,220 120,220'], { codigo: CONTADOR }) },
  { grupo: 'digital', sobre: 'Assembly 8086 com 8253 e 8259: o tempo sem laço de espera', projeto: () => monta('8086: pisca por interrupção', [['m8086c', 0, 0], ['resistor', -20, -140, 3, { r: 470 }], ['led', 60, -200]],
    ['m8086c1.PA0 resistor1.a', 'resistor1.b led1.a -20,-200', 'led1.b m8086c1.GND 120,-200 120,-130 -210,-130 -210,110 120,110', 'm8086c1.OUT0 m8086c1.IR0 240,-90 440,-90 440,90 200,90'], { codigo: PISCA_8253 }) },
];

const VAZIO_ARDUINO = 'void setup() {\n  \n}\n\nvoid loop() {\n  \n}\n';
const PISCA_8253 = `; O contador 0 do 8253 sobe OUT0 a cada 50 ms. O fio leva OUT0 ao IR0 do 8259,
; que interrompe o 8086. A cada 10 pedidos o LED em PA0 troca de estado.
org 100h
    mov ax,2520h        ; vetor 20h
    mov dx,offset rotina
    int 21h
    mov al,80h          ; 8255: tudo saída
    out 63h,al
    mov al,13h          ; 8259, ICW1: borda, um só, com ICW4
    out 20h,al
    mov al,20h          ; ICW2: IR0 vira INT 20h
    out 21h,al
    mov al,1            ; ICW4: modo 8086
    out 21h,al
    mov al,0feh         ; máscara: só o IR0
    out 21h,al
    mov al,34h          ; 8253: contador 0, dois bytes, modo 2
    out 43h,al
    mov ax,50000        ; 50.000 pulsos de 1 MHz = 50 ms
    out 40h,al
    mov al,ah
    out 40h,al
    mov cx,10
    xor bl,bl
    sti
espera:
    hlt
    jmp espera

rotina:
    push ax
    dec cx
    jnz fim
    mov cx,10
    xor bl,1
    mov al,bl
    out 60h,al
fim:
    mov al,20h          ; fim da interrupção (EOI)
    out 20h,al
    pop ax
    iret
`;
const VAZIO_8086 = `org 100h

    mov ah, 9
    mov dx, offset texto
    int 21h         ; escreve o texto até o $

    mov ax, 4c00h
    int 21h         ; termina

texto db 'Pronto$'
`;

export const codigoVazio = (placa: string) => (/^m8086/.test(placa) ? VAZIO_8086 : emPython(placa) ? VAZIO_PICO : VAZIO_ARDUINO);
/** Código que a pessoa ainda não tocou: pode dar lugar ao da placa que ela puser. */
export const intocado = (codigo: string) => [novoProjeto('').codigo, VAZIO_ARDUINO, VAZIO_8086, VAZIO_PICO].includes(codigo);
