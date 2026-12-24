//! Liga o ESP32 do esp32sim ao circuito do app. Um chip por instância do módulo.
//!
//! O JavaScript lê e escreve direto nas tabelas abaixo; os endereços vêm de `tabelas`.
//! Dentro das funções importadas ele não pode chamar nenhuma função daqui: só mexer nas tabelas.
use esp_periph::{i2c::I2cDevice, AnalogSource};
use esp_soc::{board::{BoardEdge, BoardModel}, SocBus, Stop};
use std::ptr::{addr_of, addr_of_mut};

const N: usize = 40;
const SOLTO: u8 = 2;
/// 5 µs: de quanto em quanto tempo se conferem os resistores do RTC_IO e o `PARE`.
const FATIA: u64 = 1200;

#[link(wasm_import_module = "env")]
extern "C" {
    fn aviso(p: *const u8, n: usize);
    /// Uma saída digital mudou: enable e nível de cada GPIO.
    fn mudou(ciclo: f64, en0: u32, en1: u32, out0: u32, out1: u32);
    fn i2c_inicio(barra: u32, endereco: u32, leitura: u32) -> u32;
    fn i2c_escrever(barra: u32, b: u32) -> u32;
    fn i2c_ler(barra: u32) -> u32;
}

/// 0 solto, 1 saída digital, 2 saída de dreno aberto, 3 PWM, 4 DAC; bit 3 pull-up, bit 4 pull-down, bit 5 nível da saída.
static mut MODO: [u8; N] = [0; N];
/// PWM: frequência e fração em nível alto. DAC: volts em `VALOR`.
static mut HZ: [f64; N] = [0.0; N];
static mut VALOR: [f64; N] = [0.0; N];
/// Nível que o circuito põe em cada pino: 0, 1 ou SOLTO.
static mut ENTRADA: [u8; N] = [SOLTO; N];
/// O JavaScript põe 1 quando mexe em `ENTRADA`.
static mut MEXEU: u8 = 0;
/// O JavaScript põe 1 para o chip parar logo adiante, em até uma `FATIA`.
static mut PARE: u8 = 0;
static mut APLICADA: [u8; N] = [SOLTO; N];
static mut SAIU: Vec<u8> = Vec::new();

/// Mudanças de `ENTRADA` ainda não entregues ao chip.
fn mudancas() -> Vec<(u8, u8)> {
    // SAFETY: um só fio de execução; nenhuma referência às tabelas sobrevive a esta função.
    unsafe {
        if addr_of!(MEXEU).read_volatile() == 0 { return Vec::new(); }
        MEXEU = 0;
        (0..N).filter_map(|p| {
            let x = (addr_of!(ENTRADA) as *const u8).add(p).read_volatile();
            let antes = (addr_of_mut!(APLICADA) as *mut u8).add(p);
            if x == *antes { return None; }
            *antes = x;
            Some((p as u8, x))
        }).collect()
    }
}

#[derive(Default)]
struct Placa { bordas: Vec<BoardEdge>, soltos: Vec<u8> }

impl BoardModel for Placa {
    fn name(&self) -> &'static str { "circuito" }
    fn gpio_output_at(&mut self, ciclo: u64, _: &[(u8, bool)], en: u64, out: u64) {
        // SAFETY: função importada, sem ponteiros.
        unsafe { mudou(ciclo as f64, en as u32, (en >> 32) as u32, out as u32, (out >> 32) as u32); }
        // A resposta do circuito já vale para a próxima instrução.
        for (pin, x) in mudancas() {
            if x == SOLTO { self.soltos.push(pin) } else { self.bordas.push(BoardEdge { cycle: ciclo, pin, level: x == 1 }) }
        }
    }
    fn take_edges(&mut self) -> Vec<BoardEdge> { std::mem::take(&mut self.bordas) }
    fn released_inputs(&mut self) -> Vec<u8> { std::mem::take(&mut self.soltos) }
}

/// Todas as peças de um par SDA, SCL; o endereço quem confere é o JavaScript.
struct Barra { n: u32, sda: u8, scl: u8 }
// SAFETY (bloco todo): funções importadas, sem ponteiros.
impl I2cDevice for Barra {
    fn pins(&self) -> Option<(u8, u8)> { Some((self.sda, self.scl)) }
    fn start_address(&mut self, _: u8, endereco: u8, leitura: bool) -> bool { unsafe { i2c_inicio(self.n, endereco as u32, leitura as u32) != 0 } }
    fn write(&mut self, b: u8) -> bool { unsafe { i2c_escrever(self.n, b as u32) != 0 } }
    fn read(&mut self) -> u8 { unsafe { i2c_ler(self.n) as u8 } }
}

