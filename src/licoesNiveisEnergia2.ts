// Segunda leva de exercícios por nível, na sequência de licoesNiveisEnergia.ts.
import { calc, da, n, type PorNivel } from './licoesTreino.ts';

const PI = Math.PI, R3 = Math.sqrt(3), CV = 735.49875, graus = (x: number) => (x * 180) / PI;

export const ENERGIA2: Record<string, PorNivel> = {
  ELE15946: {
    iniciante: [
      n('Um transformador tem 1100 espiras em 220 V. Quantas espiras dão 24 V?', '', 120, 'São 5 espiras por volt: 24 · 5 = 120.'),
      n('Um motorzinho puxa 2 A em 10 V e entrega 15 W no eixo. Qual é o rendimento, em %?', '%', 75, '[15//20] = 75 %.'),
      n('Um núcleo de 20 cm² leva 2 mWb. Qual é a densidade de fluxo, em teslas?', '', 1, 'B = [Φ//A] = [2 · 10^{−3}//20 · 10^{−4}] = 1 T.')],
    mediano: [
      n('Um alto-falante de 8 Ω é ligado por um transformador de 10 para 1. Que resistência o amplificador vê?', 'Ω', 800, 'R = 10^2 · 8 = 800 Ω.', da('ELE15946', 'trafo-ideal', 'Relação 10 para 1 com 8 Ω. Divida a tensão do primário pela corrente: dá 800 Ω.', { 'trafo1.v1': 120, 'trafo1.v2': 12, 'resistor1.r': 8 })),
      n('Um transformador monofásico de 5 kVA é ligado em 13,8 kV. Qual é a corrente nominal do primário?', 'A', 5000 / 13800, 'I = [5000//13 800] = 0,362 A.'),
      n('Um motor CC tem k = 0,1 N·m/A. Que torque, em N·m, ele faz com 5 A?', '', 0.5, 'T = k · I = 0,1 · 5 = 0,5 N·m.')],
    dificil: [
      n('Um secundário de 120 V em vazio tem 0,2 Ω de resistência equivalente. Qual é a tensão com 25 A numa carga resistiva?', 'V', 115, 'V = 120 − 0,2 · 25 = 115 V.'),
      n('Um transformador de 10 kVA perde 100 W no ferro o dia todo e 150 W no cobre durante 8 horas de plena carga com FP 1. Qual é o rendimento diário, em %?', '%', 8000 / 83.6, 'Entrega 80 kWh. Perde 0,1 · 24 = 2,4 no ferro e 0,15 · 8 = 1,2 no cobre. [80//83,6] = 95,7 %.'),
      n('Um enrolamento de 500 espiras recebe 220 V eficazes em 60 Hz. Qual é o fluxo de pico, em webers?', '', 220 * Math.SQRT2 / (120 * PI * 500), 'V = 4,44 · f · N · Φ, então Φ = [220//4,44 · 60 · 500] = 0,00165 Wb.')],
    desafio: [
      n('Dois transformadores de 100 kVA em paralelo têm 4 % e 5 % de impedância e dividem 150 kVA. Quantos kVA leva o de 4 %?', '', 150 * 5 / 9, 'A carga se divide no inverso das impedâncias: 150 · [5//4 + 5] = 83,3.', 'Em unidades de 20 e 25, na razão dos inversos: 1/4 está para 1/5 como 5 está para 4. Cinco nonos de 150 são 83,3.'),
      n('Um motor CC em vazio, com excitação constante, acelera uma inércia de 0,01 kg·m² até 200 rad/s, ligado direto na fonte. Quantos joules viram calor na armadura?', '', 200, 'A fonte entrega k·ω_0 por ampère, o dobro do que fica no eixo em média. O calor é igual à energia cinética: [0,01 · 200^2//2] = 200 J, qualquer que seja a resistência.'),
      n('A indutância de um eletroímã é L = [0,1//1 + x], com x em mm e L em henrys. Que força, em newtons, ele faz com 1 A em x = 1 mm?', '', 12.5, 'F = [I^2//2] · |[dL//dx]|. Com x em mm, dL/dx = −[0,1//(1 + x)^2] = −0,025 por mm, ou −25 por metro. F = 12,5 N.')],
  },
  ELE15960: {
    iniciante: [
      n('Um buck-boost ideal recebe 12 V com D = 0,4. Qual é o módulo da saída?', 'V', 8, 'V_o = V_i · [D//1 − D] = 12 · [0,4//0,6] = 8 V, invertida.'),
      n('Quantos pulsos por segundo saem de uma ponte de diodos monofásica em 60 Hz?', '', 120, 'Dois por ciclo: 120.'),
      n('Um MOSFET de 20 mΩ conduz 10 A contínuos. Qual é a perda?', 'W', 2, 'P = 0,020 · 10^2 = 2 W.')],
    mediano: [
      n('Uma ponte controlada em 127 V alimenta uma carga resistiva com α = 60°. Qual é a tensão média?', 'V', 127 * Math.SQRT2 / PI * 1.5, 'Sem indutor a corrente para no zero: V = [179,6//π] · (1 + cos 60°) = 85,8 V. Com corrente contínua seriam só 57,2 V.', da('ELE15960', 'scr-mono', 'Indutor quase nulo, para a corrente parar no zero.', { 'indutor1.l': 1e-5, 'scr1.alfa': 60, 'scr2.alfa': 60, 'scr3.alfa': 60, 'scr4.alfa': 60 })),
      n('Que ciclo de trabalho, em %, leva 12 V a 5 V num buck ideal?', '%', 500 / 12, 'D = [5//12] = 41,7 %.'),
      n('Um retificador trifásico de meia onda (3 pulsos) tem 127 V eficazes por fase. Qual é a tensão média, com diodos ideais?', 'V', 127 * Math.SQRT2 * 3 * R3 / (2 * PI), 'V = [3 · √3 · V_p//2π] = 1,17 · 127 = 148,5 V.')],
    dificil: [
      n('Um dimmer em 127 V dispara em α = 60° com carga resistiva. Qual é a tensão eficaz?', 'V', 127 * Math.sqrt(2 / 3 + Math.sin(2 * PI / 3) / (2 * PI)), 'V = 127 · √(1 − [α//π] + [sen 2α//2π]) = 127 · √(0,667 + 0,138) = 113,9 V.', da('ELE15960', 'gradador', 'Rode e leia o voltímetro em RMS.', { 'triac1.alfa': 60 })),
      n('Um buck tem 0,6 A de ondulação a 100 kHz e capacitor ideal de 10 µF. Qual é a ondulação de tensão na saída?', 'V', 0.075, 'ΔV = [ΔI//8 · f · C] = [0,6//8 · 10^5 · 10^{−5}] = 75 mV.'),
      n('Um flyback leva 311 V a 12 V com relação N2/N1 = 0,1. Qual é o D, em condução contínua?', '', 12 / 43.1, '[D//1 − D] = [12//31,1] = 0,386. D = [0,386//1,386] = 0,278.')],
    desafio: [
      n('A corrente de linha de uma ponte trifásica com muita indutância é um bloco de 120° em cada semiciclo. Qual é a distorção harmônica total, em %?', '%', 100 * Math.sqrt(PI ** 2 / 9 - 1), 'A fundamental vale [3//π] = 0,955 do valor eficaz. DHT = √([π^2//9] − 1) = 31,1 %.', 'Some as harmônicas 5, 7, 11, 13…, cada uma com 1/h da fundamental: √(0,2^2 + 0,143^2 + 0,091^2 + 0,077^2 + …) = 31,1 %.'),
      n('Um inversor em ponte faz uma quadrada de ±311 V. Qual é o valor eficaz da fundamental?', 'V', 4 * 311 / (PI * Math.SQRT2), 'Pico: [4 · 311//π] = 396 V. Eficaz: [396//√2] = 280 V.'),
      n('Um inversor monofásico em ponte com 400 V usa PWM senoidal com índice de modulação 0,8. Qual é a tensão eficaz da fundamental?', 'V', 320 / Math.SQRT2, 'O pico é m · V_{CC} = 320 V, e o eficaz, [320//√2] = 226 V.')],
  },
  ELE15950: {
    iniciante: [
      n('Uma máquina síncrona gira a 3600 rpm em 60 Hz. Quantos polos ela tem?', '', 2, 'p = [120 · 60//3600] = 2.'),
      n('Quantos watts são 5 cv? Use 1 cv = 735,5 W.', 'W', 5 * CV, '5 · 735,5 = 3678 W.'),
      n('Quantos rad/s são 1800 rpm?', 'rad/s', 60 * PI, 'ω = 1800 · [2π//60] = 188,5 rad/s.')],
    mediano: [
      n('Qual é o torque no eixo, em N·m, de um motor que entrega 10 kW a 1750 rpm?', '', 1e4 / (1750 * PI / 30), 'ω = 183,3 rad/s. T = [10 000//183,3] = 54,6 N·m.'),
      n('Um motor de indução recebe 5 kW no entreferro com s = 0,04. Quanto vira potência mecânica?', 'W', 4800, 'P = (1 − 0,04) · 5000 = 4800 W. Os outros 200 W esquentam o rotor.'),
      n('Um gerador CC gera 250 V, tem 0,2 Ω na armadura e entrega 50 A. Qual é a tensão nos terminais?', 'V', 240, 'V = 250 − 0,2 · 50 = 240 V.')],
    dificil: [
      n('Um motor CC gira a 1500 rpm. O fluxo é reduzido em 20 % e a força contraeletromotriz continua igual. Qual é a nova velocidade, em rpm?', '', 1875, 'E = k · Φ · ω: [1500//0,8] = 1875 rpm. É o enfraquecimento de campo.'),
      n('Um motor de 4 polos em 60 Hz gira a 1750 rpm com carga nominal. Quanto gira com metade do torque, em rpm?', '', 1775, 'Perto da síncrona, o torque é proporcional ao escorregamento: 50 rpm viram 25. 1800 − 25 = 1775 rpm.'),
      n('Uma fábrica puxa 100 kW com FP 0,8 atrasado. Quantos kvar um motor síncrono sobre-excitado, sem carga, precisa dar para o FP chegar a 1?', '', 75, 'Q = 100 · tg(arccos 0,8) = 100 · 0,75 = 75.')],
    desafio: [
      n('Uma inércia total de 0,5 kg·m² é levada de 0 a 1800 rpm com 30 N·m de torque líquido constante. Quanto tempo leva?', 's', PI, 't = [J · ω//T] = [0,5 · 188,5//30] = 3,14 s.'),
      n('Um motor tem torque de partida de 1,5 vez o nominal. Com a rede em 80 %, quantas vezes o nominal ele faz?', '', 0.96, 'O torque vai com o quadrado da tensão: 1,5 · 0,8^2 = 0,96. Se a carga pede o nominal na partida, ele não sai do lugar.'),
      n('Um motor CC tem 400 W de perdas fixas e 0,5 Ω na armadura. Com que corrente o rendimento é máximo?', 'A', Math.sqrt(800), 'Quando as perdas variáveis igualam as fixas: 0,5 · I^2 = 400, então I = √800 = 28,3 A.', 'Em 220 V, com η = 1 − [400 + 0,5·I^2//220·I], derive e iguale a zero: [400//I^2] = 0,5. A tensão some e fica I = 28,3 A.')],
  },
  ELE15955: {
    iniciante: [
      n('Uma linha de 13,8 kV leva 100 A por fase. Qual é a potência aparente, em MVA?', '', R3 * 1.38, 'S = √3 · 13,8 · 0,1 = 2,39.'),
      n('Uma usina gera 5 MW o dia todo. Quantos MWh entrega em 24 horas?', '', 120, '5 · 24 = 120.'),
      n('Uma impedância de 10 Ω numa base de 100 Ω vale quantos pu?', '', 0.1, '[10//100] = 0,1 pu.')],
    mediano: [
      n('Que vazão, em m³/s, dá 10 MW com 20 metros de queda e rendimento de 90 %? Use g = 9,81.', '', 1e7 / (9810 * 20 * 0.9), 'Q = [10^7//1000 · 9,81 · 20 · 0,9] = 56,6, em m³/s.'),
      n('Uma barra de 138 kV opera em 1,05 pu. Qual é a tensão?', 'V', 144900, '138 · 1,05 = 144,9 kV.'),
      n('De 1000 consumidores, 300 ficaram sem luz duas vezes no mês. Qual é o FEC?', '', 0.6, 'FEC = [300 · 2//1000] = 0,6 interrupção por consumidor.')],
    dificil: [
      n('Uma linha tem 1,2 mH por km por fase. Qual é a reatância de 1 km em 60 Hz?', 'Ω', 120 * PI * 1.2e-3, 'X = 2π · 60 · 0,0012 = 0,452 Ω.'),
      n('Uma linha de 138 kV e 100 km tem 3,3 µS por km. Quantos Mvar ela gera em vazio?', '', 138 ** 2 * 3.3e-4, 'Q = V^2 · Y = 138^2 · 3,3 · 10^{−4} = 6,28 Mvar.'),
      n('Um telhado tem 20 m² de painéis com 20 % de rendimento e recebe 5 kWh por m² por dia. Quantos kWh gera por dia, sem outras perdas?', '', 20, '20 · 5 · 0,20 = 20 por dia.')],
    desafio: [
      n('Uma linha de 345 kV tem 100 Ω de reatância e resistência desprezível. Qual é a maior potência que ela transmite, em MW?', '', 345 ** 2 / 100, 'P = [V^2//X] · sen 90° = [345^2//100] = 1190. Na prática opera-se perto de 30°, com metade disso.'),
      n('Capacitores em série compensam 40 % da reatância de uma linha. Por quanto se multiplica a potência máxima?', '', 1 / 0.6, 'P é inversa a X: [1//1 − 0,4] = 1,67 vez.'),
      n('Um alimentador tem 0,5 Ω de resistência e 0,4 Ω de reatância por fase e leva 1000 kW por fase com FP 1. Quantos kvar capacitivos por fase, na carga, anulam a queda aproximada?', '', 1250, 'A queda é [R·P + X·Q//V]. Para dar zero: Q = −[0,5 · 1000//0,4] = −1250. São 1250 kvar, mais que a própria potência ativa: regular tensão só com capacitor sai caro.')],
  },
  ELE15962: {
    iniciante: [
      n('Uma carga de 50 MVA vale quantos pu na base de 100 MVA?', '', 0.5, '[50//100] = 0,5 pu.'),
      n('Uma barra de 138 kV está em 0,95 pu. Qual é a tensão?', 'V', 131100, '138 · 0,95 = 131,1 kV.'),
      n('Quantos elementos tem a matriz Ybarra de uma rede com 10 barras?', '', 100, '10 · 10 = 100. Quase todos são zero, porque cada barra só se liga a poucas outras.')],
    mediano: [
      n('Duas linhas de j0,2 e j0,3 pu estão em paralelo. Qual é a reatância equivalente, em pu?', '', 0.12, '[0,2 · 0,3//0,5] = 0,12 pu.'),
      n('Uma linha de 0,02 pu de resistência leva 1,5 pu de corrente. Qual é a perda, em pu?', '', 0.045, 'P = 0,02 · 1,5^2 = 0,045 pu.'),
      n('No fluxo CC, uma linha de 0,2 pu leva 0,5 pu. Quantos graus há entre as barras?', '°', graus(0.1), 'δ = P · x = 0,1 rad = 5,73°.')],
    dificil: [
      n('Só a fase A conduz, com 9 A; B e C estão abertas. Qual é a corrente de sequência zero?', 'A', 3, 'I_0 = [9 + 0 + 0//3] = 3 A. As três sequências são iguais, como numa falta fase-terra.', calc('simetricas', 'Converta e veja as três componentes iguais.', { m0: 9, a0: 0, m1: 0, a1: 0, m2: 0, a2: 0 })),
      n('Num ponto com R/X = 0,1, por quanto se multiplica √2 · I_k para achar o pico do curto? κ = 1,02 + 0,98 · e^{−3R/X}.', '', 1.02 + 0.98 * Math.exp(-0.3), 'κ = 1,02 + 0,98 · e^{−0,3} = 1,02 + 0,726 = 1,75.'),
      n('Z1 = Z2 = j0,1, Z0 = j0,2 e a falta fase-terra tem 0,1 pu de resistência. Qual é a corrente, em pu?', '', 6, 'A resistência entra três vezes: I = [3//|0,3 + j0,4|] = [3//0,5] = 6 pu.')],
    desafio: [
      n('Uma barra PV de 1 pu puxa 2 pu por uma linha de j0,2 pu ligada à referência de 1 pu. Partindo de zero, que ângulo dá a primeira iteração de Newton, em módulo?', '°', graus(0.4), 'P = 5 · sen δ, com derivada 5 em δ = 0. Δδ = [2//5] = 0,4 rad = 22,9°. O valor exato é 23,6°.'),
      n('Um gerador entrega 0,5 pu com máximo de 1 pu, e uma falta zera a potência elétrica. Se o sistema volta igual, qual é o ângulo crítico de abertura?', '°', graus(Math.acos((PI * 2 / 3) * 0.5 - Math.cos(PI / 6))), 'δ_0 = 30°. Áreas iguais: cos δ_c = (π − 2δ_0) · sen δ_0 − cos δ_0 = 1,047 − 0,866 = 0,181. δ_c = 79,6°.'),
      n('Duas usinas têm custo incremental de 10 + 0,02·P1 e 12 + 0,01·P2 e atendem 300 MW. Quantos MW gera a primeira, no menor custo?', '', 500 / 3, 'No ótimo os custos incrementais se igualam: 10 + 0,02·P1 = 12 + 0,01 · (300 − P1). P1 = [5//0,03] = 166,7.')],
  },
  ELE15961: {
    iniciante: [
      n('Quantos watts consomem 10 lâmpadas de 9 W?', 'W', 90, '10 · 9 = 90 W.'),
      n('Uma casa gastou 250 kWh a R$ 0,80 por kWh. Quanto deu, em reais?', '', 200, '250 · 0,80 = 200 reais.'),
      n('Quantos watts, com FP 1, saem no máximo de uma tomada de 10 A em 127 V?', 'W', 1270, '127 · 10 = 1270 W. Por isso muito aquecedor pede tomada de 20 A.')],
    mediano: [
      n('Uma casa tem 12 kW instalados e fator de demanda de 0,6. Qual é a demanda provável?', 'W', 7200, '12 · 0,6 = 7,2 kW = 7200 W.'),
      n('Quantos volts são 3 % de queda em 220 V?', 'V', 6.6, '220 · 0,03 = 6,6 V.'),
      n('Uma lâmpada de 400 candelas fica 2 metros acima da mesa. Quantos lux chegam bem embaixo?', '', 100, 'E = [I//d^2] = [400//4] = 100 lux.')],
    dificil: [
      n('Quantos metros pode ter, no máximo, um circuito de 220 V e 20 A em fio de 2,5 mm² (8,87 Ω/km), com 4 % de queda e FP 1?', '', 8.8 / (2 * 20 * 8.87e-3), 'A queda permitida é 8,8 V. L = [8,8//2 · 20 · 0,00887] = 24,8 metros.'),
      n('Uma lâmpada de 800 candelas para todos os lados está a 2 metros de altura. Quantos lux chegam ao chão a 1,5 metro da vertical?', '', 800 * 2 / 2.5 ** 3, 'A distância é √(2^2 + 1,5^2) = 2,5 metros, e a luz chega inclinada, com cos = 0,8. E = [800//2,5^2] · 0,8 = 102,4 lux.'),
      n('Uma bomba leva 10 m³ de água por hora a 30 metros, com rendimento de 50 %. Que potência ela pede?', 'W', 9810 * 10 / 3600 * 30 / 0.5, 'Vazão: 0,00278 m³/s. P = [1000 · 9,81 · 0,00278 · 30//0,5] = 1635 W.')],
    desafio: [
      n('Um curto acontece a 30 metros do quadro, em 127 V, com fio de 2,5 mm² (8,87 Ω/km) e 0,1 Ω até o quadro. Qual é a corrente?', 'A', 127 / (0.1 + 0.06 * 8.87), 'Ida e volta: 0,06 · 8,87 = 0,532 Ω. I = [127//0,632] = 201 A. Um disjuntor C de 25 A pede até 250 A para abrir na hora: não está garantido.'),
      n('As três fases de um quadro levam 20, 15 e 10 A com cargas resistivas. Qual é a corrente no neutro?', 'A', Math.sqrt(75), 'I = √(20^2 + 15^2 + 10^2 − 20 · 15 − 15 · 10 − 20 · 10) = √75 = 8,66 A.', 'Tire 10 A equilibrados de cada fase: sobram 10, 5 e 0. A soma de 10 e 5 a 120° é √(100 + 25 − 50) = 8,66 A.', da('ELE15934', 'trifasico', 'Resistores de 6,35, 8,47 e 12,7 Ω dão 20, 15 e 10 A. O amperímetro mede o neutro.', { 'resistor1.r': 6.351, 'resistor2.r': 8.468, 'resistor3.r': 12.702 })),
      n('Um chuveiro de 5500 W recebe 3 litros de água por minuto. Quantos graus ela esquenta? Use 4186 J por kg por °C.', '°C', 5500 / (4186 * 0.05), 'São 0,05 kg por segundo: ΔT = [5500//4186 · 0,05] = 26,3 °C.')],
  },
  ELE15967: {
    iniciante: [
      n('Quantos kW um transformador de 150 kVA entrega com FP 0,9?', '', 135, '150 · 0,9 = 135.'),
      n('Um TC de 100 para 5 A tem 60 A no primário. Quanto passa no secundário?', 'A', 3, '60 · [5//100] = 3 A.'),
      n('Uma carga tem 100 kVA e 80 kW. Quantos kvar ela puxa?', '', 60, 'Q = √(100^2 − 80^2) = 60.')],
    mediano: [
      n('Um setor tem 100 kW com fator de demanda 0,8 e outro, 50 kW com 0,7. Qual é a demanda somada, em kW?', '', 115, '80 + 35 = 115.'),
      n('Qual é a corrente de um banco trifásico de 25 kvar em 380 V?', 'A', 25000 / (R3 * 380), 'I = [25 000//√3 · 380] = 38,0 A.'),
      n('Uma carga de 300 A usa dois cabos por fase, com fator de agrupamento 0,8. Que capacidade de tabela cada cabo precisa ter?', 'A', 187.5, '[300//2 · 0,8] = 187,5 A.')],
    dificil: [
      n('A corrente de um inversor tem 20 % de 5ª harmônica e 14 % de 7ª. Qual é a DHT, em %?', '%', Math.hypot(20, 14), 'DHT = √(20^2 + 14^2) = 24,4 %.'),
      n('Um banco de 25 kvar feito para 440 V é ligado em 380 V. Quantos kvar ele entrega?', '', 25 * (380 / 440) ** 2, 'Q vai com o quadrado da tensão: 25 · ([380//440])^2 = 18,6.'),
      n('O curto vindo da rede é 15 kA. Os motores somam 300 A nominais e contribuem com 4 vezes isso. Qual é o curto total?', 'A', 16200, '15 000 + 4 · 300 = 16 200 A.')],
    desafio: [
      n('Pela fórmula de Dalziel, um corpo de 50 kg suporta [0,116//√t] ampères. Que tensão de toque ele suporta por 0,25 s, com 1000 Ω de corpo e sem contar o solo?', 'V', 232, 'I = [0,116//0,5] = 0,232 A. V = 0,232 · 1000 = 232 V. Abrir mais rápido permite uma malha de terra mais simples.'),
      n('Um motor faz 200 % do torque nominal na partida direta e a carga pede 40 %. Qual é o menor tap da compensadora, em %?', '%', 100 * Math.sqrt(0.2), 'O torque cai com o quadrado do tap: 200 · a^2 = 40, então a = √0,2 = 44,7 %. Usa-se 50 % com alguma folga.', calc('partida', 'Compare o torque da compensadora com o da carga.', { cp: 2, cr: 40, tap: 50 })),
      n('Um relé normal inversa deve abrir em 0,6 s com 10 vezes o ajuste. Que dial usar?', '', 0.6 * (10 ** 0.02 - 1) / 0.14, 'dial = [0,6 · (10^{0,02} − 1)//0,14] = [0,6 · 0,0471//0,14] = 0,202.')],
  },
  ELE15965: {
    iniciante: [
      n('Um motor puxa 5 kW durante 8 horas por dia, 22 dias por mês. Quantos kWh gasta?', '', 880, '5 · 8 · 22 = 880.'),
      n('Um consumo caiu de 500 para 425 kWh. Quantos % se economizou?', '%', 15, '[75//500] = 15 %.'),
      n('Um aparelho em espera puxa 5 W o ano inteiro (8760 horas). Quantos kWh gasta?', '', 43.8, '0,005 · 8760 = 43,8 por ano.')],
    mediano: [
      n('Quantos watts de refrigeração são 12000 BTU/h? Use 1 BTU/h = 0,2931 W.', 'W', 12000 * 0.29307, '12 000 · 0,2931 = 3517 W, o mesmo que uma tonelada de refrigeração.'),
      n('Quantos kWh esquentam 100 litros de água de 25 a 45 °C? Use 4186 J por kg por °C.', '', 100 * 4186 * 20 / 3.6e6, '[100 · 4186 · 20//3,6 · 10^6] = 2,33.'),
      n('O FP medido é 0,80 e o de referência, 0,92. De quantos % é o acréscimo cobrado sobre o consumo?', '%', 15, '[0,92//0,80] − 1 = 0,15, ou 15 %.')],
    dificil: [
      n('Uma parede de 50 m² tem U = 2 W/m²·K, com 15 °C de diferença. Quanto calor atravessa?', 'W', 1500, 'Q = U · A · ΔT = 2 · 50 · 15 = 1500 W, que o ar-condicionado precisa retirar.'),
      n('Um transformador perde 300 W no ferro e 1200 W no cobre a plena carga. Com 50 % de carga o ano todo, quantos kWh ele perde?', '', 5256, 'No cobre, 1200 · 0,5^2 = 300 W. Total de 600 W por 8760 horas: 5256.'),
      n('Um juro de 1 % ao mês equivale a quantos % ao ano?', '%', 100 * (1.01 ** 12 - 1), '1,01^{12} − 1 = 0,1268, ou 12,7 %, e não 12 %.')],
    desafio: [
      n('Um sistema solar custa R$ 10000, gera 5000 kWh por ano e dura 10 anos, com juros de 8 %. Quanto custa cada kWh, em reais?', '', 10000 * 0.08 / (1 - 1.08 ** -10) / 5000, 'A parcela anual é 10 000 · [0,08//1 − 1,08^{−10}] = 1490 reais. [1490//5000] = 0,298 por kWh.'),
      n('Uma geladeira trabalha entre −5 e 35 °C com metade do COP de Carnot. Qual é o COP?', '', 268.15 / 80, 'Carnot: [268,15//40] = 6,70. A metade: 3,35.'),
      n('Um consumidor usa 30 % da energia na ponta, a R$ 1,50, e o resto a R$ 0,60. Se mover metade do consumo de ponta para fora dela, quantos % cai a conta?', '%', 100 * 0.135 / 0.87, 'Antes: 0,3 · 1,5 + 0,7 · 0,6 = 0,87. Depois: 0,15 · 1,5 + 0,85 · 0,6 = 0,735. Queda de [0,135//0,87] = 15,5 %.')],
  },
};
