// CPU 8086 contra o QEMU: 2200 instruções sorteadas, com o resultado gravado em ref8086.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Cpu8086 } from '../src/cpu8086.ts';

type Caso = [codigo: string, regs: number[], flags: number, mascara: number, r: number[], s: number[], ip: number, f: number, mem: [number, number][]];

test('instruções sorteadas dão o mesmo resultado que no QEMU', () => {
  const casos: Caso[] = JSON.parse(readFileSync(new URL('./ref/ref8086.json', import.meta.url), 'utf8'));
  const c = new Cpu8086(), base = Uint8Array.from({ length: 0x100000 }, (_, i) => i * 167 + (i >> 8) * 31 + (i >> 16) * 7);
  c.mem.set(base);
  const ruins: string[] = [];
  for (const [cod, r, f, mascara, r2, s2, ip, f2, mem] of casos) {
    const bytes = Buffer.from(cod, 'hex'); bytes.forEach((b, i) => { c.mem[0x15000 + i] = b; });
    c.r.set(r); c.s.set([0x4000, 0x1000, 0x3000, 0x2000]); c.ip = 0x5000; c.flags = f;
    c.passo();
    const quer = JSON.stringify([r2, s2, ip, f2, mem.map((k) => k[1])]), deu = JSON.stringify([[...c.r], [...c.s], c.ip, c.flags & mascara, mem.map(([a]) => c.mem[a])]);
    if (quer !== deu) ruins.push(`${cod} regs ${r.map((x) => x.toString(16))} f ${f.toString(16)}\n  quer ${quer}\n  deu  ${deu}`);
    for (const [a] of mem) c.mem[a] = base[a];
    bytes.forEach((_, i) => { c.mem[0x15000 + i] = base[0x15000 + i]; });
  }
  assert.equal(ruins.length, 0, `${ruins.length} de ${casos.length}\n${ruins.slice(0, 12).join('\n')}`);
});
