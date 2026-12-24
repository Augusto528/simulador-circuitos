// Placa ESP de mentira para os testes da gravação: a ROM de fábrica do chip no emulador. Um arquivo de teste por chip, para rodarem ao mesmo tempo.
import assert from 'node:assert/strict';
import { MODELOS } from '../src/esp32.ts';
import type { Porta } from '../src/gravador.ts';
import { enviarPython, instalarPython } from '../src/gravadorEsp.ts';
import { chipEsp32 } from './util.ts';

/** Níveis dos pinos de partida, no registrador GPIO_STRAP: com o botão BOOT solto e apertado. */
const ESTRAPES: Record<string, [number, number]> = { esp32: [0x13, 0x03], esp32s3: [0x0f, 0x07], esp32c3: [0x0f, 0x07] };
/** Placa com a flash apagada e a ROM de fábrica no emulador; DTR e RTS passam pelos dois transistores que ligam BOOT e EN. */
export async function placa(tipo: string) {
  const { w, rom, firmware } = await chipEsp32(tipo), c = w.novo(4), clock = MODELOS[tipo].clock, chegou: number[] = [], vai: number[] = [];
  const dar = (b: Uint8Array, f: (p: number, n: number) => unknown) => { const p = w.reservar(b.length); new Uint8Array(w.memory.buffer, p, b.length).set(b); f(p, b.length); w.liberar(p, b.length); };
  dar(rom, (p, n) => assert.equal(w.carregar_rom(c, p, n), 0));
  w.ligar(c, 1);
  let dtr = false, rts = false, noReset = false, saindo = false, baud = 0, perde = false;
  const p = {
    firmware, estraga() { perde = true; }, bauds: [] as number[],
    flash: (em: number, n: number) => new Uint8Array(w.memory.buffer, w.flash(c), em + n).slice(em),
    rodar(ms: number, ate = () => false) {
      const passo = clock / 1000;
      // O capacitor no EN atrasa a saída do reset: vale o BOOT de quando a linha assenta.
      if (saindo && !noReset) { saindo = false; vai.length = 0; w.reiniciar(c, ESTRAPES[tipo][Number(dtr && !rts)]); }
      for (let k = 0; k < ms && !ate(); k++) {
        if (noReset) continue;
        const n = Math.min(vai.length, w.serial_cabe(c), Math.ceil(baud / 1e4));
        if (n) dar(Uint8Array.from(vai.splice(0, n)), (q, m) => w.serial_entra(c, q, m));
        assert.equal(w.rodar(c, w.ciclos(c) + passo), 0);
        const s = w.serial_saiu(c);
        if (s) chegou.push(...new Uint8Array(w.memory.buffer, w.serial_onde(), s));
      }
    },
    async escrever(b: Uint8Array) { const x = b.slice(); if (perde && x.length > 500) { x[300] ^= 1; } if (!noReset) vai.push(...x); },
    async ler(n: number, ms: number) { p.rodar(ms, () => chegou.length >= n); if (chegou.length < n) throw new Error('sem resposta'); return Uint8Array.from(chegou.splice(0, n)); },
    texto(ms: number) { p.rodar(ms); return new TextDecoder().decode(Uint8Array.from(chegou.splice(0))); },
    limpar() { chegou.length = 0; },
    async velocidade(b: number) { baud = b; p.bauds.push(b); },
    async sinais(s: { dtr?: boolean; rts?: boolean }) {
      dtr = s.dtr ?? dtr; rts = s.rts ?? rts;
      noReset = rts && !dtr;
      saindo ||= noReset;
    },
    async esperar(ms: number) { p.rodar(ms); },
  } satisfies Porta & Record<string, unknown>;
  return p;
}

/** Instala o MicroPython pela ROM do chip e envia programas. */
export async function instalaEEnvia(tipo: string) {
  const p = await placa(tipo), { nome, em } = MODELOS[tipo], ditos: string[] = [];
  await instalarPython(p, tipo, p.firmware, false, (_, t) => ditos.push(t));
  assert.deepEqual(p.flash(em, p.firmware.length), p.firmware);
  assert.ok(ditos.includes('Gravando o MicroPython: 100%'));
  p.rodar(6000); // a primeira partida formata o espaço dos arquivos
  await enviarPython(p, nome, [{ nome: 'ajuda.py', codigo: 'def soma(a, b): return a + b\n' }, { nome: 'main.py', codigo: `import ajuda\n${'# ação\n'.repeat(60)}print("soma", ajuda.soma(40, 2))\nwhile True: pass\n` }], () => {});
  assert.match(p.texto(1500), /soma 42/);
  // Por cima de um programa que nunca termina, e na placa trocada.
  await enviarPython(p, nome, [{ nome: 'main.py', codigo: 'print("outro")\n' }], () => {});
  await assert.rejects(enviarPython(p, 'RP2040', [], () => {}), new RegExp(`tem um ${nome}, e o projeto usa um RP2040`));
}
