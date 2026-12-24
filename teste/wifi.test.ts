import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monta } from '../src/exemplos.ts';
import type { Esp32 } from '../src/esp32.ts';
import { Simulacao } from '../src/simulacao.ts';
import { lerHttp, redesDoPrograma, type Resposta } from '../src/wifi.ts';
import { chipEsp32 } from './util.ts';

const liga = async (tipo: string, codigo: string) => {
  const s = new Simulacao(monta('w', [[tipo, 0, 0]], []), { esp32: await chipEsp32(tipo), codigo }), o = { t: '' };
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
try: socket.socket().connect(("198.51.100.1", 1883))
except OSError as e: print("mqtt", e.errno)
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
  assert.deepEqual(o.t.trim().split('\n').slice(0, 6), ["['Casa do Augusto', 'Simulador', 'Wokwi-GUEST']", '10.0.2.15', '200 25 exemplo.com', 'POST {"a": 1}', 'mqtt 104', 'True fim']);
  assert.ok(u.rede!.recusadas.has(1883));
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
