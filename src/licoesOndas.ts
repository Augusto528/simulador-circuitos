// Lições de Eletromagnetismo I e II, do laboratório, de comunicações e do Laboratório de Controle. Mesmas regras de licoes.ts.
import { projetoPid } from './controle.ts';
import { monta } from './exemplos.ts';
import type { Licao } from './licoes.ts';
import { lerRacional } from './polinomio.ts';

const PI = Math.PI, C = 299792458, MU0 = 4e-7 * PI, EPS0 = 1 / (MU0 * C * C), K = 1 / (4 * PI * EPS0);
export const ONDULATORIO: Record<string, Licao[]> = {
  ELE15941: [
    { id: 'coulomb', titulo: 'Força e campo elétrico', teoria: [
      'Cargas de mesmo sinal se repelem e de sinais opostos se atraem, na direção da reta que as une:',
      '= F = [q_1·q_2//4·π·ε_0·r^2],   E = [F//q]',
      'A constante [1//4·π·ε_0] vale 8,988 · 10^{9}. O campo de várias cargas é a soma vetorial do de cada uma: some componentes, não módulos.',
      'As linhas de campo saem das cargas positivas e chegam às negativas. Onde se juntam, o campo é mais forte. Elas nunca se cruzam.'],
      pratica: { texto: 'Um dipolo de 2 nC e −2 nC. Troque a segunda carga por +2n e ache o ponto em que o campo se anula. Depois acrescente cargas.', ferramenta: 'campo', v: { y: 0.3 } },
      exercicios: [
        { pergunta: 'Duas cargas de 1 µC estão a 30 cm uma da outra. Qual é a força, em newtons?', unidade: '', resposta: (K * 1e-12) / 0.09, resolucao: '8,988 · 10^{9} · [10^{−12}//0,09] = 0,0999 N.' },
        { pergunta: 'Qual é o campo a 10 cm de uma carga de 5 nC, em V/m?', unidade: '', resposta: (K * 5e-9) / 0.01, resolucao: '8,988 · 10^{9} · [5 · 10^{−9}//0,01] = 4494.' },
        { pergunta: 'Cargas de 1 nC e 4 nC estão a 30 cm. A que distância da menor, em cm, o campo se anula?', unidade: '', resposta: 10, resolucao: '[1//x^2] = [4//(30 − x)^2] dá 30 − x = 2·x e x = 10.' }] },
    { id: 'gauss', titulo: 'Lei de Gauss', teoria: [
      'O fluxo do campo que sai de uma superfície fechada só depende da carga dentro dela:',
      '= ∮ D · dS = Q,   D = ε·E',
      'Com simetria, dá para tirar E da integral. Os três casos clássicos:',
      '= carga ou esfera: E = [Q//4·π·ε·r^2]',
      '= fio comprido: E = [ρ_L//2·π·ε·r]',
      '= plano grande: E = [ρ_S//2·ε]',
      'Dentro de um condutor em equilíbrio o campo é zero e a carga fica na superfície. É a gaiola de Faraday.'],
      pratica: { texto: 'Seis cargas iguais em linha imitam um fio. Ande com o ponto em y e veja o campo cair mais devagar que o de uma carga só, enquanto o ponto está perto do fio.', ferramenta: 'campo', v: { y: 0.05, x: 0 } },
      exercicios: [
        { pergunta: 'Um fio comprido tem 20 nC por metro. Qual é o campo a 5 cm dele, em V/m?', unidade: '', resposta: 20e-9 / (2 * PI * EPS0 * 0.05), resolucao: '[20 · 10^{−9}//2 · π · 8,854 · 10^{−12} · 0,05] = 7190.' },
        { pergunta: 'Entre duas placas grandes com cargas opostas de 1 µC por metro quadrado, qual é o campo, em V/m?', unidade: '', resposta: 1e-6 / EPS0, resolucao: 'Os dois planos somam: [ρ_S//ε_0] = [10^{−6}//8,854 · 10^{−12}] = 112941.' }] },
    { id: 'potencial', titulo: 'Potencial e energia', teoria: [
      'O potencial é o trabalho por carga para trazer uma carga de prova de longe. É escalar: basta somar.',
      '= V = [q//4·π·ε·r],   V_{AB} = ∫ E · dl,   E = −∇V',
      'As equipotenciais cortam as linhas de campo em ângulo reto. Andar por uma delas não custa energia.',
      'A energia para montar um par de cargas e a guardada no campo, por volume:',
      '= U = q_1·V_2,   u = [ε·E^2//2]'],
      pratica: { texto: 'Duas cargas iguais. As linhas tracejadas são as equipotenciais. No meio delas o campo é zero e o potencial, não. Confira pondo o ponto em 0 e 0.', ferramenta: 'campo', v: { x: 0.001, y: 0.1 } },
      exercicios: [
        { pergunta: 'Qual é o potencial a 20 cm de uma carga de 3 nC?', unidade: 'V', resposta: (K * 3e-9) / 0.2, resolucao: '8,988 · 10^{9} · [3 · 10^{−9}//0,2] = 134,8 V.' },
        { pergunta: 'Num campo uniforme de 500 V/m, qual é a tensão entre pontos a 4 cm, na direção do campo?', unidade: 'V', resposta: 20, resolucao: '500 · 0,04 = 20 V.' },
        { pergunta: 'O ar rompe perto de 3 · 10⁶ V/m. Que energia, em joules, cabe por metro cúbico nesse campo?', unidade: '', resposta: (EPS0 * 9e12) / 2, resolucao: '[8,854 · 10^{−12} · 9 · 10^{12}//2] = 39,8 J.' }] },
    { id: 'capacitancia', titulo: 'Dielétricos e capacitância', teoria: [
      'Num dielétrico as cargas não andam, mas se deslocam um pouco e enfraquecem o campo. A permissividade relativa mede isso.',
      '= C = [Q//V],   placas: C = [ε_r·ε_0·A//d]',
      '= coaxial: [C//L] = [2·π·ε//ln(b/a)],   esfera: C = 4·π·ε·a',
      '= U = [C·V^2//2]',
      'Na fronteira entre dois dielétricos, a componente de E paralela à superfície é igual dos dois lados, e a de D perpendicular também.',
      'Cada material tem uma rigidez dielétrica: acima dela, ele rompe.'],
      pratica: { texto: 'Dois capacitores em série, como um capacitor de placas com duas camadas de dielétrico. Rode e leia a tensão em cada camada: a de menor permissividade fica com mais tensão.', projeto: () => monta('Duas camadas de dielétrico', [['fonte', -200, 60, 1, { v: 12 }], ['chave', -80, 0], ['resistor', 60, 0, 0, { r: 1e4 }], ['capacitor', 180, 60, 1, { c: 1e-6 }], ['capacitor', 180, 160, 1, { c: 3e-6 }], ['voltimetro', 320, 60, 1], ['voltimetro', 320, 160, 1], ['resistor', 460, 60, 1, { r: 1e9 }], ['terra', -200, 240]],
        ['fonte1.+ chave1.a -200,0', 'chave1.b resistor1.a', 'resistor1.b capacitor1.a', 'capacitor1.b capacitor2.a', 'capacitor2.b fonte1.− -200,200', 'voltimetro1.+ capacitor1.a', 'voltimetro1.− capacitor1.b', 'voltimetro2.+ voltimetro1.−', 'voltimetro2.− capacitor2.b', 'resistor2.a voltimetro1.+', 'resistor2.b voltimetro2.− 460,200', 'terra1.terra fonte1.−']) },
      exercicios: [
        { pergunta: 'Placas de 100 cm² a 1 mm uma da outra, no ar. Qual é a capacitância?', unidade: 'F', resposta: EPS0 * 10, resolucao: '[8,854 · 10^{−12} · 0,01//0,001] = 88,5 pF.' },
        { pergunta: 'Um cabo coaxial tem raios de 0,5 mm e 1,75 mm e dielétrico de 2,25. Quantos pF por metro?', unidade: '', resposta: (1e12 * 2 * PI * 2.25 * EPS0) / Math.log(3.5), resolucao: '[2 · π · 2,25 · 8,854//ln(3,5)] = [125,2//1,2528] = 99,9.' },
        { pergunta: 'Na prática, com 12 V, qual é a tensão no capacitor de 1 µF?', unidade: 'V', resposta: 9, resolucao: 'A carga é a mesma e a tensão se divide ao contrário das capacitâncias: 12 · [3//1 + 3] = 9 V.' }] },
    { id: 'corrente', titulo: 'Corrente estacionária e resistência', teoria: [
      'A densidade de corrente é proporcional ao campo. É a lei de Ohm em cada ponto:',
      '= J = σ·E,   R = [L//σ·A]',
      'Quando a corrente não corre por um fio reto, a resistência sai do campo. Entre dois cilindros, como o vazamento de um cabo coaxial de comprimento L:',
      '= R = [ln(b/a)//2·π·σ·L]',
      'Com a mesma geometria, resistência e capacitância se ligam, sem precisar resolver o campo duas vezes:',
      '= R·C = [ε//σ]',
      'Carga posta dentro de um material some do interior com a constante de tempo ε/σ: no cobre, na hora; num bom isolante, em horas.'],
      pratica: { texto: 'Potencial numa folha condutora quadrada com um lado a 100 V e os outros a zero. A mesma equação vale para a folha de papel condutivo do laboratório. Mude os lados e compare o centro com a média deles.', ferramenta: 'laplace', v: { cima: 100 } },
      exercicios: [
        { pergunta: 'Fio de cobre (σ = 5,8 · 10⁷ S/m) de 2,5 mm² e 100 metros. Qual é a resistência?', unidade: 'Ω', resposta: 100 / (5.8e7 * 2.5e-6), resolucao: '[100//5,8 · 10^{7} · 2,5 · 10^{−6}] = 0,690 Ω.' },
        { pergunta: 'Um capacitor de 100 pF tem dielétrico com ε_r = 4 e σ = 10⁻¹² S/m. Qual é a resistência de fuga?', unidade: 'Ω', resposta: (4 * EPS0) / 1e-12 / 1e-10, resolucao: 'R = [ε//σ·C] = [4 · 8,854 · 10^{−12}//10^{−12} · 10^{−10}] = 354 GΩ.' }] },
    { id: 'biot', titulo: 'Campo magnético', teoria: [
      'Corrente cria campo magnético em volta dela. A lei de Ampère faz o papel da de Gauss:',
      '= ∮ H · dl = I,   B = μ·H',
      '= fio: B = [μ_0·I//2·π·r],   solenoide: B = [μ_0·N·I//L]',
      '= centro da espira: B = [μ_0·I//2·a]',
      'O campo empurra cargas em movimento e fios com corrente, sempre de lado:',
      '= F = q·v × B,   F = I·L × B',
      'Dois fios com correntes no mesmo sentido se atraem.'],
      pratica: { texto: 'Par de Helmholtz: duas bobinas afastadas um raio. Veja como o campo fica plano no meio. Compare com uma bobina só.', ferramenta: 'bobina', v: { tipo: 'helm', n: 100, a: 0.1, z: 0 } },
      exercicios: [
        { pergunta: 'Qual é o campo a 2 cm de um fio com 10 A, em teslas?', unidade: '', resposta: (MU0 * 10) / (2 * PI * 0.02), resolucao: '[4 · π · 10^{−7} · 10//2 · π · 0,02] = 10^{−4}, ou 0,0001 T.' },
        { pergunta: 'Um solenoide comprido tem 1000 espiras em 25 cm e 2 A. Qual é o campo dentro dele, em teslas?', unidade: '', resposta: (MU0 * 1000 * 2) / 0.25, resolucao: '[4 · π · 10^{−7} · 1000 · 2//0,25] = 0,01005 T.' },
        { pergunta: 'Um fio de 0,5 metro com 4 A atravessa em ângulo reto um campo de 0,2 T. Qual é a força, em newtons?', unidade: '', resposta: 0.4, resolucao: '4 · 0,5 · 0,2 = 0,4 N.' }] },
    { id: 'materiais-mag', titulo: 'Materiais magnéticos e circuitos magnéticos', teoria: [
      'Nos ferromagnéticos os domínios se alinham com o campo e o multiplicam por centenas ou milhares, até saturar, perto de 1,5 a 2 T no aço.',
      'A curva B por H é um laço: a histerese. A área dele é energia que vira calor a cada ciclo. Correntes parasitas também esquentam o núcleo, por isso ele é feito de lâminas.',
      '= Φ = [N·I//ℛ],   ℛ = [l//μ·A],   L = [N^2//ℛ]',
      'Um entreferro de milímetros costuma ter relutância maior que a do ferro todo. Ele guarda quase toda a energia:',
      '= F = [B^2·A//2·μ_0]'],
      pratica: { texto: 'Núcleo com 1 mm de entreferro. Tire o entreferro e veja a indutância multiplicar e o campo passar da saturação.', ferramenta: 'nucleo', v: { g: 1 } },
      exercicios: [
        { pergunta: 'Um núcleo de 4 cm² tem entreferro de 2 mm e ferro ideal. Qual é a indutância com 200 espiras?', unidade: 'H', resposta: (4e4 * MU0 * 4e-4) / 2e-3, resolucao: '[200^2 · 4 · π · 10^{−7} · 4 · 10^{−4}//0,002] = 10,05 mH.' },
        { pergunta: 'Um eletroímã tem 1 T numa face de 10 cm². Com que força, em newtons, ele segura?', unidade: '', resposta: 1e-3 / (2 * MU0), resolucao: '[1^2 · 0,001//2 · 4 · π · 10^{−7}] = 398 N.' }] },
    { id: 'maxwell', titulo: 'Campos variáveis e equações de Maxwell', teoria: [
      'Fluxo magnético que muda cria tensão, e o sinal dela é contra a mudança (Lenz):',
      '= e = −N·[dΦ//dt]',
      'Maxwell viu que campo elétrico que muda também cria campo magnético. A corrente de deslocamento é o que atravessa o dielétrico de um capacitor:',
      '= J_d = ε·[∂E//∂t]',
      'As quatro equações, na forma diferencial:',
      '= ∇ · D = ρ,   ∇ · B = 0',
      '= ∇ × E = −[∂B//∂t],   ∇ × H = J + [∂D//∂t]',
      'Juntas, sem cargas nem correntes, elas dão uma equação de onda com velocidade [1//√(μ·ε)]: a luz.'],
      pratica: { texto: 'Duas bobinas no mesmo núcleo, a primeira com onda triangular. A tensão na segunda é a derivada do fluxo: sai quadrada. Troque a onda do gerador para seno e veja a defasagem.', projeto: () => monta('Lei de Faraday', [['gerador', -260, 60, 1, { onda: 'triangular', amp: 5, f: 100 }], ['resistor', -120, 20, 0, { r: 1000 }], ['acoplados', 20, 40, 0, { l1: 0.3, l2: 0.3 }], ['resistor', 180, 60, 1, { r: 1e5 }], ['canal', 300, 60, 1], ['canal', -380, 60, 1], ['terra', -260, 160], ['terra', 180, 160]],
        ['gerador1.+ resistor1.a', 'resistor1.b acoplados1.P1', 'acoplados1.P2 gerador1.−', 'acoplados1.S1 resistor2.a', 'acoplados1.S2 resistor2.b', 'canal1.+ resistor2.a', 'canal1.− resistor2.b', 'canal2.+ gerador1.+', 'canal2.− gerador1.−', 'terra1.terra gerador1.−', 'terra2.terra resistor2.b'], { osc: { base: 2e-3 } }) },
      exercicios: [
        { pergunta: 'O fluxo numa bobina de 200 espiras vai de 0 a 3 mWb em 20 ms, em reta. Qual é a tensão, em módulo?', unidade: 'V', resposta: 30, resolucao: '200 · [0,003//0,02] = 30 V.' },
        { pergunta: 'Uma espira de 100 cm² gira a 60 Hz num campo de 0,5 T. Qual é o pico da tensão?', unidade: 'V', resposta: 0.5 * 0.01 * 120 * PI, resolucao: 'B·A·ω = 0,5 · 0,01 · 2 · π · 60 = 1,885 V.' },
        { pergunta: 'Que corrente de deslocamento passa por um capacitor de 10 nF quando a tensão sobe 2 V por microssegundo?', unidade: 'A', resposta: 0.02, resolucao: 'É igual à do fio: C·[dV//dt] = 10^{−8} · 2 · 10^{6} = 20 mA.' }] },
  ],

  ELE15944: [
    { id: 'ondas-planas', titulo: 'Ondas planas', teoria: [
      'Longe da antena, a onda é quase plana: E e H são perpendiculares entre si e à direção em que ela anda, e sobem e descem juntos.',
      '= v = [1//√(μ·ε)] = [c//√(ε_r)],   λ = [v//f]',
      '= η = [E//H] = √(μ/ε),   η_0 = 377 Ω',
      '= S = [E^2//2·η]  (E de pico)',
      'Polarização é o desenho que a ponta do campo elétrico faz: linear, circular ou elíptica. Antenas com polarizações cruzadas quase não se escutam.'],
      pratica: { texto: 'Compare ar, FR-4 e água doce na mesma frequência: a onda encurta e anda mais devagar onde a permissividade é maior.', ferramenta: 'onda', v: { meio: 'fr4', f: 1e9 } },
      exercicios: [
        { pergunta: 'Qual é o comprimento de onda de 2,4 GHz no ar, em cm?', unidade: '', resposta: C / 2.4e7, resolucao: '[299,8 · 10^{6}//2,4 · 10^{9}] = 0,1249 metro, ou 12,49.' },
        { pergunta: 'E numa placa com ε_r = 4,4, em cm?', unidade: '', resposta: C / 2.4e7 / Math.sqrt(4.4), resolucao: '[12,49//√(4,4)] = 5,955.' },
        { pergunta: 'Uma onda no ar tem pico de 10 V/m. Qual é a densidade de potência, em W por metro quadrado?', unidade: '', resposta: 100 / (2 * MU0 * C), resolucao: '[10^2//2 · 376,7] = 0,1327.' }] },
    { id: 'perdas', titulo: 'Meios com perdas e efeito pelicular', teoria: [
      'Num meio que conduz, a onda morre enquanto anda. A propagação vira um número complexo:',
      '= γ = α + j·β = √(j·ω·μ·(σ + j·ω·ε))',
      'Num bom condutor α e β são iguais, e a onda quase toda some em poucas profundidades de penetração:',
      '= δ = [1//√(π·f·μ·σ)]',
      'É por isso que a corrente alternada anda pela casca do fio, que blindagem fina funciona em rádio e não em 60 Hz, e que submarino não usa rádio comum.'],
      pratica: { texto: 'Água do mar em 1 MHz. Baixe a frequência até 10 kHz e veja a penetração crescer. Depois troque para cobre em 60 Hz.', ferramenta: 'onda', v: { meio: 'mar', f: 1e6 } },
      exercicios: [
        { pergunta: 'Qual é a profundidade de penetração no cobre (5,8 · 10⁷ S/m) em 60 Hz, em mm?', unidade: '', resposta: 1e3 / Math.sqrt(PI * 60 * MU0 * 5.8e7), resolucao: '[1//√(π · 60 · 4 · π · 10^{−7} · 5,8 · 10^{7})] = 0,00853 metro, ou 8,53.' },
        { pergunta: 'E em 1 MHz, em µm?', unidade: '', resposta: 1e6 / Math.sqrt(PI * 1e6 * MU0 * 5.8e7), resolucao: 'Cai com a raiz da frequência: 8531 · √([60//10^{6}]) = 66,1.' },
        { pergunta: 'Quantos dB a onda perde ao andar uma profundidade de penetração?', unidade: '', resposta: 20 * Math.log10(Math.E), resolucao: '20 · log(e) = 8,686.' }] },
    { id: 'reflexao', titulo: 'Reflexão e refração', teoria: [
      'Ao mudar de meio, parte da onda volta. Com incidência normal:',
      '= Γ = [η_2 − η_1//η_2 + η_1],   τ = 1 + Γ',
      'Com ângulo, vale a lei de Snell, e a reflexão depende da polarização:',
      '= n_1·sen θ_1 = n_2·sen θ_2,   n = √(ε_r)',
      'No ângulo de Brewster a polarização paralela passa inteira. Indo de um meio mais denso para um menos denso, acima do ângulo crítico tudo reflete:',
      '= tan θ_B = [n_2//n_1],   sen θ_c = [n_2//n_1]'],
      pratica: { texto: 'Do ar para o vidro a 45 graus. Deslize o dedo no gráfico até a curva da polarização paralela chegar a zero. Depois inverta os meios e procure a reflexão total.', ferramenta: 'fronteira', v: { ang: 45 } },
      exercicios: [
        { pergunta: 'Uma onda bate de frente do ar em vidro com ε_r = 4. Que porcentagem da potência volta?', unidade: '%', resposta: 100 / 9, resolucao: 'Γ = [1 − 2//1 + 2] = −0,333 e Γ^2 = 11,1 %.' },
        { pergunta: 'Qual é o ângulo de Brewster do ar para a água, com n = 1,33 na luz?', unidade: '°', resposta: (Math.atan(1.33) * 180) / PI, resolucao: 'atan(1,33) = 53,1°.' },
        { pergunta: 'E o ângulo crítico da água para o ar?', unidade: '°', resposta: (Math.asin(1 / 1.33) * 180) / PI, resolucao: 'asen(1/1,33) = 48,8°.' }] },
    { id: 'linhas-tx', titulo: 'Linhas de transmissão', teoria: [
      'Quando o fio não é curto perto do comprimento de onda, tensão e corrente mudam ao longo dele. A linha tem indutância e capacitância por metro:',
      '= Z_0 = √([L//C]),   v = [1//√(L·C)]',
      'Carga diferente de Z_0 devolve parte da onda, e a soma da que vai com a que volta faz uma onda estacionária:',
      '= Γ = [Z_L − Z_0//Z_L + Z_0],   ROE = [1 + |Γ|//1 − |Γ|]',
      '= Z(l) = Z_0·[Z_L + j·Z_0·tan(β·l)//Z_0 + j·Z_L·tan(β·l)]',
      'A carta de Smith desenha Γ com uma malha de resistências e reatâncias. Andar na linha é girar em volta do centro, uma volta a cada meia onda.',
      'Casar é levar a impedância ao centro: com um trecho de quarto de onda ou um toco em curto.'],
      pratica: { texto: 'Carga de 100 + j50 Ω numa linha de 50 Ω. Mude o comprimento e veja o ponto girar na carta. Depois tente cargas em curto, aberta e casada.', ferramenta: 'smith', v: { r: 100, x: 50 } },
      exercicios: [
        { pergunta: 'Um cabo tem 250 nH e 100 pF por metro. Qual é Z₀?', unidade: 'Ω', resposta: 50, resolucao: '√([250 · 10^{−9}//100 · 10^{−12}]) = 50 Ω.' },
        { pergunta: 'Carga de 150 Ω em linha de 50 Ω: qual é a ROE?', unidade: '', resposta: 3, resolucao: 'Γ = [100//200] = 0,5 e [1 + 0,5//1 − 0,5] = 3.' },
        { pergunta: 'Que linha de quarto de onda casa 50 Ω com uma carga de 200 Ω?', unidade: 'Ω', resposta: 100, resolucao: '√(50 · 200) = 100 Ω.' }] },
    { id: 'transitorio', titulo: 'Degraus e reflexões no tempo', teoria: [
      'Quando a fonte liga, ela só enxerga Z_0: a carga ainda não respondeu. A primeira onda é um divisor de tensão:',
      '= V_1 = E·[Z_0//Z_0 + R_s]',
      'Ela chega ao fim depois de um tempo de ida, soma a reflexão e volta. Cada ponta tem o seu Γ. As somas acabam no valor de corrente contínua.',
      'Em circuitos digitais rápidos isso vira repique no sinal. Um resistor em série na saída, que complete Z_0, acaba com ele.',
      'O refletômetro (TDR) usa o tempo do eco para achar onde o cabo está partido.'],
      pratica: { texto: 'Saída lógica de 20 Ω, cabo de 50 Ω e entrada quase aberta: a carga passa de 7 V antes de assentar em 5. Suba a resistência da fonte para 50 Ω.', ferramenta: 'eco', v: { rs: 20 } },
      exercicios: [
        { pergunta: 'Fonte de 10 V e 50 Ω numa linha de 75 Ω. Qual é a primeira onda?', unidade: 'V', resposta: 6, resolucao: '10 · [75//75 + 50] = 6 V.' },
        { pergunta: 'Num cabo com fator de velocidade 0,66, o eco volta em 200 ns. A quantos metros está o defeito?', unidade: '', resposta: (0.66 * C * 200e-9) / 2, resolucao: '[0,66 · 2,998 · 10^{8} · 200 · 10^{−9}//2] = 19,79.' }] },
    { id: 'guias', titulo: 'Guias de onda e fibras', teoria: [
      'Um tubo de metal guia ondas só acima de uma frequência de corte. No guia retangular de lados a e b:',
      '= f_c = [c//2]·√([m//a]^2 + [n//b]^2)',
      'O primeiro modo é o TE10, com f_c = [c//2·a]. Usa-se a faixa em que só ele passa. Dentro do guia a onda é mais comprida que no ar:',
      '= λ_g = [λ//√(1 − (f_c/f)^2)]',
      'A fibra guia luz por reflexão total. A abertura numérica diz de que ângulo ela aceita luz, e o número V, quantos modos passam: abaixo de 2,405 é um só.',
      '= AN = √(n_1^2 − n_2^2),   V = [2·π·a·AN//λ]'],
      pratica: { texto: 'Guia WR-90, da banda X. Ache a faixa em que só o TE10 passa. Depois baixe a frequência até o corte e veja a velocidade de grupo cair a zero.', ferramenta: 'guia', v: { f: 1e10 } },
      exercicios: [
        { pergunta: 'Qual é o corte do TE10 num guia com lado maior de 5 cm?', unidade: 'Hz', resposta: C / 0.1, resolucao: '[299,8 · 10^{6}//2 · 0,05] = 2,998 GHz.' },
        { pergunta: 'Fibra com índices 1,48 e 1,46: qual é a abertura numérica?', unidade: '', resposta: Math.sqrt(1.48 ** 2 - 1.46 ** 2), resolucao: '√(2,1904 − 2,1316) = 0,2425.' },
        { pergunta: 'Num guia, f é o dobro do corte. Por quanto se multiplica o comprimento de onda do ar?', unidade: '', resposta: 1 / Math.sqrt(0.75), resolucao: '[1//√(1 − 0,25)] = 1,155.' }] },
    { id: 'antenas', titulo: 'Antenas, propagação e exposição', teoria: [
      'Antena é a transição entre a linha e o espaço. Ganho é quanto ela concentra, comparada com uma que irradia igual para todo lado. O dipolo de meia onda tem 2,15 dBi e cerca de 73 Ω.',
      'No espaço livre a potência se espalha numa esfera. A equação de Friis:',
      '= P_r = P_t·G_t·G_r·(λ/4·π·d)^2',
      '= perda em dB = 20·log(4·π·d/λ)',
      'O caminho direto precisa de folga: a primeira zona de Fresnel, com raio √(λ·d)/2 no meio do enlace. Em HF a onda volta da ionosfera e vai longe; em micro-ondas só vai em linha reta.',
      'Exposição: o efeito conhecido das ondas de rádio é aquecer. Os limites da ICNIRP, usados pela Anatel, dependem da frequência. Ondas de rádio não são ionizantes, ao contrário de raios X.'],
      pratica: { texto: 'Enlace de 10 km em 5,8 GHz. Ele não fecha com essas antenas: ache que ganho resolve. Depois compare com 900 MHz.', ferramenta: 'enlace', v: { d: 10 } },
      exercicios: [
        { pergunta: 'Qual é a perda no espaço livre a 1 km em 2,4 GHz, em dB?', unidade: '', resposta: 20 * Math.log10((4 * PI * 1000 * 2.4e9) / C), resolucao: 'λ = 0,1249: 20 · log([4 · π · 1000//0,1249]) = 100,1.' },
        { pergunta: 'Transmissor de 20 dBm, antenas de 10 dBi e perda de 100 dB. Quantos dBm chegam?', unidade: '', resposta: -60, resolucao: '20 + 10 + 10 − 100 = −60.' },
        { pergunta: 'Qual é o raio de Fresnel no meio de um enlace de 5 km em 6 GHz, em metros?', unidade: '', resposta: Math.sqrt((C / 6e9) * 5000) / 2, resolucao: 'λ = 0,04997: [√(0,04997 · 5000)//2] = 7,90 metros.' }] },
  ],

  ELE15945: [
    { id: 'mapa', titulo: 'Prática: mapa de equipotenciais', teoria: [
      'Na cuba com água ou no papel condutivo, dois eletrodos ligados a uma fonte criam um potencial que se mede com o voltímetro. Ligue os pontos de mesma leitura e trace o campo em ângulo reto com eles.',
      'O que conferir no relatório: as equipotenciais fecham em volta dos eletrodos, o campo é mais forte onde elas se apertam, e um anel de metal no meio fica todo no mesmo potencial.',
      'O campo entre dois pontos próximos sai da diferença:',
      '= E ≈ [ΔV//Δd]',
      'Use tensão alternada baixa na cuba, para não haver eletrólise, e um voltímetro de alta impedância.'],
      pratica: { texto: 'Antes de ir ao laboratório, veja o resultado esperado. Um lado a 10 V e o oposto a 0 dá equipotenciais retas no meio? Teste com os outros lados em 5 V e em 0.', ferramenta: 'laplace', v: { cima: 10, baixo: 0, esq: 5, dir: 5 } },
      exercicios: [
        { pergunta: 'Dois pontos a 5 mm um do outro leem 4,2 V e 3,9 V. Qual é o campo ali, em V/m?', unidade: '', resposta: 60, resolucao: '[4,2 − 3,9//0,005] = 60.' },
        { pergunta: 'Um quadrado com lados a 10, 0, 5 e 5 V: qual é o potencial no centro?', unidade: 'V', resposta: 5, resolucao: 'Pela simetria o centro é a média dos lados: [10 + 0 + 5 + 5//4] = 5 V.' }] },
    { id: 'capacitor-lab', titulo: 'Prática: capacitância e dielétrico', teoria: [
      'Mede-se a capacitância de placas paralelas com várias distâncias e materiais. O gráfico de C contra 1/d é uma reta, e a inclinação dá a permissividade:',
      '= C = ε·A·[1//d] + C_{cabos}',
      'A reta não passa por zero: o que sobra é a capacitância dos cabos e das bordas. Meça sem as placas e desconte.',
      'Sem capacímetro, use a carga por um resistor conhecido e meça o tempo até 63,2 %:',
      '= C = [τ//R]'],
      pratica: { texto: 'Meça o capacitor sem olhar o valor dele. O resistor é de 1 MΩ e o gerador manda uma onda quadrada. Com os cursores, ache o tempo até 63,2 % da subida e calcule C. Depois toque no capacitor e confira.', projeto: () => monta('Medir C pelo tempo', [['gerador', -200, 60, 1, { onda: 'quadrada', amp: 2.5, dc: 2.5, f: 500 }], ['resistor', -60, 20, 0, { r: 1e6 }], ['capacitor', 80, 60, 1, { c: 1.77e-10 }], ['canal', 200, 60, 1], ['canal', -320, 60, 1], ['terra', -200, 140]],
        ['gerador1.+ resistor1.a', 'resistor1.b capacitor1.a', 'capacitor1.b gerador1.−', 'canal1.+ capacitor1.a', 'canal1.− capacitor1.b', 'canal2.+ gerador1.+', 'canal2.− gerador1.−', 'terra1.terra gerador1.−'], { osc: { base: 2e-4 } }) },
      exercicios: [
        { pergunta: 'Com R = 1 MΩ o tempo até 63,2 % foi 230 µs. Qual é a capacitância?', unidade: 'F', resposta: 230e-12, resolucao: '[230 · 10^{−6}//10^{6}] = 230 pF.' },
        { pergunta: 'Com ar a placa deu 90 pF e com acrílico, 270 pF; os cabos têm 10 pF. Qual é a permissividade relativa do acrílico?', unidade: '', resposta: 3.25, resolucao: 'Descontando os cabos: [260//80] = 3,25.' }] },
    { id: 'inducao-lab', titulo: 'Prática: indutância e indução', teoria: [
      'Com uma bobina de busca pequena de N espiras e área A, a tensão induzida mede o campo alternado:',
      '= V_{rms} = 4,44·N·A·f·B_{pico}',
      'A indutância de um solenoide se mede com um resistor em série e o osciloscópio. Na frequência em que as tensões dos dois ficam iguais:',
      '= ω·L = R',
      'Ponha o núcleo de ferrite e veja a indutância subir. Ela sobe menos que a permeabilidade relativa do material, porque o fluxo volta pelo ar.'],
      pratica: { texto: 'Bobina em série com 1 kΩ. O canal 1 lê o resistor e o canal 2, a fonte. Mude a frequência até o canal 1 cair a 70,7 % do canal 2 e calcule L. Depois toque na bobina e confira.', projeto: () => monta('Medir L pela frequência', [['gerador', -200, 60, 1, { amp: 5, f: 5000 }], ['indutor', -60, 20, 0, { l: 0.0159 }], ['resistor', 80, 60, 1, { r: 1000 }], ['canal', 200, 60, 1], ['canal', -320, 60, 1], ['terra', -200, 140]],
        ['gerador1.+ indutor1.a', 'indutor1.b resistor1.a', 'resistor1.b gerador1.−', 'canal1.+ resistor1.a', 'canal1.− resistor1.b', 'canal2.+ gerador1.+', 'canal2.− gerador1.−', 'terra1.terra gerador1.−'], { osc: { base: 5e-5 } }) },
      exercicios: [
        { pergunta: 'A tensão se dividiu igual entre a bobina e 1 kΩ em 8 kHz. Qual é a indutância?', unidade: 'H', resposta: 1000 / (16000 * PI), resolucao: '[1000//2 · π · 8000] = 19,9 mH.' },
        { pergunta: 'Uma bobina de busca de 100 espiras e 1 cm² lê 26,6 mV RMS em 60 Hz. Qual é o pico do campo, em mT?', unidade: '', resposta: (1e3 * 0.0266) / (4.44 * 100 * 1e-4 * 60), resolucao: '[0,0266//4,44 · 100 · 10^{−4} · 60] = 0,00998 T, ou 9,98.' }] },
    { id: 'linha-lab', titulo: 'Prática: ondas em cabos e micro-ondas', teoria: [
      'Com um gerador de pulsos, um T e um rolo de cabo coaxial dá para ver o eco. Meça o tempo, divida por dois e ache o comprimento. Troque a carga do fim: aberta, em curto e casada.',
      'O fator de velocidade sai de um cabo de comprimento conhecido:',
      '= v = [2·l//t]',
      'Na bancada de micro-ondas, a distância entre dois mínimos da onda estacionária é meia onda no guia:',
      '= λ_g = 2·Δx',
      'Junto com o lado do guia, isso dá a frequência:',
      '= [1//λ^2] = [1//λ_g^2] + [1//(2·a)^2]'],
      pratica: { texto: 'Rolo de 20 metros de cabo de 50 Ω com fonte de 50 Ω. Veja o degrau no início do cabo com o fim aberto, em curto (0,001 Ω) e com 50 Ω. É o que o osciloscópio vai mostrar.', ferramenta: 'eco', v: { rs: 50, l: 20 } },
      exercicios: [
        { pergunta: 'Num rolo de 20 metros o eco volta em 202 ns. Qual é o fator de velocidade?', unidade: '', resposta: 40 / 202e-9 / C, resolucao: '[40//202 · 10^{−9}] = 1,980 · 10^{8}, que é 0,661 da luz.' },
        { pergunta: 'Num guia com a = 22,86 mm, os mínimos ficam a 19,85 mm. Qual é a frequência?', unidade: 'Hz', resposta: C * Math.hypot(1 / 0.0397, 1 / 0.04572), resolucao: '[1//λ] = √(25,19^2 + 21,87^2) = 33,36 por metro. Vezes c: 10,0 GHz.' }] },
  ],

  ELE15952: [
    { id: 'am', titulo: 'Modulação em amplitude', teoria: [
      'Modular leva a mensagem para perto de uma portadora, onde cabem antena e canal. Na AM a amplitude acompanha a mensagem:',
      '= s(t) = A_c·(1 + m·cos ω_m·t)·cos ω_c·t',
      'O espectro tem a portadora e duas bandas laterais iguais, cada uma com a mensagem inteira. A banda é 2·f_m.',
      '= η = [m^2//2 + m^2]',
      'Com m = 1 só um terço da potência leva mensagem. Em troca, o receptor é um diodo e um capacitor. DSB tira a portadora e SSB tira também uma banda lateral: gastam menos e exigem detecção síncrona.'],
      pratica: { texto: 'O canal 2 mostra a onda modulada e o 1, a saída do detector de envoltória. O circuito refaz a mensagem com um diodo e um capacitor. Depois diminua o capacitor dez vezes e veja sobrar portadora.', projeto: () => monta('Detector de envoltória', [['gerador', -200, 60, 1, { onda: 'am', amp: 5, f: 10000, fm: 200, mod: 0.5 }], ['diodo', -60, 20, 0, {}], ['resistor', 60, 60, 1, { r: 1e4 }], ['capacitor', 180, 60, 1, { c: 5e-8 }], ['canal', 300, 60, 1], ['canal', -320, 60, 1], ['terra', -200, 140]],
        ['gerador1.+ diodo1.a', 'diodo1.b resistor1.a', 'resistor1.a capacitor1.a', 'capacitor1.b resistor1.b', 'resistor1.b gerador1.−', 'canal1.+ capacitor1.a', 'canal1.− capacitor1.b', 'canal2.+ gerador1.+', 'canal2.− gerador1.−', 'terra1.terra gerador1.−'], { osc: { base: 1e-3 } }) },
      exercicios: [
        { pergunta: 'Portadora de 100 W modulada com m = 0,8. Qual é a potência total?', unidade: 'W', resposta: 132, resolucao: '100 · (1 + [0,8^2//2]) = 132 W.' },
        { pergunta: 'Que porcentagem dela está nas bandas laterais?', unidade: '%', resposta: (100 * 0.64) / 2.64, resolucao: '[0,64//2 + 0,64] = 24,2 %.' },
        { pergunta: 'A envoltória vai de 2 V a 10 V. Qual é o índice de modulação?', unidade: '', resposta: 8 / 12, resolucao: '[10 − 2//10 + 2] = 0,667.' }] },
    { id: 'fm', titulo: 'Modulação em frequência', teoria: [
      'Na FM a amplitude é fixa e a frequência acompanha a mensagem. O índice compara o desvio com a frequência do tom:',
      '= s(t) = A_c·cos(ω_c·t + β·sen ω_m·t),   β = [Δf//f_m]',
      'O espectro tem infinitas raias, com amplitudes J_k(β), mas quase tudo cabe na regra de Carson:',
      '= B ≈ 2·(Δf + f_m)',
      'A potência não muda com a mensagem. Gastar mais banda melhora a relação sinal-ruído, o que a AM não consegue. O rádio FM usa desvio de 75 kHz.',
      'O receptor usa um discriminador ou um PLL: a tensão que mantém o oscilador preso à portadora é a mensagem.'],
      pratica: { texto: 'Tom de 5 kHz com desvio de 15 kHz. Procure o desvio em que a portadora some do espectro: β perto de 2,405, primeiro zero de J₀.', ferramenta: 'modula', v: { tipo: 'fm' } },
      exercicios: [
        { pergunta: 'Rádio FM: desvio de 75 kHz e mensagem até 15 kHz. Qual é a banda por Carson?', unidade: 'Hz', resposta: 180e3, resolucao: '2 · (75 + 15) = 180 kHz.' },
        { pergunta: 'Com β = 1, que porcentagem da potência fica na portadora, se J₀(1) = 0,7652?', unidade: '%', resposta: 58.55, resolucao: '0,7652^2 = 58,6 %.' }] },
    { id: 'pcm', titulo: 'Pulsos, PCM e códigos de linha', teoria: [
      'Para virar bits, a mensagem é amostrada acima de duas vezes a maior frequência, quantizada em 2^n níveis e codificada. A taxa e a relação sinal-ruído de quantização, para um seno cheio:',
      '= R = n·f_s,   SNR = 6,02·n + 1,76 dB',
      'Voz de telefone: 8000 amostras por segundo com 8 bits dão 64 kbit/s, com compressão lei A no Brasil.',
      'O código de linha escolhe a forma do bit. NRZ usa pouca banda, mas perde o relógio em sequências longas. Manchester leva o relógio junto e gasta o dobro. AMI não tem nível médio, e por isso passa por transformadores.',
      'Pulsos filtrados se espalham e invadem os vizinhos (interferência entre símbolos). O cosseno levantado cabe na banda e se anula nos instantes de leitura:',
      '= B = [R_s//2]·(1 + α)'],
      pratica: { texto: 'A mesma sequência em vários códigos. Troque os bits para 0 e para 255 e veja quais ficam sem transições, ou seja, sem relógio.', ferramenta: 'codigo', v: { tipo: 'man' } },
      exercicios: [
        { pergunta: 'Áudio de CD: 44100 amostras por segundo, 16 bits, estéreo. Qual é a taxa, em bit/s?', unidade: '', resposta: 1411200, resolucao: '44100 · 16 · 2 = 1411200.' },
        { pergunta: 'Qual é a relação sinal-ruído de quantização com 12 bits, em dB?', unidade: '', resposta: 6.02 * 12 + 1.76, resolucao: '6,02 · 12 + 1,76 = 74,0.' },
        { pergunta: 'Que banda mínima passa 9600 símbolos por segundo com α = 0,5, em banda base?', unidade: 'Hz', resposta: 7200, resolucao: '[9600//2] · 1,5 = 7,2 kHz.' }] },
    { id: 'ruido', titulo: 'Ruído e capacidade', teoria: [
      'Todo resistor faz ruído, com potência disponível que só depende da temperatura e da banda:',
      '= N = k·T·B,   −174 dBm por hertz a 290 K',
      'A figura de ruído diz quanto um estágio piora a relação sinal-ruído. Em cascata o primeiro manda (Friis), e por isso o amplificador de baixo ruído fica junto da antena:',
      '= F = F_1 + [F_2 − 1//G_1] + …',
      'Shannon mostrou o limite de qualquer canal com ruído gaussiano:',
      '= C = B·log_2(1 + SNR)',
      'Abaixo de C existe um código que leva o erro perto de zero. Acima, nenhum.'],
      pratica: { texto: 'Enlace de rádio com 20 MHz de banda. Dobre a banda e veja a capacidade subir menos que o dobro, porque o ruído também cresce.', ferramenta: 'enlace', v: { d: 2 } },
      exercicios: [
        { pergunta: 'Qual é o ruído térmico em 1 MHz a 290 K, em dBm?', unidade: '', resposta: -174 + 60, tol: 0.005, resolucao: '−174 + 10 · log(10^{6}) = −114.' },
        { pergunta: 'Linha telefônica de 3100 Hz com 30 dB de SNR. Qual é a capacidade, em bit/s?', unidade: '', resposta: 3100 * Math.log2(1001), resolucao: '3100 · log_2(1001) = 3100 · 9,967 = 30898.' },
        { pergunta: 'O primeiro estágio tem F = 1,5 e ganho 100; o segundo, F = 10. Qual é o F total?', unidade: '', resposta: 1.59, resolucao: '1,5 + [9//100] = 1,59.' }] },
    { id: 'digital', titulo: 'Modulação digital', teoria: [
      'Cada símbolo leva log_2 M bits. ASK muda a amplitude, FSK a frequência, PSK a fase, e QAM amplitude e fase juntas.',
      '= BPSK e QPSK:  P_b = Q(√(2·E_b/N_0))',
      'A QPSK leva o dobro de bits na mesma banda, com o mesmo erro por bit. Mais níveis cabem na mesma banda, mas os pontos se aproximam e pedem mais sinal.',
      '= B = R_s·(1 + α),   R_s = [R_b//log_2 M]',
      'O receptor ótimo é o filtro casado, com a forma do pulso invertida no tempo. O código de Gray faz símbolos vizinhos diferirem em um bit só.'],
      pratica: { texto: 'Compare 16-QAM com QPSK no gráfico: quantos dB a mais para o mesmo erro? Depois tente 64 e 256.', ferramenta: 'digital', v: { tipo: 'q16' } },
      exercicios: [
        { pergunta: 'Enlace de 60 Mbit/s em 64-QAM com α = 0,2. Qual é a banda?', unidade: 'Hz', resposta: 12e6, resolucao: '[60//6] = 10 milhões de símbolos por segundo, vezes 1,2: 12 MHz.' },
        { pergunta: 'Com Eb/N0 de 6 vezes, qual é o erro da BPSK em partes por milhão? Q(3,464) = 2,66 · 10⁻⁴.', unidade: '', resposta: 266, tol: 0.02, resolucao: '√(2 · 6) = 3,464 e Q vale 266 por milhão.' }] },
    { id: 'multiplexacao', titulo: 'Multiplexação', teoria: [
      'Vários sinais dividem o mesmo meio. FDM dá a cada um a sua faixa de frequência, com guarda entre elas. TDM dá a cada um a sua vez. CDM usa códigos que se separam na recepção. Na fibra, WDM põe cada sinal em uma cor.',
      'Na hierarquia usada no Brasil, o E1 leva 32 canais de 64 kbit/s, 30 deles de voz:',
      '= 32 · 8 · 8000 = 2048 kbit/s',
      'O OFDM divide um canal largo em centenas de portadoras lentas e ortogonais. Cada símbolo fica longo e o eco do ambiente atrapalha pouco. É a base do Wi-Fi, do 4G, do 5G e da TV digital.'],
      pratica: { texto: 'O filtro separa dois tons que chegam juntos, como num receptor FDM. O canal 1 vê a soma e o canal 2, só o tom de baixo. Toque em Espectro para ver as raias.', projeto: () => monta('Separar dois canais', [['gerador', -380, 40, 1, { amp: 2, f: 500 }], ['gerador', -380, 140, 1, { amp: 2, f: 20000 }], ['resistor', -200, 0, 0, { r: 1000 }], ['capacitor', -80, 60, 1, { c: 6.8e-8 }], ['resistor', 40, 0, 0, { r: 1e4 }], ['capacitor', 160, 60, 1, { c: 6.8e-9 }], ['canal', -500, 60, 1], ['canal', 280, 60, 1], ['terra', -380, 220]],
        ['gerador1.− gerador2.+', 'gerador2.− terra1.terra', 'gerador1.+ resistor1.a -380,0', 'resistor1.b capacitor1.a', 'resistor1.b resistor2.a', 'resistor2.b capacitor2.a', 'capacitor1.b gerador2.− -80,180', 'capacitor2.b capacitor1.b 160,180 -80,180', 'canal1.+ gerador1.+ -500,0 -380,0', 'canal1.− gerador2.− -500,180', 'canal2.+ capacitor2.a 280,0 160,0', 'canal2.− capacitor2.b 280,180 160,180'], { osc: { base: 1e-3 } }) },
      exercicios: [
        { pergunta: 'Dez canais de voz de 4 kHz em FDM, com SSB e sem guarda. Que banda ocupam?', unidade: 'Hz', resposta: 40e3, resolucao: '10 · 4 = 40 kHz.' },
        { pergunta: 'OFDM com 48 portadoras de dados, 64-QAM, código 3/4 e símbolo de 4 µs (Wi-Fi 802.11a). Qual é a taxa, em Mbit/s?', unidade: '', resposta: 54, resolucao: '[48 · 6 · 0,75//4] = 54.' }] },
  ],

  ELE15958: [
    { id: 'panorama-tele', titulo: 'Panorama das redes de telecomunicações', teoria: [
      'Uma rede tem acesso (até o assinante), transporte (entre cidades) e núcleo (que decide o caminho). O acesso é a parte mais cara, por ser a mais espalhada.',
      'Na comutação de circuitos, como no telefone antigo, o caminho fica reservado durante a chamada. Na de pacotes, cada pacote disputa a vez: usa melhor o enlace, mas o atraso varia.',
      'Rádio e TV difundem: um transmissor para todos. A TV digital brasileira usa OFDM em canais de 6 MHz.',
      'Modelos em camadas separam os problemas: física, enlace, rede (IP), transporte (TCP e UDP) e aplicação.'],
      pratica: { texto: 'Central com 15 troncos e 10 erlangs de tráfego. Ache quantos canais levam o bloqueio a 2 % e a 0,1 %.', ferramenta: 'trafego', v: { mod: 'b' } },
      exercicios: [
        { pergunta: 'Um grupo faz 120 chamadas por hora de 4 minutos cada. Quantos erlangs são?', unidade: '', resposta: 8, resolucao: '[120 · 4//60] = 8.' },
        { pergunta: 'Dois canais recebem 1 erlang. Qual é o bloqueio por Erlang B, em %?', unidade: '%', resposta: 20, resolucao: '[1/2//1 + 1 + 1/2] = [0,5//2,5] = 20 %.' }] },
    { id: 'celular', titulo: 'Redes celulares', teoria: [
      'O espectro é pouco, então se divide a cidade em células de baixa potência e se repete a frequência longe dali. O grupo de N células que usa a banda toda é o cluster.',
      '= N = i^2 + i·j + j^2,   [D//R] = √(3·N)',
      'D é a distância entre células que repetem a frequência e R o raio. Clusters menores dão mais capacidade e mais interferência.',
      'Ao andar, o aparelho troca de célula sem cair (handover). A potência recebida cai com expoente de 3 a 4 na cidade, contra 2 no espaço livre, e ainda oscila com ecos e sombras.',
      'Do 2G ao 5G mudou o acesso: TDMA, CDMA e OFDMA. No 5G entram arranjos com muitas antenas e ondas milimétricas.'],
      pratica: { texto: 'Enlace de uma célula: 900 MHz, 2 km, antena do celular com 0 dBi. Compare com 3,5 GHz na mesma distância.', ferramenta: 'enlace', v: { f: 9e8, d: 2, pt: 20, gr: 0, b: 2e5, s: -102 } },
      exercicios: [
        { pergunta: 'Num cluster de 7 com raio de 2 km, a que distância se repete a frequência, em km?', unidade: '', resposta: 2 * Math.sqrt(21), resolucao: '2 · √(3 · 7) = 9,17.' },
        { pergunta: 'Com expoente 4, quantos dB a potência cai quando a distância dobra?', unidade: '', resposta: 40 * Math.log10(2), resolucao: '10 · 4 · log(2) = 12,04.' },
        { pergunta: 'São 395 canais e clusters de 7. Quantos canais por célula, arredondando para baixo?', unidade: '', resposta: 56, tol: 0.01, resolucao: '[395//7] = 56,4, então 56.' }] },
    { id: 'satelite', titulo: 'Satélites', teoria: [
      'Um satélite geoestacionário fica a 35786 km sobre o equador e gira junto com a Terra: a antena não precisa se mexer. O sinal sobe e desce, e a demora se nota na conversa.',
      'Órbitas baixas, de 500 a 1200 km, têm atraso pequeno e exigem centenas de satélites em movimento.',
      'O enlace se fecha com antenas grandes e receptores frios. A figura de mérito é o ganho sobre a temperatura:',
      '= [C//N_0] = EIRP − L + [G//T] + 228,6 dB',
      'Subida e descida usam faixas diferentes, para o satélite não se escutar. Em Ku e Ka a chuva atenua bastante.'],
      pratica: { texto: 'Descida em 12 GHz de um geoestacionário: 36000 km, EIRP de 50 dBW, prato de 60 cm (36 dBi). Veja a perda no espaço livre passar de 200 dB.', ferramenta: 'enlace', v: { f: 1.2e10, d: 36000, pt: 100, gt: 30, gr: 36, b: 2.7e7, nf: 1, s: -95 } },
      exercicios: [
        { pergunta: 'Quanto tempo o sinal leva para subir 35786 km e descer outro tanto?', unidade: 's', resposta: (2 * 35786e3) / C, resolucao: '[2 · 35786//299792] = 0,2387 s.' },
        { pergunta: 'Qual é a perda no espaço livre a 36000 km em 12 GHz, em dB?', unidade: '', resposta: 20 * Math.log10((4 * PI * 3.6e7 * 1.2e10) / C), resolucao: 'λ = 0,02498: 20 · log([4 · π · 3,6 · 10^{7}//0,02498]) = 205,2.' }] },
    { id: 'optica', titulo: 'Sistemas ópticos e acesso', teoria: [
      'A fibra tem janelas de baixa atenuação: perto de 0,35 dB por km em 1310 nm e 0,2 dB por km em 1550 nm. A primeira quase não tem dispersão; a segunda tem 17 ps por nm e por km na fibra comum.',
      'O enlace é limitado por potência ou por dispersão, o que vier antes:',
      '= P_r = P_t − α·L − perdas,   Δτ = D·Δλ·L',
      'Amplificadores a érbio reforçam todas as cores de uma vez, sem voltar ao elétrico. O WDM soma dezenas de canais na mesma fibra.',
      'No acesso GPON uma fibra se divide por divisores passivos em até 64 ou 128 casas. Cada divisão ao meio custa 3 dB.'],
      pratica: { texto: 'Enlace de 60 km em 1550 nm. Ache a distância em que ele deixa de fechar por potência e aquela em que a dispersão não deixa passar 2,5 Gbit/s.', ferramenta: 'fibra', v: { l: 60 } },
      exercicios: [
        { pergunta: 'Um divisor de 1 para 32 ideal perde quantos dB?', unidade: '', resposta: 10 * Math.log10(32), resolucao: '10 · log(32) = 15,05.' },
        { pergunta: 'Laser de 0 dBm, receptor de −30 dBm, 5 dB em conectores e 0,25 dB por km. Qual é o alcance, em km?', unidade: '', resposta: 100, resolucao: '[30 − 5//0,25] = 100.' }] },
    { id: 'desempenho', titulo: 'Desempenho de redes', teoria: [
      'Quatro atrasos se somam em cada salto: processamento, fila, transmissão e propagação.',
      '= t_{trans} = [L//R],   t_{prop} = [d//v]',
      'A fila cresce sem limite quando o uso se aproxima de 100 %. No modelo mais simples, M/M/1, com μ pacotes por segundo de capacidade e λ chegando:',
      '= T = [1//μ − λ]',
      'Com 50 % de uso o atraso dobra; com 90 %, é dez vezes maior. Vazão, atraso, variação do atraso (jitter) e perda são as métricas de qualidade de serviço.',
      'Numa conexão com janela W, a vazão não passa de W por tempo de ida e volta, por mais rápido que seja o enlace.'],
      pratica: { texto: 'Enlace de 10 Mbit/s com pacotes de 1000 bytes. Suba os pacotes por segundo de 800 até 1200 e veja o atraso.', ferramenta: 'trafego', v: { mod: 'q' } },
      exercicios: [
        { pergunta: 'Quanto tempo leva para transmitir 1500 bytes a 10 Mbit/s?', unidade: 's', resposta: 0.0012, resolucao: '[12000//10^{7}] = 1,2 ms.' },
        { pergunta: 'Um roteador atende 1000 pacotes por segundo e recebe 900. Qual é o atraso médio?', unidade: 's', resposta: 0.01, resolucao: '[1//1000 − 900] = 10 ms.' },
        { pergunta: 'Janela de 64 kB (65536 bytes) e 100 ms de ida e volta. Qual é a vazão máxima, em Mbit/s?', unidade: '', resposta: 5.24288, resolucao: '[65536 · 8//0,1] = 5,24 milhões de bits por segundo.' }] },
  ],

  ELE15957: [
    { id: 'identificacao', titulo: 'Identificação pela resposta ao degrau', teoria: [
      'Nem sempre dá para escrever as equações da planta. Aplique um degrau pequeno em torno do ponto de operação e leia o modelo na curva:',
      '= G(s) = [K·e^{−θ·s}//τ·s + 1]',
      '= K = [Δy//Δu]',
      'Pelo método dos dois pontos (Smith), com os tempos em que a saída chega a 28,3 % e a 63,2 % da variação:',
      '= τ = 1,5·(t_{63} − t_{28}),   θ = t_{63} − τ',
      'Repita com degraus para cima e para baixo e de tamanhos diferentes. Se K ou τ mudam, a planta não é linear.'],
      pratica: { texto: 'Planta desconhecida de dois polos. Com os cursores, meça os tempos de 28,3 % e 63,2 % da subida e ache K, τ e θ. Em Análise, H(s), compare com a planta de verdade.', projeto: () => monta('Identificar a planta', [['gerador', -200, 60, 1, { onda: 'quadrada', amp: 0.5, dc: 0.5, f: 0.1 }], ['terra', -200, 140], ['bloco', 0, 20, 0, { h: '2/((0,6s+1)(0,2s+1))' }], ['canal', 180, 60, 1], ['terra', 180, 140], ['canal', -340, 60, 1], ['terra', -340, 140]], ['gerador1.+ bloco1.u', 'gerador1.− terra1.terra', 'bloco1.y canal1.+', 'canal1.− terra2.terra', 'canal2.+ gerador1.+', 'canal2.− terra3.terra'], { osc: { base: 0.5 } }) },
      exercicios: [
        { pergunta: 'Um degrau de 2 V levou a saída de 1 V a 6 V. Qual é o ganho K?', unidade: '', resposta: 2.5, resolucao: '[6 − 1//2] = 2,5.' },
        { pergunta: 'A saída chegou a 28,3 % em 1,2 s e a 63,2 % em 2,0 s. Qual é a constante de tempo do modelo?', unidade: 's', resposta: 1.2, resolucao: '1,5 · (2,0 − 1,2) = 1,2 s.' },
        { pergunta: 'E o tempo morto?', unidade: 's', resposta: 0.8, resolucao: '2,0 − 1,2 = 0,8 s.' }] },
    { id: 'elementos', titulo: 'Sensores, atuadores e não linearidades', teoria: [
      'Uma malha real tem sensor, condicionamento, controlador, acionamento, atuador e planta. Cada um traz defeitos que o modelo linear esconde.',
      'Saturação: o atuador tem limite. O erro continua, a parte integral cresce sem parar e a saída passa muito do ponto. O remédio é parar de integrar enquanto satura (anti-windup).',
      'Zona morta: o motor só parte acima de certa tensão, por causa do atrito. Histerese, folga em engrenagens e quantização do conversor também causam erro ou um vaivém que não para.',
      'Resolução do conversor A/D de n bits:',
      '= q = [V_{ref}//2^n]'],
      pratica: { texto: 'Amplificador de ganho −10 alimentado com ±9 V. Aumente a amplitude do gerador de 0,5 para 2 V e veja a saída achatar: dali em diante o ganho não vale mais.', projeto: () => monta('Saturação do atuador', [['gerador', -240, 60, 1, { amp: 0.5, f: 50 }], ['resistor', -160, -20, 0, { r: 1000 }], ['resistor', 0, -100, 0, { r: 10000 }], ['ampop', 0, 0, 0, { vp: 9, vn: -9 }], ['canal', 140, 60, 1], ['canal', -360, 60, 1], ['terra', -240, 160]],
        ['gerador1.+ resistor1.a -240,-20', 'resistor1.b ampop1.−', 'ampop1.− resistor2.a -80,-20 -80,-100', 'resistor2.b ampop1.saída 80,-100 80,0', 'gerador1.− ampop1.+ -60,100', 'canal1.+ ampop1.saída 140,0', 'canal1.− gerador1.−', 'canal2.+ gerador1.+', 'canal2.− gerador1.−', 'terra1.terra gerador1.−'], { osc: { base: 5e-3 } }) },
      exercicios: [
        { pergunta: 'Qual é a resolução do conversor de 10 bits do Uno com 5 V?', unidade: 'V', resposta: 5 / 1024, resolucao: '[5//1024] = 4,88 mV.' },
        { pergunta: 'Um sensor dá 10 mV por grau. Quantos graus vale um degrau desse conversor?', unidade: '', resposta: 5 / 10.24, resolucao: '[4,88//10] = 0,488.' }] },
    { id: 'sintonia', titulo: 'Projeto e sintonia de PID', teoria: [
      'Com o modelo de primeira ordem com atraso, as tabelas dão um ponto de partida. Ziegler-Nichols pela curva de reação, para PI:',
      '= K_p = [0,9·τ//K·θ],   T_i = 3,33·θ',
      'A sintonia por modelo interno (IMC) deixa escolher a rapidez λ da malha e costuma oscilar menos. Para PI:',
      '= K_p = [τ//K·(λ + θ)],   T_i = τ',
      'Depois ajuste na planta: ganho para rapidez, integral para zerar o erro, derivada para amortecer. Filtre a derivada, ou ela amplifica o ruído.'],
      pratica: { texto: 'PI com IMC numa planta de K = 2, τ = 1 s e atraso de 0,1 s, imitado por um polo rápido. Rode, e depois dobre e quadruplique o ganho para ver a oscilação aparecer.', projeto: () => monta('PI por IMC', [['gerador', -520, 60, 1, { onda: 'quadrada', amp: 0.5, dc: 0.5, f: 0.1 }], ['terra', -520, 140], ['soma', -340, 20], ['bloco', -180, 20, 0, { h: '1,25+1,25/s' }], ['bloco', 60, 20, 0, { h: '2/((s+1)(0,1s+1))' }], ['canal', 220, 60, 1], ['terra', 220, 140], ['canal', -640, 60, 1], ['terra', -640, 140]], ['gerador1.+ soma1.1', 'gerador1.− terra1.terra', 'soma1.y bloco1.u', 'bloco1.y bloco2.u', 'bloco2.y soma1.2 140,140 -340,140', 'canal1.+ bloco2.y', 'canal1.− terra2.terra', 'canal2.+ gerador1.+', 'canal2.− terra3.terra'], { osc: { base: 0.5 } }) },
      exercicios: [
        { pergunta: 'Planta com K = 2, τ = 10 s e θ = 2 s. Qual é o K_p do PI por Ziegler-Nichols?', unidade: '', resposta: 2.25, resolucao: '[0,9 · 10//2 · 2] = 2,25.' },
        { pergunta: 'E por IMC com λ = 3 s?', unidade: '', resposta: 1, resolucao: '[10//2 · (3 + 2)] = 1.' }] },
    { id: 'implementacao', titulo: 'Controlador no microcontrolador', teoria: [
      'O PID digital roda num período fixo T. A regra prática é de 10 a 20 amostras por tempo de subida da malha.',
      '= u[n] = K_p·e[n] + K_i·T·Σ e + K_d·(e[n] − e[n − 1])/T',
      'O retentor atrasa a malha em meio período em média. Isso tira margem de fase:',
      '= Δφ = ω_c·[T//2]',
      'Cuidados no código: limite a saída e a integral, use a derivada da medida em vez da do erro, meça o tempo com micros() em vez de delay(), e registre tudo para comparar com a simulação.'],
      pratica: { texto: 'PID no Uno com dois estágios RC como planta, a cada 2 ms. O canal 1 é a saída e o 2, a referência. Aumente PERIODO aos poucos e veja a margem sumir.', projeto: () => projetoPid(lerRacional('2/((0,05s+1)(0,02s+1))'), { kp: 1, ki: 12, kd: 0.01, tf: 0.004 }, 2e-3, 0.8) },
      exercicios: [
        { pergunta: 'Uma malha com cruzamento em 20 rad/s é amostrada a cada 20 ms. Quantos graus de margem ela perde?', unidade: '°', resposta: (0.2 * 180) / PI, resolucao: '20 · 0,01 = 0,2 rad, ou 11,5°.' },
        { pergunta: 'O tempo de subida é 0,4 s e você quer 20 amostras nele. Qual é o período?', unidade: 's', resposta: 0.02, resolucao: '[0,4//20] = 20 ms.' }] },
  ],
};
