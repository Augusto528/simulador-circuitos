// Três componentes em JSON. Servem de exemplo no pedido ao chat e de teste do formato.
export const ACS712 = {
  formato: 'simulador-componente', versao: 1, nome: 'Sensor de corrente ACS712 5 A', sigla: 'U', descricao: 'Mede de −5 A a 5 A e devolve 185 mV por ampere em torno de VCC/2.',
  largura: 160, altura: 120, cor: 'azul',
  pinos: [{ nome: 'IP+', lado: 'esquerda' }, { nome: 'IP-', lado: 'esquerda' }, { nome: 'VCC', lado: 'direita' }, { nome: 'OUT', lado: 'direita' }, { nome: 'GND', lado: 'direita' }],
  desenho: [
    { forma: 'retangulo', x: -20, y: -20, largura: 40, altura: 30, cor: 'preto', raio: 3 },
    { forma: 'texto', x: 0, y: -5, texto: 'ACS712', cor: 'branco', tamanho: 9 },
    { forma: 'texto', x: 0, y: 40, texto: '{(V(IP+) - V(IP-)) / 0.0012:2} A', cor: 'branco', tamanho: 13 },
  ],
  interno: [{ peca: 'resistor', liga: { a: 'IP+', b: 'IP-' }, valores: { r: 0.0012 } }, { peca: 'resistor', liga: { a: 'VCC', b: 'GND' }, valores: { r: 500 } }],
  saidas: [{ pino: 'OUT', tensao: 'limita(V(VCC) / 2 + 0.185 * (V(IP+) - V(IP-)) / 0.0012, 0, V(VCC))', resistencia: 2 }],
  teste: {
    pecas: [{ id: 'F1', peca: 'fonte', valores: { v: 5 } }, { id: 'I1', peca: 'corrente', valores: { i: 2 } }, { id: 'T1', peca: 'terra' }],
    fios: [['F1.+', 'X.VCC'], ['F1.−', 'X.GND'], ['T1.terra', 'X.GND'], ['I1.sai', 'X.IP+'], ['I1.entra', 'X.IP-'], ['X.IP-', 'X.GND']],
    mede: [{ em: 0.001, pino: 'X.OUT', valor: 2.87, tolerancia: 0.01 }, { em: 0.003, pino: 'X.OUT', valor: 1.945, tolerancia: 0.01 }],
    muda: [{ em: 0.002, peca: 'I1', campo: 'i', valor: -3 }],
  },
};

export const CD4017 = {
  formato: 'simulador-componente', versao: 1, nome: 'Contador Johnson CD4017', sigla: 'U', descricao: 'A cada subida de CLK a saída em 1 anda uma posição, de Q0 a Q9. RST em 1 volta a Q0; EN em 1 congela.',
  largura: 120, cor: 'preto',
  pinos: [
    ...['VDD', 'CLK', 'EN', 'RST', 'CO', 'GND'].map((nome) => ({ nome, lado: 'esquerda' })), ...Array.from({ length: 10 }, (_, i) => ({ nome: `Q${i}`, lado: 'direita' }))],
  desenho: [{ forma: 'texto', x: 0, y: 0, texto: '4017', cor: 'branco', tamanho: 16 }, { forma: 'texto', x: 0, y: 24, texto: 'Q{q}', cor: 'amarelo', tamanho: 14 }],
  memoria: { q: 0 },
  interno: [{ peca: 'resistor', liga: { a: 'VDD', b: 'GND' }, valores: { r: 100000 } }],
  regras: [{ quando: 'sobe(CLK) && !alto(EN)', faz: { q: '(q + 1) % 10' } }, { quando: 'alto(RST)', faz: { q: '0' } }],
  saidas: [...Array.from({ length: 10 }, (_, i) => ({ pino: `Q${i}`, tensao: `se(q == ${i}, V(VDD), 0)`, resistencia: 400 })), { pino: 'CO', tensao: 'se(q < 5, V(VDD), 0)', resistencia: 400 }],
  teste: {
    pecas: [{ id: 'F1', peca: 'fonte', valores: { v: 5 } }, { id: 'G1', peca: 'relogio', valores: { f: 1000 } }, { id: 'T1', peca: 'terra' }],
    fios: [['F1.+', 'X.VDD'], ['F1.−', 'X.GND'], ['T1.terra', 'X.GND'], ['G1.CLK', 'X.CLK'], ['X.EN', 'X.GND'], ['X.RST', 'X.GND']],
    mede: [{ em: 0.0002, pino: 'X.Q0', valor: 5 }, { em: 0.0007, pino: 'X.Q1', valor: 5 }, { em: 0.0057, pino: 'X.Q6', valor: 5 }, { em: 0.0057, pino: 'X.CO', valor: 0 }, { em: 0.0097, pino: 'X.Q0', valor: 5 }],
  },
};

