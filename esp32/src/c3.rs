//! ESP32-C3: um núcleo RISC-V a 160 MHz.
use esp32c3::bus::SocBus;
pub use esp32c3::Machine;
pub use esp32c3::machine as nova;

/// Função da matriz de GPIO que entrega a saída ao registrador GPIO_OUT.
pub const SAIDA: u32 = 0x80;
pub fn matriz(bus: &SocBus) -> &esp_periph::Gpio { &bus.periph.gpio }
pub fn i2c(bus: &mut SocBus) -> impl Iterator<Item = &mut esp_periph::i2c::I2c> { std::iter::once(&mut *bus.periph.i2c) }
pub fn dac(_: &SocBus) -> [(u8, u32); 0] { [] }
/// Resistores (para cima, para baixo) de um pino; aqui o IO_MUX manda em todos.
pub fn puxa(bus: &mut SocBus, pino: u8) -> (bool, bool) {
    let (cima, baixo) = matriz(bus).pulls();
    (cima >> pino & 1 != 0, baixo >> pino & 1 != 0)
}
/// Situação dos resistores de todos os pinos, para notar quando muda.
pub fn puxar(bus: &mut SocBus) -> (u64, u64) { matriz(bus).pulls() }
/// O C3 não tem sensor de toque.
pub fn toque(_: &mut SocBus, _: u8, _: bool) {}
/// Roda até o ciclo `ate`. Com um só núcleo, o emulador pula de uma vez o tempo em que ele dorme.
pub fn correr(m: &mut Machine, ate: u64) -> esp_soc::Stop {
    match m.run_until_cycle(ate) { esp_soc::soc::RunUntil::Stop(s) => s, _ => esp_soc::Stop::MaxInsns }
}
