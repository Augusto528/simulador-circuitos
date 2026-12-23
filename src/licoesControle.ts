// Lições de Análise e Modelagem de Sistemas Dinâmicos e de Sistemas Realimentados. Mesmas regras de licoes.ts.
import { projetoPid } from './controle.ts';
import { monta, type P } from './exemplos.ts';
import type { Licao } from './licoes.ts';
import { lerRacional } from './polinomio.ts';

const PI = Math.PI;
/** Malha de blocos: degrau que vai e volta, canal 1 na saída e canal 2 na referência. */
const malha = (nome: string, C: string, G: string, { f = 0.5, base = 0.2, sensor = 0, alto = 1 } = {}) => () => monta(nome,
  [['gerador', -520, 60, 1, { onda: 'quadrada', amp: alto / 2, dc: alto / 2, f }], ['terra', -520, 140], ['terra', 220, 140], ['terra', -640, 140], ['soma', -340, 20], ['bloco', -180, 20, 0, { h: C }], ['bloco', 60, 20, 0, { h: G }], ['canal', 220, 60, 1], ['canal', -640, 60, 1], ...(sensor ? [['ganho', -100, 140, 2, { k: sensor }] as P] : [])],
  ['gerador1.+ soma1.1', 'gerador1.− terra1.terra', 'soma1.y bloco1.u', 'bloco1.y bloco2.u', ...(sensor ? ['bloco2.y ganho1.u 140,140', 'ganho1.y soma1.2 -340,140'] : ['bloco2.y soma1.2 140,140 -340,140']), 'canal1.+ bloco2.y', 'canal2.+ gerador1.+', 'canal1.− terra2.terra', 'canal2.− terra3.terra'], { osc: { base } });

