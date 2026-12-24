// Lições de Máquinas Elétricas, de Geração, Transmissão e Distribuição e de Sistemas de Potência I. Mesmas regras de licoes.ts.
import { monta, type P } from './exemplos.ts';
import type { Licao } from './licoes.ts';

const PI = Math.PI, R3 = Math.sqrt(3), VF = 220 / R3;
const rede = (maq: string, v: Record<string, number | string>, mais: P[] = [], fios: string[] = [], base = 0.05, doInicio = false) => (nome: string) => monta(nome, [['trifasica', -240, 0, 0, { u: 220 }], ['amperimetro', -80, -40, 0, { modo: 'rms' }], [maq, 100, 0, 0, v], ['terra', -320, 60], ['canal', 260, 40, 1], ['terra', 260, 140], ...mais],
  ['trifasica1.A amperimetro1.+', `amperimetro1.− ${maq}1.U`, `trifasica1.B ${maq}1.V`, `trifasica1.C ${maq}1.W`, 'terra1.terra trifasica1.N', `canal1.+ ${maq}1.rpm 260,-20`, 'canal1.− terra2.terra', ...fios], { osc: { base, doInicio } });
const comTorque: [P[], string[]] = [[['canal', 380, 80, 1], ['terra', 380, 180]], ['canal2.+ XX1.T 380,20', 'canal2.− terra3.terra']];
const maquina = (nome: string, maq: string, v: Record<string, number | string>, base = 0.05, doInicio = false) => () => rede(maq, v, comTorque[0], comTorque[1].map((f) => f.replace('XX', maq)), base, doInicio)(nome);

