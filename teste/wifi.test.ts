import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monta } from '../src/exemplos.ts';
import type { Aba } from '../src/compilador.ts';
import type { Esp32 } from '../src/esp32.ts';
import { Simulacao } from '../src/simulacao.ts';
import { traduzir } from '../src/tradutor.ts';
import { lerHttp, redesDoPrograma, type Resposta } from '../src/wifi.ts';
import { chipEsp32 } from './util.ts';

const liga = async (tipo: string, codigo: string, abas?: Aba[]) => {
  const s = new Simulacao(monta('w', [[tipo, 0, 0]], []), { esp32: await chipEsp32(tipo), codigo, abas }), o = { t: '' };
  s.uno!.aoEnviar = (b) => { if (b !== 13) o.t += String.fromCharCode(b); };
  return { s, o, u: s.uno as Esp32 };
};
const ate = (s: Simulacao, f: () => boolean, max: number) => { while (!f() && s.circ.t < max) s.rodar(s.circ.t + 0.02); };

const CLIENTE = `import network, socket, time
REDE = "Casa do Augusto"
w = network.WLAN(network.STA_IF)
w.active(True)
print(sorted(r[0].decode() for r in w.scan()))
w.connect(REDE, "senha-boa")
while not w.isconnected(): time.sleep_ms(50)
print(w.ifconfig()[0])
import requests
r = requests.get("http://exemplo.com/medida?t=25")
print(r.status_code, r.json()["parametros"]["t"], r.json()["host"])
r = requests.post("http://exemplo.com/salva", json={"a": 1})
print(r.json()["metodo"], r.json()["corpo"])
try: socket.socket().connect(("198.51.100.1", 5000))
except OSError as e: print("porta", e.errno)
import ntptime
ntptime.settime()
print(time.localtime()[0] >= 2026, "fim")
`;
const SERVIDOR = `import network, socket
from machine import Pin
led = Pin(2, Pin.OUT)
w = network.WLAN(network.STA_IF)
w.active(True)
w.connect("Simulador")
while not w.isconnected(): pass
s = socket.socket()
s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
s.bind(("", 80))
s.listen(2)
print("pronto", w.ifconfig()[0])
while True:
    c, de = s.accept()
    p = c.recv(1024).decode()
    if "/liga" in p: led(1)
    if "/desliga" in p: led(0)
    c.send("HTTP/1.1 200 OK\\r\\nContent-Type: text/html\\r\\n\\r\\n<h1>LED %d é</h1>" % led() + "." * 3000)
    c.close()
`;
for (const tipo of ['esp32', 'esp32s3', 'esp32c3']) test(`${tipo}: entra na rede, pede páginas e acerta o relógio`, async () => {
  const { s, o, u } = await liga(tipo, CLIENTE);
  ate(s, () => /fim|Error/.test(o.t) || !!u.erro, 30);
  assert.equal(u.erro, undefined, o.t);
  assert.deepEqual(o.t.trim().split('\n').slice(0, 6), ["['Casa do Augusto', 'Simulador', 'Wokwi-GUEST']", '10.0.2.15', '200 25 exemplo.com', 'POST {"a": 1}', 'porta 104', 'True fim']);
  assert.ok(u.rede!.recusadas.has(5000));
});
test('esp32: página servida pela placa', async () => {
  const { s, o, u } = await liga('esp32', SERVIDOR);
  ate(s, () => /pronto/.test(o.t), 20);
  assert.match(o.t, /pronto 10\.0\.2\.15/);
  for (const [c, x] of [['/liga', 1], ['/', 1], ['/desliga', 0]] as const) {
    let r: Resposta | undefined;
    void u.rede!.pedir('GET', c).then((k) => { r = k; });
    for (let i = 0; i < 200 && !r; i++) { s.rodar(s.circ.t + 0.02); await null; }
    assert.equal(r?.status, 200); assert.equal(r!.corpo, `<h1>LED ${x} é</h1>${'.'.repeat(3000)}`);
    assert.equal(u.saida('IO2').v > 1, !!x);
  }
});
test('redes e HTTP', () => {
  assert.equal(redesDoPrograma('S = "a"\nP = \'12345678\'\nw.connect(S, P)\nw.connect(ssid="b", key="curta")\nw.connect("Simulador", "outrasenha")', [], 5e3).texto, 'ssid=Simulador,psk=outrasenha,epoch=5\nssid=Wokwi-GUEST\nssid=a,psk=12345678');
  const b = (t: string) => [...Buffer.from(t)];
  assert.equal(lerHttp(b('GET / HTTP/1.1\r\nHost: x\r\n')), null);
  assert.equal(lerHttp(b('HTTP/1.0 200 OK\r\n\r\noi')), null);
  assert.equal(lerHttp(b('HTTP/1.0 200 OK\r\n\r\noi'), true)!.corpo, 'oi');
  assert.equal(lerHttp(b('HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n2\r\noi\r\n3\r\n é\r\n0\r\n\r\n'))!.corpo, 'oi é');
});

