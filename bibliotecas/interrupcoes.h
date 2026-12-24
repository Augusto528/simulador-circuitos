// attachInterrupt do Uno, do Mega e do ATtiny85, escrito para este app: o compilador embutido não o traz. Entra só no sketch que o usa, para não brigar com ISR(INT0_vect).
#ifndef interrupcoes_h
#define interrupcoes_h
#include <Arduino.h>
#define _INTERRUPCAO(n) static void (*volatile _int##n)(void) = 0; ISR(INT##n##_vect) { if (_int##n) _int##n(); }
_INTERRUPCAO(0)
#if defined(__AVR_ATtiny85__)
void attachInterrupt(uint8_t n, void (*f)(void), int modo) { if (n == 0) { _int0 = f; MCUCR = (MCUCR & ~3) | modo; GIMSK |= _BV(INT0); } }
void detachInterrupt(uint8_t n) { if (n == 0) GIMSK &= ~_BV(INT0); }
#else
_INTERRUPCAO(1)
#if defined(__AVR_ATmega2560__)
_INTERRUPCAO(2) _INTERRUPCAO(3) _INTERRUPCAO(4) _INTERRUPCAO(5)
// No Mega o número do Arduino não é o do chip: 0 e 1 (pinos 2 e 3) são INT4 e INT5; 2 a 5 (pinos 21 a 18) são INT0 a INT3.
static uint8_t _intDe(uint8_t n) { return n < 2 ? n + 4 : n - 2; }
#define _INT_TOTAL 6
#else
static uint8_t _intDe(uint8_t n) { return n; }
#define _INT_TOTAL 2
#endif
void attachInterrupt(uint8_t n, void (*f)(void), int modo) {
  if (n >= _INT_TOTAL) return;
  n = _intDe(n);
  switch (n) {
    case 0: _int0 = f; break;
    case 1: _int1 = f; break;
#if defined(__AVR_ATmega2560__)
    case 2: _int2 = f; break;
    case 3: _int3 = f; break;
    case 4: _int4 = f; break;
    case 5: _int5 = f; break;
#endif
  }
#if defined(EICRB)
  if (n > 3) EICRB = (EICRB & ~(3 << 2 * (n - 4))) | (modo << 2 * (n - 4)); else
#endif
  EICRA = (EICRA & ~(3 << 2 * n)) | (modo << 2 * n);
  EIMSK |= _BV(n);
}
void detachInterrupt(uint8_t n) { if (n < _INT_TOTAL) EIMSK &= ~_BV(_intDe(n)); }
#endif
#endif
