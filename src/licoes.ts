// Lições da área de estudos. As ementas vêm do PPC; a teoria é resumo próprio. Todo número é conferido em teste/licoes.test.ts.
// Escrita das contas: V_2 é índice, x^2 ou x^{…} é expoente, [a//b] é fração. Parágrafo que começa com "=" é fórmula.
import { EXEMPLOS, monta, type P } from './exemplos.ts';
import { CIENCIAS, COMPLEMENTOS } from './licoesCiencias.ts';
import { CONTROLE } from './licoesControle.ts';
import { ELETRONICA2 } from './licoesEletronica2.ts';
import { ENERGIA } from './licoesEnergia.ts';
import { ONDULATORIO } from './licoesOndas.ts';
import { EXATAS } from './licoesExatas.ts';
import { GERAIS } from './licoesGerais.ts';
import { INSTALACAO } from './licoesInstalacoes.ts';
import { POTENCIA } from './licoesPotencia.ts';
import { SINAIS } from './licoesSinais.ts';
import type { Projeto } from './projeto.ts';

export type Exercicio = { pergunta: string; resolucao: string } & (
  | { unidade: string; resposta: number; /** Erro relativo aceito; padrão 2 %. */ tol?: number }
  | { logica: string });
/** A prática é um circuito que abre no simulador ou uma calculadora, já com os valores da lição. */
export type Pratica = { texto: string; projeto: () => Projeto } | { texto: string; ferramenta: string; v?: Record<string, number | string> };
export interface Licao { id: string; titulo: string; teoria: string[]; pratica: Pratica; exercicios: Exercicio[] }

const exemplo = (nome: string) => () => EXEMPLOS.map((e) => e.projeto()).find((p) => p.nome === nome)!;
const PI = Math.PI;

/** Fonte com o + em cima, na coluna x; o terra fica no −. */
const fonte = (v: number): P[] => [['fonte', -240, 60, 1, { v }], ['terra', -240, 140]];
const BASE = 'terra1.terra fonte1.−';

const PWM = `// PWM de 40 % no pino 9; o RC deixa passar só a média
void setup() {
  pinMode(9, OUTPUT);
  analogWrite(9, 102);
}

void loop() {
}
`;
const TIMER = `// Timer 1 em modo CTC: uma interrupção a cada 0,5 s, sem delay
volatile unsigned int vezes = 0;

ISR(TIMER1_COMPA_vect) {
  digitalWrite(13, !digitalRead(13));
  vezes++;
}

void setup() {
  Serial.begin(9600);
  pinMode(13, OUTPUT);
  noInterrupts();
  TCCR1A = 0;
  TCCR1B = (1 << WGM12) | (1 << CS12);  // CTC, divisor 256
  TCNT1 = 0;
  OCR1A = 31249;                        // 16 MHz / 256 / 2 Hz - 1
  TIMSK1 = (1 << OCIE1A);
  interrupts();
}

void loop() {
  static unsigned int antes = 0;
  if (vezes != antes) {
    antes = vezes;
    Serial.println(antes);
  }
}
`;
const DEBOUNCE = `// Conta apertos do botão. Só aceita o nível que ficou parado por 20 ms
const int BOTAO = 2;
const unsigned long ESPERA = 20;
int estavel = HIGH, ultimo = HIGH;
unsigned long mudou = 0;
int apertos = 0;

void setup() {
  Serial.begin(9600);
  pinMode(BOTAO, INPUT_PULLUP);  // solto = HIGH, apertado = LOW
}

void loop() {
  int agora = digitalRead(BOTAO);
  if (agora != ultimo) {
    ultimo = agora;
    mudou = millis();
  }
  if (millis() - mudou >= ESPERA && agora != estavel) {
    estavel = agora;
    if (estavel == LOW) {
      apertos++;
      Serial.println(apertos);
    }
  }
}
`;
const SERIAL = `// Mede quanto tempo a serial leva para mandar um texto
const char TEXTO[] = "ABCDEFGHIJ";

void setup() {
  Serial.begin(9600);
}

void loop() {
  unsigned long inicio = micros();
  Serial.print(TEXTO);
  Serial.flush();  // espera o ultimo bit sair
  unsigned long fim = micros();
  Serial.print("  levou ");
  Serial.print(fim - inicio);
  Serial.println(" us");
  delay(1000);
}
`;

