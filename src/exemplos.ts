// Circuitos prontos da tela inicial.
import { exemploBlink, novaPeca, novoProjeto, OSC_PADRAO, type Osc, type Projeto } from './projeto.ts';

type P = [tipo: string, x: number, y: number, rot?: number, v?: Record<string, number | string>];

function monta(nome: string, pecas: P[], fios: string[], mais: { codigo?: string; osc?: Partial<Osc> } = {}): Projeto {
  const p = novoProjeto(nome);
  for (const [tipo, x, y, rot = 0, v] of pecas) { const q = novaPeca(tipo, x, y, p.pecas); q.rot = rot; Object.assign(q.v, v); p.pecas.push(q); }
  const ponta = (s: string) => { const i = s.indexOf('.'); return { peca: s.slice(0, i), pino: s.slice(i + 1) }; };
  p.fios = fios.map((f) => { const [a, b, ...d] = f.split(' '); return { a: ponta(a), b: ponta(b), dobras: d.map((k) => k.split(',').map(Number) as [number, number]) }; });
  if (mais.codigo) p.codigo = mais.codigo;
  if (mais.osc) p.osc = { ...OSC_PADRAO, ...mais.osc };
  return p;
}

const POT = `// Lê o potenciômetro e escreve a tensão na serial
void setup() {
  Serial.begin(9600);
}

void loop() {
  int leitura = analogRead(A0);
  float volts = leitura * 5.0 / 1023.0;
  Serial.print(volts);
  Serial.println(" V");
  delay(500);
}
`;

const RGB = `// Passeia pelas cores com PWM
int pinos[] = {11, 10, 9};

void setup() {
  for (int i = 0; i < 3; i++) pinMode(pinos[i], OUTPUT);
}

void loop() {
  for (int i = 0; i < 3; i++) {
    for (int k = 0; k < 256; k++) {
      analogWrite(pinos[i], 255 - k);
      analogWrite(pinos[(i + 1) % 3], k);
      delay(5);
    }
  }
}
`;

export const EXEMPLOS: { sobre: string; projeto: () => Projeto }[] = [
  { sobre: 'Primeiro programa do Arduino', projeto: exemploBlink },
  { sobre: 'Entrada analógica e monitor serial', projeto: () => monta('Potenciômetro na serial', [['uno', 0, 0], ['pot', 0, 190]], ['uno1.5V pot1.a', 'uno1.GND3 pot1.b', 'uno1.A0 pot1.cursor'], { codigo: POT }) },
  { sobre: 'PWM com Arduino Nano', projeto: () => monta('Cores com LED RGB', [['nano', 0, 0], ['resistor', -200, 130, 1, { r: 220 }], ['resistor', -100, 130, 1, { r: 220 }], ['resistor', 0, 130, 1, { r: 220 }], ['rgb', 160, 230]],
    ['nano1.11 resistor1.a', 'nano1.10 resistor2.a', 'nano1.9 resistor3.a', 'resistor1.b rgb1.B', 'resistor2.b rgb1.G', 'resistor3.b rgb1.R', 'nano1.GND2 rgb1.K 80,90 200,90'], { codigo: RGB }) },
  { sobre: 'Transitório no osciloscópio', projeto: () => monta('Carga do capacitor', [['fonte', -120, 60, 1], ['resistor', 0, 0], ['capacitor', 100, 60, 1], ['canal', 200, 60, 1], ['terra', -120, 140]],
    ['fonte1.+ resistor1.a', 'resistor1.b capacitor1.a', 'fonte1.− capacitor1.b', 'canal1.+ capacitor1.a', 'canal1.− capacitor1.b', 'terra1.terra fonte1.−'], { osc: { base: 5e-4, doInicio: true } }) },
  { sobre: 'Diodo, filtro e ondulação', projeto: () => monta('Retificador de meia onda', [['gerador', -160, 60, 1, { amp: 12 }], ['diodo', -60, 0], ['capacitor', 40, 60, 1, { c: 1e-4 }], ['resistor', 160, 60, 1], ['canal', 260, 60, 1], ['canal', -260, 60, 1], ['terra', -160, 140]],
    ['gerador1.+ diodo1.a', 'diodo1.b capacitor1.a', 'capacitor1.a resistor1.a', 'gerador1.− capacitor1.b', 'capacitor1.b resistor1.b', 'canal1.+ resistor1.a', 'canal1.− resistor1.b', 'canal2.+ gerador1.+', 'canal2.− gerador1.−', 'terra1.terra gerador1.−'], { osc: { gatilho: 1 } }) },
  { sobre: 'Ressonância: abra Análise, Bode', projeto: () => monta('Filtro RLC', [['gerador', -200, 60, 1, { amp: 1, f: 5033 }], ['indutor', -120, 0], ['capacitor', 0, 0], ['resistor', 100, 60, 1, { r: 10 }], ['canal', 200, 60, 1], ['terra', -200, 140]],
    ['gerador1.+ indutor1.a', 'indutor1.b capacitor1.a', 'capacitor1.b resistor1.a', 'gerador1.− resistor1.b', 'canal1.+ resistor1.a', 'canal1.− resistor1.b', 'terra1.terra gerador1.−'], { osc: { base: 1e-4 } }) },
  { sobre: 'Nós e malhas: abra Análise, Equações', projeto: () => monta('Duas malhas', [['fonte', -180, 60, 1, { v: 10 }], ['resistor', -90, 0, 0, { r: 2 }], ['resistor', 0, 60, 1, { r: 4 }], ['resistor', 90, 0, 0, { r: 6 }], ['fonte', 180, 60, 1, { v: 8 }], ['terra', 0, 140]],
    ['fonte1.+ resistor1.a', 'resistor1.b resistor2.a', 'resistor2.a resistor3.a', 'resistor3.b fonte2.+', 'fonte1.− resistor2.b', 'resistor2.b fonte2.−', 'terra1.terra resistor2.b']) },
  { sobre: 'Estrela desequilibrada e corrente de neutro', projeto: () => monta('Carga trifásica', [['trifasica', -120, 0], ['resistor', 0, -80, 0, { r: 10 }], ['resistor', 0, 0, 0, { r: 10 }], ['resistor', 0, 80, 0, { r: 20 }], ['amperimetro', -60, 160, 0, { modo: 'rms' }]],
    ['trifasica1.A resistor1.a', 'trifasica1.B resistor2.a', 'trifasica1.C resistor3.a', 'resistor1.b resistor2.b', 'resistor2.b resistor3.b', 'amperimetro1.− resistor3.b', 'trifasica1.N amperimetro1.+']) },
];

export const VAZIO_ARDUINO = 'void setup() {\n  \n}\n\nvoid loop() {\n  \n}\n';
