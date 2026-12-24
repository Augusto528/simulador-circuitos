import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enviarPython, instalarPython, SemPython } from '../src/gravadorEsp.ts';
import { instalaEEnvia, placa } from './placaEsp.ts';

test('esp32c3: instala o MicroPython pela ROM do chip e envia o programa', () => instalaEEnvia('esp32c3'));

test('esp32: placa trocada, placa sem MicroPython, byte estragado no cabo e placa muda', async () => {
  const p = await placa('esp32c3'), nada = () => {};
  await assert.rejects(enviarPython(p, 'ESP32-C3', [], nada), SemPython);
  await assert.rejects(instalarPython(p, 'esp32', p.firmware, false, nada), /é um ESP32-C3, e o projeto usa um ESP32\./);
  p.estraga();
  await assert.rejects(instalarPython(p, 'esp32c3', p.firmware, false, nada), /recusou um pedido/);
  p.sinais = async () => {}; p.escrever = async () => {};
  await assert.rejects(instalarPython(p, 'esp32c3', p.firmware, false, nada), /Segure o botão BOOT/);
});
