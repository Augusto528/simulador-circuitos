// Lições de Conversão Eletromecânica de Energia e de Eletrônica de Potência I. Mesmas regras de licoes.ts.
import { EXEMPLOS, monta, type P } from './exemplos.ts';
import type { Licao } from './licoes.ts';
import type { Projeto } from './projeto.ts';

const PI = Math.PI, MU0 = 4e-7 * PI, VM = 127 * Math.SQRT2;
type Extra = Parameters<typeof monta>[3];
const angulo = (alfa: number, ini = 0) => ({ modo: 'angulo', alfa, ini });

/** Ponte monofásica de diodos (alfa < 0) ou de tiristores. A carga vai do trilho de cima para o de baixo. */
function ponte(nome: string, alfa: number, carga: P[], fios: string[], mais?: Extra): Projeto {
  const d = alfa < 0, el = d ? 'diodo' : 'scr', [a, k] = d ? ['a', 'b'] : ['A', 'K'], v = (ini: number) => (d ? {} : angulo(alfa, ini));
  return monta(nome, [['gerador', -160, 0, 1, { amp: 179.6, f: 60 }], [el, 0, -80, 3, v(0)], [el, 120, -80, 3, v(180)], [el, 0, 80, 3, v(180)], [el, 120, 80, 3, v(0)], ['terra', 240, 160], ['canal', 380, 0, 1], ['canal', -260, 0, 1], ...carga],
    [`gerador1.+ ${el}1.${a}`, `gerador1.− ${el}2.${a} -60,40 -60,0 120,0`, `${el}1.${a} ${el}3.${k}`, `${el}2.${a} ${el}4.${k}`, `${el}1.${k} ${el}2.${k}`, `${el}3.${a} ${el}4.${a}`, `terra1.terra ${el}4.${a} 240,120`, `canal1.+ ${el}2.${k} 380,-120`, `canal1.− terra1.terra 380,120 240,120`, 'canal2.+ gerador1.+', 'canal2.− gerador1.−', ...fios.map((f) => f.replace('TOPO', `${el}2.${k}`))], mais);
}
/** Ponte trifásica de seis pulsos com carga RL. */
function seis(nome: string, alfa: number, mais?: Extra): Projeto {
  const d = alfa < 0, el = d ? 'diodo' : 'scr', [a, k] = d ? ['a', 'b'] : ['A', 'K'], x = [0, 120, 240];
  return monta(nome, [['trifasica', -220, 0, 0, { u: 220 }], ...[30, 150, 270].map((ini, i): P => [el, x[i], -100, 3, d ? {} : angulo(alfa, ini)]), ...[210, 330, 90].map((ini, i): P => [el, x[i], 100, 3, d ? {} : angulo(alfa, ini)]), ['resistor', 360, -60, 1, { r: 10 }], ['indutor', 360, 60, 1, { l: 0.05 }], ['terra', 360, 180], ['canal', 480, 0, 1]],
    [...['A', 'B', 'C'].flatMap((f, i) => [`trifasica1.${f} ${el}${i + 1}.${a} ${x[i]},${-40 + 40 * i}`, `${el}${i + 1}.${a} ${el}${i + 4}.${k}`]), `${el}1.${k} ${el}2.${k}`, `${el}2.${k} ${el}3.${k}`, `${el}4.${a} ${el}5.${a}`, `${el}5.${a} ${el}6.${a}`, `${el}3.${k} resistor1.a 360,-140`, 'resistor1.b indutor1.a', `indutor1.b ${el}6.${a} 360,140`, 'terra1.terra indutor1.b', `canal1.+ ${el}3.${k} 480,-140`, `canal1.− terra1.terra 480,140 360,140`], mais);
}
const PWM = (ciclo: number, f = 5000) => ({ onda: 'quadrada', amp: 5, dc: 5, f, ciclo }), CHAVE = { k: 20 };
const buck = (d = 50) => monta('Conversor buck', [['fonte', -240, 60, 1, { v: 24 }], ['nmos', -120, 40, 3, CHAVE], ['gerador', -120, 160, 0, PWM(d)], ['diodo', 0, 60, 3], ['indutor', 80, 20, 0, { l: 1e-3 }], ['capacitor', 160, 60, 1, { c: 1e-4 }], ['resistor', 280, 60, 1, { r: 6 }], ['canal', 380, 60, 1], ['canal', 80, -60], ['terra', -240, 140]],
  ['fonte1.+ nmos1.D', 'nmos1.G gerador1.+ -120,120 -160,120', 'nmos1.S gerador1.−', 'nmos1.S diodo1.b', 'diodo1.b indutor1.a', 'indutor1.b capacitor1.a', 'capacitor1.a resistor1.a', 'canal1.+ resistor1.a', 'canal1.− resistor1.b', 'resistor1.b capacitor1.b', 'capacitor1.b diodo1.a', 'diodo1.a fonte1.−', 'terra1.terra fonte1.−', 'canal2.+ indutor1.a', 'canal2.− indutor1.b'], { osc: { base: 1e-4 } });
