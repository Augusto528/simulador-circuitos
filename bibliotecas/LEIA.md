Bibliotecas de Arduino que o compilador embutido não traz. `scripts/copiar-compilador.mjs` junta cada `.cpp` ao seu `.h`.

| Arquivo | Origem | Licença |
|---|---|---|
| `LiquidCrystal.*` | github.com/arduino-libraries/LiquidCrystal, 1.0.7 | LGPL 2.1 |
| `Keypad.*`, `Key.*` | github.com/Chris--A/Keypad, 3.1.1 | LGPL 2.1 |
| `EEPROM.h` | github.com/arduino/ArduinoCore-avr, 1.8.6 | LGPL 2.1 |
| `LiquidCrystal_I2C.h`, `avr_eeprom.cpp`, `interrupcoes.h` | escritas para este app | a do app |

`placas/` traz, já compilados por `scripts/compilar-placas.sh`, o núcleo do Arduino (1.8.7, LGPL 2.1) e as bibliotecas do Mega 2560 e do ATtiny85, nas mesmas versões do Uno, mais `libc`, `libm` e os cabeçalhos da avr-libc 2.0.0 (BSD) e a `libgcc` do GCC 7.3.0 (GPL 3 com exceção de biblioteca). `mega/variant/pins_arduino.h` é do ArduinoCore-avr e `tiny/variant/pins_arduino.h` de github.com/damellis/attiny, os dois LGPL 2.1. `tiny/tom.cpp` e `tiny/variant/Wire.h` foram escritos para este app.
