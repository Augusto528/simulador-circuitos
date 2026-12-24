#!/bin/bash
# Compila o núcleo do Arduino e as bibliotecas para o Mega 2560 e o ATtiny85, nas mesmas versões que o pacote do compilador traz para o Uno.
# Só é preciso repetir se alguma versão mudar: o resultado fica em bibliotecas/placas. Pede gcc-avr 7.3.0 e avr-libc 2.0.0 (Ubuntu).
set -e
cd "$(dirname "$0")/.."
S=${1:-$(mktemp -d)}; P=$PWD/bibliotecas/placas; G=$(dirname "$(avr-gcc -print-libgcc-file-name)"); L=/usr/lib/avr
baixar() { [ -d "$S/$3" ] || git clone -q --depth 1 -b "$2" "https://github.com/$1" "$S/$3"; }
baixar arduino/ArduinoCore-avr 1.8.7 core
baixar adafruit/Adafruit-BMP085-Library 1.2.4 Adafruit_BMP085_Library
baixar adafruit/Adafruit_BusIO 1.17.4 Adafruit_BusIO
baixar adafruit/DHT-sensor-library 1.4.7 DHT_sensor_library
baixar firmata/arduino 2.5.9 Firmata
baixar adafruit/Adafruit-GFX-Library 1.12.6 Adafruit_GFX_Library
baixar adafruit/Adafruit_SSD1306 2.5.16 Adafruit_SSD1306
baixar arduino-libraries/Servo 1.3.0 Servo
baixar pololu/vl53l0x-arduino 1.3.1 VL53L0X
baixar adafruit/Adafruit_Sensor 1.1.15 Adafruit_Unified_Sensor

C=$S/core/cores/arduino W=$S/core/libraries
placa() { # pasta mcu clock definição variante arquivo...
  local d=$P/$1 mcu=$2 hz=$3 def=$4 var=$5 o b; shift 5
  rm -rf "$d/objects" "$d/libs"; mkdir -p "$d/objects" "$d/libs"
  local F="-mmcu=$mcu -DF_CPU=${hz}L -DARDUINO=10819 -D$def -DARDUINO_ARCH_AVR -Os -ffunction-sections -fdata-sections -w -I$C -I$var -I$W/Wire/src -I$W/Wire/src/utility -I$W/SPI/src -I$S/Servo/src"
  for b in Adafruit_BMP085_Library Adafruit_BusIO DHT_sensor_library Firmata Adafruit_GFX_Library Adafruit_SSD1306 VL53L0X Adafruit_Unified_Sensor; do F="$F -I$S/$b"; done
  for f; do
    o=$d/objects/${f%%=*}.o
    case $f in
      *.cpp) avr-g++ $F -std=gnu++11 -fpermissive -fno-exceptions -fno-threadsafe-statics -c "${f#*=}" -o "$o" ;;
      *) avr-gcc $F -c "${f#*=}" -o "$o" ;;
    esac
    avr-objcopy --strip-debug "$o"
  done
  local m; m=$(avr-gcc -mmcu=$mcu -print-multi-directory)
  cp "$L/lib/$m/crt$mcu.o" "$L/lib/$m/libc.a" "$L/lib/$m/libm.a" "$G/$m/libgcc.a" "$d/libs/"
  mkdir -p "$d/ldscripts"; cp "$L/lib/ldscripts/$m.xn" "$d/ldscripts/"
  avr-objcopy --strip-debug "$d/libs/libgcc.a"
}
nucleo=(); for f in Print.cpp Stream.cpp WMath.cpp WString.cpp abi.cpp hooks.c main.cpp new.cpp wiring.c wiring_analog.c wiring_digital.c wiring_pulse.c wiring_pulse.S wiring_shift.c; do
  n=${f%.*}; [ $f = wiring_pulse.S ] && n=wiring_pulse_asm; nucleo+=("core_$n=$C/$f"); done
placa mega atmega2560 16000000 ARDUINO_AVR_MEGA2560 "$S/core/variants/mega" "${nucleo[@]}" \
  core_HardwareSerial=$C/HardwareSerial.cpp core_HardwareSerial0=$C/HardwareSerial0.cpp core_HardwareSerial1=$C/HardwareSerial1.cpp core_HardwareSerial2=$C/HardwareSerial2.cpp core_HardwareSerial3=$C/HardwareSerial3.cpp core_Tone=$C/Tone.cpp \
  lib_BMP085=$S/Adafruit_BMP085_Library/Adafruit_BMP085.cpp lib_BusIO_Register=$S/Adafruit_BusIO/Adafruit_BusIO_Register.cpp lib_I2CDevice=$S/Adafruit_BusIO/Adafruit_I2CDevice.cpp lib_SPIDevice=$S/Adafruit_BusIO/Adafruit_SPIDevice.cpp \
  lib_DHT=$S/DHT_sensor_library/DHT.cpp lib_Firmata=$S/Firmata/Firmata.cpp lib_FirmataMarshaller=$S/Firmata/FirmataMarshaller.cpp lib_FirmataParser=$S/Firmata/FirmataParser.cpp \
  lib_SPI=$W/SPI/src/SPI.cpp lib_Servo=$S/Servo/src/avr/Servo.cpp lib_Wire=$W/Wire/src/Wire.cpp lib_twi=$W/Wire/src/utility/twi.c \
  lib_GFX=$S/Adafruit_GFX_Library/Adafruit_GFX.cpp lib_SSD1306=$S/Adafruit_SSD1306/Adafruit_SSD1306.cpp lib_VL53L0X=$S/VL53L0X/VL53L0X.cpp
placa tiny attiny85 8000000 ARDUINO_AVR_ATTINYX5 "$P/tiny/variant" "${nucleo[@]}" core_tom=$P/tiny/tom.cpp lib_DHT=$S/DHT_sensor_library/DHT.cpp
mkdir -p "$P/mega/variant" "$P/mega/avr" "$P/tiny/avr"
cp "$S/core/variants/mega/pins_arduino.h" "$P/mega/variant/"; cp "$L/include/avr/iom2560.h" "$P/mega/avr/"; cp "$L/include/avr/iotn85.h" "$L/include/avr/iotnx5.h" "$P/tiny/avr/"
du -sh "$P"/*