const boost = (d = 50) => monta('Conversor boost', [['fonte', -320, 60, 1, { v: 12 }], ['indutor', -220, 20, 0, { l: 1e-3 }], ['nmos', -60, 60, 0, CHAVE], ['gerador', -160, 100, 1, PWM(d)], ['diodo', 110, 20], ['capacitor', 200, 60, 1, { c: 2.2e-4 }], ['resistor', 320, 60, 1, { r: 24 }], ['canal', 420, 60, 1], ['terra', -160, 180]],
  ['fonte1.+ indutor1.a', 'indutor1.b nmos1.D', 'nmos1.D diodo1.a', 'gerador1.+ nmos1.G', 'gerador1.− nmos1.S -40,140', 'fonte1.− gerador1.− -320,140', 'diodo1.b capacitor1.a', 'capacitor1.a resistor1.a', 'resistor1.a canal1.+', 'canal1.− resistor1.b', 'resistor1.b capacitor1.b', 'capacitor1.b nmos1.S 200,140 -40,140', 'terra1.terra gerador1.−'], { osc: { base: 1e-4 } });
const flyback = (d = 40) => monta('Conversor flyback', [['fonte', -300, 60, 1, { v: 24 }], ['acoplados', -60, 0, 0, { l1: 1e-3, l2: 2.5e-4, k: 1, r: 0.02 }], ['nmos', -120, 80, 0, CHAVE], ['gerador', -220, 120, 1, PWM(d)], ['diodo', 60, 20], ['capacitor', 140, 60, 1, { c: 4.7e-4 }], ['resistor', 260, 60, 1, { r: 5 }], ['canal', 350, 60, 1], ['terra', -220, 200], ['terra', 140, 140]],
  ['fonte1.+ acoplados1.P1 -300,-20', 'acoplados1.P2 nmos1.D', 'gerador1.+ nmos1.G', 'gerador1.− nmos1.S -100,160', 'fonte1.− gerador1.− -300,160', 'terra1.terra gerador1.−', 'acoplados1.S2 diodo1.a', 'diodo1.b capacitor1.a', 'capacitor1.a resistor1.a', 'resistor1.a canal1.+', 'canal1.− resistor1.b', 'resistor1.b capacitor1.b', 'acoplados1.S1 capacitor1.b 0,-20 0,100', 'terra2.terra capacitor1.b'], { osc: { base: 1e-4 } });
const trafoSimples = () => monta('Transformador ideal', [['gerador', -330, 20, 1, { amp: 179.6, f: 60 }], ['amperimetro', -150, -20, 0, { modo: 'rms' }], ['trafo', 0, 0], ['resistor', 120, 20, 1, { r: 6 }], ['voltimetro', 220, 20, 1, { modo: 'rms' }], ['canal', 370, 20, 1], ['terra', -330, 100], ['terra', 120, 100]],
  ['gerador1.+ amperimetro1.+', 'amperimetro1.− trafo1.P1', 'gerador1.− trafo1.P2 -80,60 -80,20', 'trafo1.S1 resistor1.a', 'trafo1.S2 resistor1.b 80,20 80,60', 'voltimetro1.+ resistor1.a', 'voltimetro1.− resistor1.b', 'canal1.+ voltimetro1.+', 'canal1.− voltimetro1.−', 'terra1.terra gerador1.−', 'terra2.terra resistor1.b'], { osc: { base: 5e-3 } });