export const CONTROLE: Record<string, Licao[]> = {
  ELE15951: [
    { id: 'modelo', titulo: 'Do sistema físico à função de transferência', teoria: [
      'Modelar é escrever as leis físicas de cada parte e trocar derivada por s. O que entra e o que sai de cada parte vira um bloco.',
      'No motor de corrente contínua a armadura tem resistência R e indutância L, o eixo tem inércia J e atrito b, e a mesma constante k liga corrente a torque e velocidade a tensão gerada:',
      '= I(s) = [V(s) − k·Ω(s)//L·s + R]',
      '= Ω(s) = [k·I(s)//J·s + b]',
      'O motor já é um sistema realimentado: a velocidade volta como tensão contrária. Juntando as duas equações:',
      '= [Ω(s)//V(s)] = [k//(L·s + R)·(J·s + b) + k^2]',
      'O valor final para uma entrada constante sai com s = 0.'],
      pratica: { texto: 'O motor desenhado em blocos, com R = 2 Ω, L = 2 mH, k = 0,05, J = 10⁻⁴ kg·m² e b = 10⁻⁴ N·m·s. Na saída, 1 V representa 1 rad/s. Rode: a entrada de 12 V leva a velocidade a uns 222 rad/s. Em Análise, H(s) mostra os dois polos.', projeto: malha('Motor em blocos', '0,05/(0,002s+2)', '1/(0,0001s+0,0001)', { sensor: 0.05, alto: 12, f: 0.8, base: 0.1 }) },
      exercicios: [
        { pergunta: 'Qual é a velocidade final do motor da prática com 12 V?', unidade: 'rad/s', resposta: (12 * 0.05) / (2e-4 + 2.5e-3), resolucao: 'Com s = 0: Ω = 12 · [0,05//2 · 10^{−4} + 0,05^2] = 12 · 18,52 = 222,2 rad/s.' },
        { pergunta: 'Desprezando L, qual é a constante de tempo do motor?', unidade: 's', resposta: (1e-4 * 2) / 2.7e-3, tol: 0.03, resolucao: 'Sem L o denominador é R·J·s + R·b + k^2. Então τ = [R·J//R·b + k^2] = [2 · 10^{−4}//2,7 · 10^{−3}] = 0,0741 s.' }] },
    { id: 'blocos', titulo: 'Diagrama de blocos e grafo de fluxo', teoria: [
      'Blocos em série se multiplicam e blocos em paralelo se somam. A realimentação negativa com ida G e volta H vira um bloco só:',
      '= T = [G//1 + G·H]',
      'Quando os laços se cruzam, o grafo de fluxo de sinais e a fórmula de Mason evitam mexer no desenho:',
      '= T = [Σ P_k · Δ_k//Δ]',
      '= Δ = 1 − Σ (laços) + Σ (produtos de dois laços que não se tocam) − …',
      'P_k é o ganho de cada caminho da entrada à saída. Δ_k é o Δ sem os laços que tocam esse caminho. O laço de realimentação negativa entra com sinal menos.'],
      pratica: { texto: 'Ida com ganho 4 e volta com 0,25. Rode e leia no canal 1 onde a saída para. Toque no ganho, mude para 1 e confira de novo com a fórmula.', projeto: malha('Malha com sensor', '4', '1/(0,05s+1)', { sensor: 0.25 }) },
      exercicios: [
        { pergunta: 'Na prática, com ida 4 e volta 0,25, para onde vai a saída com referência de 1 V?', unidade: 'V', resposta: 2, resolucao: 'T = [4//1 + 4 · 0,25] = [4//2] = 2 V.' },
        { pergunta: 'Uma malha interna tem ida 5 e volta 0,2. Ela fica em série com um ganho 10, e tudo isso tem realimentação unitária. Qual é o ganho total?', unidade: '', resposta: 25 / 26, resolucao: 'Malha interna: [5//1 + 1] = 2,5. Ida total: 25. T = [25//26] = 0,9615.' }] },
    { id: 'primeira', titulo: 'Sistemas de primeira ordem', teoria: [
      '= G(s) = [K//τ·s + 1]',
      '= degrau de 1:  y(t) = K · (1 − e^{−t/τ})',
      'Em t = τ a saída passou por 63,2 % do caminho. A subida de 10 a 90 % leva 2,2·τ, e a saída entra na faixa de 2 % em cerca de 4·τ.',
      'Realimentar com ganho K_p deixa o sistema mais rápido na mesma medida em que aumenta o ganho da malha:',
      '= τ_f = [τ//1 + K_p·K]'],
      pratica: { texto: 'Planta de τ = 0,5 s com K_p = 5. Rode e meça com os cursores o tempo até 63,2 % do valor final. Repare que a saída não chega a 1 V: controle só proporcional deixa erro.', projeto: malha('Primeira ordem realimentada', '5', '1/(0,5s+1)') },
      exercicios: [
        { pergunta: 'G(s) = 3/(0,5s + 1) recebe um degrau de 1 V. Quanto vale a saída depois de 1 s?', unidade: 'V', resposta: 3 * (1 - Math.exp(-2)), resolucao: 'y = 3 · (1 − e^{−2}) = 2,594 V.' },
        { pergunta: 'Na prática, qual é a constante de tempo da malha fechada?', unidade: 's', resposta: 0.5 / 6, resolucao: 'τ_f = [0,5//1 + 5] = 0,0833 s.' },
        { pergunta: 'E o valor final da saída?', unidade: 'V', resposta: 5 / 6, resolucao: '[5//1 + 5] = 0,833 V.' }] },
    { id: 'segunda', titulo: 'Sistemas de segunda ordem', teoria: [
      '= T(s) = [ω_n^2//s^2 + 2·ζ·ω_n·s + ω_n^2]',
      'O amortecimento ζ dá a forma da resposta e ω_n dá a pressa. Com ζ entre 0 e 1:',
      '= M_p = e^{−π·ζ/√(1 − ζ²)}',
      '= t_p = [π//ω_n·√(1 − ζ^2)]',
      '= acomodação em 2 %:  t_s ≈ [4//ζ·ω_n]',
      'No plano s, os polos ficam a uma distância ω_n da origem, e ζ é o cosseno do ângulo com o eixo real negativo.'],
      pratica: { texto: 'Rode e meça o pico com os cursores. Depois abra Análise, Controle, digite a planta 25/(s(s+4)) com Kp = 1 e compare os números com os da fórmula.', projeto: malha('Segunda ordem', '1', '25/(s(s+4))', { f: 0.2, base: 0.5 }) },
      exercicios: [
        { pergunta: 'Realimentação unitária em 25/(s(s + 4)). Qual é o ζ?', unidade: '', resposta: 0.4, resolucao: 'Denominador s^2 + 4·s + 25: ω_n = 5 rad/s e ζ = [4//2 · 5] = 0,4.' },
        { pergunta: 'Qual é o sobressinal, em %?', unidade: '%', resposta: 100 * Math.exp((-0.4 * PI) / Math.sqrt(0.84)), resolucao: 'M_p = e^{−0,4 · π/√0,84} = 25,4 %.' },
        { pergunta: 'Em que instante acontece o pico?', unidade: 's', resposta: PI / 5 / Math.sqrt(0.84), resolucao: 't_p = [π//5 · √0,84] = 0,686 s.' },
        { pergunta: 'Que ganho em série com essa planta dá ζ = 0,7?', unidade: '', resposta: (4 / 1.4) ** 2 / 25, resolucao: 'O termo 4 não muda: ω_n = [4//2 · 0,7] = 2,857 rad/s. K = [ω_n^2//25] = 0,327.' }] },
    { id: 'erro', titulo: 'Erro em regime e sensibilidade', teoria: [
      'O tipo do sistema é o número de integradores na malha aberta L(s). Com realimentação unitária e malha estável:',
      '= degrau:  e = [1//1 + K_p],  K_p = L(0)',
      '= rampa:  e = [1//K_v],  K_v = lim s·L(s), com s → 0',
      '= parábola:  e = [1//K_a],  K_a = lim s^2·L(s), com s → 0',
      'Cada integrador zera o erro de uma entrada a mais. A mesma malha também protege contra mudanças da planta. A sensibilidade diz quanto delas passa para a saída:',
      '= S = [1//1 + L]'],
      pratica: { texto: 'Ganho de malha 9: a saída para em 0,9 V. Rode, depois troque o primeiro bloco por 9+20/s. O integrador leva o erro a zero.', projeto: malha('Erro em regime', '9', '1/(0,5s+1)') },
      exercicios: [
        { pergunta: 'Com L(0) = 9, qual é o erro para um degrau de 1 V?', unidade: 'V', resposta: 0.1, resolucao: 'e = [1//1 + 9] = 0,1 V.' },
        { pergunta: 'L(s) = 8(s + 2)/(s(s + 4)). Qual é o erro para uma rampa de 1 V/s?', unidade: 'V', resposta: 0.25, resolucao: 'K_v = [8 · 2//4] = 4 e e = [1//4] = 0,25 V.' },
        { pergunta: 'Na prática, o ganho da planta sobe 10 %. Quanto sobe a saída, em %?', unidade: '%', resposta: 100 * (9.9 / 10.9 / 0.9 - 1), resolucao: 'A saída vai de 0,9 a [9,9//10,9] = 0,9083, ou seja, sobe 0,917 %. A conta rápida 10 % · S dá 1 %.' }] },
    { id: 'routh', titulo: 'Estabilidade e critério de Routh', teoria: [
      'O sistema é estável se todas as raízes do polinômio característico 1 + L(s) = 0 têm parte real negativa. Routh responde isso sem achar as raízes.',
      'Monte a tabela com os coeficientes alternados nas duas primeiras linhas. Cada elemento novo sai de um produto cruzado. O número de trocas de sinal na primeira coluna é o número de raízes à direita.',
      '= 3ª ordem:  s^3 + a·s^2 + b·s + c  é estável se  a, b, c > 0  e  a·b > c',
      'Uma linha inteira de zeros indica raízes simétricas em relação à origem, como um par sobre o eixo vertical: é o limite da oscilação.'],
      pratica: { texto: 'Malha com ganho 30, bem no limite: a oscilação não cresce nem morre. Troque o primeiro bloco por 20 e depois por 40. Em Análise, Controle, a vista Routh mostra a tabela.', projeto: malha('No limite da estabilidade', '30', '1/(s(s+1)(s+5))', { f: 0.02, base: 1 }) },
      exercicios: [
        { pergunta: 'Realimentação unitária em K/(s(s + 1)(s + 5)). Qual é o maior K antes da instabilidade?', unidade: '', resposta: 30, resolucao: 's^3 + 6·s^2 + 5·s + K: 6 · 5 > K, então K < 30.' },
        { pergunta: 'Nesse limite, com que frequência a malha oscila?', unidade: 'rad/s', resposta: Math.sqrt(5), resolucao: 'A linha de s^2 dá 6·s^2 + 30 = 0, logo ω = √5 = 2,236 rad/s.' },
        { pergunta: 'Quantas raízes de s³ + s² + 2s + 24 ficam à direita?', unidade: '', resposta: 2, tol: 0, resolucao: 'Primeira coluna: 1, 1, −22, 24. São 2 trocas de sinal.' }] },
    { id: 'pid', titulo: 'Controlador PID', teoria: [
      '= C(s) = K_p + [K_i//s] + K_d·s',
      '= K_i = [K_p//T_i],  K_d = K_p·T_d',
      'O proporcional reage ao erro de agora, o integral zera o erro que sobra e o derivativo freia quando a saída se aproxima. Na prática a derivada leva um filtro, porque ela amplifica ruído.',
      'Numa planta de primeira ordem K/(τ·s + 1), escolher T_i = τ cancela o polo da planta. Sobra uma malha de primeira ordem:',
      '= τ_f = [τ//K_p·K]',
      'Sem modelo, Ziegler e Nichols dão um ponto de partida. Aumente só o ganho até a malha oscilar sem parar e anote o ganho K_u e o período T_u:',
      '= PI:  K_p = 0,45·K_u,  T_i = [T_u//1,2]',
      '= PID:  K_p = 0,6·K_u,  T_i = [T_u//2],  T_d = [T_u//8]'],
      pratica: { texto: 'PI com cancelamento de polo: a saída sobe sem passar do ponto e chega a 1 V. Troque o primeiro bloco por 2,5 para ver o que a parte integral fazia. Em Análise, Controle, há botões de Ziegler-Nichols.', projeto: malha('PI numa planta de primeira ordem', '2,5+5/s', '2/(0,5s+1)') },
      exercicios: [
        { pergunta: 'Planta 2/(0,5s + 1), PI com cancelamento do polo e malha fechada de 0,1 s. Qual é o Kp?', unidade: '', resposta: 2.5, resolucao: 'K_p = [τ//τ_f · K] = [0,5//0,1 · 2] = 2,5.' },
        { pergunta: 'E o Ki?', unidade: '', resposta: 5, resolucao: 'T_i = 0,5 s, então K_i = [2,5//0,5] = 5.' },
        { pergunta: 'Uma malha oscila com Ku = 30 e Tu = 2,81 s. Qual é o Ti do PID de Ziegler-Nichols?', unidade: 's', resposta: 1.405, resolucao: 'T_i = [2,81//2] = 1,405 s.' }] },
  ],
  ELE15956: [
    { id: 'lugar', titulo: 'Lugar das raízes', teoria: [
      'O lugar das raízes é o caminho dos polos da malha fechada quando o ganho K vai de zero a infinito. Um ponto s está no lugar se o ângulo de L(s) ali for 180° (ou um múltiplo ímpar), e o módulo dá o ganho:',
      '= K = [1//|L(s)|]',
      'Os ramos saem dos polos e chegam aos zeros. No eixo real, há ramo onde existe um número ímpar de polos e zeros à direita. Com n polos e m zeros, n − m ramos vão para o infinito por assíntotas:',
      '= σ_a = [Σ polos − Σ zeros//n − m],  ângulos = [(2·q + 1)·180°//n − m]',
      'Os ramos se encontram no eixo real onde dK/ds = 0.'],
      pratica: { texto: 'A malha já está com K = 16, que dá ζ = 0,5. Abra Análise, Controle, digite a planta 1/(s(s+4)) e veja o lugar das raízes. Arraste o ganho e leia ζ.', projeto: malha('Ganho pelo lugar das raízes', '16', '1/(s(s+4))', { f: 0.2, base: 0.5 }) },
      exercicios: [
        { pergunta: 'L(s) = K/(s(s + 4)(s + 8)). De que ponto do eixo real saem as assíntotas?', unidade: '', resposta: -4, resolucao: 'σ_a = [0 − 4 − 8//3] = −4.' },
        { pergunta: 'Nesse mesmo L(s), em que ponto os dois ramos se encontram no eixo real?', unidade: '', resposta: (-24 + Math.sqrt(192)) / 6, resolucao: 'K = −(s^3 + 12·s^2 + 32·s). Derivando: 3·s^2 + 24·s + 32 = 0, com raízes −1,691 e −6,31. Só −1,691 tem ramo.' },
        { pergunta: 'Realimentação unitária em K/(s(s + 4)). Que K dá ζ = 0,5?', unidade: '', resposta: 16, resolucao: 'ω_n = [4//2 · 0,5] = 4 rad/s e K = ω_n^2 = 16.' }] },
    { id: 'nyquist', titulo: 'Critério de Nyquist', teoria: [
      'Trace L(jω) no plano complexo, com ω de −∞ a +∞. As voltas em torno do ponto −1 contam os polos instáveis da malha fechada:',
      '= Z = N + P',
      'P são os polos de L à direita, N as voltas no sentido horário e Z os polos da malha fechada à direita. Com planta estável (P = 0), a malha é estável se a curva não envolve −1.',
      'O ponto onde a curva cruza o eixo real negativo dá o ganho limite. Se ela cruza em −a, o ganho ainda pode crescer 1/a vezes.'],
      pratica: { texto: 'Três polos iguais com ganho 8: a malha oscila sem parar. Em Análise, Controle, digite 1/(s+1)^3 com Kp = 8 e veja a curva passar em cima de −1. Teste 4 e 12.', projeto: malha('No limite de Nyquist', '8', '1/(s+1)^3', { f: 0.02, base: 1 }) },
      exercicios: [
        { pergunta: 'L(s) = K/(s + 1)³. Em que frequência a curva cruza o eixo real negativo?', unidade: 'rad/s', resposta: Math.sqrt(3), resolucao: 'Cada polo precisa dar −60°: arctg ω = 60°, então ω = √3 = 1,732 rad/s.' },
        { pergunta: 'Qual é o ganho limite?', unidade: '', resposta: 8, resolucao: 'Ali |s + 1| = 2, então |L| = [K//2^3], que vale 1 com K = 8.' },
        { pergunta: 'L(s) = 2/(s − 1) tem P = 1 e a curva dá uma volta anti-horária em −1. Quantos polos instáveis tem a malha fechada?', unidade: '', resposta: 0, tol: 0, resolucao: 'Z = N + P = −1 + 1 = 0. A malha estabiliza a planta.' }] },
    { id: 'margens', titulo: 'Margens de ganho e de fase', teoria: [
      'As margens dizem quanto falta para o limite de estabilidade. A de fase é medida onde |L| = 1, e a de ganho, onde a fase é −180°.',
      '= MF = 180° + fase de L(jω_c),  |L(jω_c)| = 1',
      '= MG = [1//|L(jω_{180})|]',
      'Um atraso puro t_a tira ω·t_a da fase sem mudar o módulo. Por isso a margem de fase também diz quanto atraso a malha aguenta:',
      '= t_a = [MF em radianos//ω_c]',
      'Como regra de projeto, ζ ≈ MF/100 até uns 60°. Boas malhas ficam entre 45° e 65°.'],
      pratica: { texto: 'Rode e veja uma resposta quase sem sobressinal, coerente com a margem de 69°. Em Análise, Controle, digite 10/(s(s+5)) com Kp = 1 e abra Bode e margens. Suba Kp para 10 e veja a margem cair.', projeto: malha('Margem de fase', '1', '10/(s(s+5))', { f: 0.2, base: 0.5 }) },
      exercicios: [
        { pergunta: 'L(s) = 10/(s(s + 5)). Em que frequência |L| = 1?', unidade: 'rad/s', resposta: Math.sqrt((Math.sqrt(1025) - 25) / 2), resolucao: 'ω·√(ω^2 + 25) = 10, então ω^4 + 25·ω^2 − 100 = 0. Sai ω^2 = 3,508 e ω = 1,873 rad/s.' },
        { pergunta: 'Qual é a margem de fase, em graus?', unidade: '°', resposta: 90 - (Math.atan(Math.sqrt((Math.sqrt(1025) - 25) / 2) / 5) * 180) / PI, resolucao: 'MF = 180 − 90 − arctg([1,873//5]) = 69,5°.' },
        { pergunta: 'Que atraso puro levaria essa malha ao limite?', unidade: 's', resposta: (PI / 2 - Math.atan(Math.sqrt((Math.sqrt(1025) - 25) / 2) / 5)) / Math.sqrt((Math.sqrt(1025) - 25) / 2), resolucao: '69,5° são 1,2125 rad. t_a = [1,2125//1,873] = 0,647 s.' }] },
    { id: 'compensador', titulo: 'Compensadores de avanço e de atraso', teoria: [
      '= C(s) = K · [s + z//s + p]',
      'Com p maior que z o compensador é de avanço: soma fase perto do cruzamento, o que aumenta a margem e acelera a malha. O máximo fica na média geométrica:',
      '= φ_{máx} = arcsen([p − z//p + z]),  ω_{máx} = √(z·p)',
      'Com z maior que p é de atraso: aumenta o ganho em baixa frequência z/p vezes e melhora o erro em regime. Ponha os dois bem abaixo do cruzamento, para não estragar a fase.',
      'Projeto de avanço: escolha o cruzamento, ponha ω_máx ali e ajuste K para |C·G| = 1.'],
      pratica: { texto: 'Um integrador duplo oscila para sempre só com ganho. Com o avanço de z = 2 e p = 18 a malha fica estável. Rode, depois troque o primeiro bloco por 36 para ver a diferença.', projeto: malha('Avanço num integrador duplo', '108(s+2)/(s+18)', '1/s^2', { f: 0.2, base: 0.5 }) },
      exercicios: [
        { pergunta: 'Avanço com zero em −2 e polo em −18. Qual é a fase máxima, em graus?', unidade: '°', resposta: (Math.asin(0.8) * 180) / PI, resolucao: 'arcsen([16//20]) = 53,13°.' },
        { pergunta: 'Que K põe o cruzamento em 6 rad/s para a planta 1/s²?', unidade: '', resposta: 108, resolucao: 'Em 6 rad/s, |s + 2|/|s + 18| = [6,325//18,97] = 0,3333 e |G| = [1//36]. K = 36 · 3 = 108.' },
        { pergunta: 'Um atraso (s + 0,5)/(s + 0,05) multiplica Kv por quanto?', unidade: '', resposta: 10, resolucao: 'Com s = 0, [0,5//0,05] = 10.' }] },
    { id: 'digital', titulo: 'Controle digital', teoria: [
      'O microcontrolador lê a saída a cada T segundos e segura o valor da ação entre duas leituras. Um polo em s aparece no plano z em:',
      '= z = e^{s·T}',
      'O lado esquerdo do plano s vira o interior do círculo de raio 1. Com o segurador de ordem zero, a planta 1/(s + a) fica:',
      '= G(z) = [1//a] · [1 − e^{−a·T}//z − e^{−a·T}]',
      'O segurador atrasa em média T/2, e isso come margem de fase. Uma malha que nunca oscila no papel pode ficar instável se a amostragem for lenta.',
      'No programa, a integral vira uma soma e a derivada, uma diferença:',
      '= integral ← integral + K_i·T·e',
      'Se a saída bater no limite, pare a soma. Sem isso a integral cresce à toa e a malha demora a voltar.'],
      pratica: { texto: 'PID no Uno controlando dois estágios RC pelo pino 9. O canal 1 é a saída e o canal 2, a referência, que alterna entre 1 e 2 V. Mude PERIODO para 20000 e veja a resposta piorar.', projeto: () => projetoPid(lerRacional('2/((0,05s+1)(0,02s+1))'), { kp: 1, ki: 12, kd: 0.01, tf: 0.004 }, 2e-3, 0.8) },
      exercicios: [
        { pergunta: 'Um polo em s = −10, amostrado a cada 50 ms, vai para que z?', unidade: '', resposta: Math.exp(-0.5), resolucao: 'z = e^{−10 · 0,05} = e^{−0,5} = 0,6065.' },
        { pergunta: 'Planta 1/(s + 1) com ganho 5 e segurador de ordem zero. Qual é o maior T estável?', unidade: 's', resposta: Math.log(1.5), resolucao: 'O polo é z = e^{−T} − 5·(1 − e^{−T}), que chega a −1 com e^{−T} = [4//6]. T = ln 1,5 = 0,405 s.' },
        { pergunta: 'Com Ki = 12 e T = 2 ms, quanto a integral soma por amostra com erro de 1 V?', unidade: 'V', resposta: 0.024, resolucao: '12 · 0,002 · 1 = 0,024 V.' }] },
    { id: 'estados', titulo: 'Realimentação e observador de estados', teoria: [
      '= x′ = A·x + B·u,   y = C·x',
      'Com todos os estados medidos, a lei u = N·r − K·x troca A por A − B·K. Se o sistema é controlável, dá para pôr os polos onde se quiser. A conta é igualar polinômios:',
      '= det(s·I − A + B·K) = polinômio desejado',
      'O ganho N acerta o valor final. Quando nem todo estado é medido, um observador copia o modelo e corrige pela saída:',
      '= x̂′ = A·x̂ + B·u + L·(y − C·x̂)',
      'Os polos de A − L·C mandam no erro da estimativa. Costuma-se fazê-los de 2 a 6 vezes mais rápidos que os da malha. Os dois projetos são independentes, o que se chama princípio da separação.'],
      pratica: { texto: 'Integrador duplo (posição e velocidade) com K = [16 5,6] e N = 16: polos com ω_n = 4 rad/s e ζ = 0,7. Rode, depois mude o ganho da velocidade para 1 e veja a oscilação. A vista Espaço de estados, em Controle, faz essa conta.', projeto: () => monta('Realimentação de estados', [['gerador', -580, 60, 1, { onda: 'quadrada', amp: 0.5, dc: 0.5, f: 0.2 }], ['terra', -580, 140], ['terra', 260, 140], ['terra', -700, 140], ['ganho', -420, 20, 0, { k: 16 }], ['soma', -300, 20, 0, { s3: '-1' }], ['bloco', -140, 20, 0, { h: '1/s' }], ['bloco', 100, 20, 0, { h: '1/s' }], ['ganho', -140, -100, 2, { k: 5.6 }], ['ganho', -60, 140, 2, { k: 16 }], ['canal', 260, 60, 1], ['canal', -700, 60, 1]],
        ['gerador1.+ ganho1.u', 'gerador1.− terra1.terra', 'ganho1.y soma1.1', 'soma1.y bloco1.u', 'bloco1.y bloco2.u', 'bloco1.y ganho2.u -20,20 -20,-100', 'ganho2.y soma1.3 -300,-100', 'bloco2.y ganho3.u 180,140', 'ganho3.y soma1.2 -300,140', 'canal1.+ bloco2.y', 'canal2.+ gerador1.+', 'canal1.− terra2.terra', 'canal2.− terra3.terra'], { osc: { base: 0.5 } }) },
      exercicios: [
        { pergunta: 'Integrador duplo, com x1 = posição e x2 = velocidade. Para ωn = 4 rad/s e ζ = 0,7, qual é o ganho da velocidade?', unidade: '', resposta: 5.6, resolucao: 'O polinômio da malha é s^2 + K_2·s + K_1. K_2 = 2 · 0,7 · 4 = 5,6.' },
        { pergunta: 'E o da posição?', unidade: '', resposta: 16, resolucao: 'K_1 = ω_n^2 = 16.' },
        { pergunta: 'O observador mede só a posição e terá dois polos em −10. Qual é o ganho que corrige a velocidade?', unidade: '', resposta: 100, resolucao: 's^2 + L_1·s + L_2 = (s + 10)^2: L_1 = 20 e L_2 = 100.' }] },
  ],
};
