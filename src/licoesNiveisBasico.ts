// Exercícios por nível das disciplinas básicas. Conferência em teste/basico.ts, na mesma ordem.
import { n, type PorNivel } from './licoesTreino.ts';

const PI = Math.PI, G = 9.8, FAR = 96485;

export const BASICO: Record<string, PorNivel> = {
  ELE15923: {
    iniciante: [
      n('Quantos miliampères são 0,035 A?', '', 35, '0,035 · 1000 = 35.'),
      n('Um produto precisa funcionar 8 horas e gasta 150 mA. Qual é a menor bateria, em mAh?', '', 1200, '150 · 8 = 1200. Na prática escolhe-se uns 20 % a mais.')],
    mediano: [
      n('Uma equipe de 4 pessoas faz um trabalho de 60 horas, cada uma com 5 horas por semana. Em quantas semanas termina?', '', 3, 'São 4 · 5 = 20 horas por semana. [60//20] = 3.'),
      n('Uma peça custa R$ 12 e a caixa, R$ 8. A placa tem 3 peças dessas e cabe numa caixa. Com 10 % de reserva, quanto custa cada unidade, em reais?', '', 48.4, '(3 · 12 + 8) · 1,1 = 44 · 1,1 = 48,40.')],
    dificil: [
      n('Uma tarefa tem estimativas de 4 dias (otimista), 6 (provável) e 14 (pessimista). Qual é a duração esperada pela fórmula PERT, [o + 4m + p//6]?', '', 7, '[4 + 24 + 14//6] = 7. A cauda pessimista puxa a média para cima.'),
      n('Um produto tem 50 peças, cada uma com 0,1 % de chance de vir com defeito. Quantos % dos produtos saem sem nenhum defeito?', '%', 100 * 0.999 ** 50, '0,999^{50} = 0,951, ou 95,1 %.')],
    desafio: [
      n('A nota A é 6 em custo e 9 em qualidade; a nota B é 8 e 6. Os dois pesos somam 1. Que peso do custo empata as duas?', '', 0.6, '6p + 9 · (1 − p) = 8p + 6 · (1 − p). Daí 3 · (1 − p) = 2p e p = 0,6. Acima disso, B vence.'),
      n('Estime: uma cidade de 400 mil pessoas tem 3 por casa, e cada casa gasta em média 250 W. Qual é a potência média das casas, em MW?', '', 100 / 3, '[400 000//3] = 133 mil casas. Vezes 250 W: 33,3, em MW.')],
  },
  ELE15929: {
    iniciante: [
      n('Uma mesa de 1,5 metro é desenhada em 1:20. Quantos milímetros tem no papel?', '', 75, '[1500//20] = 75.'),
      n('Quantos vértices um cubo tem para ser projetado?', '', 8, 'São 4 embaixo e 4 em cima: 8.')],
    mediano: [
      n('Um componente de 5 mm aparece com 20 mm no desenho. A ampliação é de quantas vezes?', '', 4, '[20//5] = 4: escala 4:1.'),
      n('Na cavaleira a 45° com redução à metade, uma aresta de profundidade de 60 mm avança quantos milímetros na horizontal do papel?', '', 30 * Math.SQRT1_2, 'Desenha-se com 30 mm, a 45°: 30 · cos 45° = 21,2.')],
    dificil: [
      n('Uma trilha de 0,3 mm leva 1 A com 0,49 Ω por metro a cada milímetro de largura (cobre de 35 µm). Que potência ela dissipa em 5 cm?', 'W', 0.49 / 0.3 * 0.05, 'R = [0,49 · 0,05//0,3] = 81,7 mΩ. Com 1 A: 81,7 mW.'),
      n('No papel isométrico sem redução, o ponto (50, 50, 0) cai a quantos milímetros abaixo da origem?', '', 50, 'v = z − (x + y) · sen 30° = −50: fica 50 abaixo, na mesma vertical.')],
    desafio: [
      n('Um cubo de aresta 1 é visto pela diagonal, na isométrica verdadeira. Qual é a área do hexágono que ele forma?', '', Math.sqrt(3), 'A área projetada soma cada face visível vezes o cosseno do ângulo: 3 · [1//√3] = √3 = 1,73.', 'O contorno é um hexágono regular de lado 0,816. A área é [3√3//2] · 0,667 = 1,73.'),
      n('Dois postes iguais estão a 5 e a 20 metros do observador. Quantas vezes o mais longe aparece menor numa perspectiva cônica?', '', 4, 'O tamanho no quadro é inverso à distância: [20//5] = 4.')],
  },
  INF15927: {
    iniciante: [
      n('Quanto vale, em inteiros, 17 / 4?', '', 4, 'A parte decimal é descartada: 4,25 vira 4.'),
      n('Quanto vale 2 + 3 * 4 numa linguagem de programação?', '', 14, 'A multiplicação vem antes: 2 + 12 = 14.')],
    mediano: [
      n('Dois for estão um dentro do outro, com 6 voltas o de fora e 5 o de dentro. Quantas vezes o corpo roda?', '', 30, '6 · 5 = 30.'),
      n('Um laço começa com x = 100 e divide x por 2, em inteiros, enquanto x for maior que 0. Quantas voltas dá?', '', 7, '100, 50, 25, 12, 6, 3, 1 e então 0: são 7 divisões.')],
    dificil: [
      n('A busca binária procura num vetor ordenado de 1000 posições. Quantas comparações bastam no pior caso?', '', 10, 'Cada comparação corta o vetor pela metade, e 2^{10} = 1024: bastam 10.'),
      n('Uma função recursiva devolve n vezes ela mesma de n − 1, e devolve 1 quando n é 0. Quanto dá para n = 6?', '', 720, 'É o fatorial: 6 · 5 · 4 · 3 · 2 · 1 = 720. No int do Uno, 8 já não cabe.')],
    desafio: [
      n('Quantos números de 1 a 100 são múltiplos de 3 ou de 5?', '', 47, 'São 33 múltiplos de 3 e 20 de 5. Os 6 múltiplos de 15 foram contados duas vezes: 33 + 20 − 6 = 47.', 'Num laço: conte quando i % 3 ou i % 5 for zero. O resto de 100 por 15 sobra com 90 a 100, e a contagem dá 47.'),
      n('A função F devolve F(n − 1) + F(n − 2), com F(0) = 0 e F(1) = 1. Quantas chamadas de F acontecem para calcular F(5), contando a primeira?', '', 15, 'As chamadas seguem C(n) = 1 + C(n − 1) + C(n − 2), com C(0) = C(1) = 1: 3, 5, 9 e 15. Cresce depressa: guarde os resultados.')],
  },
  INF15933: {
    iniciante: [
      n('Criam-se 4 objetos de uma classe com um atributo static. Quantas cópias desse atributo existem?', '', 1, 'O static é da classe: existe 1 só.'),
      n('Um objeto Ponto guarda x e y do tipo float, de 4 bytes. Quantos bytes ele ocupa, sem métodos virtuais?', '', 8, '4 + 4 = 8. Os métodos não ocupam espaço no objeto.')],
    mediano: [
      n('A classe B herda de A. A tem 2 atributos int e B acrescenta 1. No Uno, com 2 bytes por int, quantos bytes tem um objeto de B?', '', 6, 'B carrega tudo o que é de A: 3 · 2 = 6.'),
      n('O construtor soma 1 num contador static e o destrutor tira 1. Criam-se 5 objetos e 2 deixam de existir. Quanto vale o contador?', '', 3, '5 − 2 = 3 objetos vivos.')],
    dificil: [
      n('Uma pilha recebe 1, 2 e 3, nessa ordem. Tira-se um, entra o 4 e tiram-se dois. Quanto vale o último retirado?', '', 2, 'Sai o 3; entra o 4; saem 4 e 2. O último é o 2.'),
      n('Um vetor de ponteiros para Forma tem um quadrado de lado 2 e um retângulo de 3 por 4. O laço soma o método virtual area. Quanto dá?', '', 16, 'Cada objeto usa a própria conta: 4 + 12 = 16.')],
    desafio: [
      n('Uma lista dobra de tamanho quando enche, começando com 1 posição, e copia tudo a cada vez. Quantas cópias acontecem até caberem 16 elementos?', '', 15, 'Copia 1, depois 2, 4 e 8: soma 15. São menos de 1 cópia por elemento, e por isso dobrar vale a pena.'),
      n('Uma tabela de espalhamento de 7 posições guarda a chave k na posição k % 7 e, se ocupada, na seguinte. Entram 10, 17 e 24. Em que posição fica o 24?', '', 5, 'As três dão resto 3. O 10 fica na 3, o 17 na 4 e o 24 na 5.')],
  },
  INF15939: {
    iniciante: [
      n('Por interpolação linear, quanto vale y em x = 3, sabendo que y(2) = 10 e y(6) = 30?', '', 15, '10 + [1//4] · 20 = 15.'),
      n('Um valor exato de 2,50 foi calculado como 2,45. Qual é o erro relativo?', '%', 2, '[0,05//2,50] = 0,02, ou 2 %.')],
    mediano: [
      n('Use Simpson com 2 intervalos para integrar x^2 de 0 a 2. Quanto dá?', '', 8 / 3, '[1//3] · (0 + 4 · 1 + 4) = 2,667. É exato, porque Simpson acerta até o grau 3.'),
      n('Um passo de Newton para x^3 = 10, partindo de x = 2. Aonde ele chega?', '', 2 + 2 / 12, 'f = 8 − 10 = −2 e f\' = 3 · 4 = 12. x = 2 + [2//12] = 2,167.')],
    dificil: [
      n('O método de Runge-Kutta de ordem 4 errou 0,016 com passo h. Qual é o erro esperado com h/2?', '', 0.001, 'O erro cai 2^4 = 16 vezes: 0,001.'),
      n('Resolva por Gauss: x + y + z = 6, 2x − y + z = 3 e x + 2y − z = 2. Quanto vale z?', '', 3, 'Tirando a primeira das outras: −3y − z = −9 e y − 2z = −4. Daí y = 2, z = 3 e x = 1.')],
    desafio: [
      n('Dois passos do método das secantes para x^2 = 3, com pontos iniciais 1 e 2. Quanto dá o segundo valor novo?', '', 19 / 11, 'O primeiro é 2 − 1 · [1//4 − 1] = 1,6667. O segundo sai de 2 e 1,6667: 1,727. O exato é 1,732.', 'Para x^2 = 3, a secante entre a e b dá [a · b + 3//a + b]. Com 1 e 2 dá 1,6667, e com 2 e 1,6667, 1,727.'),
      n('A soma de 1/k^2 até k = 10 erra perto de 0,1 em relação ao valor infinito. Quantos termos deixam o erro perto de 0,001?', '', 1000, 'O que falta é quase a integral de N ao infinito, 1/N. Para 0,001, N = 1000.')],
  },
  MAT15925: {
    iniciante: [
      n('Qual é a derivada de x^4 em x = 2?', '', 32, '4 · x^3 = 4 · 8 = 32.'),
      n('Quanto vale a integral de 3x^2, de 1 a 2?', '', 7, 'A primitiva é x^3: 8 − 1 = 7.')],
    mediano: [
      n('Qual é a inclinação da curva y = e^{2x} em x = 0?', '', 2, 'Pela regra da cadeia, y\' = 2 · e^{2x}, que em zero dá 2.'),
      n('Qual é a área entre y = x e y = x^2, de 0 a 1?', '', 1 / 6, '[1//2] − [1//3] = 0,167.')],
    dificil: [
      n('Quanto vale a integral de x · e^{−x}, de 0 a infinito?', '', 1, 'Por partes: −(x + 1) · e^{−x}. No infinito dá 0 e em 0 dá −1: a integral é 1.'),
      n('Uma escada de 5 metros escorrega numa parede. O pé está a 3 metros e se afasta a 1 metro por segundo. Com que rapidez o topo desce, em m/s?', '', 0.75, 'x^2 + y^2 = 25, com y = 4. Derivando: x · x\' + y · y\' = 0, e y\' = −[3 · 1//4] = −0,75. Desce a 0,75.')],
    desafio: [
      n('Uma lata cilíndrica fechada deve ter o menor gasto de chapa para um volume dado. Quantas vezes a altura é o raio?', '', 2, 'Área = 2π·r^2 + [2V//r]. A derivada zera em V = 2π·r^3, e como V = π·r^2 · h, h = 2r: 2 vezes.'),
      n('Quanto vale o limite de (1 + [2//n])^n quando n vai ao infinito?', '', Math.exp(2), 'O logaritmo é n · ln(1 + [2//n]), que tende a 2. O limite é e^2 = 7,39.', 'São juros de 200 % compostos em n partes. No limite, juros contínuos: e^2 = 7,389.')],
  },
  MAT15931: {
    iniciante: [
      n('Qual é o módulo do vetor (2, 3, 6)?', '', 7, '√(4 + 9 + 36) = 7.'),
      n('Quanto vale o produto escalar de (1, 2, 3) e (4, −5, 2)?', '', 0, '4 − 10 + 6 = 0: são perpendiculares.')],
    mediano: [
      n('Qual é a área do triângulo com vértices (0, 0), (4, 0) e (1, 3)?', '', 6, 'Metade do produto vetorial dos lados: [4 · 3 − 0 · 1//2] = 6.'),
      n('O círculo x^2 + y^2 − 6x + 4y = 12 tem que raio?', '', 5, 'Completando quadrados: (x − 3)^2 + (y + 2)^2 = 12 + 9 + 4 = 25. O raio é 5.')],
    dificil: [
      n('Qual é a distância do ponto (3, 4, 0) à reta que passa pela origem na direção (0, 0, 1)?', '', 5, 'A reta é o eixo z. Sobra a parte horizontal: √(9 + 16) = 5.'),
      n('Um ponto anda em (3 · cos 2t, 3 · sen 2t). Qual é o módulo da aceleração?', '', 12, 'r · ω^2 = 3 · 4 = 12, sempre para o centro.', 'Derive duas vezes: (−12 · cos 2t, −12 · sen 2t), com módulo 12.')],
    desafio: [
      n('Qual é a distância entre as retas (t, 0, 0) e (0, s, 3)? Elas não se cruzam.', '', 3, 'O vetor comum às duas normais é (0, 0, 1). A diferença entre um ponto de cada, (0, 0, 3), projetada nele dá 3.'),
      n('Qual é o raio de curvatura da parábola y = x^2 no vértice?', '', 0.5, 'κ = [|y\'\'|//(1 + y\'^2)^{3/2}] = 2 em x = 0. O raio é [1//2] = 0,5.', 'O círculo que melhor encosta tem foco à metade do raio. O foco da parábola fica a 0,25, então R = 0,5.')],
  },
  MAT15932: {
    iniciante: [
      n('Qual é o determinante da matriz com linhas (3, 1) e (2, 4)?', '', 10, '3 · 4 − 1 · 2 = 10.'),
      n('Multiplica-se uma matriz 2 × 3 por uma 3 × 5. Quantos elementos tem o resultado?', '', 10, 'O resultado é 2 × 5: 10 elementos.')],
    mediano: [
      n('Para que valor de k as equações 2x + 3y = 1 e 4x + ky = 5 não têm solução única?', '', 6, 'O determinante 2k − 12 zera em k = 6: as retas ficam paralelas.'),
      n('Numa rotação do plano por 90°, para que valor de x vai o ponto (3, 5)?', '', -5, 'A rotação leva (x, y) a (−y, x): x = −5.')],
    dificil: [
      n('A tem autovalores 2 e 3. Qual é o determinante de A^3?', '', 216, 'O determinante de A é 6, e o do cubo, 6^3 = 216.'),
      n('Qual é a dimensão do espaço das soluções de x + y + z + w = 0?', '', 3, 'São 4 incógnitas e 1 equação independente: 4 − 1 = 3.')],
    desafio: [
      n('A matriz com linhas (0,9; 0,2) e (0,1; 0,8) leva a fração de clientes de duas operadoras de um mês ao outro. Que fração a primeira tem no longo prazo?', '', 2 / 3, 'No equilíbrio, x = 0,9x + 0,2 · (1 − x), então 0,3x = 0,2 e x = 0,667.', 'É o autovetor do autovalor 1: (2, 1). Dividindo pela soma, [2//3] = 0,667.'),
      n('Uma matriz simétrica tem linhas (2, 1) e (1, 2). Qual é o maior valor de x^T · A · x para vetores de módulo 1?', '', 3, 'É o maior autovalor: λ = 2 ± 1, ou seja, 3, na direção (1, 1).')],
  },
  STA15932: {
    iniciante: [
      n('Qual é a probabilidade de sair soma 7 em dois dados?', '', 1 / 6, 'São 6 pares em 36: 0,167.'),
      n('Uma variável vale 0, 1 ou 2, com probabilidades 0,5, 0,3 e 0,2. Qual é a média?', '', 0.7, '0,3 · 1 + 0,2 · 2 = 0,7.')],
    mediano: [
      n('Três geradores independentes falham com probabilidade 0,1 cada. Qual é a de ao menos um funcionar?', '', 0.999, 'Só falha tudo com 0,1^3 = 0,001. Sobra 0,999.'),
      n('Uma lâmpada tem vida exponencial com média de 1000 horas. Quantos % passam de 1000 horas?', '%', 100 / Math.E, 'e^{−1} = 0,368, ou 36,8 %, e não metade.')],
    dificil: [
      n('Resistores têm média de 100 Ω e desvio de 2 Ω, em distribuição normal. Quantos % caem fora de 95 a 105 Ω? Use P(|z| > 2,5) = 0,0124.', '%', 1.24, '[5//2] = 2,5 desvios para cada lado. Da tabela, 0,0124: 1,24 %.'),
      n('Quantas medidas deixam o intervalo de 95 % com ±1 mV, se o desvio de cada uma é 8 mV? Arredonde para cima.', '', 246, 'n = (1,96 · 8)^2 = 245,9, ou seja, 246.')],
    desafio: [
      n('Numa sala com 23 pessoas, qual é a probabilidade de duas fazerem aniversário no mesmo dia?', '', 0.5073, 'Todas diferentes: [365 · 364 · … · 343//365^{23}] = 0,493. O complemento é 0,507.'),
      n('Dois resistores de 100 Ω com desvio de 2 Ω cada são ligados em série. Qual é o desvio do conjunto?', 'Ω', 2 * Math.SQRT2, 'As variâncias se somam: √(4 + 4) = 2,83 Ω. O erro relativo cai de 2 % para 1,41 %.')],
  },
  MAT15936: {
    iniciante: [
      n('Qual é a derivada parcial de x^2 · y^3 em relação a y, no ponto (2, 1)?', '', 12, '3 · x^2 · y^2 = 3 · 4 · 1 = 12.'),
      n('Quanto vale a integral dupla de 5 numa região de área 3?', '', 15, '5 · 3 = 15.')],
    mediano: [
      n('Com que taxa f = x^2 + y^2 cresce no ponto (3, 4), na direção em que cresce mais?', '', 10, 'O gradiente é (6, 8), com módulo 10.'),
      n('Qual é o divergente do campo (x^2, x · y, 3z) no ponto (1, 2, 0)?', '', 6, '2x + x + 3 = 2 + 1 + 3 = 6.')],
    dificil: [
      n('Qual é o maior valor de x · y com x + 2y = 8?', '', 8, 'Lagrange: y = λ e x = 2λ, então x = 2y. Daí 4y = 8, y = 2, x = 4 e o produto é 8.', 'Substitua x = 8 − 2y: 8y − 2y^2, com máximo em y = 2, que dá 8.'),
      n('Um disco de raio 2 tem densidade igual à distância ao centro. Qual é a massa?', '', 16 * PI / 3, 'M = 2π · ∫ r · r dr de 0 a 2 = 2π · [8//3] = 16,8.')],
    desafio: [
      n('Quanto vale a integral de e^{−x²} de −∞ a +∞?', '', Math.sqrt(PI), 'O quadrado dela é uma integral dupla de e^{−r²}. Em polares: 2π · [1//2] = π. A resposta é √π = 1,77.'),
      n('Qual é o trabalho do campo (2xy, x^2) de (0, 0) a (2, 3), por qualquer caminho?', '', 12, 'O campo é o gradiente de x^2 · y, então só importam as pontas: 4 · 3 = 12.', 'Pelo caminho reto x = 2t, y = 3t: ∫ (24t^2 + 12t^2) dt de 0 a 1 = 12.')],
  },
  MAT15937: {
    iniciante: [
      n('A solução de y\' = 2y parte de 3. Quanto vale em t = 1?', '', 3 * Math.exp(2), '3 · e^2 = 22,2.'),
      n('Qual é a maior raiz da equação característica de y\'\' + 5y\' + 6y = 0?', '', -2, 'λ² + 5λ + 6 = 0 dá −2 e −3. A maior é −2.')],
    mediano: [
      n('Um material radioativo perde metade em 8 dias. Quantos % restam depois de 20 dias?', '%', 100 * 2 ** -2.5, '2^{−20/8} = 0,177, ou 17,7 %.'),
      n('Em y\' + 2y = 10, com y(0) = 0, quanto vale y em t = 0,5?', '', 5 * (1 - 1 / Math.E), 'O valor final é 5: y = 5 · (1 − e^{−1}) = 3,16.')],
    dificil: [
      n('y\'\' + 4y = 0, com y(0) = 3 e y\'(0) = 8. Qual é a amplitude da oscilação?', '', 5, 'y = 3 · cos 2t + 4 · sen 2t, com amplitude √(9 + 16) = 5.'),
      n('Um tanque tem 100 litros de água com 20 kg de sal. Entram 5 litros de água pura por minuto e sai o mesmo da mistura. Quantos kg de sal há depois de 20 minutos?', '', 20 / Math.E, 'S\' = −[5//100] · S, com constante de tempo de 20 minutos: 20 · e^{−1} = 7,36.')],
    desafio: [
      n('Quanto vale a soma infinita 1 + 2x + 3x^2 + 4x^3 + … em x = 0,5?', '', 4, 'É a derivada da série geométrica: [1//(1 − x)^2] = 4.', 'Escreva S − x · S: sobra 1 + x + x^2 + … = 2. Então 0,5 · S = 2 e S = 4.'),
      n('y\'\' + y = 2 · cos t parte do repouso, com y(0) = 0. Quanto vale y em t = [π//2]?', '', PI / 2, 'É ressonância: y = t · sen t. Em [π//2] dá 1,571, e a amplitude cresce sem parar.')],
  },
  MAT09590: {
    iniciante: [
      n('Qual é o módulo de 5 − j12?', '', 13, '√(25 + 144) = 13.'),
      n('Quanto vale j^{10}?', '', -1, 'As potências de j se repetem de 4 em 4: j^{10} = j^2 = −1.')],
    mediano: [
      n('Qual é a parte real de (1 + j)^4?', '', -4, '(1 + j)^2 = j2, e (j2)^2 = −4.'),
      n('Qual é o ângulo de −1 + j√3?', '°', 120, 'Está no segundo quadrante: 180° − 60° = 120°.')],
    dificil: [
      n('u = x^3 − 3x·y^2 é a parte real de uma função analítica. Qual é o módulo da derivada dela em z = 1 + j?', '', 6, 'A função é z^3, com derivada 3z^2. |z|^2 = 2, então dá 6.'),
      n('Qual é o resíduo de [z + 1//(z − 1) · (z − 3)] em z = 3?', '', 2, 'Tire o fator (z − 3) e faça z = 3: [4//2] = 2.')],
    desafio: [
      n('Quanto vale a integral de [1//(x^2 + 1) · (x^2 + 4)], de −∞ a +∞?', '', PI / 6, 'Os resíduos em j e j2 são [1//j6] e −[1//j12]. 2πj · [1//j12] = [π//6] = 0,524.', 'Em frações parciais: [1//3] · (π − [π//2]) = 0,524.'),
      n('Qual é a parte real de j elevado a j?', '', Math.exp(-PI / 2), 'j = e^{jπ/2}, então j^j = e^{−π/2} = 0,208. É um número real.')],
  },
  QUI15926: {
    iniciante: [
      n('Quantos gramas pesam 2 mols de CO₂?', '', 88, 'A massa molar é 12 + 32 = 44. 2 · 44 = 88.'),
      n('Qual é o pH de uma solução com 10^{−5} mol por litro de H⁺?', '', 5, '−log 10^{−5} = 5.')],
    mediano: [
      n('Quantos gramas de NaCl (58,5 por mol) fazem 500 mL de solução a 0,2 mol por litro?', '', 5.85, '0,2 · 0,5 = 0,1 mol, que pesa 5,85.'),
      n('Um gás a 300 K e 1 atm é aquecido a 450 K num frasco fechado. Qual é a pressão, em atm?', '', 1.5, 'Com volume fixo, P é proporcional a T: [450//300] = 1,5.')],
    dificil: [
      n('A pilha de Daniell (1,10 V) tem Zn²⁺ a 1 mol por litro e Cu²⁺ a 0,01. Qual é a tensão a 25 °C? Use E = E_0 − [0,0592//2] · log Q.', 'V', 1.1 - 0.0592, 'Q = [1//0,01] = 100, e log Q = 2. E = 1,10 − 0,0592 = 1,04 V.'),
      n('Quantas horas leva 10 A para depositar 100 g de cobre? M = 63,55 e z = 2.', '', (100 / 63.55) * 2 * FAR / 10 / 3600, 'Carga: [100//63,55] · 2 · 96 485 = 303 650 C. Com 10 A são 30 365 s, ou 8,43 horas.')],
    desafio: [
      n('Uma reação dobra de velocidade de 300 para 310 K. Qual é a energia de ativação, em kJ por mol?', '', 8.314e-3 * Math.LN2 / (1 / 300 - 1 / 310), 'E_a = [R · ln 2//1/300 − 1/310] = [5,763//1,0753 · 10^{−4}] = 53 600 J, ou 53,6 mil: 53,6.'),
      n('Um ácido fraco tem K_a = 1,8 · 10^{−5} e concentração de 0,1 mol por litro. Qual é o pH?', '', 2.875, 'A concentração de H⁺ é quase √(1,8 · 10^{−5} · 0,1) = 1,34 · 10^{−3}. O pH é 2,87.')],
  },
  FIS13696: {
    iniciante: [
      n('Um carro vai de 0 a 27 m/s em 9 segundos. Qual é a aceleração, em m/s²?', '', 3, '[27//9] = 3.'),
      n('Que trabalho, em joules, faz uma força de 50 N ao longo de 4 metros?', '', 200, '50 · 4 = 200.')],
    mediano: [
      n('Um bloco desce, sem atrito, uma rampa de 30°. Qual é a aceleração, em m/s²?', '', 4.9, 'g · sen 30° = 4,9.'),
      n('Um elevador de 500 kg sobe a 2 metros por segundo. Que potência o motor entrega, sem contrapeso?', 'W', 9800, 'P = m · g · v = 500 · 9,8 · 2 = 9800 W.')],
    dificil: [
      n('Duas massas, 3 e 2 kg, pendem de uma polia leve. Qual é a aceleração, em m/s²?', '', G / 5, 'a = [(3 − 2) · g//3 + 2] = 1,96.'),
      n('Uma patinadora gira a 2 voltas por segundo. Ela fecha os braços e a inércia cai de 4 para 1,6 kg·m². Com quantas voltas por segundo fica?', '', 5, 'J · ω se conserva: [4 · 2//1,6] = 5.')],
    desafio: [
      n('Uma esfera maciça (J = [2//5] · M·R²) rola sem deslizar de uma rampa de 1,4 metro de altura. Com que velocidade chega embaixo, em m/s?', '', Math.sqrt(1.4 * G * 10 / 7), 'M·g·h = [M·v^2//2] · (1 + 0,4). v = √([2 · 9,8 · 1,4//1,4]) = 4,43.', 'A aceleração é [5//7] · g · sen θ, e v^2 = 2·a·L dá √(19,6) = 4,43.'),
      n('Numa colisão elástica, 1 kg a 6 m/s bate em 2 kg parados. Com que velocidade o segundo sai, em m/s?', '', 4, 'v_2 = [2 · m_1//m_1 + m_2] · v = [2//3] · 6 = 4. O primeiro volta a 2.')],
  },
  FIS13735: {
    iniciante: [
      n('Uma onda tem 0,5 metro de comprimento e 340 Hz. Com que velocidade anda, em m/s?', '', 170, '0,5 · 340 = 170.'),
      n('Quantos kelvins são 27 °C?', '', 300, '27 + 273 = 300.')],
    mediano: [
      n('Quanto calor, em joules, derrete 0,5 kg de gelo a 0 °C? Calor latente: 334 000 J por kg.', '', 167000, '0,5 · 334 000 = 167 000.'),
      n('Um cano passa de 4 para 2 cm de diâmetro. A água vinha a 1 metro por segundo. A quanto vai, em m/s?', '', 4, 'A área cai 4 vezes, então a velocidade sobe para 4.')],
    dificil: [
      n('Quantos dB a mais fazem 10 máquinas iguais, em relação a uma só?', 'dB', 10, 'A intensidade fica 10 vezes maior: 10 · log 10 = 10 dB.'),
      n('Misturam-se 2 kg de água a 80 °C com 3 kg a 20 °C. Qual é a temperatura final?', '°C', 44, 'Média ponderada: [2 · 80 + 3 · 20//5] = 44 °C.')],
    desafio: [
      n('Um pistão expande 1 mol de gás ideal a 300 K, sem mudar a temperatura, até o dobro do volume. Que trabalho ele faz, em joules?', '', 8.314 * 300 * Math.LN2, 'W = n · R · T · ln 2 = 2494 · 0,693 = 1729.'),
      n('Uma ambulância se aproxima a 34 m/s com sirene de 900 Hz. Que frequência se ouve? Som a 340 m/s.', 'Hz', 1000, 'f = 900 · [340//340 − 34] = 1000 Hz.', 'Em 1 s saem 900 ciclos, espremidos em 306 metros em vez de 340. O comprimento de onda é 0,34, e [340//0,34] = 1000 Hz.')],
  },
  FIS13737: {
    iniciante: [
      n('Uma régua tem divisões de 1 mm. Qual é a incerteza usual da leitura, em mm, metade da menor divisão?', '', 0.5, '[1//2] = 0,5.'),
      n('Mediu-se 9,6 onde o valor aceito é 9,8. Qual é o erro relativo?', '%', 200 / 98, '[0,2//9,8] = 0,0204, ou 2,04 %.')],
    mediano: [
      n('Somam-se dois comprimentos com incertezas de 3 e 4 mm, independentes. Qual é a incerteza da soma, em mm?', '', 5, '√(9 + 16) = 5.'),
      n('O diâmetro de um fio tem 1 % de erro. Qual é o erro da área da seção?', '%', 2, 'A área vai com o quadrado: 2 · 1 = 2 %.')],
    dificil: [
      n('O tempo de reação dá 0,2 s de erro no cronômetro. Quantas oscilações de 2 s é preciso contar para o período errar só 0,5 %?', '', 20, 'O tempo total deve ser [0,2//0,005] = 40 s: [40//2] = 20 oscilações.'),
      n('V = 10,0 ± 0,1 V e V_2 = 9,0 ± 0,1 V. Qual é o erro relativo da diferença?', '%', 10 * Math.SQRT2, 'A diferença é 1,0 V, com incerteza 0,1 · √2 = 0,141: 14,1 %.')],
    desafio: [
      n('Duas medidas da mesma grandeza deram 10,0 ± 0,1 e 10,6 ± 0,2. Qual é a melhor estimativa, com pesos 1/σ²?', '', 10.12, 'Os pesos são 100 e 25: [100 · 10,0 + 25 · 10,6//125] = 10,12.'),
      n('A volta de 100 oscilações foi medida como 201,0 ± 0,3 s, com um fio de 1,000 ± 0,002 metro. Qual é o erro relativo de g?', '%', Math.hypot(0.2, 2 * 30 / 201), 'O período tem [0,3//201] = 0,149 % de erro, que conta em dobro: 0,299 %. Com 0,2 % do fio: √(0,2^2 + 0,299^2) = 0,359 %.')],
  },
  FIS14461: {
    iniciante: [
      n('Quantos minutos a luz leva do Sol à Terra, a 1,5 · 10^{11} metros?', '', 1.5e11 / 299792458 / 60, '[1,5 · 10^{11}//3 · 10^8] = 500 s, ou 8,34 minutos.'),
      n('Um espelho plano está a 2 metros de você. A quantos metros de você está a sua imagem?', '', 4, 'A imagem fica 2 metros atrás do espelho: 2 + 2 = 4.')],
    mediano: [
      n('Uma lente de 2 dioptrias tem que distância focal, em centímetros?', '', 50, 'f = [1//2] = 0,5 metro, ou 50 centímetros.'),
      n('Qual é o ângulo crítico para a luz sair da água (n = 1,33) para o ar?', '°', Math.asin(1 / 1.33) * 180 / PI, 'sen θ = [1//1,33] = 0,752, então θ = 48,8°.')],
    dificil: [
      n('Uma rede tem 500 linhas por milímetro. A que ângulo sai a primeira ordem de 600 nm?', '°', Math.asin(0.3) * 180 / PI, 'd = 2 µm. sen θ = [0,6//2] = 0,3, e θ = 17,5°.'),
      n('Um metal tem função trabalho de 2,3 eV. Que energia cinética máxima, em eV, sai com luz de 400 nm?', '', 1239.84 / 400 - 2.3, 'O fóton tem [1240//400] = 3,10. Sobram 0,80.')],
    desafio: [
      n('Uma película de sabão de n = 1,33 no ar reflete mais forte a luz de 532 nm. Qual é a menor espessura, em nm?', '', 100, 'Só uma das reflexões inverte a onda. É preciso 2 · n · e = [λ//2]: e = [532//4 · 1,33] = 100.'),
      n('Um elétron está preso numa caixa de 1 nm. Qual é a energia do nível mais baixo, em eV? E = h² / (8 · m · L²).', '', 6.62607e-34 ** 2 / (8 * 9.10938e-31 * 1e-18) / 1.602177e-19, 'E = [(6,63 · 10^{−34})^2//8 · 9,11 · 10^{−31} · 10^{−18}] = 6,03 · 10^{−20} J, ou 0,376. É o princípio dos pontos quânticos.')],
  },
  EPR15953: {
    iniciante: [
      n('Uma empresa vende 200 peças a R$ 15, com custo total de R$ 2400. Qual é o lucro, em reais?', '', 600, '200 · 15 − 2400 = 600.'),
      n('O preço subiu de R$ 80 para R$ 100. De quantos % foi a alta?', '%', 25, '[20//80] = 0,25, ou 25 %.')],
    mediano: [
      n('Com elasticidade −0,5, uma alta de 10 % no preço muda a quantidade em quantos %?', '%', -5, '−0,5 · 10 = −5 %. A receita sobe, porque a demanda é inelástica.'),
      n('A inflação foi de 1 % ao mês durante 12 meses. Quanto foi no ano?', '%', 100 * (1.01 ** 12 - 1), '1,01^{12} − 1 = 0,1268, ou 12,7 %.')],
    dificil: [
      n('A demanda é 120 − 3P e a oferta, 2P − 30. O governo põe o preço máximo em R$ 25. Quantas unidades faltam?', '', 25, 'Procura: 120 − 75 = 45. Oferta: 50 − 30 = 20. Faltam 25.'),
      n('O custo total é 100 + 4Q + Q^2. Em que quantidade o custo médio é mínimo?', '', 10, 'Custo médio: [100//Q] + 4 + Q. A derivada zera em Q^2 = 100: Q = 10.')],
    desafio: [
      n('A demanda é 100 − 2P e a oferta, 20 + 2P. Um imposto de R$ 4 por unidade é cobrado do vendedor. Quanto o comprador passa a pagar, em reais?', '', 22, 'O vendedor recebe P − 4: 100 − 2P = 20 + 2 · (P − 4), então 4P = 88 e P = 22. O preço era 20: cada lado paga metade.'),
      n('A cada volta, as pessoas gastam 80 % do que recebem. Um investimento de R$ 10 milhões aumenta a renda em quantos milhões, no total?', '', 50, 'Soma geométrica: [10//1 − 0,8] = 50. É o multiplicador.')],
  },
  EPR12990: {
    iniciante: [
      n('Quanto rendem, em reais, R$ 2000 a juros simples de 2 % ao mês em 6 meses?', '', 240, '2000 · 0,02 · 6 = 240.'),
      n('Um projeto de R$ 6000 economiza R$ 1500 por ano. Em quantos anos se paga, sem juros?', '', 4, '[6000//1500] = 4.')],
    mediano: [
      n('Quanto valem hoje R$ 1210 a receber em 2 anos, a 10 % ao ano, em reais?', '', 1000, '[1210//1,1^2] = 1000.'),
      n('Uma taxa de 12 % ao ano, capitalizada todo mês, equivale a quantos % efetivos ao ano?', '%', 100 * (1.01 ** 12 - 1), 'É 1 % ao mês: 1,01^{12} − 1 = 0,1268, ou 12,7 %.')],
    dificil: [
      n('Que valor hoje paga R$ 1000 por ano para sempre, a 8 % ao ano, em reais?', '', 12500, 'É a série infinita: [1000//0,08] = 12 500.'),
      n('Um projeto dá VPL de R$ 500 com probabilidade 0,6 e de −R$ 400 com 0,4. Qual é o VPL esperado, em reais?', '', 140, '0,6 · 500 − 0,4 · 400 = 140. Mas em 4 de cada 10 casos ele dá prejuízo.')],
    desafio: [
      n('Uma lâmpada custa R$ 10 e dura 1 ano; outra custa R$ 24 e dura 3. A 10 % ao ano, qual é o custo anual da segunda, em reais?', '', 24 * 0.1 / (1 - 1.1 ** -3), '24 · [0,1//1 − 1,1^{−3}] = 9,65. A primeira, paga no início de cada ano, custa 11 levados ao fim dele: a segunda vence.'),
      n('Um financiamento de 100 parcelas iguais de R$ 100, a 1 % ao mês, está na metade. Quanto se paga para quitar agora, em reais?', '', 100 * (1 - 1.01 ** -50) / 0.01, 'É o valor presente das 50 que faltam: 100 · [1 − 1,01^{−50}//0,01] = 3919,61, e não 5000.')],
  },
};
