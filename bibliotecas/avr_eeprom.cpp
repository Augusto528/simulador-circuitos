// Funções de avr/eeprom.h, escritas para este app: a biblioteca do ATmega328P que as traz não vem no compilador embutido.
#ifndef CORPO_avr_eeprom
#define CORPO_avr_eeprom
#include <avr/interrupt.h>
extern "C" {
__attribute__((weak)) uint8_t eeprom_read_byte(const uint8_t *p) {
  while (EECR & _BV(EEPE)) {}
  EEAR = (uint16_t)p;
  EECR |= _BV(EERE);
  return EEDR;
}
__attribute__((weak)) void eeprom_write_byte(uint8_t *p, uint8_t v) {
  while (EECR & _BV(EEPE)) {}
  EEAR = (uint16_t)p;
  EEDR = v;
  uint8_t s = SREG;
  cli();
  EECR |= _BV(EEMPE);
  EECR |= _BV(EEPE);
  SREG = s;
}
__attribute__((weak)) void eeprom_update_byte(uint8_t *p, uint8_t v) { if (eeprom_read_byte(p) != v) eeprom_write_byte(p, v); }
__attribute__((weak)) void eeprom_read_block(void *d, const void *o, size_t n) { for (size_t i = 0; i < n; i++) ((uint8_t *)d)[i] = eeprom_read_byte((const uint8_t *)o + i); }
__attribute__((weak)) void eeprom_write_block(const void *o, void *d, size_t n) { for (size_t i = 0; i < n; i++) eeprom_write_byte((uint8_t *)d + i, ((const uint8_t *)o)[i]); }
__attribute__((weak)) void eeprom_update_block(const void *o, void *d, size_t n) { for (size_t i = 0; i < n; i++) eeprom_update_byte((uint8_t *)d + i, ((const uint8_t *)o)[i]); }
#define EEPROM_TIPO(nome, tipo) \
  __attribute__((weak)) tipo eeprom_read_##nome(const tipo *p) { tipo v; eeprom_read_block(&v, p, sizeof v); return v; } \
  __attribute__((weak)) void eeprom_write_##nome(tipo *p, tipo v) { eeprom_write_block(&v, p, sizeof v); } \
  __attribute__((weak)) void eeprom_update_##nome(tipo *p, tipo v) { eeprom_update_block(&v, p, sizeof v); }
EEPROM_TIPO(word, uint16_t)
EEPROM_TIPO(dword, uint32_t)
EEPROM_TIPO(float, float)
#undef EEPROM_TIPO
}
#endif