pub struct Chip { m: esp32::Machine, puxados: u64 }

/// Pinos cujos resistores internos ficam no RTC_IO, que o emulador não olha: GPIO, registrador e bit do pull-up; o pull-down é o seguinte.
/// ESP-IDF v5.5.1, components/soc/esp32/register/soc/rtc_io_reg.h e rtc_io_periph.c.
const RTC: [(u8, u32, u32); 12] = [(25, 0x84, 27), (26, 0x88, 27), (33, 0x8c, 27), (32, 0x8c, 22), (4, 0x94, 27), (0, 0x98, 27),
    (2, 0x9c, 27), (15, 0xa0, 27), (13, 0xa4, 27), (12, 0xa8, 27), (14, 0xac, 27), (27, 0xb0, 27)];
/// Resistores (para cima, para baixo) de um pino. Nestes doze o IO_MUX não manda (`SOC_GPIO_SUPPORT_RTC_INDEPENDENT` é 0 no ESP32).
fn puxa(bus: &mut esp32::bus::SocBus, pino: u8) -> (bool, bool) {
    if let Some(&(_, reg, bit)) = RTC.iter().find(|r| r.0 == pino) {
        let v = bus.periph.read32(0x3ff4_8400 + reg) >> bit;
        return (v & 1 != 0, v & 2 != 0);
    }
    bus.gpio_state(pino).map_or((false, false), |s| (s.pull_up, s.pull_down))
}
/// Leva ao GPIO do emulador os resistores ligados pelo RTC_IO e devolve a situação de todos, para notar quando muda.
fn puxar(bus: &mut esp32::bus::SocBus) -> u64 {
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
    todos
}

fn dizer(s: &str) { unsafe { aviso(s.as_ptr(), s.len()) } }

#[no_mangle] pub extern "C" fn reservar(n: usize) -> *mut u8 { Box::leak(vec![0u8; n.max(1)].into_boxed_slice()).as_mut_ptr() }
/// # Safety
/// `p` veio de `reservar(n)`.
#[no_mangle] pub unsafe extern "C" fn liberar(p: *mut u8, n: usize) { drop(Box::from_raw(std::ptr::slice_from_raw_parts_mut(p, n.max(1)))) }

/// Endereços de MODO, HZ, VALOR, ENTRADA, MEXEU e PARE.
#[no_mangle] pub extern "C" fn tabelas(qual: u32) -> usize {
    match qual { 0 => addr_of!(MODO) as usize, 1 => addr_of!(HZ) as usize, 2 => addr_of!(VALOR) as usize, 3 => addr_of!(ENTRADA) as usize, 5 => addr_of!(PARE) as usize, _ => addr_of!(MEXEU) as usize }
}

#[no_mangle] pub extern "C" fn novo(flash_mb: u32) -> *mut Chip {
    std::panic::set_hook(Box::new(|i| dizer(&i.to_string())));
    let flash = (flash_mb as usize) << 20;
    let mut m = esp32::machine([0x24, 0x0a, 0xc4, 0x00, 0x00, 0x01], flash);
    m.bus.board = Box::new(Placa::default());
    m.bus.attach_board_devices();
    m.bus.set_flash_size(flash);
    m.rt.enabled = false; // não há relógio de parede aqui
    m.console.capture = true;
    m.console.mask = 0;
    Box::into_raw(Box::new(Chip { m, puxados: 0 }))
}

