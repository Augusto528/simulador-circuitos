// Compila no Node: o pacote busca os arquivos por fetch, aqui trocado por leitura de disco.
import { readFile } from 'node:fs/promises';
import { prepararSketch } from '../src/compilador.ts';
const P = new URL('../node_modules/@horang-corp/avr-gcc-wasm/', import.meta.url);
globalThis.fetch = (async (u: URL | string) => new Response(await readFile(new URL(u)), {
  headers: { 'content-type': String(u).endsWith('.wasm') ? 'application/wasm' : 'text/plain' } })) as typeof fetch;
export async function hexDe(codigo: string): Promise<string> {
  const { buildFirmware } = await import(new URL('firmware-builder.js', P).href);
  return (await buildFirmware({ source: prepararSketch(codigo) })).hex;
}
