import { criarChip } from '../src/esp32.ts';
import assert from 'node:assert/strict';
import { novaPeca, novoProjeto, type Projeto } from '../src/projeto.ts';
// Compila no Node, com os arquivos de `npm run preparar`: o pacote busca por fetch, aqui trocado por leitura de disco.
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { grupos, juntarAbas, type Aba } from '../src/compilador.ts';
const P = new URL('../public/avr/', import.meta.url);
globalThis.fetch = (async (u: URL | string) => new Response(await readFile(new URL(u)), {
  headers: { 'content-type': String(u).endsWith('.wasm') ? 'application/wasm' : 'text/plain' } })) as typeof fetch;
async function compilar(sketch: string, abas: Aba[] = [], placa = 'uno'): Promise<{ hex: string; elf: Uint8Array; flashBytes: number; stderr: string[] }> {
  const { buildFirmware } = await import(new URL('firmware-builder.js', P).href), source = juntarAbas(sketch, abas);
  return buildFirmware({ source, sensors: grupos(source), placa });
}
const feitos = new Map<string, ReturnType<typeof compilar>>();
/** O mesmo programa só é compilado uma vez por arquivo de teste. */
export const firmware: typeof compilar = (sketch, abas = [], placa = 'uno') => {
  const k = JSON.stringify([sketch, abas, placa]);
  if (!feitos.has(k)) feitos.set(k, compilar(sketch, abas, placa));
  return feitos.get(k)!;
};
export const hexDe = async (codigo: string, placa?: string) => (await firmware(codigo, [], placa)).hex;

export const perto = (a: number, b: number, tol: number) => assert.ok(Math.abs(a - b) <= tol, `${a} deveria ser ${b} ± ${tol}`);
export function montar(pecas: [string, Record<string, number | string>?][], fios: string[]): Projeto {
  const p = novoProjeto('t');
  for (const [t, v] of pecas) { const q = novaPeca(t, 0, 0, p.pecas); Object.assign(q.v, v); p.pecas.push(q); }
  p.fios = fios.map((f) => { const [a, b] = f.split(' ').map((s) => { const i = s.indexOf('.'); return { peca: s.slice(0, i), pino: s.slice(i + 1) }; }); return { a, b, dobras: [] }; });
  return p;
}

const daEsp = (n: string) => new Uint8Array(readFileSync(`public/esp32/${n}`));
const modulosEsp = new Map<string, Promise<WebAssembly.Module>>();
/** Um ESP32 novo, ainda desligado. */
export const chipEsp32 = async (tipo = 'esp32') => {
  if (!modulosEsp.has(tipo)) modulosEsp.set(tipo, WebAssembly.compile(daEsp(`${tipo}.wasm`)));
  return criarChip(tipo, await modulosEsp.get(tipo)!, daEsp(`${tipo}.elf`), daEsp(`${tipo}.bin`));
};