/// Todas as funções abaixo recebem um chip vindo de `novo`.
/// # Safety
/// `c` vivo e sem outro uso ao mesmo tempo; `p` legível por `n` bytes.
#[no_mangle] pub unsafe extern "C" fn carregar_rom(c: *mut Chip, p: *const u8, n: usize) -> u32 {
    match (*c).m.load_rom(std::slice::from_raw_parts(p, n)) { Ok(_) => 0, Err(e) => { dizer(&e.to_string()); 1 } }
}
/// # Safety
/// Como `carregar_rom`.
#[no_mangle] pub unsafe extern "C" fn gravar(c: *mut Chip, em: usize, p: *const u8, n: usize) -> u32 {
    match (*c).m.write_flash(em, std::slice::from_raw_parts(p, n)) { Ok(_) => 0, Err(e) => { dizer(&e.to_string()); 1 } }
}
/// # Safety
/// Como `carregar_rom`.
#[no_mangle] pub unsafe extern "C" fn flash(c: *const Chip) -> *const u8 { (*c).m.bus.flash.as_ptr() }
/// # Safety
/// Como `carregar_rom`.
#[no_mangle] pub unsafe extern "C" fn ligar(c: *mut Chip, jit: u32) {
    for k in &mut (*c).m.cores { xtensa_lx7::Core::set_jit(k, jit != 0); }
    (*c).m.boot_rom();
}
/// # Safety
/// Como `carregar_rom`.
#[no_mangle] pub unsafe extern "C" fn ligar_i2c(c: *mut Chip, n: u32, sda: u8, scl: u8) {
    for i2c in &mut (*c).m.bus.periph.i2c { i2c.attach(0, Box::new(Barra { n, sda, scl })); }
}
/// Roda até o ciclo `ate` (240 MHz), ou para antes se um resistor interno mudou ou se `PARE` pediu. Devolve 0 se está tudo bem.
/// # Safety
/// Como `carregar_rom`.
#[no_mangle] pub unsafe extern "C" fn rodar(c: *mut Chip, ate: f64) -> u32 {
    let m = &mut (*c).m;
    for (p, x) in mudancas() { if x == SOLTO { m.bus.gpio_release_input(p) } else { m.bus.gpio_set_input(p, x == 1) } }
    let ate = ate as u64;
    PARE = 0;
    while (*c).m.bus.cycles < ate && addr_of!(PARE).read_volatile() == 0 {
        let puxados = puxar(&mut (*c).m.bus);
        // Volta já, para o circuito responder ao resistor novo.
        if std::mem::replace(&mut (*c).puxados, puxados) != puxados { return 0; }
        let m = &mut (*c).m;
        m.max_cycles = ate.min(m.bus.cycles + FATIA);
        match m.run(u64::MAX) {
            Stop::Halted | Stop::MaxInsns => {}
            Stop::SwReset => { m.reboot(); }
            s => { dizer(&format!("{s:?}")); return 1; }
        }
    }
    0
}
/// # Safety
/// Como `carregar_rom`.
#[no_mangle] pub unsafe extern "C" fn ciclos(c: *const Chip) -> f64 { (*c).m.bus.cycles as f64 }
/// Bytes que saíram pela serial desde a última vez; ficam em `serial_onde`.
/// # Safety
/// Como `carregar_rom`.
#[no_mangle] pub unsafe extern "C" fn serial_saiu(c: *mut Chip) -> usize {
    let k = &mut (*c).m.console;
    k.all.clear();
    let v = std::mem::take(&mut k.uart0);
    let n = v.len();
    *addr_of_mut!(SAIU) = v;
    n
}
#[no_mangle] pub extern "C" fn serial_onde() -> *const u8 { unsafe { (*addr_of!(SAIU)).as_ptr() } }
/// Quantos bytes cabem na entrada da serial agora.
/// # Safety
/// Como `carregar_rom`.
#[no_mangle] pub unsafe extern "C" fn serial_cabe(c: *const Chip) -> usize { (*c).m.bus.uart_input_room(0) }
/// # Safety
/// Como `carregar_rom`.
#[no_mangle] pub unsafe extern "C" fn serial_entra(c: *mut Chip, p: *const u8, n: usize) { (*c).m.bus.serial_input(std::slice::from_raw_parts(p, n)) }
/// # Safety
/// Como `carregar_rom`.
#[no_mangle] pub unsafe extern "C" fn analogico(c: *mut Chip, pino: u8, volts: f32) { (*c).m.bus.analog_set(pino, AnalogSource::Const(volts)) }

/// Põe em MODO, HZ e VALOR a situação dos pinos de `m0` (GPIO 0 a 31) e `m1` (32 em diante).
/// # Safety
/// Como `carregar_rom`.
#[no_mangle] pub unsafe extern "C" fn olhar(c: *mut Chip, m0: u32, m1: u32) {
    let bus = &mut (*c).m.bus;
    let dac = bus.periph.adc.dac_outputs();
    let mut quais = m0 as u64 | (m1 as u64) << 32;
    while quais != 0 {
        let p = quais.trailing_zeros() as usize;
        quais &= quais - 1;
        if p >= N { break; }
        let Some(s) = bus.gpio_state(p as u8) else { continue };
        let (cima, baixo) = puxa(bus, p as u8);
        let g = &bus.periph.gpio.gpio;
        let mut modo = 0;
        if let Some(&(_, mv)) = dac.iter().find(|d| d.0 as usize == p) {
            modo = 4;
            VALOR[p] = mv as f64 / 1000.0;
        } else if let Some((hz, parte)) = bus.periph.pwm_output(p as u32) {
            modo = 3;
            HZ[p] = hz;
            VALOR[p] = parte as f64 / 65535.0;
        } else if s.output_enable && g.func_out_sel[p] & 0x1ff == 0x100 {
            modo = if g.pin[p] & 4 != 0 { 2 } else { 1 };
        }
        MODO[p] = modo | (cima as u8) << 3 | (baixo as u8) << 4 | (s.output as u8) << 5;
    }
}
