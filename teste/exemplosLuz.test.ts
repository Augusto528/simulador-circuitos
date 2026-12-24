import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXEMPLOS } from '../src/exemplos.ts';
import { Simulacao } from '../src/simulacao.ts';
import { hexDe } from './util.ts';

const abrir = async (nome: string, luz?: number) => {
  const p = EXEMPLOS.map((e) => e.projeto()).find((q) => q.nome === nome)!;
  if (luz !== undefined) p.pecas.find((q) => q.tipo === 'ldr')!.v.luz = luz;
  return new Simulacao(p, await hexDe(p.codigo));
};
const acesos = (s: Simulacao, n: number) => { s.medir(); s.rodar(s.circ.t + 0.02); s.medir(); return Array.from({ length: n }, (_, i) => (s.corrente(`led${i + 1}`) > 2e-3 ? 1 : 0)).join(''); };

test('semáforo: verde, amarelo e vermelho nos tempos do código', async () => {
  const s = await abrir('Semáforo');
  for (const [t, luzes] of [[2, '001'], [4.5, '010'], [7, '100'], [11, '001']] as const) { s.rodar(t); assert.equal(acesos(s, 3), luzes, `${t} s`); }
});

test('luz de poste: acende no escuro e apaga no claro', async () => {
  // LDR: 1 MΩ a 0 % (A0 perto de 10) e 1 kΩ a 100 % (A0 perto de 930)
  for (const [luz, led] of [[0, '1'], [100, '0']] as const) { const s = await abrir('Luz de poste automática', luz); s.rodar(0.2); assert.equal(acesos(s, 1), led); }
});

test('theremin: a nota no buzzer é a que a conta do código dá', async () => {
  for (const luz of [0, 50, 100]) {
    const s = await abrir('Theremin de luz', luz), r = 10 ** (6 - 0.03 * luz), adc = Math.floor((1023 * 1e4) / (1e4 + r)), nota = Math.floor((adc * 1400) / 1023) + 100;
    s.rodar(0.3);
    let sobe = 0, antes = 0, t0 = 0, t1 = 0;
    while (s.circ.t < 0.35) { s.rodar(s.circ.t + 1e-5); const v = s.tensao('buzzer1', '+'); if (antes < 1 && v > 4) { if (!sobe++) t0 = s.circ.t; t1 = s.circ.t; } antes = v; }
    const f = (sobe - 1) / (t1 - t0);
    assert.ok(Math.abs(f - nota) < 0.02 * nota, `${luz} %: ${f} Hz, conta ${nota} Hz`);
  }
});
