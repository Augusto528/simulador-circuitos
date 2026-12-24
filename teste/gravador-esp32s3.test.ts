import { test } from 'node:test';
import { instalaEEnvia } from './placaEsp.ts';

test('esp32s3: instala o MicroPython pela ROM do chip e envia o programa', () => instalaEEnvia('esp32s3'));
