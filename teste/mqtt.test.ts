import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXEMPLOS, monta } from '../src/exemplos.ts';
import type { Esp32 } from '../src/esp32.ts';
import { combina, ServidorMqtt } from '../src/mqtt.ts';
import { Simulacao } from '../src/simulacao.ts';
import { traduzir } from '../src/tradutor.ts';
import { chipEsp32 } from './util.ts';

test('mqtt: tópicos e filtros da norma', () => {
  for (const [f, t, sim] of [['a/b', 'a/b', 1], ['a/+', 'a/b', 1], ['a/+', 'a/b/c', 0], ['a/#', 'a/b/c', 1], ['a/#', 'a', 1], ['#', 'x/y', 1], ['+/+', '/f', 1], ['+', '/f', 0], ['#', '$SYS/a', 0], ['a', 'a/b', 0], ['sport/+', 'sport/', 1]] as const) assert.equal(combina(f, t), !!sim, `${f} ${t}`);
});
test('mqtt: pacotes do servidor, byte a byte', () => {
  const s = new ServidorMqtt(), nova = () => { const r = { b: [] as number[], fim: false }, c = s.novo((x) => r.b.push(...x), () => { r.fim = true; }); return { c, r, vai: (...x: number[]) => { r.b = []; s.receber(c, x); return r.b; } }; };
  const liga = (n: string, sinais = 2, resto: number[] = []) => [0x10, 12 + n.length + resto.length, 0, 4, 77, 81, 84, 84, 4, sinais, 0, 60, 0, n.length, ...Buffer.from(n), ...resto];
  const a = nova(), b = nova();
  assert.deepEqual(a.vai(...liga('a')), [0x20, 2, 0, 0]);
  assert.deepEqual(b.vai(...liga('b', 6, [0, 1, 118, 0, 1, 33])), [0x20, 2, 0, 0]); // vontade: "!" em v
  assert.deepEqual(a.vai(0x82, 10, 0, 7, 0, 1, 118, 0, 0, 1, 116), []); // falta um byte
  assert.deepEqual(a.vai(0x82, 10, 0, 7, 0, 1, 118, 0, 0, 1, 116, 2), [0x90, 4, 0, 7, 0, 1]);
  assert.deepEqual(b.vai(0x32, 6, 0, 1, 116, 0, 9, 65), [0x40, 2, 0, 9]); // qos 1 é confirmado
  assert.deepEqual(a.r.b.slice(-8), [0x32, 6, 0, 1, 116, 0, 1, 65]);
  a.r.b = []; for (let k = 0; k < 2; k++) assert.deepEqual(b.vai(0x34, 6, 0, 1, 116, 0, 10, 66), [0x50, 2, 0, 10]); // repetido com qos 2 chega uma vez só
  assert.equal(a.r.b.length, 8); assert.deepEqual(b.vai(0x62, 2, 0, 10), [0x70, 2, 0, 10]);
  assert.deepEqual(b.vai(0xc0, 0), [0xd0, 0]);
  a.r.b = []; s.caiu(b.c); assert.deepEqual(a.r.b, [0x30, 4, 0, 1, 118, 33]);
  assert.deepEqual(a.vai(0xa2, 5, 0, 8, 0, 1, 118), [0xb0, 2, 0, 8]); assert.equal(s.publicar('v', 'x'), 0);
  const c = nova(); c.vai(0xc0, 0); assert.ok(c.r.fim); // sem CONNECT
  const d = nova(); d.vai(...liga('a')); assert.ok(a.r.fim); // mesmo nome derruba o antigo
  d.vai(0x31, 4, 0, 1, 114, 49); const e = nova(); e.vai(...liga('e')); assert.deepEqual(e.vai(0x82, 6, 0, 1, 0, 1, 35, 0), [0x90, 3, 0, 1, 0, 0x31, 4, 0, 1, 114, 49]); // retida
  d.vai(0x30, 5, 0, 3, 97, 47, 35); assert.ok(d.r.fim); // publicar em a/#
});

