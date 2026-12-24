// Exercícios por nível: laboratório, circuitos, lógica, embarcados e eletrônica.
import { monta } from './exemplos.ts';
import { da, f, n, type PorNivel } from './licoesTreino.ts';

const PI = Math.PI;
const SOMA_8086 = `; Soma 5 + 4 + 3 + 2 + 1 com LOOP
org 100h
      mov cx, 5
      xor ax, ax
volta: add ax, cx
      loop volta
      hlt
`;

export const CIRCUITOS: Record<string, PorNivel> = {
  ELE15924: {
    iniciante: [
      n('Um voltímetro mostra 5 V num resistor de 250 Ω. Qual é a corrente nele?', 'A', 5 / 250, 'I = [V//R] = [5//250] = 20 mA.'),
      n('No osciloscópio, um ciclo ocupa 4 divisões e a base de tempo está em 5 ms por divisão. Qual é a frequência?', 'Hz', 50, 'T = 4 · 5 ms = 20 ms, e f = [1//0,020] = 50 Hz.', da('ELE15924', 'osciloscopio', 'O gerador está em 50 Hz. Rode, ponha a base em 5 ms/div e conte as divisões de um ciclo.', { 'gerador1.f': 50 }))],
    mediano: [
      n('Um resistor de 1 kΩ com tolerância de 5 % recebe 10 V. Qual é a maior corrente possível?', 'A', 10 / 950, 'A corrente é maior com a menor resistência: 1000 · 0,95 = 950 Ω. I = [10//950] = 10,5 mA.'),
      n('A ponta do osciloscópio está em ×10, mas o canal foi deixado em ×1. A tela mostra 0,33 V. Qual é a tensão real?', 'V', 3.3, 'A ponta ×10 divide por 10: tem 9 MΩ em série com 1 MΩ do canal. A tensão real é 0,33 · 10 = 3,3 V.')],
    dificil: [
      n('Uma fonte de 5 V alimenta um resistor de 90 Ω. O amperímetro posto em série tem 10 Ω. A leitura fica quantos % abaixo da corrente sem o instrumento?', '%', 10, 'Sem o instrumento: [5//90] = 55,6 mA. Com ele: [5//100] = 50 mA. A diferença é 1 − [90//100] = 10 %.', da('ELE15924', 'medir', 'O resistor de 10 Ω faz o papel da resistência do instrumento. Troque-o por 0,001 Ω para ver a corrente sem ele.', { 'fonte1.v': 5, 'resistor1.r': 10, 'resistor2.r': 90 })),
      n('Uma bateria mede 12,6 V em vazio e 12,0 V quando entrega 3 A. Qual é a resistência interna?', 'Ω', 0.2, 'A queda interna é 12,6 − 12,0 = 0,6 V. r = [0,6//3] = 0,2 Ω.', { texto: 'O resistor de 0,2 Ω está dentro da bateria. Rode, leia 12,6 V, feche a chave e veja a tensão cair para 12 V.', projeto: () => monta('Resistência interna', [['fonte', -240, 60, 1, { v: 12.6 }], ['terra', -240, 140], ['resistor', -120, 20, 0, { r: 0.2 }], ['voltimetro', 0, 60, 1], ['chave', 80, 20], ['resistor', 180, 60, 1, { r: 4 }]],
        ['fonte1.+ resistor1.a', 'resistor1.b voltimetro1.+', 'voltimetro1.+ chave1.a', 'chave1.b resistor2.a', 'fonte1.− voltimetro1.−', 'voltimetro1.− resistor2.b', 'terra1.terra fonte1.−']) })],
    desafio: [
      n('Um resistor foi medido com 10,0 ± 0,1 V e 2,00 ± 0,05 mA. Somando os erros relativos, qual é a incerteza de R, em %?', '%', 3.5, 'Numa divisão, os erros relativos se somam no pior caso: [0,1//10] = 1 % e [0,05//2] = 2,5 %. Total de 3,5 %, ou seja, 5,00 ± 0,18 kΩ.'),
      n('Uma ponte de Wheatstone em 5 V tem três resistores de 1 kΩ e um sensor de 1010 Ω no braço de baixo. Que tensão aparece entre os dois meios?', 'V', 5 * (1010 / 2010 - 0.5), 'Um lado dá 5 · [1010//2010] = 2,5124 V e o outro, 2,5 V. A diferença é 12,4 mV: a ponte tira o valor fixo e deixa só a variação.', { texto: 'R2 é o sensor. Rode, leia a tensão da ponte e depois mude R2 para 1000 Ω: ela zera.', projeto: () => monta('Ponte de Wheatstone', [['fonte', -240, 60, 1], ['terra', -240, 200], ['resistor', -80, 0, 1, { r: 1000 }], ['resistor', -80, 120, 1, { r: 1010 }], ['resistor', 120, 0, 1, { r: 1000 }], ['resistor', 120, 120, 1, { r: 1000 }], ['voltimetro', 20, 60]],
        ['fonte1.+ resistor1.a -240,-40', 'resistor1.a resistor3.a', 'resistor1.b resistor2.a', 'resistor3.b resistor4.a', 'fonte1.− resistor2.b -240,160', 'resistor2.b resistor4.b', 'voltimetro1.+ resistor2.a -80,60', 'voltimetro1.− resistor4.a 120,60', 'terra1.terra fonte1.−']) })],
  },
  ELE15934: {
    iniciante: [
      n('Três resistores de 30 Ω estão em paralelo. Qual é a resistência equivalente?', 'Ω', 10, 'Com resistores iguais, R = [30//3] = 10 Ω.'),
      n('Um aquecedor consome 60 W em 120 V. Qual é a resistência dele?', 'Ω', 240, 'P = [V^2//R], então R = [120^2//60] = 240 Ω.')],
    mediano: [
      n('Uma fonte de 24 V alimenta 4 Ω em série com o paralelo de 12 Ω e 6 Ω. Que potência ela entrega?', 'W', 72, '12 Ω e 6 Ω em paralelo dão 4 Ω. I = [24//4 + 4] = 3 A e P = 24 · 3 = 72 W.', da('ELE15934', 'kirchhoff', 'Leia a corrente total no primeiro amperímetro e multiplique por 24 V.', { 'fonte1.v': 24, 'resistor1.r': 4, 'resistor2.r': 12, 'resistor3.r': 6 })),
      n('30 Ω em série com um capacitor de 40 Ω de reatância recebem 100 V eficazes. Qual é a tensão eficaz no capacitor?', 'V', 80, '|Z| = √(30^2 + 40^2) = 50 Ω e I = 2 A. V_C = 40 · 2 = 80 V. No resistor há 60 V: as duas não somam 100 V, porque estão defasadas de 90°.')],
    dificil: [
      n('Uma fonte de 10 V eficazes tem impedância interna de 4 + j3 Ω. Qual é a maior potência ativa que uma carga pode receber?', 'W', 6.25, 'A carga deve ser o conjugado, 4 − j3 Ω. As reatâncias se cancelam: I = [10//8] = 1,25 A e P = 4 · 1,25^2 = 6,25 W.'),
      n('2 A entram no nó A, que tem 4 Ω para o terra. Uma fonte de 12 V liga A (+) a B (−), e B tem 6 Ω para o terra. Qual é a tensão em A?', 'V', 9.6, 'A e B formam um supernó: [V_A//4] + [V_A − 12//6] = 2. Multiplicando por 12: 3V_A + 2V_A − 24 = 24, então V_A = 9,6 V.', { texto: 'O voltímetro mede o nó A. Em Análise, Equações, veja como o app escreve o sistema com a fonte entre dois nós.', projeto: () => monta('Supernó', [['voltimetro', -360, 60, 1], ['corrente', -240, 60, 1, { i: 2 }], ['terra', -240, 140], ['resistor', -120, 60, 1, { r: 4 }], ['fonte', 0, 20, 0, { v: 12 }], ['resistor', 120, 60, 1, { r: 6 }]],
        ['voltimetro1.+ corrente1.sai', 'voltimetro1.− corrente1.entra', 'corrente1.sai resistor1.a', 'resistor1.a fonte1.+', 'fonte1.− resistor2.a', 'corrente1.entra resistor1.b', 'resistor1.b resistor2.b', 'terra1.terra corrente1.entra']) })],
    desafio: [
      n('Uma rede de 220 V de linha alimenta 12 Ω por fase em estrela e, em paralelo, 36 Ω por fase em triângulo. Qual é a corrente de linha total?', 'A', 220 / Math.sqrt(3) / 6, 'O triângulo de 36 Ω vale uma estrela de [36//3] = 12 Ω. As duas estrelas em paralelo dão 6 Ω por fase. I = [127,02//6] = 21,2 A.'),
      n('As doze arestas de um cubo são resistores de 1 kΩ. Qual é a resistência entre dois vértices opostos, pela diagonal do cubo?', 'Ω', 2500 / 3, 'Por simetria, 1 A de entrada se divide em três de 1/3, depois em seis de 1/6 e volta a três de 1/3. Num caminho: V = 1000 · (1/3 + 1/6 + 1/3) = 833 V para 1 A, ou seja, 833 Ω.')],
  },
  ELE15935: {
    iniciante: [
      f('Simplifique AB + AB\'.', 'A', 'Pondo A em evidência: A(B + B\') = A.'),
      n('Quanto vale o binário 101101 em decimal?', '', 45, '32 + 8 + 4 + 1 = 45.')],
    mediano: [
      f('Simplifique A\'B\'C + A\'BC + AB\'C + ABC + AB.', 'AB + C', 'Os quatro primeiros termos têm C com A e B em todas as combinações, e juntos valem C. Sobra AB + C.', da('ELE15935', 'karnaugh', 'Abra Análise, Lógica, e digite a expressão no campo de cima para ver o mapa.')),
      n('Em complemento de dois com 8 bits, que número é 11110110?', '', -10, 'O bit mais alto é 1, então é negativo. Invertendo: 00001001; somando 1: 00001010 = 10. O número é −10.')],
    dificil: [
      f('Simplifique a função de A, B, C, D com mintermos m(0, 1, 2, 5, 8, 9, 10).', 'B\'D\' + B\'C\' + A\'C\'D', 'Os quatro cantos dão B\'D\', o quadrado 0, 1, 8, 9 dá B\'C\' e o par 1, 5 dá A\'C\'D: F = B\'D\' + B\'C\' + A\'C\'D.', da('ELE15935', 'karnaugh', 'Faça os grupos no papel. Depois abra Análise, Lógica, e digite m(0,1,2,5,8,9,10) no campo de cima.')),
      n('Num circuito síncrono, o flip-flop demora 15 ns, a lógica 20 ns e a entrada precisa estar pronta 5 ns antes da borda. Qual é a maior frequência de relógio?', 'Hz', 25e6, 'O período tem de cobrir as três partes: 15 + 20 + 5 = 40 ns. f = [1//40 · 10^{−9}] = 25 MHz.')],
    desafio: [
      f('Um número de 4 bits ABCD (A é o mais alto) vai de 0 a 15. Escreva a forma mínima da saída que vale 1 quando ele é primo.', 'A\'B\'C + A\'BD + B\'CD + BC\'D', 'Os primos são 2, 3, 5, 7, 11 e 13. Pares: 2 e 3, 5 e 7, 3 e 11, 5 e 13. F = A\'B\'C + A\'BD + B\'CD + BC\'D. O 7 também pode se juntar ao 3, com A\'CD.', da('ELE15935', 'karnaugh', 'Confira em Análise, Lógica, digitando m(2,3,5,7,11,13).')),
      n('Um detector (máquina de Mealy) acende quando a entrada em série traz 1011, com sobreposição. Quantos flip-flops ele precisa no mínimo, com estados codificados em binário?', '', 2, 'Basta lembrar quanto da sequência já chegou: nada, 1, 10 ou 101. São 4 estados, e 2 flip-flops guardam 4 estados.')],
  },
  ELE15940: {
    iniciante: [
      n('Um amplificador inversor tem R1 = 2 kΩ, R2 = 10 kΩ e 0,5 V na entrada. Qual é a saída?', 'V', -2.5, 'V_o = −[R_2//R_1] · V_i = −5 · 0,5 = −2,5 V.', da('ELE15940', 'amp-op', 'A entrada é um seno de 0,5 V de pico. Rode e compare os dois canais: a saída tem 2,5 V de pico e está invertida.', { 'resistor1.r': 2000, 'resistor2.r': 10000 })),
      n('Qual é a constante de tempo de 10 kΩ com 47 µF?', 's', 0.47, 'τ = R · C = 10^4 · 47 · 10^{−6} = 0,47 s.')],
    mediano: [
      n('Um indutor de 100 mH em série com 50 Ω é ligado a 10 V. Qual é a corrente depois de 4 ms?', 'A', 0.2 * (1 - Math.exp(-2)), 'τ = [L//R] = 2 ms e a corrente final é [10//50] = 0,2 A. I = 0,2 · (1 − e^{−2}) = 173 mA.'),
      n('Que energia guarda um capacitor de 100 µF carregado com 12 V, em joules?', '', 7.2e-3, 'W = [C · V^2//2] = [10^{−4} · 144//2] = 0,0072 J, ou 7,2 mJ.')],
    dificil: [
      n('Um RLC em série tem R = 60 Ω, L = 10 mH e C = 1 µF. Com que frequência angular ele oscila depois de um degrau?', 'rad/s', Math.sqrt(1e8 - 9e6), 'α = [R//2L] = 3000 e ω_0 = [1//√(LC)] = 10 000 rad/s. ω_d = √(10 000^2 − 3000^2) = 9539 rad/s.', da('ELE15940', 'segunda-ordem', 'Rode e meça com os cursores o tempo entre dois picos: perto de 0,66 ms, ou 2π dividido por ω_d.', { 'resistor1.r': 60 })),
      n('Um somador inversor tem realimentação de 10 kΩ. Entram 1 V por 10 kΩ e 2 V por 5 kΩ. Qual é a saída?', 'V', -5, 'Cada entrada tem seu ganho: V_o = −(1 · [10//10] + 2 · [10//5]) = −(1 + 4) = −5 V.')],
    desafio: [
      n('Um capacitor de 10 µF com 100 V é ligado a outro de 10 µF descarregado. Quanta energia vira calor no fio, em joules?', '', 0.025, 'A carga se conserva e a tensão cai para 50 V. Antes: [10^{−5} · 100^2//2] = 50 mJ. Depois: 2 · [10^{−5} · 50^2//2] = 25 mJ. Perdem-se 0,025 J, qualquer que seja a resistência do fio.'),
      n('Um passa-altas de 1 kΩ e 100 nF é seguido, por um seguidor de tensão, de um passa-baixas de 1 kΩ e 10 nF. Em que frequência o ganho é máximo?', 'Hz', 1 / (2 * PI * 1000 * Math.sqrt(1e-15)), 'Os cortes ficam em 1592 Hz e 15,92 kHz. Os dois fatores se equilibram na média geométrica: f = √(1592 · 15 915) = 5033 Hz.')],
  },
  ELE15942: {
    iniciante: [
      n('No Uno, os pinos 8 a 13 são os bits 0 a 5 da porta B. Que número, em decimal, PORTB recebe para ligar só os pinos 8 e 13?', '', 33, 'O pino 8 é o bit 0 (valor 1) e o pino 13 é o bit 5 (valor 32). 32 + 1 = 33.'),
      n('Uma variável do tipo byte vale 250 e recebe mais 10. Quanto ela passa a valer?', '', 4, 'O byte vai de 0 a 255 e volta ao zero: 260 − 256 = 4.')],
    mediano: [
      n('analogRead devolve 614 com referência de 5 V. Qual é a tensão na entrada?', 'V', 614 * 5 / 1024, 'V = 614 · [5//1024] = 3,00 V.', da('ELE15942', 'adc', 'O potenciômetro está ajustado para 3 V. Rode e veja a leitura na serial.', { 'pot1.pos': 40 })),
      n('O timer 0 do Uno conta 256 passos com divisor 64 e relógio de 16 MHz. Quanto tempo ele leva para dar uma volta?', 's', 256 * 64 / 16e6, 'T = [256 · 64//16 · 10^6] = 1,024 ms. É essa volta que move o millis().')],
    dificil: [
      n('Um barramento I2C tem 200 pF e a subida, de 30 a 70 % da tensão, pode durar até 1 µs. Qual é o maior pull-up?', 'Ω', 1e-6 / (Math.log(7 / 3) * 2e-10), 'De 30 a 70 % passam ln([0,7//0,3]) = 0,847 constantes de tempo. R = [10^{−6}//0,847 · 200 · 10^{−12}] = 5,9 kΩ. Por isso 4,7 kΩ é tão usado.'),
      n('No 8086, mov cx, 5 e xor ax, ax vêm antes do laço volta: add ax, cx / loop volta. Quanto fica em AX, em decimal?', '', 15, 'LOOP desconta 1 de CX e volta enquanto não for zero. Somam-se 5 + 4 + 3 + 2 + 1 = 15, ou 0Fh.', da('ELE15942', '8086', 'Rode passo a passo e acompanhe AX e CX no painel da CPU.', {}, SOMA_8086))],
    desafio: [
      n('Um encoder em quadratura de 600 pulsos por volta gira a 3000 rpm. Contando as duas bordas dos dois canais, quantas contagens chegam por segundo?', '', 120000, '3000 rpm são 50 voltas por segundo. 50 · 600 · 4 = 120 000. Com interrupção, sobram pouco mais de 8 µs para cada uma.'),
      n('Uma interrupção chega a cada 100 µs e gasta 30 µs. O laço principal precisa de 7 ms de processador. Quanto tempo ele leva de fato?', 's', 0.01, 'Sobram 70 % do tempo para o laço: [7//0,7] = 10 ms.')],
  },
  ELE15943: {
    iniciante: [
      n('Uma fonte de 5 V alimenta um diodo de 0,7 V em série com 1 kΩ. Qual é a corrente?', 'A', 4.3e-3, 'I = [5 − 0,7//1000] = 4,3 mA.'),
      n('Um transistor com β = 150 recebe 20 µA na base e está na região ativa. Qual é a corrente de coletor?', 'A', 3e-3, 'I_C = β · I_B = 150 · 20 µA = 3 mA.')],
    mediano: [
      n('Uma ponte de diodos recebe 12 V eficazes, e cada diodo cai 0,7 V. Qual é a tensão de pico na carga?', 'V', 12 * Math.SQRT2 - 1.4, 'O pico é 12 · √2 = 16,97 V. A corrente passa por dois diodos: 16,97 − 1,4 = 15,6 V.'),
      n('Um MOSFET com V_{TH} = 2 V e k = 0,2 A/V² recebe V_{GS} = 3 V e está em saturação. Use I_D = [k//2] · (V_{GS} − V_{TH})^2. Qual é a corrente?', 'A', 0.1, 'I_D = 0,1 · (3 − 2)^2 = 0,1 A.')],
    dificil: [
      n('A entrada varia de 15 a 20 V. O zener é de 10 V e precisa de 5 mA; a carga puxa 100 mA. Qual é o maior resistor em série?', 'Ω', 5 / 0.105, 'O pior caso é a entrada mínima: R = [15 − 10//0,105] = 47,6 Ω. Com 20 V, o zener recebe a sobra e precisa aguentar mais de 1 W.'),
      n('Um emissor comum tem I_C = 1 mA, R_C = 4,7 kΩ e 100 Ω no emissor sem capacitor. Com β alto e V_T = 26 mV, qual é o módulo do ganho?', '', 4700 / 126, 'r_e = [26//1] = 26 Ω, e o resistor de emissor soma-se a ele: [4700//26 + 100] = 37,3. O ganho cai, mas quase não depende mais do transistor.')],
    desafio: [
      n('Um LM317 mantém 1,25 V em R1 = 240 Ω. Desprezando a corrente de ajuste, que R2 dá 12 V na saída?', 'Ω', 240 * (12 / 1.25 - 1), 'V_o = 1,25 · (1 + [R_2//R_1]). R_2 = 240 · ([12//1,25] − 1) = 2064 Ω. O valor comercial perto é 2 kΩ.', da('ELE15924', 'medir', 'O divisor do LM317: a fonte faz o papel da saída regulada. O voltímetro tem de mostrar 1,25 V no resistor de 240 Ω.', { 'resistor1.r': 2064, 'resistor2.r': 240 })),
      n('Um retificador de onda completa em 60 Hz entrega 0,5 A. Que capacitor deixa a ondulação em 1 V, pela aproximação em linha reta?', 'F', 0.5 / 120, 'O capacitor recarrega 120 vezes por segundo: C = [I//f · ΔV] = [0,5//120 · 1] = 4167 µF.')],
  },
  ELE15949: {
    iniciante: [
      n('Um amplificador diferencial tem ganho diferencial 1000 e ganho de modo comum 0,1. Qual é a rejeição de modo comum, em dB?', 'dB', 80, 'CMRR = [1000//0,1] = 10 000, e 20 · log(10 000) = 80 dB.'),
      n('Dois estágios têm 20 dB e 26 dB. Qual é o ganho de tensão total, em vezes?', '', 10 ** 2.3, 'Em dB os ganhos se somam: 46 dB. Em vezes: 10^{46/20} = 199,5.')],
    mediano: [
      n('Um amp-op sobe no máximo 0,5 V/µs. Até que frequência ele entrega um seno de 10 V de pico sem deformar?', 'Hz', 5e5 / (20 * PI), 'A maior inclinação do seno é 2π · f · V_p. f = [0,5 · 10^6//2π · 10] = 7958 Hz.'),
      n('Um amp-op com produto ganho-banda de 1 MHz está num não inversor de ganho 20. Qual é a banda?', 'Hz', 5e4, 'f = [10^6//20] = 50 kHz.', da('ELE15949', 'realimentado', 'Ganho 20, com 19 kΩ e 1 kΩ. Em Análise, Bode, procure o ponto de −3 dB. O amp-op do app tem seu próprio produto ganho-banda, perto de 1 MHz.', { 'resistor1.r': 19000, 'resistor2.r': 1000 }))],
    dificil: [
      n('Com β = 0,1, o ganho de malha aberta cai de 10 000 para 5000. Quantos % cai o ganho realimentado?', '%', 100 * (1 - (5000 / 501) / (10000 / 1001)), '[10 000//1001] = 9,9900 e [5000//501] = 9,9800. A queda é de 0,0998 %: perder metade de A quase não aparece.'),
      n('Um estágio classe B com ±15 V entrega um seno de 12 V de pico em 8 Ω. Que potência os dois transistores dissipam juntos?', 'W', 360 / (8 * PI) - 9, 'Na carga: [12^2//2 · 8] = 9 W. Das fontes: [2 · 15 · 12//π · 8] = 14,32 W. A diferença, 5,32 W, esquenta os transistores.', da('ELE15949', 'potencia', 'Rode e compare a saída com a entrada: perto do zero aparece a distorção de cruzamento.', { 'fonte1.v': 15, 'fonte2.v': 15, 'gerador1.amp': 12 }))],
    desafio: [
      n('Um oscilador por deslocamento de fase tem três seções RC passa-altas de 10 kΩ e 10 nF, sem isolador entre elas. Em que frequência a rede dá 180°?', 'Hz', 1 / (2 * PI * 1e-4 * Math.sqrt(6)), 'Com as seções se carregando, a parte imaginária some em ω = [1//R·C·√6]. f = [1//2π · 10^{−4} · 2,449] = 650 Hz. Ali a rede atenua 29 vezes, e o amplificador precisa repor isso.'),
      n('Um 555 astável tem RA = 1 kΩ, RB = 10 kΩ e C = 100 nF. Em que frequência ele oscila?', 'Hz', 1 / (Math.LN2 * 21000 * 1e-7), 'O capacitor vai de 1/3 a 2/3 da alimentação: sobe por RA + RB e desce por RB, cada vez em ln 2 constantes de tempo. T = 0,693 · (1 + 20) · 10^3 · 10^{−7} = 1,456 ms e f = 687 Hz.')],
  },
};
