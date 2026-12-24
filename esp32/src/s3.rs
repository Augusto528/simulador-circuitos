//! ESP32-S3: dois núcleos Xtensa a 240 MHz.
use esp32s3::bus::SocBus;
pub use esp32s3::Machine;
pub fn nova(mac: [u8; 6], _: usize) -> Machine { esp32s3::machine(mac) }

/// Função da matriz de GPIO que entrega a saída ao registrador GPIO_OUT.
pub const SAIDA: u32 = 0x100;
pub fn matriz(bus: &SocBus) -> &esp_periph::Gpio { &bus.periph.gpio }
pub fn i2c(bus: &mut SocBus) -> impl Iterator<Item = &mut esp32s3::i2c::I2c> { bus.periph.i2c.iter_mut() }
pub fn dac(_: &SocBus) -> [(u8, u32); 0] { [] }
/// Resistores (para cima, para baixo) de um pino; aqui o IO_MUX manda em todos.
pub fn puxa(bus: &mut SocBus, pino: u8) -> (bool, bool) {
    let (cima, baixo) = matriz(bus).pulls();
    (cima >> pino & 1 != 0, baixo >> pino & 1 != 0)
}
/// Situação dos resistores de todos os pinos, para notar quando muda.
pub fn puxar(bus: &mut SocBus) -> (u64, u64) { matriz(bus).pulls() }
/// Roda até o ciclo `ate`.
pub fn correr(m: &mut Machine, ate: u64) -> esp_soc::Stop {
    m.max_cycles = ate;
    m.run(u64::MAX)
}
