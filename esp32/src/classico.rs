//! ESP32 clássico: dois núcleos Xtensa a 240 MHz.
use esp32::bus::SocBus;
use esp_soc::SocBus as _;
pub use esp32::{machine as nova, Machine};

/// Função da matriz de GPIO que entrega a saída ao registrador GPIO_OUT.
pub const SAIDA: u32 = 0x100;
pub fn matriz(bus: &SocBus) -> &esp_periph::Gpio { &bus.periph.gpio.gpio }
pub fn i2c(bus: &mut SocBus) -> impl Iterator<Item = &mut esp_periph::i2c::I2c<16>> { bus.periph.i2c.iter_mut() }
pub fn dac(bus: &SocBus) -> Vec<(u8, u32)> { bus.periph.adc.dac_outputs() }

/// Pinos cujos resistores internos ficam no RTC_IO, que o emulador não olha: GPIO, registrador e bit do pull-up; o pull-down é o seguinte.
/// ESP-IDF v5.5.1, components/soc/esp32/register/soc/rtc_io_reg.h e rtc_io_periph.c.
const RTC: [(u8, u32, u32); 12] = [(25, 0x84, 27), (26, 0x88, 27), (33, 0x8c, 27), (32, 0x8c, 22), (4, 0x94, 27), (0, 0x98, 27),
    (2, 0x9c, 27), (15, 0xa0, 27), (13, 0xa4, 27), (12, 0xa8, 27), (14, 0xac, 27), (27, 0xb0, 27)];
/// Resistores (para cima, para baixo) de um pino. Nestes doze o IO_MUX não manda (`SOC_GPIO_SUPPORT_RTC_INDEPENDENT` é 0 no ESP32).
pub fn puxa(bus: &mut SocBus, pino: u8) -> (bool, bool) {
    if let Some(&(_, reg, bit)) = RTC.iter().find(|r| r.0 == pino) {
        let v = bus.periph.read32(0x3ff4_8400 + reg) >> bit;
        return (v & 1 != 0, v & 2 != 0);
    }
    bus.gpio_state(pino).map_or((false, false), |s| (s.pull_up, s.pull_down))
}
/// Leva ao GPIO do emulador os resistores ligados pelo RTC_IO e devolve a situação de todos, para notar quando muda.
pub fn puxar(bus: &mut SocBus) -> (u64, u64) {
    let antes = bus.periph.gpio.gpio.input;
    let mut todos = 0;
    for (pino, reg, bit) in RTC {
        let v = bus.periph.read32(0x3ff4_8400 + reg) >> bit;
        bus.periph.gpio.gpio.set_pulls(pino, v & 1 != 0, v & 2 != 0);
        todos = todos << 2 | (v & 3) as u64;
    }
    if bus.periph.gpio.gpio.input != antes { bus.irq_dirty = true; }
    for pino in [5, 16, 17, 18, 19, 21, 22, 23] {
        let (cima, baixo) = puxa(bus, pino);
        todos = todos << 2 | (baixo as u64) << 1 | cima as u64;
    }
    (todos, 0)
}
pub fn toque(bus: &mut SocBus, pino: u8, sim: bool) { bus.set_touch_input(pino, sim); }
/// Roda até o ciclo `ate`.
pub fn correr(m: &mut Machine, ate: u64) -> esp_soc::Stop {
    m.max_cycles = ate;
    m.run(u64::MAX)
}