export const LICOES: Record<string, Licao[]> = {
  ELE15924: [
    { id: 'medir', titulo: 'Medir tensão e corrente', teoria: [
      'O voltímetro entra em paralelo: uma ponta em cada lado da peça. O amperímetro entra em série: abre-se o fio e a corrente passa por dentro dele.',
      'O instrumento ideal não muda o circuito. O voltímetro real tem resistência alta, mas não infinita; o amperímetro real tem resistência baixa, mas não nula. Trocar um pelo outro é o erro clássico: um amperímetro em paralelo com a fonte é um curto-circuito.',
      '= V = R · I',
      '= P = V · I',
      'Ao montar na bancada: energia desligada, confira a ligação, escolha a maior escala do instrumento e só então ligue.'],
      pratica: { texto: 'Rode e compare com a conta: a corrente é 12 V dividida pela soma dos resistores. Pare, toque em R2, mude o valor e rode de novo.', projeto: () => monta('Medir tensão e corrente', [...fonte(12), ['amperimetro', -80, 20], ['resistor', 20, 20, 0, { r: 1000 }], ['resistor', 100, 60, 1, { r: 2000 }], ['voltimetro', 220, 60, 1]],
        ['fonte1.+ amperimetro1.+', 'amperimetro1.− resistor1.a', 'resistor1.b resistor2.a', 'fonte1.− resistor2.b', 'voltimetro1.+ resistor2.a', 'voltimetro1.− resistor2.b', BASE]) },
      exercicios: [
        { pergunta: 'No circuito da prática, qual é a corrente no amperímetro?', unidade: 'A', resposta: 12 / 3000, resolucao: 'I = [12//1000 + 2000] = 4 mA. A corrente é a mesma nos dois resistores, porque estão em série.' },
        { pergunta: 'Um voltímetro com resistência interna de 10 kΩ é ligado em R2 (2 kΩ). Quanto ele lê?', unidade: 'V', resposta: 12 * (2000 / 1.2) / (1000 + 2000 / 1.2), resolucao: '2 kΩ em paralelo com 10 kΩ dá 1,667 kΩ. A leitura cai de 8 V para 12 · [1,667//1 + 1,667] = 7,5 V: o instrumento carregou o circuito.' }] },
    { id: 'led', titulo: 'LED e resistor', teoria: [
      'O LED não segue a lei de Ohm: a tensão nele quase não muda e a corrente cresce muito rápido. Por isso ele precisa de um resistor em série, que fixa a corrente.',
      '= R = [V_{fonte} − V_{LED}//I]',
      'A tensão do LED depende da cor: perto de 2 V no vermelho e de 3 V no azul e no branco. Uma corrente de 5 a 15 mA já acende bem um LED comum; 20 mA costuma ser o limite de uso contínuo.'],
      pratica: { texto: 'Rode e veja a corrente. Depois mude o resistor para 100 Ω e para 1 kΩ. Toque no LED e abra a curva I×V para ver por que a tensão quase não muda.', projeto: () => monta('LED e resistor', [...fonte(5), ['resistor', -60, 20, 0, { r: 330 }], ['amperimetro', 60, 20], ['led', 140, 60, 1], ['voltimetro', 260, 60, 1]],
        ['fonte1.+ resistor1.a', 'resistor1.b amperimetro1.+', 'amperimetro1.− led1.a', 'led1.b fonte1.−', 'voltimetro1.+ led1.a', 'voltimetro1.− led1.b', BASE]) },
      exercicios: [
        { pergunta: 'Fonte de 9 V, LED vermelho de 2 V, corrente desejada de 10 mA. Qual é o resistor?', unidade: 'Ω', resposta: 700, resolucao: 'R = [9 − 2//0,010] = 700 Ω. Na prática usa-se o valor comercial logo acima, 750 Ω ou 820 Ω. O LED do simulador tem 1,8 V nessa corrente, então a leitura dá um pouco mais que 10 mA.' },
        { pergunta: 'Que potência esse resistor dissipa?', unidade: 'W', resposta: 0.07, resolucao: 'P = R · I^2 = 700 · 0,010^2 = 70 mW. Um resistor de 1/8 W (125 mW) serve.' }] },
    { id: 'osciloscopio', titulo: 'Osciloscópio: pico, pico a pico e RMS', teoria: [
      'O osciloscópio mostra a tensão ao longo do tempo. V/div diz quanto vale cada quadro na vertical, e o tempo/div, na horizontal. O gatilho segura a imagem parada: ele começa cada tela quando o sinal cruza um nível.',
      'O valor eficaz (RMS) é a tensão contínua que aqueceria um resistor do mesmo jeito.',
      '= seno: V_{RMS} = [V_{pico}//√2]',
      '= triangular: V_{RMS} = [V_{pico}//√3]',
      '= quadrada simétrica: V_{RMS} = V_{pico}'],
      pratica: { texto: 'Rode, ligue os cursores e meça o período. Compare o RMS mostrado com o do voltímetro. Depois pare, toque no gerador e troque a onda.', projeto: () => monta('Pico e RMS', [['gerador', -160, 60, 1, { amp: 5, f: 60 }], ['terra', -160, 140], ['resistor', 0, 60, 1, { r: 1000 }], ['canal', 140, 60, 1], ['voltimetro', 240, 60, 1, { modo: 'rms' }]],
        ['gerador1.+ resistor1.a', 'gerador1.− resistor1.b', 'canal1.+ resistor1.a', 'canal1.− resistor1.b', 'voltimetro1.+ canal1.+', 'voltimetro1.− canal1.−', 'terra1.terra gerador1.−']) },
      exercicios: [
        { pergunta: 'Uma onda triangular vai de −6 V a +6 V. Qual é o valor RMS?', unidade: 'V', resposta: 6 / Math.sqrt(3), resolucao: 'V_{RMS} = [6//√3] = 3,46 V.' },
        { pergunta: 'A tomada tem 127 V RMS em seno. Qual é a tensão de pico?', unidade: 'V', resposta: 127 * Math.SQRT2, resolucao: 'V_{pico} = 127 · √2 = 179,6 V. É essa tensão que o isolamento e os diodos precisam aguentar.' }] },
  ],

  ELE15934: [
    { id: 'kirchhoff', titulo: 'Leis de Ohm e Kirchhoff', teoria: [
      'Lei das correntes: em um nó, a soma do que entra é igual à soma do que sai. Lei das tensões: dando uma volta fechada, a soma das tensões é zero.',
      '= série: R = R_1 + R_2',
      '= paralelo: R = [R_1 · R_2//R_1 + R_2]',
      '= divisor de tensão: V_2 = V · [R_2//R_1 + R_2]',
      '= divisor de corrente: I_2 = I · [R_1//R_1 + R_2]',
      'O divisor de tensão só vale sem carga: qualquer coisa ligada no meio entra em paralelo com R2.'],
      pratica: { texto: 'R2 e R3 estão em paralelo. Confira que a corrente do primeiro amperímetro se divide entre os dois, e que a tensão neles é a que falta para 12 V depois de R1.', projeto: () => monta('Kirchhoff na prática', [...fonte(12), ['amperimetro', -80, 20], ['resistor', 20, 20, 0, { r: 1000 }], ['resistor', 100, 60, 1, { r: 3000 }], ['resistor', 220, 60, 1, { r: 1500 }], ['amperimetro', 220, 140, 1], ['voltimetro', 360, 60, 1]],
        ['fonte1.+ amperimetro1.+', 'amperimetro1.− resistor1.a', 'resistor1.b resistor2.a', 'resistor2.a resistor3.a', 'resistor3.b amperimetro2.+', 'amperimetro2.− fonte1.− 220,200 -100,200 -100,100', 'resistor2.b fonte1.−', 'voltimetro1.+ resistor3.a', 'voltimetro1.− amperimetro2.− 360,180', BASE]) },
      exercicios: [
        { pergunta: 'No circuito da prática, com R1 = 1 kΩ, R2 = 3 kΩ e R3 = 1,5 kΩ, qual é a corrente em R3?', unidade: 'A', resposta: 4e-3, resolucao: 'R2 com R3 dá 1 kΩ, então a fonte entrega [12//2000] = 6 mA. O divisor de corrente manda 6 · [3//3 + 1,5] = 4 mA para R3.' },
        { pergunta: 'Um divisor com R1 = 10 kΩ e R2 = 10 kΩ em 10 V alimenta uma carga de 10 kΩ. Qual é a tensão na carga?', unidade: 'V', resposta: 10 / 3, resolucao: 'A carga em paralelo com R2 dá 5 kΩ: V = 10 · [5//10 + 5] = 3,33 V, e não 5 V.' }] },
    { id: 'nos-malhas', titulo: 'Tensões de nós e correntes de malha', teoria: [
      'Nós: escolha um terra, dê uma tensão desconhecida a cada nó restante e escreva a lei das correntes em cada um. Malhas: dê uma corrente a cada janela do circuito e escreva a lei das tensões em cada uma.',
      'Use nós quando houver poucos nós ou muitas fontes de corrente. Use malhas quando houver poucas malhas ou muitas fontes de tensão. Os dois dão o mesmo resultado.',
      '= nó V, ligado a E_1 por R_1, a E_2 por R_3 e ao terra por R_2:',
      '= [V − E_1//R_1] + [V//R_2] + [V − E_2//R_3] = 0'],
      pratica: { texto: 'Toque em Análise e depois em Equações: o app escreve o sistema pelos dois métodos, com os números. Resolva no papel antes de olhar a solução.', projeto: exemplo('Duas malhas') },
      exercicios: [
        { pergunta: 'Na prática, E1 = 10 V, E2 = 8 V, R1 = 2 Ω, R2 = 4 Ω e R3 = 6 Ω. Qual é a tensão do nó do meio?', unidade: 'V', resposta: (10 / 2 + 8 / 6) / (1 / 2 + 1 / 4 + 1 / 6), resolucao: 'V · (1/2 + 1/4 + 1/6) = 10/2 + 8/6, então V = [6,333//0,9167] = 6,91 V.' },
        { pergunta: 'Qual é a corrente que sai da fonte E1?', unidade: 'A', resposta: (10 - (10 / 2 + 8 / 6) / (1 / 2 + 1 / 4 + 1 / 6)) / 2, resolucao: 'I = [10 − 6,909//2] = 1,55 A.' }] },
    { id: 'superposicao', titulo: 'Linearidade e superposição', teoria: [
      'Em um circuito linear, a resposta a várias fontes é a soma das respostas a cada uma sozinha. Para desligar uma fonte de tensão, troque-a por um fio; para desligar uma de corrente, abra o circuito.',
      'Tensões e correntes se somam. Potências não: P depende do quadrado, então calcule a corrente total primeiro.'],
      pratica: { texto: 'Rode com as duas fontes e anote a leitura. Depois zere E2 (toque nela e ponha 0 V), rode, e faça o mesmo zerando só E1. As duas parciais somam a primeira leitura.', projeto: () => { const p = exemplo('Duas malhas')(), v = monta('', [['voltimetro', 0, 200]], []).pecas[0]; p.nome = 'Superposição'; v.rot = 1; v.x = 320; v.y = 60; p.pecas.push(v);
        p.fios.push({ a: { peca: 'voltimetro1', pino: '+' }, b: { peca: 'resistor2', pino: 'a' }, dobras: [[320, -60], [0, -60]] }, { a: { peca: 'voltimetro1', pino: '−' }, b: { peca: 'fonte2', pino: '−' }, dobras: [] }); return p; } },
      exercicios: [
        { pergunta: 'No mesmo circuito (10 V, 8 V, 2 Ω, 4 Ω, 6 Ω), quanto da tensão do nó vem só de E1?', unidade: 'V', resposta: (10 / 2) / (1 / 2 + 1 / 4 + 1 / 6), resolucao: 'Com E2 em curto, R2 e R3 ficam em paralelo: 2,4 Ω. V = 10 · [2,4//2 + 2,4] = 5,45 V.' },
        { pergunta: 'Um resistor de 2 Ω recebe 3 A de uma fonte e 1 A de outra, no mesmo sentido. Que potência ele dissipa?', unidade: 'W', resposta: 32, resolucao: 'I = 3 + 1 = 4 A e P = 2 · 4^2 = 32 W. Somar as potências separadas (18 + 2 = 20 W) dá errado.' }] },
    { id: 'thevenin', titulo: 'Thévenin, Norton e máxima potência', teoria: [
      'Visto de dois pontos, qualquer circuito linear equivale a uma fonte de tensão V_{th} em série com R_{th}, ou a uma fonte de corrente I_n em paralelo com a mesma resistência.',
      '= V_{th} = tensão em aberto',
      '= R_{th} = resistência vista com as fontes desligadas',
      '= I_n = [V_{th}//R_{th}]',
      '= maior potência na carga: R_L = R_{th} e P = [V_{th}^2//4 · R_{th}]',
      'Trocar uma forma pela outra é a transformação de fontes.'],
      pratica: { texto: 'Toque em Análise e em Thévenin: o app mostra o equivalente visto pela carga R3. Rode com R3 igual a Rth, depois com valores maiores e menores, e veja que a potência cai para os dois lados.', projeto: () => monta('Thévenin e carga', [...fonte(12), ['resistor', -60, 20, 0, { r: 6000 }], ['resistor', 40, 60, 1, { r: 3000 }], ['resistor', 160, 60, 1, { r: 2000 }], ['voltimetro', 280, 60, 1]],
        ['fonte1.+ resistor1.a', 'resistor1.b resistor2.a', 'resistor2.a resistor3.a', 'fonte1.− resistor2.b', 'resistor2.b resistor3.b', 'voltimetro1.+ resistor3.a', 'voltimetro1.− resistor3.b', BASE]) },
      exercicios: [
        { pergunta: 'Fonte de 12 V, R1 = 6 kΩ em série e R2 = 3 kΩ para o terra. Qual é a tensão de Thévenin vista em R2?', unidade: 'V', resposta: 4, resolucao: 'V_{th} = 12 · [3//6 + 3] = 4 V.' },
        { pergunta: 'E qual é a resistência de Thévenin?', unidade: 'Ω', resposta: 2000, resolucao: 'Com a fonte em curto, 6 kΩ e 3 kΩ ficam em paralelo: 2 kΩ.' },
        { pergunta: 'Qual é a maior potência que uma carga pode receber ali?', unidade: 'W', resposta: 2e-3, resolucao: 'P = [4^2//4 · 2000] = 2 mW, com carga de 2 kΩ.' }] },
    { id: 'fasores', titulo: 'Fasores e impedância', teoria: [
      'Em regime senoidal, toda tensão e corrente do circuito tem a mesma frequência. Basta guardar amplitude e fase: um número complexo, o fasor. Derivar vira multiplicar por jω, e as leis de Kirchhoff continuam valendo.',
      '= Z_R = R,   Z_L = jωL,   Z_C = [1//jωC]',
      '= ω = 2πf',
      '= V = Z · I',
      'No indutor a corrente atrasa 90° da tensão; no capacitor, adianta 90°.'],
      pratica: { texto: 'Rode e meça a defasagem entre os dois canais com os cursores: Δt vezes 360 vezes a frequência. Confira em Análise, Tensões, que mostra o diagrama fasorial.', projeto: () => monta('Fasores no RL', [['canal', -360, 60, 1], ['gerador', -240, 60, 1, { amp: 10, f: 60 }], ['terra', -240, 140], ['indutor', -60, 20, 0, { l: 0.1061 }], ['resistor', 40, 60, 1, { r: 30 }], ['canal', 180, 60, 1]],
        ['canal1.+ gerador1.+', 'canal1.− gerador1.−', 'gerador1.+ indutor1.a', 'indutor1.b resistor1.a', 'resistor1.b gerador1.−', 'canal2.+ resistor1.a', 'canal2.− resistor1.b', 'terra1.terra gerador1.−']) },
      exercicios: [
        { pergunta: 'Um resistor de 30 Ω está em série com um indutor de reatância 40 Ω. Qual é o módulo da impedância?', unidade: 'Ω', resposta: 50, resolucao: '|Z| = √(30^2 + 40^2) = 50 Ω.' },
        { pergunta: 'De quantos graus a corrente atrasa da tensão?', unidade: '°', resposta: Math.atan2(40, 30) * 180 / PI, resolucao: 'φ = arctg(40/30) = 53,1°.' },
        { pergunta: 'Qual é a reatância de um capacitor de 10 µF em 60 Hz, em módulo?', unidade: 'Ω', resposta: 1 / (2 * PI * 60 * 1e-5), resolucao: '[1//2π · 60 · 10^{−5}] = 265 Ω.' }] },
    { id: 'potencia', titulo: 'Potência e fator de potência', teoria: [
      'Com valores RMS e φ o ângulo entre tensão e corrente:',
      '= P = V · I · cos φ  (ativa, em W)',
      '= Q = V · I · sen φ  (reativa, em var)',
      '= S = V · I = √(P^2 + Q^2)  (aparente, em VA)',
      '= fator de potência = [P//S] = cos φ',
      'A potência ativa vira trabalho ou calor. A reativa vai e volta, mas ocupa os cabos. Um capacitor em paralelo com a carga indutiva fornece essa parte ali mesmo, e a corrente da rede cai sem mudar a potência ativa.',
      '= para corrigir até 1: C = [Q//ω · V^2]'],
      pratica: { texto: 'Rode com a chave aberta e anote corrente e potência. Feche a chave com um toque: o capacitor entra, a potência fica igual e a corrente cai. Espere alguns segundos para a leitura assentar.', projeto: () => monta('Correção do fator de potência', [['gerador', -340, 60, 1, { amp: 311.13, f: 60 }], ['terra', -340, 220], ['amperimetro', -180, 20, 0, { modo: 'rms' }], ['wattimetro', -60, 20], ['chave', 20, 60, 1], ['capacitor', 20, 140, 1, { c: 42.44e-6 }], ['resistor', 180, 60, 1, { r: 30 }], ['indutor', 180, 140, 1, { l: 0.1061 }]],
        ['gerador1.+ amperimetro1.+', 'amperimetro1.− wattimetro1.I+', 'wattimetro1.I+ wattimetro1.V+ -100,-20', 'wattimetro1.V− capacitor1.b -60,180', 'gerador1.− wattimetro1.V− -340,180 -60,180', 'wattimetro1.I− chave1.a', 'chave1.b capacitor1.a', 'chave1.a resistor1.a', 'resistor1.b indutor1.a', 'indutor1.b capacitor1.b', 'terra1.terra gerador1.−']) },
      exercicios: [
        { pergunta: 'Carga de 30 Ω em série com 40 Ω de reatância indutiva, em 220 V RMS. Qual é a potência ativa?', unidade: 'W', resposta: 30 * 4.4 ** 2, resolucao: 'I = [220//50] = 4,4 A e P = 30 · 4,4^2 = 580,8 W.' },
        { pergunta: 'Qual é o fator de potência?', unidade: '', resposta: 0.6, resolucao: 'cos φ = [30//50] = 0,6, atrasado.' },
        { pergunta: 'Que capacitor em paralelo leva o fator de potência a 1, em 60 Hz?', unidade: 'F', resposta: 40 * 4.4 ** 2 / (2 * PI * 60 * 220 ** 2), resolucao: 'Q = 40 · 4,4^2 = 774,4 var e C = [774,4//377 · 220^2] = 42,4 µF.' }] },
    { id: 'trifasico', titulo: 'Circuitos trifásicos', teoria: [
      'Três tensões iguais, defasadas de 120°. Na estrela há a tensão de fase, entre fase e neutro, e a de linha, entre duas fases.',
      '= V_L = √3 · V_F',
      '= P = √3 · V_L · I_L · cos φ  (carga equilibrada)',
      'Se a carga é equilibrada, as três correntes somam zero e o neutro não conduz: basta estudar uma fase, o equivalente monofásico. Se não é, a corrente de neutro é a soma fasorial das três.'],
      pratica: { texto: 'A terceira fase tem 20 Ω, e as outras 10 Ω. Rode e leia a corrente de neutro. Mude R3 para 10 Ω: ela some.', projeto: exemplo('Carga trifásica') },
      exercicios: [
        { pergunta: 'Rede de 220 V de linha, carga em estrela com 10 Ω por fase. Qual é a corrente de linha?', unidade: 'A', resposta: 220 / Math.sqrt(3) / 10, resolucao: 'V_F = [220//√3] = 127 V e I = [127//10] = 12,7 A.' },
        { pergunta: 'Qual é a potência total dessa carga?', unidade: 'W', resposta: 4840, resolucao: 'P = 3 · [127,02^2//10] = 4840 W.' },
        { pergunta: 'Com 10 Ω, 10 Ω e 20 Ω, qual é a corrente RMS no neutro?', unidade: 'A', resposta: 220 / Math.sqrt(3) / 20, resolucao: 'Três correntes de 12,7 A somariam zero. Falta metade de uma delas: 6,35 A.' }] },
  ],

  ELE15935: [
    { id: 'boole', titulo: 'Álgebra de Boole e De Morgan', teoria: [
      'As variáveis valem 0 ou 1. AB é E, A + B é OU, e A\' é a negação.',
      '= A + AB = A',
      '= A + A\'B = A + B',
      '= (A + B)(A + C) = A + BC',
      '= De Morgan: (AB)\' = A\' + B\'   e   (A + B)\' = A\'B\'',
      'De Morgan explica por que só portas NE, ou só portas NOU, bastam para montar qualquer circuito.'],
      pratica: { texto: 'Em cima, uma porta NE. Embaixo, um OU com as entradas negadas. Toque em A e B com o circuito rodando: as saídas são sempre iguais. Em Análise, Lógica, compare as duas colunas.', projeto: () => monta('De Morgan', [['nivel', -260, -80], ['nivel', -260, 40], ['ne', 60, -60], ['nao', -80, 60], ['nao', -80, 140], ['ou', 60, 100], ['indicador', 200, -60], ['indicador', 200, 100]],
        ['nivel1.Y ne1.A', 'nivel2.Y ne1.B -40,40 -40,-40', 'nivel1.Y nao1.A -180,-80 -180,60', 'nivel2.Y nao2.A -200,40 -200,140', 'nao1.Y ou1.A -20,60 -20,80', 'nao2.Y ou1.B -20,140 -20,120', 'ne1.Y indicador1.A', 'ou1.Y indicador2.A']) },
      exercicios: [
        { pergunta: 'Simplifique (A + B)(A + C).', logica: 'A + BC', resolucao: 'Abrindo: AA + AC + AB + BC = A(1 + C + B) + BC = A + BC.' },
        { pergunta: 'Escreva (AB\' + C)\' sem negar parênteses, na forma mais simples em soma de produtos.', logica: "A'C' + BC'", resolucao: "(AB')' · C' = (A' + B)C' = A'C' + BC'." }] },
    { id: 'karnaugh', titulo: 'Mapa de Karnaugh', teoria: [
      'O mapa é a tabela-verdade redesenhada para que casas vizinhas mudem uma variável só. Dois 1 vizinhos eliminam uma variável, quatro eliminam duas, oito eliminam três.',
      'Faça grupos de 1, 2, 4 ou 8, os maiores possíveis, até cobrir todos os 1. As bordas se encontram: a primeira coluna é vizinha da última, e o mesmo vale para as linhas.',
      'Entradas que nunca acontecem são indiferentes (X): conte como 1 quando ajudarem a aumentar um grupo.'],
      pratica: { texto: 'Abra Análise, Lógica, e veja o mapa das duas saídas do somador. No campo de cima, digite outra função, como m(0,2,8,10) ou AB + A\'C, e faça os grupos no papel antes.', projeto: exemplo('Somador completo com portas') },
      exercicios: [
        { pergunta: 'Simplifique a função de três variáveis A, B, C com mintermos m(1, 3, 5, 7).', logica: 'C', resolucao: 'Os quatro 1 têm C = 1 com A e B em todos os valores: F = C.' },
        { pergunta: 'Simplifique a função de A, B, C, D com mintermos m(0, 2, 8, 10).', logica: "B'D'", resolucao: "São os quatro cantos do mapa, vizinhos pelas bordas: F = B'D'." },
        { pergunta: 'Simplifique a função de A, B, C com mintermos m(3, 5, 6, 7), o vai-um do somador.', logica: 'AB + AC + BC', resolucao: 'Três pares que usam a casa 7: AB + AC + BC. A saída é 1 quando pelo menos duas entradas são 1.' }] },
    { id: 'combinacionais', titulo: 'Blocos combinacionais', teoria: [
      'A saída depende só das entradas de agora. Os blocos mais usados são o somador, o decodificador e o multiplexador.',
      '= somador completo: S = A ⊕ B ⊕ C   e   C_{sai} = AB + AC + BC',
      'Um multiplexador de 8 para 1 realiza qualquer função de três variáveis: ligue as variáveis na seleção e copie a coluna da tabela-verdade nas entradas D0 a D7.'],
      pratica: { texto: 'O 74151 faz o vai-um do somador: D3, D5, D6 e D7 estão em 5 V, os mintermos da função. Troque as ligações para fazer outra função e confira em Análise, Lógica.', projeto: () => monta('Função com multiplexador', [['fonte', -280, -20, 1, { v: 5 }], ['terra', -280, 60], ['nivel', -240, 120], ['nivel', -240, 180], ['nivel', -240, 240], ['ci74151', 0, 0], ['indicador', 160, -20]],
        ['fonte1.+ ci741511.D3', 'ci741511.D5 fonte1.+ -120,-20 -120,-60', 'ci741511.D6 ci741511.D5 -120,0 -120,-20', 'ci741511.D7 ci741511.D6 -120,20 -120,0', 'nivel1.Y ci741511.C -160,120 -160,80', 'nivel2.Y ci741511.B -140,180 -140,60', 'nivel3.Y ci741511.A -120,240 -120,40', 'ci741511.Y indicador1.A', 'fonte1.− terra1.terra']) },
      exercicios: [
        { pergunta: 'Um somador de 4 bits soma 11 e 6. Que número aparece nas saídas S4 a S1?', unidade: '', resposta: 1, tol: 0, resolucao: '11 + 6 = 17 = 16 + 1. O vai-um C4 fica em 1 e S mostra 1.' },
        { pergunta: 'Escreva a soma S = A ⊕ B só com E, OU e negação.', logica: "A'B + AB'", resolucao: "Vale 1 quando as entradas são diferentes: A'B + AB'." }] },
    { id: 'flip-flops', titulo: 'Flip-flops e divisor de frequência', teoria: [
      'O flip-flop guarda um bit e só muda na borda do relógio. Entre bordas, a saída fica parada.',
      '= D: Q^+ = D',
      '= T: Q^+ = T ⊕ Q',
      '= JK: Q^+ = JQ\' + K\'Q',
      'Um flip-flop T com T = 1 inverte a cada borda, e a saída tem metade da frequência do relógio. Com n em cadeia:',
      '= f_{sai} = [f_{relógio}//2^n]',
      'Esse contador em cadeia é assíncrono: cada estágio espera o anterior, e por um instante aparecem contagens erradas.'],
      pratica: { texto: 'Relógio de 8 Hz e três flip-flops T. Meça a frequência de cada traço com os cursores: 4, 2 e 1 Hz.', projeto: () => monta('Divisor de frequência', [['nivel', -200, -20, 0, { on: 1 }], ['relogio', -200, 80, 0, { f: 8 }], ...[0, 1, 2].map((k): P => ['fft', 240 * k, 0]), ...[0, 1, 2].map((k): P => ['sonda', 240 * k + 100, 200, 1])],
        ['nivel1.Y fft1.T', 'relogio1.CLK fft1.CLK -120,80 -120,20', ...[1, 2].flatMap((k) => [`fft${k}.Q' fft${k + 1}.CLK`, `nivel1.Y fft${k + 1}.T -100,-20 -100,-120 ${240 * k - 80},-120 ${240 * k - 80},-20`]), ...[0, 1, 2].map((k) => `fft${k + 1}.Q sonda${k + 1}.A ${240 * k + 100},-20`)], { osc: { base: 0.2, gatilho: 2 } }) },
      exercicios: [
        { pergunta: 'Um relógio de 1 MHz passa por 10 flip-flops T em cadeia. Qual é a frequência na última saída?', unidade: 'Hz', resposta: 1e6 / 1024, resolucao: '[10^6//2^{10}] = 976,6 Hz.' },
        { pergunta: 'Quantos flip-flops são precisos para tirar 1 Hz de um cristal de 32 768 Hz?', unidade: '', resposta: 15, tol: 0, resolucao: '2^{15} = 32 768. É por isso que relógios usam esse cristal.' }] },
    { id: 'contador', titulo: 'Contador síncrono', teoria: [
      'No contador síncrono todos os flip-flops recebem o mesmo relógio e mudam juntos. O projeto segue sempre os mesmos passos: diagrama de estados, tabela de estados, entradas de cada flip-flop, simplificação.',
      'Para contar em binário, um bit deve inverter quando todos os bits abaixo dele são 1:',
      '= J_0 = K_0 = 1',
      '= J_1 = K_1 = Q_0',
      '= J_2 = K_2 = Q_0Q_1',
      '= J_3 = K_3 = Q_0Q_1Q_2',
      'Um contador de N estados precisa de n flip-flops, com 2^n ≥ N.'],
      pratica: { texto: 'Compare os traços com a tabela de estados. Ligue os cursores: a leitura mostra o número formado por D3 a D0 em cada instante.', projeto: exemplo('Contador síncrono de 4 bits') },
      exercicios: [
        { pergunta: 'Quantos flip-flops tem o menor contador de 1000 estados?', unidade: '', resposta: 10, tol: 0, resolucao: '2^9 = 512 não basta; 2^{10} = 1024 basta.' },
        { pergunta: 'Um contador de 0 a 5 com saídas C, B e A (A é o bit mais baixo) deve voltar a zero depois do 5. Os estados 6 e 7 não acontecem. Qual é a expressão mais simples que vale 1 só no estado 5?', logica: 'CA', resolucao: 'O 5 é C = 1, B = 0, A = 1. O 7 nunca acontece e pode contar como 1, então B sai: CA. Confira digitando m(5) + d(6,7) em Análise, Lógica.' }] },
  ],

  ELE15940: [
    { id: 'amp-op', titulo: 'Amplificador operacional', teoria: [
      'Com realimentação negativa e sem saturar, valem duas regras: as entradas não puxam corrente, e as tensões das duas entradas são iguais (curto virtual).',
      '= inversor: G = − [R_2//R_1]',
      '= não inversor: G = 1 + [R_2//R_1]',
      '= somador: V_s = −R_f · ([V_1//R_1] + [V_2//R_2])',
      'O amp-op real satura perto da alimentação, e o ganho cai em frequência: o produto de ganho por banda é constante.'],
      pratica: { texto: 'O ganho é −10: a saída aparece invertida e dez vezes maior. Aumente a entrada até a saída achatar, e veja a que tensão ela satura.', projeto: exemplo('Amplificador inversor') },
      exercicios: [
        { pergunta: 'Um inversor tem R1 = 1 kΩ e R2 = 22 kΩ. A entrada tem 0,2 V de pico. Qual é o pico da saída, em módulo?', unidade: 'V', resposta: 4.4, resolucao: '|G| = 22 e a saída tem 22 · 0,2 = 4,4 V de pico.' },
        { pergunta: 'No não inversor com os mesmos resistores, qual é o ganho?', unidade: '', resposta: 23, resolucao: 'G = 1 + 22 = 23.' }] },
    { id: 'primeira-ordem', titulo: 'Transitório de primeira ordem', teoria: [
      'Um capacitor não muda de tensão em um salto, nem um indutor muda de corrente. Com um só deles, a resposta é uma exponencial entre o valor inicial e o final:',
      '= x(t) = x_f + (x_0 − x_f) · e^{−t/τ}',
      '= τ = R · C   ou   τ = [L//R]',
      'Em um τ a resposta fez 63,2 % do caminho; em cinco, mais de 99 %. R é a resistência de Thévenin vista pelo capacitor ou pelo indutor.'],
      pratica: { texto: 'Rode e ponha um cursor em 1 ms, que é um τ: a tensão deve ser 3,16 V. Depois mude R ou C e refaça a conta antes de rodar.', projeto: exemplo('Carga do capacitor') },
      exercicios: [
        { pergunta: 'Um capacitor de 1 µF, descarregado, carrega por 2,2 kΩ com 5 V. Qual é a tensão nele em 2 ms?', unidade: 'V', resposta: 5 * (1 - Math.exp(-2 / 2.2)), resolucao: 'τ = 2,2 ms e v = 5 · (1 − e^{−2/2,2}) = 2,99 V.' },
        { pergunta: 'Nesse circuito, em quanto tempo a tensão chega a 4 V?', unidade: 's', resposta: 2.2e-3 * Math.log(5), resolucao: 't = τ · ln([5//5 − 4]) = 2,2 ms · 1,609 = 3,54 ms.' }] },
    { id: 'segunda-ordem', titulo: 'Transitório de segunda ordem', teoria: [
      'Com L e C juntos, a energia pode ir de um para o outro e a resposta pode oscilar. No RLC em série:',
      '= ω_0 = [1//√(LC)]',
      '= α = [R//2L]',
      '= ζ = [α//ω_0] = [R//2] · √([C//L])',
      'ζ < 1: subamortecido, oscila. ζ = 1: crítico, o mais rápido sem passar do ponto. ζ > 1: superamortecido, lento. Ao degrau, o subamortecido passa do valor final em:',
      '= sobressinal = e^{−πζ/√(1 − ζ²)}'],
      pratica: { texto: 'Meça o pico com o cursor. Aumente R para 200 Ω: é o amortecimento crítico, e a tensão deixa de passar de 5 V.', projeto: () => monta('RLC ao degrau', [...fonte(5), ['resistor', -60, 20, 0, { r: 100 }], ['indutor', 60, 20, 0, { l: 0.01 }], ['capacitor', 140, 60, 1, { c: 1e-6 }], ['canal', 260, 60, 1]],
        ['fonte1.+ resistor1.a', 'resistor1.b indutor1.a', 'indutor1.b capacitor1.a', 'capacitor1.b fonte1.−', 'canal1.+ capacitor1.a', 'canal1.− capacitor1.b', BASE], { osc: { base: 2e-4, doInicio: true } }) },
      exercicios: [
        { pergunta: 'RLC em série com L = 10 mH e C = 1 µF. Que resistência dá amortecimento crítico?', unidade: 'Ω', resposta: 200, resolucao: 'R = 2 · √([L//C]) = 2 · √(10^4) = 200 Ω.' },
        { pergunta: 'Com R = 100 Ω e degrau de 5 V, qual é o pico de tensão no capacitor?', unidade: 'V', resposta: 5 * (1 + Math.exp(-PI * 0.5 / Math.sqrt(0.75))), resolucao: 'ζ = 0,5, sobressinal de 16,3 %, pico de 5 · 1,163 = 5,82 V.' }] },
    { id: 'frequencia', titulo: 'Resposta em frequência e Bode', teoria: [
      'A função de transferência é a saída dividida pela entrada, em função de s. Com s = jω ela diz quanto cada frequência é amplificada e defasada. Para o RC passa-baixas:',
      '= H(s) = [1//1 + sRC]',
      '= f_c = [1//2πRC]',
      '= em dB: 20 · log_{10}|H|',
      'No corte o ganho é 0,707, ou −3 dB, e a fase é −45°. Acima dele, cada polo derruba 20 dB por década.'],
      pratica: { texto: 'Abra Análise, Bode. Deslize o dedo até −3 dB e leia a frequência: 1,59 kHz. Rode no tempo com o gerador nessa frequência e confira a amplitude.', projeto: () => monta('Passa-baixas RC', [['gerador', -240, 60, 1, { amp: 1, f: 1591.5 }], ['terra', -240, 140], ['resistor', -60, 20, 0, { r: 1000 }], ['capacitor', 40, 60, 1, { c: 1e-7 }], ['canal', 160, 60, 1]],
        ['gerador1.+ resistor1.a', 'resistor1.b capacitor1.a', 'capacitor1.b gerador1.−', 'canal1.+ capacitor1.a', 'canal1.− capacitor1.b', 'terra1.terra gerador1.−'], { osc: { base: 1e-4 } }) },
      exercicios: [
        { pergunta: 'Com C = 100 nF, que resistor dá corte em 1 kHz?', unidade: 'Ω', resposta: 1 / (2 * PI * 1000 * 1e-7), resolucao: 'R = [1//2π · 1000 · 10^{−7}] = 1,59 kΩ.' },
        { pergunta: 'Qual é o ganho, em dB, uma década acima do corte?', unidade: 'dB', resposta: -10 * Math.log10(101), resolucao: '|H| = [1//√(1 + 10^2)] = 0,0995, ou −20,04 dB.' }] },
    { id: 'ressonancia', titulo: 'Ressonância e filtros passa-faixa', teoria: [
      'Na ressonância as reatâncias de L e C se anulam e o circuito vira só R. No RLC em série, com a saída no resistor:',
      '= f_0 = [1//2π√(LC)]',
      '= banda = [R//2πL]',
      '= Q = [f_0//banda] = [1//R] · √([L//C])',
      'Q alto é filtro seletivo. Também é tensão alta: em L e em C aparece Q vezes a tensão da fonte.'],
      pratica: { texto: 'Em Análise, Bode, o app mostra o pico, a banda e o Q. Mude R para 3 Ω e veja a curva estreitar.', projeto: exemplo('Filtro RLC') },
      exercicios: [
        { pergunta: 'Qual é a frequência de ressonância com L = 1 mH e C = 1 µF?', unidade: 'Hz', resposta: 1 / (2 * PI * Math.sqrt(1e-9)), resolucao: '[1//2π√(10^{−9})] = 5,03 kHz.' },
        { pergunta: 'Com R = 10 Ω em série, qual é o Q?', unidade: '', resposta: Math.sqrt(1000) / 10, resolucao: 'Q = [1//10] · √(1000) = 3,16.' }] },
    { id: 'quadripolos', titulo: 'Quadripolos', teoria: [
      'Um quadripolo tem uma porta de entrada e uma de saída, e é descrito por quatro números, sem olhar por dentro. Com os parâmetros Z:',
      '= V_1 = z_{11} · I_1 + z_{12} · I_2',
      '= V_2 = z_{21} · I_1 + z_{22} · I_2',
      'Para achar z_{11} e z_{21}, aplique corrente na entrada com a saída aberta. Para z_{12} e z_{22}, troque os lados. No circuito T, com R1 na entrada, R2 no meio e R3 na saída:',
      '= z_{11} = R_1 + R_2,   z_{12} = z_{21} = R_2,   z_{22} = R_2 + R_3',
      'Em cascata é mais fácil usar os parâmetros ABCD: as matrizes se multiplicam.'],
      pratica: { texto: 'Entram 10 mA pela porta 1, com a porta 2 aberta. As leituras divididas por 10 mA são z11 e z21. Passe a fonte para o outro lado para achar z12 e z22.', projeto: () => monta('Parâmetros Z', [['voltimetro', -380, 60, 1], ['corrente', -260, 60, 1, { i: 0.01 }], ['terra', -260, 140], ['resistor', -60, 20, 0, { r: 100 }], ['resistor', 0, 60, 1, { r: 200 }], ['resistor', 160, 20, 0, { r: 300 }], ['voltimetro', 260, 60, 1]],
        ['voltimetro1.+ corrente1.sai', 'voltimetro1.− corrente1.entra', 'corrente1.sai resistor1.a', 'resistor1.b resistor2.a', 'resistor2.a resistor3.a', 'resistor3.b voltimetro2.+', 'corrente1.entra resistor2.b', 'resistor2.b voltimetro2.−', 'terra1.terra corrente1.entra']) },
      exercicios: [
        { pergunta: 'Circuito T com R1 = 100 Ω, R2 = 200 Ω e R3 = 300 Ω. Quanto vale z22?', unidade: 'Ω', resposta: 500, resolucao: 'Com a entrada aberta, a corrente da saída passa por R3 e R2: 500 Ω.' },
        { pergunta: 'Com 10 mA na entrada e uma carga de 500 Ω na saída, qual é a tensão na carga?', unidade: 'V', resposta: 1, resolucao: 'A corrente se divide entre R2 (200 Ω) e R3 mais a carga (800 Ω): I = 10 · [200//1000] = 2 mA, e V = 500 · 0,002 = 1 V.' }] },
  ],

  ELE15942: [
    { id: 'saida-digital', titulo: 'Saída digital e carga simples', teoria: [
      'Um pino de saída do ATmega328P põe 0 V ou 5 V no circuito. A folha de dados garante os níveis até 20 mA por pino; 40 mA é o limite absoluto. Acima disso, use um transistor.',
      'delay(ms) para tudo e espera. Para fazer duas coisas ao mesmo tempo, compare millis() com o instante da última troca, sem parar o laço.',
      '= frequência = [1000//t_{ligado} + t_{desligado}]  (tempos em ms)'],
      pratica: { texto: 'Rode e veja o LED. Troque os tempos, e depois reescreva o laço com millis() no lugar de delay().', projeto: exemploBlinkLicao },
      exercicios: [
        { pergunta: 'O laço liga o pino, espera delay(250), desliga e espera delay(750). Qual é a frequência?', unidade: 'Hz', resposta: 1, resolucao: 'O período é 250 + 750 = 1000 ms, então 1 Hz.' },
        { pergunta: 'Pino em 5 V, resistor de 220 Ω e LED vermelho de 2 V. Qual é a corrente?', unidade: 'A', resposta: 3 / 220, tol: 0.05, resolucao: 'I = [5 − 2//220] = 13,6 mA, abaixo dos 20 mA. No simulador aparece um pouco menos, porque a saída do pino também tem resistência.' }] },
    { id: 'botao', titulo: 'Botão, pull-up e debounce', teoria: [
      'Uma entrada solta não vale 0 nem 1. O pull-up, um resistor para 5 V, garante o nível alto com o botão solto; apertar liga o pino ao terra. O INPUT_PULLUP usa um resistor que já existe dentro do chip, de 20 a 50 kΩ.',
      'O contato mecânico repica por alguns milissegundos, e o programa vê vários apertos. O debounce aceita um nível novo só depois que ele fica parado por um tempo, em geral de 10 a 50 ms.'],
      pratica: { texto: 'Aperte o botão com o programa rodando e veja a contagem na serial. O botão do simulador não repica; o da bancada sim. Tire o teste dos 20 ms e experimente na placa real para ver a diferença.', projeto: () => monta('Botão com debounce', [['uno', 0, 0], ['botao', 100, -180, 1]], ['uno1.2 botao1.b', 'botao1.a uno1.GND -140,-220'], { codigo: DEBOUNCE }) },
      exercicios: [
        { pergunta: 'Com pull-up externo de 10 kΩ em 5 V, que corrente passa enquanto o botão está apertado?', unidade: 'A', resposta: 5e-4, resolucao: 'I = [5//10 000] = 0,5 mA.' },
        { pergunta: 'O programa lê o pino a cada 1 ms. Quantas leituras iguais seguidas mostram que o nível ficou parado por 5 ms?', unidade: '', resposta: 6, tol: 0, resolucao: 'São 6: entre seis leituras há cinco intervalos de 1 ms.' }] },
    { id: 'adc', titulo: 'Conversor analógico-digital', teoria: [
      'O ATmega328P converte de 0 V à tensão de referência em 10 bits, de 0 a 1023.',
      '= leitura = parte inteira de [V · 1024//V_{ref}]',
      '= um degrau = [V_{ref}//1024] = 4,9 mV em 5 V',
      'Cada conversão leva 13 ciclos do relógio do conversor. Com o ajuste do Arduino, 16 MHz / 128 = 125 kHz, são 104 µs, ou cerca de 9600 leituras por segundo.'],
      pratica: { texto: 'Deslize o potenciômetro com o programa rodando e compare a serial com a conta.', projeto: exemplo('Potenciômetro na serial') },
      exercicios: [
        { pergunta: 'Que número analogRead devolve com 2 V na entrada e referência de 5 V?', unidade: '', resposta: 409, tol: 0.003, resolucao: '[2 · 1024//5] = 409,6, e o conversor corta a fração: 409.' },
        { pergunta: 'O LM35 dá 10 mV por °C. Com referência de 1,1 V, quantos graus vale um degrau do conversor?', unidade: '°C', resposta: 1.1 / 1024 / 0.01, resolucao: '[1,1//1024] = 1,07 mV, ou 0,107 °C. Com 5 V seria 0,49 °C.' }] },
    { id: 'pwm', titulo: 'PWM como saída analógica', teoria: [
      'O PWM liga e desliga o pino depressa. A carga lenta (motor, LED visto pelo olho, filtro RC) responde à média.',
      '= V_{média} = V_{cc} · [n//255]   com analogWrite(pino, n)',
      'Nos pinos 9 e 10 do Uno a frequência é 490 Hz. Um filtro RC com corte bem abaixo disso entrega uma tensão quase contínua: um conversor D/A barato e lento.'],
      pratica: { texto: 'O canal 1 está depois do filtro. Espere meio segundo e confira o voltímetro: 2 V. Diminua o capacitor para 1 µF e veja a ondulação crescer.', projeto: () => monta('PWM com filtro RC', [['uno', 0, 0], ['resistor', 60, -180, 0, { r: 10000 }], ['capacitor', 160, -140, 1, { c: 1e-5 }], ['voltimetro', 280, -140, 1], ['canal', 420, -140, 1]],
        ['uno1.9 resistor1.a -40,-180', 'resistor1.b capacitor1.a', 'capacitor1.b uno1.GND2 200,-100 200,130 -20,130', 'voltimetro1.+ capacitor1.a', 'voltimetro1.− capacitor1.b', 'canal1.+ voltimetro1.+', 'canal1.− voltimetro1.−'], { codigo: PWM, osc: { base: 0.1 } }) },
      exercicios: [
        { pergunta: 'Que tensão média sai com analogWrite(9, 102), em 5 V?', unidade: 'V', resposta: 2, resolucao: '5 · [102//255] = 2 V.' },
        { pergunta: 'Um motor de 6 V é alimentado por 9 V com PWM. Que ciclo de trabalho, em %, dá média de 6 V?', unidade: '%', resposta: 200 / 3, resolucao: '[6//9] = 66,7 %.' }] },
    { id: 'serial', titulo: 'Porta serial', teoria: [
      'Na serial assíncrona não há fio de relógio: os dois lados combinam a taxa. Cada byte vai com um bit de início, 8 de dados e um de parada (8N1).',
      '= tempo de um byte = [10//taxa]',
      'O receptor se acerta no bit de início e lê no meio de cada bit. Uma diferença de taxa de uns poucos por cento já corrompe os dados.'],
      pratica: { texto: 'O programa mede quanto levou para mandar 10 letras. Compare com a conta. Depois troque 9600 por 19200 no código e refaça.', projeto: () => monta('Tempo da serial', [['uno', 0, 0]], [], { codigo: SERIAL }) },
      exercicios: [
        { pergunta: 'Quanto tempo leva um texto de 20 caracteres a 9600 bits/s, 8N1?', unidade: 's', resposta: 200 / 9600, resolucao: '20 · [10//9600] = 20,8 ms.' },
        { pergunta: 'A 115 200 bits/s, quantos bytes por segundo passam no máximo?', unidade: '', resposta: 11520, resolucao: '[115 200//10] = 11 520 bytes por segundo.' }] },
    { id: 'interrupcao', titulo: 'Interrupção de tempo', teoria: [
      'O temporizador conta sozinho e chama uma função no instante certo, mesmo que o laço esteja ocupado. É a base dos sistemas dirigidos por tempo e dos núcleos multitarefa.',
      '= OCR = [16 MHz//divisor · f] − 1',
      'O divisor do timer 1 pode ser 1, 8, 64, 256 ou 1024, e OCR1A tem 16 bits: no máximo 65 535. A rotina deve ser curta, e a variável dividida com o laço precisa de volatile.'],
      pratica: { texto: 'O LED troca duas vezes por segundo e não há delay no laço. Mude OCR1A para dobrar a frequência. Em Depurar, ponha uma parada dentro da ISR.', projeto: () => { const p = exemploBlinkLicao(); p.nome = 'Interrupção do timer'; p.codigo = TIMER; return p; } },
      exercicios: [
        { pergunta: 'Que valor de OCR1A dá uma interrupção a cada 100 ms com divisor 64?', unidade: '', resposta: 24999, tol: 0, resolucao: '[16 000 000//64 · 10] − 1 = 24 999.' },
        { pergunta: 'Qual é o maior período que o timer 1 dá com divisor 1024?', unidade: 's', resposta: 65536 * 1024 / 16e6, resolucao: '65 536 · [1024//16 000 000] = 4,19 s.' }] },
    { id: '8086', titulo: '8086: registradores e memória', teoria: [
      'O 8086 tem registradores de 16 bits e barramento de endereço de 20 bits. O endereço físico junta dois registradores:',
      '= endereço = segmento · 16 + deslocamento',
      'CS aponta o código, DS os dados e SS a pilha. Cada um enxerga 64 KB de cada vez. Um mesmo endereço físico pode ser escrito de vários jeitos.'],
      pratica: { texto: 'Avance com Passo e acompanhe BX, CX e AL na aba CPU. Antes de cada passo, diga o que vai mudar.', projeto: exemplo('8086: soma de um vetor') },
      exercicios: [
        { pergunta: 'Com DS = 1234h e deslocamento 0010h, qual é o endereço físico? Pode responder em hexadecimal, com h no fim.', unidade: '', resposta: 0x12350, tol: 0, resolucao: '1234h · 10h = 12340h; somando 0010h, 12350h (74 576 em decimal).' },
        { pergunta: 'Quanto fica em AL depois de mov al, 200 e add al, 100?', unidade: '', resposta: 44, tol: 0, resolucao: '300 não cabe em 8 bits: 300 − 256 = 44, e o flag de vai-um (CF) fica em 1.' }] },
    { id: '8255', titulo: 'Porta paralela com o 8255', teoria: [
      'O 8255 dá ao processador três portas de 8 bits: A, B e C. Uma palavra escrita no registro de controle diz quem é entrada e quem é saída. No modo 0, o mais simples:',
      '= bit 7 = 1;  bit 4 = A;  bit 3 = C alta;  bit 1 = B;  bit 0 = C baixa',
      'Em cada porta, 1 é entrada e 0 é saída. Os bits 6, 5 e 2 escolhem o modo e ficam em 0. Depois, IN e OUT leem e escrevem nas portas.'],
      pratica: { texto: 'O programa lê quatro chaves na porta B e acende os LEDs da porta A. Ache a palavra de controle no código e inverta a lógica dos LEDs com NOT.', projeto: exemplo('8086: chaves e LEDs') },
      exercicios: [
        { pergunta: 'Qual é a palavra de controle para A saída, B entrada e C saída, no modo 0? Pode responder em hexadecimal, com h no fim.', unidade: '', resposta: 0x82, tol: 0, resolucao: '1000 0010 em binário: 82h, ou 130.' },
        { pergunta: 'E para as três portas como entrada?', unidade: '', resposta: 0x9b, tol: 0, resolucao: '1001 1011 em binário: 9Bh, ou 155.' }] },
  ],

  ELE15943: [
    { id: 'retificador', titulo: 'Diodo e retificador', teoria: [
      'O diodo conduz em um sentido só, com uns 0,7 V de queda no silício. No retificador de meia onda, só o semiciclo positivo chega à carga:',
      '= V_{média} = [V_{pico}//π]  (diodo ideal, sem capacitor)',
      'O capacitor segura a tensão entre os picos. Enquanto ele alimenta a carga sozinho, a tensão cai:',
      '= ondulação ≈ [V_{pico}//R · C · f]  (meia onda, quando é pequena)',
      'Em onda completa o capacitor recarrega duas vezes por ciclo, e a ondulação cai pela metade.'],
      pratica: { texto: 'Meça a ondulação com os cursores. Troque o capacitor para 1000 µF: ela cai umas dez vezes, e o diodo passa a conduzir em pulsos mais curtos e mais altos.', projeto: exemplo('Retificador de meia onda') },
      exercicios: [
        { pergunta: 'Seno de 12 V de pico, meia onda, diodo ideal, sem capacitor. Qual é a tensão média na carga?', unidade: 'V', resposta: 12 / PI, resolucao: '[12//π] = 3,82 V.' },
        { pergunta: 'Com 11,3 V de pico na carga, R = 1 kΩ, C = 1000 µF e 60 Hz, qual é a ondulação aproximada?', unidade: 'V', resposta: 11.3 / 60, tol: 0.06, resolucao: '[11,3//1000 · 10^{−3} · 60] = 0,19 V.' }] },
    { id: 'zener', titulo: 'Regulador com zener', teoria: [
      'Polarizado ao contrário, o zener segura a tensão perto de V_Z. O resistor em série leva a diferença, e a corrente se divide entre o zener e a carga:',
      '= I_R = [V_{ent} − V_Z//R]',
      '= I_Z = I_R − I_L',
      'Ele só regula se sobrar corrente para o zener no pior caso: entrada mínima com carga máxima. E precisa aguentar o caso oposto: P_Z = V_Z · I_Z com entrada máxima e sem carga.'],
      pratica: { texto: 'O amperímetro mostra a corrente do zener. Diminua a carga R2 até ele zerar: a partir daí a tensão cai, e o circuito é só um divisor.', projeto: () => monta('Regulador com zener', [...fonte(12), ['resistor', -60, 20, 0, { r: 470 }], ['zener', 40, 60, 3], ['amperimetro', 40, 140, 1], ['resistor', 160, 60, 1, { r: 1000 }], ['voltimetro', 280, 60, 1]],
        ['fonte1.+ resistor1.a', 'resistor1.b zener1.b', 'zener1.a amperimetro1.+', 'amperimetro1.− fonte1.− 40,200 -80,200 -80,100', 'resistor2.a zener1.b', 'resistor2.b amperimetro1.− 160,180', 'voltimetro1.+ resistor2.a', 'voltimetro1.− resistor2.b', BASE]) },
      exercicios: [
        { pergunta: 'Entrada de 12 V, resistor de 470 Ω, zener de 5,1 V e carga de 1 kΩ. Qual é a corrente no zener?', unidade: 'A', resposta: 6.9 / 470 - 5.1e-3, tol: 0.03, resolucao: 'I_R = [12 − 5,1//470] = 14,7 mA, I_L = 5,1 mA, sobra I_Z = 9,58 mA.' },
        { pergunta: 'Qual é a menor carga, em ohms, que ainda fica regulada nesse circuito?', unidade: 'Ω', resposta: 5.1 / (6.9 / 470), resolucao: 'Com I_Z = 0, toda a corrente vai para a carga: [5,1//0,01468] = 347 Ω. Na prática deixe uma folga de alguns miliampères no zener.' }] },
    { id: 'polarizacao', titulo: 'Polarização do transistor', teoria: [
      'Na região ativa, uma corrente pequena na base controla a do coletor:',
      '= I_C = β · I_B',
      '= V_{BE} ≈ 0,7 V',
      'β varia muito de um transistor para outro, então o bom projeto não depende dele. Com divisor na base e resistor no emissor, a tensão da base fica firme e R_E fixa a corrente:',
      '= V_B ≈ V_{CC} · [R_2//R_1 + R_2]',
      '= I_C ≈ [V_B − 0,7//R_E]',
      'Confira no fim: V_{CE} maior que uns 0,3 V, senão está saturado.'],
      pratica: { texto: 'Em Análise, Tensões, veja o ponto de operação. Toque no transistor, mude β de 200 para 100 e veja como IC quase não muda.', projeto: exemplo('Emissor comum') },
      exercicios: [
        { pergunta: 'VCC = 12 V, R1 = 47 kΩ, R2 = 10 kΩ, RE = 1 kΩ. Desprezando a corrente de base e com VBE = 0,7 V, qual é IC?', unidade: 'A', resposta: (120 / 57 - 0.7) / 1000, tol: 0.03, resolucao: 'V_B = 12 · [10//57] = 2,11 V e I_C = [2,11 − 0,7//1000] = 1,41 mA.' },
        { pergunta: 'Com RC = 2,2 kΩ, qual é a tensão no coletor?', unidade: 'V', resposta: 12 - 2200 * (120 / 57 - 0.7) / 1000, tol: 0.03, resolucao: 'V_C = 12 − 2200 · 0,00141 = 8,91 V: longe da saturação.' }] },
    { id: 'pequenos-sinais', titulo: 'Modelo de pequenos sinais', teoria: [
      'Para variações pequenas em volta do ponto de operação, o transistor vira um circuito linear:',
      '= g_m = [I_C//V_T]   com V_T ≈ 25,85 mV',
      '= r_{π} = [β//g_m]',
      '= r_o = [V_A//I_C]',
      'No emissor comum com o emissor aterrado para o sinal:',
      '= A_v = −g_m · (R_C ∥ r_o)',
      'O sinal na base precisa ficar bem abaixo de V_T, uns 5 mV, para a conta valer.'],
      pratica: { texto: 'Abra Análise, Bode e leia o ganho na faixa do meio. Em Tensões, confira gm e rπ. No tempo, aumente o gerador para 50 mV e veja a saída deformar.', projeto: exemplo('Emissor comum') },
      exercicios: [
        { pergunta: 'Com IC = 1 mA e RC = 4,7 kΩ, desprezando ro, qual é o módulo do ganho?', unidade: '', resposta: 4.7 / 0.02585, tol: 0.04, resolucao: 'g_m = [1//25,85] = 38,7 mS e |A_v| = 0,0387 · 4700 = 182.' },
        { pergunta: 'Com β = 200 e IC = 1 mA, quanto vale rπ?', unidade: 'Ω', resposta: 200 * 25.85, tol: 0.04, resolucao: 'r_{π} = [200//0,0387] = 5,17 kΩ.' }] },
    { id: 'chave', titulo: 'Transistor como chave', teoria: [
      'Na chave, o transistor fica cortado ou saturado. Para saturar com folga, a base recebe mais corrente do que β pediria, em geral o dobro ou mais:',
      '= I_B = 2 · [I_C//β]',
      '= R_B = [V_{pino} − 0,7//I_B]',
      'Carga indutiva (relé, motor) não deixa a corrente parar de repente. Sem um diodo em paralelo com ela, a tensão no coletor dispara e queima o transistor.'],
      pratica: { texto: 'Rode e acompanhe a cadeia: o pino liga o transistor, que liga o relé, que liga a carga de 12 V. Apague o diodo e rode: o app avisa da tensão que queimaria o transistor.', projeto: exemplo('Relé com transistor') },
      exercicios: [
        { pergunta: 'Relé de 5 V com bobina de 70 Ω. Qual é a corrente no coletor, desprezando a queda no transistor?', unidade: 'A', resposta: 5 / 70, resolucao: '[5//70] = 71,4 mA: demais para o pino do Arduino, tranquilo para o transistor.' },
        { pergunta: 'Com β = 100 e o dobro da corrente mínima de base, qual é o resistor de base para um pino de 5 V?', unidade: 'Ω', resposta: 4.3 / (2 * 5 / 70 / 100), tol: 0.03, resolucao: 'I_B = 2 · [71,4//100] = 1,43 mA e R_B = [4,3//0,00143] = 3 kΩ.' }] },
  ],
  ...SINAIS,
  ...CONTROLE,
  ...POTENCIA,
  ...ELETRONICA2,
  ...ENERGIA, ...INSTALACAO, ...ONDULATORIO,
  ...EXATAS, ...CIENCIAS, ...GERAIS,
};
for (const [cod, ls] of Object.entries(COMPLEMENTOS)) LICOES[cod].push(...ls);

function exemploBlinkLicao(): Projeto { return EXEMPLOS[0].projeto(); }
