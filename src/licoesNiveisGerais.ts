// Exercícios por nível de laboratório de química, ambiente, pesquisa, segurança, gestão, leis e extensão. Conferência em teste/gerais.ts, na mesma ordem.
import { n, type PorNivel } from './licoesTreino.ts';

export const GERAIS: Record<string, PorNivel> = {
  QUI15928: {
    iniciante: [
      n('Quantos gramas de NaOH (M = 40) fazem 100 mL de solução a 0,5 mol por litro?', '', 2, '0,5 · 0,1 = 0,05 mol. Vezes 40: 2.'),
      n('Três titulações gastaram 20,1, 19,9 e 20,0 mL. Qual é a média, em mL?', '', 20, '[20,1 + 19,9 + 20,0//3] = 20.')],
    mediano: [
      n('Dilui-se 1 mL em 10 mL, três vezes seguidas. Quantas vezes a solução final é mais fraca?', '', 1000, '10 · 10 · 10 = 1000. É mais exato que medir 1 microlitro.'),
      n('Titulam-se 10 mL de H₂SO₄ com 16 mL de NaOH a 0,1 mol por litro. Qual é a concentração do ácido, em mol por litro?', '', 0.08, 'O ácido dá 2 prótons: [0,1 · 16//2 · 10] = 0,08.')],
    dificil: [
      n('Recolhem-se 250 mL de hidrogênio sobre água, a 20 °C e 101,3 kPa. O vapor de água responde por 2,3 kPa. Quantos milimols de H₂ há?', '', 99 * 250 / (8.314 * 293.15), 'A pressão do gás é 99 kPa. n = [99 · 0,25//8,314 · 293,15] = 0,01016 mol, ou seja, 10,2.'),
      n('Uma peça de 80 g de metal a 100 °C cai em 100 g de água a 20 °C, e tudo para em 26 °C. Qual é o calor específico do metal, em J por g por °C?', '', 100 * 4.18 * 6 / (80 * 74), 'A água ganhou 100 · 4,18 · 6 = 2508 J. c = [2508//80 · 74] = 0,424. Está perto do ferro, 0,45.')],
    desafio: [
      n('Misturam-se 50 mL de ácido acético (pK_a = 4,76) a 0,1 mol por litro com 30 mL de NaOH a 0,1. Qual é o pH?', '', 4.76 + Math.log10(1.5), 'Ficam 3 milimols de acetato e 2 de ácido: pH = 4,76 + log 1,5 = 4,94. É uma solução tampão.'),
      n('A absorbância de um padrão de 2 mg/L é 0,30 e a de um de 6 mg/L, 0,86. Uma amostra, diluída 5 vezes, dá 0,58. Quantos mg/L ela tinha?', '', 20, 'Na reta entre os padrões, 0,58 está no meio: 4 mg/L. Vezes a diluição: 4 · 5 = 20.')],
  },
  HID15930: {
    iniciante: [
      n('As plantas de um campo guardam 20 000 kJ. Com 10 % por nível, quantos kJ chegam aos animais que comem os herbívoros?', '', 200, '20 000 · 0,1 · 0,1 = 200.'),
      n('Uma torneira pinga 40 litros por dia. Quantos m³ se perdem em 30 dias?', '', 1.2, '40 · 30 = 1200 litros, ou seja, 1,2.')],
    mediano: [
      n('Uma fábrica lança 200 m³ por dia com DBO de 300 mg/L. Quantos quilogramas de DBO por dia?', '', 60, '300 mg/L são 0,3 kg por m³: 200 · 0,3 = 60.'),
      n('Cada pessoa gera 54 g de DBO por dia. A quantas pessoas equivale uma fábrica que lança 60 kg por dia?', '', 10000 / 9, '[60 000//54] = 1111. É o equivalente populacional.')],
    dificil: [
      n('A DBO de 5 dias deu 200 mg/L, com k = 0,23 por dia. Qual é a DBO última, em mg/L?', '', 200 / (1 - Math.exp(-1.15)), 'L_0 = [200//1 − e^{−1,15}] = [200//0,683] = 293.'),
      n('Uma cidade recicla 20 % do lixo e composta 30 % do que sobra. Quantos % do total vão para o aterro?', '%', 56, '0,8 · 0,7 = 0,56, ou 56 %.')],
    desafio: [
      n('Depois de um lançamento, L = 20 e D = 1 mg/L, com k_d = 0,3 e k_r = 0,6 por dia. Em quantos dias o oxigênio é mínimo?', '', Math.log(2 * (1 - 0.3 / 6)) / 0.3, 't = [1//k_r − k_d] · ln([k_r//k_d] · (1 − [D · (k_r − k_d)//k_d · L])) = [1//0,3] · ln(2 · 0,95) = 2,14.'),
      n('O CO₂ de uma floresta plantada é 10 toneladas por hectare por ano. Uma frota roda 1 milhão de km a 12 km por litro, com 2,3 kg de CO₂ por litro. Quantos hectares compensam?', '', 1e6 / 12 * 2.3 / 1e4, '[1 000 000//12] = 83 333 litros, com 191,7 toneladas. Por 10: 19,2. Só vale enquanto a floresta cresce.')],
  },
  ELE15938: {
    iniciante: [
      n('Um experimento testa 4 temperaturas, com 3 repetições de cada. Quantos ensaios são?', '', 12, '4 · 3 = 12.'),
      n('Uma busca achou 240 artigos. O título descartou 180 e a leitura do resumo, metade do resto. Quantos sobraram?', '', 30, '240 − 180 = 60, e a metade é 30.')],
    mediano: [
      n('O erro da média de 9 medidas é 0,6. Com o mesmo desvio, quantas medidas o reduzem a 0,2?', '', 81, 'O erro cai com a raiz de n. Para um terço, 9 vezes mais: 81.'),
      n('Um teste acertou 45 dos 50 casos com defeito e deu alarme em 10 dos 100 sem defeito. Quantos % dos alarmes são verdadeiros?', '%', 4500 / 55, 'São 55 alarmes, e 45 verdadeiros: [45//55] = 0,818, ou 81,8 %.')],
    dificil: [
      n('Cinco pares de medidas têm x = 1, 2, 3, 4, 5 e y = 2, 4, 5, 4, 5. Qual é o coeficiente de correlação?', '', 6 / Math.sqrt(60), 'As médias são 3 e 4. A soma dos produtos dos desvios é 6, e as dos quadrados, 10 e 6. r = [6//√60] = 0,775.'),
      n('Quer-se manter em 5 % a chance total de falso alarme em 10 testes. Pela correção de Bonferroni, qual é o limite de p em cada um?', '', 0.005, '[0,05//10] = 0,005.')],
    desafio: [
      n('Dois tratamentos diferem em 1 unidade, com desvio de 2. Quantas medidas por grupo dão 80 % de chance de ver a diferença, a 5 %? Use n = 2 · (1,96 + 0,84)² · (σ/Δ)² e arredonde para cima.', '', 63, '2 · 7,84 · 4 = 62,7, ou seja, 63. Fazer com 10 por grupo é quase jogar o tempo fora.'),
      n('Uma hipótese em cada dez testadas é verdadeira. O teste acha 80 % das verdadeiras e dá 5 % de falso alarme. Quantos % das descobertas são reais?', '%', 100 * 0.08 / 0.125, 'Em 1000: 80 verdadeiras achadas e 45 enganos. [80//125] = 0,64, ou 64 %.')],
  },
  ELE15948: {
    iniciante: [
      n('Uma lâmpada de 9 W fica acesa 5 horas por dia. Quantos kWh gasta em 30 dias?', '', 1.35, '9 · 5 · 30 = 1350 Wh, ou seja, 1,35.'),
      n('Uma oficina tem 24 alunos em grupos de 3, e cada grupo usa 4 LEDs. Quantos LEDs são precisos?', '', 32, '[24//3] = 8 grupos, vezes 4: 32. Leve uns a mais.')],
    mediano: [
      n('Uma casa gasta 180 kWh por mês a R$ 0,90. O chuveiro é 40 % disso. Quantos reais por mês se poupam com banhos 25 % mais curtos?', '', 16.2, '180 · 0,4 · 0,25 = 18 kWh, a R$ 0,90: 16,20.'),
      n('Três LEDs em paralelo, cada um com o seu resistor e 10 mA, saem de pilhas de 2000 mAh. Quantas horas duram?', '', 2000 / 30, 'São 30 mA: [2000//30] = 66,7.')],
    dificil: [
      n('Uma extensão de 20 metros, com fio de 1 mm² (18 mΩ por metro), alimenta 1100 W em 127 V. Qual é a queda de tensão?', 'V', 1100 / 127 * 0.72, 'A corrente é 8,66 A e o fio, ida e volta, tem 40 · 0,018 = 0,72 Ω. A queda é 6,24 V, quase 5 %.'),
      n('Uma tomada frouxa tem 0,2 Ω de contato e passa 20 A. Quanto calor ela gera?', 'W', 80, 'P = R · I^2 = 0,2 · 400 = 80 W, num ponto só. É assim que começa o incêndio.')],
    desafio: [
      n('A conta mostra 210 kWh, e os aparelhos levantados somam 165. Suspeita-se de uma fuga de corrente que dura o mês todo, em 127 V. De quantos ampères seria?', 'A', 45000 / 720 / 127, 'Faltam 45 kWh em 720 horas: 62,5 W o tempo todo. [62,5//127] = 0,492 A. O DR de 30 mA já teria desarmado.'),
      n('Uma oficina custa R$ 200 fixos mais R$ 12 por aluno, e o edital paga R$ 1000. Dez por cento dos inscritos faltam, mas o kit deles já foi comprado. Quantos alunos presentes cabem, no máximo?', '', 59, '[800//12] = 66 kits. Com 10 % de falta, vêm 59,4: 59.')],
  },
  ELE15959: {
    iniciante: [
      n('Um painel de 100 W recebe 5 horas de sol pleno, com 80 % de rendimento no resto do sistema. Quantos Wh entrega por dia?', '', 400, '100 · 5 · 0,8 = 400.'),
      n('A caixa tem 1 metro de altura até o sensor, e ele mede 0,35 metro até a água. Que altura de água há, em metros?', '', 0.65, '1 − 0,35 = 0,65.')],
    mediano: [
      n('Uma bateria de lítio de 12,8 V e 50 Ah pode usar 80 % da carga. Quantos Wh ela dá?', '', 512, '12,8 · 50 · 0,8 = 512.'),
      n('A bomba enche 500 litros em 20 minutos, e a escola gasta 300 litros por hora enquanto isso. Quantos litros por hora a bomba empurra?', '', 1800, 'O saldo é 1500 litros por hora. Mais o gasto: 1500 + 300 = 1800.')],
    dificil: [
      n('O som anda a 331,3 + 0,606 · T, em m/s. O programa supõe 20 °C, mas faz 35. Quantos % a distância sai menor do que é?', '%', 100 * (1 - 343.42 / 352.51), 'As velocidades são 343,4 e 352,5. [343,4//352,5] = 0,974: sai 2,58 % menor. Um sensor de temperatura corrige.'),
      n('Um painel de 60 W a 18 V alimenta, por um controlador PWM, uma bateria a 13 V. Quantos watts aproveita, se a corrente é a mesma do painel?', 'W', 60 / 18 * 13, 'I = [60//18] = 3,33 A. Na bateria, 3,33 · 13 = 43,3 W. Um controlador MPPT recupera quase todo o resto.')],
    desafio: [
      n('Um sistema tem três partes em série, com disponibilidades 0,99, 0,95 e 0,90. Duplica-se a pior. Qual é a disponibilidade do conjunto?', '%', 100 * 0.99 * 0.95 * 0.99, 'Duas em paralelo dão 1 − 0,1^2 = 0,99. 0,99 · 0,95 · 0,99 = 0,931, ou 93,1 %.', 'Só falha a pior se as duas cópias falham juntas: 1 %. Partindo de 0,9405 das outras partes, sobra 0,9405 · 0,99 = 0,931, ou 93,1 %.'),
      n('A bomba liga em 30 % e desliga em 80 % de uma caixa de 1000 litros. Ela dá 1500 litros por hora e a escola gasta 500. Quantas partidas por hora são?', '', 2 / 3, 'Encher 500 litros, com saldo de 1000 por hora, leva 0,5 hora; esvaziar, 1 hora. Ciclo de 1,5 hora: 0,667.')],
  },
  ELE15968: {
    iniciante: [
      n('Quantos módulos de 550 W fazem um sistema de 5,5 kW de pico?', '', 10, '[5500//550] = 10.'),
      n('Um nó manda uma leitura a cada 15 minutos. Quantas manda por dia?', '', 96, 'São 4 por hora: 4 · 24 = 96.')],
    mediano: [
      n('Uma entidade gasta 700 kWh por mês. Com 4,8 horas de sol pleno, 30 dias e PR de 0,8, quantos kW de pico cobrem o gasto?', '', 700 / 115.2, 'Cada kW dá 115,2 kWh por mês: [700//115,2] = 6,08.'),
      n('O módulo tem 45 V em circuito aberto a 25 °C e ganha 0,3 % por grau abaixo disso. Quantos volts dá a 5 °C?', 'V', 47.7, '45 · (1 + 0,003 · 20) = 47,7 V.')],
    dificil: [
      n('O inversor aguenta 600 V. Com 47,7 V por módulo no dia mais frio, quantos módulos em série cabem?', '', 12, '[600//47,7] = 12,6: cabem 12. Com 13 o inversor queima numa manhã fria.'),
      n('Mil casas foram convidadas e 400 aceitaram. As que aceitaram pouparam 25 kWh em média. Qual foi a economia média por casa convidada, em kWh?', '', 10, '25 · 0,4 = 10. É esse número que diz quanto o programa rende em escala.')],
    desafio: [
      n('Um sistema de R$ 22 000 poupa R$ 5000 por ano, mas perde 0,5 % ao ano. Quanto poupa ao todo em 25 anos, em reais?', '', 5000 * (1 - 0.995 ** 25) / 0.005, 'Soma geométrica: 5000 · [1 − 0,995^{25}//0,005] = 117 776. Sem a perda seriam 125 mil.'),
      n('Um painel de 5 kW de pico gera 5 kW ao meio-dia num ramal de 0,4 Ω de resistência, em 220 V. De quantos % a tensão no local sobe?', '%', 100 * 0.4 * 5000 / 220 / 220, 'A corrente é 22,7 A e sobe 9,09 V: [9,09//220] = 0,0413, ou 4,13 %. É por isso que muito inversor desliga ao meio-dia.')],
  },
  HID15964: {
    iniciante: [
      n('Quantas horas por dia, no máximo, se pode ficar a 95 dB(A) sem proteção, pela NR-15?', '', 2, 'De 85 a 95 são dois passos de 5 dB: 8, 4, 2.'),
      n('Um protetor auricular tira 18 dB de um ruído de 98 dB(A). Quanto chega ao ouvido?', 'dB', 80, '98 − 18 = 80 dB. Mal colocado, tira bem menos.')],
    mediano: [
      n('Uma empresa de 250 pessoas trabalhou 2000 horas por pessoa no ano e teve 4 acidentes com afastamento. Qual é a taxa por milhão de horas?', '', 8, '250 · 2000 = 500 mil horas. [4 · 1 000 000//500 000] = 8.'),
      n('A 2 metros de uma máquina pequena, ao ar livre, há 94 dB. Quantos há a 8 metros?', 'dB', 94 - 20 * Math.log10(4), 'Cada vez que a distância dobra, 6 dB a menos: 94 − 12 = 82 dB.')],
    dificil: [
      n('Uma jornada tem 2 horas a 95 dB(A), 3 horas a 90 e 3 horas a 85. Qual é a dose?', '%', 212.5, '[2//2] + [3//4] + [3//8] = 2,125, ou 212,5 %.'),
      n('Um ambiente de 200 m³ recebe 0,5 m³ de ar limpo por segundo. Em quantos segundos um vapor cai a 5 % do que era?', 's', 400 * Math.log(20), 'A constante de tempo é [200//0,5] = 400 s. t = 400 · ln 20 = 1198 s, uns 20 minutos.')],
    desafio: [
      n('Que nível constante, por 8 horas, dá a mesma dose de 212,5 %, com 5 dB por dobra?', 'dB', 85 + 5 * Math.log2(2.125), 'L = 85 + 5 · log_2 2,125 = 85 + 5 · 1,087 = 90,4 dB.'),
      n('Três barreiras independentes falham com probabilidades 0,1, 0,05 e 0,02. O perigo aparece 200 vezes por ano. Quantos acidentes se esperam em 10 anos?', '', 0.2, '0,1 · 0,05 · 0,02 = 0,0001. Vezes 2000 ocorrências: 0,2. Mas uma causa comum, como a pressa, derruba as três juntas.')],
  },
  EPR15963: {
    iniciante: [
      n('Uma equipe faz 480 peças com 6 pessoas em 8 horas. Quantas peças por pessoa por hora?', '', 10, '[480//6 · 8] = 10.'),
      n('Em 500 peças, 15 saíram com defeito. Qual é a taxa de defeitos?', '%', 3, '[15//500] = 0,03, ou 3 %.')],
    mediano: [
      n('Uma empresa vende R$ 1,2 milhão por ano a preço de custo e tem em média R$ 200 mil em estoque. Quantas vezes o estoque gira por ano?', '', 6, '[1200//200] = 6: um giro a cada dois meses.'),
      n('Uma máquina ficou disponível 90 % do tempo, rodou a 95 % da velocidade e 98 % das peças saíram boas. Qual é o OEE?', '%', 90 * 0.95 * 0.98, '0,90 · 0,95 · 0,98 = 0,838, ou 83,8 %.')],
    dificil: [
      n('A demanda durante o prazo de entrega tem desvio de 12 peças. Para faltar em só 5 % dos ciclos (z = 1,645), qual é o estoque de segurança?', '', 1.645 * 12, '1,645 · 12 = 19,7.'),
      n('A demanda é de 440 peças num turno de 440 minutos, e uma peça leva 3,6 minutos de trabalho somando tudo. Quantos postos são precisos, no mínimo?', '', 4, 'O ritmo pedido é 1 peça por minuto. [3,6//1] = 3,6, e não há posto pela metade: 4.')],
    desafio: [
      n('Clientes chegam ao acaso, 8 por hora, e um caixa atende 10 por hora, em média. Quantas pessoas há na loja, em média, no modelo M/M/1?', '', 4, 'ρ = 0,8. L = [0,8//1 − 0,8] = 4.', 'Pela lei de Little: cada um fica [1//10 − 8] = 0,5 hora, e chegam 8 por hora: 8 · 0,5 = 4.'),
      n('Um jornaleiro compra a R$ 2 e vende a R$ 5; o que sobra vai para o lixo. A demanda é igual entre 0 e 100. Quantos jornais dão o maior lucro médio?', '', 60, 'Compre até a chance de vender o próximo ser [2//5]: P(demanda < Q) = [5 − 2//5] = 0,6. Q = 60.')],
  },
  EPR15969: {
    iniciante: [
      n('O serviço custa R$ 15 000 e o ISS do município é de 3 %. Quanto é o imposto, em reais?', '', 450, '15 000 · 0,03 = 450.'),
      n('Uma obra foi entregue em 2026. Até que ano vai a garantia de solidez do Código Civil?', '', 2031, 'São cinco anos: 2026 + 5 = 2031.')],
    mediano: [
      n('Uma empresa tem 600 empregados. Nessa faixa a lei reserva 4 % das vagas para pessoas com deficiência. Quantas vagas são?', '', 24, '600 · 0,04 = 24.'),
      n('O salário é de R$ 6000. Quanto se recebe de férias, com um terço a mais, em reais e sem descontos?', '', 8000, '6000 + 2000 = 8000.')],
    dificil: [
      n('A jornada passa de 42 para 40 horas por semana, com o mesmo salário. Quantos % sobe o valor da hora?', '%', 5, '[42//40] = 1,05: sobe 5 %.'),
      n('Uma empresa cobra R$ 50 000 com 5 % de imposto por dentro e 30 % de custos sobre o preço. Quanto sobra, em reais?', '', 32500, '50 000 · (1 − 0,05 − 0,30) = 32 500.')],
    desafio: [
      n('Três sócios têm 50 %, 30 % e 20 % das quotas de uma limitada de R$ 100 mil, já toda paga. A empresa quebra devendo R$ 400 mil, sem fraude. Quanto o segundo sócio perde, em reais?', '', 30000, 'O capital já foi pago, e a responsabilidade vai só até ele: 0,3 · 100 000 = 30 000. Fraude ou mistura de contas muda isso.'),
      n('Um perito mede uma sobretensão e estima 70 % de chance de ela ter queimado um equipamento, contra 20 % de defeito próprio e 10 % de outra causa. Um exame, que dá positivo em 90 % dos casos de sobretensão e em 10 % dos outros, deu positivo. Qual é a chance agora?', '%', 100 * 0.63 / 0.66, '0,7 · 0,9 = 0,63 e 0,3 · 0,1 = 0,03. [0,63//0,66] = 0,955, ou 95,5 %. O laudo mostra a conta e não decide a culpa.')],
  },
};
