// Lições de Instalações Prediais, Instalações Industriais e Eficiência Energética. Mesmas regras de licoes.ts.
import { monta } from './exemplos.ts';
import type { Licao } from './licoes.ts';

const PI = Math.PI, R3 = Math.sqrt(3);
export const INSTALACAO: Record<string, Licao[]> = {
  ELE15961: [
    { id: 'previsao', titulo: 'Projeto residencial: carga e circuitos', teoria: [
      'A NBR 5410 dá o mínimo de pontos e de carga por cômodo. Na iluminação são 100 VA até 6 metros quadrados e mais 60 VA para cada 4 metros quadrados inteiros que passarem disso.',
      'Tomadas de uso geral: em salas e quartos, uma a cada 5 metros de perímetro, ou fração, com 100 VA cada. Em cozinhas e áreas de serviço, uma a cada 3,5 metros, com 600 VA nas três primeiras e 100 VA nas outras.',
      'Chuveiro, ar-condicionado e outros aparelhos fixos acima de 10 A ganham circuito próprio, com a potência da placa.',
      'Iluminação e tomadas ficam em circuitos separados. As tomadas da cozinha e da área de serviço também têm circuitos só delas.',
      'Nem tudo liga ao mesmo tempo. A demanda é a carga instalada vezes o fator de demanda, que cada distribuidora publica:',
      '= D = soma de P·f_d'],
      pratica: { texto: 'Uma tomada em 127 V com um fio longo de 1 Ω até ela. Rode e leia a tensão no aparelho. Feche a chave, que liga um segundo aparelho no mesmo circuito, e veja a tensão cair para os dois.', projeto: () => monta('Dois aparelhos no mesmo circuito', [['gerador', -260, 60, 1, { amp: 179.6, f: 60 }], ['resistor', -140, 20, 0, { r: 1 }], ['resistor', -20, 60, 1, { r: 24 }], ['voltimetro', 90, 60, 1, { modo: 'rms' }], ['chave', 260, 20], ['resistor', 340, 60, 1, { r: 12 }], ['terra', -260, 140]],
        ['gerador1.+ resistor1.a', 'resistor1.b resistor2.a', 'resistor2.a voltimetro1.+', 'voltimetro1.+ chave1.a', 'chave1.b resistor3.a', 'resistor3.b voltimetro1.−', 'voltimetro1.− resistor2.b', 'resistor2.b gerador1.−', 'terra1.terra gerador1.−']) },
      exercicios: [
        { pergunta: 'Qual é a carga mínima de iluminação de uma sala de 5 por 4 metros, em VA?', unidade: '', resposta: 280, resolucao: 'São 20 metros quadrados: 6 valem 100 VA e sobram 14, que têm três partes inteiras de 4: 100 + 3 · 60 = 280 VA.' },
        { pergunta: 'Quantas tomadas de uso geral essa sala precisa ter?', unidade: '', resposta: 4, resolucao: 'O perímetro é 18 metros: [18//5] = 3,6, que sobe para 4 tomadas.' },
        { pergunta: 'E uma cozinha com 12 metros de perímetro: qual é a carga total das tomadas de uso geral, em VA?', unidade: '', resposta: 1900, resolucao: '[12//3,5] = 3,43 dá 4 tomadas: 3 · 600 + 100 = 1900 VA.' }] },
    { id: 'condutores', titulo: 'Dimensionamento de condutores', teoria: [
      'O condutor tem de atender a todos os critérios, e vale a maior seção: capacidade de corrente, queda de tensão, seção mínima, proteção contra sobrecarga e contra curto.',
      '= I_B = [P//V·cos φ·η],   I_B = [P//√3·V·cos φ·η] no trifásico',
      'A tabela de capacidade vale a 30 °C e com um circuito só. Calor e circuitos juntos no mesmo eletroduto reduzem o valor:',
      '= I_Z = I_{tabela}·f_t·f_a',
      'Queda de tensão, com L em quilômetros e k = 2 no monofásico ou √3 no trifásico:',
      '= ΔV = k·I_B·L·(r·cos φ + x·sen φ)',
      'No circuito terminal o limite é 4 %. Do medidor ao ponto de uso, em baixa tensão, é 5 %. As mínimas são 1,5 mm² na iluminação e 2,5 mm² nas tomadas.',
      'Os fios ocupam no máximo 53 % do eletroduto com um condutor, 31 % com dois e 40 % com três ou mais.'],
      pratica: { texto: 'Chuveiro de 5500 W em 220 V. Junte três circuitos no mesmo eletroduto e veja a seção subir. Depois troque a isolação, a temperatura e a distância, e note qual critério decide.', ferramenta: 'condutor', v: { grupo: 3 } },
      exercicios: [
        { pergunta: 'Qual é a corrente de um chuveiro de 7500 W em 220 V?', unidade: 'A', resposta: 7500 / 220, resolucao: '[7500//220] = 34,1 A.' },
        { pergunta: 'Um fio de 6 mm² em PVC leva 41 A pela tabela (B1, dois carregados). Quanto leva a 40 °C (fator 0,87) com 2 circuitos juntos (fator 0,80)?', unidade: 'A', resposta: 41 * 0.87 * 0.8, resolucao: '41 · 0,87 · 0,80 = 28,5 A.' },
        { pergunta: 'Um circuito de 127 V e 20 A, com FP 1, tem 30 metros de fio de 2,5 mm² (8,87 Ω/km a 70 °C). Qual é a queda, em %?', unidade: '%', resposta: (2 * 20 * 0.03 * 8.87 * 100) / 127, resolucao: '2 · 20 · 0,03 · 8,87 = 10,64 V, que são 8,38 % de 127 V. É preciso um fio maior.' }] },
    { id: 'protecao', titulo: 'Disjuntor, DR e DPS', teoria: [
      'O disjuntor protege o fio, não o aparelho nem a pessoa. Sua corrente nominal fica entre a da carga e a que o condutor aguenta:',
      '= I_B ≤ I_n ≤ I_Z',
      'A parte térmica abre em sobrecargas, devagar. A magnética abre na hora em curtos: a curva B entre 3 e 5 vezes I_n, a C entre 5 e 10 e a D entre 10 e 20. Motores pedem C ou D.',
      'O DR soma a corrente que vai com a que volta. Se a diferença passa de 30 mA, alguém ou alguma coisa está conduzindo para a terra, e ele abre. A norma o exige em banheiros, cozinhas, áreas de serviço, garagens e áreas externas.',
      'O DPS desvia para a terra os surtos que chegam pela rede, como os de raios.'],
      pratica: { texto: 'Uma pessoa (1000 Ω) toca uma carcaça energizada. O amperímetro mostra a corrente pelo corpo. Rode com a chave aberta, sem fio de proteção: são mais de 100 mA. Feche a chave, que liga a carcaça à terra, e compare. O resistor de 0,5 Ω é o fio da fase.', projeto: () => monta('Choque e fio de proteção', [['gerador', -310, 60, 1, { amp: 179.6, f: 60 }], ['resistor', -140, 20, 0, { r: 0.5 }], ['amperimetro', 0, 20, 0, { modo: 'rms' }], ['resistor', 100, 80, 1, { r: 1000 }], ['chave', 0, -60], ['resistor', 200, 80, 1, { r: 0.5 }], ['terra', -310, 180]],
        ['gerador1.+ resistor1.a', 'resistor1.b amperimetro1.+', 'chave1.a amperimetro1.+', 'amperimetro1.− resistor2.a', 'chave1.b resistor3.a 200,-60', 'resistor2.b gerador1.− -310,140', 'resistor3.b resistor2.b', 'terra1.terra gerador1.−']) },
      exercicios: [
        { pergunta: 'Um disjuntor C de 20 A abre na hora, com certeza, a partir de que corrente?', unidade: 'A', resposta: 200, resolucao: 'O fim da faixa C é 10 · 20 = 200 A.' },
        { pergunta: 'Uma pessoa com 1000 Ω toca 127 V. Que corrente passa, em mA?', unidade: 'A', resposta: 0.127, resolucao: '[127//1000] = 127 mA, mais de quatro vezes o limite do DR.' },
        { pergunta: 'Pela fase passam 8,00 A e pelo neutro voltam 7,96 A. Quanto vaza para a terra?', unidade: 'A', resposta: 0.04, resolucao: '8,00 − 7,96 = 0,04 A, ou 40 mA: um DR de 30 mA abre.' }] },
    { id: 'luminotecnica', titulo: 'Luminotécnica', teoria: [
      'O fluxo luminoso, em lúmens, é a luz que a fonte emite. A iluminância, em lux, é a que chega por metro quadrado. A eficiência é o fluxo por watt: perto de 15 na incandescente e acima de 100 em bons LEDs.',
      '= E = [Φ//A]',
      'No método dos lúmens, u é a parte da luz que chega ao plano de trabalho e d é o que sobra com sujeira e envelhecimento:',
      '= Φ = [E·S//u·d],   K = [C·L//h·(C + L)]',
      'K é o índice do local, com h do plano de trabalho à luminária. Com ele e com as cores do teto e das paredes, a tabela do fabricante dá o u.',
      'No método ponto a ponto, a luz de uma fonte pequena cai com o quadrado da distância e com a inclinação:',
      '= E = [I·cos θ//d^2]',
      'Para ler e escrever em escritórios se usam 500 lux, conforme a NBR ISO/CIE 8995-1.'],
      pratica: { texto: 'Escritório de 14 por 9 metros com luminárias de 10800 lúmens. Troque o fluxo e a potência pelos de um painel de LED e compare os watts por metro quadrado.', ferramenta: 'luz', v: { u: 0.42 } },
      exercicios: [
        { pergunta: 'Sala de 10 por 8 metros, 500 lux, u = 0,5 e d = 0,8. Que fluxo total ela pede, em lúmens?', unidade: '', resposta: 1e5, resolucao: '[500 · 80//0,5 · 0,8] = 100000 lúmens.' },
        { pergunta: 'Qual é o índice K dessa sala, com a luminária 2 metros acima da mesa?', unidade: '', resposta: 80 / 36, resolucao: '[10 · 8//2 · (10 + 8)] = 2,22.' },
        { pergunta: 'Uma fonte de 900 candelas fica 3 metros acima da mesa. Quantos lux chegam bem embaixo dela?', unidade: '', resposta: 100, resolucao: '[900//3^2] = 100 lux.' }] },
    { id: 'aterramento', titulo: 'Aterramento', teoria: [
      'O aterramento dá caminho às correntes de falta, para a proteção abrir, e mantém as carcaças perto do potencial do chão.',
      'Esquemas: no TN a carcaça se liga ao neutro aterrado pelo fio de proteção, e a falta vira um curto que o disjuntor vê. No TN-S neutro e proteção são fios separados; no TN-C, um só (PEN). No TT a carcaça tem terra própria e a corrente de falta é pequena: precisa de DR. No IT o neutro é isolado ou ligado por impedância, e a primeira falta só dá alarme.',
      'Uma haste de comprimento L e diâmetro d, em solo de resistividade ρ:',
      '= R = [ρ//2·π·L]·ln([4·L//d])',
      'Hastes em paralelo se atrapalham quando ficam perto: duas não dão a metade. O usual é afastá-las pelo menos o comprimento delas.',
      'O método de Wenner mede o solo com quatro estacas alinhadas à distância a:',
      '= ρ = 2·π·a·R'],
      pratica: { texto: 'Três hastes de 2,4 metros. Aumente o número delas e veja o ganho diminuir no gráfico. Depois aumente o espaçamento.', ferramenta: 'aterra', v: { n: 3 } },
      exercicios: [
        { pergunta: 'Haste de 3 metros e 16 milímetros de diâmetro, em solo de 200 Ω·m. Qual é a resistência?', unidade: 'Ω', resposta: (200 / (6 * PI)) * Math.log(12 / 0.016), resolucao: '[200//2 · π · 3] · ln([12//0,016]) = 10,61 · 6,62 = 70,2 Ω.' },
        { pergunta: 'No método de Wenner, com estacas a 2 metros, o aparelho leu 8 Ω. Qual é a resistividade, em Ω·m?', unidade: '', resposta: 32 * PI, resolucao: '2 · π · 2 · 8 = 100,5.' },
        { pergunta: 'Num esquema TT de 220 V, a carcaça tem terra de 40 Ω e o neutro da rede, 10 Ω. Qual é a corrente de falta?', unidade: 'A', resposta: 4.4, resolucao: '[220//40 + 10] = 4,4 A: um disjuntor de 20 A nem percebe.' }] },
    { id: 'spda', titulo: 'Proteção contra descargas atmosféricas', teoria: [
      'O sistema tem três partes: captores no alto, descidas e aterramento. Ele não evita o raio; dá a ele um caminho seguro.',
      'O número de raios por ano na edificação vem da densidade da região, da área de exposição e da vizinhança:',
      '= N_D = N_G·A_D·C_D·10^{−6}',
      '= A_D = L·W + 6·H·(L + W) + 9·π·H^2',
      'Pela esfera rolante, tudo que uma esfera imaginária toca ao rolar sobre o prédio pode receber o raio. O raio dela é 20, 30, 45 ou 60 metros nas classes I a IV. Os outros métodos são o do ângulo e o das malhas.',
      'Um mastro de altura h protege no chão uma distância de:',
      '= r = √(2·R·h − h^2)',
      'A NBR 5419 manda fazer antes a análise de risco, que diz se é preciso proteger e em que classe.'],
      pratica: { texto: 'Prédio de 40 por 20 metros, com 15 de altura. Mude a altura e a vizinhança e veja o número de raios. Depois troque a classe e compare descidas e malha.', ferramenta: 'spda', v: { h: 15 } },
      exercicios: [
        { pergunta: 'Qual é a área de exposição de um prédio de 20 por 10 metros e 10 de altura, em metros quadrados?', unidade: '', resposta: 200 + 1800 + 900 * PI, resolucao: '200 + 6 · 10 · 30 + 9 · π · 100 = 4827 metros quadrados.' },
        { pergunta: 'Um mastro de 10 metros protege até que distância no chão, na classe II, em metros?', unidade: '', resposta: Math.sqrt(500), resolucao: '√(2 · 30 · 10 − 100) = 22,4 metros.' },
        { pergunta: 'Quantas descidas pede um prédio com 90 metros de perímetro na classe III?', unidade: '', resposta: 6, resolucao: 'Uma a cada 15 metros: [90//15] = 6.' }] },
  ],

  ELE15967: [
    { id: 'demanda', titulo: 'Elementos de projeto', teoria: [
      'O projeto industrial começa pela lista de cargas e pelo arranjo físico. Os quadros ficam perto do centro de carga, para encurtar os cabos grossos.',
      'Fator de demanda é a demanda máxima sobre a carga instalada. Fator de carga é a demanda média sobre a máxima. Fator de simultaneidade compara a demanda do grupo com a soma das demandas de cada um.',
      '= f_d = [D_{max}//P_{inst}],   f_c = [D_{med}//D_{max}]',
      'Motores: a potência da placa é a do eixo. A da rede sai com o rendimento e o fator de potência, e 1 cv vale 735,5 W.',
      '= S = [P_{eixo}//η·cos φ]',
      'O transformador se escolhe pela demanda, não pela carga instalada, com folga para crescer.'],
      pratica: { texto: 'Alimentador de um motor de 30 cv em 380 V, com 60 metros de cabo. Mude o método de instalação e o número de circuitos na bandeja e veja a seção mudar.', ferramenta: 'condutor', v: { esq: 'tri', u: 380, p: 22065, fp: 0.86, rend: 0.92, l: 60, met: 'C', iso: 'epr' } },
      exercicios: [
        { pergunta: 'Uma fábrica tem 500 kW instalados e demanda máxima de 300 kW. Qual é o fator de demanda?', unidade: '', resposta: 0.6, resolucao: '[300//500] = 0,6.' },
        { pergunta: 'Ela consome 87600 kWh num mês de 730 horas. Qual é o fator de carga?', unidade: '', resposta: 0.4, resolucao: 'A média é [87600//730] = 120 kW e [120//300] = 0,4.' },
        { pergunta: 'Motor de 20 cv, rendimento 0,9 e FP 0,85. Quantos kVA ele puxa?', unidade: '', resposta: (20 * 0.7355) / 0.765, resolucao: '[20 · 0,7355//0,9 · 0,85] = 19,2.' }] },
    { id: 'curto', titulo: 'Curto-circuito na baixa tensão', teoria: [
      'A corrente de curto define a capacidade de interrupção dos disjuntores, a força nos barramentos e a seção mínima dos cabos.',
      'Com a rede de alta forte, quem limita é o transformador:',
      '= I_{cc} ≈ [I_n//Z_{%}]',
      'O cabo soma a sua impedância, por isso o curto cai com a distância. O primeiro pico é maior que √2·I_{cc}, por causa da parte contínua:',
      '= i_p = κ·√2·I_{cc},   κ = 1,02 + 0,98·e^{−3·R/X}',
      'Enquanto a proteção não abre, o cabo esquenta sem trocar calor. Ele aguenta se:',
      '= S ≥ [I·√t//k]',
      'O k do cobre vale 115 com PVC e 143 com EPR. No curto entre fase e terra, em ligação triângulo e estrela aterrada, a corrente junto ao transformador fica perto da trifásica.'],
      pratica: { texto: 'Transformador de 300 kVA em 220 V com 30 metros de cabo de 95 mm². Aumente o comprimento e veja o curto cair. Aumente o tempo de abertura até o cabo não aguentar.', ferramenta: 'curto', v: { t: 0.1 } },
      exercicios: [
        { pergunta: 'Transformador de 500 kVA, 380 V e 5 %. Com rede infinita, qual é a corrente de curto no secundário?', unidade: 'A', resposta: 5e5 / R3 / 380 / 0.05, resolucao: 'I_n = [500000//√3 · 380] = 759,7 A e [759,7//0,05] = 15,2 kA.' },
        { pergunta: 'Que seção mínima, em milímetros quadrados, um cabo PVC precisa para 10 kA durante 0,2 s?', unidade: '', resposta: (1e4 * Math.sqrt(0.2)) / 115, resolucao: '[10000 · √0,2//115] = 38,9: usa-se 50.' },
        { pergunta: 'Num ponto com R/X = 0,2 e curto de 12 kA, qual é o pico?', unidade: 'A', resposta: (1.02 + 0.98 * Math.exp(-0.6)) * Math.SQRT2 * 12e3, resolucao: 'κ = 1,02 + 0,98 · e^{−0,6} = 1,558 e 1,558 · √2 · 12000 = 26,4 kA.' }] },
    { id: 'partida', titulo: 'Partida de motores', teoria: [
      'O motor de indução puxa de 5 a 8 vezes a corrente nominal na partida, e a rede afunda. Os métodos de partida trocam corrente por torque.',
      'O torque segue sempre o quadrado da tensão no motor. A corrente na linha depende do método:',
      '= estrela-triângulo:  I = [I_p//3],   T = [T_p//3]',
      '= compensadora:  I = a^2·I_p,   T = a^2·T_p',
      '= soft-starter:  I = u·I_p,   T = u^2·T_p',
      'A estrela-triângulo exige os seis terminais e que o motor, em triângulo, seja da tensão da rede. O inversor parte com torque alto e corrente perto da nominal, porque sobe a frequência junto.',
      'O acionamento clássico tem fusível ou disjuntor-motor, contator e relé térmico. O contato de selo mantém o contator ligado depois que o botão volta.'],
      pratica: { texto: 'Compare os quatro métodos num motor de 50 cv. Suba o torque da carga na partida e veja quais deixam de vencê-la.', ferramenta: 'partida', v: { cr: 40 } },
      exercicios: [
        { pergunta: 'Um motor tem Ip = 420 A na partida direta. Quanto puxa da linha com compensadora no tap de 65 %?', unidade: 'A', resposta: 420 * 0.65 ** 2, resolucao: '0,65^2 · 420 = 177 A.' },
        { pergunta: 'O torque de partida direta é 200 % do nominal. Quanto sobra em estrela-triângulo, em %?', unidade: '%', resposta: 200 / 3, resolucao: '[200//3] = 66,7 %.' },
        { pergunta: 'E com soft-starter começando em 50 % da tensão?', unidade: '%', resposta: 50, resolucao: '0,5^2 · 200 = 50 %.' }] },
    { id: 'fp-industrial', titulo: 'Fator de potência', teoria: [
      'Motores e reatores pedem potência reativa, que ocupa cabos e transformadores sem fazer trabalho. Capacitores perto da carga fornecem esse reativo.',
      '= Q_C = P·(tan φ_1 − tan φ_2)',
      '= C_{triângulo} = [Q_C//3·ω·V^2],   C_{estrela} = [Q_C//ω·V^2]',
      'Corrigir junto ao motor alivia todo o circuito. Banco automático no quadro geral atende muitas cargas com menos capacitores, mas só alivia dali para trás.',
      'O banco e a indutância da rede ressonam perto da harmônica:',
      '= h = √([S_{cc}//Q_C])',
      'Com inversores e retificadores na planta, ponha reator em série para não amplificar harmônicas.'],
      pratica: { texto: 'Uma fase de uma carga indutiva em 127 V. O amperímetro mede a corrente da rede. Feche a chave do capacitor: a corrente da rede cai, embora a carga continue igual.', projeto: () => monta('Capacitor junto à carga', [['gerador', -310, 60, 1, { amp: 179.6, f: 60 }], ['amperimetro', -140, 20, 0, { modo: 'rms' }], ['resistor', 0, 60, 1, { r: 8 }], ['indutor', 0, 160, 1, { l: 0.02 }], ['chave', 120, 20], ['capacitor', 200, 60, 1, { c: 1.6e-4 }], ['terra', -310, 240]],
        ['gerador1.+ amperimetro1.+', 'amperimetro1.− resistor1.a', 'resistor1.b indutor1.a', 'indutor1.b gerador1.− -310,200', 'chave1.a resistor1.a', 'chave1.b capacitor1.a', 'capacitor1.b indutor1.b 200,200', 'terra1.terra gerador1.−']) },
      exercicios: [
        { pergunta: 'Uma carga de 200 kW tem FP 0,8. Quantos kvar levam o fator a 0,95?', unidade: '', resposta: 200 * (0.75 - Math.tan(Math.acos(0.95))), resolucao: '200 · (0,75 − 0,3287) = 84,3 kvar.' },
        { pergunta: 'Com 100 kVA de curto por kvar de capacitor, em que harmônica fica a ressonância?', unidade: '', resposta: 10, resolucao: '√100 = 10.' }] },
    { id: 'coordenacao', titulo: 'Proteção e coordenação', teoria: [
      'Proteção seletiva abre só o dispositivo mais perto do defeito. O de trás espera um intervalo, normalmente de 0,3 a 0,5 s, e atua se o da frente falhar.',
      'Nos relés de tempo inverso, quanto maior a corrente, mais rápido abrem. Pelas curvas IEC, com M a corrente sobre a de ajuste:',
      '= t = dial·[k//M^{α} − 1]',
      'Na normal inversa k = 0,14 e α = 0,02; na muito inversa 13,5 e 1; na extremamente inversa 80 e 2.',
      'Números de função usuais: 50 é sobrecorrente instantânea, 51 temporizada, 27 subtensão, 59 sobretensão, 87 diferencial e 49 térmica. O N indica neutro.',
      'Fusíveis em série são seletivos quando a relação entre as correntes nominais é de 1,6 ou mais.'],
      pratica: { texto: 'Dois relés em série com curto de 4 kA. Reduza o dial da entrada até perder a coordenação. Depois troque a curva da carga por extremamente inversa e deslize o dedo no gráfico para comparar.', ferramenta: 'rele', v: { db: 0.2 } },
      exercicios: [
        { pergunta: 'Relé normal inversa ajustado em 200 A, dial 0,1. Em quanto tempo abre com 2000 A?', unidade: 's', resposta: 0.014 / (10 ** 0.02 - 1), resolucao: 'M = 10: 0,1 · [0,14//10^{0,02} − 1] = [0,014//0,0471] = 0,297 s.' },
        { pergunta: 'E se a curva for muito inversa, com o mesmo dial?', unidade: 's', resposta: 0.15, resolucao: '0,1 · [13,5//10 − 1] = 0,15 s.' },
        { pergunta: 'A corrente do secundário de um TC de 400 para 5 A é 3 A. Quantos ampères passam no primário?', unidade: 'A', resposta: 240, resolucao: '3 · [400//5] = 240 A.' }] },
    { id: 'subestacao', titulo: 'Subestação, fornos e geração própria', teoria: [
      'O consumidor de média tensão tem subestação própria: ramal, cubículo de medição, proteção geral com disjuntor e relés 50 e 51, transformador e quadro geral. Para-raios protegem a entrada.',
      'Na malha de terra da subestação não basta a resistência baixa. O potencial de toque e o de passo, durante a falta, têm de ficar abaixo do que o corpo aguenta. A brita no piso ajuda.',
      'Fornos elétricos: no de resistência a carga é quase resistiva. No de indução, o metal é o secundário de um transformador e o FP é baixo, com capacitores ao lado. No de arco a corrente varia muito e a tensão da rede oscila (flicker).',
      'Resistência aquecendo uma massa, sem perdas:',
      '= P·t = m·c·ΔT',
      'Na automação, relés digitais (IEDs) trocam mensagens pela rede da subestação, conforme a IEC 61850, e o supervisório (SCADA) mostra estados, registra eventos e comanda à distância.',
      'Geração própria com diesel ou gás atende a ponta ou a emergência. Para operar em paralelo com a rede precisa sincronizar tensão, frequência e fase, e se desligar quando a rede cai.'],
      pratica: { texto: 'Subestação de 750 kVA em 380 V. Ache o curto no quadro geral, que define a capacidade de interrupção do disjuntor, e compare com a rede de alta mais fraca.', ferramenta: 'curto', v: { st: 750, u: 380, z: 5.5, pcu: 7800, scc: 150, s: '240', par: 4, l: 10 } },
      exercicios: [
        { pergunta: 'Um forno de resistência de 50 kW aquece 100 kg de aço (490 joules por kg por grau) de 25 a 825 graus. Quanto tempo leva sem perdas?', unidade: 's', resposta: 784, resolucao: '[100 · 490 · 800//50000] = 784 s, perto de 13 minutos.' },
        { pergunta: 'Um transformador de 300 kVA trabalha com 240 kW e FP 0,92. Qual é o carregamento, em %?', unidade: '%', resposta: (100 * 240) / 0.92 / 300, resolucao: '[240//0,92] = 260,9 kVA e [260,9//300] = 87,0 %.' }] },
  ],

  ELE15965: [
    { id: 'tarifas', titulo: 'Tarifas e contratação de demanda', teoria: [
      'Em baixa tensão se paga só a energia. Em média e alta se paga também a demanda, que é a maior média de 15 minutos no mês.',
      'Na modalidade verde a demanda tem um preço só, e a energia da ponta é muito cara. Na azul a demanda tem dois preços, e a energia da ponta custa menos. A azul compensa para quem não consegue parar na ponta, que são 3 horas seguidas nos dias úteis.',
      'Cobra-se o maior valor entre a demanda contratada e a medida. Se a medida passa de 5 % acima da contratada, toda a diferença paga ultrapassagem. Contratar demais também é jogar dinheiro fora.',
      'Com fator de potência médio abaixo de 0,92 entra o reativo excedente:',
      '= ERE = E·([0,92//FP] − 1)·tarifa',
      'O imposto por dentro incide sobre o total já com ele: o valor se divide por 1 menos a alíquota.'],
      pratica: { texto: 'Uma indústria que contratou 300 kW e usou 330. Aumente o contrato e veja a ultrapassagem sumir. Corrija o fator de potência. Compare verde e azul mexendo no consumo da ponta. As tarifas são só exemplos.', ferramenta: 'tarifa', v: { dm: 330 } },
      exercicios: [
        { pergunta: 'Contratados 200 kW e medidos 209 kW. Quantos kW de ultrapassagem são cobrados?', unidade: '', resposta: 0, tol: 0.001, resolucao: 'O limite é 1,05 · 200 = 210 kW. Como 209 fica abaixo, são 0 de ultrapassagem.' },
        { pergunta: 'Consumo de 10000 kWh com FP 0,80. Quantos kWh de reativo excedente aparecem na conta?', unidade: '', resposta: 1500, resolucao: '10000 · ([0,92//0,80] − 1) = 1500.' },
        { pergunta: 'A conta sem impostos é R$ 780 e a alíquota por dentro é 22 %. Quanto se paga, em reais?', unidade: '', resposta: 1000, resolucao: '[780//1 − 0,22] = 1000.' }] },
    { id: 'gestao', titulo: 'Gestão e diagnóstico energético', teoria: [
      'O diagnóstico levanta contas, mede cargas, separa o consumo por uso final (iluminação, motores, refrigeração, calor) e propõe medidas em ordem de retorno.',
      'Indicadores comparam o consumo com a produção: kWh por tonelada, por metro quadrado ou por leito. Só assim se vê se a economia veio de eficiência ou de produzir menos.',
      '= CE = [energia//produção]',
      'O sistema de gestão segue a ISO 50001: política, linha de base, metas, medição e revisão. No Brasil, o Procel e as etiquetas do Inmetro tratam dos equipamentos, e a Lei 10.295, de 2001, da política de eficiência.',
      'A medição e verificação compara o consumo depois da obra com o que haveria sem ela, já corrigido pelo clima e pela produção.'],
      pratica: { texto: 'Compare o preço médio da energia de uma empresa com o fator de carga dela. Baixe a demanda medida e a contratada, mantendo o consumo, e veja o preço médio cair.', ferramenta: 'tarifa', v: { dc: 200, dm: 200, fp: 0.95 } },
      exercicios: [
        { pergunta: 'Uma fábrica gastou 60000 kWh para 150 toneladas e, depois da obra, 54000 kWh para 150. Quanto caiu o consumo específico, em %?', unidade: '%', resposta: 10, resolucao: 'De 400 para 360 kWh por tonelada: [40//400] = 10 %.' },
        { pergunta: 'Se no mês seguinte ela fez 180 toneladas com 66600 kWh, qual é o consumo específico, em kWh por tonelada?', unidade: '', resposta: 370, resolucao: '[66600//180] = 370. Gastou mais energia e mesmo assim foi mais eficiente que no início.' }] },
    { id: 'equipamentos', titulo: 'Cabos, transformadores, motores e luz', teoria: [
      'A perda no cabo segue o quadrado da corrente. Cabo mais grosso custa mais e perde menos: a seção econômica minimiza a soma dos dois.',
      '= P = 3·R·I^2',
      'O transformador perde no ferro sempre que está ligado, P_0, e no cobre conforme a carga. O rendimento é máximo quando as duas se igualam:',
      '= x = √([P_0//P_{cu}])',
      'Um motor muito folgado trabalha com rendimento e FP baixos. O de alto rendimento custa pouco perto da energia que gasta na vida.',
      '= economia = P_{eixo}·h·([1//η_1] − [1//η_2])',
      'Em bombas e ventiladores, um inversor no lugar da válvula reduz a potência com o cubo da rotação. Na iluminação, conte também o calor a menos que o ar-condicionado vai retirar.'],
      pratica: { texto: 'Trocar 12 kW de lâmpadas por 5 kW de LED, 3000 horas por ano. Mude as horas de uso e a taxa de juros e veja quando deixa de valer a pena.', ferramenta: 'viavel', v: { h: 3000 } },
      exercicios: [
        { pergunta: 'Um transformador perde 900 W no ferro e 3600 W no cobre a plena carga. Com que % da carga ele rende mais?', unidade: '%', resposta: 50, resolucao: '√([900//3600]) = 0,5, ou 50 %.' },
        { pergunta: 'Motor de 30 kW no eixo, 6000 horas por ano, trocado de 0,90 para 0,94 de rendimento. Quantos kWh economiza por ano?', unidade: '', resposta: 180000 * (1 / 0.9 - 1 / 0.94), resolucao: '30 · 6000 · ([1//0,90] − [1//0,94]) = 8511.' },
        { pergunta: 'Um ventilador de 15 kW passa a girar a 70 % da rotação. Que potência pede?', unidade: 'W', resposta: 5145, resolucao: '15000 · 0,7^3 = 5145 W.' }] },
    { id: 'termicos', titulo: 'Refrigeração, calor e cogeração', teoria: [
      'O ar-condicionado e a geladeira não criam frio: levam calor de dentro para fora. O COP diz quanto calor retiram por energia elétrica gasta.',
      '= COP = [Q_{retirado}//W],   COP máximo = [T_f//T_q − T_f]',
      'As temperaturas são absolutas, em kelvin. Quanto menor a diferença entre dentro e fora, melhor. Um TR vale 3517 W de calor, e 12000 BTU/h fazem um TR.',
      'Calor se perde por paredes, tubos e vapor mal isolados. Recuperar calor de compressores e gases quentes é das medidas mais baratas.',
      '= Q = U·A·ΔT',
      'Na cogeração, uma máquina térmica gera eletricidade e o calor que sobraria vira vapor, água quente ou frio, por absorção. O rendimento total passa de 80 %, contra perto de 35 a 55 % só com eletricidade.'],
      pratica: { texto: 'Trocar um ar-condicionado de COP 2,5 por outro de COP 4, os dois retirando 10,55 kW de calor (3 TR). As potências elétricas já estão nos campos. Ache o retorno.', ferramenta: 'viavel', v: { inv: 9000, p0: 4220, p1: 2638, h: 2500, t: 0.8, n: 12 } },
      exercicios: [
        { pergunta: 'Um aparelho retira 3517 W de calor gastando 1000 W. Qual é o COP?', unidade: '', resposta: 3.517, resolucao: '[3517//1000] = 3,52.' },
        { pergunta: 'Qual é o COP máximo entre 280 K por dentro e 315 K por fora?', unidade: '', resposta: 8, resolucao: '[280//315 − 280] = 8.' },
        { pergunta: 'Um motor a gás recebe 1000 kW, gera 380 kW elétricos e aproveita 450 kW de calor. Qual é o rendimento total, em %?', unidade: '%', resposta: 83, resolucao: '[380 + 450//1000] = 83 %.' }] },
    { id: 'viabilidade', titulo: 'Viabilidade econômica', teoria: [
      'Dinheiro no futuro vale menos que hoje. O valor presente traz cada economia para o dia do investimento, com a taxa de juros i:',
      '= VPL = −I + soma de [A//(1 + i)^k]',
      'VPL positivo quer dizer que o projeto rende mais que a taxa. A taxa interna de retorno é a que zera o VPL. O retorno simples, I dividido por A, é rápido mas ignora os juros e o que vem depois.',
      'Uma sequência de economias iguais por n anos vale hoje:',
      '= VP = A·[1 − (1 + i)^{−n}//i]',
      'Compare projetos com vidas diferentes pelo custo anual, não pelo total.'],
      pratica: { texto: 'Um projeto de R$ 50 mil que economiza 20 kW durante 1000 horas por ano. Ache a taxa em que o VPL fica zero e confira com a taxa interna de retorno.', ferramenta: 'viavel', v: { inv: 50000, p0: 50000, p1: 30000, h: 1000, t: 0.75, i: 12, n: 8 } },
      exercicios: [
        { pergunta: 'Investir R$ 12000 para economizar R$ 3000 por ano. Qual é o retorno simples, em anos?', unidade: '', resposta: 4, resolucao: '[12000//3000] = 4 anos.' },
        { pergunta: 'Com 10 % ao ano e 5 anos, quanto valem hoje economias de R$ 3000 por ano, em reais?', unidade: '', resposta: (3000 * (1 - 1.1 ** -5)) / 0.1, resolucao: '3000 · [1 − 1,1^{−5}//0,1] = 3000 · 3,7908 = 11372.' },
        { pergunta: 'Qual é então o VPL do investimento de R$ 12000, em reais?', unidade: '', resposta: (3000 * (1 - 1.1 ** -5)) / 0.1 - 12000, resolucao: '11372 − 12000 = −628. Em 5 anos, com 10 % de juros, não compensa.' }] },
  ],
};