export const POTENCIA: Record<string, Licao[]> = {
  ELE15946: [
    { id: 'magneticos', titulo: 'Circuitos magnéticos e indutância', teoria: [
      'Um núcleo se resolve como um circuito: a força magnetomotriz N·I faz o papel da tensão, o fluxo Φ o da corrente, e a relutância o da resistência.',
      '= N·I = ℛ·Φ,   ℛ = [l//µ·A]',
      '= L = [N^2//ℛ],   B = [Φ//A]',
      'O ferro tem µ milhares de vezes maior que o ar. Se há um entreferro, mesmo de 1 mm, ele costuma mandar na conta: a relutância do ferro pode ser desprezada.',
      '= energia:  W = ½·L·I^2'],
      pratica: { texto: 'Indutor de 100 espiras, com entreferro de 1 mm e área de 4 cm²: L = 5,03 mH. Rode e meça no canal 1 a subida da corrente em 50 Ω. A constante de tempo L/R sai perto de 0,1 ms.', projeto: () => monta('Indutor com entreferro', [['gerador', -240, 60, 1, { onda: 'quadrada', amp: 5, dc: 5, f: 500 }], ['indutor', -60, 20, 0, { l: 5.027e-3 }], ['resistor', 60, 60, 1, { r: 50 }], ['canal', 180, 60, 1], ['terra', -240, 140]],
        ['gerador1.+ indutor1.a', 'indutor1.b resistor1.a', 'resistor1.b gerador1.−', 'canal1.+ resistor1.a', 'canal1.− resistor1.b', 'terra1.terra gerador1.−'], { osc: { base: 2e-4 } }) },
      exercicios: [
        { pergunta: 'Entreferro de 1 mm, área de 4 cm² e 100 espiras, desprezando o ferro. Quanto vale L?', unidade: 'H', resposta: (1e4 * MU0 * 4e-4) / 1e-3, resolucao: 'ℛ = [10^{−3}//4π · 10^{−7} · 4 · 10^{−4}] = 1,989 · 10^{6} A/Wb e L = [100^2//ℛ] = 5,03 mH.' },
        { pergunta: 'Com 2 A nesse indutor, qual é a densidade de fluxo B no entreferro, em tesla?', unidade: '', resposta: (MU0 * 200) / 1e-3, resolucao: 'B = [µ_0·N·I//g] = [4π · 10^{−7} · 200//10^{−3}] = 0,2513 T.' },
        { pergunta: 'E a energia guardada?', unidade: 'J', resposta: 0.5 * ((1e4 * MU0 * 4e-4) / 1e-3) * 4, resolucao: 'W = ½ · 5,027 · 10^{−3} · 2^2 = 0,01005 J, ou 10,05 mJ.' }] },
    { id: 'trafo-ideal', titulo: 'O transformador ideal', teoria: [
      'Os dois enrolamentos abraçam o mesmo fluxo, então as tensões seguem as espiras. Sem perdas, a potência que entra é a que sai, e as correntes seguem a relação inversa.',
      '= a = [N_1//N_2] = [V_1//V_2] = [I_2//I_1]',
      'Visto do primário, tudo o que está no secundário muda pelo quadrado da relação:',
      '= Z′ = a^2·Z',
      'Os pontos marcam os terminais que ficam positivos ao mesmo tempo. O transformador não passa corrente contínua.'],
      pratica: { texto: 'Transformador de 127 V para 12 V com 6 Ω. Rode e compare a corrente do primário com a do secundário (2 A). Troque a carga e veja o primário acompanhar.', projeto: trafoSimples },
      exercicios: [
        { pergunta: 'Transformador ideal de 127:12 V com carga de 6 Ω. Qual é a corrente eficaz no primário?', unidade: 'A', resposta: (2 * 12) / 127, resolucao: 'I_2 = [12//6] = 2 A e I_1 = 2 · [12//127] = 0,189 A.' },
        { pergunta: 'Quanto vale essa carga vista do primário?', unidade: 'Ω', resposta: 6 * (127 / 12) ** 2, resolucao: 'Z′ = [127//12]^2 · 6 = 672 Ω.' }] },
    { id: 'trafo-real', titulo: 'O transformador real e os ensaios', teoria: [
      'O circuito equivalente junta a resistência e a dispersão de cada enrolamento, em série, e em paralelo a perda no ferro R_c e a magnetização X_m.',
      'Ensaio em vazio, com tensão nominal: a corrente é pequena e a potência lida é quase só a do ferro.',
      '= R_c = [V^2//P_{vazio}]',
      'Ensaio em curto, com tensão reduzida até dar a corrente nominal: a potência é a do cobre.',
      '= R_{eq} = [P_{curto}//I^2],   Z_{eq} = [V_{curto}//I],   X_{eq} = √(Z_{eq}^2 − R_{eq}^2)',
      'Regulação é quanto a tensão cai entre vazio e carga:',
      '= Reg = [V_{vazio} − V_{carga}//V_{carga}]'],
      pratica: { texto: 'Modelo real de 127:12 V, com o secundário aberto. Rode: o wattímetro mostra a perda no ferro, perto de 8 W. Feche a chave para ligar a carga e veja a tensão do secundário cair.', projeto: () => monta('Ensaio do transformador', [['gerador', -450, 20, 1, { amp: 179.6, f: 60 }], ['amperimetro', -270, -20, 0, { modo: 'rms' }], ['wattimetro', -120, -20], ['trafo', 0, 0, 0, { modelo: 'real' }], ['voltimetro', 90, 20, 1, { modo: 'rms' }], ['chave', 270, -20], ['resistor', 350, 20, 1, { r: 2 }], ['terra', -450, 100], ['terra', 90, 100]],
        ['gerador1.+ amperimetro1.+', 'amperimetro1.− wattimetro1.I+', 'wattimetro1.V+ wattimetro1.I+ -160,-60', 'wattimetro1.I− trafo1.P1', 'wattimetro1.V− trafo1.P2', 'gerador1.− wattimetro1.V− -120,60', 'trafo1.S1 voltimetro1.+', 'trafo1.S2 voltimetro1.− 60,20 60,60', 'voltimetro1.+ chave1.a', 'chave1.b resistor1.a', 'resistor1.b voltimetro1.−', 'terra1.terra gerador1.−', 'terra2.terra voltimetro1.−']) },
      exercicios: [
        { pergunta: 'Em vazio, com 127 V, um transformador consome 8,06 W. Quanto vale Rc?', unidade: 'Ω', resposta: 127 ** 2 / 8.06, tol: 0.02, resolucao: 'R_c = [127^2//8,06] = 2001 Ω, desprezando a queda na resistência do primário.' },
        { pergunta: 'Em curto, 9,6 V fazem passar 2 A com 17 W. Qual é a resistência equivalente?', unidade: 'Ω', resposta: 4.25, resolucao: 'R_{eq} = [17//2^2] = 4,25 Ω.' },
        { pergunta: 'E a reatância equivalente?', unidade: 'Ω', resposta: Math.sqrt(4.8 ** 2 - 4.25 ** 2), resolucao: 'Z_{eq} = [9,6//2] = 4,8 Ω e X_{eq} = √(4,8^2 − 4,25^2) = 2,23 Ω.' },
        { pergunta: 'O secundário dá 12 V em vazio e 11,2 V com carga. Qual é a regulação, em %?', unidade: '%', resposta: (0.8 / 11.2) * 100, resolucao: '[12 − 11,2//11,2] = 7,14 %.' }] },
    { id: 'pu', titulo: 'Sistema por unidade', teoria: [
      'Em por unidade (pu) cada grandeza é dividida por uma base. Escolha a potência e a tensão; o resto sai delas:',
      '= I_b = [S_b//V_b],   Z_b = [V_b^2//S_b]',
      '= valor em pu = [valor real//base]',
      'Com a tensão de base trocada pela relação do transformador, a impedância em pu é a mesma dos dois lados, e o transformador ideal some do desenho.',
      'A corrente de curto fica imediata: com tensão nominal, vale 1 dividido pela impedância em pu.'],
      pratica: { texto: 'Transformador de 220 V e 10 kVA em curto. A impedância de 0,05 pu aparece aqui como uma resistência de 0,242 Ω. Rode e leia a corrente: 20 vezes a nominal.', projeto: () => monta('Curto em por unidade', [['gerador', -240, 60, 1, { amp: 311.13, f: 60 }], ['resistor', -60, 20, 0, { r: 0.242 }], ['amperimetro', 60, 60, 1, { modo: 'rms' }], ['terra', -240, 140]], ['gerador1.+ resistor1.a', 'resistor1.b amperimetro1.+', 'amperimetro1.− gerador1.−', 'terra1.terra gerador1.−']) },
      exercicios: [
        { pergunta: 'Base de 220 V e 10 kVA. Quanto vale a impedância de base?', unidade: 'Ω', resposta: 4.84, resolucao: 'Z_b = [220^2//10000] = 4,84 Ω.' },
        { pergunta: 'Com impedância de 0,05 pu e tensão nominal, qual é a corrente de curto?', unidade: 'A', resposta: 1e4 / 220 / 0.05, resolucao: 'I = [1//0,05] = 20 pu, e I_b = [10000//220] = 45,45 A. Dá 909 A.' }] },
    { id: 'trifasico', titulo: 'Transformadores em circuitos trifásicos', teoria: [
      'Três transformadores monofásicos formam um banco trifásico. Cada lado pode ser ligado em estrela (Y) ou em triângulo (Δ).',
      '= em Y:  V_L = √3·V_f,  I_L = I_f',
      '= em Δ:  V_L = V_f,  I_L = √3·I_f',
      'Em Δ–Y a relação entre as tensões de linha ganha um √3, e as tensões de linha dos dois lados ficam defasadas de 30°. Por isso não se põe em paralelo um banco Δ–Y com um Y–Y.'],
      pratica: { texto: 'Banco Δ–Y com três transformadores de 220:127 V. O canal 1 é uma tensão de linha do secundário e o canal 2, a do primário. As duas têm o mesmo valor eficaz, com 30° entre elas. Meça com os cursores: 30° são 1,39 ms.', projeto: () => monta('Banco Δ–Y', [['trifasica', -280, 0, 0, { u: 220 }], ...[-160, 0, 160].map((y): P => ['trafo', 0, y, 0, { v1: 220, v2: 127 }]), ...[-180, -20, 140].map((y): P => ['resistor', 240, y, 0, { r: 50 }]), ['terra', 280, 240], ['canal', 140, -100, 1], ['canal', -120, -100, 1]],
        ['trifasica1.A trafo1.P1 -200,-40 -200,-180', 'trafo3.P2 trifasica1.A -220,180 -220,-40', 'trifasica1.B trafo2.P1 -120,0 -120,-20', 'trafo1.P2 trafo2.P1 -80,-140 -80,-20', 'trifasica1.C trafo3.P1 -160,40 -160,140', 'trafo2.P2 trafo3.P1 -80,20 -80,140', ...[1, 2, 3].map((i) => `trafo${i}.S1 resistor${i}.a`), 'trafo1.S2 trafo2.S2 80,-140 80,20', 'trafo2.S2 trafo3.S2 80,20 80,180', 'trafo3.S2 resistor3.b 280,180', 'resistor1.b resistor2.b', 'resistor2.b resistor3.b', 'terra1.terra resistor3.b', 'canal1.+ trafo1.S1 140,-180', 'canal1.− trafo2.S1 140,-20', 'canal2.+ trafo1.P1 -120,-180', 'canal2.− trafo2.P1 -120,-20'], { osc: { base: 2e-3 } }) },
      exercicios: [
        { pergunta: 'Banco Δ–Y de três transformadores 220:127 V, alimentado com 220 V de linha. Qual é a tensão de linha no secundário?', unidade: 'V', resposta: 127 * Math.sqrt(3), resolucao: 'Cada fase do secundário dá 127 V. Em Y, V_L = √3 · 127 = 220 V.' },
        { pergunta: 'Com 50 Ω por fase em Y no secundário, qual é a corrente de linha no primário?', unidade: 'A', resposta: ((127 / 50) * 127 / 220) * Math.sqrt(3), resolucao: 'Secundário: [127//50] = 2,54 A. No enrolamento do primário, 2,54 · [127//220] = 1,466 A, e na linha do Δ, √3 vezes: 2,54 A.' }] },
    { id: 'forca', titulo: 'Conversão eletromecânica: relés e eletroímãs', teoria: [
      'A força aparece porque o sistema quer aumentar a indutância. Com material linear:',
      '= F = ½·i^2·[dL//dx]',
      'No entreferro isso equivale a uma pressão que só depende de B:',
      '= F = [B^2·A//2·µ_0]',
      'Por isso o relé precisa de mais corrente para puxar a armadura do que para segurá-la: com o entreferro fechado, B é bem maior para a mesma corrente.'],
      pratica: { texto: 'Rode e toque no relé para ver a corrente da bobina. No app o contato fecha quando a corrente passa de um limite e só abre num limite menor, que é essa diferença entre puxar e segurar.', projeto: () => EXEMPLOS.map((e) => e.projeto()).find((p) => p.nome === 'Relé com transistor')! },
      exercicios: [
        { pergunta: 'Um polo de 1 cm² tem B = 1 T no entreferro. Que força ele faz, em newtons?', unidade: '', resposta: 1e-4 / 2 / MU0, resolucao: 'F = [1^2 · 10^{−4}//2 · 4π · 10^{−7}] = 39,8 N.' },
        { pergunta: 'A bobina tem 1000 espiras, 0,1 A e entreferro de 0,5 mm. Qual é B, desprezando o ferro, em tesla?', unidade: '', resposta: (MU0 * 100) / 5e-4, resolucao: 'B = [4π · 10^{−7} · 100//0,5 · 10^{−3}] = 0,2513 T.' }] },
    { id: 'maquina-cc', titulo: 'Máquina de corrente contínua', teoria: [
      'O condutor que se move no campo gera tensão, e o que leva corrente sofre força. Na máquina com fluxo constante as duas coisas têm a mesma constante k:',
      '= E = k·ω,   T = k·I',
      '= motor:  V = E + R_a·I',
      'Parado, o motor não tem E, e a corrente de partida só é limitada por R_a. Ao girar, E cresce e a corrente cai até o torque igualar o da carga.',
      'A máquina de indução e a síncrona, em corrente alternada trifásica, criam um campo que gira na velocidade 120·f/p rpm, com p polos.'],
      pratica: { texto: 'Motor de 12 V com carga. Rode, feche a chave e veja no canal a corrente, lida em 0,1 Ω: perto de 7,5 A na partida e 2 A depois. Toque no motor para mudar a carga.', projeto: () => monta('Partida de motor CC', [['fonte', -260, 60, 1, { v: 12 }], ['chave', -120, 20], ['motor', 0, 60, 1, { k: 0.03, r: 1.4, l: 1e-3, j: 2e-5, b: 2e-4 }], ['resistor', 0, 140, 1, { r: 0.1 }], ['canal', 150, 140, 1], ['terra', -260, 220]],
        ['fonte1.+ chave1.a', 'chave1.b motor1.+', 'motor1.− resistor1.a', 'resistor1.b fonte1.− -260,180', 'canal1.+ resistor1.a', 'canal1.− resistor1.b', 'terra1.terra fonte1.−'], { osc: { base: 2e-2 } }) },
      exercicios: [
        { pergunta: 'Motor com 12 V, Ra = 1,5 Ω e corrente de 2 A. Qual é a tensão gerada?', unidade: 'V', resposta: 9, resolucao: 'E = 12 − 1,5 · 2 = 9 V.' },
        { pergunta: 'Com k = 0,03 V·s/rad, a que velocidade ele gira?', unidade: 'rad/s', resposta: 300, resolucao: 'ω = [9//0,03] = 300 rad/s, ou 2865 rpm.' },
        { pergunta: 'Qual é a corrente no instante da partida?', unidade: 'A', resposta: 8, resolucao: 'Parado, E = 0 e I = [12//1,5] = 8 A.' },
        { pergunta: 'Velocidade do campo girante com 60 Hz e 4 polos, em rpm?', unidade: '', resposta: 1800, resolucao: 'n = [120 · 60//4] = 1800 rpm.' }] },
  ],
  ELE15960: [
    { id: 'nao-senoidal', titulo: 'Potência com ondas não senoidais', teoria: [
      'Com tensão senoidal e corrente distorcida, só a fundamental da corrente leva potência média. As harmônicas só aumentam o valor eficaz.',
      '= I = √(I_1^2 + I_2^2 + I_3^2 + …),   DHT = [√(I^2 − I_1^2)//I_1]',
      '= P = V·I_1·cos φ_1,   S = V·I',
      '= FP = [P//S] = [cos φ_1//√(1 + DHT^2)]',
      'O FP tem então duas causas: o atraso da fundamental e a distorção. Capacitor em paralelo só corrige a primeira.'],
      pratica: { texto: 'Um TRIAC em 90° corta metade de cada semiciclo de uma carga resistiva. O wattímetro mostra o fator de potência: perto de 0,7, mesmo sem indutor nenhum. Toque nele para ver potência ativa e aparente.', projeto: () => monta('Fator de potência com TRIAC', [['gerador', -450, 60, 1, { amp: 179.6, f: 60 }], ['amperimetro', -270, 20, 0, { modo: 'rms' }], ['wattimetro', -120, 20, 0, { modo: 'fp' }], ['triac', 0, 20, 0, angulo(90)], ['resistor', 120, 60, 1, { r: 20 }], ['canal', 240, 60, 1], ['terra', -450, 140]],
        ['gerador1.+ amperimetro1.+', 'amperimetro1.− wattimetro1.I+', 'wattimetro1.V+ wattimetro1.I+ -160,-20', 'wattimetro1.I− triac1.MT2', 'triac1.MT1 resistor1.a', 'resistor1.b wattimetro1.V− -120,100', 'wattimetro1.V− gerador1.− -120,100', 'canal1.+ resistor1.a', 'canal1.− resistor1.b', 'terra1.terra gerador1.−'], { osc: { base: 5e-3 } }) },
      exercicios: [
        { pergunta: 'Tensão de 127 V, fundamental da corrente de 4 A em fase e DHT de 50 %. Qual é a corrente eficaz?', unidade: 'A', resposta: 4 * Math.sqrt(1.25), resolucao: 'I = 4 · √(1 + 0,5^2) = 4,472 A.' },
        { pergunta: 'E o fator de potência?', unidade: '', resposta: 1 / Math.sqrt(1.25), resolucao: 'FP = [1//√1,25] = 0,894.' }] },
    { id: 'semicondutores', titulo: 'Semicondutores de potência', teoria: [
      'O diodo liga e desliga sozinho. O tiristor (SCR) liga com um pulso de corrente na porta e só apaga quando a corrente principal chega perto de zero. O TRIAC faz isso nos dois sentidos. O MOSFET e o IGBT ligam e desligam pelo comando.',
      'As perdas viram calor e definem o dissipador. Em condução, com queda V_0 e resistência r:',
      '= P_c = V_0·I_{med} + r·I_{ef}^2',
      'Na comutação, a cada troca, tensão e corrente existem juntas por um instante:',
      '= P_s ≈ ½·V·I·(t_{liga} + t_{desliga})·f'],
      pratica: { texto: 'Rode e feche a chave: nada acontece, o SCR está cortado. Aperte o botão da porta uma vez: ele conduz e continua conduzindo. Só apaga quando você abre a chave.', projeto: () => monta('Tiristor em corrente contínua', [['fonte', -280, 60, 1, { v: 12 }], ['chave', -160, -20], ['resistor', -40, -20, 0, { r: 100 }], ['scr', 60, 60, 1], ['botao', -160, 80], ['resistor', -40, 80, 0, { r: 1000 }], ['canal', 160, 60, 1], ['terra', -280, 140]],
        ['fonte1.+ chave1.a', 'chave1.b resistor1.a', 'resistor1.b scr1.A', 'botao1.a chave1.a', 'botao1.b resistor2.a', 'resistor2.b scr1.G', 'scr1.K fonte1.−', 'canal1.+ scr1.A', 'canal1.− scr1.K', 'terra1.terra fonte1.−'], { osc: { base: 0.2 } }) },
      exercicios: [
        { pergunta: 'Diodo com V0 = 0,9 V e r = 10 mΩ conduz meias senoides de 20 A de pico. Qual é a perda em condução?', unidade: 'W', resposta: (0.9 * 20) / PI + 1, resolucao: 'I_{med} = [20//π] = 6,37 A e I_{ef} = [20//2] = 10 A. P = 0,9 · 6,37 + 0,01 · 100 = 6,73 W.' },
        { pergunta: 'Um transistor chaveia 400 V e 10 A a 50 kHz, com 100 ns para ligar e 100 ns para desligar. Qual é a perda de comutação?', unidade: 'W', resposta: 20, resolucao: 'P = ½ · 400 · 10 · 200 · 10^{−9} · 50000 = 20 W.' }] },
    { id: 'diodo-mono', titulo: 'Retificadores monofásicos a diodo', teoria: [
      '= meia onda:  V_{med} = [V_m//π]',
      '= onda completa:  V_{med} = [2·V_m//π] ≈ 0,9·V_{ef}',
      'A onda completa sai de uma ponte de quatro diodos ou de um transformador com tap e dois diodos. Na ponte cada diodo aguenta V_m reversos, e no tap, 2·V_m.',
      'Com capacitor grande na saída a tensão fica perto do pico, com ondulação aproximada:',
      '= ΔV ≈ [I//2·f·C]',
      'Em troca, a rede entrega a corrente em pulsos estreitos e altos, com muita harmônica.'],
      pratica: { texto: 'Transformador com tap, dois diodos e capacitor. Rode e meça a ondulação. Depois troque C1 por 220 µF e compare com a fórmula.', projeto: () => monta('Retificador com tap', [['gerador', -240, 20, 1, { amp: 179.6, f: 60 }], ['trafoTap', 0, 0], ['diodo', 120, -40], ['diodo', 120, 40], ['capacitor', 240, 0, 1, { c: 2.2e-3 }], ['resistor', 360, 0, 1, { r: 16 }], ['canal', 470, 0, 1], ['terra', -240, 100], ['terra', 240, 140]],
        ['gerador1.+ trafoTap1.P1', 'gerador1.− trafoTap1.P2 -80,60 -80,20', 'trafoTap1.S1 diodo1.a', 'trafoTap1.S2 diodo2.a', 'diodo1.b diodo2.b', 'diodo1.b capacitor1.a', 'capacitor1.a resistor1.a', 'canal1.+ resistor1.a', 'canal1.− resistor1.b', 'resistor1.b capacitor1.b', 'trafoTap1.CT capacitor1.b 60,0 60,100 240,100', 'terra1.terra gerador1.−', 'terra2.terra capacitor1.b'], { osc: { base: 5e-3 } }) },
      exercicios: [
        { pergunta: 'Ponte de diodos ideais em 127 V eficazes, carga resistiva. Qual é a tensão média?', unidade: 'V', resposta: (2 * VM) / PI, resolucao: 'V_m = 127 · √2 = 179,6 V e V_{med} = [2 · 179,6//π] = 114,3 V.' },
        { pergunta: 'Onda completa em 60 Hz com 2200 µF e carga de 1 A. Qual é a ondulação aproximada?', unidade: 'V', resposta: 1 / (120 * 2.2e-3), resolucao: 'ΔV = [1//2 · 60 · 0,0022] = 3,79 V. O valor real é um pouco menor, porque o capacitor não descarrega o semiciclo inteiro.' }] },
    { id: 'diodo-tri', titulo: 'Retificador trifásico de seis pulsos', teoria: [
      'Na ponte trifásica conduzem sempre dois diodos: o da fase mais positiva e o da mais negativa. A saída segue os topos das tensões de linha.',
      '= V_{med} = [3·√2//π]·V_L ≈ 1,35·V_L',
      'A saída tem seis pulsos por período, então a ondulação é pequena e fica em 6·f. Cada diodo conduz 120°.',
      'Com carga bem indutiva, a corrente da rede não tem harmônicas pares nem múltiplas de 3: sobram 5ª, 7ª, 11ª, 13ª, com amplitude 1/n da fundamental.'],
      pratica: { texto: 'Rode e conte seis pulsos em cada 16,7 ms. Toque em Espectro: a primeira raia da ondulação está em 360 Hz.', projeto: () => seis('Ponte trifásica a diodo', -1, { osc: { base: 2e-3 } }) },
      exercicios: [
        { pergunta: 'Ponte trifásica a diodo em 220 V de linha. Qual é a tensão média na saída?', unidade: 'V', resposta: (3 * Math.SQRT2 * 220) / PI, resolucao: '1,35 · 220 = 297 V.' },
        { pergunta: 'Em 60 Hz, qual é a frequência da ondulação?', unidade: 'Hz', resposta: 360, resolucao: '6 · 60 = 360 Hz.' }] },
    { id: 'scr-mono', titulo: 'Retificadores monofásicos controlados', teoria: [
      'O tiristor espera o disparo no ângulo α, contado do instante em que um diodo começaria a conduzir. Atrasar o disparo diminui a média.',
      '= meia onda, carga R:  V_{med} = [V_m//2·π]·(1 + cos α)',
      '= ponte semicontrolada:  V_{med} = [V_m//π]·(1 + cos α)',
      '= ponte controlada, corrente contínua:  V_{med} = [2·V_m//π]·cos α',
      'Na ponte toda de tiristores com carga indutiva a tensão fica negativa por um trecho, porque a corrente ainda não zerou. Com α acima de 90° e uma fonte no lado CC, ela devolve energia à rede.',
      'O circuito de comando precisa achar o zero da rede, contar α e entregar o pulso isolado a cada porta.'],
      pratica: { texto: 'Ponte com α = 60° e carga RL. Rode, espere a corrente assentar e veja os trechos negativos da saída. Troque α dos quatro tiristores para 30° e compare a média.', projeto: () => ponte('Ponte controlada', 60, [['resistor', 300, -60, 1, { r: 10 }], ['indutor', 300, 60, 1, { l: 0.1 }]], ['TOPO resistor1.a 300,-120', 'resistor1.b indutor1.a', 'indutor1.b terra1.terra 300,120 240,120'], { osc: { base: 5e-3 } }) },
      exercicios: [
        { pergunta: 'Ponte controlada em 127 V, corrente contínua na carga e α = 60°. Qual é a tensão média?', unidade: 'V', resposta: VM / PI, resolucao: '[2 · 179,6//π] · cos 60° = 114,3 · 0,5 = 57,2 V.' },
        { pergunta: 'Que α dá 100 V médios nessa ponte, em graus?', unidade: '°', resposta: (Math.acos((100 * PI) / 2 / VM) * 180) / PI, tol: 0.02, resolucao: 'cos α = [100//114,3] = 0,8746 e α = 29,0°.' },
        { pergunta: 'Meia onda controlada em 127 V com carga resistiva e α = 90°. Qual é a tensão média?', unidade: 'V', resposta: VM / 2 / PI, resolucao: '[179,6//2 · π] · (1 + 0) = 28,6 V.' }] },
    { id: 'scr-tri', titulo: 'Ponte trifásica controlada e conversor dual', teoria: [
      '= V_{med} = [3·√2//π]·V_L·cos α',
      'α conta a partir do cruzamento das tensões de fase, que fica 30° depois do zero da fase. Com α abaixo de 90° a ponte retifica; acima, com corrente ainda circulando e uma fonte no lado CC, ela funciona como inversor e manda energia para a rede.',
      'O conversor dual junta duas pontes em antiparalelo: uma dá corrente positiva e a outra, negativa. Com isso um motor CC acelera e freia nos dois sentidos. Os ângulos obedecem:',
      '= α_1 + α_2 = 180°'],
      pratica: { texto: 'Seis tiristores com α = 30°. Compare a forma de onda com a da ponte a diodo e troque o ângulo dos seis para 60°: a saída encosta no zero.', projeto: () => seis('Ponte trifásica controlada', 30, { osc: { base: 2e-3 } }) },
      exercicios: [
        { pergunta: 'Ponte trifásica controlada em 220 V de linha com α = 30°. Qual é a tensão média?', unidade: 'V', resposta: ((3 * Math.SQRT2 * 220) / PI) * Math.cos(PI / 6), resolucao: '297,1 · cos 30° = 257 V.' },
        { pergunta: 'E com α = 120°, funcionando como inversor?', unidade: 'V', resposta: (-3 * Math.SQRT2 * 220) / PI / 2, resolucao: '297,1 · cos 120° = −149 V.' }] },
    { id: 'gradador', titulo: 'Conversores CA-CA', teoria: [
      'O gradador controla quanto de cada semiciclo chega à carga, com um TRIAC ou dois tiristores em antiparalelo. É o dimmer e a partida suave de motores.',
      '= carga R:  V_{ef} = V·√(1 − [α//π] + [sen 2α//2·π])',
      'A frequência da saída é a da rede, mas a corrente ganha harmônicas ímpares e atrasa, o que derruba o fator de potência. Na versão trifásica cada fase tem o seu par de tiristores.',
      'Para cargas lentas, como fornos, controla-se por ciclos inteiros: liga alguns, desliga outros, sempre no zero.'],
      pratica: { texto: 'Dimmer com α = 60°. Rode e leia a tensão eficaz na carga. Mude α para 90° e 120° e compare com a fórmula.', projeto: () => monta('Dimmer com TRIAC', [['gerador', -220, 60, 1, { amp: 179.6, f: 60 }], ['triac', -60, 20, 0, angulo(60)], ['resistor', 60, 60, 1, { r: 100 }], ['voltimetro', 190, 60, 1, { modo: 'rms' }], ['canal', 350, 60, 1], ['terra', -220, 140]],
        ['gerador1.+ triac1.MT2', 'triac1.MT1 resistor1.a', 'resistor1.a voltimetro1.+', 'voltimetro1.+ canal1.+', 'canal1.− voltimetro1.−', 'voltimetro1.− resistor1.b', 'resistor1.b gerador1.−', 'terra1.terra gerador1.−'], { osc: { base: 5e-3 } }) },
      exercicios: [
        { pergunta: 'Dimmer em 127 V com carga resistiva e α = 90°. Qual é a tensão eficaz na carga?', unidade: 'V', resposta: 127 / Math.SQRT2, resolucao: 'Com sen 180° = 0, V_{ef} = 127 · √0,5 = 89,8 V.' },
        { pergunta: 'Nesse caso, que fração da potência máxima a carga recebe, em %?', unidade: '%', resposta: 50, resolucao: 'A potência vai com o quadrado: 0,707^2 = 50 %.' }] },
    { id: 'buck', titulo: 'Conversor CC-CC buck', teoria: [
      'A chave liga e desliga rápido, e o filtro LC entrega a média. Em regime, a tensão média no indutor é zero, e daí sai tudo:',
      '= V_o = D·V_i',
      '= ΔI_L = [V_i·D·(1 − D)//f·L]',
      'O diodo dá caminho à corrente do indutor quando a chave abre. Se ΔI_L/2 passar da corrente da carga, a corrente do indutor zera a cada ciclo (condução descontínua) e a saída sobe acima de D·V_i.'],
      pratica: { texto: 'Buck de 24 V para 12 V a 5 kHz. O canal 2 mostra a tensão no indutor: +12 V com a chave fechada e −12 V com ela aberta. Mude o ciclo alto do gerador e veja a saída acompanhar.', projeto: () => buck() },
      exercicios: [
        { pergunta: 'Buck ideal com 24 V na entrada e D = 0,4. Qual é a saída?', unidade: 'V', resposta: 9.6, resolucao: 'V_o = 0,4 · 24 = 9,6 V.' },
        { pergunta: 'Com 24 V, D = 0,5, 1 mH e 5 kHz, qual é a ondulação de corrente no indutor, de pico a pico?', unidade: 'A', resposta: 1.2, resolucao: 'ΔI = [24 · 0,5 · 0,5//5000 · 0,001] = 1,2 A.' }] },
    { id: 'boost', titulo: 'Conversores boost e buck-boost', teoria: [
      'No boost o indutor carrega direto da fonte com a chave fechada e, quando ela abre, se soma à fonte. A saída fica acima da entrada:',
      '= boost:  V_o = [V_i//1 − D]',
      '= buck-boost:  V_o = −V_i·[D//1 − D]',
      'Sem perdas a potência se conserva, então a corrente de entrada do boost é maior que a da saída na mesma proporção. Com D perto de 1 as perdas dominam e o ganho real despenca.'],
      pratica: { texto: 'Boost de 12 V para perto de 24 V. No começo a saída oscila, porque o capacitor parte vazio. Espere assentar e mude o ciclo alto para 40 %.', projeto: () => boost() },
      exercicios: [
        { pergunta: 'Boost ideal com 12 V e D = 0,5. Qual é a saída?', unidade: 'V', resposta: 24, resolucao: 'V_o = [12//0,5] = 24 V.' },
        { pergunta: 'Que D leva 12 V a 20 V?', unidade: '', resposta: 0.4, resolucao: '1 − D = [12//20] = 0,6, então D = 0,4.' },
        { pergunta: 'Esse boost entrega 1 A em 20 V. Sem perdas, qual é a corrente média de entrada?', unidade: 'A', resposta: 20 / 12, resolucao: 'I_i = [20 · 1//12] = 1,667 A.' }] },
    { id: 'isolados', titulo: 'Conversores CC-CC isolados', teoria: [
      'Um transformador de alta frequência isola a saída da rede e ajuda a chegar a tensões distantes da entrada.',
      'O flyback é um buck-boost com o indutor partido em dois enrolamentos. Com a chave fechada o núcleo guarda energia; quando ela abre, a energia sai pelo secundário:',
      '= flyback:  V_o = V_i·[N_2//N_1]·[D//1 − D]',
      'O forward é um buck com transformador: a energia passa direto enquanto a chave conduz, e um enrolamento extra desmagnetiza o núcleo.',
      '= forward:  V_o = V_i·[N_2//N_1]·D',
      'A dispersão do transformador real causa um pico de tensão na chave quando ela abre, e pede um circuito de proteção (snubber).'],
      pratica: { texto: 'Flyback de 24 V para uns 7 V, com relação 2:1 e D = 0,4. Repare nos pontos dos enrolamentos: o diodo só conduz com a chave aberta. Troque k para 0,98 e o app avisa do pico na chave.', projeto: () => flyback() },
      exercicios: [
        { pergunta: 'Flyback ideal com 24 V, N2/N1 = 0,5 e D = 0,4. Qual é a saída?', unidade: 'V', resposta: 8, resolucao: 'V_o = 24 · 0,5 · [0,4//0,6] = 8 V.' },
        { pergunta: 'Forward ideal com 311 V, N2/N1 = 0,1 e D = 0,4. Qual é a saída?', unidade: 'V', resposta: 12.44, resolucao: 'V_o = 311 · 0,1 · 0,4 = 12,4 V.' }] },
  ],
};
