// LCD de caracteres por I2C (PCF8574). Escrita do zero para o simulador, com os nomes usados pelas bibliotecas LiquidCrystal_I2C mais comuns.
#ifndef LiquidCrystal_I2C_h
#define LiquidCrystal_I2C_h
#include <Arduino.h>
#include <Wire.h>

class LiquidCrystal_I2C : public Print {
 public:
  LiquidCrystal_I2C(uint8_t endereco, uint8_t colunas, uint8_t linhas) : _end(endereco), _col(colunas), _lin(linhas) {}
  void init() {
    Wire.begin();
    delay(50);
    _envia(0);
    delay(5);
    for (uint8_t i = 0; i < 3; i++) { _nibble(0x30, 0); delay(5); }
    _nibble(0x20, 0);
    command(_lin > 1 ? 0x28 : 0x20);
    display();
    clear();
    leftToRight();
    home();
  }
  void begin(uint8_t = 0, uint8_t = 0, uint8_t = 0) { init(); }
  void clear() { command(0x01); delay(2); }
  void home() { command(0x02); delay(2); }
  void setCursor(uint8_t c, uint8_t l) {
    static const uint8_t inicio[] = {0x00, 0x40, 0x14, 0x54};
    if (l >= _lin) l = _lin - 1;
    command(0x80 | (c + (_col == 16 && l > 1 ? inicio[l] - 4 : inicio[l & 3])));
  }
  void noDisplay() { _controle &= ~4; command(0x08 | _controle); }
  void display() { _controle |= 4; command(0x08 | _controle); }
  void noCursor() { _controle &= ~2; command(0x08 | _controle); }
  void cursor() { _controle |= 2; command(0x08 | _controle); }
  void noBlink() { _controle &= ~1; command(0x08 | _controle); }
  void blink() { _controle |= 1; command(0x08 | _controle); }
  void cursor_on() { cursor(); }
  void cursor_off() { noCursor(); }
  void blink_on() { blink(); }
  void blink_off() { noBlink(); }
  void scrollDisplayLeft() { command(0x18); }
  void scrollDisplayRight() { command(0x1C); }
  void leftToRight() { _modo |= 2; command(0x04 | _modo); }
  void rightToLeft() { _modo &= ~2; command(0x04 | _modo); }
  void autoscroll() { _modo |= 1; command(0x04 | _modo); }
  void noAutoscroll() { _modo &= ~1; command(0x04 | _modo); }
  void backlight() { _luz = 8; _envia(0); }
  void noBacklight() { _luz = 0; _envia(0); }
  void setBacklight(uint8_t liga) { if (liga) backlight(); else noBacklight(); }
  void createChar(uint8_t n, uint8_t mapa[]) { command(0x40 | ((n & 7) << 3)); for (uint8_t i = 0; i < 8; i++) write(mapa[i]); }
  void createChar(uint8_t n, const char *mapa) { command(0x40 | ((n & 7) << 3)); for (uint8_t i = 0; i < 8; i++) write(pgm_read_byte(mapa++)); }
  void command(uint8_t b) { _byte(b, 0); }
  virtual size_t write(uint8_t b) { _byte(b, 1); return 1; }
  using Print::write;

 private:
  uint8_t _end, _col, _lin, _luz = 8, _controle = 0, _modo = 2;
  void _envia(uint8_t b) { Wire.beginTransmission(_end); Wire.write(b | _luz); Wire.endTransmission(); }
  void _nibble(uint8_t alto, uint8_t rs) { _envia(alto | rs | 4); delayMicroseconds(1); _envia(alto | rs); delayMicroseconds(50); }
  void _byte(uint8_t b, uint8_t rs) { _nibble(b & 0xF0, rs); _nibble(b << 4, rs); }
};
#endif
