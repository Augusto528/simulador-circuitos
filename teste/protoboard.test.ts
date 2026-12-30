import test from 'node:test';
import assert from 'node:assert/strict';
import { Analise } from '../src/analise.ts';
import { comProtoboard, espetadas } from '../src/protoboard.ts';
import { numerarNos, Simulacao } from '../src/simulacao.ts';
import { montar, perto } from './util.ts';

// Fonte de 6 V nos trilhos; R1 de + até a coluna 10; R2 atravessa o vão na coluna 10; o LED de cá não entra.
function divisor() {
  const p = montar([['protoboard'], ['fonte', { v: 6 }], ['resistor', { r: 1000 }], ['resistor', { r: 2000 }], ['voltimetro']],
    ['fonte1.+ protoboard1.+c1', 'fonte1.− protoboard1.−b1', 'protoboard1.+c30 protoboard1.j6', 'protoboard1.a10 protoboard1.−b30', 'voltimetro1.+ protoboard1.h10', 'voltimetro1.− protoboard1.−b7']);
  const por = (id: string, x: number, y: number, rot = 0) => { Object.assign(p.pecas.find((q) => q.id === id)!, { x, y, rot }); };
  por('protoboard1', 1000, 1000); por('fonte1', 0, 0); por('voltimetro1', 0, 200);
  por('resistor1', 1000 - 280 + 20 * 7, 1000 - 60); // h6 e h10
  por('resistor2', 1000 - 280 + 20 * 9, 1000, 1); // g10 e d10
  return p;
}

test('protoboard: filas, trilhos e o vão ligam como na bancada', () => {
  const p = divisor(), s = new Simulacao(p); s.rodar(0.05); s.medir();
  perto(s.leitura('voltimetro1'), 4 / (1 + 2000 / 3 / 1e7), 1e-6); perto(s.corrente('resistor1'), 0.002, 1e-6); // o voltímetro tem 10 MΩ
  assert.deepEqual(espetadas(p, p.pecas[0]).sort(), ['resistor1', 'resistor2']);
  const { no, total } = numerarNos(p); assert.equal(total, 3); // terra, + e o meio: furo vazio não vira nó
  assert.equal(no.get('resistor1.b'), no.get('resistor2.a')); assert.notEqual(no.get('resistor2.a'), no.get('resistor2.b'));
  s.correntesFios(); s.rodar(0.06); const i = s.correntesFios();
  [0, 1, 2, 3].forEach((k) => perto(Math.abs(i[k]!.media), 0.002, 1e-5));
  assert.ok(new Analise(p)); assert.equal(p.fios.length, 6);
  const sem = montar([['resistor']], []); assert.equal(comProtoboard(sem), sem);
});

test('protoboard: resistor na mesma fila fica em curto; fora dos furos, solto; girada, os furos giram', () => {
  const p = divisor(), r = p.pecas.find((q) => q.id === 'resistor2')!;
  r.x += 20; assert.notEqual(numerarNos(p).no.get('resistor2.a'), numerarNos(p).no.get('resistor1.b')); r.x -= 10; assert.ok(!espetadas(p, p.pecas[0]).includes('resistor2'));
  Object.assign(r, { x: 1000 - 280 + 20 * 9, y: 1000 - 60 }); // j10 e f10
  assert.equal(numerarNos(p).no.get('resistor2.a'), numerarNos(p).no.get('resistor2.b'));
  p.pecas[0].rot = 1; r.x = 1000; r.y = 1000 - 280 + 20 * 9; r.rot = 0; // de um lado ao outro do vão, com a placa em pé
  assert.ok(espetadas(p, p.pecas[0]).includes('resistor2')); const { no } = numerarNos(p); assert.notEqual(no.get('resistor2.a'), no.get('resistor2.b'));
});
