// attachInterrupt do Uno, escrito para este app: o compilador embutido não o traz. Entra só no sketch que o usa, para não brigar com ISR(INT0_vect).
#ifndef interrupcoes_h
#define interrupcoes_h
#include <Arduino.h>
static void (*volatile _int0)(void) = 0;
static void (*volatile _int1)(void) = 0;
ISR(INT0_vect) { if (_int0) _int0(); }
ISR(INT1_vect) { if (_int1) _int1(); }
void attachInterrupt(uint8_t n, void (*f)(void), int modo) {
  if (n == 0) { _int0 = f; EICRA = (EICRA & ~3) | modo; EIMSK |= 1; }
  else if (n == 1) { _int1 = f; EICRA = (EICRA & ~12) | (modo << 2); EIMSK |= 2; }
}
void detachInterrupt(uint8_t n) { if (n < 2) EIMSK &= ~(1 << n); }
#endif
