// Exercícios por nível: sinais, filtros, controle, eletromagnetismo e comunicações.
import { monta } from './exemplos.ts';
import { calc, da, n, type PorNivel } from './licoesTreino.ts';

const PI = Math.PI, LUZ = 299792458, MU0 = 4e-7 * PI, E0 = 1 / (MU0 * LUZ * LUZ);

export const SINAIS: Record<string, PorNivel> = {
  ELE15947: {
    iniciante: [
      n('Qual é a frequência do sinal x(t) = 3 · cos(200πt)?', 'Hz', 100, 'ω = 2πf = 200π, então f = 100 Hz.'),
      n('Uma onda de pulsos vai de 0 a 5 V e fica em 5 V durante 20 % do período. Qual é o valor médio?', 'V', 1, 'Média = 5 · 0,20 = 1 V. É o termo constante da série de Fourier.', da('ELE15947', 'fourier', 'Os pulsos de 0 a 5 V com 20 %. No espectro do osciloscópio, a raia em 0 Hz é o valor médio.', { 'gerador1.amp': 2.5, 'gerador1.dc': 2.5, 'gerador1.ciclo': 20 }))],
    mediano: [
      n('Com x = 1, 2, 3 e h = 1, 1, as duas começando em n = 0, quanto vale a convolução em n = 2?', '', 5, 'y[2] = x[2] · h[0] + x[1] · h[1] = 3 + 2 = 5. A sequência inteira é 1, 3, 5, 3.'),
      n('Um tom de 7 kHz é amostrado a 10 kHz, sem filtro. Em que frequência ele aparece?', 'Hz', 3000, 'Passa da metade da amostragem e se dobra: 10 − 7 = 3 kHz.')],
    dificil: [
      n('Qual é a energia de x(t) = 4 · e^{−2t} para t ≥ 0, e zero antes?', '', 4, 'E = ∫ 16 · e^{−4t} dt = [16//4] = 4.'),
      n('Qual é a resposta ao impulso de H(s) = [s + 3//s^2 + 3s + 2] em t = 1 s?', '', 2 * Math.exp(-1) - Math.exp(-2), 'Em frações parciais, H = [2//s + 1] − [1//s + 2]. h(1) = 2 · e^{−1} − e^{−2} = 0,7358 − 0,1353 = 0,600.')],
    desafio: [
      n('A DFT de 8 pontos é aplicada a x[n] = 2 · cos(2πn/8). Quanto vale |X[1]|?', '', 8, 'O cosseno se divide entre as raias 1 e 7, cada uma com metade da amplitude vezes N: [2 · 8//2] = 8.'),
      n('O sistema y[n] = 0,5 · y[n−1] + x[n] recebe x[n] = cos(πn/2). Qual é a amplitude da saída em regime?', '', 1 / Math.hypot(1, 0.5), 'H(z) = [1//1 − 0,5 · z^{−1}] com z = e^{jπ/2} = j. |H| = [1//|1 + j0,5|] = [1//1,118] = 0,894.')],
  },
  ELE15954: {
    iniciante: [
      n('Qual é a frequência de corte de um RC passa-baixas com 4,7 kΩ e 10 nF?', 'Hz', 1 / (2 * PI * 4.7e-5), 'f_c = [1//2π · 4700 · 10^{−8}] = 3386 Hz.', da('ELE15940', 'frequencia', 'Em Análise, Bode, procure o ponto de −3 dB.', { 'resistor1.r': 4700, 'capacitor1.c': 1e-8, 'gerador1.f': 3386 })),
      n('Um filtro atenua 60 dB. Por quanto ele divide a tensão?', '', 1000, '10^{60/20} = 1000.')],
    mediano: [
      n('Quantos dB um Butterworth de ordem 2 atenua uma década acima do corte?', 'dB', 10 * Math.log10(10001), 'A = 10 · log(1 + 10^4) = 40 dB: são 20 dB por década para cada ordem.'),
      n('Um passa-faixa tem centro em 10 kHz e banda de 500 Hz. Qual é o Q?', '', 20, 'Q = [10 000//500] = 20.')],
    dificil: [
      n('Um Butterworth tem corte de 3 dB em 1 kHz e precisa atenuar 60 dB em 5 kHz. Qual é a menor ordem?', '', 5, 'n ≥ [log(10^6 − 1)//2 · log 5] = 4,29. Arredonda-se para cima: 5.'),
      n('Uma média móvel de 5 amostras roda a 1 kHz. Qual é a primeira frequência que ela elimina por completo?', 'Hz', 200, 'O primeiro zero fica onde cabem um ciclo e 5 amostras: f = [1000//5] = 200 Hz. Uma média de N/60 segundos elimina o ruído da rede pelo mesmo motivo.')],
    desafio: [
      n('Um duplo T com resistores de 10 kΩ (e 5 kΩ no ramo do terra) deve eliminar 60 Hz. Qual é o capacitor C dos braços? O do terra vale 2C.', 'F', 1 / (2 * PI * 60 * 1e4), 'O nulo fica em f = [1//2π·R·C]. C = [1//2π · 60 · 10^4] = 265 nF.', { texto: 'Em Análise, Bode, veja o entalhe em 60 Hz. Mude R3 para 4 kΩ: o nulo deixa de ser completo.', projeto: () => monta('Duplo T', [['gerador', -260, 60, 1, { amp: 1, f: 60 }], ['terra', -260, 140], ['resistor', -100, -60, 0, { r: 1e4 }], ['resistor', 60, -60, 0, { r: 1e4 }], ['capacitor', -20, -20, 1, { c: 2 / (2 * PI * 60 * 1e4) }], ['terra', -20, 40], ['capacitor', -100, 100, 0, { c: 1 / (2 * PI * 60 * 1e4) }], ['capacitor', 60, 100, 0, { c: 1 / (2 * PI * 60 * 1e4) }], ['resistor', -20, 140, 1, { r: 5e3 }], ['terra', -20, 200], ['canal', 220, 60, 1], ['terra', 220, 140]],
        ['gerador1.+ resistor1.a -180,20 -180,-60', 'gerador1.+ capacitor2.a -180,20 -180,100', 'resistor1.b capacitor1.a', 'capacitor1.a resistor2.a', 'capacitor2.b resistor3.a', 'resistor3.a capacitor3.a', 'capacitor1.b terra2.terra', 'resistor3.b terra3.terra', 'resistor2.b canal1.+ 140,-60 140,20', 'capacitor3.b canal1.+ 140,100 140,20', 'canal1.− terra4.terra', 'terra1.terra gerador1.−']) }),
      n('Um Sallen-Key passa-baixas de resistores e capacitores iguais tem Q = [1//3 − K], onde K é o ganho. Que K dá Butterworth de ordem 2?', '', 3 - Math.SQRT2, 'Butterworth de ordem 2 pede Q = [1//√2] = 0,707. K = 3 − √2 = 1,586. Com K = 3 o circuito oscila.')],
  },
  ELE15951: {
    iniciante: [
      n('Qual é o ganho estático de G(s) = [12//3s + 4]?', '', 3, 'Com s = 0: [12//4] = 3.'),
      n('E a constante de tempo desse G(s)?', 's', 0.75, 'Dividindo por 4: [3//0,75s + 1]. τ = 0,75 s.')],
    mediano: [
      n('A planta [20//s + 2] recebe realimentação unitária. Qual é a constante de tempo da malha fechada?', 's', 1 / 22, 'T = [20//s + 22], com polo em −22. τ = [1//22] = 45,5 ms, contra 500 ms em malha aberta.', da('ELE15951', 'primeira', 'Rode e meça com os cursores o tempo até 63 % do valor final.', { 'bloco1.h': '1', 'bloco2.h': '20/(s+2)' })),
      n('Um sistema tem denominador s² + 6s + 25. Qual é o tempo de acomodação aproximado, pelo critério de 2 %?', 's', 4 / 3, 'A parte real dos polos é −3. t_s = [4//3] = 1,33 s.')],
    dificil: [
      n('Um tanque de 2 m² tem na saída uma resistência hidráulica de 50 s/m². Qual é a constante de tempo do nível?', 's', 100, 'A · [dh//dt] = q − [h//R]. É o mesmo RC dos circuitos: τ = A · R = 100 s.'),
      n('A ida tem ganhos 4 e 5 em série. O 5 tem realimentação própria de 0,5, e o conjunto tem realimentação unitária. Qual é o ganho total?', '', (20 / 3.5) / (1 + 20 / 3.5), 'Malha interna: [5//1 + 2,5] = 1,429. Ida: 4 · 1,429 = 5,714. Total: [5,714//6,714] = 0,851.')],
    desafio: [
      n('Uma massa de 2 kg está presa a uma mola de 200 N/m. Que amortecedor, em N·s/m, dá amortecimento crítico?', '', 40, 'm·s² + b·s + k tem raiz dupla quando b^2 = 4·m·k. b = 2 · √(2 · 200) = 40.'),
      n('Quantas raízes de s⁴ + 2s³ + 3s² + 4s + 5 ficam à direita?', '', 2, 'A coluna de Routh é 1, 2, 1, −6, 5. Há duas trocas de sinal, logo 2 raízes, mesmo com todos os coeficientes positivos.')],
  },
  ELE15956: {
    iniciante: [
      n('Uma malha tem L(0) = 4 e realimentação unitária. Qual é o erro em regime para um degrau, em %?', '%', 20, 'e = [1//1 + 4] = 0,2, ou 20 %.', da('ELE15956', 'margens', 'Ganho 4 numa planta de primeira ordem. A saída para em 0,8 V com referência de 1 V.', { 'bloco1.h': '4', 'bloco2.h': '1/(0,2s+1)' })),
      n('L(s) = [2//(s + 1)^3] fica instável com numerador 8. Qual é a margem de ganho, em dB?', 'dB', 20 * Math.log10(4), 'O ganho ainda pode subir [8//2] = 4 vezes: 20 · log 4 = 12 dB.')],
    mediano: [
      n('Realimentação unitária em [K//s(s + 6)]. Que K dá amortecimento crítico?', '', 9, 's² + 6s + K tem raiz dupla quando 36 = 4K. K = 9.', da('ELE15956', 'lugar', 'Rode e veja a saída chegar a 1 V sem passar. Suba o ganho para 20 e aparece o sobressinal.', { 'bloco1.h': '9', 'bloco2.h': '1/(s(s+6))' })),
      n('Qual é a margem de fase, em graus, de L(s) = [10//s(0,1s + 1)]?', '°', 90 - Math.atan(0.1 * Math.sqrt((-1 + Math.sqrt(5)) / 0.02)) * 180 / PI, '|L| = 1 em ω = 7,86 rad/s. A fase é −90° − arctg(0,786) = −128,2°. A margem é 180° − 128,2° = 51,8°.')],
    dificil: [
      n('Um compensador de avanço precisa dar 45° no máximo. Qual é a razão entre o polo e o zero?', '', (1 + Math.SQRT1_2) / (1 - Math.SQRT1_2), 'sen φ = [a − 1//a + 1], então a = [1 + sen 45°//1 − sen 45°] = 5,83.'),
      n('Um polo discreto está em z = 0,8 com T = 0,1 s. A que polo contínuo ele corresponde?', 'rad/s', Math.log(0.8) / 0.1, 'z = e^{sT}, então s = [ln 0,8//0,1] = −2,23 rad/s.')],
    desafio: [
      n('A planta [1//s(s + 2)] recebe o controlador K_p + K_d·s com realimentação unitária. Que K_d dá ω_n = 4 rad/s e ζ = 0,5?', '', 2, 'O denominador é s² + (2 + K_d)·s + K_p. Deve ser s² + 2 · 0,5 · 4 · s + 16. Logo K_p = 16 e K_d = 4 − 2 = 2.'),
      n('A malha [K//s] tem um atraso puro de 0,2 s. Qual é o maior K antes da instabilidade?', '', PI / 0.4, 'O integrador já gasta 90°, e o atraso pode gastar os outros 90°: ω · 0,2 = π/2, com ω = K. K = 7,85.')],
  },
  ELE15941: {
    iniciante: [
      n('Que força, em newtons, um campo de 5000 V/m faz numa carga de 2 µC?', '', 0.01, 'F = q · E = 2 · 10^{−6} · 5000 = 0,01 N.'),
      n('Um campo de 0,5 T atravessa de frente uma área de 20 cm². Qual é o fluxo, em webers?', '', 1e-3, 'Φ = B · A = 0,5 · 20 · 10^{−4} = 1 mWb, ou 0,001 Wb.')],
    mediano: [
      n('Qual é o campo magnético a 10 cm de um fio comprido com 5 A, em teslas?', '', 1e-5, 'B = [µ_0 · I//2π · r] = [2 · 10^{−7} · 5//0,1] = 10 µT.', calc('bobina', 'Leia o campo no ponto.', { tipo: 'fio', i: 5, z: 0.1 })),
      n('Um toroide tem 300 espiras, 2 cm² de seção, 20 cm de caminho e µ_r = 1000. Qual é a indutância?', 'H', MU0 * 1000 * 9e4 * 2e-4 / 0.2, 'L = [µ_0 · µ_r · N^2 · A//l] = [4π · 10^{−7} · 1000 · 90 000 · 2 · 10^{−4}//0,2] = 113 mH.', calc('nucleo', 'Entreferro zero: sobra só a relutância do ferro.', { n: 300, a: 2, l: 20, mr: 1000, g: 0 }))],
    dificil: [
      n('Um anel de 5 cm de raio tem 10 nC. Qual é o campo no eixo, a 5 cm do centro, em V/m?', '', 1e-8 * 0.05 / (4 * PI * E0 * (0.005) ** 1.5), 'Só a componente do eixo sobrevive: E = [k·Q·z//(R^2 + z^2)^{3/2}] = [8,99 · 10^9 · 10^{−8} · 0,05//3,54 · 10^{−4}] = 12 711 V/m.'),
      n('Um disco condutor de 10 cm de raio gira a 3000 rpm num campo de 0,5 T paralelo ao eixo. Que tensão aparece entre o centro e a borda?', 'V', 0.25 * 100 * PI * 0.01, 'Cada pedaço do raio tem velocidade ω·r. Somando: V = [B · ω · R^2//2] = [0,5 · 314,2 · 0,01//2] = 0,785 V.')],
    desafio: [
      n('Placas de 100 cm² a 1 mm têm metade do espaço, na espessura, ocupada por um dielétrico de ε_r = 4. Qual é a capacitância?', 'F', E0 * 0.01 / (0.5e-3 + 0.125e-3), 'São dois capacitores em série. A camada de 0,5 mm com ε_r = 4 equivale a 0,125 mm de ar: C = [ε_0 · 0,01//0,625 · 10^{−3}] = 142 pF.'),
      n('As placas de um capacitor no ar têm 100 cm² e 1 mm de distância, com 1000 V. Com que força se atraem, em newtons?', '', E0 * 0.01 * 1e6 / (2 * 1e-6), 'F = [ε_0 · A · V^2//2 · d^2] = [8,854 · 10^{−12} · 0,01 · 10^6//2 · 10^{−6}] = 0,0443 N.')],
  },
  ELE15944: {
    iniciante: [
      n('Qual é o comprimento de onda de 100 MHz no ar, em metros?', '', LUZ / 1e8, 'λ = [c//f] = [3 · 10^8//10^8] = 3 metros.'),
      n('Com que velocidade, em m/s, a onda anda num dielétrico de ε_r = 2,25?', '', LUZ / 1.5, 'v = [c//√2,25] = [3 · 10^8//1,5] = 200 M, ou 2 · 10^8 m/s.')],
    mediano: [
      n('Uma carga reflete 20 % da tensão que chega. Qual é a ROE?', '', 1.5, 'ROE = [1 + 0,2//1 − 0,2] = 1,5.'),
      n('Quantos centímetros tem um quarto de onda em 915 MHz num cabo com fator de velocidade 0,66?', '', 100 * 0.66 * LUZ / 915e6 / 4, 'λ = 0,66 · [3 · 10^8//915 · 10^6] = 21,6 cm. Um quarto dá 5,41 cm.')],
    dificil: [
      n('Qual é a profundidade de penetração, em metros, de 10 kHz na água do mar (σ = 4 S/m)?', '', Math.sqrt(1 / (PI * 1e4 * MU0 * 4)), 'δ = [1//√(π·f·µ_0·σ)] = 2,52 metros. É por isso que se fala com submarinos em frequências tão baixas.', calc('onda', 'Leia a profundidade de penetração. Suba a frequência e veja como ela encolhe.', { meio: 'mar', f: 1e4 })),
      n('Uma linha de 50 Ω com um oitavo de comprimento de onda termina em 100 Ω. Qual é a parte real da impedância de entrada?', 'Ω', 40, 'Com tg(45°) = 1: Z = 50 · [100 + j50//50 + j100] = 40 − j30 Ω. A parte real é 40 Ω.', calc('smith', 'Comprimento de um oitavo de onda: em 100 MHz e fator 0,66, são 24,73 cm.', { z0: 50, r: 100, x: 0, l: 0.66 * LUZ / 8e8 }))],
    desafio: [
      n('Uma lente de vidro tem n = 1,5. Que índice deve ter uma camada de quarto de onda para acabar com o reflexo?', '', Math.sqrt(1.5), 'É o casador de quarto de onda da linha: n = √(1 · 1,5) = 1,225. Usa-se fluoreto de magnésio, com 1,38, por falta de material melhor.'),
      n('Uma fibra tem índices 1,468 e 1,463. Qual é o maior raio do núcleo, em µm, para ela ser monomodo em 1310 nm? O limite é V = 2,405.', '', 2.405 * 1.31 / (2 * PI * Math.sqrt(1.468 ** 2 - 1.463 ** 2)), 'NA = √(1,468^2 − 1,463^2) = 0,1211. a = [2,405 · 1,31//2π · 0,1211] = 4,14 micrometros.', calc('fibra', 'Com 4,1 µm o número V fica logo abaixo de 2,405.', { a: 4.1, lam: 1310 }))],
  },
  ELE15945: {
    iniciante: [
      n('Duas equipotenciais que diferem de 2 V estão a 1 cm uma da outra. Qual é o campo entre elas, em V/m?', '', 200, 'E = [ΔV//d] = [2//0,01] = 200 V/m.'),
      n('Um capacitor guarda 2,2 nC com 10 V. Qual é a capacitância?', 'F', 2.2e-10, 'C = [Q//V] = [2,2 · 10^{−9}//10] = 220 pF.')],
    mediano: [
      n('Uma bobina de 200 espiras em 10 cm de comprimento leva 0,5 A. Tomando-a como solenoide comprido, qual é o campo no centro, em mT?', '', 1000 * MU0 * 1000, 'B = µ_0 · [N//l] · I = 4π · 10^{−7} · 2000 · 0,5 = 1,257 mT.', calc('bobina', 'Raio de 5 mm: compare o campo no centro com o do solenoide infinito.', { tipo: 'sol', i: 0.5, n: 200, a: 0.005, l: 0.1, z: 0 })),
      n('Uma bobina em paralelo com 100 nF ressoa em 5 kHz. Qual é a indutância?', 'H', 1 / ((2 * PI * 5000) ** 2 * 1e-7), 'L = [1//(2π·f)^2 · C] = [1//(31 416)^2 · 10^{−7}] = 10,1 mH.')],
    dificil: [
      n('Um capacitor se descarrega por 10 kΩ e cai de 10 V para 5 V em 1,5 ms. Qual é a capacitância?', 'F', 1.5e-3 / (1e4 * Math.LN2), 'A metade chega em 0,693 · R · C. C = [1,5 · 10^{−3}//6931] = 216 nF.'),
      n('Dois enrolamentos em série medem 9 mH somando os fluxos e 5 mH com um deles invertido. Qual é a indutância mútua?', 'H', 1e-3, 'L_1 + L_2 + 2M = 9 e L_1 + L_2 − 2M = 5. Subtraindo: 4M = 4, então M = 1 mH.')],
    desafio: [
      n('Uma fonte de degrau de 1 V e 50 Ω alimenta um cabo de 50 Ω. O osciloscópio na entrada mostra 0,5 V e, depois do eco, 0,667 V. Qual é a carga?', 'Ω', 100, 'O eco vale 0,167 V sobre 0,5 V: Γ = [1//3]. Z = 50 · [1 + 1/3//1 − 1/3] = 100 Ω.', calc('eco', 'Veja a tensão na entrada ao longo do tempo e confira o valor final.', { e: 1, rs: 50, z0: 50, rl: 100, l: 20 })),
      n('Quantos dB uma chapa de alumínio de 1 mm (σ = 3,5 · 10⁷ S/m) atenua em 10 kHz, só por absorção?', 'dB', 20 * Math.LOG10E * 1e-3 * Math.sqrt(PI * 1e4 * MU0 * 3.5e7), 'δ = [1//√(π·f·µ_0·σ)] = 0,851 mm. A onda anda 1,175 profundidades: 8,686 · 1,175 = 10,2 dB. A reflexão na superfície soma bem mais que isso.')],
  },
  ELE15952: {
    iniciante: [
      n('Uma portadora de 1 MHz é modulada em AM por um tom de 5 kHz. Qual é a banda ocupada?', 'Hz', 1e4, 'As bandas laterais ficam 5 kHz para cada lado: 2 · 5 = 10 kHz.', calc('modula', 'Veja as duas raias laterais no espectro.', { tipo: 'am', fc: 1e6, fm: 5000 })),
      n('Um canal telefônico digital usa 8000 amostras por segundo de 8 bits. Qual é a taxa, em bit/s?', '', 64000, '8000 · 8 = 64 000 bit/s.')],
    mediano: [
      n('Quanto são 2 W em dBm?', '', 10 * Math.log10(2000), '10 · log([2//0,001]) = 33 dBm.'),
      n('Um enlace QPSK de 2 Mbit/s usa α = 0,25. Qual é a banda?', 'Hz', 1.25e6, 'QPSK leva 2 bits por símbolo: 1 milhão de símbolos por segundo. B = 10^6 · 1,25 = 1,25 MHz.', calc('digital', 'Leia a banda ocupada. Troque para 16-QAM e ela cai pela metade.', { tipo: 'qpsk', rb: 2e6, ro: 0.25 }))],
    dificil: [
      n('Que relação sinal-ruído, em dB, um canal de 2 MHz precisa no mínimo para levar 10 Mbit/s?', 'dB', 10 * Math.log10(31), 'Shannon: 10 = 2 · log₂(1 + S/N), então 1 + S/N = 2^5 = 32. S/N = 31, ou 14,9 dB.'),
      n('A antena de um transmissor AM leva 8 A sem modulação e 8,93 A com um tom. Qual é o índice de modulação?', '', Math.sqrt(2 * ((8.93 / 8) ** 2 - 1)), 'A potência vai com o quadrado da corrente: ([8,93//8])^2 = 1,246 = 1 + [m^2//2]. m = √0,492 = 0,70.')],
    desafio: [
      n('Um cabo com 3 dB de perda vem antes de um amplificador de 20 dB com figura de ruído 1 dB, seguido de um misturador com figura de 10 dB. Qual é a figura de ruído total, em dB?', 'dB', 10 * Math.log10(10 ** 0.3 * (10 ** 0.1 + 9 / 100)), 'O cabo tem F = 2 e ganho 1/2. F = 2 · (1,259 + [10 − 1//100]) = 2,69, ou 4,3 dB. Com o amplificador antes do cabo daria perto de 1,3 dB.'),
      n('Que Eb/N0, em dB, a BPSK precisa para errar um bit em cem mil? Q(4,265) = 10⁻⁵.', 'dB', 9.588, 'P = Q(√(2·E_b/N_0)). √(2x) = 4,265 dá x = 9,09. Em dB: 10 · log 9,09 = 9,59 dB.', calc('digital', 'Compare com o Eb/N0 que a calculadora pede para erro de 10⁻⁵.', { tipo: 'bpsk', eb: 9.59 }))],
  },
  ELE15958: {
    iniciante: [
      n('Quanto tempo leva para baixar 50 MB (50 milhões de bytes) a 10 Mbit/s?', 's', 40, '50 · 8 = 400 Mbit. t = [400//10] = 40 s.'),
      n('Quantos equipamentos cabem numa rede IPv4 com máscara /26?', '', 62, 'Sobram 6 bits: 2^6 = 64 endereços, menos o da rede e o de difusão. São 62.')],
    mediano: [
      n('Três canais recebem 2 erlangs. Qual é o bloqueio por Erlang B, em %?', '%', 100 * (8 / 6) / (1 + 2 + 2 + 8 / 6), 'B = [2^3/3!//1 + 2 + 2^2/2! + 2^3/3!] = [1,333//6,333] = 21,1 %.', calc('trafego', '40 chamadas por hora de 3 minutos são 2 erlangs.', { mod: 'b', c: 40, t: 3, n: 3 })),
      n('Um pacote de 1500 bytes sai a 1 Mbit/s e percorre 2000 km de fibra (2 · 10⁸ m/s). Em quanto tempo chega inteiro?', 's', 0.022, 'Transmissão: [12 000//10^6] = 12 ms. Propagação: [2 · 10^6//2 · 10^8] = 10 ms. Total de 22 ms.')],
    dificil: [
      n('Que janela, em bytes, enche um enlace de 100 Mbit/s com 40 ms de ida e volta?', '', 5e5, 'O enlace guarda banda · tempo: 10^8 · 0,040 = 4 Mbit = 500 000 bytes. A janela antiga do TCP, de 65 535, usaria só 13 %.'),
      n('Cluster de 7 células, expoente de perda 4 e seis células interferentes à distância de reuso. Qual é a relação portadora-interferência, em dB?', 'dB', 10 * Math.log10(21 ** 2 / 6), 'D/R = √(3 · 7) = 4,58. C/I = [4,58^4//6] = 73,5, ou 18,7 dB.')],
    desafio: [
      n('Qual é o maior aproveitamento do canal no ALOHA puro, em %? A vazão é S = G · e^{−2G}.', '%', 50 / Math.E, 'Derivando, o máximo está em G = 0,5: S = [1//2e] = 18,4 %.'),
      n('Chegam 500 pacotes por segundo, de 1250 bytes em média. Que taxa mínima, em Mbit/s, mantém o atraso médio de uma fila M/M/1 em 5 ms?', '', 7, 'T = [1//µ − λ], então µ = 500 + [1//0,005] = 700 pacotes por segundo. 700 · 10 000 bits = 7 Mbit/s.', calc('trafego', 'Leia o atraso médio. Baixe a taxa para 5,5 Mbit/s e veja como a fila cresce.', { mod: 'q', p: 500, l: 1250, r: 7e6 }))],
  },
  ELE15957: {
    iniciante: [
      n('Um degrau de 3 V na entrada levou a saída de 0 a 6 V. Qual é o ganho da planta?', '', 2, 'K = [6//3] = 2.', da('ELE15957', 'identificacao', 'Entrada de 3 V. Rode e leia onde a saída para.', { 'gerador1.amp': 1.5, 'gerador1.dc': 1.5 })),
      n('Um sistema de primeira ordem entrou na faixa de 2 % em 2 s. Qual é a constante de tempo, pela regra de 4τ?', 's', 0.5, 'τ = [2//4] = 0,5 s.')],
    mediano: [
      n('O analogWrite do Uno vai de 0 a 255 em 5 V. Quanto vale cada passo?', 'V', 5 / 255, '[5//255] = 19,6 mV. Um controlador não consegue corrigir menos que isso.'),
      n('Um LM35 (10 mV por °C) passa por um amplificador de ganho 5 e entra num conversor de 10 bits com 5 V. Quantos graus vale um degrau?', '°C', 5 / 1024 / 0.05, 'O degrau vale 4,88 mV e o sinal, 50 mV por °C: [4,88//50] = 0,098 °C.')],
    dificil: [
      n('A planta oscila com ganho K_u = 8 e período 3,63 s. Pelo método da oscilação (K_p = 0,45·K_u e T_i = T_u/1,2), qual é o K_i do PI?', '', 0.45 * 8 / (3.63 / 1.2), 'K_p = 3,6 e T_i = 3,02 s. K_i = [3,6//3,025] = 1,19.', da('ELE15957', 'sintonia', 'PI de Ziegler-Nichols na planta [1//(s + 1)^3]. O sobressinal é grande: a regra dá um ponto de partida, não o ajuste final.', { 'bloco1.h': '3,6+1,19/s', 'bloco2.h': '1/(s+1)^3', 'gerador1.f': 0.02 })),
      n('Um integrador com K_i = 2 recebe erro constante de 1 V e a saída satura em 5 V. Em quanto tempo ele chega ao limite, partindo de zero?', 's', 2.5, 'A integral cresce 2 V por segundo: t = [5//2] = 2,5 s. Dali em diante, sem proteção, ela segue crescendo e atrasa a volta.')],
    desafio: [
      n('Um relé de ±4 V põe a planta para oscilar com 0,5 V de amplitude. Qual é o ganho crítico estimado, K_u?', '', 16 / (PI * 0.5), 'A fundamental de uma quadrada de ±4 V tem amplitude [4 · 4//π] = 5,09 V. K_u = [5,09//0,5] = 10,2.'),
      n('Um PI digital tem K_p = 3, K_i = 2 e T = 50 ms. O erro fica em 1 V. Quanto vale a saída na décima amostra, se a soma já inclui a primeira?', 'V', 4, 'A integral somou 10 vezes 2 · 0,05 · 1 = 0,1 V. u = 3 + 1 = 4 V.')],
  },
};
