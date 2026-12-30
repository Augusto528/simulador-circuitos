// Traduz um sketch simples do Arduino (C++) para MicroPython, que é o que as placas ESP e o Pico rodam aqui.
// O que não tem tradução vira erro com a linha, em vez de um programa que faz outra coisa.
import type { Aba, ErroLinha } from './compilador.ts';
import { ARDUINO_PY } from './arduinopy.ts';

export type Traduzido = { ok: true; codigo: string; /** Linha do sketch de cada linha do Python. */ linhas: ({ linha: number; aba?: string } | undefined)[]; abas: Aba[] } | { ok: false; erros: ErroLinha[] };
/** Código do Arduino, e não Python. */
export const ehArduino = (codigo: string) => /^[^#\n]*\bvoid\s+(?:setup|loop)\s*\(/m.test(codigo.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ''));

// ---- tipos
type T = { k: 'int'; bits: number; u: boolean; char?: boolean } | { k: 'bool' | 'float' | 'void' | 'auto' } | { k: 'str'; c?: boolean } | { k: 'lista'; de: T } | { k: 'obj'; classe: string } | { k: 'reg'; nome: string; campos: Map<string, Var>; /** Funções de dentro; o construtor tem o nome da classe. */ metodos: Map<string, Funcao> };
const int = (bits: number, u = false): T => ({ k: 'int', bits, u }), I32 = int(32), U32 = int(32, true), U8 = int(8, true), CHAR: T = { k: 'int', bits: 8, u: true, char: true };
const BOOL: T = { k: 'bool' }, FLOAT: T = { k: 'float' }, VOID: T = { k: 'void' }, STR: T = { k: 'str' }, CSTR: T = { k: 'str', c: true };
const TIPOS_C: Record<string, T> = {
  void: VOID, bool: BOOL, boolean: BOOL, char: CHAR, byte: U8, word: int(16, true), int: I32, short: int(16), long: I32, float: FLOAT, double: FLOAT, String: STR, auto: { k: 'auto' },
  int8_t: int(8), uint8_t: U8, int16_t: int(16), uint16_t: int(16, true), int32_t: I32, uint32_t: U32, int64_t: int(64), uint64_t: int(64, true), size_t: U32, time_t: int(64), gpio_num_t: I32, IPAddress: STR, wl_status_t: I32, portMUX_TYPE: I32,
};
const QUALIFICA = new Set(['const', 'static', 'volatile', 'constexpr', 'inline', 'unsigned', 'signed', 'IRAM_ATTR', 'ICACHE_RAM_ATTR', 'PROGMEM', 'register', 'extern', 'mutable']);
const ehTexto = (t: T): t is T & { k: 'str' } => t.k === 'str', numero = (t: T) => t.k === 'int' || t.k === 'float' || t.k === 'bool';

// ---- o que o Arduino oferece: tipos dos argumentos e do resultado, com o nome em Python quando muda
interface F { r?: T; /** Tipo em que cada argumento entra; 'fn' é o nome de uma função. */ a?: (T | 'fn')[]; /** Nunca negativo. */ nn?: boolean; py?: string; n?: [number, number] }
const f = (n: number | [number, number], r: T = VOID, o: Partial<F> = {}): F => ({ n: typeof n === 'number' ? [n, n] : n, r, ...o });
const FUNCOES: Record<string, F> = {
  pinMode: f(2), digitalWrite: f(2), digitalRead: f(1, I32, { nn: true }), analogRead: f(1, I32, { nn: true }), analogWrite: f(2), analogReadMilliVolts: f(1, U32, { nn: true }), analogReadResolution: f(1), dacWrite: f(2), touchRead: f(1, I32, { nn: true }),
  ledcSetup: f(3, U32), ledcAttachPin: f(2), ledcAttach: f(3, BOOL), ledcWrite: f(2), ledcWriteTone: f(2, U32), ledcDetach: f(1), ledcDetachPin: f(1), tone: f([2, 3]), noTone: f(1),
  millis: f(0, U32), micros: f(0, U32), delay: f(1), delayMicroseconds: f(1), pulseIn: f([2, 3], U32), shiftOut: f(4), shiftIn: f(3, U8), detachInterrupt: f(1),
  map: f(5, I32, { py: 'mapa' }), random: f([1, 2], I32, { py: 'aleatorio' }), randomSeed: f(1), round: f(1, I32, { py: 'arredonda' }), lround: f(1, I32, { py: 'arredonda' }),
  ...Object.fromEntries(['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'exp', 'log', 'log10', 'floor', 'ceil', 'radians', 'degrees', 'sqrt'].map((n) => [n, f(1, FLOAT, { py: `math.${n}` })])),
  atan2: f(2, FLOAT, { py: 'math.atan2' }), pow: f(2, FLOAT, { py: 'math.pow' }), fmod: f(2, FLOAT, { py: 'math.fmod' }), fabs: f(1, FLOAT, { py: 'abs' }), isnan: f(1, BOOL, { py: 'math.isnan' }), isinf: f(1, BOOL, { py: 'math.isinf' }),
  strlen: f(1, I32, { py: 'len', nn: true }), strcmp: f(2, I32, { py: 'compara' }), atoi: f(1, I32, { py: 'numero' }), atol: f(1, I32, { py: 'numero' }),
};
/** Só valem como passagem de um valor, sem efeito em Python. */
const IDENTIDADE = new Set(['digitalPinToInterrupt', 'F', 'PSTR', 'pgm_read_byte', 'pgm_read_word']), NADA = new Set(['noInterrupts', 'interrupts', 'cli', 'sei', 'yield', 'ESP32PWM::allocateTimer', 'analogSetAttenuation', 'analogSetPinAttenuation', 'analogSetWidth', 'portENTER_CRITICAL', 'portEXIT_CRITICAL', 'portENTER_CRITICAL_ISR', 'portEXIT_CRITICAL_ISR']);
/** Timers do ESP32, nas versões 2 e 3 da biblioteca. O primeiro valor é o timer, menos no timerBegin. */
const TIMERS: Record<string, F> = { timerBegin: f([1, 3], { k: 'obj', classe: 'hw_timer_t' }), timerAlarm: f([3, 4]), timerAlarmWrite: f([2, 3]), timerAlarmEnable: f(1), timerAlarmDisable: f(1), timerStart: f(1), timerStop: f(1), timerRestart: f(1), timerEnd: f(1), timerWrite: f(2), timerRead: f(1, U32, { nn: true }), timerDetachInterrupt: f(1) };
/** Medidas do objeto ESP. A memória livre é a do Python, menor que a de um programa em C. */
const ESP: Record<string, F> = Object.fromEntries(['getFreeHeap', 'getMinFreeHeap', 'getMaxAllocHeap', 'getHeapSize', 'getCpuFreqMHz', 'getFlashChipSize'].map((n) => [n, f(0, U32, { nn: true })]));
const METODOS: Record<string, Record<string, F>> = {
  Serial: { begin: f([1, 4]), end: f(0), flush: f(0), setTimeout: f(1), available: f(0, I32, { nn: true }), peek: f(0, I32), read: f(0, I32), write: f(1, I32), readString: f(0, STR), readStringUntil: f(1, STR), parseInt: f(0, I32), parseFloat: f(0, FLOAT) },
  Servo: { attach: f([1, 3], I32), detach: f(0), attached: f(0, BOOL), write: f(1), writeMicroseconds: f(1), read: f(0, I32, { nn: true }), setPeriodHertz: f(1) },
  DHT: { begin: f([0, 1]), read: f([0, 1], BOOL), readTemperature: f([0, 2], FLOAT), readHumidity: f([0, 1], FLOAT), computeHeatIndex: f([2, 3], FLOAT) },
  Wire: { begin: f([0, 3]), setClock: f(1), beginTransmission: f(1), write: f([1, 2], I32, { nn: true }), endTransmission: f([0, 1], I32, { nn: true }), requestFrom: f([2, 3], I32, { nn: true }), available: f(0, I32, { nn: true }), read: f(0, I32) },
  Adafruit_NeoPixel: {
    begin: f(0), show: f(0), clear: f(0), setPixelColor: f([2, 4]), getPixelColor: f(1, U32, { nn: true }), fill: f([0, 3]), setBrightness: f(1), getBrightness: f(0, U8, { nn: true }), numPixels: f(0, I32, { nn: true }), canShow: f(0, BOOL),
    Color: f(3, U32, { nn: true }), ColorHSV: f([1, 3], U32, { nn: true }), gamma32: f(1, U32, { nn: true }), gamma8: f(1, U8, { nn: true }), rainbow: f([0, 5]),
  },
  Stepper: { setSpeed: f(1), step: f(1) },
  hw_timer_t: {},
  LiquidCrystal_I2C: { init: f([0, 2]), backlight: f(0), noBacklight: f(0), setBacklight: f(1) },
  LiquidCrystal: {},
  SPISettings: {},
  SPI: { begin: f([0, 4]), end: f(0), beginTransaction: f(1), endTransaction: f(0), transfer: f(1, U8, { nn: true }), transfer16: f(1, int(16, true), { nn: true }), setFrequency: f(1), setBitOrder: f(1), setDataMode: f(1) },
  WiFi: {
    begin: f([1, 5], I32, { nn: true, a: [STR, STR] }), mode: f(1, BOOL), status: f(0, I32, { nn: true }), isConnected: f(0, BOOL), waitForConnectResult: f([0, 1], I32, { nn: true }), disconnect: f([0, 2], BOOL), reconnect: f(0, BOOL), setSleep: f(1, BOOL), setAutoReconnect: f(1, BOOL), setHostname: f(1, BOOL),
    localIP: f(0, STR), subnetMask: f(0, STR), gatewayIP: f(0, STR), dnsIP: f(0, STR), macAddress: f(0, STR), scanNetworks: f([0, 2], I32), SSID: f([0, 1], STR), RSSI: f([0, 1], I32),
  },
  WiFiServer: { begin: f([0, 1]), setNoDelay: f(1), close: f(0), stop: f(0), end: f(0) },
  WiFiClient: { connect: f(2, I32, { a: [STR, I32] }), connected: f(0, BOOL), stop: f(0) },
  WebServer: {
    on: f([2, 3]), onNotFound: f(1, VOID, { a: ['fn'] }), begin: f([0, 1]), handleClient: f(0), close: f(0), stop: f(0), enableCORS: f([0, 1]), send: f([1, 3], VOID, { a: [I32, STR, STR] }), send_P: f(3, VOID, { a: [I32, STR, STR] }), sendHeader: f([2, 3], VOID, { a: [STR, STR] }),
    uri: f(0, STR), method: f(0, I32, { nn: true }), args: f(0, I32, { nn: true }), hasArg: f(1, BOOL, { a: [STR] }), arg: f(1, STR), argName: f(1, STR),
  },
  PubSubClient: {
    setServer: f(2, VOID, { a: [STR, I32] }), setClient: f(1), setCallback: f(1, VOID, { a: ['fn'] }), setBufferSize: f(1, BOOL), getBufferSize: f(0, I32, { nn: true }), setKeepAlive: f(1), setSocketTimeout: f(1), state: f(0, I32), connected: f(0, BOOL), connect: f([1, 8], BOOL), disconnect: f(0), loop: f(0, BOOL),
    publish: f([2, 4], BOOL), subscribe: f([1, 2], BOOL, { a: [STR, I32] }), unsubscribe: f(1, BOOL, { a: [STR] }),
  },
  HTTPClient: { begin: f([1, 2], BOOL), addHeader: f([2, 4], VOID, { a: [STR, STR] }), setTimeout: f(1), GET: f(0, I32), POST: f(1, I32, { a: [STR] }), PUT: f(1, I32, { a: [STR] }), getString: f(0, STR), getSize: f(0, I32), errorToString: f(1, STR), end: f(0) },
};
Object.assign(METODOS.WiFiClient, METODOS.Serial);
METODOS.WiFiClientSecure = { ...METODOS.WiFiClient, setInsecure: f(0), setCACert: f(1), setCertificate: f(1), setPrivateKey: f(1), setHandshakeTimeout: f(1) };
METODOS.WiFiServer.available = METODOS.WiFiServer.accept = f(0, { k: 'obj', classe: 'WiFiClient' });
/** Objetos que se criam sem argumentos. */
const SOZINHOS = new Set(['Servo', 'WiFiClient', 'WiFiClientSecure', 'PubSubClient', 'HTTPClient', 'WebServer', 'SPISettings']);
const LCD: Record<string, F> = { begin: f([0, 3]), clear: f(0), home: f(0), setCursor: f(2), write: f(1, I32), createChar: f(2), display: f(0), noDisplay: f(0), cursor: f(0), noCursor: f(0), blink: f(0), noBlink: f(0), scrollDisplayLeft: f(0), scrollDisplayRight: f(0) };
for (const c of ['LiquidCrystal_I2C', 'LiquidCrystal']) METODOS[c] = { ...LCD, ...METODOS[c] };
const IMPRIME = new Set(['Serial', 'LiquidCrystal_I2C', 'LiquidCrystal', 'WiFiClient', 'WiFiClientSecure']), PRONTOS = new Set(['Serial', 'Wire', 'SPI', 'WiFi']);
const BIBLIOTECAS = new Set(['Arduino.h', 'Servo.h', 'ESP32Servo.h', 'DHT.h', 'DHT_U.h', 'Adafruit_Sensor.h', 'Wire.h', 'SPI.h', 'WiFi.h', 'WiFiClient.h', 'WiFiClientSecure.h', 'PubSubClient.h', 'WiFiServer.h', 'WebServer.h', 'HTTPClient.h', 'LiquidCrystal_I2C.h', 'LiquidCrystal.h', 'Adafruit_NeoPixel.h', 'Stepper.h', 'math.h', 'stdint.h', 'stdio.h', 'stdlib.h', 'string.h', 'cmath', 'avr/pgmspace.h', 'pgmspace.h']);
const CONSTANTES: Record<string, { c?: string; t: T; v?: number }> = {
  true: { c: 'True', t: BOOL }, false: { c: 'False', t: BOOL }, HIGH: { t: I32, v: 1 }, LOW: { t: I32, v: 0 }, HEX: { c: '16', t: I32, v: 16 }, DEC: { c: '10', t: I32, v: 10 }, OCT: { c: '8', t: I32, v: 8 }, BIN: { c: '2', t: I32, v: 2 },
  HTTP_CODE_OK: { t: I32, v: 200, c: '200' }, NULL: { c: 'None', t: CSTR }, nullptr: { c: 'None', t: CSTR }, PI: { t: FLOAT }, M_PI: { c: 'PI', t: FLOAT }, TWO_PI: { c: '(2 * PI)', t: FLOAT }, HALF_PI: { c: '(PI / 2)', t: FLOAT }, DEG_TO_RAD: { c: '(PI / 180)', t: FLOAT }, RAD_TO_DEG: { c: '(180 / PI)', t: FLOAT }, NAN: { c: "float('nan')", t: FLOAT },
  INT_MAX: { c: '0x7fffffff', t: I32 }, LONG_MAX: { c: '0x7fffffff', t: I32 }, ULONG_MAX: { c: '0xffffffff', t: U32 }, UINT32_MAX: { c: '0xffffffff', t: U32 },
  ...Object.fromEntries(['INPUT', 'OUTPUT', 'INPUT_PULLUP', 'INPUT_PULLDOWN', 'RISING', 'FALLING', 'CHANGE', 'LSBFIRST', 'MSBFIRST', 'LED_BUILTIN', 'DHT11', 'DHT22', 'DHT21', 'AM2302', ...[0, 1, 2, 3].map((i) => `SPI_MODE${i}`), 'WL_IDLE_STATUS', 'WL_NO_SSID_AVAIL', 'WL_CONNECTED', 'WL_CONNECT_FAILED', 'WL_CONNECTION_LOST', 'WL_DISCONNECTED', 'WIFI_STA', 'HTTP_ANY', 'HTTP_GET', 'HTTP_POST', 'HTTP_PUT', 'HTTP_DELETE', 'NEO_GRB', 'NEO_RGB', 'NEO_KHZ800', 'NEO_KHZ400', 'portMUX_INITIALIZER_UNLOCKED', ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `A${i}`), ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => `T${i}`)].map((n) => [n, { t: I32 }])),
};
/** Nomes que o programa em Python precisa livres: as palavras da linguagem, o que o tradutor escreve e as contas de arduino.py. */
const RESERVADOS = new Set([...'and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield None True False abs bool chr float int len list max min ord print range round str time math machine sys select'.split(' '),
  ...[...ARDUINO_PY.matchAll(/^(?:def|class) ([a-z]\w*)/gm)].map((m) => m[1]).filter((n) => !(n in FUNCOES))]);

// ---- letras em palavras
interface Onde { linha: number; aba?: string }
interface Tok extends Onde { t: 'id' | 'num' | 'str' | 'chr' | 'op' | 'fim'; v: string; antes?: { texto: string; linha: number }[] }
class Falha extends Error { onde: Onde; constructor(onde: Onde, texto: string) { super(texto); this.onde = onde; } }
const falha = (o: Onde, t: string): never => { throw new Falha(o, t); };
const FUGAS: Record<string, string> = { n: '\n', t: '\t', r: '\r', '0': '\0', a: '\x07', b: '\b', f: '\f', v: '\v', e: '\x1b' };
const abrirTexto = (s: string) => s.replace(/\\(x[0-9a-fA-F]{1,2}|[0-7]{1,3}|\r?\n|.)/g, (_, e: string) => (/^\r?\n$/.test(e) ? '' : e[0] === 'x' ? String.fromCharCode(parseInt(e.slice(1), 16)) : /^[0-7]+$/.test(e) ? String.fromCharCode(parseInt(e, 8)) : FUGAS[e] ?? e));
/** Texto em Python. */
const lit = (s: string) => `'${s.replace(/[\\'\x00-\x1f\x7f]/g, (c) => ({ '\\': '\\\\', "'": "\\'", '\n': '\\n', '\r': '\\r', '\t': '\\t' })[c] ?? `\\x${c.charCodeAt(0).toString(16).padStart(2, '0')}`)}'`;
const PALAVRA = /[A-Za-z_]\w*|(?:0[xX][\da-fA-F']+|0[bB][01']+|(?:\d[\d']*\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)[uUlLfF]*|"(?:\\[\s\S]|[^"\\\n])*"|'(?:\\.[^']*|[^'\\\n])'|<<=|>>=|\.\.\.|->|\+\+|--|<<|>>|<=|>=|==|!=|&&|\|\||[-+*/%&|^]=|::|[-+*/%&|^~!<>=?:;,.(){}[\]]/y;

interface Macro { params?: string[]; corpo: Tok[] }
/** Quebra o código em palavras, resolve os #include das abas, os #define e os #if. */
function palavras(codigo: string, abas: Aba[], erros: Falha[]): { toks: Tok[]; constantes: Map<string, { valor: Tok[]; onde: Tok }> } {
  const macros = new Map<string, Macro>(), constantes = new Map<string, { valor: Tok[]; onde: Tok }>(), usadas = new Set<string>(), saida: Tok[] = [];
  const cortar = (texto: string, aba: string | undefined, l0 = 1): Tok[] => {
    const r: Tok[] = [];
    let i = 0, linha = l0, antes: Tok['antes'] = [];
    while (i < texto.length) {
      const c = texto[i];
      if (c === '\n') { linha++; i++; continue; }
      if (/\s/.test(c)) { i++; continue; }
      if (c === '/' && (texto[i + 1] === '/' || texto[i + 1] === '*')) {
        const bloco = texto[i + 1] === '*', fim = bloco ? texto.indexOf('*/', i + 2) + 2 || texto.length : (texto.indexOf('\n', i) + 1 || texto.length + 1) - 1, t = texto.slice(i, fim);
        for (const [k, l] of t.replace(/^\/[/*]+|\*+\/$/g, '').split('\n').entries()) { const s = l.replace(/^\s*\*?\s?/, '').trimEnd(); if (s) antes.push({ texto: s, linha: linha + k }); }
        linha += t.split('\n').length - 1; i = fim; continue;
      }
      PALAVRA.lastIndex = i;
      const m = PALAVRA.exec(texto);
      if (!m) { if (c === '\\' && /^\\\r?\n/.test(texto.slice(i))) { i++; continue; } erros.push(new Falha({ linha, aba }, `Não entendi "${c}" aqui.`)); i++; continue; }
      const v = m[0], t = /^[A-Za-z_]/.test(v) ? 'id' : v[0] === '"' ? 'str' : v[0] === "'" ? 'chr' : /^\.?\d/.test(v) ? 'num' : 'op';
      r.push({ t, v, linha, ...(aba && { aba }), ...(antes.length && { antes }) }); antes = [];
      i += v.length;
      linha += v.split('\n').length - 1;
    }
    if (antes.length) r.push({ t: 'op', v: '', linha, ...(aba && { aba }), antes });
    return r;
  };
  const expandir = (toks: Tok[], dentro: string[] = []): Tok[] => {
    const r: Tok[] = [];
    for (let i = 0; i < toks.length; i++) {
      const k = toks[i], m = k.t === 'id' && !dentro.includes(k.v) ? macros.get(k.v) : undefined;
      if (!m) { r.push(k); continue; }
      let corpo = m.corpo;
      if (m.params) {
        if (toks[i + 1]?.v !== '(') { r.push(k); continue; }
        const args: Tok[][] = [[]];
        let n = 1, j = i + 2;
        for (; j < toks.length && n; j++) { const v = toks[j].v; if ('([{'.includes(v) && v) n++; else if (')]}'.includes(v) && v) n--; if (!n) break; if (v === ',' && n === 1) args.push([]); else args.at(-1)!.push(toks[j]); }
        i = j;
        corpo = corpo.flatMap((q) => { const p = q.t === 'id' ? m.params!.indexOf(q.v) : -1; return p < 0 ? [q] : expandir(args[p] ?? [], dentro); });
      }
      r.push(...expandir(corpo.map((q, n) => ({ ...q, linha: k.linha, aba: k.aba, antes: n ? undefined : k.antes })), [...dentro, k.v]));
    }
    return r;
  };
  /** Conta de um #if: só números, defined e as placas daqui. */
  const vale = (toks: Tok[], o: Onde): boolean => {
    const definida = (n: string) => macros.has(n) || constantes.has(n) || ['ESP32', 'ARDUINO', 'ARDUINO_ARCH_ESP32'].includes(n);
    let s = '';
    for (let i = 0; i < toks.length; i++) {
      if (toks[i].v === 'defined') { const p = toks[i + 1]?.v === '('; s += Number(definida(toks[i + (p ? 2 : 1)]?.v ?? '')); i += p ? 3 : 1; continue; }
      for (const k of expandir([toks[i]])) s += ` ${k.t === 'id' ? constantes.get(k.v)?.valor.map((q) => q.v).join('') ?? (k.v === 'ARDUINO' ? '10800' : Number(definida(k.v))) : k.v} `;
    }
    if (!/^[\d\s()+\-*/%<>=!&|xa-fA-F]*$/.test(s)) falha(o, 'Não sei resolver este #if.');
    try { return !!Function(`return (${s.replace(/([=!])=/g, '$1==')})`)(); } catch { return falha(o, 'Não sei resolver este #if.'); }
  };
  const ler = (texto: string, aba?: string) => {
    // R"(…)" vira um texto comum, com as mesmas linhas. # e /* são trocados para não parecerem do C.
    texto = texto.replace(/\r\n?/g, '\n').replace(/\bR"([^()\\\s]{0,16})\(([\s\S]*?)\)\1"/g, (_, _d, s: string) => `"${s.replace(/["\\]/g, '\\$&').replace(/#/g, '\\x23').replace(/\/(?=[*/])/g, '\\x2f').replace(/\n/g, '\\n\\\n')}"`);
    const linhas = texto.replace(/\r\n?/g, '\n').split('\n'), pilha: { on: boolean; ja: boolean }[] = [];
    let trecho = '', de = 1, comentario = false;
    const soltar = () => { if (trecho.trim()) saida.push(...expandir(cortar(trecho, aba, de))); trecho = ''; };
    for (let n = 0; n < linhas.length; n++) {
      const l = linhas[n], on = pilha.every((p) => p.on), m = comentario ? null : /^\s*#\s*(\w+)\s*(.*)$/.exec(l), o = { linha: n + 1, aba };
      if (!m) {
        if (!trecho) de = n + 1;
        trecho += (on ? l : '') + '\n';
        if (on) { const s = l.replace(/"(?:\\.|[^"\\])*"/g, ''); const ab = s.lastIndexOf('/*'); comentario = comentario ? !s.includes('*/') || ab > s.lastIndexOf('*/') : ab >= 0 && s.indexOf('*/', ab) < 0 && !/\/\//.test(s.slice(0, ab)); }
        continue;
      }
      soltar();
      let resto = m[2];
      while (/\\\s*$/.test(resto) && n + 1 < linhas.length) resto = `${resto.replace(/\\\s*$/, ' ')}${linhas[++n]}`;
      try {
        const t = () => cortar(resto, aba, o.linha).filter((k) => k.v);
        if (m[1] === 'if' || m[1] === 'ifdef' || m[1] === 'ifndef') { const v = on && (m[1] === 'if' ? vale(t(), o) : vale([{ t: 'id', v: 'defined', linha: n }, ...t().slice(0, 1)], o) === (m[1] === 'ifdef')); pilha.push({ on: v, ja: v }); }
        else if (m[1] === 'elif' || m[1] === 'else') { const p = pilha.at(-1) ?? falha(o, `#${m[1]} sem #if.`); p.on = !p.ja && (m[1] === 'else' || vale(t(), o)); p.ja ||= p.on; }
        else if (m[1] === 'endif') pilha.pop();
        else if (!on) continue;
        else if (m[1] === 'include') {
          const nome = /[<"]([^>"]+)[>"]/.exec(resto)?.[1] ?? '', a = abas.find((k) => k.nome === nome);
          if (a) { if (!usadas.has(nome)) { usadas.add(nome); ler(a.codigo, nome); } }
          else if (!BIBLIOTECAS.has(nome)) falha(o, `A biblioteca ${nome} não tem tradução para Python aqui. Tire-a do sketch ou escreva esta parte em Python.`);
        } else if (m[1] === 'define') {
          const p = /^(\w+)(\(([^)]*)\))?/.exec(resto) ?? falha(o, 'Este #define não tem nome.'), corpo = cortar(resto.slice(p[0].length), aba, o.linha).filter((k) => k.v).map((k) => ({ ...k, antes: undefined }));
          const so = corpo.length > 2 && corpo[0].v === '(' && corpo.at(-1)!.v === ')' ? corpo.slice(1, -1) : corpo, um = so.length === 1 || (so.length === 2 && so[0].v === '-' && so[1].t === 'num');
          if (!p[2] && um && (['num', 'str', 'chr'].includes(so.at(-1)!.t) || /^(true|false)$/.test(so[0].v)) && !constantes.has(p[1])) constantes.set(p[1], { valor: so, onde: { t: 'id', v: p[1], linha: o.linha, aba } });
          else macros.set(p[1], { params: p[2] ? p[3].split(',').map((s) => s.trim()).filter(Boolean) : undefined, corpo });
        } else if (m[1] === 'undef') macros.delete(resto.trim());
        else if (m[1] !== 'pragma' && m[1] !== 'line') falha(o, `Não sei traduzir #${m[1]}.`);
      } catch (e) { if (!(e instanceof Falha)) throw e; erros.push(e); if (/^if/.test(m[1])) pilha.push({ on: false, ja: true }); }
    }
    soltar();
  };
  ler(codigo);
  for (const a of abas) if (a.nome.endsWith('.cpp') && !usadas.has(a.nome)) { usadas.add(a.nome); ler(a.codigo, a.nome); }
  return { toks: saida, constantes };
}

// ---- palavras em árvore
type E = { l: Tok } & ({ e: 'num'; t: T; c: string; v: number } | { e: 'str'; v: string } | { e: 'chr'; v: number } | { e: 'id'; v: string } | { e: 'un'; op: string; x: E } | { e: 'pos'; op: string; x: E } | { e: 'bin'; op: string; a: E; b: E } | { e: 'atr'; op: string; a: E; b: E }
  | { e: 'cond'; c: E; a: E; b: E } | { e: 'cham'; f: E; args: E[] } | { e: 'membro'; x: E; v: string } | { e: 'idx'; x: E; i: E } | { e: 'cast'; t: T; x: E } | { e: 'lista'; itens: E[] } | { e: 'virg'; itens: E[] } | { e: 'tam'; t?: T; x?: E });
interface Var { nome: string; t: T; dims: (E | null)[]; ini?: E; args?: E[]; l: Tok; fixa: boolean; estatica: boolean; ref: boolean }
type S = { l: Tok; com?: Tok['antes'] } & ({ s: 'decl'; vars: Var[] } | { s: 'expr'; x: E } | { s: 'se'; c: E; a: S; b?: S } | { s: 'enquanto'; c: E; a: S } | { s: 'faca'; c: E; a: S } | { s: 'para'; ini?: S; c?: E; passo?: E; a: S } | { s: 'cada'; v: Var; x: E; a: S }
  | { s: 'escolha'; x: E; casos: { v: E | null; corpo: S[] }[] } | { s: 'pare' | 'siga' | 'vazio' } | { s: 'volta'; x?: E } | { s: 'bloco'; corpo: S[]; fim?: Tok['antes'] });
interface Funcao { nome: string; t: T; params: Var[]; corpo: S[]; l: Tok; com?: Tok['antes']; fim?: Tok['antes']; /** Valores antes do corpo do construtor: Led(int p) : pino(p). */ antes?: { campo: Tok; x: E }[] }

const PREC: Record<string, number> = { '||': 1, '&&': 2, '|': 3, '^': 4, '&': 5, '==': 6, '!=': 6, '<': 7, '>': 7, '<=': 7, '>=': 7, '<<': 8, '>>': 8, '+': 9, '-': 9, '*': 10, '/': 10, '%': 10 };
const ATRIBUI = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=']);
const FORA: Record<string, string> = { template: 'template', namespace: 'namespace', union: 'union', goto: 'goto', new: 'new', delete: 'delete', try: 'try' };

type Reg = T & { k: 'reg' };
interface Registro { reg: Reg; l: Tok }
class Leitor {
  i = 0; tipos: Record<string, T> = { ...TIPOS_C }; erros: Falha[];
  funcoes: Funcao[] = []; globais: (Extract<S, { s: 'decl' }> | Funcao | Registro)[] = [];
  private k: Tok[];
  constructor(k: Tok[], erros: Falha[]) {
    this.k = [...k.filter((x) => x.v), { t: 'fim', v: '', linha: k.at(-1)?.linha ?? 1, aba: k.at(-1)?.aba, antes: k.at(-1)?.v ? undefined : k.at(-1)?.antes }];
    this.erros = erros;
    for (const c of Object.keys(METODOS)) this.tipos[c] = { k: 'obj', classe: c };
  }
  private ver(n = 0) { return this.k[Math.min(this.i + n, this.k.length - 1)]; }
  private eh(v: string, n = 0) { const x = this.ver(n); return x.v === v && x.t !== 'str' && x.t !== 'chr'; }
  private tira(v: string) { if (!this.eh(v)) return false; this.i++; return true; }
  private exige(v: string) {
    if (this.tira(v)) return;
    const antes = this.k[Math.max(0, this.i - 1)];
    falha(v === ';' ? antes : this.ver(), v === ';' ? 'Falta um ; no fim desta linha.' : `Esperava ${v}${this.ver().v ? ` antes de "${this.ver().v}"` : ''}.`);
  }
  private nome() { const x = this.ver(); if (x.t !== 'id') falha(x, `Esperava um nome${x.v ? ` antes de "${x.v}"` : ''}.`); this.i++; return x; }
  /** Depois de um erro, pula até o fim do comando ou do bloco. */
  private pular() { let n = 0; for (; this.ver().t !== 'fim'; this.i++) { const { v, t } = this.ver(); if (t !== 'op') continue; if (v === '{') n++; if (v === '}') { if (!n) return; if (!--n) { this.i++; this.tira(';'); return; } } if (v === ';' && !n) { this.i++; return; } } }

  programa() {
    while (this.ver().t !== 'fim') {
      const de = this.i;
      try { this.topo(); } catch (e) { if (!(e instanceof Falha)) throw e; this.erros.push(e); this.i = Math.max(this.i, de); this.pular(); if (this.eh('}')) this.i++; }
    }
  }
  private topo() {
    const l = this.ver();
    if (this.tira(';')) return;
    const d = this.enumOuTipo();
    if (d) { if (d.vars.length) this.globais.push(d); return; }
    if (FORA[l.v]) falha(l, `Ainda não sei traduzir ${FORA[l.v]}.`);
    const dona = this.tipos[l.v];
    if (dona?.k === 'reg' && this.eh('::', 1)) { this.i += 2; return this.metodo(dona, VOID, this.nome()); } // Led::Led(…)
    if (!this.ehTipo()) falha(l, l.t === 'id' ? `"${l.v}" não é um tipo que eu conheça.` : `Não entendi "${l.v}" aqui.`);
    const j = this.i, base = this.tipo(), fora = this.tipos[this.ver().v];
    if (fora?.k === 'reg' && this.eh('::', 1)) { this.i += 2; return this.metodo(fora, base.t, this.nome()); }
    const nome = this.eh('*') || this.eh('&') ? null : this.ver();
    // Função: tipo nome( tipo … ) ou nome(); objeto global com argumentos também tem parênteses.
    if (nome?.t === 'id' && this.eh('(', 1) && (this.eh(')', 2) || this.eh('void', 2) || (this.ehTipo(2) && !this.eh('(', 3)))) {
      this.i += 2;
      const params: Var[] = [];
      if (this.eh('void') && this.eh(')', 1)) this.i++;
      while (!this.eh(')')) { params.push(this.param()); if (!this.tira(',')) break; }
      this.exige(')');
      if (this.tira(';')) return; // só a declaração
      this.exige('{');
      const fn: Funcao = { nome: nome.v, t: base.t, params, corpo: [], l: nome, com: l.antes };
      if (this.funcoes.some((x) => x.nome === nome.v)) this.erros.push(new Falha(nome, `Há duas funções com o nome ${nome.v}, e Python só aceita uma. Dê nomes diferentes.`));
      this.funcoes.push(fn); this.globais.push(fn);
      this.corpoDe(fn);
      return;
    }
    this.i = j;
    this.globais.push({ s: 'decl', vars: this.declaracao(), l, com: l.antes });
  }
  /** struct ou class: variáveis, funções e construtor. Público e privado não fazem diferença aqui. */
  private registro(l: Tok): T {
    const nome = this.ver().t === 'id' ? this.nome().v : '', de = this.i, r: Reg = { k: 'reg', nome, campos: new Map(), metodos: new Map() };
    if (nome) this.tipos[nome] = r;
    if (this.eh(':')) falha(this.ver(), 'Ainda não sei traduzir uma classe que herda de outra.');
    this.exige('{');
    while (!this.tira('}')) {
      if (this.ver().t === 'fim') falha(l, 'Falta fechar a chave deste struct ou desta classe.');
      if (['public', 'private', 'protected'].includes(this.ver().v)) { this.i++; this.exige(':'); continue; }
      this.tira('explicit');
      if (this.eh('~') || this.eh('virtual') || this.eh('operator', 1)) falha(this.ver(), 'Numa classe, só sei traduzir variáveis, funções comuns e o construtor.');
      if (nome && this.eh(nome) && this.eh('(', 1)) { this.metodo(r, VOID, this.nome()); continue; }
      const j = this.i, b = this.tipo(), t = this.estrela(b.t);
      if (!this.eh('&') && this.eh('(', 1)) { if (b.estatica) falha(this.ver(), 'Função static dentro de uma classe não tem tradução aqui.'); this.metodo(r, t, this.nome()); continue; }
      this.i = j;
      for (const v of this.declaracao()) { if (v.estatica && !v.fixa) falha(v.l, 'Variável static dentro de uma classe não tem tradução aqui.'); r.campos.set(v.nome, v); }
    }
    if (!r.campos.size && !r.metodos.size) falha(this.k[de], 'Este struct está vazio.');
    this.globais.push({ reg: r, l });
    return r;
  }
  /** Uma função de classe, a partir dos parênteses. */
  private metodo(r: Reg, t: T, nome: Tok) {
    const params: Var[] = [], fn: Funcao = { nome: nome.v, t, params, corpo: [], l: nome, com: nome.antes };
    this.exige('(');
    if (this.eh('void') && this.eh(')', 1)) this.i++;
    while (!this.eh(')')) { params.push(this.param()); if (!this.tira(',')) break; }
    this.exige(')'); this.tira('const'); this.tira('override');
    if (this.tira(';')) { if (!r.metodos.has(nome.v)) r.metodos.set(nome.v, fn); return; } // só a declaração; o corpo vem depois
    if (this.tira(':')) { fn.antes = []; do { const campo = this.nome(); this.exige('('); const [x] = this.args(')'); if (x) fn.antes.push({ campo, x }); } while (this.tira(',')); }
    const outra = r.metodos.get(nome.v);
    if (outra?.corpo.length) this.erros.push(new Falha(nome, `${r.nome} tem duas funções com o nome ${nome.v}, e Python só aceita uma.`));
    if (outra) for (const [i, p] of params.entries()) p.ini ??= outra.params[i]?.ini;
    r.metodos.set(nome.v, fn);
    this.exige('{'); this.corpoDe(fn);
  }
  private corpoDe(fn: Funcao) {
    fn.corpo = this.ate('}'); fn.fim = this.ver().antes; this.exige('}');
    // int *p em que o corpo usa *p é uma variável de quem chamou; sem isso, é uma lista.
    for (const p of fn.params) if (p.t.k === 'lista' && apontado(fn.corpo, p.nome, this.funcoes)) { p.t = p.t.de; p.ref = true; }
  }
  /** enum, struct, typedef e using. */
  private enumOuTipo(): Extract<S, { s: 'decl' }> | null {
    const l = this.ver();
    if ((this.eh('struct') || this.eh('class')) && this.ver(1).t === 'id' && (this.eh('{', 2) || this.eh(':', 2)) || (this.eh('typedef') && this.eh('struct', 1) && (this.eh('{', 2) || this.eh('{', 3)))) {
      const nomeia = this.tira('typedef'); this.i++;
      const t = this.registro(l), vars: Var[] = [];
      if (nomeia) { const n = this.nome().v; this.tipos[n] = t; if (t.k === 'reg') t.nome ||= n; } else if (!this.eh(';')) vars.push(...this.umaVar({ t, fixa: false, estatica: false }));
      this.exige(';');
      return { s: 'decl', vars, l, com: l.antes };
    }
    if (this.eh('class') && this.eh(';', 2)) { this.i += 3; return { s: 'decl', vars: [], l }; }
    this.tira('struct'); // struct Nome x;
    if (this.tira('typedef')) { const b = this.tipo(); this.tipos[this.nome().v] = b.t; this.exige(';'); return { s: 'decl', vars: [], l }; }
    if (this.eh('using') && this.eh('=', 2)) { this.i++; const n = this.nome().v; this.i++; this.tipos[n] = this.tipo().t; this.exige(';'); return { s: 'decl', vars: [], l }; }
    if (!this.tira('enum')) return null;
    const classe = this.tira('class') || this.tira('struct'), nome = this.ver().t === 'id' ? this.nome().v : '', vars: Var[] = [];
    if (nome) this.tipos[nome] = I32;
    if (this.tira(':')) this.tipo();
    this.exige('{');
    let base: E | null = null, mais = 0;
    while (!this.eh('}')) {
      const n = this.nome();
      if (this.tira('=')) { base = this.atribuicao(); mais = 0; }
      const soma: E = { e: 'num', t: I32, c: String(mais), v: mais, l: n };
      vars.push({ nome: classe ? `${nome}::${n.v}` : n.v, t: I32, dims: [], ini: base ? (mais ? { e: 'bin', op: '+', a: base, b: soma, l: n } : base) : soma, l: n, fixa: true, estatica: false, ref: false });
      mais++;
      if (!this.tira(',')) break;
    }
    this.exige('}');
    while (!this.eh(';') && this.ver().t !== 'fim') vars.push(...this.umaVar({ t: I32, fixa: false, estatica: false }));
    this.exige(';');
    return { s: 'decl', vars, l, com: l.antes };
  }
  private ehTipo(n = 0) {
    const x = this.ver(n);
    if (x.t !== 'id') return false;
    if (QUALIFICA.has(x.v)) return true;
    const t = this.tipos[x.v];
    return !!t && (t.k !== 'obj' || (!PRONTOS.has(x.v) && (this.ver(n + 1).t === 'id' || this.eh('&', n + 1) || this.eh('*', n + 1))));
  }
  private tipo(): { t: T; fixa: boolean; estatica: boolean } {
    let fixa = false, estatica = false, u: boolean | undefined, t: T | undefined, longo = 0;
    for (;;) {
      const x = this.ver();
      if (x.t !== 'id') break;
      if (QUALIFICA.has(x.v)) { if (/^const/.test(x.v) || x.v === 'PROGMEM') fixa = true; if (x.v === 'static') estatica = true; if (x.v === 'unsigned') u = true; if (x.v === 'signed') u = false; this.i++; continue; }
      const q = this.tipos[x.v];
      if (!q || (t && !(['int', 'long', 'double', 'char'].includes(x.v) && t.k === 'int' && !t.char))) break;
      if (x.v === 'long') longo++;
      if (!t || x.v !== 'int') t = q;
      this.i++;
    }
    t ??= u === undefined && !fixa ? falha(this.ver(), 'Esperava um tipo, como int ou float.') : I32;
    if (longo > 1) t = int(64);
    if (u !== undefined && t.k === 'int') t = int(t.bits, u);
    return { t, fixa, estatica };
  }
  private estrela(t: T): T { // char* é texto; os outros ponteiros só valem para listas
    let n = 0;
    while (this.eh('*') || this.eh('const')) if (this.ver().v === '*') { n++; this.i++; } else this.i++;
    if (!n) return t;
    if (t.k === 'int' && t.char) { t = CSTR; n--; } else if (t.k === 'reg' || (t.k === 'obj' && t.classe === 'hw_timer_t')) n--; // em Python um registro já anda por referência
    for (; n; n--) t = { k: 'lista', de: t };
    return t;
  }
  private param(): Var {
    const b = this.tipo(), l = this.ver(), ponteiro = this.eh('*'), t = this.estrela(b.t), ref = this.tira('&'), nome = this.ver().t === 'id' ? this.nome().v : '_', dims: (E | null)[] = [];
    while (this.tira('[')) { dims.push(this.eh(']') ? null : this.expr()); this.exige(']'); }
    const ini = this.tira('=') ? this.atribuicao() : undefined;
    let q = t;
    for (const _ of dims) q = q.k === 'int' && q.char ? CSTR : { k: 'lista', de: q };
    return { nome, t: q, dims: [], ini, l, fixa: b.fixa, estatica: false, ref: ref || (ponteiro && t.k === 'reg') };
  }
  private umaVar(b: { t: T; fixa: boolean; estatica: boolean }): Var[] {
    const t = this.estrela(b.t);
    this.tira('&');
    const n = this.nome(), v: Var = { nome: n.v, t, dims: [], l: n, fixa: b.fixa, estatica: b.estatica, ref: false };
    while (this.tira('[')) { v.dims.push(this.eh(']') ? null : this.expr()); this.exige(']'); }
    while (this.eh('PROGMEM')) this.i++;
    if (this.tira('=')) v.ini = this.eh('{') ? this.chaves() : this.atribuicao();
    else if (this.eh('{')) v.ini = this.chaves();
    else if (this.tira('(')) { v.args = this.args(')'); }
    if (this.tira(',')) { while (this.eh('*')) falha(this.ver(), 'Declare cada texto em uma linha.'); return [v, ...this.umaVar(b)]; }
    return [v];
  }
  private declaracao(): Var[] { const b = this.tipo(), v = this.umaVar(b); this.exige(';'); return v; }
  private chaves(): E {
    const l = this.ver(), itens: E[] = [];
    this.exige('{');
    while (!this.eh('}')) { itens.push(this.eh('{') ? this.chaves() : this.atribuicao()); if (!this.tira(',')) break; }
    this.exige('}');
    return { e: 'lista', itens, l };
  }
  private args(fim: string) { const r: E[] = []; while (!this.eh(fim)) { r.push(this.eh('{') ? this.chaves() : this.atribuicao()); if (!this.tira(',')) break; } this.exige(fim); return r; }

  private ate(fim: string): S[] {
    const r: S[] = [];
    while (!this.eh(fim) && this.ver().t !== 'fim' && !(fim === 'case' && (this.eh('default') || this.eh('}')))) {
      const de = this.i;
      try { r.push(this.comando()); } catch (e) { if (!(e instanceof Falha)) throw e; this.erros.push(e); this.i = Math.max(this.i, de); this.pular(); }
    }
    return r;
  }
  private comando(): S {
    const l = this.ver(), com = l.antes, pos = { l, com };
    if (this.tira('{')) { const corpo = this.ate('}'), fim = this.ver().antes; this.exige('}'); return { ...pos, s: 'bloco', corpo, fim }; }
    if (this.tira(';')) return { ...pos, s: 'vazio' };
    if (l.t === 'id') {
      if (this.tira('if')) { this.exige('('); const c = this.expr(); this.exige(')'); const a = this.comando(); return { ...pos, s: 'se', c, a, b: this.tira('else') ? this.comando() : undefined }; }
      if (this.tira('while')) { this.exige('('); const c = this.expr(); this.exige(')'); return { ...pos, s: 'enquanto', c, a: this.comando() }; }
      if (this.tira('do')) { const a = this.comando(); if (!this.tira('while')) falha(this.ver(), 'Falta o while deste do.'); this.exige('('); const c = this.expr(); this.exige(')'); this.exige(';'); return { ...pos, s: 'faca', c, a }; }
      if (this.tira('for')) return this.para(pos);
      if (this.tira('switch')) {
        this.exige('('); const x = this.expr(); this.exige(')'); this.exige('{');
        const casos: { v: E | null; corpo: S[] }[] = [];
        while (!this.eh('}')) {
          const v = this.tira('default') ? null : (this.eh('case') ? this.i++ : falha(this.ver(), 'Dentro do switch, esperava case ou default.'), this.condicional());
          this.exige(':');
          casos.push({ v, corpo: this.ate('case') });
        }
        this.exige('}');
        return { ...pos, s: 'escolha', x, casos };
      }
      if (this.tira('break')) { this.exige(';'); return { ...pos, s: 'pare' }; }
      if (this.tira('continue')) { this.exige(';'); return { ...pos, s: 'siga' }; }
      if (this.tira('return')) { const x = this.eh(';') ? undefined : this.expr(); this.exige(';'); return { ...pos, s: 'volta', x }; }
      const d = this.enumOuTipo();
      if (d) return d;
      if (FORA[l.v]) falha(l, `Ainda não sei traduzir ${FORA[l.v]}.`);
      if (this.ehTipo() && !this.eh('(', 1)) return { ...pos, s: 'decl', vars: this.declaracao() };
    }
    const x = this.expr();
    this.exige(';');
    return { ...pos, s: 'expr', x };
  }
  private para(pos: { l: Tok; com?: Tok['antes'] }): S {
    this.exige('(');
    if (this.ehTipo()) {
      const j = this.i, b = this.tipo(), t = this.estrela(b.t);
      const ref = this.tira('&'), n = this.ver();
      if (n.t === 'id' && this.eh(':', 1)) { this.i += 2; const x = this.expr(); this.exige(')'); return { ...pos, s: 'cada', v: { nome: n.v, t, dims: [], l: n, fixa: b.fixa, estatica: false, ref }, x, a: this.comando() }; }
      this.i = j;
    }
    const l = this.ver(), ini: S | undefined = this.tira(';') ? undefined : this.ehTipo() ? { s: 'decl', vars: this.declaracao(), l } : { s: 'expr', x: this.expr(), l };
    if (ini?.s === 'expr') this.exige(';');
    const c = this.eh(';') ? undefined : this.expr();
    this.exige(';');
    const passo = this.eh(')') ? undefined : this.expr();
    this.exige(')');
    return { ...pos, s: 'para', ini, c, passo, a: this.comando() };
  }

  private expr(): E { const l = this.ver(), a = this.atribuicao(); if (!this.eh(',')) return a; const itens = [a]; while (this.tira(',')) itens.push(this.atribuicao()); return { e: 'virg', itens, l }; }
  private atribuicao(): E {
    const a = this.condicional(), l = this.ver();
    if (l.t === 'op' && ATRIBUI.has(l.v)) { this.i++; return { e: 'atr', op: l.v, a, b: this.eh('{') ? this.chaves() : this.atribuicao(), l }; }
    return a;
  }
  private condicional(): E {
    const c = this.binario(1), l = this.ver();
    if (!this.tira('?')) return c;
    const a = this.atribuicao(); this.exige(':');
    return { e: 'cond', c, a, b: this.atribuicao(), l };
  }
  private binario(min: number): E {
    let a = this.unario();
    for (;;) {
      const l = this.ver(), p = l.t === 'op' ? PREC[l.v] : 0;
      if (!p || p < min) return a;
      this.i++;
      a = { e: 'bin', op: l.v, a, b: this.binario(p + 1), l };
    }
  }
  private unario(): E {
    const l = this.ver();
    if (l.t === 'op') {
      if (['!', '~', '-', '+', '++', '--'].includes(l.v)) { this.i++; return { e: 'un', op: l.v, x: this.unario(), l }; }
      if (l.v === '*' || l.v === '&') { this.i++; return { e: 'un', op: l.v, x: this.unario(), l }; }
      if (l.v === '(' && this.ehTipo(1)) {
        const j = this.i++, t = this.estrela(this.tipo().t);
        if (this.tira(')')) return { e: 'cast', t, x: this.unario(), l };
        this.i = j;
      }
    }
    if (this.tira('sizeof')) {
      if (this.eh('(') && this.ehTipo(1)) { this.i++; const t = this.estrela(this.tipo().t); this.exige(')'); return { e: 'tam', t, l }; }
      return { e: 'tam', x: this.unario(), l };
    }
    if (/^(static|reinterpret|const)_cast$/.test(l.v)) { this.i++; this.exige('<'); const t = this.estrela(this.tipo().t); this.exige('>'); this.exige('('); const x = this.expr(); this.exige(')'); return { e: 'cast', t, x, l }; }
    let x = this.primario();
    for (;;) {
      const o = this.ver();
      if (this.tira('(')) x = { e: 'cham', f: x, args: this.args(')'), l: x.l };
      else if (this.tira('[')) { const i = this.expr(); this.exige(']'); x = { e: 'idx', x, i, l: o }; }
      else if (this.tira('.') || this.tira('->')) x = { e: 'membro', x, v: this.nome().v, l: o };
      else if (this.eh('++') || this.eh('--')) { this.i++; x = { e: 'pos', op: o.v, x, l: o }; } else return x;
    }
  }
  /** [] () { … }: em Python, uma função comum com um nome qualquer. */
  private semNome(l: Tok): E {
    while (!this.tira(']')) this.i++;
    if (this.tira('(')) { this.tira('void'); if (!this.tira(')')) falha(l, 'Só sei traduzir função sem nome, com [], quando ela não recebe nada.'); }
    this.exige('{');
    const nome = `acao${this.funcoes.filter((x) => /^acao\d+$/.test(x.nome)).length + 1}`, fn: Funcao = { nome, t: VOID, params: [], corpo: [], l };
    this.funcoes.push(fn); this.globais.push(fn);
    fn.corpo = this.ate('}'); fn.fim = this.ver().antes; this.exige('}');
    return { e: 'id', v: nome, l };
  }
  private primario(): E {
    const l = this.ver();
    this.i++;
    if (l.t === 'num') return numeroC(l);
    if (l.t === 'str') { let v = abrirTexto(l.v.slice(1, -1)); while (this.ver().t === 'str') v += abrirTexto(this.k[this.i++].v.slice(1, -1)); return { e: 'str', v, l }; }
    if (l.t === 'chr') return { e: 'chr', v: new TextEncoder().encode(abrirTexto(l.v.slice(1, -1)))[0] ?? 0, l };
    if (l.v === '(') { const x = this.expr(); this.exige(')'); return x; }
    if (l.v === '[') return this.semNome(l);
    if (l.t === 'id') {
      const t = this.tipos[l.v];
      if (t && t.k !== 'obj' && this.eh('(')) { this.i++; const a = this.args(')'); return a.length > 1 || t.k === 'str' || t.k === 'reg' ? { e: 'cham', f: { e: 'id', v: l.v, l }, args: a, l } : { e: 'cast', t, x: a[0] ?? { e: 'num', t: I32, c: '0', v: 0, l }, l }; }
      if (t && t.k !== 'obj' && t.k !== 'str' && !this.eh('::') || QUALIFICA.has(l.v)) falha(l, `Não esperava o tipo ${l.v} aqui.`);
      if (this.tira('::')) return { e: 'id', v: `${l.v}::${this.nome().v}`, l };
      return { e: 'id', v: l.v, l };
    }
    this.i--;
    return falha(l, l.t === 'fim' ? 'O código acaba no meio de um comando. Falta fechar uma chave?' : `Não entendi "${l.v}" aqui.`);
  }
}
function numeroC(l: Tok): E {
  const s = l.v.replace(/'/g, ''), hex = /^0[xX]/.test(s), fim = /[uUlLfF]*$/.exec(hex ? s.replace(/[fF]/g, '0') : s)![0].toLowerCase(), c = s.slice(0, s.length - fim.length);
  if (!hex && (/[.eE]/.test(c) && !/^0[bB]/.test(c) || fim.includes('f'))) { const p = c.startsWith('.') ? `0${c}` : c.endsWith('.') ? `${c}0` : c; return { e: 'num', t: FLOAT, c: /[.eE]/.test(p) ? p : `${p}.0`, v: Number(p), l }; }
  const v = /^0\d+$/.test(c) ? parseInt(c, 8) : Number(c);
  const t = fim.includes('ll') || v > 0xffffffff ? int(64, fim.includes('u')) : fim.includes('u') || v > 0x7fffffff ? U32 : I32;
  return { e: 'num', t, c: /^0\d+$/.test(c) ? `0o${c.slice(1)}` : c, v, l };
}

// ---- árvore em Python
/** Um pedaço de Python: texto, força do operador de fora (maior prende mais) e tipo do C. */
interface P { c: string; p: number; t: T; /** Valor, quando é constante. */ v?: number; /** Nunca negativo. */ nn?: boolean; /** Pode passar do tamanho do tipo: precisa cortar ao guardar. */ est?: boolean; /** and e or do Python devolvem um dos lados: só serve de condição. */ lado?: boolean }
interface Nome { py: string; t: T; global: boolean; fixa: boolean; param?: boolean; n?: P }
interface Laco { tipo: 'simples' | 'escolha' | 'para' | 'faca'; antes?: () => void }
const at = (c: string, t: T, o: Partial<P> = {}): P => ({ c, p: 14, t, ...o }), par = (x: P, min: number) => (x.p < min ? `(${x.c})` : x.c);
const mascara = (b: number) => (b === 8 ? '255' : b === 16 ? '0xffff' : b === 32 ? '0xffffffff' : '0xffffffffffffffff');
const TAMANHO = (t: T): number => (t.k === 'int' ? t.bits / 8 : t.k === 'bool' ? 1 : 4);

class Escritor {
  linhas: string[] = []; de: (Onde | undefined)[] = [];
  private erros: Falha[]; private funcoes: Map<string, Funcao>; private registros = new Map<string, Reg>(); private escopos: Map<string, Nome>[] = [new Map()];
  private recuo = 0; private fn: { nome: string; t: T; usa: Set<string>; volta: string[] } | null = null; private lacos: Laco[] = []; private estaticas: string[] = []; private nTemp = 0;
  usaMath = false; private dona?: Reg;
  constructor(erros: Falha[], funcoes: Funcao[]) { this.erros = erros; this.funcoes = new Map(funcoes.map((x) => [x.nome, x])); }

  // ---- saída
  private por(s: string, o?: Onde) { this.linhas.push('    '.repeat(this.recuo) + s); this.de.push(o && { linha: o.linha, ...(o.aba && { aba: o.aba }) }); }
  private comentar(c: Tok['antes'], o: Onde) {
    for (const k of c ?? []) {
      const u = this.de.at(-1);
      if (u && u.linha === k.linha && u.aba === o.aba && !this.linhas.at(-1)!.includes('  # ')) this.linhas[this.linhas.length - 1] += `  # ${k.texto}`; else this.por(`# ${k.texto}`);
    }
  }
  private dentro(fazer: () => void) { this.recuo++; const n = this.linhas.length; fazer(); if (!this.linhas.slice(n).some((l) => !/^\s*(#|$)/.test(l))) this.por('pass'); this.recuo--; }

  programa(constantes: Map<string, { valor: Tok[]; onde: Tok }>, { globais }: Leitor) {
    this.por('from arduino import *'); this.por('');
    for (const g of globais) if ('reg' in g) { this.registros.set(g.reg.nome, g.reg); for (const v of g.reg.campos.values()) this.tentar(v.l, () => { v.t = this.tipoDe(v); }); }
    for (const [nome, { valor, onde }] of constantes) {
      const u = valor.at(-1)!, x: E = u.t === 'num' ? numeroC(u) : u.t === 'str' ? { e: 'str', v: abrirTexto(u.v.slice(1, -1)), l: u } : u.t === 'chr' ? { e: 'chr', v: abrirTexto(u.v.slice(1, -1)).charCodeAt(0), l: u } : { e: 'id', v: u.v, l: u };
      this.tentar(onde, () => { const p = this.ex(valor.length > 1 ? { e: 'un', op: '-', x, l: u } : x), n = this.nova(nome, p.t, true, onde); n.n = p; this.por(`${n.py} = ${p.c}`, onde); });
    }
    // Os nomes globais existem antes de qualquer função ser escrita.
    for (const g of globais) if ('s' in g) for (const v of g.vars) this.tentar(v.l, () => { this.nova(v.nome, this.tipoDe(v), v.fixa, v.l); });
    for (const n of ['setup', 'loop']) if (!this.funcoes.has(n)) this.erros.push(new Falha({ linha: 1 }, `Falta a função void ${n}().`));
    for (const g of globais) {
      if ('reg' in g) this.tentar(g.l, () => this.classe(g.reg, g.l));
      else if ('s' in g) { this.comentar(g.com, g.l); for (const v of g.vars) this.tentar(v.l, () => { const n = this.achar(v.nome)!; if (v.ini && !v.dims.length) { const p = this.tentarConst(v.ini); if (p && v.fixa) n.n = { ...p, t: n.t }; } this.por(`${n.py} = ${this.inicial(v, n.t).c}`, v.l); }); } else this.funcao(g);
    }
    this.por(''); this.por('setup()'); this.por('while True:'); this.recuo = 1; this.por('loop()'); this.recuo = 0;
    if (this.usaMath) { this.linhas.splice(0, 0, 'import math'); this.de.unshift(undefined); }
  }
  private tentar(o: Onde, fazer: () => void) { try { fazer(); } catch (e) { if (!(e instanceof Falha)) throw e; this.erros.push(e.onde.linha ? e : new Falha(o, e.message)); } }
  /** Valor de uma constante, se a conta couber numa expressão só de números. */
  private tentarConst(x: E): P | null { try { const p = this.ex(x); return p.v === undefined ? null : p; } catch { return null; } }

  /** Um struct vira uma classe: os valores entram na ordem dos campos, e `copia` faz o que o = do C faz. */
  private classe(t: Reg, l: Tok) {
    const cs = [...t.campos.values()].map((v) => { return { n: sao(v.nome), t: v.t, ini: this.inicial({ ...v, t: base(v.t) }, v.t).c }; });
    const nasce = (c: (typeof cs)[number]) => c.t.k === 'lista' || c.t.k === 'reg';
    this.comentar(l.antes, l);
    this.por(`class ${sao(t.nome)}:`, l); this.recuo++;
    this.por(`def __init__(self, ${cs.map((c) => `${c.n}=${nasce(c) ? 'None' : c.ini}`).join(', ')}):`); this.recuo++;
    for (const c of cs) this.por(`self.${c.n} = ${nasce(c) ? `${c.ini} if ${c.n} is None else ${c.n}` : c.n}`);
    this.recuo--; this.por('def copia(self):'); this.recuo++;
    this.por(`return ${sao(t.nome)}(${cs.map((c) => copiar(`self.${c.n}`, c.t)).join(', ')})`); this.recuo--;
    for (const m of t.metodos.values()) this.funcao(m, t);
    this.recuo--;
    this.por('');
  }
  /** Um registro que já tem dono é copiado ao ser guardado ou passado por valor. */
  private solto(x: E, p: P): P { return p.t.k === 'reg' && x.e !== 'cham' && x.e !== 'lista' ? at(`${par(p, 14)}.copia()`, p.t) : p; }
  private constroi(t: Reg, args: E[], l: Tok): P {
    const u = t.metodos.get(t.nome) ?? falha(l, `${t.nome} não tem construtor. Use chaves: ${t.nome} x = {…};`);
    return at(`${sao(t.nome)}().${this.pedir({ e: 'cham', f: { e: 'id', v: 'cria', l }, args, l }, u, 'cria')}`, t);
  }
  private valores(t: Reg, ini: E & { e: 'lista' }): P {
    if (t.metodos.has(t.nome)) return this.constroi(t, ini.itens, ini.l);
    const cs = [...t.campos.values()];
    if (ini.itens.length > cs.length) falha(ini.l, `${t.nome} tem ${cs.length} campos, e há ${ini.itens.length} valores entre as chaves.`);
    return at(`${sao(t.nome)}(${ini.itens.map((i, k) => this.inicial({ ...cs[k], t: base(cs[k].t), ini: i }, cs[k].t).c).join(', ')})`, t);
  }
  /** Os parâmetros que voltam para quem chamou. */
  private devolve(g: Funcao) { return g.params.map((p, i) => ({ p, i })).filter(({ p }) => p.ref && !p.fixa && !['lista', 'obj', 'reg'].includes(p.t.k)); }

  private funcao(g: Funcao, dona?: Reg) {
    if (!dona) this.por('');
    this.comentar(g.com, g.l);
    this.fn = { nome: g.nome, t: g.t, usa: new Set(), volta: [] }; this.escopos.push(new Map());
    const antes = this.linhas.length, escopos = this.escopos.length;
    if (dona) { this.dona = dona; for (const v of dona.campos.values()) this.escopos.at(-1)!.set(v.nome, { py: `self.${sao(v.nome)}`, t: v.t, global: false, fixa: v.fixa && g.nome !== dona.nome }); this.escopos.at(-1)!.set('this', { py: 'self', t: dona, global: false, fixa: false }); this.escopos.push(new Map()); }
    const cria = !!dona && g.nome === dona.nome;
    this.tentar(g.l, () => {
      const ps = g.params.map((p) => { const n = this.nova(p.nome, p.t, false, p.l); n.param = true; return n.py + (p.ini ? `=${this.conv(this.ex(p.ini), p.t, p.l).c}` : ''); });
      this.fn!.volta = this.devolve(g).map(({ p }) => this.achar(p.nome)!.py);
      this.por(`def ${cria ? 'cria' : sao(g.nome)}(${[...(dona ? ['self'] : []), ...ps].join(', ')}):`, g.l);
      this.dentro(() => { for (const { campo, x } of g.antes ?? []) this.tentar(campo, () => { const v = dona!.campos.get(campo.v) ?? falha(campo, `${dona!.nome} não tem o campo ${campo.v}.`); this.por(`self.${sao(campo.v)} = ${this.valor(x, v.t, campo).c}`, campo); }); this.corpo(g.corpo); this.comentar(g.fim, g.l); if (cria) this.por('return self'); if (this.fn!.volta.length && !(g.corpo.length && acaba(g.corpo.at(-1)!))) this.por(`return ${[...(g.t.k === 'void' ? [] : ['None']), ...this.fn!.volta].join(', ')}`); });
    });
    this.escopos.length = escopos - 1; this.dona = undefined;
    const { usa } = this.fn; this.fn = null;
    if (usa.size) { const k = this.linhas.findIndex((l, i) => i >= antes && l.trimStart().startsWith('def ')); this.linhas.splice(k + 1, 0, `${'    '.repeat(this.recuo + 1)}global ${[...usa].join(', ')}`); this.de.splice(k + 1, 0, undefined); }
    // As static moram fora da função.
    if (this.estaticas.length) { const onde = dona ? this.linhas.findLastIndex((l) => l.startsWith('class ')) : antes; this.linhas.splice(onde, 0, ...this.estaticas); this.de.splice(onde, 0, ...this.estaticas.map(() => undefined)); this.estaticas = []; }
  }

  // ---- nomes
  private achar(nome: string): Nome | undefined { for (let i = this.escopos.length - 1; i >= 0; i--) { const n = this.escopos[i].get(nome); if (n) return n; } }
  private nova(nome: string, t: T, fixa: boolean, l: Onde): Nome {
    const e = this.escopos.at(-1)!, global = this.escopos.length === 1;
    if (e.has(nome)) falha(l, `A variável ${nome} foi declarada duas vezes.`);
    if (global && this.funcoes.has(nome)) falha(l, `${nome} é o nome de uma função e de uma variável.`);
    const base = sao(nome), usados = new Set(this.escopos.flatMap((k) => [...k.values()].map((n) => n.py)));
    let py = base;
    // Em Python um nome vale para a função inteira: quem esconde outro ganha um número.
    for (let k = 2; usados.has(py) || (!global && this.funcoes.has(py)); k++) py = `${base}${k}`;
    const n = { py, t, global, fixa };
    e.set(nome, n);
    return n;
  }
  private tipoDe(v: Var): T {
    let t = v.t;
    if (t.k === 'auto') t = v.ini ? this.ex(v.ini).t : falha(v.l, 'Variável auto precisa de um valor inicial.');
    for (const [k] of v.dims.entries()) t = !k && t.k === 'int' && t.char ? CSTR : { k: 'lista', de: t };
    if (t.k === 'void') falha(v.l, 'Uma variável não pode ser void.');
    return t;
  }
  private zero(t: T): string { return t.k === 'float' ? '0.0' : t.k === 'bool' ? 'False' : t.k === 'str' ? "''" : t.k === 'lista' ? '[]' : t.k === 'obj' ? `${t.classe}()` : t.k === 'reg' ? `${sao(t.nome)}()` : '0'; }
  private letras(x: E & { e: 'lista' }): P { return at(lit(x.itens.map((i) => (i.e === 'chr' || i.e === 'num' ? String.fromCharCode(i.v) : falha(x.l, 'Só sei montar este texto com letras fixas.'))).join('').replace(/\0+$/, '')), CSTR); }
  /** O valor de `x` para guardar num `t`; entre chaves, só um registro. */
  private valor(x: E, t: T, l: Onde): P { return x.e === 'lista' && t.k === 'reg' ? this.valores(t, x) : x.e === 'lista' && t.k === 'str' ? this.letras(x) : this.conv(this.ex(x), t, l); }
  private inicial(v: Var, t: T): P {
    if (t.k === 'obj') {
      if (t.classe === 'hw_timer_t' && !v.ini) return at('None', t);
      if (v.ini) { const p = this.ex(v.ini); if (t.classe === 'hw_timer_t' && p.c === 'None') return at('None', t); return p.t.k === 'obj' && p.t.classe === t.classe ? p : falha(v.l, `Não sei iniciar ${v.nome} com =.`); }
      if (!SOZINHOS.has(t.classe) && !v.args) falha(v.l, `Faltam os argumentos de ${v.nome}, como ${t.classe} ${v.nome}(…).`);
      return at(`${t.classe}(${(v.args ?? []).map((a) => this.ex(a).c).join(', ')})`, t);
    }
    if (t.k === 'reg' && !v.ini && (v.args || t.metodos.has(t.nome))) return this.constroi(t, v.args ?? [], v.l);
    if (t.k === 'reg') return v.ini ? this.solto(v.ini, this.valor(v.ini, t, v.l)) : at(this.zero(t), t);
    if (v.args) { if (v.args.length !== 1) falha(v.l, `Não sei iniciar ${v.nome} assim.`); return this.conv(this.ex(v.args[0]), t, v.l); }
    const dims = t.k === 'str' ? v.dims.slice(0, -1) : v.dims, nDims = v.dims.length && !(v.t.k === 'int' && v.t.char) ? v.dims : dims;
    if (t.k === 'lista') {
      const tam = nDims.map((d) => (d ? this.conv(this.ex(d), I32, v.l) : null));
      return at(this.lista(t, tam, v.ini, v.l), t);
    }
    if (v.ini?.e === 'lista') {
      if (t.k === 'str') return this.letras(v.ini);
      if (v.ini.itens.length > 1) falha(v.l, 'Valores demais entre chaves para uma variável só.');
      return v.ini.itens.length ? this.conv(this.ex(v.ini.itens[0]), t, v.l) : at(this.zero(t), t);
    }
    return v.ini ? this.conv(this.ex(v.ini), t, v.l) : at(this.zero(t), t);
  }
  private lista(t: T & { k: 'lista' }, tam: (P | null)[], ini: E | undefined, l: Onde): string {
    const n = tam[0], cheia = (de: T, resto: (P | null)[]) => (de.k === 'lista' ? this.lista(de, resto, undefined, l) : this.zero(de)), novo = cheia(t.de, tam.slice(1)), simples = !['lista', 'obj', 'reg'].includes(t.de.k);
    const varias = (q: string) => (simples ? `[${novo}] * ${q}` : `[${novo} for _ in range(${q})]`);
    if (!ini) return n ? varias(par(n, 11)) : falha(l, 'Falta o tamanho entre colchetes.');
    if (ini.e !== 'lista') return falha(l, 'Os valores de uma lista vão entre chaves.');
    const { de } = t, itens = ini.itens.map((i) => (de.k === 'lista' ? this.lista(de, tam.slice(1), i, l) : this.solto(i, this.valor(i, de, i.l)).c)), dado = `[${itens.join(', ')}]`;
    if (!n || n.v === itens.length) return dado;
    if (n.v !== undefined && n.v < itens.length) falha(l, `A lista tem ${itens.length} valores e o tamanho é ${n.v}.`);
    return !itens.length ? varias(par(n, 11)) : n.v !== undefined ? `${dado} + ${varias(String(n.v - itens.length))}` : `(${dado} + ${varias(par(n, 11))})[:${n.c}]`;
  }

  // ---- comandos
  private corpo(ss: S[]) { for (const s of ss) this.tentar(s.l, () => this.cmd(s)); }
  private bloco(s: S) { this.escopos.push(new Map()); this.dentro(() => { if (s.s === 'bloco') { this.comentar(s.com, s.l); this.corpo(s.corpo); this.comentar(s.fim, s.l); } else this.corpo([s]); }); this.escopos.pop(); }
  private laco(tipo: Laco['tipo'], fazer: () => void, antes?: () => void) { this.lacos.push({ tipo, antes }); try { fazer(); } finally { this.lacos.pop(); } }
  private cmd(s: S): void {
    this.comentar(s.com, s.l);
    switch (s.s) {
      case 'vazio': return;
      case 'bloco': this.escopos.push(new Map()); this.corpo(s.corpo); this.comentar(s.fim, s.l); this.escopos.pop(); return;
      case 'decl': for (const v of s.vars) this.declarar(v); return;
      case 'expr': this.efeito(s.x); return;
      case 'se': {
        let k: S = s, palavra = 'if';
        for (;;) {
          this.por(`${palavra} ${this.cond(k.c)}:`, k.l); this.bloco(k.a);
          const b: S | undefined = k.b;
          if (!b) return;
          if (b.s === 'se') { this.comentar(b.com, b.l); k = b; palavra = 'elif'; continue; }
          this.por('else:', b.l); this.bloco(b);
          return;
        }
      }
      case 'enquanto': this.por(`while ${this.cond(s.c)}:`, s.l); this.laco('simples', () => this.bloco(s.a)); return;
      case 'faca': {
        this.por('while True:', s.l);
        const sair = () => { this.por(`if not ${par(this.cru(s.c), 4)}: break`, s.c.l); };
        this.laco('faca', () => this.bloco(s.a), sair);
        this.recuo++; sair(); this.recuo--;
        return;
      }
      case 'para': return this.para(s);
      case 'cada': {
        const x = this.ex(s.x);
        if (x.t.k !== 'lista' && x.t.k !== 'str') falha(s.l, 'Este for só anda por uma lista.');
        this.escopos.push(new Map());
        const de = x.t.k === 'lista' ? x.t.de : CHAR;
        if (s.v.ref && de.k !== 'reg' && this.mexe(s.a, s.v.nome)) falha(s.l, 'Este for muda os itens pela referência (&), e em Python a lista não mudaria. Ande pela posição: for (int i = 0; i < n; i++).');
        const n = this.nova(s.v.nome, s.v.t.k === 'auto' ? de : s.v.t, false, s.v.l);
        this.por(`for ${n.py} in ${x.t.k === 'str' ? `${par(x, 14)}.encode()` : x.c}:`, s.l); this.laco('simples', () => this.bloco(s.a));
        this.escopos.pop();
        return;
      }
      case 'escolha': return this.escolha(s);
      case 'pare': if (!this.lacos.length) falha(s.l, 'break fora de um laço.'); this.por('break', s.l); return;
      case 'siga': {
        // Um continue dentro do switch vale para o laço de fora.
        const fora = this.lacos.findLast((k) => k.tipo !== 'escolha') ?? falha(s.l, 'continue fora de um laço.');
        if (this.lacos.at(-1)!.tipo === 'escolha') falha(s.l, 'continue dentro de um switch que também usa break no meio de um if não tem tradução. Troque o switch por if e else if.');
        fora.antes?.(); this.por('continue', s.l);
        return;
      }
      case 'volta': {
        const { t, nome } = this.fn!;
        if (s.x && t.k === 'void') falha(s.l, `A função ${nome} é void e não devolve valor.`);
        const { volta } = this.fn!, x = s.x && this.solto(s.x, this.valor(s.x, t, s.l));
        this.por(`return ${[...(x ? [volta.length ? par(x, 1) : x.c] : []), ...volta].join(', ')}`.trimEnd(), s.l);
      }
    }
  }
  private declarar(v: Var) {
    if (v.estatica) {
      const t = this.tipoDe(v), c = this.inicial(v, t).c, g = `${this.dona ? `${this.dona.nome}_` : ''}${this.fn!.nome}_${v.nome}`, n: Nome = { py: sao(g), t, global: true, fixa: v.fixa };
      this.escopos.at(-1)!.set(v.nome, n); this.estaticas.push(`${n.py} = ${c}`);
      return;
    }
    // O valor é calculado antes de o nome existir, como em int x = x + 1 com um x de fora.
    const t = this.tipoDe(v), ini = this.inicial(v, t), n = this.nova(v.nome, t, v.fixa, v.l);
    if (v.fixa && ini.v !== undefined) n.n = ini;
    this.por(`${n.py} = ${ini.c}`, v.l);
  }
  private para(s: S & { s: 'para' }) {
    this.escopos.push(new Map());
    const faixa = this.faixa(s);
    if (faixa) { this.por(`for ${faixa}:`, s.l); this.laco('simples', () => this.bloco(s.a)); this.escopos.pop(); return; }
    if (s.ini) this.cmd(s.ini);
    this.por(`while ${s.c ? this.cond(s.c) : 'True'}:`, s.l);
    const passo = () => { if (s.passo) this.efeito(s.passo); };
    this.laco('para', () => this.bloco(s.a), passo);
    this.recuo++; passo(); this.recuo--;
    this.escopos.pop();
  }
  /** `mexe`, contando também as funções do sketch que mudam o que recebem por & ou *. */
  private mexe(o: S, nome: string) { return mexe(o, nome, (f, i) => [this.funcoes, ...[...this.registros.values()].map((r) => r.metodos)].some((m) => { const p = m.get(f)?.params[i]; return !!p?.ref && !p.fixa; })); }
  /** for (int i = a; i < b; i += k) com limites que não mudam vira range. */
  private faixa(s: S & { s: 'para' }): string | null {
    const { ini, c, passo } = s;
    if (ini?.s !== 'decl' || ini.vars.length !== 1 || !ini.vars[0].ini || c?.e !== 'bin' || !passo) return null;
    const v = ini.vars[0], eu = (x: E) => x.e === 'id' && x.v === v.nome, conta = (passo.e === 'pos' || passo.e === 'un') && eu(passo.x) ? (passo.op === '++' ? 1 : passo.op === '--' ? -1 : 0) : passo.e === 'atr' && eu(passo.a) && passo.b.e === 'num' && passo.b.v > 0 && Number.isInteger(passo.b.v) ? (passo.op === '+=' ? passo.b.v : passo.op === '-=' ? -passo.b.v : 0) : 0;
    if (v.t.k !== 'int' || v.dims.length || !conta || !eu(c.a) || !(conta > 0 ? ['<', '<='] : ['>', '>=']).includes(c.op) || this.mexe(s.a, v.nome)) return null;
    const parado = (x: E): boolean => x.e === 'num' || x.e === 'chr' || x.e === 'tam' || (x.e === 'bin' && parado(x.a) && parado(x.b)) || (x.e === 'id' && (() => { const n = this.achar(x.v); return !!n && (n.fixa || (!n.global && !this.mexe(s.a, x.v))); })());
    if (!parado(c.b)) return null;
    const a = this.conv(this.ex(v.ini!), v.t, v.l), b = this.ex(c.b), n = Math.max(v.t.bits, 32) > v.t.bits || v.t.u;
    if (b.t.k !== 'int' || (n && (conta < 0 || b.v === undefined || b.v >= 2 ** v.t.bits - conta))) return null;
    const d = c.op === '<=' ? 1 : c.op === '>=' ? -1 : 0, fim = b.v !== undefined && !/[A-Za-z_]/.test(b.c.replace(/^0x/, '')) ? String(b.v + d) : d ? `${par(b, 10)} ${d > 0 ? '+' : '-'} 1` : b.c;
    const nome = this.nova(v.nome, v.t, false, v.l).py;
    return `${nome} in range(${a.v === 0 && conta === 1 ? '' : `${a.c}, `}${fim}${conta === 1 ? '' : `, ${conta}`})`;
  }
  private escolha(s: S & { s: 'escolha' }) {
    const x = this.ex(s.x), meio = s.casos.some((c) => c.corpo.some((k) => k.s !== 'pare' && temBreak(k)));
    let v = x.c;
    if (!/^\w+$/.test(v)) { v = `opcao${this.nTemp++ || ''}`; this.por(`${v} = ${x.c}`, s.l); }
    // Sem break, o C continua no caso de baixo: aqui o corpo dele é repetido.
    const corpo = (i: number) => { const r: S[] = []; for (; i < s.casos.length; i++) for (const k of s.casos[i].corpo) { if (k.s === 'pare') return r; r.push(k); if (acaba(k)) return r; } return r; };
    const fazer = () => {
      let palavra = 'if';
      const grupos: { vs: string[]; padrao: boolean; i: number; l: Onde }[] = [];
      for (const [i, c] of s.casos.entries()) {
        const g = grupos.at(-1), l = c.v?.l ?? c.corpo[0]?.l ?? s.l;
        if (g && !s.casos[i - 1].corpo.length) { g.i = i; if (c.v) g.vs.push(this.ex(c.v).c); else g.padrao = true; } else grupos.push({ vs: c.v ? [this.ex(c.v).c] : [], padrao: !c.v, i, l });
      }
      const ramo = (i: number) => { this.escopos.push(new Map()); this.dentro(() => this.corpo(corpo(i))); this.escopos.pop(); };
      for (const g of grupos.filter((k) => !k.padrao)) { this.por(`${palavra} ${v} ${g.vs.length > 1 ? `in (${g.vs.join(', ')})` : `== ${g.vs[0]}`}:`, g.l); ramo(g.i); palavra = 'elif'; }
      const d = grupos.find((k) => k.padrao);
      if (d) { if (palavra === 'if') { this.por('if True:', d.l); } else this.por('else:', d.l); ramo(d.i); }
    };
    if (!meio) return fazer();
    this.por('while True:', s.l);
    this.recuo++; this.laco('escolha', fazer); this.por('break'); this.recuo--;
  }

  // ---- comandos que são uma expressão
  private efeito(x: E): void {
    if (x.e === 'virg') { for (const k of x.itens) this.efeito(k); return; }
    if ((x.e === 'pos' || x.e === 'un') && (x.op === '++' || x.op === '--')) return this.guardar(x.x, x.op[0], { e: 'num', t: I32, c: '1', v: 1, l: x.l }, x.l);
    if (x.e === 'atr') {
      if (x.b.e === 'atr' && x.b.a.e === 'id' && (x.op === '=' || (x.a.e === 'id' && x.a.v !== x.b.a.v))) { this.efeito(x.b); return this.guardar(x.a, x.op.slice(0, -1), x.b.a, x.l); }
      return this.guardar(x.a, x.op.slice(0, -1), x.b, x.l);
    }
    if (x.e === 'cond') { this.por(`if ${this.cond(x.c)}:`, x.l); this.dentro(() => this.efeito(x.a)); this.por('else:', x.l); this.dentro(() => this.efeito(x.b)); return; }
    if (x.e === 'cham') {
      const nome = x.f.e === 'id' ? x.f.v : x.f.e === 'membro' ? `.${x.f.v}` : '';
      if (x.f.e === 'id' && !this.funcoes.has(nome)) {
        if (NADA.has(nome)) return;
        const [a, b, c] = x.args, um: E = { e: 'num', t: I32, c: '1', v: 1, l: x.l }, bit = (n: E): E => ({ e: 'bin', op: '<<', a: um, b: n, l: x.l }), tira = (n: E): E => ({ e: 'un', op: '~', x: bit(n), l: x.l });
        if (nome === 'bitSet') return this.guardar(a, '|', bit(b), x.l);
        if (nome === 'bitClear') return this.guardar(a, '&', tira(b), x.l);
        if (nome === 'bitWrite') { this.por(`if ${this.cond(c)}:`, x.l); this.dentro(() => this.guardar(a, '|', bit(b), x.l)); this.por('else:', x.l); this.dentro(() => this.guardar(a, '&', tira(b), x.l)); return; }
        if (nome === 'sprintf' || nome === 'snprintf') return this.texto(a, this.formatar(x.args.slice(nome === 'sprintf' ? 1 : 2), x.l), x.l);
        if (nome === 'strcpy' || nome === 'strncpy') return this.texto(a, this.conv(this.ex(b), STR, x.l).c + (c ? `[:${this.ex(c).c}]` : ''), x.l);
        if (nome === 'strcat') return this.texto(a, `${this.ex(a).c} + ${par(this.conv(this.ex(b), STR, x.l), 10)}`, x.l);
        if (nome === 'dtostrf') return this.texto(x.args[3], `'%${this.ex(b).v ?? falha(x.l, 'A largura do dtostrf precisa ser um número fixo.')}.${this.ex(c).v ?? falha(x.l, 'As casas do dtostrf precisam ser um número fixo.')}f' % ${par(this.ex(a), 12)}`, x.l);
        if (nome === 'itoa' || nome === 'ltoa') return this.texto(b, `texto(${this.ex(a).c}, ${this.ex(c).c}).lower()`, x.l);
        if (nome === 'timerAttachInterrupt') {
          const h = b?.e === 'un' && b.op === '&' ? b.x : b, g = h?.e === 'id' ? this.funcoes.get(h.v) : undefined;
          if (!g || x.args.length > 3) return falha(x.l, 'O timerAttachInterrupt precisa do timer e do nome de uma função.');
          this.por(`timerAttachInterrupt(${this.ex(a).c}, ${sao(g.nome)})`, x.l);
          return;
        }
        if (nome === 'attachInterrupt') {
          const g = b?.e === 'id' && this.funcoes.get(b.v);
          if (!g || x.args.length !== 3) return falha(x.l, 'O attachInterrupt precisa do pino, do nome de uma função e do modo.');
          this.por(`attachInterrupt(${this.ex(a).c}, ${sao(g.nome)}, ${this.ex(c).c})`, x.l);
          return;
        }
      }
      const meu = this.metodoDe(x.f), u = meu?.u ?? (x.f.e === 'id' ? this.funcoes.get(nome) : undefined), volta = u ? this.devolve(u) : [];
      if (u && volta.length) return this.por(`${[...(u.t.k === 'void' ? [] : ['_']), ...volta.map(({ i }) => this.recebe(x, u, i).c)].join(', ')} = ${this.pedir(x, u, meu?.py)}`, x.l);
      if (nome === '.reserve' && x.f.e === 'membro' && this.ex(x.f.x).t.k === 'str') return; // só reserva memória
      // Métodos que mudam o próprio texto: em Python devolvem outro.
      if (x.f.e === 'membro' && ['.trim', '.toUpperCase', '.toLowerCase', '.replace', '.concat', '.remove'].includes(nome)) {
        const alvo = this.ex(x.f.x);
        if (alvo.t.k === 'str') {
          const a = x.args.map((k) => this.ex(k)), s = par(alvo, 14), t = (k: P) => this.conv(k, STR, x.l).c;
          return this.texto(x.f.x, nome === '.trim' ? `${s}.strip()` : nome === '.toUpperCase' ? `${s}.upper()` : nome === '.toLowerCase' ? `${s}.lower()` : nome === '.concat' ? `${s} + ${t(a[0])}` : nome === '.replace' ? `${s}.replace(${t(a[0])}, ${t(a[1])})` : `${s}[:${a[0].c}]${a[1] ? ` + ${s}[${par(a[0], 10)} + ${par(a[1], 11)}:]` : ''}`, x.l);
        }
      }
    }
    const p = this.ex(x);
    if (p.c) this.por(p.c, x.l);
  }
  /** A função de classe que `f` chama, e como escrevê-la. */
  private metodoDe(f: E): { u: Funcao; py: string } | null {
    if (f.e === 'id') { const u = f.v !== this.dona?.nome ? this.dona?.metodos.get(f.v) : undefined; return u ? { u, py: `self.${sao(u.nome)}` } : null; }
    if (f.e !== 'membro' || (f.x.e === 'id' && !this.achar(f.x.v))) return null;
    const o = this.ex(f.x), u = o.t.k === 'reg' ? o.t.metodos.get(f.v) : undefined;
    return u ? { u, py: `${par(o, 14)}.${sao(u.nome)}` } : null;
  }
  /** Guarda um texto pronto numa variável. */
  private texto(alvo: E, c: string, l: Onde) { this.alvo(alvo, l, (n) => { if (n.param) falha(l, 'Esta função muda um texto que recebeu (char*), e em Python quem chamou não veria a mudança. Devolva um String.'); }); this.por(`${this.ex(alvo).c} = ${c}`, l); }
  /** Marca a variável como escrita pela função. */
  private alvo(x: E, l: Onde, ver?: (n: Nome) => void): Nome | null {
    if (x.e === 'id') {
      const n = this.achar(x.v) ?? falha(x.l, `${x.v} não foi declarada.`);
      if (n.fixa) falha(l, `${x.v} é const e não pode mudar.`);
      if (n.global) this.fn?.usa.add(n.py);
      ver?.(n);
      return n;
    }
    if (x.e === 'membro') { const n = raizDe(x); if (n && this.achar(n)?.fixa) falha(l, `${n} é const e não pode mudar.`); return null; }
    if (x.e === 'un' && x.op === '*') { this.un(x); return this.alvo(x.x, l, ver); }
    if (x.e === 'idx') { if (x.x.e === 'id') { const n = this.achar(x.x.v); if (n?.t.k === 'str') this.alvo(x.x, l, ver); } return null; }
    return falha(l, 'Não sei guardar um valor aqui.');
  }
  /** `alvo op= b`; sem `op`, só guarda. */
  private guardar(alvo: E, op: string, b: E, l: Onde) {
    if (alvo.e === 'idx' && this.ex(alvo.x).t.k === 'str') return this.texto(alvo.x, `poeLetra(${this.ex(alvo.x).c}, ${this.ex(alvo.i).c}, ${this.conv(op ? this.bin(op, alvo, b, l) : this.ex(b), CHAR, l).c})`, l);
    this.alvo(alvo, l, (n) => { if (n.param && n.t.k === 'str' && n.t.c && op) falha(l, 'Não sei mudar um texto recebido como char*. Use String.'); });
    const a = this.ex(alvo);
    if (a.t.k === 'lista') falha(l, 'Não dá para trocar uma lista inteira: copie item por item.');
    if (!op) { const v = this.valor(b, a.t, l); return this.por(`${a.c} = ${(b.e === 'bin' && a.t.k === 'int' && v.t.k === 'int' && cresce(b, a.c, (k) => this.ex(k).c) ? this.conv({ ...v, est: true }, a.t, l) : this.solto(b, v)).c}`, l); }
    const r = this.bin(op, alvo, b, l);
    if (op === '*' && a.t.k === 'int') r.est = true; // x *= 3 num laço passa do tamanho do int e dá a volta
    const v = this.conv(r, a.t, l), dir = this.ex(b);
    // Só vira += quando o Python faz a mesma conta, sem corte nem conversão.
    const py = op === '/' && a.t.k === 'int' ? '//' : op;
    if (a.t.k === 'str') return this.por(`${a.c} += ${this.conv(dir, STR, l).c}`, l);
    if (v.c === r.c && r.c === `${a.c} ${py} ${par(dir, r.p + 1)}`) return this.por(`${a.c} ${py}= ${dir.c}`, l);
    if (alvo.e === 'idx' && muda(alvo.i)) falha(l, 'O índice muda no meio desta conta. Separe em duas linhas.');
    this.por(`${a.c} = ${v.c}`, l);
  }

  // ---- conversões
  /** O valor guardado numa variável do tipo `t`. */
  private conv(x: P, t: T, l: Onde): P {
    const de = x.t;
    if (t.k === 'auto') return x;
    if (de.k === 'void') return falha(l, 'Isto não devolve valor.');
    if (t.k === 'str') {
      if (x.c === 'None') return at("''", t);
      return de.k === 'str' ? x : t.c && de.k !== 'lista' && de.k !== 'obj' ? falha(l, 'Um número não vira texto (char*) sozinho. Use String(...) ou sprintf.') : this.emTexto(x, undefined, l);
    }
    if (de.k === 'str') return falha(l, 'Um texto não vira número sozinho. Use toInt(), toFloat() ou atoi().');
    if (t.k === 'reg' || de.k === 'reg') return t === de ? x : falha(l, 'Os tipos dos dois lados não combinam.');
    if (t.k === 'lista' || t.k === 'obj' || de.k === 'lista' || de.k === 'obj') return t.k === de.k ? x : falha(l, 'Os tipos dos dois lados não combinam.');
    if (t.k === 'float') return { ...x, t };
    if (t.k === 'bool') return de.k === 'bool' ? x : x.v !== undefined && /^\d+$/.test(x.c) ? at(x.v ? 'True' : 'False', t) : x.v !== undefined ? { ...x, t } : at(`bool(${x.c})`, t);
    if (t.k !== 'int') return x;
    if (de.k === 'float') x = at(x.v !== undefined && /^-?[\d.]+$/.test(x.c) ? String(Math.trunc(x.v)) : `int(${x.c})`, I32, { v: x.v === undefined ? undefined : Math.trunc(x.v), nn: x.nn });
    const q = x.t.k === 'int' ? x.t : null, [min, max] = t.u ? [0, 2 ** t.bits - 1] : [-(2 ** (t.bits - 1)), 2 ** (t.bits - 1) - 1];
    if (x.v !== undefined && x.v >= min && x.v <= max) return { ...x, t };
    if (!q) return x.c === 'True' || x.c === 'False' ? at(x.c === 'True' ? '1' : '0', t, { v: Number(x.c === 'True'), nn: true }) : at(`int(${x.c})`, t, { nn: true });
    const cabe = !x.est && (t.u ? q.u && q.bits <= t.bits : q.u ? q.bits < t.bits : q.bits <= t.bits);
    // int positivo num unsigned do mesmo tamanho não precisa de corte.
    if (cabe || (t.u && x.nn && !x.est && q.bits <= t.bits)) return { ...x, t, nn: x.nn || q.u };
    return t.u ? { c: `${par(x, 12)} & ${mascara(t.bits)}`, p: 8, t, nn: true } : at(`i${t.bits}(${x.c})`, t);
  }
  /** Como o print do Arduino escreve cada tipo; `f` é a base ou o número de casas. */
  private emTexto(x: P, f: P | undefined, l: Onde): P {
    const { t } = x;
    if (t.k === 'str') return x;
    if (['lista', 'obj', 'void', 'reg'].includes(t.k)) return falha(l, 'Não sei escrever isto como texto.');
    if (t.k === 'float') return !f || f.v !== undefined ? { c: `'%.${f?.v ?? 2}f' % ${par(x, 12)}`, p: 11, t: STR } : at(`texto(float(${x.c}), ${f.c})`, STR);
    if (f && f.v !== 10) return at(`texto(${x.c}, ${f.c})`, STR);
    if (t.k === 'int' && t.char && !f) return x.v !== undefined ? at(lit(String.fromCharCode(x.v)), STR) : at(`chr(${x.c})`, STR);
    return at(t.k === 'bool' ? `str(int(${x.c}))` : `str(${x.c})`, STR);
  }
  private formatar(args: E[], l: Onde): string {
    const [fmt, ...r] = args;
    if (fmt?.e !== 'str') return falha(l, 'O formato do printf precisa ser um texto fixo.');
    const v = r.map((a) => this.ex(a));
    let n = 0;
    const s = fmt.v.replace(/%([-+ 0#]*)(\d*|\*)(\.\d+)?(hh|h|ll|l|z)?([a-zA-Z%])/g, (_, a: string, b: string, c = '', _t, k: string) => {
      if (k === '%') return '%%';
      if (b === '*' || !'diuxXcsfeEgG'.includes(k)) falha(l, `Não sei traduzir %${b}${k} do printf.`);
      const x = v[n++] ?? falha(l, 'O printf tem mais % do que valores.');
      if (k === 's' ? x.t.k !== 'str' : x.t.k === 'str') falha(l, k === 's' ? 'O %s do printf precisa de um texto.' : `O %${k} do printf precisa de um número.`);
      return `%${a}${b}${c}${k === 'u' || k === 'i' ? 'd' : k}`;
    });
    if (!n) return lit(s.replace(/%%/g, '%'));
    return `${lit(s)} % ${v.length === 1 ? par(v[0], 12) : `(${v.map((x) => x.c).join(', ')})`}`;
  }

  private cond(x: E) { return this.cru(x).c; }

  // ---- expressões
  private ex(x: E): P { const p = this.cru(x); return p.lado ? at(`bool(${p.c})`, BOOL) : p; }
  private cru(x: E): P {
    switch (x.e) {
      case 'num': return at(x.c, x.t, { v: x.v, nn: true });
      case 'str': return at(lit(x.v), CSTR);
      case 'chr': return at(x.v >= 32 && x.v < 127 ? `ord(${lit(String.fromCharCode(x.v))})` : String(x.v), CHAR, { v: x.v, nn: true });
      case 'id': return this.id(x);
      case 'virg': return falha(x.l, 'Vírgula no meio de uma conta não tem tradução.');
      case 'lista': return falha(x.l, 'Só sei usar chaves ao declarar uma lista.');
      case 'cast': { const p = this.ex(x.x); if (x.t.k === 'str' && p.t.k === 'lista' && p.t.de.k === 'int' && p.t.de.bits === 8) return at(`letras(${p.c})`, CSTR); return x.t.k === 'float' && p.t.k !== 'str' ? { ...p, t: FLOAT } : this.conv(p, x.t, x.l); }
      case 'cond': {
        const a = this.ex(x.a), b = this.ex(x.b), t = ehTexto(a.t) || ehTexto(b.t) ? (ehTexto(a.t) && ehTexto(b.t) && a.t.c && b.t.c ? CSTR : STR) : a.t.k === 'int' && b.t.k === 'int' && a.t.char && b.t.char ? CHAR : a.t.k === 'bool' && b.t.k === 'bool' ? BOOL : maior(a.t, b.t);
        return { c: `${par(this.conv(a, t, x.l), 2)} if ${par(this.cru(x.c), 2)} else ${par(this.conv(b, t, x.l), 1)}`, p: 1, t, nn: a.nn && b.nn };
      }
      case 'tam': {
        const t = x.t ?? this.ex(x.x!).t;
        if (t.k === 'reg') falha(x.l, 'O tamanho de um struct em bytes não existe em Python.');
        if (!x.x || t.k !== 'lista') return t.k === 'str' && x.x ? { c: `len(${this.ex(x.x).c}) + 1`, p: 10, t: U32, nn: true } : at(String(TAMANHO(t)), U32, { v: TAMANHO(t), nn: true });
        return { c: `len(${this.ex(x.x).c}) * ${TAMANHO(t.de)}`, p: 11, t: U32, nn: true };
      }
      case 'un': return this.un(x);
      case 'pos': case 'atr': return this.dentroDaConta(x);
      case 'bin': return this.bin(x.op, x.a, x.b, x.l);
      case 'idx': {
        const a = this.ex(x.x), i = this.ex(x.i);
        if (i.t.k !== 'int' && i.t.k !== 'bool') falha(x.l, 'O índice precisa ser um número inteiro.');
        return a.t.k === 'lista' ? at(`${par(a, 14)}[${i.c}]`, a.t.de, { nn: a.t.de.k === 'int' && a.t.de.u }) : a.t.k === 'str' ? at(`letra(${a.c}, ${i.c})`, CHAR, { nn: true }) : falha(x.l, 'Só listas e textos têm índice.');
      }
      case 'membro': {
        const o = this.ex(x.x), v = o.t.k === 'reg' ? o.t.campos.get(x.v) : undefined;
        if (!v) return falha(x.l, o.t.k === 'reg' ? `${o.t.nome} não tem o campo ${x.v}.` : `Não sei traduzir .${x.v} aqui.`);
        return at(`${par(o, 14)}.${sao(x.v)}`, v.t, { nn: v.t.k === 'int' && v.t.u });
      }
      case 'cham': return this.cham(x);
    }
  }
  private id(x: E & { e: 'id' }): P {
    const n = this.achar(x.v);
    if (n) return at(n.py, n.t, { v: n.n?.v, nn: (n.t.k === 'int' && n.t.u) || (n.n?.v ?? -1) >= 0 });
    if (x.v === 'Serial') return at('True', BOOL); // while (!Serial): a serial daqui já nasce pronta
    if (/^B[01]{1,8}$/.test(x.v)) return at(`0b${x.v.slice(1)}`, I32, { v: parseInt(x.v.slice(1), 2), nn: true });
    const c = CONSTANTES[x.v];
    if (c) return at(c.c ?? x.v, c.t, { v: c.v, nn: true });
    if (this.funcoes.has(x.v)) return falha(x.l, `Faltou chamar a função ${x.v} com parênteses.`);
    return falha(x.l, x.v in METODOS ? `Não sei usar ${x.v} assim.` : `${x.v} não foi declarada.`);
  }
  private un(x: E & { e: 'un' }): P {
    if (x.op === '++' || x.op === '--') return this.dentroDaConta(x);
    if (x.op === '*' || x.op === '&') {
      const p = this.ex(x.x);
      if (p.t.k === 'reg' || (x.op === '&' && p.t.k === 'lista') || (x.op === '*' && x.x.e === 'id' && this.achar(x.x.v)?.param && this.fn?.volta.includes(p.c))) return p;
      return falha(x.l, 'Este ponteiro não tem tradução para Python. Ponteiro só vale para passar uma variável a uma função, com &.');
    }
    const a = x.op === '!' ? this.cru(x.x) : this.ex(x.x);
    if (!numero(a.t) && !(x.op === '!' && a.t.k === 'obj' && a.t.classe.startsWith('WiFiClient'))) falha(x.l, `O operador ${x.op} só vale para números.`);
    if (x.op === '!') return { c: `not ${par(a, 4)}`, p: 4, t: BOOL };
    if (x.op === '+') return a.t.k === 'bool' ? this.conv(a, I32, x.l) : a;
    const t = a.t.k === 'float' ? FLOAT : maior(a.t, I32), sem = t.k === 'int' && t.u;
    if (x.op === '~' && t.k === 'float') falha(x.l, 'O operador ~ só vale para inteiros.');
    const p: P = { c: `${x.op}${par(a.t.k === 'bool' ? this.conv(a, I32, x.l) : a, 12)}`, p: 12, t, v: a.v === undefined || sem ? undefined : x.op === '-' ? -a.v : ~a.v };
    return sem ? { c: `${p.c} & ${mascara(t.bits)}`, p: 8, t, nn: true } : p;
  }
  /** ++, -- e = no meio de uma expressão. */
  private dentroDaConta(x: E & { e: 'un' | 'pos' | 'atr' }): P {
    const alvo = x.e === 'atr' ? x.a : x.x, um: E = { e: 'num', t: I32, c: '1', v: 1, l: x.l };
    this.alvo(alvo, x.l);
    const a = this.ex(alvo), v = this.conv(x.e === 'atr' ? (x.op === '=' ? this.ex(x.b) : this.bin(x.op.slice(0, -1), x.a, x.b, x.l)) : this.bin(x.op[0], alvo, um, x.l), a.t, x.l);
    if (alvo.e === 'membro' || a.c.startsWith('self.')) { if (muda(alvo)) falha(x.l, 'Esta conta muda uma variável no meio. Separe em duas linhas.'); const poe = this.escreve(alvo, a.c, v.c); return at(x.e === 'pos' ? `(${a.c}, ${poe})[0]` : poe, a.t); }
    if (alvo.e === 'id') return x.e === 'pos' ? at(`(${a.c}, ${a.c} := ${v.c})[0]`, a.t, { nn: a.nn }) : { c: `${a.c} := ${v.c}`, p: 0, t: a.t };
    if (alvo.e !== 'idx' || muda(alvo.i) || this.ex(alvo.x).t.k !== 'lista') return falha(x.l, 'Esta conta muda uma variável no meio. Separe em duas linhas.');
    const poe = `poe(${this.ex(alvo.x).c}, ${this.ex(alvo.i).c}, ${v.c})`;
    return at(x.e === 'pos' ? `(${a.c}, ${poe})[0]` : poe, a.t);
  }
  private bin(op: string, ea: E, eb: E, l: Onde): P {
    // sizeof(v) / sizeof(v[0]) é o número de itens.
    if (op === '/' && ea.e === 'tam' && eb.e === 'tam' && ea.x) { const q = this.ex(ea.x); if (q.t.k === 'lista') return at(`len(${q.c})`, I32, { nn: true }); }
    if (op === '&&' || op === '||') { const a = this.cru(ea), b = this.cru(eb), p = op === '&&' ? 3 : 2; return { c: `${par(a, p)} ${op === '&&' ? 'and' : 'or'} ${par(b, p + 1)}`, p, t: BOOL, lado: a.t.k !== 'bool' || b.t.k !== 'bool' || a.lado || b.lado }; }
    let a = this.ex(ea);
    let b = this.ex(eb);
    if ('&|^'.includes(op) && a.t.k === 'bool' && b.t.k === 'bool') a = this.conv(a, I32, l); // em Python, True ^ True é um bool
    const compara = ['==', '!=', '<', '>', '<=', '>='].includes(op), str = ehTexto(a.t) || ehTexto(b.t);
    if (str) {
      const s = (k: P) => ehTexto(k.t) && !k.t.c;
      if (compara) {
        if ((a.c === 'None' || b.c === 'None') && (op === '==' || op === '!=')) { const q = a.c === 'None' ? b : a; return op === '==' ? { c: `not ${par(q, 4)}`, p: 4, t: BOOL } : at(`bool(${q.c})`, BOOL); } // o texto vazio também conta como NULL
        if (!ehTexto(a.t) || !ehTexto(b.t)) falha(l, 'Comparação de texto com número. Para uma letra só, use aspas simples.');
        if (!s(a) && !s(b)) falha(l, 'No C, comparar dois char* compara os endereços, não as letras. Use strcmp ou String.');
        return { c: `${par(a, 6)} ${op} ${par(b, 6)}`, p: 5, t: BOOL };
      }
      if (op !== '+') falha(l, `O operador ${op} não vale para textos.`);
      if (!s(a) && !s(b)) falha(l, 'No C, somar char* com outro valor não junta os textos. Comece com String(...).');
      return { c: `${par(this.emTexto(a, undefined, l), 10)} + ${par(this.emTexto(b, undefined, l), 11)}`, p: 10, t: STR };
    }
    if (!numero(a.t) || !numero(b.t)) falha(l, `O operador ${op} não vale para estes valores.`);
    const junto = maior(a.t, b.t);
    // Com um lado unsigned, o C lê o negativo do outro como um número enorme.
    if (junto.k === 'int' && junto.u && (compara || '/%|^'.includes(op))) { a = this.conv(a, junto, l); b = this.conv(b, junto, l); }
    if (compara) return { c: `${par(a, 10)} ${op} ${par(b, 10)}`, p: 5, t: BOOL };
    const real = a.t.k === 'float' || b.t.k === 'float', t = junto, nn = a.nn && b.nn, est = a.est || b.est, sem = t.k === 'int' && t.u;
    const conta = (py: string, p: number, dir = p + 1): P => ({ c: `${par(a, p)} ${py} ${par(b, dir)}`, p, t });
    // Unsigned dá a volta no zero e no máximo, como na placa.
    const corta = (x: P): P => (sem ? { c: `${par(x, 12)} & ${mascara((t as { bits: number }).bits)}`, p: 8, t, nn: true } : x);
    const fixo = (g: (x: number, y: number) => number) => (a.v !== undefined && b.v !== undefined ? g(a.v, b.v) : undefined);
    if (real && ['%', '&', '|', '^', '<<', '>>'].includes(op)) falha(l, `O operador ${op} só vale para inteiros.${op === '%' ? ' Use fmod.' : ''}`);
    switch (op) {
      case '+': return corta({ ...conta('+', 10, 11), nn, est, v: fixo((x, y) => x + y) });
      case '-': return corta({ ...conta('-', 10), est, v: fixo((x, y) => x - y) });
      case '*': return corta({ ...conta('*', 11, 12), nn, est, v: fixo((x, y) => x * y) });
      case '/': return real ? conta('/', 11) : sem || nn ? { ...conta('//', 11), nn: true, v: fixo((x, y) => Math.trunc(x / y)) } : at(`divide(${a.c}, ${b.c})`, t);
      case '%': return sem || nn ? { ...conta('%', 11), nn: true, v: fixo((x, y) => x % y) } : at(`resto(${a.c}, ${b.c})`, t);
      case '&': return { ...conta('&', 8), nn: a.nn || b.nn, est: a.est && b.est, v: fixo((x, y) => x & y) };
      case '|': return { ...conta('|', 6), nn, est };
      case '^': return { ...conta('^', 7), nn, est };
      case '<<': { const q = maior(a.t, I32), r: P = { ...conta('<<', 9), t: q, nn: a.nn, est: a.v === undefined }; return q.k === 'int' && q.u ? { c: `${par(r, 8)} & ${mascara(q.bits)}`, p: 8, t: q, nn: true } : r; }
      case '>>': return { ...conta('>>', 9), t: maior(a.t, I32), nn: a.nn, est: a.est };
    }
    return falha(l, `Não sei traduzir ${op}.`);
  }

  // ---- chamadas
  /** Chamada de uma função do sketch, no meio de uma conta. */
  private chamar(x: E & { e: 'cham' }, u: Funcao, nome = sao(u.nome)): P {
    const volta = this.devolve(u), nn = u.t.k === 'int' && u.t.u, pede = this.pedir(x, u, nome);
    if (!volta.length) return at(pede, u.t, { nn });
    // Guarda o que voltou, reparte entre as variáveis e segue com o valor da função.
    const r = `volta${this.nTemp++ || ''}`, vai = volta.map(({ i }, k) => { const q = this.recebe(x, u, i), v = `${r}[${k + 1}]`, a = x.args[i]; return this.escreve(a.e === 'un' && a.op === '&' ? a.x : a, q.c, v); });
    return at(`(${r} := ${pede}, ${vai.join(', ')})[0][0]`, u.t, { nn });
  }
  /** Guardar no meio de uma conta: := só vale para nomes simples. */
  private escreve(alvo: E, c: string, v: string): string {
    if (alvo.e === 'idx') return `poe(${this.ex(alvo.x).c}, ${this.ex(alvo.i).c}, ${v})`;
    const p = c.lastIndexOf('.');
    return p < 0 ? `${c} := ${v}` : `poeCampo(${c.slice(0, p)}, '${c.slice(p + 1)}', ${v})`;
  }
  private pedir(x: E & { e: 'cham' }, u: Funcao, nome = sao(u.nome)) {
    const min = u.params.filter((p) => !p.ini).length;
    if (x.args.length < min || x.args.length > u.params.length) falha(x.l, `${u.nome} precisa de ${u.params.length} valor${u.params.length === 1 ? '' : 'es'}, e recebeu ${x.args.length}.`);
    return `${nome}(${x.args.map((a, i) => { const p = u.params[i], v = p.ref && !p.fixa && !['lista', 'obj', 'reg'].includes(p.t.k) ? this.recebe(x, u, i) : this.valor(a, p.t, a.l); return (p.ref ? v : this.solto(a, v)).c; }).join(', ')})`;
  }
  /** A variável que a função muda por referência. */
  private recebe(x: E & { e: 'cham' }, u: Funcao, i: number): P {
    let a = x.args[i];
    if (!a) return falha(x.l, `${u.nome} muda ${u.params[i].nome}: passe uma variável.`);
    if (a.e === 'un' && a.op === '&') a = a.x;
    this.alvo(a, x.l);
    const p = this.ex(a), t = u.params[i].t;
    if (a.e === 'idx' && this.ex(a.x).t.k === 'str') falha(a.l, 'Uma letra de um texto não pode ser mudada pela função.');
    if (p.t.k !== t.k || (p.t.k === 'int' && t.k === 'int' && (p.t.bits !== t.bits || p.t.u !== t.u))) falha(a.l, `O tipo de ${u.params[i].nome} em ${u.nome} é outro.`);
    return p;
  }
  private args(x: E & { e: 'cham' }, g: F, nome: string) {
    const [min, max] = g.n!;
    if (x.args.length < min || x.args.length > max) falha(x.l, `${nome} precisa de ${min === max ? `${min} valor${min === 1 ? '' : 'es'}` : `${min} a ${max} valores`}, e recebeu ${x.args.length}.`);
    return x.args.map((a) => this.ex(a));
  }
  /** Os valores de frequência, tempo e ângulo de uma função de números inteiros perdem as casas, como no C. */
  private inteiros(a: P[], l: Onde) { return a.map((p) => (p.t.k === 'float' ? this.conv(p, I32, l) : p)); }
  private cham(x: E & { e: 'cham' }): P {
    if (x.f.e === 'membro') { const meu = this.metodoDe(x.f); return meu ? this.chamar(x, meu.u, meu.py) : this.metodo(x, x.f); }
    if (x.f.e !== 'id') return falha(x.l, 'Não sei chamar isto como função.');
    const nome = x.f.v, u = this.funcoes.get(nome);
    const meu = this.metodoDe(x.f);
    if (meu) return this.chamar(x, meu.u, meu.py);
    if (u) return this.chamar(x, u);
    const classe = this.registros.get(nome);
    if (classe) return this.constroi(classe, x.args, x.l);
    const g = FUNCOES[nome];
    if (g) {
      let a = this.args(x, g, nome);
      const texto = ['strlen', 'strcmp', 'atoi', 'atol'].includes(nome);
      for (const p of a) if ((p.t.k === 'str') !== texto || p.t.k === 'lista' || p.t.k === 'obj') falha(x.l, `${nome} não aceita este tipo de valor.`);
      if (g.py?.startsWith('math.')) this.usaMath = true;
      else if (nome !== 'round' && nome !== 'fabs' && nome !== 'lround') a = this.inteiros(a, x.l);
      return at(`${g.py ?? nome}(${a.map((p) => p.c).join(', ')})`, g.r!, { nn: g.nn || (g.r!.k === 'int' && g.r!.u) });
    }
    if (TIMERS[nome]) return at(`${nome}(${this.args(x, TIMERS[nome], nome).map((p) => p.c).join(', ')})`, TIMERS[nome].r!, { nn: TIMERS[nome].nn });
    if (/^Adafruit_NeoPixel::(?:Color|ColorHSV|gamma32|gamma8)$/.test(nome)) { const [c, m] = nome.split('::'), g = METODOS[c][m]; return at(`${c}.${m}(${this.inteiros(this.args(x, g, nome), x.l).map((p) => p.c).join(', ')})`, g.r!, { nn: true }); }
    const a = () => x.args.map((k) => this.ex(k)), quer = (n: number) => { if (x.args.length !== n) falha(x.l, `${nome} precisa de ${n} valor${n === 1 ? '' : 'es'}.`); return a(); };
    if (IDENTIDADE.has(nome)) return quer(1)[0];
    if (nome === 'SPISettings') return at(`SPISettings(${quer(3).map((p) => p.c).join(', ')})`, { k: 'obj', classe: nome });
    if (nome === 'min' || nome === 'max') { const [p, q] = quer(2), t = maior(p.t, q.t); return at(`${nome}(${this.conv(p, t, x.l).c}, ${this.conv(q, t, x.l).c})`, t, { nn: p.nn && q.nn }); }
    if (nome === 'abs') { const [p] = quer(1); return at(`abs(${p.c})`, p.t.k === 'float' ? FLOAT : maior(p.t, I32), { nn: true }); }
    if (nome === 'constrain') { const [p, q, r] = quer(3); return at(`limita(${p.c}, ${q.c}, ${r.c})`, maior(p.t, maior(q.t, r.t)), { nn: q.nn && (p.nn || (q.v ?? -1) >= 0) }); }
    if (nome === 'sq') { const [p] = quer(1); return { c: `${par(p, 14)} ** 2`, p: 13, t: p.t.k === 'float' ? FLOAT : maior(p.t, I32), nn: true }; }
    if (nome === 'bitRead') { const [p, q] = quer(2); return { c: `${par(p, 9)} >> ${par(q, 10)} & 1`, p: 8, t: I32, nn: true }; }
    if (nome === 'bit') return { c: `1 << ${par(quer(1)[0], 10)}`, p: 9, t: I32, nn: true };
    if (nome === 'lowByte') return { c: `${par(quer(1)[0], 8)} & 255`, p: 8, t: U8, nn: true };
    if (nome === 'highByte') return { c: `${par(quer(1)[0], 9)} >> 8 & 255`, p: 8, t: U8, nn: true };
    if (nome === 'strtok') { const [p, q] = quer(2); return at(`strtok(${p.c}, ${q.c})`, CSTR); }
    if (nome === 'strstr') { const [p, q] = quer(2); return at(`strstr(${p.c}, ${q.c})`, CSTR); }
    if (nome === 'word') { const a = quer(x.args.length > 1 ? 2 : 1); return a[1] ? { c: `(${par(a[0], 8)} & 255) << 8 | ${par(a[1], 8)} & 255`, p: 6, t: int(16, true), nn: true } : this.conv(a[0], int(16, true), x.l); }
    if (nome === 'atof') return at(`numero(${quer(1)[0].c}, True)`, FLOAT);
    if (/^is(D|d)igit$/.test(nome)) return at(`chr(${quer(1)[0].c}).isdigit()`, BOOL);
    if (/^is(A|a)lpha$/.test(nome)) return at(`chr(${quer(1)[0].c}).isalpha()`, BOOL);
    if (/^is(S|s)pace$/.test(nome)) return at(`chr(${quer(1)[0].c}).isspace()`, BOOL);
    if (nome === 'toupper' || nome === 'toUpperCase') return at(`ord(chr(${quer(1)[0].c}).upper())`, CHAR);
    if (nome === 'tolower' || nome === 'toLowerCase') return at(`ord(chr(${quer(1)[0].c}).lower())`, CHAR);
    if (nome === 'String') { if (!x.args.length) return at("''", STR); const [p, q] = a(), r = this.emTexto(p, q, x.l); return q && q.v !== 10 && p.t.k !== 'float' ? at(`${par(r, 14)}.lower()`, STR) : { ...r, t: STR }; }
    if (NADA.has(nome) || ['bitSet', 'bitClear', 'bitWrite', 'sprintf', 'snprintf', 'strcpy', 'strncpy', 'strcat', 'dtostrf', 'itoa', 'ltoa', 'attachInterrupt', 'timerAttachInterrupt'].includes(nome)) return falha(x.l, `Use ${nome} sozinho numa linha.`);
    return falha(x.l, `Não sei traduzir a função ${nome}. Ela existe no sketch com este nome?`);
  }
  private metodo(x: E & { e: 'cham' }, m: E & { e: 'membro' }): P {
    if (m.x.e === 'id' && m.x.v === 'ESP' && !this.achar('ESP')) {
      if (m.v === 'restart') return at('machine.reset()', VOID);
      if (ESP[m.v]) { this.args(x, ESP[m.v], `ESP.${m.v}`); return at(`${m.v}()`, U32, { nn: true }); }
      return falha(x.l, `Não sei traduzir ESP.${m.v}.`);
    }
    const pronto = m.x.e === 'id' && PRONTOS.has(m.x.v) && !this.achar(m.x.v), o = pronto ? at((m.x as { v: string }).v, { k: 'obj', classe: (m.x as { v: string }).v }) : this.ex(m.x), s = par(o, 14);
    if (o.t.k === 'str') return this.metodoTexto(x, m, o, s);
    if (o.t.k !== 'obj') return falha(x.l, `.${m.v}() não vale para este tipo de valor.`);
    const { classe } = o.t;
    if (IMPRIME.has(classe)) {
      if (m.v === 'print' || m.v === 'println') {
        if (x.args.length > 2) falha(x.l, `${m.v} aceita um valor e, no máximo, um formato.`);
        const [p, q] = x.args.map((a) => this.ex(a));
        return at(`${s}.${m.v}(${p ? this.emTexto(p, q, x.l).c : ''})`, I32, { nn: true });
      }
      if (m.v === 'printf') return at(`${s}.print(${this.formatar(x.args, x.l)})`, I32, { nn: true });
    }
    if (classe === 'WiFi' && /^softAP/.test(m.v)) return falha(x.l, 'O simulador não tem o modo em que a placa cria a própria rede. Entre numa rede com WiFi.begin.');
    const g = METODOS[classe][m.v] ?? falha(x.l, `Não sei traduzir ${classe}.${m.v}.`), quais = classe === 'WebServer' && m.v === 'on' ? (x.args.length === 3 ? [STR, I32, 'fn'] : [STR, 'fn']) as F['a'] : g.a;
    if (quais) {
      const [min, max] = g.n!;
      if (x.args.length < min || x.args.length > max) this.args(x, g, `${classe}.${m.v}`);
      const c = x.args.map((k, i) => { const t = quais[i]; if (t !== 'fn') return t ? this.conv(this.ex(k), t, k.l).c : this.ex(k).c; const u = k.e === 'id' && this.funcoes.get(k.v); return u ? sao(u.nome) : falha(k.l, `${classe}.${m.v} precisa do nome de uma função.`); });
      return at(`${s}.${m.v}(${c.join(', ')})`, g.r!, { nn: g.nn });
    }
    const a = this.args(x, g, `${classe}.${m.v}`);
    return at(`${s}.${m.v}(${(classe === 'DHT' ? a : this.inteiros(a, x.l)).map((p) => p.c).join(', ')})`, g.r!, { nn: g.nn });
  }
  private metodoTexto(x: E & { e: 'cham' }, m: E & { e: 'membro' }, o: P, s: string): P {
    const a = x.args.map((k) => this.ex(k)), t = (p: P) => this.conv(p, STR, x.l).c, quer = (min: number, max = min) => { if (a.length < min || a.length > max) falha(x.l, `.${m.v}() recebeu ${a.length} valor${a.length === 1 ? '' : 'es'}.`); };
    switch (m.v) {
      case 'toString': quer(0); return o;
      case 'length': quer(0); return at(`len(${o.c})`, I32, { nn: true });
      case 'c_str': quer(0); return { ...o, t: CSTR };
      case 'charAt': quer(1); return at(`letra(${o.c}, ${a[0].c})`, CHAR, { nn: true });
      case 'substring': quer(1, 2); return at(`${s}[${a[0].v === 0 && a[1] ? '' : a[0].c}:${a[1]?.c ?? ''}]`, STR);
      case 'indexOf': quer(1, 2); return at(`ache(${[o.c, ...a.map((p) => p.c)].join(', ')})`, I32);
      case 'lastIndexOf': quer(1); return at(`${s}.rfind(${t(a[0])})`, I32);
      case 'toInt': quer(0); return at(`numero(${o.c})`, I32);
      case 'toFloat': case 'toDouble': quer(0); return at(`numero(${o.c}, True)`, FLOAT);
      case 'equals': quer(1); return { c: `${s} == ${t(a[0])}`, p: 5, t: BOOL };
      case 'equalsIgnoreCase': quer(1); return { c: `${s}.lower() == ${par(this.conv(a[0], STR, x.l), 14)}.lower()`, p: 5, t: BOOL };
      case 'compareTo': quer(1); return at(`compara(${o.c}, ${t(a[0])})`, I32);
      case 'startsWith': quer(1); return at(`${s}.startswith(${t(a[0])})`, BOOL);
      case 'endsWith': quer(1); return at(`${s}.endswith(${t(a[0])})`, BOOL);
      case 'isEmpty': quer(0); return { c: `not ${s}`, p: 4, t: BOOL };
    }
    return falha(x.l, `Não sei traduzir .${m.v}() de um texto${['trim', 'replace', 'toUpperCase', 'toLowerCase', 'concat', 'remove'].includes(m.v) ? ' no meio de uma conta: use sozinho numa linha' : ''}.`);
  }
}
/** O tipo de um item da lista, sem os colchetes. */
const base = (t: T): T => (t.k === 'lista' ? base(t.de) : t);
/** Python que copia um valor do tipo `t`. */
const copiar = (c: string, t: T, n = 0): string => (t.k === 'reg' ? `${c}.copia()` : t.k !== 'lista' ? c : ['reg', 'lista'].includes(t.de.k) ? `[${copiar(`k${n}`, t.de, n + 1)} for k${n} in ${c}]` : `${c}[:]`);
/** x = x * k + c: a conta multiplica o valor anterior da própria variável? */
const cresce = (x: E, nome: string, py: (x: E) => string, vezes = false): boolean => (x.e === 'bin' ? cresce(x.a, nome, py, vezes || x.op === '*') || cresce(x.b, nome, py, vezes || x.op === '*') : vezes && x.e === 'id' && py(x) === nome);
const raizDe = (x: E): string | null => (x.e === 'id' ? x.v : x.e === 'membro' || x.e === 'idx' ? raizDe(x.x) : null);
/** O corpo usa *nome, ou o entrega a uma função que usa? */
function apontado(o: unknown, nome: string, fs: Funcao[]): boolean {
  if (Array.isArray(o)) return o.some((k) => apontado(k, nome, fs));
  if (!o || typeof o !== 'object') return false;
  const x = o as Record<string, any>;
  return (x.e === 'un' && x.op === '*' && x.x?.e === 'id' && x.x.v === nome) || (x.e === 'cham' && x.args.some((a: E, i: number) => a.e === 'id' && a.v === nome && fs.some((g) => g.nome === x.f.v && g.params[i]?.ref && g.params[i].t.k !== 'reg'))) || Object.entries(x).some(([k, v]) => k !== 'l' && k !== 't' && k !== 'com' && k !== 'fim' && apontado(v, nome, fs));
}
const sao = (n: string) => { const s = n.replace('::', '_'); return RESERVADOS.has(s) ? `${s}_` : s; };
/** Tipo do resultado de uma conta entre dois números. */
function maior(a: T, b: T): T {
  if (a.k === 'float' || b.k === 'float') return FLOAT;
  const k = (t: T) => (t.k === 'int' && t.bits >= 32 ? t : { bits: 32, u: false }), x = k(a), y = k(b);
  return x.bits === y.bits ? int(x.bits, x.u || y.u) : x.bits > y.bits ? int(x.bits, x.u) : int(y.bits, y.u);
}
/** O trecho guarda algo na variável `nome`? Chamadas contam só se ela for alterável de fora, e uma local não é. */
function mexe(o: unknown, nome: string, muda: (funcao: string, i: number) => boolean): boolean {
  if (Array.isArray(o)) return o.some((k) => mexe(k, nome, muda));
  if (!o || typeof o !== 'object') return false;
  const x = o as Partial<E> & Record<string, any>, eh = (q: any) => q?.e === 'id' && q.v === nome;
  if ((x.e === 'atr' && eh(x.a)) || ((x.e === 'pos' || x.e === 'un') && (x.op === '++' || x.op === '--') && eh(x.x)) || (x.e === 'cham' && /^bit(Set|Clear|Write)$/.test((x.f as { v?: string })?.v ?? '') && eh(x.args?.[0])) || (x.e === 'cham' && (x.args as E[]).some((a, i) => eh(a.e === 'un' && a.op === '&' ? a.x : a) && muda((x.f as { v?: string }).v ?? '', i)))) return true;
  return Object.entries(x).some(([k, v]) => k !== 'l' && k !== 'com' && k !== 'fim' && mexe(v, nome, muda));
}
/** A expressão muda alguma variável? */
const muda = (x: E): boolean => x.e === 'pos' || x.e === 'atr' || (x.e === 'un' && (x.op === '++' || x.op === '--')) || (x.e === 'bin' && (muda(x.a) || muda(x.b)));
/** Há um break que sai do switch no meio deste comando? */
function temBreak(s: S): boolean { return s.s === 'pare' || (s.s === 'bloco' && s.corpo.some(temBreak)) || (s.s === 'se' && (temBreak(s.a) || (!!s.b && temBreak(s.b)))); }
const acaba = (s: S): boolean => s.s === 'volta' || s.s === 'siga' || (s.s === 'bloco' && s.corpo.some((k) => k.s === 'pare' || acaba(k)));

/** Só as partes de arduino.py que o programa usa, para a placa ligar mais depressa. */
function arduinoPara(codigo: string): Aba[] {
  const partes = ARDUINO_PY.split(/\n(?=# ?PWM do ESP32|class Servo|DHT11, DHT22|class Wire|def tone|class SPISettings|# Wi-Fi do|# MQTT|class Adafruit_NeoPixel|class Stepper|# Timers do ESP32|# Medidas do ESP)/), usa = (re: RegExp) => re.test(codigo);
  const [base, ...resto] = partes.filter((p) => !(p.startsWith('# PWM do') && !usa(/\bledc/)) && !(p.startsWith('class Servo') && !usa(/\bServo\(/)) && !(p.startsWith('class Adafruit_N') && !usa(/\bAdafruit_NeoPixel/)) && !(p.startsWith('class Stepper') && !usa(/\bStepper\(/)) && !(p.startsWith('# Timers') && !usa(/\btimerBegin\(/)) && !(p.startsWith('# Medidas') && !usa(/\bget(?:Free|Min|Max|Heap|Cpu|Flash)/)) && !(p.startsWith('DHT11') && !usa(/\bDHT/)) && !(p.startsWith('class Wire') && !usa(/\b(Wire|LiquidCrystal)/)) && !(p.startsWith('class SPIS') && !usa(/\bSPI/)) && !(p.startsWith('# Wi-Fi') && !usa(/\b(?:WiFi|WebServer|HTTPClient)/)) && !(p.startsWith('# MQTT') && !usa(/\bPubSub/)));
  // Wi-Fi e MQTT vão em arquivos à parte: o Python compila um de cada vez, e um só arquivo grande gasta a memória que o rádio precisa.
  const longe = resto.filter((p) => /^# (?:Wi-Fi|MQTT)/.test(p)), nomes = longe.map((_, k) => `arduino${k + 1}.py`);
  return [{ nome: 'arduino.py', codigo: [base, ...resto.filter((p) => !longe.includes(p)), ...nomes.map((n) => `execfile('${n}', globals())\n`)].join('\n') }, ...longe.map((codigo, k) => ({ nome: nomes[k], codigo }))];
}

export function traduzir(codigo: string, abas: Aba[] = []): Traduzido {
  const erros: Falha[] = [], fontes = abas.filter((a) => /\.(h|cpp)$/.test(a.nome)), { toks, constantes } = palavras(codigo, fontes, erros), l = new Leitor(toks, erros);
  l.programa();
  const w = new Escritor(erros, l.funcoes);
  w.programa(constantes, l);
  if (erros.length) {
    const vistos = new Set<string>(), r = erros.map((e) => ({ linha: e.onde.linha, texto: e.message, ...(e.onde.aba && { aba: e.onde.aba }) }));
    return { ok: false, erros: r.filter((e) => { const k = `${e.aba}:${e.linha}:${e.texto}`; return !vistos.has(k) && !!vistos.add(k); }).sort((a, b) => (a.aba ?? '').localeCompare(b.aba ?? '') || a.linha - b.linha).slice(0, 30) };
  }
  let py = `${w.linhas.join('\n')}\n`;
  // O rádio reserva a memória dele antes de o Python crescer; na mesma linha, para não mudar a numeração.
  if (/\b(?:WiFi|WebServer|HTTPClient)/.test(py)) py = py.replace('from arduino import *', 'import network; network.WLAN(network.STA_IF); from arduino import *');
  return { ok: true, codigo: py, linhas: w.de, abas: [...arduinoPara(py), ...abas.filter((a) => a.nome.endsWith('.py'))] };
}