const liga = async (codigo: string, abas?: never[]) => {
  const s = new Simulacao(monta('w', [['esp32', 0, 0]], []), { esp32: await chipEsp32(), codigo, abas }), o = { t: '' };
  s.uno!.aoEnviar = (b) => { if (b !== 13) o.t += String.fromCharCode(b); };
  return { s, o, u: s.uno as Esp32 };
};
const ate = (s: Simulacao, f: () => boolean, max: number) => { max += s.circ.t; while (!f() && s.circ.t < max) s.rodar(s.circ.t + 0.02); };
test('esp32: https com requests e ssl, MQTT seguro com umqtt', async () => {
  const { s, o, u } = await liga(`import network, socket, ssl, asyncio
w = network.WLAN(network.STA_IF)
w.active(True)
w.connect("Simulador")
while not w.isconnected(): pass
import requests
r = requests.get("https://exemplo.com/a?b=1")
print(r.status_code, r.json()["parametros"]["b"], r.json()["host"])
s = socket.socket(); s.connect(socket.getaddrinfo("exemplo.com", 443)[0][-1])
s = ssl.wrap_socket(s, server_hostname="exemplo.com")
s.write(b"GET /x HTTP/1.0\\r\\n\\r\\n"); print(s.readline())
async def pega():
    a, b = await asyncio.open_connection("exemplo.com", 443, ssl=True)
    b.write(b"GET /y HTTP/1.0\\r\\n\\r\\n"); await b.drain(); print(await a.readline())
asyncio.run(pega())
from umqtt.simple import MQTTClient
c = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT); c.verify_mode = ssl.CERT_NONE
def chegou(t, m): print(t, m)
m = MQTTClient("p", "servidor", 8883, ssl=c); m.set_callback(chegou); m.connect(); m.subscribe(b"t/#", 1)
m.publish(b"t/1", b"oi", qos=1); m.wait_msg()
print("fim")
m.wait_msg()
print("tchau")
`);
  ate(s, () => /fim|Error/.test(o.t) || !!u.erro, 30);
  assert.deepEqual([u.erro, o.t], [undefined, "200 1 exemplo.com\nb'HTTP/1.1 200 OK\\r\\n'\nb'HTTP/1.1 200 OK\\r\\n'\nb't/1' b'oi'\nfim\n"]);
  assert.equal(u.rede!.mqtt.publicar('t/2', 'é'), 1);
  ate(s, () => /tchau/.test(o.t), 3); assert.match(o.t, /b't\/2' b'\\xc3\\xa9'\ntchau/);
  assert.equal(u.rede!.recusadas.size, 0);
});
test('exemplo de MQTT: temperatura sai e o LED obedece', async () => {
  const p = EXEMPLOS.map((e) => e.projeto()).find((q) => q.nome === 'ESP32: MQTT')!, s = new Simulacao(p, { esp32: await chipEsp32(), codigo: p.codigo }), u = s.uno as Esp32;
  ate(s, () => u.rede!.mqtt.historico.length > 0 || !!u.erro, 15);
  assert.equal(u.erro, undefined); const [m] = u.rede!.mqtt.historico; assert.equal(m.topico, 'casa/temperatura'); assert.match(m.texto, /^\d+\.\d$/);
  for (const x of [1, 0]) { assert.equal(u.rede!.mqtt.publicar('casa/luz', String(x)), 1); s.rodar(s.circ.t + 0.2); assert.equal(u.saida('IO23').v > 1, !!x); }
});
test('sketch com PubSubClient, WiFiClientSecure e HTTPClient com https', async () => {
  const t = traduzir(`#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <HTTPClient.h>
WiFiClientSecure seguro;
WiFiClient comum;
PubSubClient client(comum);
char msg[50];
void callback(char* topic, byte* payload, unsigned int length) {
  Serial.print(topic); Serial.print(" ");
  for (int i = 0; i < length; i++) Serial.print((char)payload[i]);
  payload[length] = '\\0';
  String t = String((char*)payload);
  Serial.println(strcmp(topic, "casa/luz") == 0 && t == "on" ? " sim" : " nao");
  digitalWrite(2, (char)payload[1] == 'n' ? HIGH : LOW);
}
void setup() {
  Serial.begin(115200); pinMode(2, OUTPUT);
  WiFi.begin("Casa", "12345678");
  while (WiFi.status() != WL_CONNECTED) delay(100);
  client.setServer("servidor", 8883); client.setCallback(callback);
  Serial.println(client.connect("p"));
  Serial.println(client.state());
  client.setClient(seguro);
  Serial.println(client.connect("p"));
  seguro.setInsecure();
  String id = "esp-"; id += String(random(0xffff), HEX);
  Serial.println(client.connect(id.c_str(), "eu", "senha", "casa/estado", 0, true, "fora"));
  client.subscribe("casa/luz");
  snprintf(msg, 50, "ligou %d", 3);
  Serial.println(client.publish("casa/estado", msg, true));
  String grande = "1234567890"; for (int i = 0; i < 5; i++) grande += grande;
  Serial.println(client.publish("casa/estado", grande.c_str()));
  Serial.println(client.unsubscribe("casa/nada"));
  HTTPClient http;
  http.begin("https://exemplo.com/a"); Serial.println(http.GET()); http.end();
  http.begin(seguro, "https://exemplo.com/a"); Serial.println(http.GET()); http.end();
  http.begin(comum, "https://exemplo.com/a"); Serial.println(http.GET()); http.end();
  Serial.println(seguro.connect("exemplo.com", 443));
  seguro.print("GET /z HTTP/1.0\\r\\n\\r\\n");
  Serial.println(seguro.readStringUntil('\\n').substring(9, 12)); seguro.stop();
  Serial.println("pronto");
}
void loop() { client.loop(); delay(5); }
`);
  assert.ok(t.ok, JSON.stringify(t));
  // Um pouco de código a mais: já faltou memória para o rádio com a biblioteca do jeito que estava.
  const cheio = t.abas.map((q, i) => (i ? q : { ...q, codigo: q.codigo + Array.from({ length: 60 }, (_, k) => `def zz${k}(a, b):\n    c = a + b * ${k}\n    return c // 3 + len(str(c)) * 7\n`).join('') }));
  const { s, o, u } = await liga(t.codigo, cheio as never[]);
  ate(s, () => /pronto/.test(o.t) || !!u.erro, 20);
  assert.deepEqual([u.erro, o.t], [undefined, '0\n-2\n0\n1\n1\n0\n1\n200\n200\n-1\n1\n200\npronto\n']);
  const { mqtt } = u.rede!; assert.deepEqual(mqtt.historico, [{ topico: 'casa/estado', texto: 'ligou 3', daPlaca: true, retida: true }]);
  mqtt.publicar('casa/luz', 'on'); ate(s, () => /on sim/.test(o.t), 3); assert.match(o.t, /casa\/luz on sim\n$/); assert.ok(u.saida('IO2').v > 1);
  mqtt.publicar('casa/luz', 'off'); ate(s, () => /off nao/.test(o.t), 3); assert.ok(u.saida('IO2').v < 1); assert.equal(u.erro, undefined);
});
