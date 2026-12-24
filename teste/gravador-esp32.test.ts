import { test } from 'node:test';
import { instalaEEnvia } from './placaEsp.ts';

test('esp32: instala o MicroPython pela ROM do chip e envia o programa', () => instalaEEnvia('esp32'));
