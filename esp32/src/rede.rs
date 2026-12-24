//! O outro lado do Wi-Fi: as conexões do chip vão para o JavaScript, que faz o papel dos servidores e de quem acessa a placa.
use esp_soc::nat::{Connect, FlowId, NatTransport, Resolve};
use std::io::{self, ErrorKind};
use std::net::SocketAddrV4;

#[link(wasm_import_module = "env")]
extern "C" {
    /// O chip quer falar com `ip`:`porta`. Devolve o número da conexão, ou 0 para recusar.
    fn rede_abrir(ip: u32, porta: u32) -> u32;
    /// Bytes do chip; devolve quantos aceitou.
    fn rede_escrever(id: u32, p: *const u8, n: usize) -> usize;
    /// Põe em `p` até `n` bytes para o chip: quantos foram, 0 se a conexão acabou, -1 se nada chegou ainda.
    fn rede_ler(id: u32, p: *mut u8, n: usize) -> i32;
    /// O chip terminou de mandar.
    fn rede_fim(id: u32);
    fn rede_fechar(id: u32);
    /// Conexão nova de fora para a placa: o número dela e a porta (id | porta << 16), ou 0.
    fn rede_aceitar() -> u32;
}

/// Todo nome resolve para este endereço, reservado para documentação (RFC 5737).
const FORA: [u8; 4] = [198, 51, 100, 1];
const PLACA: [u8; 4] = [10, 0, 2, 15];

#[derive(Default)]
pub struct Rede { recusada: u32, consultas: Vec<(u32, Resolve)>, quantas: u32 }
const RECUSADA: FlowId = 1 << 31;

// SAFETY (bloco todo): funções importadas; as que recebem ponteiro usam só os `n` bytes dele.
impl NatTransport for Rede {
    fn tcp_connect(&mut self, a: SocketAddrV4) -> Option<FlowId> {
        let id = unsafe { rede_abrir(u32::from(*a.ip()), a.port() as u32) };
        if id == 0 { self.recusada = self.recusada.wrapping_add(1) % RECUSADA; return Some(RECUSADA | self.recusada); }
        Some(id)
    }
    fn tcp_state(&mut self, id: FlowId) -> Connect { if id & RECUSADA != 0 { Connect::Failed(ErrorKind::ConnectionRefused) } else { Connect::Open } }
    fn tcp_read(&mut self, id: FlowId, b: &mut [u8]) -> io::Result<usize> {
        match unsafe { rede_ler(id, b.as_mut_ptr(), b.len()) } { n if n < 0 => Err(ErrorKind::WouldBlock.into()), n => Ok(n as usize) }
    }
    fn tcp_write(&mut self, id: FlowId, d: &[u8]) -> io::Result<usize> { Ok(unsafe { rede_escrever(id, d.as_ptr(), d.len()) }) }
    fn tcp_shutdown(&mut self, id: FlowId) { unsafe { rede_fim(id) } }
    fn tcp_close(&mut self, id: FlowId, _: bool) { if id & RECUSADA == 0 { unsafe { rede_fechar(id) } } }
    // shortcut: UDP não sai da placa; DNS e SNTP o emulador responde. Ligar ao JavaScript quando um projeto pedir.
    fn udp_open(&mut self, _: SocketAddrV4) -> io::Result<FlowId> { Err(ErrorKind::ConnectionRefused.into()) }
    fn udp_send(&mut self, _: FlowId, _: &[u8]) -> io::Result<usize> { Err(ErrorKind::NotConnected.into()) }
    fn udp_recv(&mut self, _: FlowId, _: &mut [u8]) -> io::Result<usize> { Err(ErrorKind::NotConnected.into()) }
    fn udp_close(&mut self, _: FlowId) {}
    fn resolver(&self) -> [u8; 4] { [10, 0, 2, 3] }
    fn resolve(&mut self, _: &str, tipo: u16) -> Option<u32> {
        self.quantas = self.quantas.wrapping_add(1);
        self.consultas.push((self.quantas, Resolve::Addrs(if tipo == 1 { vec![FORA] } else { vec![] }, 60)));
        Some(self.quantas)
    }
    fn resolved(&mut self) -> Option<(u32, Resolve)> { self.consultas.pop() }
    fn tcp_accept(&mut self) -> Option<(FlowId, [u8; 4], u16)> {
        let x = unsafe { rede_aceitar() };
        (x != 0).then_some((x & 0xffff, PLACA, (x >> 16) as u16))
    }
}
