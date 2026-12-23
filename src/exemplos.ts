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

const MOTOR = `// Acelera e freia o motor com PWM
void setup() {
  pinMode(9, OUTPUT);
}

void loop() {
  for (int k = 0; k < 256; k++) {
    analogWrite(9, k);
    delay(8);
  }
  for (int k = 255; k >= 0; k--) {
    analogWrite(9, k);
    delay(8);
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
  { sobre: 'Transistor: veja o ganho no Bode e as curvas', projeto: () => monta('Emissor comum', [['fonte', -300, 0, 1, { v: 12 }], ['resistor', -80, -100, 1, { r: 47000 }], ['resistor', -80, 100, 1, { r: 10000 }], ['resistor', 40, -100, 1, { r: 2200 }], ['npn', 20, 0], ['resistor', 40, 100, 1, { r: 1000 }],
    ['gerador', -220, 100, 1, { amp: 0.005, f: 1000 }], ['capacitor', -160, 0, 0, { c: 1e-5 }], ['capacitor', 160, 100, 1, { c: 1e-3 }], ['canal', 280, 0, 1], ['terra', -80, 180]],
    ['fonte1.+ resistor1.a -300,-140', 'resistor1.a resistor3.a', 'resistor3.b npn1.C', 'resistor1.b npn1.B', 'npn1.B resistor2.a -80,0', 'npn1.E resistor4.a', 'resistor4.a capacitor2.a', 'gerador1.+ capacitor1.a -220,0', 'capacitor1.b npn1.B', 'fonte1.− gerador1.− -300,140', 'gerador1.− resistor2.b', 'resistor2.b resistor4.b', 'resistor4.b capacitor2.b', 'canal1.+ npn1.C 280,-60 40,-60', 'canal1.− capacitor2.b 280,140', 'terra1.terra resistor2.b'], { osc: { base: 2e-4 } }) },
  { sobre: 'Amp-op com ganho −10', projeto: () => monta('Amplificador inversor', [['gerador', -240, 60, 1, { amp: 0.5, f: 1000 }], ['resistor', -160, -20, 0, { r: 1000 }], ['resistor', 0, -100, 0, { r: 10000 }], ['ampop', 0, 0], ['canal', 140, 60, 1], ['canal', -320, 60, 1], ['terra', -240, 160]],
    ['gerador1.+ resistor1.a -240,-20', 'resistor1.b ampop1.−', 'ampop1.− resistor2.a -80,-20 -80,-100', 'resistor2.b ampop1.saída 80,-100 80,0', 'gerador1.− ampop1.+ -60,100', 'canal1.+ ampop1.saída 140,0', 'canal1.− gerador1.−', 'canal2.+ gerador1.+', 'canal2.− gerador1.−', 'terra1.terra gerador1.−'], { osc: { base: 2e-4 } }) },
  { sobre: 'PWM, MOSFET e diodo de roda livre', projeto: () => monta('Motor com PWM', [['uno', 0, 0], ['resistor', 60, -180, 0, { r: 220 }], ['resistor', 200, -80, 1, { r: 10000 }], ['nmos', 280, -180], ['motor', 300, -300, 1], ['diodo', 440, -300, 3], ['fonte', 520, -180, 1, { v: 6 }]],
    ['uno1.9 resistor1.a -40,-180', 'resistor1.b nmos1.G', 'nmos1.G resistor2.a 200,-180', 'resistor2.b nmos1.S 200,-20 300,-20', 'nmos1.D motor1.−', 'motor1.+ diodo1.b', 'diodo1.a motor1.− 440,-240 300,-240', 'diodo1.b fonte1.+ 520,-340', 'fonte1.− nmos1.S 520,-20 300,-20', 'uno1.GND2 resistor2.b -20,130 200,130'], { codigo: MOTOR }) },
  { sobre: 'O Arduino liga uma carga de 12 V', projeto: () => monta('Relé com transistor', [['uno', 0, 0], ['resistor', 60, -160, 0, { r: 1000 }], ['npn', 180, -160], ['rele', 300, -260], ['diodo', 200, -260, 3], ['fonte', 460, -180, 1, { v: 12 }], ['resistor', 400, -300, 0, { r: 1000 }], ['led', 500, -300]],
    ['uno1.13 resistor1.a -120,-160', 'resistor1.b npn1.B', 'npn1.C rele1.A2', 'diodo1.a npn1.C', 'diodo1.b rele1.A1', 'uno1.5V rele1.A1 -40,150 -190,150 -190,-300 240,-300', 'npn1.E uno1.GND2 200,130 -20,130', 'rele1.COM fonte1.+', 'rele1.NA resistor2.a', 'resistor2.b led1.a', 'led1.b fonte1.− 560,-300 560,-140', 'fonte1.− npn1.E 460,-100 200,-100']) },
];

export const VAZIO_ARDUINO = 'void setup() {\n  \n}\n\nvoid loop() {\n  \n}\n';
