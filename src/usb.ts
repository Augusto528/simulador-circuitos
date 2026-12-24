// A placa ligada na USB do aparelho, pelo plugin nativo PortaUsb (android/.../PortaUsb.java).
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { Porta } from './gravador.ts';

export interface PlacaUsb { id: number; vid: number; pid: number; nome: string }
interface Plugin {
  listar(): Promise<{ placas: PlacaUsb[] }>;
  abrir(o: { id: number; baud: number }): Promise<void>;
  velocidade(o: { baud: number }): Promise<void>;
  sinais(o: { dtr?: boolean; rts?: boolean }): Promise<void>;
  escrever(o: { dados: string }): Promise<void>;
  fechar(): Promise<void>;
  addListener(nome: 'dados', f: (e: { dados: string }) => void): Promise<PluginListenerHandle>;
  addListener(nome: 'caiu', f: (e: { motivo: string }) => void): Promise<PluginListenerHandle>;
}
const nativo = registerPlugin<Plugin>('PortaUsb');

const FABRICAS: Record<number, string> = { 0x2341: 'Arduino', 0x2a03: 'Arduino', 0x1a86: 'Placa com CH340', 0x0403: 'Placa com FTDI', 0x10c4: 'Placa com CP210x', 0x303a: 'Espressif', 0x2e8a: 'Raspberry Pi' };
export const nomeUsb = (p: PlacaUsb) => p.nome || FABRICAS[p.vid] || `USB ${p.vid.toString(16)}:${p.pid.toString(16)}`;
export const listarUsb = async () => (await nativo.listar()).placas;

export class PortaUsb implements Porta {
  /** Com ele, o que chega vai para cá em vez de esperar por `ler`. */
  aoReceber?: (b: Uint8Array) => void;
  aoCair?: () => void;
  private chegou: number[] = [];
  private acordar?: () => void;
  private caiu = false;
  private ouvintes: PluginListenerHandle[] = [];

  static async abrir(id: number, baud: number) {
    const p = new PortaUsb();
    p.ouvintes = await Promise.all([
      nativo.addListener('dados', ({ dados }) => {
        const b = Uint8Array.from(atob(dados), (c) => c.charCodeAt(0));
        if (p.aoReceber) p.aoReceber(b); else { p.chegou.push(...b); p.acordar?.(); }
      }),
      nativo.addListener('caiu', () => { p.caiu = true; p.acordar?.(); p.aoCair?.(); }),
    ]);
    try { await nativo.abrir({ id, baud }); } catch (e) { p.soltar(); throw e; }
    return p;
  }
  private soltar() { for (const o of this.ouvintes) void o.remove(); this.ouvintes = []; }
  async fechar() { this.soltar(); this.caiu = true; await nativo.fechar(); }

  async ler(n: number, ms: number) {
    const fim = performance.now() + ms;
    while (this.chegou.length < n) {
      const falta = fim - performance.now();
      if (this.caiu) throw new Error('A placa saiu da USB.');
      if (falta <= 0) throw new Error('sem resposta');
      await new Promise<void>((r) => { const t = setTimeout(r, falta); this.acordar = () => { clearTimeout(t); r(); }; });
      this.acordar = undefined;
    }
    return Uint8Array.from(this.chegou.splice(0, n));
  }
  limpar() { this.chegou = []; }
  escrever(b: Uint8Array) { return nativo.escrever({ dados: btoa(String.fromCharCode(...b)) }); }
  velocidade(baud: number) { return nativo.velocidade({ baud }); }
  sinais(s: { dtr?: boolean; rts?: boolean }) { return nativo.sinais(s); }
  esperar(ms: number) { return new Promise<void>((r) => setTimeout(r, ms)); }
}
