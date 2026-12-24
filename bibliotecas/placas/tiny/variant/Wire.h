// Wire do ATtiny85, escrito para este app: I2C pino a pino como mestre, com SDA em PB0 e SCL em PB2, uns 60 kHz.
#ifndef TwoWire_h
#define TwoWire_h
#include <Arduino.h>
#include <util/delay.h>
#define BUFFER_LENGTH 32

class TwoWire : public Stream {
 public:
  void begin() { _solta(_BV(0)); _solta(_BV(2)); _n = _p = 0; }
  void end() {}
  void setClock(uint32_t) {}
  void beginTransmission(uint8_t e) { _end = e; _n = _p = 0; _cheio = false; }
  size_t write(uint8_t b) { if (_n >= BUFFER_LENGTH) { _cheio = true; return 0; } _buf[_n++] = b; return 1; }
  size_t write(const uint8_t *b, size_t n) { size_t k = 0; while (k < n && write(b[k])) k++; return k; }
  size_t write(int b) { return write((uint8_t)b); }
  size_t write(unsigned int b) { return write((uint8_t)b); }
  using Print::write;
  // 0 certo, 1 dados demais, 2 endereço sem resposta, 3 dado sem resposta.
  uint8_t endTransmission(uint8_t fim = true) {
    uint8_t r = _cheio ? 1 : 0;
    if (!r) {
      _inicio();
      if (!_envia(_end << 1)) r = 2;
      for (uint8_t i = 0; !r && i < _n; i++) if (!_envia(_buf[i])) r = 3;
      if (fim || r) _para();
    }
    _n = _p = 0;
    return r;
  }
  uint8_t requestFrom(uint8_t e, uint8_t n, uint8_t fim = true) {
    if (n > BUFFER_LENGTH) n = BUFFER_LENGTH;
    _n = _p = 0;
    _inicio();
    if (_envia((e << 1) | 1)) while (_n < n) { _buf[_n] = _recebe(_n + 1 < n); _n++; }
    if (fim || !_n) _para();
    return _n;
  }
  uint8_t requestFrom(int e, int n) { return requestFrom((uint8_t)e, (uint8_t)n); }
  int available() { return _n - _p; }
  int read() { return _p < _n ? _buf[_p++] : -1; }
  int peek() { return _p < _n ? _buf[_p] : -1; }
  void flush() {}

 private:
  uint8_t _buf[BUFFER_LENGTH], _end, _n, _p;
  bool _cheio;
  static void _solta(uint8_t m) { DDRB &= ~m; PORTB |= m; }
  static void _baixa(uint8_t m) { PORTB &= ~m; DDRB |= m; }
  static void _meio() { _delay_us(5); }
  void _inicio() { _solta(_BV(0)); _meio(); _solta(_BV(2)); _meio(); _baixa(_BV(0)); _meio(); _baixa(_BV(2)); _meio(); }
  void _para() { _baixa(_BV(0)); _meio(); _solta(_BV(2)); _meio(); _solta(_BV(0)); _meio(); }
  bool _bit(bool b) {
    if (b) _solta(_BV(0)); else _baixa(_BV(0));
    _meio(); _solta(_BV(2)); _meio();
    b = PINB & _BV(0);
    _baixa(_BV(2));
    return b;
  }
  bool _envia(uint8_t b) { for (uint8_t i = 0; i < 8; i++, b <<= 1) _bit(b & 0x80); return !_bit(true); }
  uint8_t _recebe(bool mais) { uint8_t b = 0; for (uint8_t i = 0; i < 8; i++) b = (b << 1) | _bit(true); _bit(!mais); return b; }
};
__attribute__((weak)) TwoWire Wire;
#endif
