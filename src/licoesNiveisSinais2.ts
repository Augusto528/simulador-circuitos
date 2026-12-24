// Segunda leva de exercícios por nível, na sequência de licoesNiveisSinais.ts.
import { calc, da, n, type PorNivel } from './licoesTreino.ts';

const PI = Math.PI, LUZ = 299792458, MU0 = 4e-7 * PI, E0 = 1 / (MU0 * LUZ * LUZ), K = 1 / (4 * PI * E0);

export const SINAIS2: Record<string, PorNivel> = {
  ELE15947: {
    iniciante: [
      n('Qual é o período de cos(2π·10t) + cos(2π·15t)?', 's', 0.2, 'A fundamental é o maior divisor comum de 10 e 15: 5 Hz. T = [1//5] = 0,2 s.', 'Os períodos são 0,1 s e 0,0667 s. O menor tempo com um número inteiro dos dois é 0,2 s: 2 ciclos de um e 3 do outro.'),
      n('x[n] vale 1 de n = 0 até n = 3 e zero no resto. Qual é a soma de todas as amostras?', '', 4, 'São 4 amostras de valor 1. É também X(z) em z = 1, ou a DFT na raia zero.'),
      n('Um atraso de 2 ms num seno de 100 Hz vale quantos graus?', '°', 72, 'φ = 360 · f · t = 360 · 100 · 0,002 = 72°.')],
    mediano: [
      n('Qual é a potência média do sinal 4 · cos(ωt), numa carga de 1 Ω?', 'W', 8, 'P = [A^2//2] = [16//2] = 8 W.'),
      n('Dois pulsos retangulares de altura 1 e 2 s de largura são convoluídos. Qual é o pico do resultado?', '', 4, 'No encaixe perfeito, a área da sobreposição é 1 · 2 · 2 = 4. O resultado é um triângulo de 4 s de base.'),
      n('Qual é o ganho em frequência zero de H(z) = [1//1 − 0,5 · z^{−1}]?', '', 2, 'Em frequência zero z = 1: [1//0,5] = 2.', 'Some a resposta ao impulso: 1 + 0,5 + 0,25 + … = 2.')],
    dificil: [
      n('Um pulso retangular dura 1 ms. Qual é a primeira frequência em que o espectro dele se anula?', 'Hz', 1000, 'O espectro é uma sinc com zeros em múltiplos de [1//T] = 1000 Hz. Ali cabe um ciclo inteiro no pulso, e a integral dá zero.'),
      n('y[n] = 1,5 · y[n−1] − 0,56 · y[n−2] + x[n]. Qual é o módulo do maior polo?', '', 0.8, 'z^2 − 1,5z + 0,56 = (z − 0,7)(z − 0,8). O maior é 0,8, menor que 1: o sistema é estável.'),
      n('Aproxime e^{0,5} pela série de Taylor até o termo de ordem 3. Quanto dá?', '', 1 + 0.5 + 0.125 + 0.125 / 6, '1 + 0,5 + [0,25//2] + [0,125//6] = 1,6458. O valor exato é 1,6487: erro de 0,18 %.')],
    desafio: [
      n('Que porcentagem da potência de uma onda quadrada simétrica está na 1ª e na 3ª harmônicas juntas?', '%', 100 * 8 / PI ** 2 * (1 + 1 / 9), 'Pelo teorema de Parseval, a harmônica k leva [8//π^2 · k^2] da potência. 81,06 + 9,01 = 90,1 %.'),
      n('Quanto vale a integral de ([sen πt//πt])^2 para t de −∞ a +∞?', '', 1, 'A transformada da sinc é um retângulo de altura 1 entre −0,5 e 0,5. Por Parseval, a integral é a área do quadrado dele: 1.'),
      n('Qual é o primeiro termo, y[0], da convolução circular de 4 pontos entre 1, 2, 3, 4 e 1, 0, 0, 1?', '', 3, 'O índice dá a volta: y[0] = x[0] · h[0] + x[1] · h[3] = 1 + 2 = 3.', 'A convolução linear é 1, 2, 3, 5, 2, 3, 4. O que passa de 4 pontos volta ao começo: y[0] = 1 + 2 = 3.')],
  },
  ELE15954: {
    iniciante: [
      n('Quantos dB por década cai um passa-baixas de ordem 3, longe do corte?', 'dB', 60, 'São 20 dB por década para cada ordem: 3 · 20 = 60 dB.'),
      n('Um filtro deixa passar metade da tensão. Quantos dB é o ganho?', 'dB', 20 * Math.log10(0.5), '20 · log 0,5 = −6,02 dB.'),
      n('Um sistema amostra a 48 kHz. Qual é a maior frequência que ele representa?', 'Hz', 24000, 'A metade da amostragem: 24 kHz.')],
    mediano: [
      n('Quantos dB um RC de ordem 1 atenua no dobro da frequência de corte?', 'dB', 10 * Math.log10(5), 'A = 10 · log(1 + 2^2) = 6,99 dB.'),
      n('Um Chebyshev tem 0,5 dB de ondulação. Quanto vale ε? ε = √(10^{r/10} − 1).', '', Math.sqrt(10 ** 0.05 - 1), 'ε = √(10^{0,05} − 1) = √0,122 = 0,349.'),
      n('Um FIR simétrico tem 51 coeficientes. Quantas amostras de atraso ele causa?', '', 25, 'O atraso é até o coeficiente do meio: [51 − 1//2] = 25.')],
    dificil: [
      n('Um passa-altas Butterworth de ordem 2 corta em 1 kHz. Quantos dB atenua em 500 Hz?', 'dB', 10 * Math.log10(17), 'No passa-altas a razão se inverte: A = 10 · log(1 + 2^4) = 12,3 dB.'),
      n('Um polo em s = −1000 rad/s passa pela transformação bilinear com f_s = 1 kHz, sem correção. Onde ele cai em z?', '', 1 / 3, 'z = [2f_s + s//2f_s − s] = [2000 − 1000//2000 + 1000] = 0,333.'),
      n('O protótipo pede g = 1,414 para o indutor. Qual é ele com 50 Ω e corte em 1 MHz?', 'H', Math.SQRT2 * 50 / (2 * PI * 1e6), 'L = [g · R//ω_c] = [1,414 · 50//6,283 · 10^6] = 11,3 µH.')],
    desafio: [
      n('O filtro y[n] = a · y[n−1] + (1 − a) · x[n] deve cortar em um vigésimo da amostragem. Quanto vale a, pela aproximação a = e^{−2π·f_c/f_s}?', '', Math.exp(-PI / 10), 'a = e^{−2π/20} = e^{−0,314} = 0,730.', da('ELE15947', 'transformada-z', 'O mesmo filtro no Uno. Abra o código, troque o valor de a por 0,73 e rode.')),
      n('Um Chebyshev de 0,5 dB corta em 1 kHz e precisa de 40 dB em 2 kHz. Qual é a menor ordem?', '', 5, 'n ≥ arccosh(√([10^4 − 1//0,122])) / arccosh 2 = [6,35//1,317] = 4,82. Arredonda para 5. Um Butterworth precisaria de 7.'),
      n('Uma média de 4 amostras melhora a relação sinal-ruído de um sinal lento em quantos dB, com ruído branco?', 'dB', 10 * Math.log10(4), 'O ruído cai em potência por 4, e o sinal fica: 10 · log 4 = 6,02 dB.')],
  },
  ELE15951: {
    iniciante: [
      n('Os polos de G(s) são as raízes de s² + 5s + 6. Qual é o polo mais rápido?', 'rad/s', -3, 's² + 5s + 6 = (s + 2)(s + 3). O mais rápido é o mais longe do eixo: s = −3 rad/s.'),
      n('Um sistema de primeira ordem tem τ = 2 s. Em quanto tempo chega a 95 % do valor final?', 's', 2 * Math.log(20), 't = τ · ln 20 = 3 · τ, aproximadamente: 5,99 s.'),
      n('Dois blocos de ganho 3 e 4 estão em paralelo e se somam. Qual é o ganho do conjunto?', '', 7, 'Em paralelo os ganhos se somam: 3 + 4 = 7. Em série seriam 12.')],
    mediano: [
      n('Qual é a frequência natural de [36//s^2 + 4s + 36]?', 'rad/s', 6, 'ω_n = √36 = 6 rad/s.'),
      n('Qual é o sobressinal de um sistema de segunda ordem com ζ = 0,5, em %?', '%', 100 * Math.exp(-PI * 0.5 / Math.sqrt(0.75)), 'M = 100 · e^{−π · 0,5/√0,75} = 100 · e^{−1,814} = 16,3 %.', da('ELE15951', 'segunda', 'Planta com ζ = 0,5. Rode e leia o pico com os cursores.', { 'bloco2.h': '25/(s(s+5))' })),
      n('Uma malha tem K_v = 5. Qual é o erro em regime para uma rampa de 2 V/s?', 'V', 0.4, 'e = [2//5] = 0,4 V.')],
    dificil: [
      n('Uma peça tem capacidade térmica de 500 J/K e resistência térmica de 0,2 K/W ao ambiente. Com 100 W, quantos graus ela sobe em 100 s?', '°C', 20 * (1 - Math.exp(-1)), 'O valor final é 100 · 0,2 = 20 °C e τ = 500 · 0,2 = 100 s. Em um τ: 20 · 0,632 = 12,6 °C.'),
      n('Um sistema de primeira ordem com τ = 1 s é simulado pelo método de Euler. A partir de que passo a conta fica instável?', 's', 2, 'O fator de cada passo é 1 − [T//τ], e precisa ter módulo menor que 1. O limite é T = 2τ = 2 s.'),
      n('Um motor move uma inércia de 0,01 kg·m² por uma redução de 5 para 1. Quanto ela vale vista pelo motor, em kg·m²?', '', 4e-4, 'Divide-se pelo quadrado da redução: [0,01//25] = 0,0004.', 'Pela energia: a carga gira 5 vezes mais devagar e guarda [1//25] da energia que teria na velocidade do motor. J = 0,0004.')],
    desafio: [
      n('Um sistema de segunda ordem teve 10 % de sobressinal. Qual é o ζ?', '', Math.log(10) / Math.hypot(PI, Math.log(10)), 'ζ = [ln 10//√(π^2 + (ln 10)^2)] = [2,303//3,895] = 0,591.'),
      n('O degrau de um sistema de segunda ordem mostra pico em 0,5 s com 20 % de sobressinal. Qual é ω_n?', 'rad/s', Math.hypot(PI, Math.log(5)) / 0.5, 'ζ = 0,456. ω_n = [π//0,5 · √(1 − 0,456^2)] = [6,283//0,890] = 7,06 rad/s.'),
      n('A ida tem ganhos 2, 3 e 4 em série. Um laço de 0,1 volta em torno de 2 e 3, e outro de 0,2 em torno de 3 e 4, os dois negativos. Qual é o ganho total?', '', 6, 'Mason: os laços valem −0,6 e −2,4 e se tocam no bloco 3. T = [24//1 + 0,6 + 2,4] = 6.')],
  },
  ELE15956: {
    iniciante: [
      n('Pela regra ζ = [MF//100], que amortecimento se espera de uma margem de fase de 45°?', '', 0.45, 'ζ = [45//100] = 0,45, o que dá uns 20 % de sobressinal.'),
      n('Que ganho estático de malha deixa o erro ao degrau em 5 %?', '', 19, '[1//1 + K] = 0,05, então K = 19.'),
      n('Quando a fase é −180°, |L| vale 0,5. Por quanto se pode multiplicar o ganho antes da instabilidade?', '', 2, '[1//0,5] = 2 vezes, ou 6 dB.')],
    mediano: [
      n('Um PI tem K_p = 4 e K_i = 2. Onde fica o zero dele?', 'rad/s', -0.5, 'C(s) = [4s + 2//s]. O zero está em s = −[2//4] = −0,5 rad/s.'),
      n('Um lugar das raízes tem três polos e nenhum zero. Qual é o ângulo da primeira assíntota, em graus?', '°', 60, 'Os ângulos são [180° · (2k + 1)//3]: 60°, 180° e 300°.'),
      n('Uma malha tem 5 Hz de banda e deve ser amostrada 10 vezes mais rápido. Qual é o período de amostragem?', 's', 0.02, 'f_s = 50 Hz e T = [1//50] = 20 ms.')],
    dificil: [
      n('Realimentação unitária em [K//s(s + 2)(s + 4)]. Qual é o K crítico?', '', 48, 's³ + 6s² + 8s + K. Por Routh, 6 · 8 = K, então K = 48.', 'No limite s = jω: a parte imaginária dá ω^2 = 8, e a parte real, K = 6 · ω^2 = 48.', da('ELE15956', 'nyquist', 'Com K = 48 a malha oscila sem crescer nem morrer. Baixe para 30 e a oscilação some.', { 'bloco1.h': '48', 'bloco2.h': '1/(s(s+2)(s+4))' })),
      n('Um avanço tem zero em −2 e polo em −18. Em que frequência ele dá a fase máxima?', 'rad/s', 6, 'Na média geométrica: √(2 · 18) = 6 rad/s.'),
      n('A planta x[n+1] = 0,8 · x[n] + 0,5 · u[n] usa u = −k · x. Que k leva o estado a zero em um passo só?', '', 1.6, 'O polo vira 0,8 − 0,5k. Para ser zero, k = 1,6. É o controle deadbeat.')],
    desafio: [
      n('Um sistema tem x1\' = x2 e x2\' = −2·x1 − 3·x2 + u, com u = −k1·x1 − k2·x2. Que k1 põe os polos em −4 e −5?', '', 18, 'O alvo é s² + 9s + 20, e a malha dá s² + (3 + k2)·s + (2 + k1). k1 = 18 e k2 = 6.'),
      n('A malha cruza 0 dB em 10 rad/s com 60° de margem de fase. Que atraso extra ela aguenta?', 's', PI / 30, 't = [60 · π/180//10] = [1,047//10] = 0,105 s.'),
      n('Uma perturbação de 1 V entra na soma antes da planta [2//s + 1], com controlador proporcional 4,5. Quanto a saída se desloca em regime?', 'V', 0.2, 'Da perturbação à saída: [G//1 + C·G] = [2//1 + 9] = 0,2 V. Com um integrador no controlador, seria zero.')],
  },
  ELE15941: {
    iniciante: [
      n('Que trabalho, em joules, leva 2 C por uma diferença de 12 V?', '', 24, 'W = Q · V = 2 · 12 = 24 J.'),
      n('Um capacitor de 10 pF no ar é preenchido com um dielétrico de ε_r = 3. Quanto passa a valer?', 'F', 3e-11, 'C = 3 · 10 = 30 pF.'),
      n('O fluxo em cada uma das 10 espiras varia 0,3 Wb por segundo. Que tensão aparece?', 'V', 3, 'V = N · [dΦ//dt] = 10 · 0,3 = 3 V.')],
    mediano: [
      n('Duas cargas de +2 nC estão a 20 cm uma da outra. Qual é o potencial no ponto médio?', 'V', 2 * K * 2e-9 / 0.1, 'Cada uma dá 9 · 10^9 · [2 · 10^{−9}//0,1] = 179,8 V. Somam 359,5 V. O campo ali é zero, mas o potencial não.'),
      n('Que energia por metro cúbico, em joules, guarda um campo de 1 T no ar?', '', 1 / (2 * MU0), 'w = [B^2//2µ_0] = [1//2,513 · 10^{−6}] = 397 900.'),
      n('Qual é o campo, em teslas, no centro de uma espira de 5 cm de raio com 2 A?', '', MU0 * 2 / 0.1, 'B = [µ_0 · I//2R] = [4π · 10^{−7} · 2//0,1] = 25,1 µT.', calc('bobina', 'Espira única: leia o campo no centro.', { tipo: 'espira', i: 2, n: 1, a: 0.05, z: 0 }))],
    dificil: [
      n('Uma esfera de 10 cm de raio tem 1 µC por metro cúbico, espalhado por igual. Qual é o campo a 5 cm do centro, em V/m?', '', 1e-6 * 0.05 / (3 * E0), 'Por Gauss, só conta a carga de dentro: E = [ρ · r//3ε_0] = [10^{−6} · 0,05//2,656 · 10^{−11}] = 1882 V/m.'),
      n('Um cabo coaxial tem raios na razão de 3,5. Qual é a indutância por metro?', 'H', 2e-7 * Math.log(3.5), 'L = [µ_0//2π] · ln 3,5 = 2 · 10^{−7} · 1,253 = 0,251 µH.'),
      n('Um elétron entra a 10⁷ m/s num campo perpendicular de 1 mT. Qual é o raio da órbita, em metros? m = 9,11 · 10⁻³¹ kg e q = 1,60 · 10⁻¹⁹ C.', '', 9.11e-31 * 1e7 / (1.6e-19 * 1e-3), 'q·v·B = [m·v^2//r], então r = [m·v//q·B] = [9,11 · 10^{−24}//1,6 · 10^{−22}] = 0,0569.')],
    desafio: [
      n('Uma carga de 1 nC está a 10 cm de um plano condutor grande e aterrado. Com que força, em newtons, ele a atrai?', '', K * 1e-18 / 0.04, 'O plano equivale a uma carga imagem de −1 nC, 10 cm atrás dele: F = 9 · 10^9 · [10^{−18}//0,2^2] = 2,25 · 10^{−7} N, ou 0,225 µN.'),
      n('Um anel plano de 1 mm de espessura e σ = 10⁶ S/m leva corrente do raio interno, 1 cm, ao externo, 10 cm. Qual é a resistência?', 'Ω', Math.log(10) / (2 * PI * 1000), 'Some anéis finos em série: R = ∫ [dr//σ · 2π·r · e] = [ln 10//2π · 1000] = 366 µΩ.'),
      n('Quanta energia, em joules, se gasta para trazer três cargas de 1 µC até os vértices de um triângulo de 10 cm de lado?', '', 3 * K * 1e-12 / 0.1, 'São três pares: 3 · 9 · 10^9 · [10^{−12}//0,1] = 0,270 J.', 'Uma por vez: a primeira é de graça, a segunda custa 0,0899 J e a terceira, o dobro disso. Total de 0,270 J.')],
  },
  ELE15944: {
    iniciante: [
      n('Que frequência tem 10 cm de comprimento de onda no ar?', 'Hz', LUZ / 0.1, 'f = [3 · 10^8//0,1] = 3 GHz.'),
      n('Uma linha de 50 Ω termina em 75 Ω. Quanto vale o coeficiente de reflexão?', '', 0.2, 'Γ = [75 − 50//75 + 50] = 0,2.'),
      n('Uma onda plana no ar tem 37,7 V/m de campo elétrico. Quanto vale o campo magnético, em A/m?', '', 37.7 / (MU0 * LUZ), 'H = [E//377] = [37,7//377] = 0,1 A/m.')],
    mediano: [
      n('Qual é o comprimento, em metros, de um dipolo de meia onda para 300 MHz, sem o encurtamento?', '', LUZ / 3e8 / 2, 'λ = 1 metro, então meia onda são 0,5 metro. Na prática corta-se uns 5 % mais curto.'),
      n('Qual é o fator de velocidade de um cabo com dielétrico de ε_r = 2,25?', '', 2 / 3, 'v/c = [1//√2,25] = 0,667.'),
      n('Um raio entra do ar em vidro de n = 1,5 a 30° da normal. Qual é o ângulo dentro do vidro?', '°', Math.asin(1 / 3) * 180 / PI, 'sen θ = [sen 30°//1,5] = 0,333, então θ = 19,5°.', calc('fronteira', 'Leia o ângulo transmitido.', { e1: 1, e2: 2.25, ang: 30 }))],
    dificil: [
      n('Uma linha de 50 Ω termina em 100 Ω. Que porcentagem da potência incidente chega à carga?', '%', 800 / 9, 'Γ = [1//3], e volta [1//9] da potência. Entram 1 − 0,111 = 88,9 %.', calc('smith', 'Leia a potência entregue e a perda de retorno.', { r: 100, x: 0 })),
      n('Uma linha de 50 Ω com um quarto de onda termina em 25 Ω. Que impedância se vê na entrada?', 'Ω', 100, 'Z = [50^2//25] = 100 Ω.'),
      n('Qual é a profundidade de penetração no cobre em 1 GHz, em µm? Use σ = 5,8 · 10⁷ S/m.', '', 1e6 / Math.sqrt(PI * 1e9 * MU0 * 5.8e7), 'δ = [1//√(π·f·µ_0·σ)] = 2,09 · 10^{−6} de metro, ou 2,09 micrometros.', 'Em 60 Hz são 8,53 mm. A profundidade cai com √f: 8530 / √([10^9//60]) = 2,09 micrometros.')],
    desafio: [
      n('Um toco de linha de 50 Ω em curto tem um oitavo de comprimento de onda. Qual é a reatância na entrada?', 'Ω', 50, 'X = Z_0 · tg(βl) = 50 · tg 45° = 50 Ω, indutiva. É assim que se fazem indutores em micro-ondas.'),
      n('Numa fibra multimodo de índices 1,48 e 1,46, qual é o atraso, em ns por km, entre o raio mais inclinado e o do eixo?', '', 1e12 * 1.48 / LUZ * (1.48 / 1.46 - 1), 'Δt = [n_1 · L//c] · ([n_1//n_2] − 1) = 4,937 µs · 0,0137 = 67,6, em ns por km. Isso limita a taxa a poucos Mbit/s em 1 km.'),
      n('Entre dois polarizadores cruzados põe-se um terceiro a 45°. Que porcentagem da luz já polarizada que sai do primeiro atravessa os outros dois?', '%', 25, 'Lei de Malus: cos² 45° = 0,5 em cada um dos dois: 0,5 · 0,5 = 25 %. Sem o do meio, não passaria nada.')],
  },
  ELE15945: {
    iniciante: [
      n('Três leituras deram 9,8, 10,1 e 10,4 V. Qual é a média?', 'V', 10.1, '[9,8 + 10,1 + 10,4//3] = 10,1 V.'),
      n('Uma bobina ligada em 12 V contínuos puxa 0,5 A. Qual é a resistência do fio?', 'Ω', 24, 'R = [12//0,5] = 24 Ω.'),
      n('Um ciclo dura 20 µs na tela. Qual é a frequência?', 'Hz', 50000, 'f = [1//20 · 10^{−6}] = 50 kHz.')],
    mediano: [
      n('Um capacitor de placas mede 45 pF com ar e 99 pF com uma folha de plástico. Qual é a permissividade relativa?', '', 2.2, 'ε_r = [99//45] = 2,2, perto da do polietileno.'),
      n('Um par de Helmholtz tem 100 espiras em cada bobina, 10 cm de raio e 1 A. Qual é o campo no centro, em mT?', '', 1000 * 0.8 ** 1.5 * MU0 * 100 / 0.1, 'B = 0,7155 · [µ_0 · N · I//R] = 0,7155 · 1,257 = 0,899 mT.', calc('bobina', 'Leia o campo no centro e veja como ele fica plano entre as bobinas.', { tipo: 'helm', n: 100, a: 0.1, i: 1, z: 0 })),
      n('Um transformador de bancada tem 500 e 100 espiras. Com 10 V no primário, quanto sai?', 'V', 2, 'V = 10 · [100//500] = 2 V.')],
    dificil: [
      n('Uma bobina tem 60 Ω de resistência e 100 Ω de impedância em 1 kHz. Qual é a indutância?', 'H', 80 / (2000 * PI), 'X = √(100^2 − 60^2) = 80 Ω. L = [80//2π · 1000] = 12,7 mH.', da('ELE15945', 'inducao-lab', 'O resistor de 60 Ω faz o papel do fio. Compare os dois canais em 1 kHz.', { 'gerador1.f': 1000, 'indutor1.l': 0.01273, 'resistor1.r': 60 })),
      n('Um pedaço de 5 metros de cabo, aberto na ponta, curto-circuita a entrada em 9,9 MHz. Qual é o fator de velocidade?', '', 20 * 9.9e6 / LUZ, 'Ali o cabo tem um quarto de onda: λ = 20 metros no cabo. v = 20 · 9,9 · 10^6 = 1,98 · 10^8, ou 0,66 da luz.'),
      n('A oscilação de um RLC em série com 10 mH cai a 36,8 % em 2 ms. Qual é a resistência total?', 'Ω', 10, 'A envoltória é e^{−R·t/2L}: τ = [2L//R] = 2 ms. R = [0,02//0,002] = 10 Ω.')],
    desafio: [
      n('Três medidas deram 9, 10 e 11. Qual é o desvio padrão da amostra (divide por n − 1)?', '', 1, 'A média é 10 e os desvios são −1, 0 e 1. s = √([1 + 0 + 1//2]) = 1.'),
      n('Um fluxímetro usa uma bobina de 50 espiras e um integrador de R·C = 0,1 s. Tirada do campo, a saída marca 0,25 V. Quanto fluxo havia, em webers?', '', 5e-4, 'V = [N · ΔΦ//R·C], então ΔΦ = [0,25 · 0,1//50] = 0,0005 Wb.'),
      n('Pontos medidos (x; y): (1; 2,1), (2; 3,9) e (3; 6,0). Qual é a inclinação da reta de mínimos quadrados?', '', 1.95, 'As médias são 2 e 4. a = [(−1) · (−1,9) + 0 + 1 · 2//1 + 0 + 1] = [3,9//2] = 1,95.')],
  },
  ELE15952: {
    iniciante: [
      n('Um sinal de 10 dBm passa por um ganho de 20 dB e uma perda de 5 dB. Quanto sai, em dBm?', '', 25, '10 + 20 − 5 = 25 dBm.'),
      n('Qual é a menor taxa de amostragem para um áudio de até 20 kHz?', 'Hz', 40000, 'O dobro da maior frequência: 40 kHz. O CD usa 44,1 kHz para sobrar espaço ao filtro.'),
      n('Quantos bits leva cada símbolo da 16-QAM?', '', 4, '2^4 = 16, então 4 bits.')],
    mediano: [
      n('Uma portadora de 50 W é modulada em AM com m = 1. Qual é a potência total?', 'W', 75, 'P = 50 · (1 + [1//2]) = 75 W. A mensagem fica com um terço.'),
      n('Um tom de 10 kHz desvia a portadora FM em 50 kHz. Qual é o índice de modulação?', '', 5, 'β = [50//10] = 5.'),
      n('Qual é a relação sinal-ruído de quantização de um seno pleno com 8 bits, em dB?', 'dB', 10 * Math.log10(1.5 * 4 ** 8), '6,02 · 8 + 1,76 = 49,9 dB.')],
    dificil: [
      n('Um receptor de 100 MHz usa FI de 10,7 MHz, com oscilador acima. Que frequência imagem ele também recebe?', 'Hz', 121.4e6, 'O oscilador fica em 110,7 MHz. A imagem está do outro lado: 110,7 + 10,7 = 121,4 MHz.'),
      n('Chegam −80 dBm num receptor de 200 kHz com figura de ruído de 5 dB. Qual é a relação sinal-ruído, em dB?', 'dB', 36, 'Ruído: −174 + 10 · log(200 000) + 5 = −174 + 53 + 5 = −116 dBm. S/N = −80 + 116 = 36 dB.'),
      n('Quantos Mbit/s a 16-QAM passa em 5 MHz com α = 0,25?', '', 16, 'Símbolos: [5//1,25] = 4 milhões por segundo. Vezes 4 bits: 16 Mbit/s.', calc('digital', 'Confira que essa taxa ocupa 5 MHz.', { tipo: 'q16', rb: 16e6, ro: 0.25 }))],
    desafio: [
      n('A taxa de erro de bit é 10⁻⁴. Que porcentagem dos pacotes de 1000 bits chega sem erro nenhum?', '%', 100 * (1 - 1e-4) ** 1000, 'Todos os bits precisam acertar: 0,9999^{1000} = 0,905, ou 90,5 %.', 'Para erros raros vale e^{−N·p} = e^{−0,1} = 0,905, ou 90,5 %.'),
      n('Uma fonte emite quatro símbolos com probabilidades 0,5, 0,25, 0,125 e 0,125. Qual é a entropia, em bits por símbolo?', '', 1.75, 'H = 0,5 · 1 + 0,25 · 2 + 0,125 · 3 + 0,125 · 3 = 1,75 bit.', 'Um código de Huffman usa 1, 2, 3 e 3 bits. O tamanho médio é 1,75, e aqui ele atinge a entropia.'),
      n('O oscilador local de um receptor DSB coerente tem 60° de erro de fase. Quantos dB cai o sinal recuperado?', 'dB', 20 * Math.log10(2), 'A saída vai com cos 60° = 0,5: 20 · log 2 = 6,02 dB. Com 90°, sumiria por completo.')],
  },
  ELE15958: {
    iniciante: [
      n('Quanto tempo leva 1 GB (10⁹ bytes) a 100 Mbit/s?', 's', 80, '[8 · 10^9//10^8] = 80 s.'),
      n('Um quadro E1 tem 32 canais de 8 bits, 8000 vezes por segundo. Qual é a taxa, em bit/s?', '', 2048000, '32 · 8 · 8000 = 2 048 000 bit/s.'),
      n('Quantos equipamentos cabem numa rede /24?', '', 254, '2^8 = 256, menos o endereço da rede e o de difusão: 254.')],
    mediano: [
      n('Cem assinantes fazem 3 chamadas de 2 minutos por hora cada um. Qual é o tráfego, em erlangs?', '', 10, 'Cada um ocupa [3 · 2//60] = 0,1 erlang. Cem ocupam 10.', calc('trafego', '300 chamadas por hora de 2 minutos.', { mod: 'b', c: 300, t: 2, n: 15 })),
      n('Cada quadro Ethernet cheio ocupa 1538 bytes no cabo e leva 1460 de dados TCP. Qual é a eficiência, em %?', '%', 146000 / 1538, '[1460//1538] = 94,9 %. Um enlace de 1 Gbit/s rende no máximo 949 Mbit/s.'),
      n('Uma fibra de 40 km perde 0,2 dB por km, mais 2 dB em emendas. Qual é a perda total?', 'dB', 10, '40 · 0,2 + 2 = 10 dB.')],
    dificil: [
      n('Um protocolo para e espera a confirmação de cada quadro. O quadro leva 1 ms e a ida e volta, 20 ms. Que porcentagem do enlace é usada?', '%', 100 / 21, '[1//1 + 20] = 4,76 %. Por isso existem as janelas deslizantes.'),
      n('Uma fila M/M/1 tem 80 % de ocupação. Quantos pacotes há nela em média, contando o que está saindo?', '', 4, 'N = [ρ//1 − ρ] = [0,8//0,2] = 4. Com 90 % seriam 9.'),
      n('São 20 MHz de banda, canais de 200 kHz e clusters de 4 células. Quantos canais tem cada célula?', '', 25, '[20 000//200] = 100 canais, divididos por 4: 25.')],
    desafio: [
      n('Dois enlaces independentes têm 99 % de disponibilidade cada, e basta um funcionar. Qual é a disponibilidade do conjunto, em %?', '%', 99.99, 'Só cai quando os dois caem: 0,01 · 0,01 = 0,0001. Fica 99,99 %.'),
      n('Qual é o período, em segundos, de um satélite a 550 km de altura? Raio da Terra 6378 km e µ = 398600 km³/s².', 's', 2 * PI * Math.sqrt(6928 ** 3 / 398600), 'T = 2π·√([6928^3//398600]) = 5739 s, uns 96 minutos.'),
      n('Que número mínimo de canais atende 5 erlangs com bloqueio de até 1 %, por Erlang B?', '', 11, 'Subindo a conta canal por canal, B(10) = 1,84 % e B(11) = 0,83 %. São 11 canais.', calc('trafego', '100 chamadas por hora de 3 minutos são 5 erlangs.', { mod: 'b', c: 100, t: 3, n: 11, meta: 1 }))],
  },
  ELE15957: {
    iniciante: [
      n('Um transmissor de 4 a 20 mA mostra 12 mA. Em quantos % da faixa está a medida?', '%', 50, '[12 − 4//16] = 50 %.'),
      n('Um encoder tem 100 pulsos por volta. Quantos graus vale um pulso?', '°', 3.6, '[360//100] = 3,6°.'),
      n('Um aumento de 20 % na válvula sobe a temperatura em 40 °C. Qual é o ganho, em °C por %?', '', 2, 'K = [40//20] = 2.')],
    mediano: [
      n('Um sinal de 20 mA passa por 250 Ω. Que tensão o conversor lê?', 'V', 5, 'V = 0,020 · 250 = 5 V. Com 4 mA lê 1 V, e fio partido dá 0 V, fácil de reconhecer.'),
      n('Um motor só começa a girar com analogWrite(30). De quantos % é a zona morta?', '%', 100 * 30 / 255, '[30//255] = 11,8 %.'),
      n('Um controlador amostra a 100 Hz. Acima de que frequência o filtro de entrada precisa cortar?', 'Hz', 50, 'Metade da amostragem: 50 Hz. Na prática corta-se bem antes.')],
    dificil: [
      n('Planta com K = 2, τ = 5 s e tempo morto de 1 s. Qual é o K_p de um PI por IMC com λ = 2 s?', '', 5 / 6, 'K_p = [τ//K · (λ + θ)] = [5//2 · 3] = 0,833, com T_i = 5 s.'),
      n('Planta com K = 2, τ = 10 s e θ = 1 s. Qual é o K_p do PID de Ziegler-Nichols pela curva de reação?', '', 6, 'K_p = 1,2 · [τ//K · θ] = 1,2 · [10//2] = 6.'),
      n('Um encoder de 360 pulsos, contado em ×4, dá 72 contagens em 10 ms. Quantos rpm?', '', 300, 'Uma volta tem 1440 contagens. [72//1440] = 0,05 volta em 10 ms, ou 5 por segundo: 300 rpm.')],
    desafio: [
      n('Num controlador em ponto fixo Q15, que inteiro representa 0,7071?', '', 23170, '0,7071 · 2^{15} = 0,7071 · 32 768 = 23 170.'),
      n('Um termostato tem 4 °C de histerese. O forno sobe 2 °C por minuto ligado e desce 1 °C por minuto desligado. Qual é o período do ciclo?', 's', 360, 'Sobe em [4//2] = 2 minutos e desce em [4//1] = 4 minutos. São 6 minutos, ou 360 s.'),
      n('Um atuador anda no máximo 10 V/s. Até que frequência ele segue um seno de 2 V de pico?', 'Hz', 10 / (4 * PI), 'A inclinação máxima é 2π·f·A: f = [10//2π · 2] = 0,796 Hz. Acima disso o seno vira triângulo e atrasa.')],
  },
};
