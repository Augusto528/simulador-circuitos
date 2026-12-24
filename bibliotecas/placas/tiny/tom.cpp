// tone() e noTone() do ATtiny85, escritos para este app: a do Arduino não tem um timer livre neste chip. Usa o Timer 1, então o PWM do PB4 para enquanto toca.
#include <Arduino.h>
static volatile uint8_t *porta, bit_;
static volatile long trocas;
ISR(TIMER1_COMPA_vect) {
  if (!trocas) { TIMSK &= ~_BV(OCIE1A); *porta &= ~bit_; return; }
  *porta ^= bit_;
  if (trocas > 0) trocas--;
}
void tone(uint8_t pino, unsigned int f, unsigned long ms) {
  if (!f) return;
  uint8_t s = 1;
  unsigned long n = F_CPU / 2 / f;
  while (n > 256 && s < 15) { n = (n + 1) >> 1; s++; }
  if (n > 256) n = 256;
  if (!n) n = 1;
  pinMode(pino, OUTPUT);
  TIMSK &= ~_BV(OCIE1A);
  porta = portOutputRegister(digitalPinToPort(pino)); bit_ = digitalPinToBitMask(pino);
  trocas = ms ? 2 * (long)f * (long)ms / 1000 : -1;
  GTCCR &= ~_BV(PWM1B);
  TCCR1 = _BV(CTC1) | s; OCR1C = n - 1; OCR1A = n - 1; TCNT1 = 0;
  TIMSK |= _BV(OCIE1A);
}
void noTone(uint8_t pino) {
  TIMSK &= ~_BV(OCIE1A);
  digitalWrite(pino, LOW);
  GTCCR |= _BV(PWM1B); TCCR1 = _BV(CS11) | _BV(CS10); OCR1C = 255;
}
