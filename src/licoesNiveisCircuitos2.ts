// Segunda leva de exercícios por nível, na sequência de licoesNiveisCircuitos.ts.
import { da, f, n, type PorNivel } from './licoesTreino.ts';

const PI = Math.PI;
const DESLOCA_8086 = `; Multiplica por 8 deslocando 3 casas
org 100h
      mov ax, 25
      mov cl, 3
      shl ax, cl
      hlt
`;

export const CIRCUITOS2: Record<string, PorNivel> = {
  ELE15924: {
    iniciante: [
      n('Três pilhas de 1,5 V estão em série. Qual é a tensão total?', 'V', 4.5, 'Em série as tensões se somam: 3 · 1,5 = 4,5 V.'),
      n('Um resistor tem as faixas marrom, preto e vermelho. Qual é o valor?', 'Ω', 1000, 'Marrom = 1, preto = 0 e vermelho = 2 zeros: 10 · 10^2 = 1000 Ω.'),
      n('O canal está em 2 V por divisão e o seno ocupa 6 divisões de pico a pico. Qual é a tensão de pico?', 'V', 6, 'Pico a pico: 6 · 2 = 12 V. O pico é a metade: 6 V.')],
    mediano: [
      n('Um resistor é amarelo, violeta, laranja e dourado (5 %). Qual é o menor valor que ele pode ter?', 'Ω', 44650, 'Amarelo 4, violeta 7, laranja 3 zeros: 47 kΩ. Com −5 %: 47 000 · 0,95 = 44 650 Ω.'),
      n('Um multímetro tem erro de 0,5 % da leitura mais 2 dígitos, e na escala usada o dígito vale 10 mV. Lendo 12 V, qual é o erro máximo?', 'V', 0.08, '0,5 % de 12 V são 0,06 V e 2 dígitos são 0,02 V. Total de 0,08 V.'),
      n('Dois senos de 50 Hz aparecem com 2 ms de diferença na tela. Qual é a defasagem, em graus?', '°', 36, 'O período é 20 ms. [2//20] · 360 = 36°.', 'Em 50 Hz, cada milissegundo vale 18°. Então 2 ms valem 36°.')],
    dificil: [
      n('Um voltímetro de 1 MΩ fica em paralelo com o resistor desconhecido. Lê-se 10 V, e a corrente total é 20 µA. Quanto vale o resistor?', 'Ω', 1e6, 'O voltímetro puxa [10//10^6] = 10 µA. Sobram 10 µA no resistor: R = [10//10^{−5}] = 1 MΩ. Sem o desconto, daria 500 kΩ.', 'O conjunto vale [10//20 · 10^{−6}] = 500 kΩ. Para dois em paralelo darem a metade de 1 MΩ, o outro tem de ser igual: 1 MΩ.'),
      n('Um osciloscópio tem 100 MHz de banda. Qual é o menor tempo de subida que ele mostra, por t = [0,35//B]?', 's', 3.5e-9, 't = [0,35//10^8] = 3,5 ns. O 0,35 vem de ln 9 dividido por 2π, a subida de 10 a 90 % de um RC.'),
      n('O osciloscópio tem 3 ns de tempo de subida e mostra 5 ns. Qual é o tempo de subida do sinal?', 's', 4e-9, 'Os tempos se somam em quadratura: t = √(5^2 − 3^2) = 4 ns.')],
    desafio: [
      n('Três LEDs brancos de 3,2 V em série levam um resistor calculado para 20 mA com a bateria do carro em 14,4 V. Qual é a corrente quando ela está em 12 V?', 'A', 0.01, 'R = [14,4 − 9,6//0,020] = 240 Ω. Com 12 V: [12 − 9,6//240] = 10 mA. A tensão caiu 17 % e a corrente, a metade: por isso faróis de LED usam fonte de corrente.', 'A corrente é proporcional à sobra de tensão. A sobra passa de 4,8 para 2,4 V, a metade, e a corrente vai de 20 para 10 mA.'),
      n('A média de N medidas reduz o ruído aleatório por √N. Quantas medidas reduzem o ruído a um décimo?', '', 100, '√N = 10, então N = 100. O erro sistemático, porém, não diminui.'),
      n('Um sinal fica em 5 V durante 30 % do período e em zero no resto. Qual é o valor eficaz verdadeiro (CA + CC)?', 'V', 5 * Math.sqrt(0.3), 'V_{RMS} = √(0,3 · 5^2) = 5 · √0,3 = 2,74 V. A média seria 1,5 V.', da('ELE15924', 'osciloscopio', 'O voltímetro está em RMS. Compare com a média trocando o modo dele.', { 'gerador1.onda': 'quadrada', 'gerador1.amp': 2.5, 'gerador1.dc': 2.5, 'gerador1.ciclo': 30 }))],
  },
  ELE15934: {
    iniciante: [
      n('Passam 2 A durante 1 minuto. Quanta carga atravessou o fio, em coulombs?', '', 120, 'Q = I · t = 2 · 60 = 120 C.'),
      n('Qual é a resistência de 100 Ω, 220 Ω e 330 Ω em série?', 'Ω', 650, '100 + 220 + 330 = 650 Ω.'),
      n('Um divisor de 9 V tem R1 = 1 kΩ em cima e R2 = 2 kΩ embaixo. Qual é a tensão em R2?', 'V', 6, 'V = 9 · [2//1 + 2] = 6 V.', da('ELE15924', 'medir', 'Rode e leia o voltímetro.', { 'fonte1.v': 9 }), 'A corrente é [9//3000] = 3 mA, e 3 mA · 2 kΩ = 6 V.')],
    mediano: [
      n('Uma fonte de 12 V alimenta um nó por 2 Ω. Do nó saem 6 Ω para o terra, e uma fonte de corrente injeta 1 A nele. Qual é a tensão do nó?', 'V', 10.5, 'Nós: [V − 12//2] + [V//6] = 1. Multiplicando por 6: 3V − 36 + V = 6 e V = 10,5 V.', 'Superposição: só a fonte de tensão dá 12 · [6//8] = 9 V. Só a de corrente dá 1 · (2 em paralelo com 6) = 1,5 V. Soma: 10,5 V.'),
      n('Três resistores de 90 Ω formam um triângulo. Quanto vale cada braço da estrela equivalente?', 'Ω', 30, 'Com braços iguais, R_Y = [R_{Δ}//3] = 30 Ω.', 'Entre dois terminais do triângulo há 90 em paralelo com 180, que dá 60 Ω. Na estrela são dois braços em série: 60 / 2 = 30 Ω.'),
      n('Uma fonte de 12 V tem 3 Ω em série. Qual é a corrente do equivalente de Norton?', 'A', 4, 'É a corrente de curto: I_N = [12//3] = 4 A, em paralelo com os mesmos 3 Ω.')],
    dificil: [
      n('Uma carga consome 2 kW com fator de potência 0,8 atrasado. Quantos var ela puxa?', '', 1500, 'S = [2000//0,8] = 2500 VA. Q = √(2500^2 − 2000^2) = 1500 var.', 'Com cos φ = 0,8, tg φ = 0,75. Q = P · tg φ = 2000 · 0,75 = 1500 var.'),
      n('Um resistor de 100 Ω está em paralelo com um capacitor de 100 Ω de reatância. Qual é o módulo da impedância?', 'Ω', 100 / Math.SQRT2, 'Y = 0,01 + j0,01, com módulo 0,01414. |Z| = [1//0,01414] = 70,7 Ω.', 'Z = [100 · (−j100)//100 − j100]. Os módulos: [10 000//141,4] = 70,7 Ω.'),
      n('Na medição trifásica com dois wattímetros, eles leem 4 kW e 2 kW. Qual é o fator de potência da carga equilibrada?', '', Math.sqrt(3) / 2, 'P = 6 kW e Q = √3 · (4 − 2) = 3,46 kvar. tg φ = 0,577, φ = 30° e cos φ = 0,866.')],
    desafio: [
      n('Uma fonte de 12 V chega ao nó por 4 Ω, com corrente I_x. Do nó saem 6 Ω para o terra, e uma fonte controlada injeta nele mais 0,5 · I_x. Qual é a tensão do nó?', 'V', 4.5 / (1 / 6 + 0.375), 'No nó: [V//6] = 1,5 · I_x, com I_x = [12 − V//4]. Então [V//6] = 0,375 · (12 − V), e V = [4,5//0,5417] = 8,31 V.'),
      n('Uma escada infinita repete 1 Ω em série e 1 Ω para o terra. Qual é a resistência vista na entrada?', 'Ω', (1 + Math.sqrt(5)) / 2, 'Tirar um degrau não muda uma escada infinita: R = 1 + [R//1 + R]. Daí R^2 − R − 1 = 0 e R = 1,618 Ω, a razão áurea.', 'Some degrau por degrau: 2, depois 1,667, depois 1,625, 1,619… A sequência para em 1,618 Ω.'),
      n('O neutro de uma casa 220/127 V se rompe. Numa fase há 10 Ω de carga e na outra, 40 Ω. Que tensão aparece na carga de 40 Ω?', 'V', 176, 'Sem o neutro, as duas ficam em série em 220 V: 220 · [40//50] = 176 V. A carga leve, feita para 127 V, queima.', da('ELE15924', 'medir', 'Em corrente contínua a divisão é a mesma: 220 V, 10 Ω e 40 Ω.', { 'fonte1.v': 220, 'resistor1.r': 10, 'resistor2.r': 40 }))],
  },
  ELE15935: {
    iniciante: [
      f('Simplifique A + AB.', 'A', 'A(1 + B) = A: é a absorção.'),
      f('Simplifique AA\' + B.', 'B', 'AA\' é sempre 0, e sobra B.'),
      n('Quanto vale 3Fh em decimal?', '', 63, '3 · 16 + 15 = 63.', 'Em binário é 00111111: seis bits em 1, ou 64 − 1 = 63.')],
    mediano: [
      f('Escreva (A\'B\')\' sem negar parênteses.', 'A + B', 'De Morgan troca o E por OU e nega cada parte: A + B.'),
      f('Simplifique A + A\'B + A\'B\'C.', 'A + B + C', 'A + A\'X = A + X, com X = B + B\'C. De novo, B + B\'C = B + C. Resultado: A + B + C.'),
      n('Quantos bits são precisos para numerar 500 posições?', '', 9, '2^8 = 256 é pouco e 2^9 = 512 chega: 9 bits.')],
    dificil: [
      f('Simplifique a função de A, B, C com mintermos m(1, 3, 7), sabendo que o 5 nunca acontece.', 'C', 'Contando o 5 como 1, os quatro ímpares formam um grupo: F = C.', da('ELE15935', 'karnaugh', 'Em Análise, Lógica, digite m(1,3,7) d(5).')),
      f('Simplifique a função de A, B, C, D com mintermos m(4, 5, 6, 7, 12, 13).', 'A\'B + BC\'', 'A linha 4 a 7 dá A\'B. O quadrado 4, 5, 12, 13 dá BC\'. F = A\'B + BC\'.'),
      n('Quantos estados tem um contador Johnson de 5 flip-flops?', '', 10, 'A saída negada do último volta ao primeiro: enche de 1 em 5 passos e esvazia em mais 5. São 2 · 5 = 10 estados.')],
    desafio: [
      f('Um número de 4 bits ABCD (A é o mais alto) é comparado com 10. Qual é a forma mínima da saída que vale 1 quando ele é 10 ou mais?', 'AB + AC', 'De 12 a 15, AB. Para 10 e 11, A = 1 e C = 1. F = AB + AC. É o teste de vai-um do somador BCD.'),
      f('Simplifique AB + A\'C + BC.', 'AB + A\'C', 'BC é o termo de consenso: se B = C = 1, um dos outros dois já vale 1. F = AB + A\'C.', 'BC = BC(A + A\') = ABC + A\'BC. O primeiro é absorvido por AB e o segundo por A\'C.'),
      n('Uma LUT de 3 entradas de uma FPGA pode ser gravada com quantas funções lógicas diferentes?', '', 256, 'A tabela tem 2^3 = 8 linhas, e cada uma pode valer 0 ou 1: 2^8 = 256.')],
  },
  ELE15940: {
    iniciante: [
      n('Um amp-op não inversor tem 1 kΩ para o terra e 4 kΩ da saída para a entrada −. Qual é o ganho?', '', 5, 'A = 1 + [4//1] = 5.'),
      n('Que energia guarda um indutor de 10 mH com 2 A, em joules?', '', 0.02, 'W = [L · I^2//2] = [0,01 · 4//2] = 0,02 J.'),
      n('Qual é a frequência de corte de um filtro com R = 100 Ω e L = 10 mH?', 'Hz', 100 / (2 * PI * 0.01), 'f = [R//2π·L] = [100//0,0628] = 1592 Hz.')],
    mediano: [
      n('Um capacitor com 10 V se descarrega com τ = 1 s. Quanto resta em 2 s?', 'V', 10 * Math.exp(-2), 'V = 10 · e^{−2} = 1,35 V.', 'A cada constante de tempo sobra 36,8 %: 10 → 3,68 → 1,35 V.'),
      n('Um integrador inversor tem R = 10 kΩ, C = 100 nF e entrada de 1 V. Com que rapidez a saída varia, em V/s, em módulo?', '', 1000, '[dV_o//dt] = [V_i//R·C] = [1//10^{−3}] = 1000 V/s.', 'A corrente de entrada, [1//10^4] = 0,1 mA, carrega o capacitor: [I//C] = [10^{−4}//10^{−7}] = 1000 V/s.'),
      n('F(s) = [6//s(s + 2)]. Para que valor f(t) tende quando t cresce?', '', 3, 'Valor final: s · F(s) com s = 0 dá [6//2] = 3.', 'Em frações parciais, F = [3//s] − [3//s + 2], ou f(t) = 3 · (1 − e^{−2t}), que tende a 3.')],
    dificil: [
      n('Um RLC em paralelo tem R = 1 kΩ, L = 10 mH e C = 1 µF. Qual é o Q?', '', 10, 'ω_0 = 10^4 rad/s, e no paralelo Q = [R//ω_0 · L] = [1000//100] = 10.', 'Pela admitância: Q = ω_0 · C · R = 10^4 · 10^{−6} · 10^3 = 10.'),
      n('Um quadripolo tem 10 Ω em série e depois 20 Ω para o terra. Dois iguais são ligados em cascata. Quanto vale o parâmetro A do conjunto?', '', 2.75, 'Cada um tem A = 1,5, B = 10, C = 0,05 e D = 1. No produto, A = 1,5 · 1,5 + 10 · 0,05 = 2,75.', 'A é a tensão de entrada para 1 V na saída aberta. Subindo a escada: corrente de 0,05 A no fim, nó do meio com 1,5 V, mais 0,075 A, e entrada de 1,5 + 10 · 0,125 = 2,75 V.'),
      n('Um capacitor de 1 µF já tem 2 V quando é ligado a 10 V por 1 kΩ. Qual é a tensão depois de 1 ms?', 'V', 10 - 8 / Math.E, 'v(t) = v_{final} + (v_{inicial} − v_{final}) · e^{−t/τ} = 10 − 8 · e^{−1} = 7,06 V.')],
    desafio: [
      n('Um amplificador de instrumentação tem dois resistores de 10 kΩ e R_g = 200 Ω no primeiro estágio, com o segundo de ganho 1. Qual é o ganho?', '', 101, 'A corrente em R_g atravessa os três resistores: G = 1 + [2 · 10 000//200] = 101.'),
      n('Um capacitor carrega de 0 a E e outro descarrega de E a 0, os dois com τ = 1 s. Em que instante as tensões são iguais?', 's', Math.LN2, '1 − e^{−t} = e^{−t}, então e^{−t} = [1//2] e t = ln 2 = 0,693 s.'),
      n('Uma onda quadrada de 0 a 5 V, com período igual a τ, alimenta um RC há muito tempo. Qual é o pico da tensão no capacitor?', 'V', 5 / (1 + Math.exp(-0.5)), 'Em regime, o vale vira pico em meio período: V_p = 5 − (5 − V_v) · e^{−0,5} e V_v = V_p · e^{−0,5}. Resolvendo: V_p = [5//1 + e^{−0,5}] = 3,11 V.', 'Por simetria em torno de 2,5 V, pico e vale somam 5 V. Com V_v = 0,6065 · V_p, sai V_p = [5//1,6065] = 3,11 V.', da('ELE15940', 'frequencia', 'Quadrada de 1 kHz com τ = 1 ms. Rode e leia o máximo no canal depois de algumas constantes de tempo.', { 'gerador1.onda': 'quadrada', 'gerador1.amp': 2.5, 'gerador1.dc': 2.5, 'gerador1.f': 1000, 'capacitor1.c': 1e-6 }))],
  },
  ELE15942: {
    iniciante: [
      n('Quanto vale A5h em decimal?', '', 165, '10 · 16 + 5 = 165.'),
      n('millis() conta milissegundos em 32 bits. Em quantos dias ele volta a zero?', '', 2 ** 32 / 86400000, '2^{32} ms = 4 294 967 s. Dividindo por 86 400: 49,7 dias.'),
      n('Um pino de 3,3 V acende um LED de 2 V com 5 mA. Qual é o resistor?', 'Ω', 260, 'R = [3,3 − 2//0,005] = 260 Ω. O comercial acima é 270 Ω.')],
    mediano: [
      n('Um servo vai de 0 a 180° com pulsos de 1 a 2 ms. Que pulso o leva a 45°?', 's', 1.25e-3, '45° é um quarto do curso: 1 + 0,25 = 1,25 ms.'),
      n('O eco de um HC-SR04 dura 1166 µs. A que distância está o objeto, em metros, com som a 343 m/s?', '', 343 * 1166e-6 / 2, 'O som vai e volta: d = [343 · 1166 · 10^{−6}//2] = 0,200 de metro, ou 20 cm.', 'O som leva 29 µs por centímetro, 58 µs contando a volta. [1166//58] = 20 cm, ou 0,2 de metro.'),
      n('Que valor inteiro vai em UBRR para 9600 bits/s com 16 MHz? UBRR = [f//16 · taxa] − 1.', '', 103, '[16 · 10^6//16 · 9600] − 1 = 103,2. Arredonda para 103, e a taxa real fica 0,2 % acima.')],
    dificil: [
      n('Um nó de sensor gasta 20 mA durante 1 s a cada 10 s e dorme com 0,1 mA no resto. Quantas horas dura uma bateria de 1000 mAh?', '', 1000 / 2.09, 'Corrente média: [20 · 1 + 0,1 · 9//10] = 2,09 mA. [1000//2,09] = 478 horas, uns 20 dias.'),
      n('Somar 4 vezes mais amostras dá 1 bit a mais de resolução, se houver ruído. Quantos bits a mais dão 16 amostras?', '', 2, '16 = 4^2: são 2 bits, e um conversor de 10 bits passa a render 12.'),
      n('Que OCR1A dá uma interrupção por milissegundo com divisor 8 e relógio de 16 MHz?', '', 1999, 'O timer conta a 2 MHz, 2000 passos por milissegundo. Como o zero também conta, OCR1A = 1999.')],
    desafio: [
      n('Quatro dígitos multiplexados devem piscar a 60 Hz cada um. Quanto tempo cada dígito fica aceso por vez?', 's', 1 / 240, 'A varredura completa dura [1//60] = 16,7 ms, dividida por 4: 4,17 ms.'),
      n('No 8086, AX tem 25 e sofre shl ax, cl com CL = 3. Quanto fica em AX, em decimal?', '', 200, 'Cada casa para a esquerda multiplica por 2: 25 · 2^3 = 200. É bem mais rápido que MUL.', da('ELE15942', '8086', 'Rode passo a passo e veja os bits andarem em AX.', {}, DESLOCA_8086), 'Em binário: 11001 vira 11001000, que é 128 + 64 + 8 = 200.'),
      n('Três tarefas periódicas gastam 1 ms a cada 4 ms, 2 ms a cada 6 ms e 1 ms a cada 8 ms. Que porcentagem do processador elas ocupam?', '%', 100 * (1 / 4 + 1 / 3 + 1 / 8), '[1//4] + [2//6] + [1//8] = 0,708, ou 70,8 %. Como fica abaixo de 78 %, o limite para três tarefas com prioridade pela taxa, todas cumprem o prazo.')],
  },
  ELE15943: {
    iniciante: [
      n('Um zener de 5,1 V conduz 40 mA. Quanta potência ele dissipa?', 'W', 0.204, 'P = 5,1 · 0,040 = 0,204 W.'),
      n('LED azul de 3,2 V, fonte de 5 V e 15 mA. Qual é o resistor?', 'Ω', 120, 'R = [5 − 3,2//0,015] = 120 Ω.'),
      n('Um transistor com β = 100 tem 2 mA no coletor. Qual é a corrente de emissor?', 'A', 2.02e-3, 'I_B = [2//100] = 0,02 mA e I_E = I_C + I_B = 2,02 mA.')],
    mediano: [
      n('Uma ponte de diodos em 60 Hz. Qual é a frequência da ondulação na carga?', 'Hz', 120, 'Os dois semiciclos viram pulsos iguais: 2 · 60 = 120 Hz.'),
      n('Qual é a transcondutância de um transistor bipolar com 2 mA, em A/V? Use V_T = 26 mV.', '', 2 / 26, 'g_m = [I_C//V_T] = [2//26] = 0,0769 A/V.'),
      n('Um 7805 recebe 12 V e entrega 0,5 A. Quanta potência ele dissipa?', 'W', 3.5, 'P = (12 − 5) · 0,5 = 3,5 W. Sem dissipador ele desliga por temperatura.')],
    dificil: [
      n('VCC = 10 V, R_B = 470 kΩ do VCC à base, R_C = 2 kΩ, β = 100 e V_{BE} = 0,7 V, com o emissor no terra. Qual é V_{CE}?', 'V', 10 - 2000 * 100 * 9.3 / 470e3, 'I_B = [9,3//470k] = 19,8 µA e I_C = 1,98 mA. V_{CE} = 10 − 2 · 1,98 = 6,04 V. Se β dobrar, o transistor quase satura: essa polarização é ruim.'),
      n('Um MOSFET com V_{TH} = 2 V e k = 0,2 A/V² recebe 10 V na porta. Com V_{DS} pequeno, que resistência ele apresenta?', 'Ω', 0.625, 'No triodo, com V_{DS} pequeno, R = [1//k · (V_{GS} − V_{TH})] = [1//0,2 · 8] = 0,625 Ω.'),
      n('Um dobrador de tensão com diodos ideais recebe um seno de 12 V de pico. Que tensão contínua ele dá em vazio?', 'V', 24, 'Um capacitor guarda o pico, e o outro soma mais um: 2 · 12 = 24 V.')],
    desafio: [
      n('Um espelho de corrente usa dois transistores iguais com β = 50. A saída é quantos % da referência?', '%', 100 / 1.04, 'A referência também alimenta as duas bases: I_{ref} = I_C · (1 + [2//50]). I_o = [100//1,04] = 96,2 %.'),
      n('Um par Darlington tem dois transistores de β = 100. Qual é o ganho de corrente total, contando os dois coletores?', '', 10200, 'O segundo recebe 101 vezes a corrente de base: β = 100 + 101 · 100 = 10 200.', 'β = β_1 + β_2 + β_1 · β_2 = 100 + 100 + 10 000 = 10 200.'),
      n('Um seguidor de emissor com β = 100 e 1 mA tem 1 kΩ no emissor. Que resistência se vê na base? Use r_e = 26 Ω.', 'Ω', 101 * 1026, 'Cada ohm do emissor parece β + 1 vezes maior: 101 · (26 + 1000) = 103,6 kΩ.')],
  },
  ELE15949: {
    iniciante: [
      n('Um ganho de 200 vezes na tensão vale quantos dB?', 'dB', 20 * Math.log10(200), '20 · log 200 = 46 dB.', '200 = 2 · 100: 6 + 40 = 46 dB.'),
      n('Um amplificador entrega 2 W puxando 10 W da fonte. Qual é o rendimento, em %?', '%', 20, '[2//10] = 20 %. A classe A com resistor de carga não passa de 25 %.'),
      n('A rede de realimentação de um oscilador devolve 0,05 da saída, em fase. Que ganho mantém a oscilação?', '', 20, 'A · β = 1, então A = [1//0,05] = 20.')],
    mediano: [
      n('Um amp-op tem 2 mV de desvio de entrada e ganho 100. Que erro contínuo aparece na saída?', 'V', 0.2, 'O desvio é amplificado como sinal: 0,002 · 100 = 0,2 V.'),
      n('Um Colpitts tem 10 µH e dois capacitores de 1 nF. Em que frequência oscila?', 'Hz', 1 / (2 * PI * Math.sqrt(1e-5 * 0.5e-9)), 'Os capacitores estão em série: 0,5 nF. f = [1//2π·√(10^{−5} · 5 · 10^{−10})] = 2,25 MHz.'),
      n('Três estágios têm corte inferior de 20 Hz cada um. Qual é o corte inferior do conjunto?', 'Hz', 20 / Math.sqrt(2 ** (1 / 3) - 1), 'f = [20//√(2^{1/3} − 1)] = [20//0,51] = 39,2 Hz.')],
    dificil: [
      n('Um par diferencial tem 1 mA na fonte de cauda e β = 200. Qual é a resistência de entrada diferencial? Use V_T = 26 mV.', 'Ω', 20800, 'Cada transistor leva 0,5 mA: r_{π} = [200 · 26//0,5] = 10,4 kΩ. Entre as bases há dois: 20,8 kΩ.'),
      n('Um amp-op tem 75 Ω de saída, A = 100 000 e β = 0,01. Qual é a resistência de saída realimentada?', 'Ω', 75 / 1001, 'A realimentação de tensão divide por 1 + A·β: [75//1001] = 0,0749 Ω.'),
      n('Um Schmitt não simétrico satura em ±12 V, com 1 kΩ da entrada + ao terra e 11 kΩ da saída à entrada +. Qual é a largura da histerese?', 'V', 2, 'Os limites são ±12 · [1//12] = ±1 V. A largura é 2 V.')],
    desafio: [
      n('Um amplificador deveria ter ganho 100, com β = 0,01, mas o amp-op só tem A = 10 000. Qual é o erro do ganho, em %?', '%', 100 / 101, 'O ganho real é [100//1 + 1/100] = 99,01. O erro é 0,99 %, praticamente [1//A·β].'),
      n('Com amp-ops de 1 MHz, um ganho de 100 é feito em dois estágios de 10. Qual é a banda do conjunto?', 'Hz', 1e5 * Math.sqrt(Math.SQRT2 - 1), 'Cada estágio tem 100 kHz, e os dois juntos, 100 · √(√2 − 1) = 64,4 kHz. Num estágio só seriam 10 kHz.'),
      n('Um gerador de triangular usa um Schmitt que satura em ±10 V e troca em ±5 V, e um integrador de 10 kΩ e 10 nF. Qual é a frequência?', 'Hz', 5000, 'A rampa anda [10//10^{−4}] = 100 000 V/s. Por período ela percorre 4 · 5 = 20 V: T = 0,2 ms e f = 5000 Hz.')],
  },
};
