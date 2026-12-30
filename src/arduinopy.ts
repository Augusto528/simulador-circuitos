// O que um sketch traduzido usa do Arduino, escrito em MicroPython. Vai para a placa como arduino.py, ao lado do programa.
export const ARDUINO_PY = String.raw`# Funções do Arduino em MicroPython, para os sketches traduzidos pelo app.
import sys, time, math, random as _r, select, machine
from machine import Pin, PWM, ADC

HIGH = LSBFIRST = CHANGE = 1
LOW = INPUT = MSBFIRST = 0
OUTPUT, INPUT_PULLUP, INPUT_PULLDOWN, RISING, FALLING = 1, 2, 3, 2, 3
PI = math.pi
CHIP = sys.platform == 'rp2' and 'pico' or sys.implementation._machine.split('ESP32')[-1].replace('-', '') or 'esp32'
LED_BUILTIN = {'pico': 25, 'S3': 48, 'C3': 8}.get(CHIP, 2)
A0, A1, A2, A3, A4, A5, A6, A7 = {'pico': (26, 27, 28, 29, 26, 27, 28, 29), 'S3': (1, 2, 3, 4, 5, 6, 7, 8), 'C3': (0, 1, 2, 3, 4, 5, 0, 1)}.get(CHIP, (36, 37, 38, 39, 32, 33, 34, 35))
T0, T1, T2, T3, T4, T5, T6, T7, T8, T9 = (4, 0, 2, 15, 13, 12, 14, 27, 33, 32) if CHIP != 'S3' else (0, 1, 2, 3, 4, 5, 6, 7, 8, 9)

_pinos, _pwm, _adc = {}, {}, {}
_bits = 10 if CHIP == 'pico' else 12

def _pino(n):
    p = _pinos.get(n)
    if p is None: p = _pinos[n] = Pin(n)
    return p
def pinMode(n, m):
    _solta(n)
    if m == 1: _pinos[n] = Pin(n, Pin.OUT)
    else: _pinos[n] = Pin(n, Pin.IN, {2: Pin.PULL_UP, 3: Pin.PULL_DOWN}.get(m))
def _solta(n):
    p = _pwm.pop(n, None)
    if p: p.deinit(); _pinos[n] = Pin(n, Pin.OUT)
def digitalWrite(n, v):
    if n in _pwm: _solta(n)
    (_pinos.get(n) or _pino(n)).value(1 if v else 0)
def digitalRead(n):
    return (_pinos.get(n) or _pino(n)).value()
def _liga(n, hz):
    p = _pwm.get(n)
    if p is None: p = _pwm[n] = PWM(Pin(n), freq=hz, duty_u16=0)
    return p
def analogWrite(n, v):
    _liga(n, 1000).duty_u16(max(0, min(255, v)) * 65535 // 255)
def analogRead(n):
    a = _adc.get(n)
    if a is None:
        a = _adc[n] = ADC(Pin(n))
        if CHIP != 'pico': a.atten(ADC.ATTN_11DB)
    return a.read_u16() >> (16 - _bits)
def analogReadMilliVolts(n):
    analogRead(n)
    return _adc[n].read_uv() // 1000 if CHIP != 'pico' else _adc[n].read_u16() * 3300 // 65535
def analogReadResolution(b):
    global _bits
    _bits = b
def dacWrite(n, v):
    from machine import DAC
    DAC(Pin(n)).write(v)
def touchRead(n):
    from machine import TouchPad
    t = _adc.get(('t', n))
    if t is None: t = _adc['t', n] = TouchPad(Pin(n))
    return t.read()

# PWM do ESP32: na versão 3 da biblioteca o número é o pino; na 2, um canal ligado depois a um pino.
_canais = {}
def ledcSetup(c, hz, bits):
    _canais[c] = [hz, bits, None]
    return hz
def ledcAttachPin(n, c):
    _canais[c][2] = n
    _liga(n, _canais[c][0]).freq(_canais[c][0])
def ledcAttach(n, hz, bits):
    _canais[n] = [hz, bits, n]
    _liga(n, hz).freq(hz)
    return True
def ledcWrite(c, v):
    hz, bits, n = _canais[c]
    if n is not None: _liga(n, hz).duty_u16(min(65535, v * 65535 // ((1 << bits) - 1)))
def ledcWriteTone(c, hz):
    n = _canais[c][2]
    if hz: tone(n, hz)
    else: noTone(n)
    return hz
def ledcDetach(n): _solta(n)
ledcDetachPin = ledcDetach

def tone(n, hz, ms=0):
    p = _liga(n, hz)
    p.freq(hz); p.duty_u16(32768)
    if ms: machine.Timer(0 if CHIP != 'pico' else -1).init(mode=machine.Timer.ONE_SHOT, period=ms, callback=lambda t: noTone(n))
def noTone(n):
    if n in _pwm: _pwm[n].duty_u16(0)

_t0, _u0 = time.ticks_ms(), time.ticks_us()
def millis(): return time.ticks_diff(time.ticks_ms(), _t0) & 0xffffffff
_us = 0
def micros():
    global _u0, _us
    agora = time.ticks_us()
    _us = (_us + time.ticks_diff(agora, _u0)) & 0xffffffff
    _u0 = agora
    return _us
def delay(ms): time.sleep_ms(ms)
def delayMicroseconds(us): time.sleep_us(us)
def pulseIn(n, v, limite=1000000):
    t = machine.time_pulse_us(_pino(n), 1 if v else 0, limite)
    return t if t > 0 else 0
def attachInterrupt(n, f, m):
    _pino(n).irq(handler=lambda p: f(), trigger={1: Pin.IRQ_RISING | Pin.IRQ_FALLING, 2: Pin.IRQ_RISING, 3: Pin.IRQ_FALLING}[m])
def detachInterrupt(n): _pino(n).irq(handler=None)
def shiftOut(d, c, ordem, v):
    for i in range(8):
        digitalWrite(d, (v >> (i if ordem else 7 - i)) & 1)
        digitalWrite(c, 1); digitalWrite(c, 0)
def shiftIn(d, c, ordem):
    v = 0
    for i in range(8):
        digitalWrite(c, 1)
        v |= digitalRead(d) << (i if ordem else 7 - i)
        digitalWrite(c, 0)
    return v

# Contas com o arredondamento e os tamanhos do C.
def letras(b):
    b = bytes(b).split(b'\0')[0]
    try: return b.decode()
    except UnicodeError: return ''.join(chr(x) for x in b)
def divide(a, b):
    q = abs(a) // abs(b)
    return q if (a < 0) == (b < 0) else -q
def resto(a, b): return a - b * divide(a, b)
def i8(x): return ((x + 128) & 255) - 128
def i16(x): return ((x + 32768) & 65535) - 32768
def i32(x): return ((x + 0x80000000) & 0xffffffff) - 0x80000000
def i64(x): return ((x + (1 << 63)) & ((1 << 64) - 1)) - (1 << 63)
def mapa(x, a, b, c, d): return divide((x - a) * (d - c), b - a) + c
def arredonda(x): return int(x + 0.5) if x >= 0 else int(x - 0.5)
def limita(x, a, b): return a if x < a else b if x > b else x
def aleatorio(a, b=None):
    if b is None: a, b = 0, a
    return _r.randrange(a, b) if b > a else a
def randomSeed(s): _r.seed(s)
def poe(lista, i, v):
    lista[i] = v
    return v
_resto = ''
def strtok(s, fim):
    global _resto
    s = (_resto if s is None else s).lstrip(fim)
    n = 0
    while n < len(s) and s[n] not in fim: n += 1
    _resto = s[n + 1:]
    return s[:n] or None
def strstr(a, b):
    i = a.find(b)
    return a[i:] if i >= 0 else None
def poeCampo(o, n, v):
    setattr(o, n, v)
    return v
def poeLetra(s, i, c):
    s = s + '\0' * (i - len(s))
    return s[:i] + chr(c) + s[i + 1:] if c else s[:i]
def letra(s, i): return ord(s[i]) if 0 <= i < len(s) else 0
def compara(a, b): return (a > b) - (a < b)
def ache(s, t, de=0): return s.find(chr(t) if isinstance(t, int) else t, de)
def numero(s, real=False):
    s = s.strip(); n = 0
    while n < len(s) and (s[n].isdigit() or (n == 0 and s[n] in '+-') or (real and s[n] == '.' and '.' not in s[:n])): n += 1
    try: return float(s[:n]) if real else int(s[:n])
    except ValueError: return 0
def texto(x, d=None):
    if isinstance(x, float): return '%.*f' % (2 if d is None else d, x)
    if d is None or d == 10: return str(int(x))
    if x < 0: x &= 0xffffffff
    r = ''
    while True:
        r = '0123456789ABCDEF'[x % d] + r
        x //= d
        if not x: return r

class _Serial:
    def __init__(self):
        self._p = select.poll(); self._p.register(sys.stdin, select.POLLIN)
        self._b = b''; self._ms = 1000
    def begin(self, *a): pass
    end = flush = begin
    def setTimeout(self, ms): self._ms = ms
    def print(self, s): sys.stdout.write(s); return len(s)
    def println(self, s=''): sys.stdout.write(s + '\n'); return len(s) + 2
    def write(self, b): sys.stdout.buffer.write(bytes((b & 255,)) if isinstance(b, int) else b); return 1
    def _enche(self):
        while len(self._b) < 256 and self._p.poll(0):
            c = sys.stdin.buffer.read(1)
            self._b += b'\n' if c == b'\r' else c
    def available(self): self._enche(); return len(self._b)
    def peek(self): self._enche(); return self._b[0] if self._b else -1
    def read(self):
        c = self.peek()
        if c >= 0: self._b = self._b[1:]
        return c
    def _espera(self):
        t = time.ticks_ms()
        while not self.available():
            if time.ticks_diff(time.ticks_ms(), t) > self._ms: return -1
            time.sleep_ms(1)
        return self._b[0]
    def readStringUntil(self, fim=-1):
        r = ''
        while True:
            c = self._espera()
            if c < 0: return r
            self.read()
            if c == fim: return r
            r += chr(c)
    def readString(self): return self.readStringUntil()
    def _num(self, real):
        while True:
            c = self._espera()
            if c < 0: return 0
            if chr(c) in '-0123456789': break
            self.read()
        s = ''
        while True:
            c = self._espera()
            if c < 0 or not (chr(c) in '0123456789' or (c == 45 and not s) or (real and c == 46)): return numero(s, real)
            s += chr(c); self.read()
    def parseInt(self): return self._num(False)
    def parseFloat(self): return self._num(True)
Serial = _Serial()

class Servo:
    def __init__(self): self._n = None; self._a = 90; self._min = 544; self._max = 2400
    def attach(self, n, a=544, b=2400):
        self._n = n; self._min = a; self._max = b
        self._p = PWM(Pin(n), freq=50); self.write(self._a)
        return 1
    def detach(self):
        if self._n is not None: self._p.deinit(); self._n = None
    def attached(self): return self._n is not None
    def write(self, a):
        if a >= 200: return self.writeMicroseconds(a)
        self._a = max(0, min(180, a)); self._us(self._min + (self._max - self._min) * self._a // 180)
    def writeMicroseconds(self, u):
        self._a = max(0, min(180, (u - self._min) * 180 // (self._max - self._min))); self._us(u)
    def _us(self, u):
        if self._n is not None: self._p.duty_ns(int(u) * 1000)
    def read(self): return self._a
    def setPeriodHertz(self, hz): pass

class Adafruit_NeoPixel:
    def __init__(self, n, pino, tipo=0x52): self._n = n; self._p = pino; self._rgb = tipo & 255 == 6; self._c = [0] * n; self._b = 255; self._f = None
    def begin(self):
        import neopixel
        self._f = neopixel.NeoPixel(Pin(self._p, Pin.OUT), self._n)
    def show(self):
        if self._f is None: return
        b = self._b + 1
        for i in range(self._n):
            c = self._c[i]; r, g, a = (c >> 16 & 255) * b >> 8, (c >> 8 & 255) * b >> 8, (c & 255) * b >> 8
            self._f[i] = (g, r, a) if self._rgb else (r, g, a)
        self._f.write()
    def clear(self): self._c = [0] * self._n
    def setPixelColor(self, i, r, g=None, b=0):
        if 0 <= i < self._n: self._c[i] = r if g is None else self.Color(r, g, b)
    def getPixelColor(self, i): return self._c[i] if 0 <= i < self._n else 0
    def fill(self, c=0, de=0, n=0):
        for i in range(de, min(self._n, de + n) if n else self._n): self._c[i] = c
    def setBrightness(self, b): self._b = b & 255
    def getBrightness(self): return self._b
    def numPixels(self): return self._n
    def canShow(self): return True
    @staticmethod
    def Color(r, g, b): return (r & 255) << 16 | (g & 255) << 8 | b & 255
    @staticmethod
    def ColorHSV(h, s=255, v=255):
        h = ((h & 65535) * 1530 + 32768) // 65536
        if h < 510: r, g, b = (255, h, 0) if h < 255 else (510 - h, 255, 0)
        elif h < 1020: r, g, b = (0, 255, h - 510) if h < 765 else (0, 1020 - h, 255)
        elif h < 1530: r, g, b = (h - 1020, 0, 255) if h < 1275 else (255, 0, 1530 - h)
        else: r, g, b = 255, 0, 0
        v1 = 1 + v; s1 = 1 + s; s2 = 255 - s
        return ((r * s1 >> 8) + s2) * v1 >> 8 << 16 | ((g * s1 >> 8) + s2) * v1 >> 8 << 8 | ((b * s1 >> 8) + s2) * v1 >> 8
    @staticmethod
    def gamma8(x): return int((x / 255) ** 2.6 * 255 + 0.5)
    @staticmethod
    def gamma32(c): g = Adafruit_NeoPixel.gamma8; return g(c >> 16 & 255) << 16 | g(c >> 8 & 255) << 8 | g(c & 255)
    def rainbow(self, h=0, voltas=1, s=255, v=255, gama=True):
        for i in range(self._n):
            c = self.ColorHSV(h + i * voltas * 65536 // self._n, s, v)
            self._c[i] = self.gamma32(c) if gama else c
NEO_GRB, NEO_RGB, NEO_KHZ800, NEO_KHZ400 = 0x52, 6, 0, 256

class Stepper:
    def __init__(self, volta, *p):
        self._v = volta; self._p = p; self._k = 0; self._us = 0; self._t = time.ticks_us()
        self._f = {2: (1, 3, 2, 0), 4: (10, 6, 5, 9)}[len(p)]
        for n in p: pinMode(n, 1)
    def setSpeed(self, rpm): self._us = 60000000 // self._v // max(1, rpm)
    def step(self, n):
        d = 1 if n > 0 else -1; u = len(self._p) - 1
        for _ in range(abs(n)):
            while time.ticks_diff(time.ticks_us(), self._t) < self._us: pass
            self._t = time.ticks_us(); self._k = (self._k + d) % self._v; f = self._f[self._k % 4]
            for i, p in enumerate(self._p): digitalWrite(p, f >> (u - i) & 1)

# Timers do ESP32. A função roda logo depois do instante, quando o Python termina a linha em que está.
portMUX_INITIALIZER_UNLOCKED = 0
_livres = [1, 0] if CHIP == 'C3' else [3, 2, 1, 0]
class hw_timer_t:
    def __init__(self, hz): self.hz = hz; self.f = None; self.v = 0; self.de = True; self.n = _livres.pop(0); self.t = machine.Timer(self.n); self.on = False; self.z = time.ticks_us(); self.p = None
    def _arma(self):
        self.t.deinit()
        if self.on and self.v and self.p is None: self.t.init(mode=machine.Timer.PERIODIC if self.de else machine.Timer.ONE_SHOT, freq=self.hz / self.v, callback=self._chama)
    def _chama(self, t):
        if self.f: self.f()
def timerBegin(a, divisor=None, sobe=True): return hw_timer_t(a if divisor is None else 80000000 // divisor)
def timerAttachInterrupt(t, f): t.f = f
def timerDetachInterrupt(t): t.f = None
def timerAlarmWrite(t, v, de=True): t.v = v; t.de = de; t._arma()
def timerAlarmEnable(t): t.on = True; t._arma()
def timerAlarmDisable(t): t.on = False; t._arma()
def timerAlarm(t, v, de, n=0): t.v = v; t.de = de; t.on = True; t._arma()
def timerRead(t): return (time.ticks_diff(time.ticks_us(), t.z) if t.p is None else t.p) * t.hz // 1000000
def timerWrite(t, v): t.z = time.ticks_add(time.ticks_us(), -(v * 1000000 // t.hz)); t._arma()
def timerRestart(t): timerWrite(t, 0)
def timerStop(t): t.p = time.ticks_diff(time.ticks_us(), t.z); t._arma()
def timerStart(t):
    if t.p is not None: t.z = time.ticks_add(time.ticks_us(), -t.p); t.p = None; t._arma()
def timerEnd(t): t.t.deinit(); _livres.insert(0, t.n)

# Medidas do ESP. A memória é a do Python, menor que a de um programa em C.
import gc
def getFreeHeap(): gc.collect(); return gc.mem_free()
getMinFreeHeap = getMaxAllocHeap = getFreeHeap
def getHeapSize(): return gc.mem_free() + gc.mem_alloc()
def getCpuFreqMHz(): return machine.freq() // 1000000
def getFlashChipSize():
    import esp
    return esp.flash_size()

DHT11, DHT22, DHT21, AM2302 = 11, 22, 21, 22
class DHT:
    def __init__(self, n, tipo, *a): self._n = n; self._tipo = tipo; self._t = None; self._ok = False
    def begin(self, *a):
        import dht
        self._d = (dht.DHT11 if self._tipo == 11 else dht.DHT22)(Pin(self._n, Pin.IN, Pin.PULL_UP))
    def read(self, *a):
        agora = time.ticks_ms()
        if self._t is None or time.ticks_diff(agora, self._t) >= 2000:
            self._t = agora
            try: self._d.measure(); self._ok = True
            except OSError: self._ok = False
        return self._ok
    def readTemperature(self, f=False, *a):
        if not self.read(): return float('nan')
        t = float(self._d.temperature())
        return t * 1.8 + 32 if f else t
    def readHumidity(self, *a): return float(self._d.humidity()) if self.read() else float('nan')
    def computeHeatIndex(self, t, h, f=True):
        if not f: t = t * 1.8 + 32
        i = 0.5 * (t + 61 + (t - 68) * 1.2 + h * 0.094)
        if i > 79:
            i = -42.379 + 2.04901523 * t + 10.14333127 * h - 0.22475541 * t * h - 0.00683783 * t * t - 0.05481717 * h * h + 0.00122874 * t * t * h + 0.00085282 * t * h * h - 0.00000199 * t * t * h * h
            if h < 13 and 80 <= t <= 112: i -= (13 - h) * 0.25 * math.sqrt((17 - abs(t - 95)) * 0.05882)
            elif h > 85 and 80 <= t <= 87: i += (h - 85) * 0.1 * (87 - t) * 0.2
        return i if f else (i - 32) / 1.8

class Wire:
    _i = None; _sda = {'pico': 4, 'S3': 8, 'C3': 8}.get(CHIP, 21); _scl = {'pico': 5, 'S3': 9, 'C3': 9}.get(CHIP, 22)
    @staticmethod
    def begin(sda=None, scl=None, *a):
        if sda is not None and scl is not None: Wire._sda, Wire._scl, Wire._i = sda, scl, None
    @staticmethod
    def setClock(hz): pass
    @staticmethod
    def barra():
        if Wire._i is None: Wire._i = machine.I2C(0, sda=Pin(Wire._sda), scl=Pin(Wire._scl), freq=100000)
        return Wire._i
    @staticmethod
    def beginTransmission(e): Wire._end = e; Wire._vai = bytearray()
    @staticmethod
    def write(b, n=None):
        d = bytes((b & 255,)) if isinstance(b, int) else b.encode() if isinstance(b, str) else bytes(b if n is None else b[:n])
        Wire._vai += d
        return len(d)
    @staticmethod
    def endTransmission(para=True):
        try: Wire.barra().writeto(Wire._end, Wire._vai, bool(para)); return 0
        except OSError: return 2
    @staticmethod
    def requestFrom(e, n, para=True):
        try: Wire._vem = Wire.barra().readfrom(e, n, bool(para))
        except OSError: Wire._vem = b''
        return len(Wire._vem)
    @staticmethod
    def available(): return len(Wire._vem)
    @staticmethod
    def read():
        if not Wire._vem: return -1
        b = Wire._vem[0]; Wire._vem = Wire._vem[1:]
        return b
    _vem = b''; _vai = bytearray()

class _Lcd:
    def _manda(self, b, rs): self._meio(b >> 4, rs); self._meio(b & 15, rs)
    def _partida(self, cols, linhas):
        self._linhas = linhas; self._cols = cols; self._vis = 4
        time.sleep_ms(50)
        for b in (3, 3, 3, 2): self._meio(b, 0); time.sleep_ms(5)
        for b in (0x28 if linhas > 1 else 0x20, 0x0c, 0x06): self._manda(b, 0)
        self.clear()
    def clear(self): self._manda(1, 0); time.sleep_ms(2)
    def home(self): self._manda(2, 0); time.sleep_ms(2)
    def setCursor(self, c, l): self._manda(0x80 | (c + (0, 0x40, self._cols, 0x40 + self._cols)[min(l, self._linhas - 1)]), 0)
    def write(self, b): self._manda(b, 1) if isinstance(b, int) else self.print(b); return 1
    def print(self, s):
        for c in s: self._manda(0xdf if c == '°' else ord(c), 1)
        return len(s)
    println = print
    def createChar(self, n, d):
        self._manda(0x40 | (n & 7) << 3, 0)
        for x in d[:8]: self._manda(x, 1)
        self._manda(0x80, 0)
    def _ver(self, bit, on): self._vis = self._vis | bit if on else self._vis & ~bit; self._manda(8 | self._vis, 0)
    def display(self): self._ver(4, 1)
    def noDisplay(self): self._ver(4, 0)
    def cursor(self): self._ver(2, 1)
    def noCursor(self): self._ver(2, 0)
    def blink(self): self._ver(1, 1)
    def noBlink(self): self._ver(1, 0)
    def scrollDisplayLeft(self): self._manda(0x18, 0)
    def scrollDisplayRight(self): self._manda(0x1c, 0)

class LiquidCrystal_I2C(_Lcd):
    def __init__(self, end, cols, linhas, *a): self._end = end; self._cl = (cols, linhas); self._luz = 8
    def init(self, *a): Wire.barra(); self._partida(*self._cl)
    begin = init
    def _meio(self, n, rs):
        b = n << 4 | self._luz | rs
        Wire.barra().writeto(self._end, bytes((b | 4, b)))
    def _acende(self, x): self._luz = x; Wire.barra().writeto(self._end, bytes((x,)))
    def backlight(self): self._acende(8)
    def noBacklight(self): self._acende(0)
    def setBacklight(self, x): self._acende(8 if x else 0)

class LiquidCrystal(_Lcd):
    def __init__(self, rs, *p): self._rs = rs; self._e = p[-5]; self._d = p[-4:]
    def begin(self, cols, linhas=1, *a):
        for n in (self._rs, self._e) + tuple(self._d): pinMode(n, 1)
        self._partida(cols, linhas)
    def _meio(self, n, rs):
        digitalWrite(self._rs, rs)
        for i in range(4): digitalWrite(self._d[i], n >> i & 1)
        digitalWrite(self._e, 1); time.sleep_us(2); digitalWrite(self._e, 0); time.sleep_us(50)

class SPISettings:
    def __init__(self, hz=1000000, ordem=0, modo=0): self.hz = int(hz); self.lsb = ordem; self.modo = modo
SPI_MODE0, SPI_MODE1, SPI_MODE2, SPI_MODE3 = 0, 1, 2, 3
class _SPI:
    def __init__(self): self._s = None; self._c = SPISettings(); self._p = {'pico': (18, 16, 19), 'S3': (12, 13, 11), 'C3': (4, 5, 6)}.get(CHIP, (18, 19, 23))
    def begin(self, *p):
        if len(p) >= 3: self._p = p[:3]
        self._liga()
    def _liga(self):
        c = self._c; sck, miso, mosi = self._p
        self._s = machine.SPI({'pico': 0, 'S3': 1, 'C3': 1}.get(CHIP, 2), baudrate=c.hz, polarity=c.modo >> 1, phase=c.modo & 1, sck=Pin(sck), mosi=Pin(mosi), miso=Pin(miso))
    def beginTransaction(self, c):
        o = self._c
        if (c.hz, c.modo) != (o.hz, o.modo): self._c = c; self._liga()
        self._c = c
    def endTransaction(self): pass
    def end(self): self._s.deinit()
    def setFrequency(self, hz): self._c = SPISettings(hz, self._c.lsb, self._c.modo); self._liga()
    def setBitOrder(self, o): self._c.lsb = o
    def setDataMode(self, m): self._c = SPISettings(self._c.hz, self._c.lsb, m); self._liga()
    def transfer(self, x):
        b = bytearray(((_vira(x) if self._c.lsb else x) & 255,)); self._s.write_readinto(b, b)
        return _vira(b[0]) if self._c.lsb else b[0]
    def transfer16(self, x): a = self.transfer(x >> 8); return a << 8 | self.transfer(x)
def _vira(x): return sum((x >> i & 1) << (7 - i) for i in range(8))
SPI = _SPI()

# Wi-Fi do ESP32
import network, socket
WL_IDLE_STATUS, WL_NO_SSID_AVAIL, WL_CONNECTED, WL_CONNECT_FAILED, WL_CONNECTION_LOST, WL_DISCONNECTED = 0, 1, 3, 4, 5, 6
WIFI_STA, HTTP_ANY, HTTP_GET, HTTP_POST, HTTP_PUT, HTTP_DELETE = 1, 0, 1, 2, 3, 4
_METODOS = {'GET': 1, 'POST': 2, 'PUT': 3, 'DELETE': 4}
class _WiFi:
    def __init__(self): self._w = network.WLAN(network.STA_IF); self._r = []
    def mode(self, m): self._w.active(True)
    def begin(self, ssid, senha='', *a):
        self._w.active(True)
        if self._w.isconnected(): self._w.disconnect()
        if senha: self._w.connect(ssid, senha)
        else: self._w.connect(ssid)
        return self.status()
    def status(self): return WL_CONNECTED if self._w.isconnected() else WL_DISCONNECTED
    def isConnected(self): return self._w.isconnected()
    def waitForConnectResult(self, ms=60000):
        t = time.ticks_ms()
        while not self._w.isconnected() and time.ticks_diff(time.ticks_ms(), t) < ms: time.sleep_ms(50)
        return self.status()
    def disconnect(self, *a): self._w.disconnect(); return True
    def reconnect(self): return True
    def setSleep(self, *a): return True
    setAutoReconnect = setHostname = setSleep
    def localIP(self): return self._w.ifconfig()[0]
    def subnetMask(self): return self._w.ifconfig()[1]
    def gatewayIP(self): return self._w.ifconfig()[2]
    def dnsIP(self): return self._w.ifconfig()[3]
    def macAddress(self): return ':'.join('%02X' % b for b in self._w.config('mac'))
    def scanNetworks(self, *a): self._w.active(True); self._r = self._w.scan(); return len(self._r)
    def SSID(self, i=None): return self._w.config('ssid') if i is None else self._r[i][0].decode()
    def RSSI(self, i=None): return self._w.status('rssi') if i is None else self._r[i][3]
WiFi = _WiFi()

def _seguro(): # cifra, mas não confere o certificado, nem com setCACert
    import ssl
    c = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT); c.verify_mode = ssl.CERT_NONE; return c
class WiFiClient(_Serial):
    _ok = False
    def __init__(self, s=None):
        self._s = s; self._b = b''; self._ms = 1000; self._fim = s is None
        if s: s.setblocking(False)
    def __bool__(self): return self.connected()
    def _enche(self):
        if self._fim or len(self._b) > 1024: return
        try: d = self._s.read(512) if self._ok else self._s.recv(512) # o soquete com ssl não tem recv
        except OSError as e:
            if e.errno != 11: self._fim = True
            return
        if d is None: return
        if d: self._b += d
        else: self._fim = True
    def connect(self, host, porta):
        self.__init__()
        if (porta in (443, 8883)) != self._ok: return 0 # essas portas só atendem quem usa WiFiClientSecure
        s = socket.socket()
        try:
            s.connect(socket.getaddrinfo(host, porta)[0][-1])
            if self._ok: s = _seguro().wrap_socket(s, server_hostname=host)
        except OSError: s.close(); return 0
        self.__init__(s); return 1
    def connected(self): self._enche(); return self._s is not None and (not self._fim or len(self._b) > 0)
    def _manda(self, d):
        if self._s is None: return 0
        try: self._s.setblocking(True); (self._s.write if self._ok else self._s.sendall)(d); self._s.setblocking(False)
        except OSError: self._fim = True; return 0
        return len(d)
    def print(self, s): return self._manda(s.encode())
    def println(self, s=''): return self._manda((s + '\r\n').encode())
    def write(self, b): return self._manda(bytes((b & 255,)) if isinstance(b, int) else b)
    def flush(self): pass
    def stop(self):
        if self._s: self._s.close()
        self._s = None; self._fim = True

class WiFiClientSecure(WiFiClient): # sem setInsecure nem certificado, a conexão falha, como na placa
    def setInsecure(self, *a): self._ok = True
    setCACert = setInsecure
    def setCertificate(self, *a): pass
    setPrivateKey = setHandshakeTimeout = setCertificate

class WiFiServer:
    def __init__(self, porta=80, *a): self._porta = porta; self._l = None
    def begin(self, *a):
        self._l = socket.socket(); self._l.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        self._l.bind(('', self._porta)); self._l.listen(4); self._l.settimeout(0.01) # esperar aqui deixa o chip descansar entre um pedido e outro
    def available(self):
        try: return WiFiClient(self._l.accept()[0])
        except (OSError, AttributeError): return WiFiClient()
    accept = available
    def setNoDelay(self, x): pass
    def close(self): self._l.close(); self._l = None
    stop = end = close

def _decifra(s):
    p = s.replace('+', ' ').split('%'); r = p[0].encode()
    for k in p[1:]:
        try: r += bytes((int(k[:2], 16),)) + k[2:].encode()
        except ValueError: r += b'%' + k.encode()
    return r.decode()
class WebServer(WiFiServer):
    def __init__(self, porta=80, *a): super().__init__(porta); self._r = []; self._nada = None; self._c = None; self._cab = ''
    def on(self, caminho, m, f=None): self._r.append((caminho, m if f else 0, f or m))
    def onNotFound(self, f): self._nada = f
    def enableCORS(self, *a): pass
    def handleClient(self):
        c = self.available()
        if c._s is None: return
        c._ms = 3000; self._c = c; self._cab = ''; self._args = []; self._h = {}
        linha = c.readStringUntil(10).split(' ')
        while len(linha) > 1:
            l = c.readStringUntil(10).strip()
            if not l: break
            k = l.find(':'); self._h[l[:k].lower()] = l[k + 1:].strip()
        if len(linha) > 1:
            self._m = _METODOS.get(linha[0], 0); u = linha[1].split('?', 1); self._u = _decifra(u[0]); n = int(self._h.get('content-length', 0)); d = b''
            while len(d) < n and c._espera() >= 0: k = n - len(d); d += c._b[:k]; c._b = c._b[k:]
            q = u[1:]
            if n:
                if 'urlencoded' in self._h.get('content-type', ''): q.append(d.decode())
                else: self._args.append(('plain', d.decode()))
            for k in '&'.join(q).split('&'):
                if k: k = k.split('=', 1); self._args.append((_decifra(k[0]), _decifra(k[1]) if len(k) > 1 else ''))
            for p, m, f in self._r:
                if p == self._u and m in (0, self._m): f(); break
            else:
                if self._nada: self._nada()
                else: self.send(404, 'text/plain', 'Not found: ' + self._u)
        c.stop()
    def sendHeader(self, k, v, *a): self._cab += k + ': ' + v + '\r\n'
    def send(self, codigo, tipo='text/plain', corpo=''):
        b = corpo.encode(); c = self._c
        c._manda(('HTTP/1.1 %d %s\r\nContent-Type: %s\r\nContent-Length: %d\r\nConnection: close\r\n%s\r\n' % (codigo, {200: 'OK', 302: 'Found', 303: 'See Other', 404: 'Not Found'}.get(codigo, ''), tipo or 'text/html', len(b), self._cab)).encode())
        c._manda(b); self._cab = ''
    send_P = send
    def uri(self): return self._u
    def method(self): return self._m
    def args(self): return len(self._args)
    def hasArg(self, n): return any(k == n for k, _ in self._args)
    def arg(self, n):
        if isinstance(n, int): return self._args[n][1]
        for k, v in self._args:
            if k == n: return v
        return ''
    def argName(self, i): return self._args[i][0]

class HTTPClient:
    def __init__(self): self._h = {}; self._t = ''; self._ms = 5000
    def begin(self, *a):
        self._u, c = (a[1], a[0]) if len(a) > 1 and isinstance(a[0], WiFiClient) else (a[0], None); self._h = {}
        self._ok = c is None or c._ok == self._u.startswith('https'); return True
    def addHeader(self, k, v): self._h[k] = v
    def setTimeout(self, ms): self._ms = ms
    def _pede(self, m, d=None):
        if not self._ok: self._t = ''; return -1
        import requests
        try: r = requests.request(m, self._u, data=d.encode() if d is not None else None, headers=self._h, timeout=self._ms / 1000)
        except (OSError, ValueError): self._t = ''; return -1
        self._t = r.text; c = r.status_code; r.close()
        return c
    def GET(self): return self._pede('GET')
    def POST(self, d): return self._pede('POST', d)
    def PUT(self, d): return self._pede('PUT', d)
    def getString(self): return self._t
    def getSize(self): return len(self._t)
    def errorToString(self, c): return 'connection refused' if c < 0 else ''
    def end(self): pass

# MQTT
class PubSubClient:
    def __init__(self, *a):
        self._m = None; self._cb = None; self._e = -1; self._tam = 256; self._k = 15; self._c = None; self._h = ''; self._p = 1883
        if a and isinstance(a[0], str): self._h, self._p = a[:2]; a = a[2:]
        for x in a:
            if isinstance(x, WiFiClient): self._c = x
            else: self._cb = x
    def setServer(self, h, p): self._h = h; self._p = p
    def setClient(self, c): self._c = c
    def setCallback(self, f): self._cb = f
    def setBufferSize(self, n): self._tam = n; return True
    def getBufferSize(self): return self._tam
    def setKeepAlive(self, s): self._k = s
    def setSocketTimeout(self, s): pass
    def state(self): return self._e
    def connected(self): return self._m is not None
    def _caiu(self, e): self._m = None; self._e = e; return False
    def connect(self, nome, *a):
        from umqtt.simple import MQTTClient, MQTTException
        u = s = None
        if len(a) in (2, 6, 7): u, s = a[:2]; a = a[2:]
        if self._c is None or self._c._ok != (self._p == 8883): return self._caiu(-2)
        m = MQTTClient(nome.encode(), self._h, self._p, u.encode() if u else None, (s or '').encode(), self._k, ssl=_seguro() if self._c._ok else None); m.set_callback(self._chegou)
        if a: m.set_last_will(a[0].encode(), a[3].encode(), bool(a[2]), a[1])
        try: m.connect()
        except MQTTException as e: return self._caiu(e.args[0])
        except OSError: return self._caiu(-2)
        self._m = m; self._e = 0; return True
    def disconnect(self):
        if self._m: self._m.disconnect()
        self._caiu(-1)
    def _chegou(self, t, b):
        if self._cb and len(t) + len(b) + 7 <= self._tam: self._cb(t.decode(), bytearray(b + b'\0'), len(b))
    def _faz(self, f, *a):
        if not self._m: return False
        try: self._m.sock.setblocking(True); f(*a); return True
        except OSError: return self._caiu(-3)
    def loop(self): return self._m is not None and self._faz(self._m.check_msg)
    def publish(self, t, d, *a):
        t = t.encode(); d = d.encode() if isinstance(d, str) else bytes(d)
        if a and not isinstance(a[0], bool): d = d[:a[0]]; a = a[1:]
        return self._m is not None and len(t) + len(d) + 7 <= self._tam and self._faz(self._m.publish, t, d, bool(a and a[0])) # maior que isso, a biblioteca não envia
    def subscribe(self, t, q=0): return self._m is not None and self._faz(self._m.subscribe, t.encode(), q)
    def unsubscribe(self, t): return self._faz(self._larga, t.encode())
    def _larga(self, t):
        m = self._m; m.pid += 1; m.sock.write(bytes((0xa2, len(t) + 4, m.pid >> 8 & 255, m.pid & 255, 0, len(t))) + t) # o tópico cabe em 123 letras
        while m.wait_msg() != 0xb0: pass
        m.sock.read(3)
`;