export const ENERGIA: Record<string, Licao[]> = {
  ELE15950: [
    { id: 'cc-regime', titulo: 'Máquina CC: excitação, partida e velocidade', teoria: [
      'Com o campo ligado à parte (independente) ou em paralelo (shunt), o fluxo é quase fixo e a velocidade cai pouco com a carga:',
      '= ω = [V − R_a·I//k·Φ],   T = k·Φ·I',
      'No motor série o fluxo vem da própria corrente de armadura: o torque cresce com I^2 e a velocidade dispara sem carga. É o princípio do motor universal, que funciona também em corrente alternada.',
      'A velocidade se controla pela tensão da armadura, abaixo da nominal, ou enfraquecendo o campo, acima dela.',
      'A corrente de armadura distorce o campo dos polos: é a reação de armadura. Ela desloca a linha neutra e reduz um pouco o fluxo. Os interpolos anulam o efeito na região de comutação, e o enrolamento de compensação, embutido na face dos polos, anula sob eles.'],
      pratica: { texto: 'Motor de 12 V com um resistor de partida de 3 Ω. Rode com a chave aberta, espere o motor subir e feche a chave, que tira o resistor. Compare o pico de corrente com o da partida direta, fechando a chave antes de rodar.', projeto: () => monta('Partida com resistor', [['fonte', -260, 60, 1, { v: 12 }], ['resistor', -120, 20, 0, { r: 3 }], ['chave', -120, -60], ['motor', 40, 60, 1, { k: 0.03, r: 1.4, l: 1e-3, j: 1e-4, b: 2e-4 }], ['resistor', 40, 140, 1, { r: 0.1 }], ['canal', 180, 140, 1], ['terra', -260, 220]],
        ['fonte1.+ resistor1.a', 'chave1.a resistor1.a', 'chave1.b resistor1.b', 'resistor1.b motor1.+', 'motor1.− resistor2.a', 'resistor2.b fonte1.− -260,180', 'canal1.+ resistor2.a', 'canal1.− resistor2.b', 'terra1.terra fonte1.−'], { osc: { base: 0.05 } }) },
      exercicios: [
        { pergunta: 'Motor shunt de 220 V com Ra = 0,5 Ω puxa 40 A na armadura a 1500 rpm. A quantos rpm ele gira em vazio, com corrente desprezível?', unidade: '', resposta: (1500 * 220) / 200, resolucao: 'Em carga E = 220 − 0,5 · 40 = 200 V. Com o mesmo fluxo a velocidade segue E: 1500 · [220//200] = 1650 rpm.' },
        { pergunta: 'Que resistor em série limita a partida desse motor a 80 A?', unidade: 'Ω', resposta: 220 / 80 - 0.5, resolucao: '[220//80] − 0,5 = 2,25 Ω.' },
        { pergunta: 'Um motor série dá 10 N·m com 20 A. Sem saturação, quanto dá com 30 A, em N·m?', unidade: '', resposta: 22.5, resolucao: 'O torque segue I^2: 10 · [30//20]^2 = 22,5 N·m.' }] },
    { id: 'inducao-partida', titulo: 'Motor de indução: como parte', teoria: [
      'As três correntes do estator criam um campo que gira. Ele corta as barras do rotor, induz corrente nelas e as arrasta. O rotor nunca alcança o campo: se alcançasse, não haveria indução.',
      '= n_s = [120·f//p],   s = [n_s − n//n_s]',
      'Na partida s = 1 e o motor se comporta como um transformador em curto: puxa de 5 a 8 vezes a corrente nominal. Trocar duas fases inverte o sentido.',
      'Para aliviar a partida se reduz a tensão. Em estrela-triângulo, a corrente e o torque de partida caem ambos a um terço.'],
      pratica: { texto: 'Partida direta de um motor de 3 cv e 4 polos. O canal 1 é a velocidade (1 V vale 1000 rpm) e o canal 2 é o torque (1 V vale 1 N·m). Os trancos do torque no começo são reais. Depois toque no motor e mude o torque da carga, ou inverta a sequência na fonte.', projeto: maquina('Partida direta', 'inducao', { carga: 0 }, 0.05, true) },
      exercicios: [
        { pergunta: 'Motor de 60 Hz e 6 polos girando a 1140 rpm. Qual é o escorregamento, em %?', unidade: '%', resposta: 5, resolucao: 'n_s = [120 · 60//6] = 1200 rpm e s = [60//1200] = 5 %.' },
        { pergunta: 'Qual é a frequência das correntes no rotor desse motor?', unidade: 'Hz', resposta: 3, resolucao: 'f_r = s·f = 0,05 · 60 = 3 Hz.' },
        { pergunta: 'Um motor puxa 90 A da rede na partida direta em triângulo. Quanto puxa na partida em estrela?', unidade: 'A', resposta: 30, resolucao: 'Cada enrolamento recebe [1//√3] da tensão, e a linha deixa de somar duas fases: [90//3] = 30 A.' }] },
    { id: 'inducao-curva', titulo: 'Circuito equivalente e curva de torque', teoria: [
      'O rotor entra no circuito equivalente como R_2′/s. A potência que passa pelo entreferro se divide: uma fração s vira calor no rotor e o resto é mecânica.',
      '= P_{ag} = 3·I_2′^2·[R_2′//s],   T = [P_{ag}//ω_s],   P_{mec} = (1 − s)·P_{ag}',
      'Trocando a rede, R_1, X_1 e X_m pelo equivalente de Thévenin visto do rotor, sai o torque máximo:',
      '= s_{max} = [R_2′//√(R_{th}^2 + (X_{th} + X_2′)^2)]',
      '= T_{max} = [3·V_{th}^2//2·ω_s·(R_{th} + √(R_{th}^2 + (X_{th} + X_2′)^2))]',
      'O torque máximo não depende de R_2′. Pôr resistência no rotor bobinado só o desloca para velocidades menores, o que aumenta o torque de partida.'],
      pratica: { texto: 'A calculadora traça a curva do motor da lição anterior. Mude o R2\' extra, que põe resistência no rotor, e veja o pico andar sem mudar de altura. Ponha uma carga maior que o torque máximo.', ferramenta: 'inducao', v: { rext: 2 } },
      exercicios: [
        { pergunta: 'Um motor recebe 10 kW no entreferro com s = 0,04. Quanto vira calor no rotor?', unidade: 'W', resposta: 400, resolucao: 's·P_{ag} = 0,04 · 10000 = 400 W.' },
        { pergunta: 'Se ele tem 4 polos e 60 Hz, qual é o torque, em N·m?', unidade: '', resposta: 1e4 / (60 * PI), resolucao: 'ω_s = 188,5 rad/s e T = [10000//188,5] = 53,1 N·m.' },
        { pergunta: 'O torque máximo é 60 N·m em 220 V. Quanto vale com a rede em 198 V, em N·m?', unidade: '', resposta: 48.6, resolucao: 'O torque segue V^2: 60 · 0,9^2 = 48,6 N·m.' }] },
    { id: 'inducao-velocidade', titulo: 'Controle de velocidade do motor de indução', teoria: [
      'O inversor de frequência muda n_s. Para manter o fluxo, a tensão acompanha a frequência:',
      '= [V//f] = constante',
      'Assim o torque máximo quase não muda até a frequência nominal. Acima dela a tensão não sobe mais, o fluxo cai e o torque máximo cai com 1/f^2.',
      'Outras formas são trocar o número de polos (Dahlander), variar só a tensão, útil em ventiladores, e pôr resistência no rotor bobinado, que desperdiça energia.',
      'Em ventiladores e bombas o torque segue n^2 e a potência segue n^3. Reduzir um pouco a rotação economiza muito.'],
      pratica: { texto: 'O mesmo motor alimentado em 30 Hz e 110 V, com carga de ventilador. Rode e confira a velocidade perto de 900 rpm. Depois ponha 60 Hz e 220 V na fonte e compare o torque.', projeto: () => { const p = maquina('Motor em 30 Hz', 'inducao', { carga: 12, tipo: 'ventilador' })(); Object.assign(p.pecas.find((q) => q.tipo === 'trifasica')!.v, { u: 110, f: 30 }); return p; } },
      exercicios: [
        { pergunta: 'Motor de 220 V e 60 Hz ligado a um inversor em 45 Hz. Que tensão mantém V/f constante?', unidade: 'V', resposta: 165, resolucao: '220 · [45//60] = 165 V.' },
        { pergunta: 'Uma bomba de 10 kW a 1750 rpm passa a girar a 1400 rpm. Que potência ela pede?', unidade: 'W', resposta: 5120, resolucao: '10000 · [1400//1750]^3 = 10000 · 0,512 = 5120 W.' }] },
    { id: 'sincrona-regime', titulo: 'Máquina síncrona em regime', teoria: [
      'O rotor é um ímã, com campo de corrente contínua, e gira preso ao campo do estator. Por fase, vira uma tensão interna E atrás da reatância síncrona:',
      '= gerador:  E = V + j·X_s·I,   motor:  V = E + j·X_s·I',
      '= P = [3·V·E//X_s]·sen δ',
      'O torque muda o ângulo δ, não a velocidade. Se δ passa de 90° a máquina perde o sincronismo.',
      'A corrente de campo muda E e com isso o reativo: superexcitada a máquina fornece reativo, como um capacitor; subexcitada, consome. A corrente de armadura em função da excitação forma as curvas V.'],
      pratica: { texto: 'Máquina já em sincronismo. O canal 1 é a velocidade e o 2, o torque. Ponha 30 N·m de carga: ela balança e volta aos 1800 rpm. Com −30 vira gerador. Com 70 ela perde o passo. Mude também a excitação e veja a corrente.', projeto: maquina('Máquina síncrona na rede', 'sincrona', { carga: 0 }, 0.1) },
      exercicios: [
        { pergunta: 'Máquina com E = V = 220 V de linha e Xs = 5 Ω. Qual é a potência máxima?', unidade: 'W', resposta: 9680, resolucao: 'P_{max} = [V_L·E_L//X_s] = [220 · 220//5] = 9680 W.' },
        { pergunta: 'Com 4840 W, qual é o ângulo de potência, em graus?', unidade: '°', resposta: 30, resolucao: 'sen δ = [4840//9680] = 0,5 e δ = 30°.' },
        { pergunta: 'Gerador em 220 V de linha entrega 20 A com FP 0,8 atrasado, Xs = 5 Ω. Quanto vale E por fase?', unidade: 'V', resposta: Math.hypot(VF + 60, 80), resolucao: 'V = 127 V. E = 127 + j5 · 20∠−36,87° = 127 + 60 + j80, de módulo √(187^2 + 80^2) = 203,4 V.' }] },
    { id: 'salientes', titulo: 'Polos salientes: eixos direto e em quadratura', teoria: [
      'Com polos salientes o entreferro é menor em frente aos polos (eixo direto) e maior entre eles (quadratura). Cada eixo tem a sua reatância, com X_d maior que X_q.',
      '= P = 3·([V·E//X_d]·sen δ + [V^2//2]·([1//X_q] − [1//X_d])·sen 2δ)',
      'A segunda parte existe mesmo sem campo: é o torque de relutância. Com ela o máximo sobe e acontece antes de 90°.',
      'Para achar a direção do eixo q usa-se uma tensão auxiliar com X_q no lugar de X_s, e depois se corrige com a componente direta da corrente.'],
      pratica: { texto: 'A calculadora traça a potência pelo ângulo. Compare polos lisos e salientes com a mesma corrente, e veja onde fica o máximo.', ferramenta: 'sincrona', v: { polo: 'sal' } },
      exercicios: [
        { pergunta: 'Só a parte de relutância: V = 127 V por fase, Xd = 5 Ω, Xq = 3 Ω. Qual é a maior potência trifásica sem campo?', unidade: 'W', resposta: ((3 * 127 ** 2) / 2) * (1 / 3 - 1 / 5), resolucao: '3 · [127^2//2] · ([1//3] − [1//5]) = 24194 · 0,1333 = 3226 W, em δ = 45°.' }] },
    { id: 'especiais', titulo: 'Motores monofásicos, de passo e de ímã', teoria: [
      'Uma fase só cria um campo que pulsa, e não gira: são dois campos iguais em sentidos opostos. Parado, o motor não tem torque. Um enrolamento auxiliar, com capacitor, defasa a corrente e dá a partida; em muitos uma chave centrífuga o desliga perto de 75 % da velocidade.',
      'O motor de passo avança um ângulo fixo por pulso, sem precisar medir a posição:',
      '= passo = [360°//passos por volta],   rpm = [60·pulsos por segundo//passos por volta]',
      'Com ímã permanente no rotor a máquina síncrona dispensa o campo e rende mais. Alimentada por um inversor que segue a posição do rotor é o motor BLDC, dos drones e das bicicletas elétricas.'],
      pratica: { texto: 'Circuito dos dois enrolamentos de um motor monofásico, com 40 µF no auxiliar. O canal 1 é proporcional à corrente principal e o 2, à auxiliar. Rode e meça a defasagem com os cursores; troque o capacitor e procure 90°.', projeto: () => monta('Partida com capacitor', [['gerador', -260, 60, 1, { amp: 179.6, f: 60 }], ['indutor', -120, 20, 0, { l: 0.04 }], ['resistor', 0, 60, 1, { r: 10 }], ['canal', 100, 60, 1], ['capacitor', -160, -60, 0, { c: 4e-5 }], ['indutor', -40, -60, 0, { l: 0.05 }], ['resistor', 240, 60, 1, { r: 30 }], ['canal', 340, 60, 1], ['terra', -260, 140]],
        ['gerador1.+ indutor1.a', 'indutor1.b resistor1.a', 'resistor1.b gerador1.−', 'canal1.+ resistor1.a', 'canal1.− resistor1.b', 'capacitor1.a gerador1.+ -260,-60', 'capacitor1.b indutor2.a', 'indutor2.b resistor2.a 240,-60', 'resistor2.b canal1.−', 'canal2.+ resistor2.a', 'canal2.− resistor2.b', 'terra1.terra gerador1.−'], { osc: { base: 5e-3 } }) },
      exercicios: [
        { pergunta: 'Motor de passo de 1,8° com 1000 pulsos por segundo. Quantos rpm?', unidade: '', resposta: 300, resolucao: 'São [360//1,8] = 200 passos por volta, e 60 · [1000//200] = 300 rpm.' },
        { pergunta: 'Que capacitor anula a reatância de 0,05 H em 60 Hz?', unidade: 'F', resposta: 1 / ((120 * PI) ** 2 * 0.05), resolucao: 'C = [1//ω^2·L] = [1//377^2 · 0,05] = 140,7 µF.' }] },
  ],
  ELE15955: [
    { id: 'panorama', titulo: 'Da geração ao consumo', teoria: [
      'A usina gera em alguns kV, a subestação eleva para a transmissão, em geral de 230 kV para cima, e outras subestações baixam para a distribuição primária, como 13,8 kV, e secundária, como 220/127 V.',
      'Transmitir em tensão alta reduz a corrente, e a perda cai com o quadrado:',
      '= perda = 3·R·I^2,   I = [P//√3·V_L·FP]',
      'No Brasil a maior parte vem de hidrelétricas, com eólica e solar crescendo, ligadas pelo Sistema Interligado Nacional (SIN). O ONS opera o sistema, a ANEEL regula e a CCEE cuida da comercialização.',
      'Na hidrelétrica a potência vem da vazão Q e da queda h:',
      '= P = η·ρ·g·Q·h',
      'No vento ela cresce com o cubo da velocidade, e nenhuma turbina passa de 59,3 % (limite de Betz):',
      '= P = ½·C_p·ρ·A·v^3'],
      pratica: { texto: 'Uma fase de uma linha curta com 2 Ω, alimentando a mesma carga. Leia a tensão na carga e a perda no wattímetro. Dobre a tensão da fonte e quadruplique o resistor de carga, para manter a potência: a perda cai a um quarto.', projeto: () => monta('Perda na transmissão', [['gerador', -300, 60, 1, { amp: 1000, f: 60 }], ['wattimetro', -160, 20], ['resistor', 0, 20, 0, { r: 2 }], ['resistor', 120, 60, 1, { r: 50 }], ['voltimetro', 240, 60, 1, { modo: 'rms' }], ['terra', -300, 140]],
        ['gerador1.+ wattimetro1.I+', 'wattimetro1.V+ wattimetro1.I+ -200,-20', 'wattimetro1.I− resistor1.a', 'wattimetro1.V− resistor1.b -160,140 60,140 60,20', 'resistor1.b resistor2.a', 'resistor2.b gerador1.−', 'voltimetro1.+ resistor2.a', 'voltimetro1.− resistor2.b', 'terra1.terra gerador1.−']) },
      exercicios: [
        { pergunta: 'Transmitir 100 MW com FP 1 em 138 kV. Qual é a corrente de linha?', unidade: 'A', resposta: 1e8 / R3 / 138e3, resolucao: 'I = [100 · 10^{6}//√3 · 138000] = 418 A.' },
        { pergunta: 'Hidrelétrica com 100 m³/s, queda de 50 m e rendimento de 90 %. Qual é a potência? Use g = 9,81 m/s².', unidade: 'W', resposta: 0.9 * 1000 * 9.81 * 100 * 50, resolucao: 'P = 0,9 · 1000 · 9,81 · 100 · 50 = 44145000 W, ou 44,1 MW.' },
        { pergunta: 'O vento passa de 6 para 9 m/s. Por quanto se multiplica a potência da turbina?', unidade: '', resposta: 3.375, resolucao: '1,5^3 = 3,375 vezes.' }] },
    { id: 'pu-rede', titulo: 'Por unidade e diagrama unifilar', teoria: [
      'O diagrama unifilar mostra uma fase só, com símbolos para geradores, barras, linhas e transformadores. O trifilar mostra as três, e serve para ligar proteção e medição.',
      'Em pu, na rede trifásica, usam-se a potência das três fases e a tensão de linha:',
      '= Z_b = [V_L^2//S_{3φ}],   I_b = [S_{3φ}//√3·V_L]',
      'Cada nível de tensão tem a sua base, seguindo a relação dos transformadores. Dados de placa vêm na base do próprio equipamento e precisam mudar de base:',
      '= Z_{novo} = Z_{velho}·[S_{novo}//S_{velho}]·[V_{velho}//V_{novo}]^2'],
      pratica: { texto: 'Rede de quatro barras em pu, de um exemplo clássico de Grainger e Stevenson. Veja o unifilar com as tensões e os fluxos. Troque a potência de base e repare que as reatâncias em pu teriam de mudar junto.', ferramenta: 'rede', v: { ver: 'ca' } },
      exercicios: [
        { pergunta: 'Base de 100 MVA e 230 kV. Quanto vale a impedância de base?', unidade: 'Ω', resposta: 529, resolucao: 'Z_b = [230^2//100] = 529 Ω.' },
        { pergunta: 'Um transformador de 50 MVA tem 8 % de reatância. Quanto vale em pu na base de 100 MVA, com a mesma tensão?', unidade: '', resposta: 0.16, resolucao: '0,08 · [100//50] = 0,16 pu.' }] },
    { id: 'parametros', titulo: 'Parâmetros da linha de transmissão', teoria: [
      'A indutância e a capacitância por metro dependem da geometria: distância média geométrica entre as fases (DMG) e raio médio do condutor (RMG).',
      '= L = 2·10^{−7}·ln [DMG//RMG]  H/m,   RMG = r·e^{−1/4}',
      '= C = [2·π·ε_0//ln(DMG/r)]  F/m',
      '= DMG = ∛(D_{AB}·D_{BC}·D_{CA})',
      'Dividir a fase em um feixe de condutores aumenta o raio equivalente: cai a reatância e cai o campo elétrico na superfície, que é o que causa o efeito corona.',
      'A transposição troca as fases de lugar ao longo da linha, para as três ficarem iguais.'],
      pratica: { texto: 'Compare um condutor por fase com dois, três e quatro: a reatância cai e a potência natural (SIL) sobe.', ferramenta: 'linha', v: { feixe: '1' } },
      exercicios: [
        { pergunta: 'Fases a 8, 8 e 16 m, em linha. Quanto vale a DMG, em metros?', unidade: '', resposta: Math.cbrt(1024), resolucao: '∛(8 · 8 · 16) = 10,08 metros.' },
        { pergunta: 'Com raio de 14 mm e um condutor por fase, qual é a indutância de 1 km?', unidade: 'H', resposta: 2e-4 * Math.log(Math.cbrt(1024) / (0.014 * Math.exp(-0.25))), resolucao: 'RMG = 0,014 · 0,7788 = 0,0109 m e L = 0,2 · ln(10,08/0,0109) = 1,366 mH por km.' },
        { pergunta: 'E a capacitância de 1 km?', unidade: 'F', resposta: (2 * PI * 8.8541878e-9) / Math.log(Math.cbrt(1024) / 0.014), resolucao: 'C = [2π · 8,854 · 10^{−9}//ln(10,08/0,014)] = 8,455 nF por km.' }] },
    { id: 'modelos', titulo: 'Linhas curta, média e longa', teoria: [
      'A linha é um quadripolo entre o início (s) e a carga (r):',
      '= V_s = A·V_r + B·I_r,   I_s = C·V_r + D·I_r',
      'Curta, até uns 80 km: só a impedância série. Média, até uns 250 km: modelo π, com metade da capacitância em cada ponta. Longa: parâmetros distribuídos.',
      '= π:  A = 1 + [Z·Y//2],   B = Z',
      '= longa:  A = cosh γℓ,   B = Z_c·senh γℓ,   Z_c = √(z/y)',
      'Em vazio a capacitância faz a tensão subir na ponta: é o efeito Ferranti. Carregada com a potência natural, V^2/Z_c, a linha nem consome nem gera reativo.'],
      pratica: { texto: 'Uma fase de uma linha de 200 km no modelo π. Rode com a chave aberta: a ponta fica com tensão maior que a do início. Feche a chave e ela cai.', projeto: () => monta('Linha média em π', [['gerador', -380, 60, 1, { amp: 1000, f: 60 }], ['voltimetro', -255, 60, 1, { modo: 'rms' }], ['capacitor', -100, 60, 1, { c: 1.1e-6 }], ['resistor', 20, 20, 0, { r: 6 }], ['indutor', 140, 20, 0, { l: 0.2 }], ['capacitor', 230, 60, 1, { c: 1.1e-6 }], ['voltimetro', 355, 60, 1, { modo: 'rms' }], ['chave', 525, 20], ['resistor', 605, 60, 1, { r: 300 }], ['terra', -380, 140]],
        ['gerador1.+ voltimetro1.+', 'voltimetro1.+ capacitor1.a', 'capacitor1.a resistor1.a', 'resistor1.b indutor1.a', 'indutor1.b capacitor2.a', 'capacitor2.a voltimetro2.+', 'voltimetro2.+ chave1.a', 'chave1.b resistor2.a', 'resistor2.b voltimetro2.−', 'voltimetro2.− capacitor2.b', 'capacitor2.b capacitor1.b', 'capacitor1.b voltimetro1.−', 'voltimetro1.− gerador1.−', 'terra1.terra gerador1.−']) },
      exercicios: [
        { pergunta: 'Linha com L = 1 mH/km e C = 11 nF/km. Qual é a impedância de surto?', unidade: 'Ω', resposta: Math.sqrt(1e-3 / 11e-9), resolucao: 'Z_c = √([10^{−3}//11 · 10^{−9}]) = 301,5 Ω.' },
        { pergunta: 'Qual é a potência natural dessa linha em 345 kV?', unidade: 'W', resposta: 345e3 ** 2 / Math.sqrt(1e-3 / 11e-9), resolucao: '[345000^2//301,5] = 394,8 MW.' },
        { pergunta: 'No modelo π com X = 75,4 Ω, sem resistência, e Y = 829 µS no total, quanto vale A?', unidade: '', resposta: 1 - (75.4 * 829e-6) / 2, tol: 0.001, resolucao: 'A = 1 − [75,4 · 0,000829//2] = 0,9687. Em vazio a tensão na ponta sobe 3,2 %.' }] },
    { id: 'distribuicao', titulo: 'Distribuição, geração distribuída e qualidade', teoria: [
      'A rede primária sai da subestação em média tensão, em geral radial, com religadores e chaves para isolar defeitos. O transformador do poste atende a rede secundária.',
      'A queda de tensão numa linha curta trifásica é, aproximadamente:',
      '= ΔV ≈ √3·I·(R·cos φ + X·sen φ)',
      'Na geração distribuída o consumidor também gera, quase sempre com solar. O inversor injeta corrente em fase com a tensão, e a tensão do ponto sobe quando a potência volta para a rede.',
      'Qualidade de energia trata da continuidade, medida por DEC (horas sem luz por consumidor) e FEC (número de interrupções), e do produto: nível de tensão, afundamentos, desequilíbrio, flicker e harmônicas.',
      '= DEC = [Σ consumidores·horas//total de consumidores]'],
      pratica: { texto: 'Alimentador com R e X e uma carga indutiva. Rode e leia a tensão na carga. Feche a chave do capacitor e veja a queda diminuir, sem mexer na carga.', projeto: () => monta('Queda no alimentador', [['gerador', -340, 60, 1, { amp: 179.6, f: 60 }], ['resistor', -180, 20, 0, { r: 0.4 }], ['indutor', -60, 20, 0, { l: 1.5e-3 }], ['resistor', 60, 60, 1, { r: 8 }], ['indutor', 60, 160, 1, { l: 0.016 }], ['voltimetro', 160, 60, 1, { modo: 'rms' }], ['chave', 340, 20], ['capacitor', 420, 60, 1, { c: 1.6e-4 }], ['terra', -340, 240]],
        ['gerador1.+ resistor1.a', 'resistor1.b indutor1.a', 'indutor1.b resistor2.a', 'resistor2.b indutor2.a', 'indutor2.b gerador1.− -340,200', 'voltimetro1.+ resistor2.a', 'voltimetro1.− indutor2.b 160,200', 'chave1.a voltimetro1.+', 'chave1.b capacitor1.a', 'capacitor1.b indutor2.b 420,200', 'terra1.terra gerador1.−']) },
      exercicios: [
        { pergunta: 'Alimentador com R = 0,5 Ω, X = 0,4 Ω, 100 A e FP 0,8 atrasado. Qual é a queda aproximada na tensão de linha?', unidade: 'V', resposta: R3 * 100 * (0.4 + 0.24), resolucao: '√3 · 100 · (0,5 · 0,8 + 0,4 · 0,6) = 110,9 V.' },
        { pergunta: 'De 1000 consumidores, 200 ficaram 3 h sem luz e outros 50 ficaram 8 h. Qual é o DEC, em horas?', unidade: '', resposta: 1, resolucao: '[200 · 3 + 50 · 8//1000] = 1 h.' }] },
  ],
  ELE15962: [
    { id: 'ybarra', titulo: 'Ybarra e Zbarra', teoria: [
      'A matriz de admitâncias nodais se monta olhando a rede. Na diagonal, a soma de tudo o que sai da barra; fora dela, menos a admitância da ligação.',
      '= I = Y_{barra}·V,   Y_{ii} = Σ y_{ik},   Y_{ik} = −y_{ik}',
      'É simétrica e quase toda zero, porque cada barra só se liga a poucas. Por isso é a escolha para o fluxo de potência.',
      '= Z_{barra} = Y_{barra}^{−1}',
      'A Zbarra é cheia. O termo Z_{kk} é o equivalente de Thévenin visto da barra k, e por isso ela serve para curto-circuito.'],
      pratica: { texto: 'Veja as duas matrizes da rede de quatro barras. Mude uma reatância e confira quais posições da Ybarra mudam: só quatro. Na Zbarra mudam quase todas.', ferramenta: 'rede', v: { ver: 'matrizes' } },
      exercicios: [
        { pergunta: 'Uma barra liga-se a outras duas por linhas de j0,1 e j0,2 pu. Qual é o módulo de Yii?', unidade: '', resposta: 15, resolucao: 'Y_{ii} = [1//j0,1] + [1//j0,2] = −j10 − j5, de módulo 15 pu.' },
        { pergunta: 'Barra 1 com gerador de j0,2 pu e linha de j0,1 pu até a barra 2. Quanto vale o módulo de Z22?', unidade: '', resposta: 0.3, resolucao: 'O caminho da barra 2 até a terra soma 0,2 + 0,1 = 0,3 pu.' }] },
    { id: 'fluxo-ca', titulo: 'Fluxo de potência por Newton-Raphson', teoria: [
      'Em cada barra há quatro grandezas: P, Q, V e θ. Duas são dadas e duas se calculam. Barra de carga (PQ): P e Q. Barra de geração (PV): P e V. Referência: V e θ; ela fecha o balanço e cobre as perdas.',
      '= P_i = V_i·Σ V_k·(G_{ik}·cos θ_{ik} + B_{ik}·sen θ_{ik})',
      'As equações não são lineares. O método de Newton as lineariza e corrige os palpites até o erro sumir:',
      '= [ΔP//ΔQ] = J·[Δθ//ΔV]',
      'O ativo depende sobretudo dos ângulos e o reativo, das tensões. Perto da solução o erro cai com o quadrado a cada volta: três ou quatro iterações bastam.'],
      pratica: { texto: 'Veja a coluna de convergência: o número de zeros quase dobra por iteração. Aumente a carga da barra 3 até o fluxo não convergir: é o limite de transmissão. Depois ponha um capacitor nela e tente de novo.', ferramenta: 'rede', v: { ver: 'ca' } },
      exercicios: [
        { pergunta: 'Linha sem perdas de 0,2 pu entre duas barras de 1 pu. Que ângulo, em graus, leva 1 pu de potência?', unidade: '°', resposta: (Math.asin(0.2) * 180) / PI, resolucao: 'sen δ = 1 · 0,2 e δ = 11,54°.' },
        { pergunta: 'Rede com 10 barras: uma de referência, três PV e seis PQ. Quantas equações tem o Newton-Raphson?', unidade: '', resposta: 15, tol: 0, resolucao: 'Um ângulo para cada barra menos a referência, 9, mais uma tensão para cada PQ, 6. São 15.' },
        { pergunta: 'Carga de 1 + j0,4 pu no fim de uma linha de j0,2 pu, com 1 pu no começo. Qual é a tensão na carga, em pu?', unidade: '', resposta: Math.sqrt((0.84 + Math.sqrt(0.84 ** 2 - 4 * 0.04 * 1.16)) / 2), tol: 0.003, resolucao: 'V^4 + (2·Q·X − 1)·V^2 + X^2·(P^2 + Q^2) = 0. Com 2·Q·X = 0,16, V^2 = 0,7805 e V = 0,8835 pu.' }] },
    { id: 'fluxo-cc', titulo: 'Fluxo de potência CC', teoria: [
      'Para uma primeira ideia, ou para testar centenas de casos, supõe-se tensão de 1 pu, resistência desprezível e ângulos pequenos:',
      '= P_{ik} ≈ [θ_i − θ_k//x_{ik}]',
      'O problema vira linear, igual a um circuito de corrente contínua: a potência faz o papel da corrente, o ângulo o da tensão e a reatância o da resistência. Daí o nome.',
      'O erro nos fluxos de ativo costuma ser pequeno em redes de transmissão. Tensão e reativo ficam de fora.'],
      pratica: { texto: 'O circuito equivalente de uma rede triangular: 1 V é 1 rad e 1 A é 1 pu. A carga de 1 pu sai da barra 2. Os amperímetros mostram a divisão, dois terços pelo caminho direto e um terço pelo outro.', projeto: () => monta('Fluxo CC como circuito', [['amperimetro', -140, -60, 0], ['resistor', 0, -60, 0, { r: 0.1 }], ['amperimetro', -140, 60, 0], ['resistor', -20, 60, 0, { r: 0.1 }], ['resistor', 80, 0, 3, { r: 0.1 }], ['corrente', 230, 0, 3, { i: 1 }], ['terra', -220, 100], ['terra', 230, 100]],
        ['amperimetro1.− resistor1.a', 'amperimetro2.− resistor2.a', 'amperimetro1.+ terra1.terra -220,-60', 'amperimetro2.+ terra1.terra -220,60', 'resistor2.b resistor3.a 80,60', 'resistor1.b resistor3.b 80,-60', 'corrente1.entra resistor3.b 230,-60 80,-60', 'corrente1.sai terra2.terra']) },
      exercicios: [
        { pergunta: 'Rede triangular com três linhas de 0,1 pu. A barra 2 puxa 1 pu e a 1 é a referência. Que fluxo passa pela linha 1–2, em pu?', unidade: '', resposta: 2 / 3, resolucao: 'Dois caminhos, de 0,1 e de 0,2: pelo direto passa [0,2//0,3] = 0,667 pu.' },
        { pergunta: 'Qual é o ângulo da barra 2, em graus?', unidade: '°', resposta: (-(2 / 30) * 180) / PI, resolucao: 'θ_2 = −0,667 · 0,1 = −0,0667 rad = −3,82°.' }] },
    { id: 'simetricas', titulo: 'Componentes simétricas', teoria: [
      'Três fasores desequilibrados são a soma de três conjuntos equilibrados: sequência positiva, negativa e zero. Com a = 1∠120°:',
      '= V_0 = [V_a + V_b + V_c//3]',
      '= V_1 = [V_a + a·V_b + a^2·V_c//3],   V_2 = [V_a + a^2·V_b + a·V_c//3]',
      'Em redes simétricas cada sequência tem o seu circuito, sem misturar com as outras. A sequência zero são três correntes em fase: ela só existe se houver volta pelo neutro ou pela terra.',
      '= I_{neutro} = 3·I_0',
      'Num transformador Δ–Y aterrado, a corrente de sequência zero do lado Y circula dentro do Δ e não aparece do outro lado.'],
      pratica: { texto: 'Exemplo clássico: 10 A entram pela fase A e voltam pela B, com a C aberta. Não há sequência zero, e as outras duas têm o mesmo módulo.', ferramenta: 'simetricas' },
      exercicios: [
        { pergunta: 'Ia = 10 A, Ib = −10 A, Ic = 0. Qual é o módulo da sequência positiva?', unidade: 'A', resposta: 10 / R3, resolucao: 'I_1 = [10 − 10·a//3], de módulo [10 · √3//3] = 5,77 A.' },
        { pergunta: 'As três fases têm 5 A em fase. Quanto passa no neutro?', unidade: 'A', resposta: 15, resolucao: 'Só há sequência zero, de 5 A: 3 · 5 = 15 A.' }] },
    { id: 'faltas-sim', titulo: 'Curto-circuito trifásico', teoria: [
      'O curto trifásico é equilibrado: basta uma fase. Por Thévenin, com a tensão de antes da falta:',
      '= I_f = [V_f//Z_{kk} + Z_f]',
      '= V_i = V_f − Z_{ik}·I_f',
      'Nos primeiros ciclos o gerador se comporta como se tivesse uma reatância bem menor, a subtransitória X″; depois vem a transitória e, por fim, a síncrona. A interrupção se dimensiona pelo começo.',
      'A potência de curto-circuito da barra diz quão forte ela é:',
      '= S_{cc} = √3·V_L·I_f,   em pu, S_{cc} = [1//Z_{kk}]',
      'Somada à parte contínua, que decai com L/R, a corrente de pico chega perto de 2·√2 vezes a eficaz.'],
      pratica: { texto: 'Uma fase de uma barra forte com X/R = 20. Rode e feche a chave: a corrente começa deslocada, com uma parte contínua que some em alguns ciclos. Tente várias vezes: o pior caso é fechar no zero da tensão.', projeto: () => monta('Curto com parte contínua', [['gerador', -310, 60, 1, { amp: 100, f: 60 }], ['indutor', -140, 20, 0, { l: 5.305e-3 }], ['resistor', -20, 20, 0, { r: 0.1 }], ['chave', 100, 20], ['canal', -20, -60], ['terra', -310, 140], ['terra', 180, 80]],
        ['gerador1.+ indutor1.a', 'indutor1.b resistor1.a', 'resistor1.b chave1.a', 'chave1.b terra2.terra', 'gerador1.− terra1.terra', 'canal1.+ resistor1.a -60,-60', 'canal1.− resistor1.b 20,-60'], { osc: { base: 0.02 } }) },
      exercicios: [
        { pergunta: 'Gerador de X″ = 0,2 pu alimentando uma linha de 0,1 pu. Curto trifásico na ponta: qual é a corrente, em pu?', unidade: '', resposta: 1 / 0.3, resolucao: 'I = [1//0,3] = 3,333 pu.' },
        { pergunta: 'Na base de 100 MVA e 138 kV, quanto isso dá em ampères?', unidade: 'A', resposta: 1e8 / (R3 * 138e3) / 0.3, resolucao: 'I_b = [100 · 10^{6}//√3 · 138000] = 418,4 A, e 3,333 · 418,4 = 1395 A.' },
        { pergunta: 'E a tensão que sobra nos terminais do gerador durante o curto, em pu?', unidade: '', resposta: 1 / 3, resolucao: 'V = 1 − 0,2 · 3,333 = 0,333 pu.' }] },
    { id: 'faltas-assim', titulo: 'Faltas assimétricas', teoria: [
      'Cada tipo de falta liga os três circuitos de sequência de um jeito:',
      '= fase-terra, em série:  I_0 = I_1 = I_2,   I_a = [3·V//Z_0 + Z_1 + Z_2 + 3·Z_f]',
      '= fase-fase:  I_b = [√3·V//Z_1 + Z_2]',
      '= fase-fase-terra:  Z_2 em paralelo com Z_0, em série com Z_1',
      'A fase-terra é a mais comum. Perto de geradores aterrados Z_0 é pequena, e ela pode ter corrente maior que a trifásica. Por isso se põe reator ou resistor no neutro.',
      'Num sistema isolado a corrente de fase-terra é mínima, mas as fases sãs sobem para a tensão de linha.'],
      pratica: { texto: 'Falta fase-terra na barra 3 da rede de quatro barras. Compare com os outros tipos e com outras barras. Depois zere as reatâncias X0 dos dois geradores e veja o aviso.', ferramenta: 'rede', v: { ver: 'falta', tipo: 'FT' } },
      exercicios: [
        { pergunta: 'Z1 = Z2 = j0,3 e Z0 = j0,35 pu. Qual é a corrente da falta fase-terra, em pu?', unidade: '', resposta: 3 / 0.95, resolucao: '[3//0,95] = 3,158 pu.' },
        { pergunta: 'E a da falta entre duas fases, em pu?', unidade: '', resposta: R3 / 0.6, resolucao: '[√3//0,6] = 2,887 pu, 86,6 % da trifásica.' },
        { pergunta: 'Que reatância no neutro limita a fase-terra a 2 pu?', unidade: '', resposta: (1.5 - 0.95) / 3, resolucao: 'O neutro entra multiplicado por 3: 0,95 + 3·X = [3//2], então X = 0,183 pu.' }] },
  ],
};