export const LM75 = {
  formato: 'simulador-componente', versao: 1, nome: 'Sensor de temperatura LM75', sigla: 'U', descricao: 'Sensor I2C no endereço 0x48. O registrador 0 traz a temperatura em dois bytes, em passos de 0,5 °C. OS vai a 0 quando passa do limite.',
  largura: 160, altura: 120,
  pinos: [{ nome: 'VCC', lado: 'esquerda' }, { nome: 'GND', lado: 'esquerda' }, { nome: 'SDA', lado: 'direita' }, { nome: 'SCL', lado: 'direita' }, { nome: 'OS', lado: 'direita' }],
  campos: [{ id: 'temp', rotulo: 'Temperatura', unidade: '°C', padrao: 25, min: -55, max: 125, barra: true }, { id: 'endereco', rotulo: 'Endereço', opcoes: ['72', '73', '74', '75'], padrao: '72' }],
  desenho: [{ forma: 'texto', x: 0, y: -30, texto: 'LM75', tamanho: 14 }, { forma: 'texto', x: 0, y: 0, texto: '{temp:1} °C', tamanho: 18, cor: 'vermelho' }],
  memoria: { registrador: 0, limite: 80, valor: 0 },
  regras: [{ faz: { valor: 'piso(temp * 2) & 511' } }],
  interno: [{ peca: 'resistor', liga: { a: 'VCC', b: 'GND' }, valores: { r: 20000 } }],
  saidas: [{ pino: 'OS', tensao: 0, resistencia: 50, ligada: 'temp > limite' }],
  i2c: {
    endereco: 'endereco',
    aoEscrever: [{ quando: 'indice == 0', faz: { registrador: 'byte & 3' } }, { quando: 'indice == 1 && registrador == 3', faz: { limite: 'byte' } }],
    aoLer: 'registrador == 0 ? (indice == 0 ? valor >> 1 : (valor & 1) << 7) : registrador == 3 ? (indice == 0 ? limite : 0) : 0',
  },
  teste: {
    valores: { temp: 27.5 },
    pecas: [{ id: 'U1', peca: 'uno' }, { id: 'R1', peca: 'resistor', valores: { r: 10000 } }],
    fios: [['U1.5V', 'X.VCC'], ['U1.GND2', 'X.GND'], ['U1.A4', 'X.SDA'], ['U1.A5', 'X.SCL'], ['R1.a', 'X.VCC'], ['R1.b', 'X.OS']],
    codigo: '#include <Wire.h>\n\nvoid setup() {\n  Serial.begin(9600);\n  Wire.begin();\n}\n\nvoid loop() {\n  Wire.beginTransmission(0x48);\n  Wire.write(0);\n  Wire.endTransmission();\n  Wire.requestFrom(0x48, 2);\n  int bruto = (Wire.read() << 8) | Wire.read();\n  Serial.println(bruto / 256.0, 1);\n  delay(100);\n}\n',
    muda: [{ em: 0.15, peca: 'X', campo: 'temp', valor: 90 }],
    mede: [{ em: 0.1, serial: '27.5' }, { em: 0.1, pino: 'X.OS', valor: 5 }, { em: 0.3, serial: '90.0' }, { em: 0.3, pino: 'X.OS', valor: 0 }],
  },
};
export const PRONTOS = [ACS712, CD4017, LM75];