const pede = async (s: Simulacao, u: Esp32, ...a: Parameters<NonNullable<Esp32['rede']>['pedir']>) => {
  let r: Resposta | undefined;
  void u.rede!.pedir(...a).then((k) => { r = k; });
  for (let i = 0; i < 250 && !r; i++) { s.rodar(s.circ.t + 0.02); await null; }
  assert.ok(r, `sem resposta para ${a[1]}`);
  return r;
};
const ino = async (codigo: string) => { const t = traduzir(codigo); assert.ok(t.ok, JSON.stringify(t)); return liga('esp32', t.codigo, t.abas); };
test('sketch do Arduino com WebServer, função sem nome, R"(…)" e HTTPClient', async () => {
  const { s, o, u } = await ino(`#include <WiFi.h>
#include <WebServer.h>
#include <HTTPClient.h>
const char* ssid = "Casa";
const char* password = "12345678";
WebServer server(80);
int vezes = 0;
const char PAGINA[] PROGMEM = R"rawliteral(<!doctype html>
<style>
#led { color: red; } /* cor */
</style>
<a href="/liga">"Ligar" \\o/</a>)rawliteral";
void raiz() { server.send(200, "text/html", PAGINA); }
void liga() {
  digitalWrite(2, HIGH); vezes++;
  server.sendHeader("Location", "/");
  server.send(303);
}
void setup() {
  Serial.begin(115200); pinMode(2, OUTPUT);
  WiFi.mode(WIFI_STA); WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) delay(100);
  Serial.print("IP: "); Serial.println(WiFi.localIP());
  HTTPClient http;
  http.begin("http://exemplo.com/a?x=1");
  int codigo = http.GET();
  if (codigo == HTTP_CODE_OK) Serial.println(http.getString().indexOf("\\"x\\":\\"1\\"") > 0);
  http.end();
  server.on("/", raiz);
  server.on("/liga", HTTP_GET, liga);
  server.on("/soma", []() {
    int t = server.arg("a").toInt() + server.arg("b").toInt();
    server.send(200, "text/plain", String(t) + " " + server.arg("nome"));
  });
  server.on("/json", HTTP_POST, []() { server.send(201, "application/json", server.arg("plain")); });
  server.onNotFound([]() { server.send(404, "text/plain", "nada em " + server.uri()); });
  server.begin();
  Serial.println("pronto");
}
void loop() { server.handleClient(); delay(2); }
`);
  ate(s, () => /pronto/.test(o.t) || !!u.erro, 20);
  assert.equal(u.erro, undefined);
  assert.equal(o.t, 'IP: 10.0.2.15\n1\npronto\n');
  assert.equal((await pede(s, u, 'GET', '/')).corpo, '<!doctype html>\n<style>\n#led { color: red; } /* cor */\n</style>\n<a href="/liga">"Ligar" \\o/</a>');
  const r = await pede(s, u, 'GET', '/liga');
  assert.deepEqual([r.status, r.cabecalhos.location, u.saida('IO2').v > 1], [303, '/', true]);
  assert.equal((await pede(s, u, 'GET', '/soma?a=2&b=40&nome=Jo%C3%A3o+S')).corpo, '42 João S');
  assert.equal((await pede(s, u, 'POST', '/soma', 'a=1&b=2&nome=x')).corpo, '3 x');
  const j = await pede(s, u, 'POST', '/json', '{"é":1}', 'application/json');
  assert.deepEqual([j.status, j.corpo], [201, '{"é":1}']);
  assert.deepEqual([(await pede(s, u, 'GET', '/zz')).corpo, u.erro], ['nada em /zz', undefined]);
});
test('sketch do Arduino com WiFiServer lendo letra por letra, e SPI', async () => {
  const { s, o, u } = await ino(`#include <WiFi.h>
#include <SPI.h>
WiFiServer server(80);
String header;
void setup() {
  Serial.begin(115200); pinMode(2, OUTPUT);
  SPI.begin(18, 19, 23, 5);
  SPI.beginTransaction(SPISettings(1000000, MSBFIRST, SPI_MODE0));
  Serial.println(SPI.transfer(0x12)); SPI.endTransaction();
  WiFi.begin("Simulador", "");
  while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print("."); }
  server.begin(); Serial.println("pronto");
}
void loop() {
  WiFiClient client = server.available();
  if (client) {
    String linha = "";
    while (client.connected()) {
      if (client.available()) {
        char c = client.read();
        header += c;
        if (c == '\\n') {
          if (linha.length() == 0) {
            client.println("HTTP/1.1 200 OK"); client.println("Content-type:text/html"); client.println();
            if (header.indexOf("GET /2/on") >= 0) digitalWrite(2, HIGH);
            client.print("<b>"); client.print(digitalRead(2)); client.println("</b>");
            break;
          } else linha = "";
        } else if (c != '\\r') linha += c;
      }
    }
    header = "";
    client.stop();
  }
}
`);
  ate(s, () => /pronto/.test(o.t) || !!u.erro, 20);
  assert.equal(u.erro, undefined); assert.match(o.t, /^255\n\.+pronto/);
  assert.equal((await pede(s, u, 'GET', '/')).corpo, '<b>0</b>\r\n');
  assert.equal((await pede(s, u, 'GET', '/2/on')).corpo, '<b>1</b>\r\n');
  assert.equal(u.erro, undefined);
});
