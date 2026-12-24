// Exercícios por nível: conversão, potência, máquinas, sistemas elétricos, instalações e eficiência.
import { monta } from './exemplos.ts';
import { calc, da, n, type PorNivel } from './licoesTreino.ts';

const PI = Math.PI, MU0 = 4e-7 * PI, R3 = Math.sqrt(3), CV = 735.49875;

export const ENERGIA: Record<string, PorNivel> = {
  ELE15946: {
    iniciante: [
      n('Um transformador de 500 VA tem secundário de 24 V. Qual é a corrente nominal dele?', 'A', 500 / 24, 'I = [S//V] = [500//24] = 20,8 A.'),
      n('Uma bobina de 500 espiras leva 0,4 A. Qual é a força magnetomotriz, em ampères-espira?', '', 200, 'F = N · I = 500 · 0,4 = 200.')],
    mediano: [
      n('Um transformador de 1 kVA perde 20 W no ferro e 30 W no cobre a plena carga. Qual é o rendimento com FP 1, em %?', '%', 100000 / 1050, 'η = [1000//1000 + 20 + 30] = 95,2 %.'),
      n('Um autotransformador ideal de 220 para 127 V entrega 10 A. Que corrente passa na parte comum do enrolamento?', 'A', 10 - 1270 / 220, 'A entrada puxa [127 · 10//220] = 5,77 A. O resto vem da parte comum: 10 − 5,77 = 4,23 A. Por isso o autotransformador é menor.')],
    dificil: [
      n('Com 20 W de perdas no ferro e 30 W no cobre a plena carga, em que % da carga o rendimento é máximo?', '%', 100 * Math.sqrt(2 / 3), 'O máximo acontece quando as duas perdas são iguais: 30 · x^2 = 20. x = √0,667 = 81,6 %.'),
      n('Um motor CC de 12 V tem R_a = 1 Ω e k = 0,02 V·s/rad. Com 0,04 N·m no eixo e sem atrito, a que velocidade ele gira?', 'rad/s', 500, 'I = [T//k] = 2 A e E = 12 − 2 · 1 = 10 V. ω = [10//0,02] = 500 rad/s.')],
    desafio: [
      n('Um transformador tem R = 1 % e X = 4 %. Qual é a regulação a plena carga com FP 0,8 atrasado, em %?', '%', 100 * (Math.hypot(1.032, 0.026) - 1), 'V_1 = 1 + (0,01 + j0,04) · (0,8 − j0,6) = 1,032 + j0,026. O módulo é 1,0323: regulação de 3,23 %.'),
      n('Um eletroímã em U tem 500 espiras, dois polos de 10 cm² e entreferro de 1 mm em cada um. Que corrente levanta 800 N, desprezando o ferro?', 'A', Math.sqrt(800 * MU0 / 1e-3) * 2e-3 / MU0 / 500, 'Os dois polos puxam: F = 2 · [B^2 · A//2µ_0], então B = √(800 · µ_0/10^{−3}) = 1,003 T. N · I = [B · 2 mm//µ_0] = 1596 e I = 3,19 A.')],
  },
  ELE15960: {
    iniciante: [
      n('Um buck ideal recebe 48 V com D = 0,25. Qual é a saída?', 'V', 12, 'V_o = D · V_i = 0,25 · 48 = 12 V.', da('ELE15960', 'buck', 'Rode e leia a média no canal 1: um pouco menos que 12 V, por causa do diodo e do transistor.', { 'fonte1.v': 48, 'gerador1.ciclo': 25 })),
      n('Um transistor chaveado a 20 kHz fica ligado 15 µs em cada período. Qual é o ciclo de trabalho, em %?', '%', 30, 'T = [1//20 000] = 50 µs. D = [15//50] = 30 %.')],
    mediano: [
      n('Um diodo ideal retifica meia onda de 127 V eficazes numa carga resistiva. Qual é a tensão eficaz na carga?', 'V', 127 / Math.SQRT2, 'Metade dos semiciclos some e a potência cai à metade. V = [127//√2] = 89,8 V.'),
      n('Que D leva 6 V a 24 V num boost ideal?', '', 0.75, 'V_o = [V_i//1 − D], então 1 − D = [6//24] e D = 0,75.', da('ELE15960', 'boost', 'Com D tão alto, as perdas pesam: a saída fica visivelmente abaixo de 24 V.', { 'fonte1.v': 6, 'gerador1.ciclo': 75, 'resistor1.r': 100 }))],
    dificil: [
      n('Que ângulo de disparo, em graus, dá 200 V médios numa ponte trifásica controlada em 220 V de linha, com corrente contínua na carga?', '°', Math.acos(200 * PI / (3 * Math.SQRT2 * 220)) * 180 / PI, 'V = 297,1 · cos α. cos α = [200//297,1] = 0,673 e α = 47,7°.', da('ELE15960', 'scr-tri', 'Os seis SCRs estão em 47,7°. Rode e leia a média no canal.', Object.fromEntries([1, 2, 3, 4, 5, 6].map((k) => [`scr${k}.alfa`, 47.7])))),
      n('Um buck leva 24 V a 12 V em 100 kHz. Que indutor deixa a ondulação de corrente em 0,6 A de pico a pico?', 'H', 1e-4, 'Com D = 0,5, o indutor vê 24 − 12 = 12 V durante 5 µs. L = [12 · 5 · 10^{−6}//0,6] = 100 µH.')],
    desafio: [
      n('Nesse buck (24 para 12 V, 100 kHz, 100 µH), qual é a menor corrente de carga que ainda mantém a condução contínua?', 'A', 0.3, 'No limite, a corrente do indutor encosta em zero, e a média é metade da ondulação: [0,6//2] = 0,3 A.'),
      n('Um transistor dissipa 15 W. São 1 °C/W da junção à carcaça e 0,5 °C/W dela ao dissipador. Para a junção não passar de 120 °C com 40 °C no ambiente, qual é a maior resistência térmica do dissipador, em °C/W?', '', 80 / 15 - 1.5, 'O total permitido é [120 − 40//15] = 5,33. Descontando 1,5, sobram 3,83 °C/W.', { texto: 'O calor segue as leis de um circuito: 15 A são 15 W, cada ohm é 1 °C/W e a fonte de 40 V é o ambiente. O voltímetro mostra a temperatura da junção.', projeto: () => monta('Circuito térmico', [['voltimetro', -340, 60, 1], ['corrente', -240, 60, 1, { i: 15 }], ['terra', -240, 140], ['resistor', -120, 20, 0, { r: 1 }], ['resistor', 0, 20, 0, { r: 0.5 }], ['resistor', 120, 20, 0, { r: 3.833 }], ['fonte', 220, 60, 1, { v: 40 }]],
        ['voltimetro1.+ corrente1.sai', 'voltimetro1.− corrente1.entra', 'corrente1.sai resistor1.a', 'resistor1.b resistor2.a', 'resistor2.b resistor3.a', 'resistor3.b fonte1.+', 'fonte1.− corrente1.entra', 'terra1.terra corrente1.entra']) })],
  },
  ELE15950: {
    iniciante: [
      n('Qual é a velocidade síncrona de uma máquina de 8 polos em 60 Hz, em rpm?', '', 900, 'n = [120 · 60//8] = 900 rpm.'),
      n('Um motor CC de 220 V tem 0,5 Ω na armadura e puxa 20 A. Qual é a força contraeletromotriz?', 'V', 210, 'E = 220 − 0,5 · 20 = 210 V.')],
    mediano: [
      n('Qual é a corrente de um motor trifásico de 10 cv, 380 V, rendimento 0,88 e FP 0,85? Use 1 cv = 735,5 W.', 'A', 10 * CV / (R3 * 380 * 0.88 * 0.85), 'I = [7355//√3 · 380 · 0,88 · 0,85] = 14,9 A.', calc('partida', 'Leia a corrente nominal e compare com a da partida.', { cv: 10, u: 380, rend: 0.88, fp: 0.85 })),
      n('Um motor de 4 polos em 60 Hz gira a 1746 rpm. Qual é o escorregamento, em %?', '%', 3, 's = [1800 − 1746//1800] = 3 %.', da('ELE15950', 'inducao-partida', 'Rode, espere a partida acabar e calcule o escorregamento com a velocidade lida no canal (1 V vale 1000 rpm).'))],
    dificil: [
      n('Um motor de indução tem R_2\' = 0,5 Ω e reatâncias de dispersão que somam 2 Ω. Desprezando R_1 e a magnetização, com que escorregamento o torque é máximo?', '', 0.25, 'O máximo acontece quando [R_2\'//s] = X. s = [0,5//2] = 0,25.'),
      n('Uma máquina síncrona tem E = V = 127 V por fase, X_s = 4 Ω e δ = 20°. Qual é a potência trifásica?', 'W', 3 * 127 ** 2 / 4 * Math.sin(PI / 9), 'P = 3 · [E · V//X_s] · sen δ = 3 · [127^2//4] · 0,342 = 4137 W.')],
    desafio: [
      n('Uma máquina síncrona ligada em 127 V por fase tem E = 150 V por fase, X_s = 4 Ω e δ = 20°. Quantos var trifásicos ela entrega à rede?', '', 3 * 127 * (150 * Math.cos(PI / 9) - 127) / 4, 'Q = [3 · V//X_s] · (E · cos δ − V) = 95,25 · (140,95 − 127) = 1329 var.', calc('sincrona', 'O diagrama fasorial mostra E adiantado de V. Com E · cos δ maior que V, a máquina fornece reativo.', { fp: 0.95 })),
      n('No motor com R_2\' = 0,5 Ω e reatância de 2 Ω, que resistor externo por fase no rotor, já referido ao estator, põe o torque máximo na partida?', 'Ω', 1.5, 'Na partida s = 1, então R_2\' + R_{ext} = X = 2 Ω. R_{ext} = 1,5 Ω.', calc('inducao', 'Com resistência extra no rotor, a curva de torque se desloca para a partida, sem mudar o máximo.', { rext: 2 }))],
  },
  ELE15955: {
    iniciante: [
      n('Uma barra opera com 13,2 kV numa base de 13,8 kV. Quanto é isso em pu?', '', 13.2 / 13.8, '[13,2//13,8] = 0,957 pu.'),
      n('Uma linha trifásica tem 0,5 Ω por fase e leva 200 A. Quanto ela perde no total?', 'W', 6e4, 'P = 3 · R · I^2 = 3 · 0,5 · 200^2 = 60 kW.')],
    mediano: [
      n('Uma usina de 100 MW gerou 350 400 MWh em um ano de 8760 horas. Qual é o fator de capacidade, em %?', '%', 40, 'O máximo seria 100 · 8760 = 876 000 MWh. [350 400//876 000] = 40 %.'),
      n('Uma turbina eólica tem 100 metros de diâmetro e coeficiente de potência 0,4. Quanto gera com vento de 10 m/s e ar de 1,225 kg/m³?', 'W', 0.5 * 1.225 * PI * 2500 * 1000 * 0.4, 'A = π · 50^2 = 7854 m². P = 0,5 · 1,225 · 7854 · 10^3 · 0,4 = 1,92 MW.')],
    dificil: [
      n('Uma linha curta com 10 + j40 Ω por fase entrega 200 A com FP 0,9 atrasado em 138 kV de linha. Qual é a regulação, em %?', '%', 100 * (Math.hypot(138e3 / R3 + 200 * (9 + 40 * Math.sqrt(0.19)), 200 * (36 - 10 * Math.sqrt(0.19))) / (138e3 / R3) - 1), 'Por fase, V_r = 79 674 V. V_s = V_r + Z · I = 84 961 + j6328, com módulo 85 197 V. Regulação de 6,93 %.', calc('linha', 'A calculadora mostra a regulação e o rendimento de uma linha maior; veja como mudam com o comprimento.', { km: 100 })),
      n('Um feixe tem dois condutores de 14 mm de raio a 40 cm um do outro. Qual é o raio médio geométrico para a indutância, em metros? Use r\' = 0,7788 · r.', '', Math.sqrt(0.014 * Math.exp(-0.25) * 0.4), 'RMG = √(r\' · d) = √(0,0109 · 0,4) = 0,0660. Um condutor sozinho teria 0,0109: o feixe reduz a indutância.', calc('linha', 'Troque 1 por 2 condutores no feixe e veja L cair.', { feixe: '2' }))],
    desafio: [
      n('Uma linha sem perdas de 500 km tem 1 mH/km e 11 nF/km, em 60 Hz, com a ponta aberta. Por quanto a tensão se multiplica na ponta?', '', 1 / Math.cos(120 * PI * Math.sqrt(1.1e-11) * 500), 'β = ω · √(L·C) = 1,25 · 10^{−3} rad/km, e βl = 0,625 rad. Na ponta: [1//cos 0,625] = 1,233. É o efeito Ferranti, e por isso há reatores nas linhas longas.', da('ELE15955', 'modelos', 'O mesmo efeito num modelo π menor: com a chave aberta, a tensão no fim é maior que no começo.')),
      n('Um gerador de 50 MVA com 0,2 pu alimenta um transformador de 100 MVA com 0,1 pu. Qual é a potência de um curto trifásico na saída, em MVA?', '', 200, 'Na base de 100 MVA, o gerador vale 0,2 · [100//50] = 0,4 pu. Total de 0,5 pu: [100//0,5] = 200, em MVA.')],
  },
  ELE15962: {
    iniciante: [
      n('Uma linha tem impedância j0,25 pu. Qual é o módulo da admitância, em pu?', '', 4, '|y| = [1//0,25] = 4 pu.'),
      n('Qual é a corrente de base com 100 MVA e 230 kV?', 'A', 1e8 / (R3 * 230e3), 'I = [100 · 10^6//√3 · 230 · 10^3] = 251 A.')],
    mediano: [
      n('Duas barras de 1 pu estão ligadas por j0,5 pu, com 30° entre elas. Que potência passa, em pu?', '', 1, 'P = [1 · 1//0,5] · sen 30° = 1 pu.'),
      n('Num ponto com Z1 = Z2 = j0,1 e Z0 = j0,2 pu, qual é a corrente de falta fase-terra, em pu?', '', 7.5, 'I = [3//Z_1 + Z_2 + Z_0] = [3//0,4] = 7,5 pu.', calc('rede', 'A mesma falta numa rede de várias barras: veja as correntes por fase.', { ver: 'falta', tipo: 'FT' }))],
    dificil: [
      n('As barras 1 e 2 têm geradores de j0,2 pu cada e se ligam por j0,4 pu. Qual é a corrente de um curto trifásico na barra 1, em pu?', '', 1 / (0.2 * 0.6 / 0.8), 'O gerador 2 chega por 0,2 + 0,4 = 0,6. Em paralelo com 0,2: [0,2 · 0,6//0,8] = 0,15. I = [1//0,15] = 6,67 pu.'),
      n('Numa rede triangular, x12 = 0,1, x13 = 0,2 e x23 = 0,2 pu. A barra 1 é a referência e a 2 puxa 2 pu. Que fluxo CC passa pela linha 1–2, em pu?', '', 1.6, 'São dois caminhos em paralelo, de 0,1 e de 0,4. Pela linha direta vai 2 · [0,4//0,5] = 1,6 pu.', da('ELE15962', 'fluxo-cc', 'Cada reatância virou um resistor e a potência, corrente. O amperímetro da linha 1–2 mostra o fluxo.', { 'corrente1.i': 2, 'resistor2.r': 0.2, 'resistor3.r': 0.2 }))],
    desafio: [
      n('Com Z1 = Z2, a corrente da falta entre duas fases é quantos % da corrente do curto trifásico?', '%', 50 * R3, 'I_{FF} = [√3 · V//Z_1 + Z_2] = [√3//2] · [V//Z_1]. São 86,6 % da trifásica.'),
      n('Uma carga de FP 1 está no fim de uma linha de j0,2 pu alimentada com 1 pu. Qual é a maior potência que ela pode receber, em pu?', '', 2.5, 'O máximo vem com R = X = 0,2: V = [1//√2] e P = [0,5//0,2] = 2,5 pu. É a ponta da curva PV: além dela, a tensão entra em colapso.')],
  },
  ELE15961: {
    iniciante: [
      n('Qual é a corrente de uma torneira elétrica de 4400 W em 220 V?', 'A', 20, 'I = [4400//220] = 20 A.'),
      n('Um chuveiro de 5500 W fica ligado meia hora por dia. Quantos kWh gasta em 30 dias?', '', 82.5, '5,5 · 0,5 · 30 = 82,5, em kWh.')],
    mediano: [
      n('Um circuito de 220 V e 25 A, com FP 1, tem 20 metros de fio de 4 mm² (5,52 Ω/km). Qual é a queda de tensão, em %?', '%', 100 * 2 * 0.02 * 5.52 * 25 / 220, 'Ida e volta: 2 · 0,020 · 5,52 = 0,221 Ω. Queda de 0,221 · 25 = 5,52 V, ou 2,51 %.', calc('condutor', 'Veja a seção escolhida, o disjuntor e a queda calculada pela tabela do app.', { p: 5500, l: 20 })),
      n('Uma sala de 60 m² pede 500 lux, com u = 0,6 e d = 0,8. Quantas luminárias de 4000 lúmens são necessárias, no mínimo?', '', 16, 'Fluxo total: [500 · 60//0,6 · 0,8] = 62 500 lúmens. [62 500//4000] = 15,6: são 16 luminárias.')],
    dificil: [
      n('Uma haste de 2,4 metros e 15 mm de diâmetro está num solo de 100 Ω·m. Qual é a resistência de terra, por R = [ρ//2πL] · ln([4L//d])?', 'Ω', 100 / (4.8 * PI) * Math.log(640), 'R = [100//15,08] · ln 640 = 6,631 · 6,461 = 42,8 Ω.', calc('aterra', 'Leia o valor de uma haste e veja quanto se ganha com mais delas.', { n: 3 })),
      n('Num esquema TT com DR de 30 mA, qual é a maior resistência de terra que mantém o toque abaixo de 25 V, em área molhada?', 'Ω', 25 / 0.03, 'R = [25//0,030] = 833 Ω. Sem DR, com um disjuntor que só abre com 100 A, seriam 0,25 Ω: impossível na prática.')],
    desafio: [
      n('Três chuveiros de 5500 W em 220 V estão ligados entre fases diferentes de uma rede 220/127 V. Qual é a corrente em cada fase da entrada?', 'A', 16500 / (R3 * 220), 'As cargas formam um triângulo equilibrado: I = [16 500//√3 · 220] = 43,3 A, e não 25 nem 50 A.'),
      n('Cada fase alimenta lâmpadas com 10 A de fundamental e 4 A de 3ª harmônica, iguais nas três. Qual é a corrente eficaz no neutro?', 'A', 12, 'As fundamentais se anulam, mas as terceiras estão em fase nas três fases e se somam: 3 · 4 = 12 A. O neutro leva mais que cada fase, de 10,8 A.')],
  },
  ELE15967: {
    iniciante: [
      n('Qual é a corrente nominal de um transformador trifásico de 300 kVA em 380 V?', 'A', 3e5 / (R3 * 380), 'I = [300 000//√3 · 380] = 456 A.', calc('curto', 'Leia a corrente nominal e compare com a de curto.', { u: 380 })),
      n('Quantos watts tem um motor de 50 cv no eixo? Use 1 cv = 735,5 W.', 'W', 50 * CV, '50 · 735,5 = 36 775 W, ou 36,8 kW.')],
    mediano: [
      n('Qual é a corrente nominal desse motor de 50 cv em 380 V, com rendimento 0,92 e FP 0,86?', 'A', 50 * CV / (R3 * 380 * 0.92 * 0.86), 'I = [36 775//√3 · 380 · 0,92 · 0,86] = 70,6 A.', calc('partida', 'Leia a corrente nominal e veja as opções de partida.', {})),
      n('Uma carga de 100 kW tem FP 0,75. Quantos kvar de capacitores levam a 0,95?', '', 100 * (Math.tan(Math.acos(0.75)) - Math.tan(Math.acos(0.95))), 'Q = 100 · (tg 41,4° − tg 18,2°) = 100 · (0,882 − 0,329) = 55,3 kvar.', calc('fp', 'Veja também quanto a corrente e a perda nos cabos caem.', {}))],
    dificil: [
      n('Um motor de 100 A parte com 6 vezes a corrente nominal, num transformador de 500 kVA, 380 V e 5 %. Qual é a queda de tensão, em %, por impedância vezes corrente?', '%', 100 * 0.05 * R3 * 380 * 600 / 5e5, 'A partida puxa √3 · 380 · 600 = 395 kVA, ou 0,79 do transformador. Queda de 0,79 · 5 = 3,95 %.'),
      n('Um relé normal inversa tem ajuste de 200 A e dial 0,2. Em quanto tempo abre com 1000 A? t = [0,14 · dial//M^{0,02} − 1].', 's', 0.028 / (5 ** 0.02 - 1), 'M = [1000//200] = 5 e 5^{0,02} − 1 = 0,0327. t = [0,028//0,0327] = 0,856 s.', calc('rele', 'Leia o tempo do relé da carga.', { icc: 1000, ia: 200, da: 0.2 }))],
    desafio: [
      n('Um transformador de 500 kVA está cheio com 400 kW e FP 0,8. Corrigindo tudo para FP 0,95, quantos kW a mais cabem nele?', '', 75, 'Com 0,95 passam 500 · 0,95 = 475 kW. São 475 − 400 = 75 a mais, sem trocar o transformador.'),
      n('Um cabo de cobre e PVC (K = 115) de 25 mm² sofre um curto de 8 kA. Em quanto tempo a proteção precisa abrir?', 's', (115 * 25 / 8000) ** 2, 'I^2 · t = K^2 · S^2, então t = ([115 · 25//8000])^2 = 0,129 s.')],
  },
  ELE15965: {
    iniciante: [
      n('Uma lâmpada de 100 W foi trocada por uma de 15 W e fica acesa 5 horas por dia. Quantos kWh se poupam em 30 dias?', '', 12.75, '0,085 · 5 · 30 = 12,75, em kWh.'),
      n('Uma geladeira gasta 40 kWh por mês a R$ 0,90 por kWh. Quanto custa por ano, em reais?', '', 432, '40 · 0,90 · 12 = 432 reais.')],
    mediano: [
      n('Uma troca de R$ 5000 economiza R$ 250 por mês. Em quantos meses se paga, sem juros?', '', 20, '[5000//250] = 20 meses.'),
      n('Um ar-condicionado retira 3500 W de calor com COP 3,2. Que potência elétrica ele puxa?', 'W', 3500 / 3.2, 'P = [3500//3,2] = 1094 W.')],
    dificil: [
      n('Investir R$ 20000 para economizar R$ 5000 por ano durante 8 anos, com juros de 10 %. Qual é o VPL, em reais?', '', 5000 * (1 - 1.1 ** -8) / 0.1 - 20000, 'O fator é [1 − 1,1^{−8}//0,1] = 5,335. 5000 · 5,335 − 20 000 = 6675 reais.', calc('viavel', 'Leia o VPL e veja como ele muda com a taxa de juros.', { inv: 20000, p0: 5000, p1: 0, h: 1000, t: 1, i: 10, n: 8 })),
      n('Um investimento de R$ 10000 devolve R$ 6000 por ano durante 2 anos. Qual é a taxa interna de retorno, em %?', '%', 100 * (12 / (Math.sqrt(276) - 6) - 1), 'Com x = [1//1 + i]: 6x + 6x² = 10, e x = 0,8844. i = 13,1 % ao ano.', calc('viavel', 'Leia a taxa interna de retorno.', { inv: 10000, p0: 6000, p1: 0, h: 1000, t: 1, n: 2 }))],
    desafio: [
      n('Uma bomba de 10 kW vence uma altura fixa que é metade da pressão total; a outra metade é atrito, que cai com o quadrado da vazão. Com 80 % da vazão e o mesmo rendimento, que potência ela pede?', 'W', 6560, 'A pressão passa a 0,5 + 0,5 · 0,8^2 = 0,82. A potência é vazão vezes pressão: 0,8 · 0,82 · 10 = 6,56 kW. A regra do cubo daria 5,12 kW, otimista demais aqui.'),
      n('Com 1000 kWh de gás, uma cogeração dá 350 kWh elétricos e 450 kWh de calor. Separados, usariam uma usina de 50 % e uma caldeira de 90 %. Quantos % de combustível a cogeração poupa?', '%', 100 / 6, 'Separados: [350//0,5] + [450//0,9] = 700 + 500 = 1200 kWh. A economia é [200//1200] = 16,7 %.')],
  },
};
