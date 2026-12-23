// Lições de Eletrônica Básica II. Mesmas regras de licoes.ts.
import { monta } from './exemplos.ts';
import type { Licao } from './licoes.ts';

const PI = Math.PI;
export const ELETRONICA2: Record<string, Licao[]> = {
  ELE15949: [
    { id: 'diferencial', titulo: 'Amplificador diferencial', teoria: [
      'Dois transistores iguais dividem uma fonte de corrente. A diferença entre as bases desvia corrente de um para o outro; o que é comum às duas quase não muda nada.',
      '= g_m = [I_{EE}/2//V_T]',
      '= saída entre coletores:  A_d = −g_m·R_C',
      '= saída num coletor só:  |A_d| = [g_m·R_C//2]',
      'A rejeição de modo comum (CMRR) é a razão entre os dois ganhos. Quanto melhor a fonte de corrente, maior ela é. Esse par é a entrada de quase todo amp-op.'],
      pratica: { texto: 'Par diferencial com 1 mA e coletores de 10 kΩ. O canal 1 mede entre os coletores. Rode e confira o ganho perto de 190. No Bode o app dá o mesmo número.', projeto: () => monta('Par diferencial', [['fonte', -340, -60, 1, { v: 12 }], ['fonte', -340, 60, 1, { v: 12 }], ['gerador', -220, 40, 1, { amp: 0.002, f: 1000 }], ['resistor', -80, -120, 1, { r: 1e4 }], ['resistor', 80, -120, 1, { r: 1e4 }], ['npn', -100, 0, 0, { va: 1e6 }], ['npn', 60, 0, 0, { va: 1e6 }], ['corrente', 0, 140, 3, { i: 1e-3 }], ['canal', 0, -60], ['terra', 20, 40], ['terra', -400, 40], ['terra', -220, 120]],
        ['fonte1.+ resistor1.a -340,-160', 'resistor1.a resistor2.a', 'resistor1.b npn1.C', 'resistor2.b npn2.C', 'gerador1.+ npn1.B', 'gerador1.− terra3.terra', 'npn2.B terra1.terra', 'npn1.E npn2.E -80,80 80,80', 'corrente1.entra npn1.E 0,80 -80,80', 'corrente1.sai fonte2.− 0,180 -340,180', 'fonte1.− fonte2.+', 'fonte2.+ terra2.terra', 'canal1.+ npn1.C -80,-60', 'canal1.− npn2.C 80,-60'], { osc: { base: 2e-4 } }) },
      exercicios: [
        { pergunta: 'Par com 1 mA de fonte e RC = 10 kΩ, sem efeito Early. Qual é o módulo do ganho entre coletores?', unidade: '', resposta: 5 / 0.02585, tol: 0.03, resolucao: 'Cada lado leva 0,5 mA: g_m = [0,5//25,85] = 19,3 mS e |A_d| = 0,0193 · 10000 = 193.' },
        { pergunta: 'E o ganho tomando só um coletor?', unidade: '', resposta: 2.5 / 0.02585, tol: 0.03, resolucao: 'Metade: 96,7.' }] },
    { id: 'multiestagio', titulo: 'Multiestágio e resposta em frequência', teoria: [
      'Em cascata os ganhos se multiplicam (em dB, somam), mas a banda encolhe. Com n estágios iguais de corte f_1:',
      '= f_n = f_1·√(2^{1/n} − 1)',
      'Num estágio inversor a capacitância entre entrada e saída aparece multiplicada na entrada. É o efeito Miller, e costuma ser ele que limita a banda do emissor comum:',
      '= C_M = C·(1 + |A|)',
      '= f_H ≈ [1//2·π·R_s·C_M]'],
      pratica: { texto: 'Dois passa-baixas de 1 kHz separados por um seguidor. Em Análise, Bode, o corte aparece em 643 Hz, e não em 1 kHz.', projeto: () => monta('Dois estágios iguais', [['gerador', -360, 60, 1, { amp: 1, f: 500 }], ['resistor', -200, 20, 0, { r: 1591.5 }], ['capacitor', -140, 60, 1, { c: 1e-7 }], ['ampop', 40, 0, 0, { modelo: 'TL072' }], ['resistor', 180, 0, 0, { r: 1591.5 }], ['capacitor', 260, 40, 1, { c: 1e-7 }], ['canal', 380, 40, 1], ['terra', -360, 140]],
        ['gerador1.+ resistor1.a', 'resistor1.b capacitor1.a', 'capacitor1.a ampop1.+', 'ampop1.− ampop1.saída -20,-60 100,-60', 'ampop1.saída resistor2.a', 'resistor2.b capacitor2.a', 'capacitor2.a canal1.+', 'canal1.− capacitor2.b', 'capacitor2.b capacitor1.b 260,100', 'capacitor1.b gerador1.−', 'terra1.terra gerador1.−'], { osc: { base: 5e-4 } }) },
      exercicios: [
        { pergunta: 'Dois estágios iguais com corte de 1 kHz cada. Qual é o corte do conjunto?', unidade: 'Hz', resposta: 1000 * Math.sqrt(Math.SQRT2 - 1), resolucao: '1000 · √(√2 − 1) = 643,6 Hz.' },
        { pergunta: 'Emissor comum com ganho −100 e 4 pF entre base e coletor. Qual é a capacitância de Miller na entrada?', unidade: 'F', resposta: 404e-12, resolucao: 'C_M = 4 · (1 + 100) = 404 pF, ou 0,404 nF.' },
        { pergunta: 'Com 1 kΩ de resistência de fonte, onde fica o corte superior por causa dela?', unidade: 'Hz', resposta: 1 / (2 * PI * 1000 * 404e-12), resolucao: '[1//2π · 1000 · 404 · 10^{−12}] = 394 kHz.' }] },
    { id: 'realimentado', titulo: 'Amplificadores realimentados', teoria: [
      '= A_f = [A//1 + A·β]',
      'Se A·β é grande, o ganho é 1/β e depende só dos resistores. A realimentação negativa troca ganho por estabilidade, banda e baixa distorção: tudo melhora 1 + A·β vezes.',
      'No amp-op com um polo dominante, ganho vezes banda é constante:',
      '= banda = [f_T//ganho não inversor]',
      'Conforme se amostra tensão ou corrente e se soma em série ou em paralelo, há quatro topologias. Série na entrada aumenta a resistência de entrada; amostrar tensão diminui a de saída.'],
      pratica: { texto: 'LM741 com ganho 101. Em Análise, Bode, o corte fica perto de 9,9 kHz, porque f_T é 1 MHz. Troque R1 por 10 kΩ: o ganho cai para 11 e a banda sobe na mesma proporção.', projeto: () => monta('Não inversor com LM741', [['gerador', -220, 60, 1, { amp: 0.05, f: 1000 }], ['ampop', 0, 0], ['resistor', 0, -80, 0, { r: 1e5 }], ['resistor', -120, -80, 0, { r: 1000 }], ['canal', 150, 40, 1], ['terra', -220, 140], ['terra', -160, -40]],
        ['gerador1.+ ampop1.+', 'resistor2.b resistor1.a', 'ampop1.− resistor1.a -60,-80', 'resistor2.a terra2.terra', 'resistor1.b ampop1.saída 60,-80', 'canal1.+ ampop1.saída', 'canal1.− gerador1.− 150,100', 'terra1.terra gerador1.−'], { osc: { base: 2e-4 } }) },
      exercicios: [
        { pergunta: 'Com A = 100000 e β = 0,01, quanto vale o ganho realimentado?', unidade: '', resposta: 1e5 / 1001, tol: 0.0005, resolucao: '[100000//1 + 1000] = 99,9.' },
        { pergunta: 'Amp-op de fT = 1 MHz em não inversor de ganho 101. Qual é a banda?', unidade: 'Hz', resposta: 1e6 / 101, resolucao: '[10^{6}//101] = 9,9 kHz.' }] },
    { id: 'osciladores', titulo: 'Osciladores senoidais', teoria: [
      'O oscilador é uma malha com ganho exatamente 1 e fase zero numa única frequência. É o critério de Barkhausen:',
      '= A·β = 1',
      'Na ponte de Wien a rede RC série e paralelo devolve um terço do sinal, sem defasar, em:',
      '= f_0 = [1//2·π·R·C],   β = [1//3]',
      'O amplificador precisa então de ganho 3. Na prática se parte com um pouco mais e algo não linear, como diodos, reduz o ganho quando a amplitude cresce. O oscilador de deslocamento de fase e os LC (Colpitts, Hartley) seguem a mesma ideia.'],
      pratica: { texto: 'Ponte de Wien de 1,59 kHz. Rode: a oscilação nasce do nada, cresce e os diodos a seguram. Apague os dois diodos e veja a saída crescer até saturar.', projeto: () => monta('Ponte de Wien', [['ampop', 0, 0, 0, { modelo: 'TL072' }], ['resistor', 0, -80, 0, { r: 15000 }], ['resistor', -120, -80, 0, { r: 1e4 }], ['resistor', 140, -80, 0, { r: 1e4 }], ['diodo', 140, -140], ['diodo', 140, -200, 2], ['capacitor', 0, 120, 0, { c: 1e-8 }], ['resistor', 120, 120, 0, { r: 1e4 }], ['resistor', -140, 60, 1, { r: 1e4 }], ['capacitor', -260, 60, 1, { c: 1e-8 }], ['canal', 260, 40, 1], ['terra', -160, -40], ['terra', -140, 140], ['terra', 260, 120]],
        ['resistor2.b resistor1.a', 'ampop1.− resistor1.a -60,-80', 'resistor2.a terra1.terra', 'resistor1.b resistor3.a', 'diodo1.a resistor3.a', 'diodo1.b resistor3.b', 'diodo2.b diodo1.a', 'diodo2.a diodo1.b', 'resistor3.b ampop1.saída 180,0', 'capacitor1.b resistor4.a', 'resistor4.b ampop1.saída 180,120 180,0', 'capacitor1.a ampop1.+ -60,120', 'resistor5.a ampop1.+', 'capacitor2.a resistor5.a', 'capacitor2.b resistor5.b', 'resistor5.b terra2.terra', 'canal1.+ ampop1.saída 260,0', 'canal1.− terra3.terra'], { osc: { base: 5e-4 } }) },
      exercicios: [
        { pergunta: 'Ponte de Wien com R = 10 kΩ e C = 10 nF. Em que frequência oscila?', unidade: 'Hz', resposta: 1e4 / 2 / PI, resolucao: '[1//2π · 10^{4} · 10^{−8}] = 1592 Hz.' },
        { pergunta: 'Com Rg = 10 kΩ, que resistor de realimentação dá o ganho exato de oscilação?', unidade: 'Ω', resposta: 20000, resolucao: '1 + [R_f//10] = 3, logo R_f = 20 kΩ.' }] },
    { id: 'ondas', titulo: 'Schmitt e geradores de onda', teoria: [
      'Com realimentação positiva o amp-op vira comparador com memória. A saída só troca quando a entrada passa de um limite, e volta em outro. É a histerese, que evita disparos por ruído.',
      '= limites = ±V_{sat}·[R_1//R_1 + R_2]',
      'Juntando um RC que segue a saída, o circuito se dispara sozinho e gera onda quadrada:',
      '= T = 2·R·C·ln(1 + [2·R_1//R_2])',
      'O capacitor mostra uma onda quase triangular. Trocando o RC por um integrador ela fica triangular de verdade.'],
      pratica: { texto: 'Astável com resistores iguais e RC de 1 ms. O canal 1 é a saída e o canal 2, o capacitor, que vai de um limite ao outro. Meça o período com os cursores.', projeto: () => monta('Astável com amp-op', [['ampop', 0, 0, 0, { modelo: 'TL072' }], ['resistor', 0, -80, 0, { r: 1e4 }], ['capacitor', -160, 20, 1, { c: 1e-7 }], ['resistor', 0, 100, 0, { r: 1e4 }], ['resistor', -60, 180, 1, { r: 1e4 }], ['canal', 160, 40, 1], ['canal', -260, 20, 1], ['terra', -160, 100], ['terra', -60, 260], ['terra', 160, 120], ['terra', -260, 100]],
        ['ampop1.− resistor1.a -60,-80', 'resistor1.b ampop1.saída 60,-80', 'capacitor1.a ampop1.−', 'capacitor1.b terra1.terra', 'resistor2.a ampop1.+ -60,100', 'resistor2.b ampop1.saída 60,100', 'resistor3.a ampop1.+', 'resistor3.b terra2.terra', 'canal1.+ ampop1.saída', 'canal1.− terra3.terra', 'canal2.+ capacitor1.a', 'canal2.− terra4.terra'], { osc: { base: 5e-4 } }) },
      exercicios: [
        { pergunta: 'Schmitt com saída de ±13,5 V e R1 = R2. Qual é o limite positivo?', unidade: 'V', resposta: 6.75, resolucao: '13,5 · ½ = 6,75 V.' },
        { pergunta: 'Astável com R = 10 kΩ, C = 100 nF e R1 = R2. Qual é o período?', unidade: 's', resposta: 2e-3 * Math.log(3), resolucao: 'T = 2 · 10^{−3} · ln 3 = 2,197 ms, uns 455 Hz.' }] },
    { id: 'potencia', titulo: 'Amplificadores classe A, B e AB', teoria: [
      'Na classe A o transistor conduz o tempo todo: distorce pouco e rende no máximo 25 % com carga resistiva direta. Na classe B dois transistores se revezam, um para cada semiciclo.',
      '= P_o = [V_p^2//2·R_L],   P_{fonte} = [2·V_{CC}·V_p//π·R_L]',
      '= classe B:  η = [π//4]·[V_p//V_{CC}],  no máximo 78,5 %',
      'Perto do zero nenhum dos dois conduz, porque falta V_{BE}: é a distorção de cruzamento. A classe AB resolve com uma pequena corrente de repouso, dada por dois diodos ou por um multiplicador de V_{BE}.'],
      pratica: { texto: 'Par NPN e PNP em classe B com ±12 V e 8 Ω. Rode e compare os dois canais: a saída perde 0,7 V e tem um degrau no zero. Reduza a amplitude para 1 V e a distorção toma conta.', projeto: () => monta('Classe B', [['fonte', -340, -60, 1, { v: 12 }], ['fonte', -340, 60, 1, { v: 12 }], ['gerador', -140, 40, 1, { amp: 5, f: 1000 }], ['npn', 0, -40], ['pnp', 0, 40], ['resistor', 150, 40, 1, { r: 8 }], ['canal', 240, 40, 1], ['canal', -210, 40, 1], ['terra', -400, 40], ['terra', -140, 120], ['terra', 150, 120]],
        ['fonte1.+ npn1.C -340,-100 -340,-120 20,-120', 'fonte1.− fonte2.+', 'fonte2.+ terra1.terra', 'fonte2.− pnp1.C -340,160 20,160', 'gerador1.+ npn1.B -40,0', 'npn1.B pnp1.B', 'npn1.E pnp1.E', 'npn1.E resistor1.a', 'resistor1.b terra3.terra', 'gerador1.− terra2.terra', 'canal1.+ resistor1.a', 'canal1.− resistor1.b', 'canal2.+ gerador1.+', 'canal2.− gerador1.−'], { osc: { base: 2e-4 } }) },
      exercicios: [
        { pergunta: 'Classe B com ±12 V, 8 Ω e pico de 10 V na carga. Que potência chega à carga?', unidade: 'W', resposta: 6.25, resolucao: 'P_o = [10^2//2 · 8] = 6,25 W.' },
        { pergunta: 'Que potência as fontes entregam?', unidade: 'W', resposta: 240 / 8 / PI, resolucao: '[2 · 12 · 10//π · 8] = 9,55 W.' },
        { pergunta: 'Qual é o rendimento, em %?', unidade: '%', resposta: (100 * PI * 10) / 48, resolucao: '[π//4] · [10//12] = 65,4 %.' }] },
  ],
};
