// Lições de introdução, desenho, física, química e economia, e as que completam as ementas do curso. Regras em licoes.ts; conferência em teste/basico.ts.
import type { Licao } from './licoes.ts';
import { circuito, ex, prog, sketch } from './licoesExatas.ts';
import { EXEMPLOS } from './exemplos.ts';

const PI = Math.PI, G = 9.8, FAR = 96485, RG = 8.314, HP = 6.626e-34, LUZ = 299792458, QE = 1.602e-19;

const AVISO = `// Um aviso para quem ve e para quem nao ve: texto e som
const int LUZ = A0, SOM = 8;
bool escuro = false;

void setup() {
  Serial.begin(9600);
  pinMode(SOM, OUTPUT);
}

void loop() {
  bool agora = analogRead(LUZ) < 300;
  if (agora != escuro) {
    escuro = agora;
    Serial.println(escuro ? "AVISO: ficou escuro" : "Luz normal");
    if (escuro) tone(SOM, 880, 300);
  }
  delay(50);
}
`;
const KERNEL = `// Nucleo cooperativo minimo: cada tarefa roda no seu periodo e devolve logo
struct Tarefa { void (*roda)(); unsigned long periodo, proxima; };

void pisca()  { digitalWrite(13, !digitalRead(13)); }
void relata() { Serial.println(millis()); }

Tarefa tarefas[] = {{pisca, 250, 0}, {relata, 1000, 0}};

void setup() {
  Serial.begin(9600);
  pinMode(13, OUTPUT);
}

void loop() {
  for (Tarefa& t : tarefas)
    if ((long)(millis() - t.proxima) >= 0) {   // vale mesmo quando millis() da a volta
      t.proxima += t.periodo;
      t.roda();
    }
}
`;
export const doExemplo = (nome: string, novo: string, texto: string, codigo?: string) => ({ texto, projeto: () => { const p = EXEMPLOS.map((e) => e.projeto()).find((q) => q.nome === nome)!; p.nome = novo; if (codigo) p.codigo = codigo; return p; } });

export const CIENCIAS: Record<string, Licao[]> = {
  ELE15923: [
    { id: 'projeto', titulo: 'Do problema ao projeto', teoria: [
      'Um projeto começa pela necessidade de alguém, não pela solução. Escreva requisitos que possam ser medidos: "bateria para 8 horas" serve, "bateria que dure bastante" não. Depois liste as restrições: custo, prazo, norma, segurança, impacto no ambiente.',
      'Gere mais de uma alternativa antes de escolher. A matriz de decisão dá um peso a cada critério e uma nota a cada alternativa. O valor dela é obrigar o grupo a discutir os pesos.',
      '= nota final = Σ peso · nota',
      'No cronograma, o caminho crítico é a sequência mais longa de tarefas que dependem uma da outra. Atrasar qualquer uma delas atrasa o projeto inteiro.'],
      pratica: sketch('Matriz de decisão', 'O programa compara duas alternativas por custo, qualidade e prazo. Mude os pesos: a vencedora troca? Se troca com pouca coisa, a escolha é frágil.', prog('Peso vezes nota, alternativa por alternativa', `
float peso[] = {0.5, 0.3, 0.2};              // custo, qualidade, prazo
float nota[2][3] = {{6, 9, 8}, {8, 6, 7}};`, `
for (int a = 0; a < 2; a++) {
  float total = 0;
  for (int c = 0; c < 3; c++) total += peso[c] * nota[a][c];
  Serial.print(a == 0 ? "A = " : "B = ");  Serial.println(total);
}`)),
      exercicios: [
        ex('Custo, qualidade e prazo têm pesos 0,5, 0,3 e 0,2. Uma alternativa tirou 6, 9 e 8. Qual é a nota final?', '', 7.3, '0,5 · 6 + 0,3 · 9 + 0,2 · 8 = 3 + 2,7 + 1,6 = 7,3.'),
        ex('Comprar peças leva 5 dias; montar a placa, 4 dias depois disso. O programa leva 8 dias e pode ir em paralelo. O teste leva 2 dias e precisa dos dois prontos. Em quantos dias o projeto termina?', '', 11, 'Placa pronta em 5 + 4 = 9 dias, programa em 8. O teste começa no dia 9: 9 + 2 = 11. O caminho crítico passa pela placa.')] },
    { id: 'grandezas', titulo: 'Unidades, prefixos e ordem de grandeza', teoria: [
      'O SI tem sete unidades de base, e as da elétrica saem delas. Prefixos andam de mil em mil: p, n, µ, m, k, M, G. Maiúscula e minúscula mudam tudo: mW e MW diferem por um bilhão.',
      'Confira a unidade antes do número: se a conta de uma potência dá volts, há erro. E estime antes de calcular. Um LED gasta miliampères, um chuveiro, dezenas de ampères; uma resposta mil vezes fora salta aos olhos.',
      'Algarismos significativos dizem o quanto se sabe. Dividir 5 V por 3 Ω medidos com 1 % de erro dá 1,67 A, e não 1,666667 A.'],
      pratica: circuito('Estime antes de medir', 'Antes de rodar, estime a corrente: 9 V sobre uns 10 kΩ dá perto de 1 mA. Rode e compare.', 'ELE15924', 'medir', { 'fonte1.v': 9, 'resistor1.r': 4700, 'resistor2.r': 4700 }),
      exercicios: [
        ex('Quantos coulombs guarda uma bateria de 2500 mAh?', '', 9000, '2,5 A durante 3600 s: 2,5 · 3600 = 9000.'),
        ex('Um capacitor cerâmico traz o código 473: 47 seguido de 3 zeros, em picofarads. Qual é o valor?', 'F', 47e-9, '47 000 pF = 47 nF.')] },
    { id: 'profissao', titulo: 'Profissão, ética e desenho universal', teoria: [
      'A Lei 5.194 de 1966 regula a engenharia. O Confea edita as resoluções e o Crea de cada estado registra os profissionais e fiscaliza. Cada obra ou serviço tem uma ART, a Anotação de Responsabilidade Técnica, criada pela Lei 6.496 de 1977: ela diz quem responde.',
      'O código de ética põe a segurança das pessoas e do ambiente acima do contrato. Assinar um projeto que não acompanhou é infração.',
      'Desenho universal é projetar desde o início para o maior número de pessoas, sem adaptação depois. Uma regra simples para interfaces: nunca passe uma informação só por cor. Junte forma, texto ou som.',
      'Olhar para quem fica de fora também é parte do projeto: sensores, aplicativos e normas já excluíram pessoas por cor da pele, idade, gênero ou deficiência, quase sempre por falta delas nos testes.'],
      pratica: doExemplo('Theremin de luz', 'Aviso para todos', 'Rode, toque no sensor e baixe a luz: o aviso sai em texto e em som. Acrescente um terceiro sinal, como um LED que pisca, para quem está longe da tela e num lugar barulhento.', AVISO),
      exercicios: [
        ex('A NBR 9050 limita a 8,33 % a inclinação de uma rampa que vence 0,5 metro. Qual é o comprimento mínimo na horizontal, em metros?', '', 0.5 / 0.0833, '[0,5//0,0833] = 6,0.'),
        ex('Cerca de 8 % dos homens têm alguma forma de daltonismo. Num prédio com 200 homens, quantos devem ter dificuldade com um painel só de luzes verdes e vermelhas?', '', 16, '200 · 0,08 = 16.')] },
  ],
  ELE15929: [
    { id: 'vistas', titulo: 'Vistas ortográficas, cotas e escala', teoria: [
      'Uma vista ortográfica olha a peça de frente, com raios paralelos, e mostra as medidas verdadeiras daquela face. Três vistas costumam bastar: frontal, superior e lateral esquerda.',
      'No Brasil usa-se o primeiro diedro: a superior fica embaixo da frontal, e a lateral esquerda, à direita dela. No terceiro diedro, comum nos Estados Unidos, é o contrário. O símbolo do cone na legenda diz qual foi usado.',
      'Linha contínua larga é contorno visível; tracejada, contorno escondido; traço e ponto, eixo de simetria. A cota traz sempre a medida real, em milímetros, qualquer que seja a escala.',
      '= medida no papel = [medida real//fator de redução]'],
      pratica: sketch('Vistas de um ponto', 'Cada vista joga fora uma coordenada: a frontal, a profundidade; a superior, a altura. O programa projeta os vértices de uma cunha e mostra a escala.', prog('Frontal usa x e z; superior usa x e y', `
int v[][3] = {{0, 0, 0}, {60, 0, 0}, {60, 40, 0}, {0, 40, 0}, {0, 0, 30}, {0, 40, 30}};`, `
for (auto& p : v) {
  Serial.print("frontal ");   Serial.print(p[0]);  Serial.print(",");  Serial.print(p[2]);
  Serial.print("  superior ");  Serial.print(p[0]);  Serial.print(",");  Serial.println(p[1]);
}
Serial.print("papel = ");  Serial.println(350 / 5.0);         // 350 mm em escala 1:5
Serial.print("real = ");   Serial.println(84 * 50 / 1000.0);  // 84 mm em 1:50, em metros`)),
      exercicios: [
        ex('Uma peça de 350 mm é desenhada em escala 1:5. Quantos milímetros ela tem no papel?', '', 70, '[350//5] = 70. A cota escrita continua 350.'),
        ex('Numa planta em 1:50, uma parede mede 84 mm. Quantos metros ela tem de verdade?', '', 4.2, '84 · 50 = 4200 mm, ou 4,2 metros.')] },
    { id: 'perspectivas', titulo: 'Perspectivas: isométrica, cavaleira e cônica', teoria: [
      'As perspectivas paralelas mostram as três dimensões num desenho só e mantêm retas paralelas. Na isométrica os três eixos fazem 120° entre si, e as medidas ao longo deles diminuem pelo mesmo fator:',
      '= fator = √([2//3]) = 0,816',
      'Na prática desenha-se sem a redução, com as medidas reais nos eixos. Na cavaleira a face da frente fica em verdadeira grandeza e a profundidade sai inclinada, em geral reduzida à metade.',
      'A cônica imita o olho: o que está longe fica menor, e as paralelas se encontram em 1, 2 ou 3 pontos de fuga. Com o observador à distância d do quadro e o objeto a z atrás dele:',
      '= tamanho no quadro = tamanho · [d//d + z]'],
      pratica: sketch('Ponto em isométrica', 'O programa leva um ponto (x, y, z) para o papel. Para desenhar um cubo, projete os oito vértices e ligue com retas. É o que um programa de CAD faz a cada quadro.', prog('Eixos x e y a 30 graus da horizontal', '', `
float x = 40, y = 10, z = 30, g = PI / 6;
Serial.print("u = ");       Serial.println((x - y) * cos(g), 2);
Serial.print("v = ");       Serial.println(z - (x + y) * sin(g), 2);
Serial.print("fator = ");   Serial.println(sqrt(2.0 / 3), 4);
Serial.print("conica = ");  Serial.println(3 * 4.0 / (4 + 2), 2);`)),
      exercicios: [
        ex('Uma aresta de 100 mm, paralela a um eixo, é vista na projeção isométrica verdadeira. Quantos milímetros aparece?', '', 100 * Math.sqrt(2 / 3), '100 · 0,816 = 81,6.'),
        ex('Um poste de 3 metros está 2 metros atrás do quadro, e o observador, 4 metros à frente dele. Que altura, em metros, o poste tem no quadro?', '', 2, '3 · [4//4 + 2] = 2 metros.')] },
    { id: 'pcb', titulo: 'Placa de circuito impresso', teoria: [
      'O esquema diz o que se liga a quê; o desenho da placa diz onde. O programa de CAD confere se um corresponde ao outro (ERC e DRC). Uma camada de cobre comum tem 35 µm de espessura.',
      'Trilha é resistor: calcule a queda quando a corrente é alta.',
      '= R = ρ · [L//largura · espessura]',
      'A corrente também aquece a trilha. A regra da IPC-2221 para camada externa, com ΔT em graus e a área A em mil² (1 mil é um milésimo de polegada):',
      '= I = 0,048 · ΔT^{0,44} · A^{0,725}',
      'Boas práticas: capacitor de 100 nF colado em cada CI, plano de terra sem cortes, trilhas de sinal curtas e longe das de potência, e furos de fixação antes de tudo.'],
      pratica: circuito('Queda numa trilha', 'R1 são as duas trilhas, de ida e volta, com 0,1 Ω no total. R2 é a carga de 1 A. Leia a tensão que chega e alargue as trilhas: com o dobro da largura, R1 cai à metade.', 'ELE15924', 'medir', { 'fonte1.v': 5, 'resistor1.r': 0.1, 'resistor2.r': 4.9 }),
      exercicios: [
        ex('Uma trilha tem 100 mm de comprimento, 1 mm de largura e 35 µm de cobre, com ρ = 1,72 · 10^{−8} Ω·m. Qual é a resistência?', 'Ω', 1.72e-8 * 0.1 / 35e-9, 'R = [1,72 · 10^{−8} · 0,1//10^{−3} · 35 · 10^{−6}] = 49,1 mΩ.'),
        ex('Que área de cobre, em mil², leva 1 A com 10 °C de aquecimento, pela regra da IPC-2221 externa?', '', (1 / (0.048 * 10 ** 0.44)) ** (1 / 0.725), '10^{0,44} = 2,754. A = ([1//0,048 · 2,754])^{1/0,725} = 7,56^{1,379} = 16,3. Com 35 µm de cobre dá 0,3 mm de largura.')] },
  ],
  QUI15926: [
    { id: 'mol', titulo: 'Mol, estequiometria e reagente limitante', teoria: [
      'Um mol são 6,022 · 10^{23} partículas. A massa de um mol, em gramas, é a massa atômica da tabela periódica: H 1, C 12, N 14, O 16, Cu 63,5.',
      '= n = [massa//massa molar]',
      'A equação balanceada dá a proporção em mols, não em gramas. Converta para mol, use a proporção e volte para gramas.',
      'O reagente limitante é o que acaba primeiro. Ache quanto de produto cada um daria: o menor vale. O rendimento compara o que saiu de verdade com esse máximo.'],
      pratica: sketch('Reagente limitante', 'O programa queima hidrogênio: 2 H₂ + O₂ → 2 H₂O. Mude as massas e veja quem limita.', prog('2 H2 + O2 -> 2 H2O', '', `
float h2 = 10, o2 = 64;                 // gramas
float nh = h2 / 2, no = o2 / 32;        // mols
float agua = min(nh, 2 * no);           // mols de agua
Serial.println(nh < 2 * no ? "limita: hidrogenio" : "limita: oxigenio");
Serial.print("agua = ");   Serial.println(agua * 18);
Serial.print("sobra = ");  Serial.println((nh - agua) * 2);`)),
      exercicios: [
        ex('Quantos mols há em 90 g de água?', '', 5, 'A massa molar é 2 + 16 = 18. [90//18] = 5.'),
        ex('Reagem 10 g de H₂ com 64 g de O₂. Quantos gramas de água se formam, no máximo?', '', 72, 'São 5 mols de H₂ e 2 de O₂. Os 2 de O₂ só dão conta de 4 de H₂: formam-se 4 mols de água, 4 · 18 = 72. Sobra hidrogênio.')] },
    { id: 'gases', titulo: 'Gases e termoquímica', teoria: [
      'Num gás ideal, pressão, volume, quantidade e temperatura absoluta estão ligados:',
      '= P · V = n · R · T, com R = 8,314 J/(mol·K)',
      'Entalpia é o calor trocado a pressão constante. Reação exotérmica tem ΔH negativo. Pela lei de Hess, só importam o começo e o fim:',
      '= ΔH = Σ H(produtos) − Σ H(reagentes)',
      'A espontaneidade depende também da entropia: ΔG = ΔH − T · ΔS. Se ΔG é negativo, a reação pode acontecer sozinha, mas nada diz sobre a velocidade.'],
      pratica: sketch('Lei dos gases', 'O programa dá o volume de um mol em várias temperaturas. Dobre a temperatura em kelvin e veja o volume dobrar; em graus Celsius isso não vale.', prog('V = n R T / P', '', `
const float R = 8.314, P = 101325;
for (int c = 0; c <= 100; c += 25) {
  float v = R * (c + 273.15) / P * 1000;
  Serial.print(c);  Serial.print(" C: ");  Serial.println(v);
  if (c == 25) { Serial.print("litros = "); Serial.println(v); }
}
Serial.print("combustao = ");  Serial.println(-393.5 + 2 * -285.8 - -74.8);`)),
      exercicios: [
        ex('Que volume, em litros, ocupa 1 mol de gás ideal a 25 °C e 101 325 Pa?', '', (RG * 298.15 / 101325) * 1000, 'V = [8,314 · 298,15//101 325] = 0,02447, em m³, ou 24,5 litros.'),
        ex('As entalpias de formação, em kJ/mol, são: CH₄ −74,8; CO₂ −393,5; H₂O líquida −285,8. Qual é o ΔH da combustão do metano, em kJ/mol?', '', -890.3, 'CH₄ + 2 O₂ → CO₂ + 2 H₂O: −393,5 + 2 · (−285,8) − (−74,8) = −890,3.')] },
    { id: 'equilibrio', titulo: 'Cinética, equilíbrio e pH', teoria: [
      'Numa reação de primeira ordem a velocidade é proporcional ao que resta: é a mesma equação do capacitor que se descarrega. A meia-vida é constante.',
      '= C(t) = C_0 · e^{−k·t}     meia-vida = [ln 2//k]',
      'A temperatura acelera a reação pela lei de Arrhenius: perto do ambiente, 10 °C a mais costumam dobrar a velocidade, e por isso o calor encurta a vida de capacitores e baterias.',
      'No equilíbrio as velocidades de ida e volta se igualam. O princípio de Le Chatelier diz para onde ele anda: contra a mudança imposta.',
      '= pH = −log c, com c em mol de H^+ por litro'],
      pratica: circuito('Primeira ordem no circuito', 'A tensão que falta no capacitor cai como a concentração de um reagente de primeira ordem. Meça a meia-vida: o tempo para ir de 0 a 2,5 V. Deve dar 0,693 ms.', 'ELE15940', 'primeira-ordem'),
      exercicios: [
        ex('Uma reação de primeira ordem tem k = 0,02 por segundo. Qual é a meia-vida?', 's', Math.LN2 / 0.02, '[ln 2//0,02] = 34,7 s.'),
        ex('Qual é o pH de uma solução com 0,001 mol por litro de HCl, um ácido forte?', '', 3, 'O ácido forte se dissocia por inteiro: pH = −log 0,001 = 3.')] },
    { id: 'eletroquimica', titulo: 'Pilhas, baterias e eletrólise', teoria: [
      'Numa pilha a oxidação e a redução acontecem em lugares separados, e os elétrons são obrigados a passar pelo circuito. A tensão é a diferença dos potenciais padrão:',
      '= E = E_{cátodo} − E_{ânodo}',
      'Na pilha de Daniell, o zinco se oxida (−0,76 V) e o cobre se reduz (+0,34 V). Uma pilha de verdade tem também resistência interna, que cresce conforme ela se gasta.',
      'Na eletrólise uma fonte força a reação ao contrário: é assim que se recarrega uma bateria e se purifica o cobre dos fios. A massa depositada segue a lei de Faraday, com F = 96 485 C por mol e z elétrons por átomo:',
      '= m = [I · t · M//z · F]'],
      pratica: circuito('Pilha com resistência interna', 'R1 é a resistência interna, 0,5 Ω, e R2 a carga. Meça com 100 Ω e com 1 Ω: a mesma pilha parece boa no voltímetro e fraca no motor.', 'ELE15924', 'medir', { 'fonte1.v': 1.1, 'resistor1.r': 0.5, 'resistor2.r': 100 }),
      exercicios: [
        ex('Qual é a tensão padrão da pilha de zinco (−0,76 V) e cobre (+0,34 V)?', 'V', 1.1, 'E = 0,34 − (−0,76) = 1,10 V.'),
        ex('Uma corrente de 2 A passa 1 hora por uma solução de Cu²⁺. Quantos gramas de cobre se depositam? Use M = 63,55.', '', (7200 * 63.55) / (2 * FAR), 'm = [2 · 3600 · 63,55//2 · 96 485] = 2,37.')] },
  ],
  FIS13696: [
    { id: 'cinematica', titulo: 'Cinemática', teoria: [
      'Velocidade é a derivada da posição, e aceleração, a da velocidade. Com aceleração constante:',
      '= x = x_0 + v_0 · t + [a · t^2//2]     v^2 = v_0^2 + 2a · Δx',
      'Num lançamento, trate os eixos em separado: na horizontal a velocidade é constante, na vertical a aceleração é g. O tempo é o que liga os dois.',
      '= alcance no mesmo nível = [v^2 · sen 2θ//g]',
      'Na rotação valem as mesmas fórmulas, com ângulo, ω e α. A aceleração centrípeta, v²/r, muda só a direção da velocidade.'],
      pratica: sketch('Lançamento passo a passo', 'O programa simula o projétil somando pequenos passos, sem usar a fórmula do alcance. Acrescente uma força de arrasto e veja o ângulo ótimo deixar de ser 45°.', prog('Projetil a 20 m/s e 45 graus', '', `
const float G = 9.8, dt = 0.002;
float vx = 20 * cos(PI / 4), vy = 20 * sin(PI / 4), x = 0, y = 0, t = 0, topo = 0;
do {
  x += vx * dt;
  y += vy * dt - G * dt * dt / 2;
  vy -= G * dt;
  t += dt;
  if (y > topo) topo = y;
} while (y > 0);
Serial.print("alcance = ");  Serial.println(x);
Serial.print("altura = ");   Serial.println(topo);
Serial.print("tempo = ");    Serial.println(t);`)),
      exercicios: [
        ex('Um projétil sai a 20 m/s, a 45°. Quantos metros ele alcança no mesmo nível? Use g = 9,8.', '', 400 / G, '[20^2 · sen 90°//9,8] = 40,8.'),
        ex('Quanto tempo um objeto leva para cair 5 metros, sem resistência do ar?', 's', Math.sqrt(10 / G), 't = √([2 · 5//9,8]) = 1,01 s.')] },
    { id: 'dinamica', titulo: 'Forças, energia e colisões', teoria: [
      'A soma das forças é massa vezes aceleração. Desenhe o corpo isolado com todas as forças antes de escrever qualquer equação. O atrito vai até µ vezes a normal e se opõe ao movimento.',
      'Trabalho é força ao longo do caminho, e ele muda a energia cinética. Sem atrito, cinética mais potencial fica constante:',
      '= [m · v^2//2] + m · g · h',
      'O momento linear, m · v, se conserva em toda colisão. A energia cinética só se conserva nas elásticas; quando os corpos grudam, parte vira calor e deformação.'],
      pratica: circuito('Carro com arrasto', 'O somador faz a força do motor menos o arrasto, que cresce com a velocidade. O integrador, 1/(m·s), transforma a sobra em velocidade. Ela sobe até o arrasto igualar a força, com constante de tempo m/b, aqui de 0,2 s. Dobre a massa: 1/(0,4s).', 'ELE15951', 'primeira', { 'bloco1.h': '1', 'bloco2.h': '1/(0,2s)' }),
      exercicios: [
        ex('Uma caixa de 10 kg é puxada na horizontal com velocidade constante, e o coeficiente de atrito é 0,3. Qual é a força, em newtons?', '', 0.3 * 10 * G, 'Sem aceleração a força iguala o atrito: 0,3 · 10 · 9,8 = 29,4.'),
        ex('Um carrinho de 2 kg a 6 m/s bate num parado, de 1 kg, e os dois seguem grudados. Com que velocidade, em m/s?', '', 4, 'O momento é 2 · 6 = 12. Dividido por 3 kg, 12 / 3 = 4. A energia cai de 36 para 24 joules.')] },
    { id: 'rotacao', titulo: 'Rotação e equilíbrio', teoria: [
      'Torque é força vezes braço de alavanca. Ele faz com a rotação o que a força faz com o movimento em linha reta, e a inércia J faz o papel da massa:',
      '= T = J · α     E = [J · ω^2//2]',
      'A inércia depende de onde a massa está. Disco maciço: M·R²/2. Aro: M·R². Barra pelo centro: M·L²/12. Pelo teorema dos eixos paralelos, soma-se M·d² ao mudar de eixo.',
      'Sem torque externo o momento angular J · ω se conserva. Um corpo rígido está em equilíbrio quando a soma das forças e a dos torques são zero, e o torque pode ser calculado em volta de qualquer ponto.'],
      pratica: circuito('Inércia de um motor', 'No bloco da direita, 0,0001s é a inércia do rotor, em kg·m². Dobre esse número: a velocidade final é a mesma, mas o motor leva o dobro do tempo para chegar lá.', 'ELE15951', 'modelo'),
      exercicios: [
        ex('Um disco de 2 kg e 10 cm de raio gira a 100 rad/s. Quanta energia guarda, em joules?', '', 50, 'J = [2 · 0,1^2//2] = 0,01, em kg·m². E = [0,01 · 100^2//2] = 50.'),
        ex('Uma criança de 30 kg senta a 2 metros do apoio de uma gangorra. A quantos metros, do outro lado, uma de 40 kg a equilibra?', '', 1.5, '30 · 2 = 40 · d, então d = 1,5.')] },
  ],
  FIS13735: [
    { id: 'oscilacoes', titulo: 'Oscilações', teoria: [
      'Uma força que puxa de volta em proporção ao afastamento faz um corpo oscilar em seno. A frequência não depende da amplitude:',
      '= massa e mola: ω = √([k//m])     pêndulo: T = 2π · √([L//g])',
      'Com atrito, a amplitude cai como uma exponencial. Empurrando na frequência natural, a oscilação cresce até o atrito limitar: é a ressonância.',
      'A analogia com o RLC é exata: massa é L, atrito é R, a mola é 1/C, a velocidade é a corrente. Os engenheiros resolviam problemas mecânicos montando o circuito.'],
      pratica: circuito('Massa e mola em circuito', 'O RLC se comporta como massa, mola e atrito. Rode e conte as oscilações. Reduza R para 20 Ω, menos atrito, e elas duram mais.', 'ELE15940', 'segunda-ordem', { 'resistor1.r': 40 }),
      exercicios: [
        ex('Uma massa de 0,5 kg está presa a uma mola de 200 N/m. Com que frequência oscila?', 'Hz', 20 / (2 * PI), 'ω = √([200//0,5]) = 20 rad/s, e f = [20//2π] = 3,18 Hz.'),
        ex('Qual é o período de um pêndulo de 1 metro? Use g = 9,8.', 's', 2 * PI / Math.sqrt(G), 'T = 2π · √([1//9,8]) = 2,01 s.')] },
    { id: 'ondas', titulo: 'Ondas e som', teoria: [
      'Uma onda leva energia sem levar matéria. Velocidade, comprimento de onda e frequência estão sempre ligados:',
      '= v = λ · f     corda: v = √([tensão//massa por metro])',
      'Presa nas duas pontas, a corda só aceita ondas em que cabe um número inteiro de meios comprimentos. Daí vêm as notas e os harmônicos.',
      '= f_n = n · [v//2L]',
      'Dois sons de frequências próximas batem: ouve-se o volume subir e descer na frequência da diferença. No efeito Doppler, a fonte que se aproxima parece mais aguda, e radares medem velocidade com isso.'],
      pratica: circuito('Nota lá', 'O gerador está em 440 Hz, a nota de afinação. Meça o período com os cursores, 2,27 ms, e divida 343 m/s pela frequência para achar o comprimento da onda no ar.', 'ELE15924', 'osciloscopio', { 'gerador1.f': 440 }),
      exercicios: [
        ex('Numa corda de 0,65 metro a onda anda a 286 m/s. Qual é a frequência mais grave?', 'Hz', 220, 'f = [286//2 · 0,65] = 220 Hz, um lá.'),
        ex('Um violão soa a 440 Hz e outro a 444 Hz. Quantas batidas por segundo se ouvem?', '', 4, '444 − 440 = 4. Afina-se até as batidas sumirem.')] },
    { id: 'fluidos', titulo: 'Gravitação e fluidos', teoria: [
      'A gravidade cai com o quadrado da distância, como o campo de uma carga. A velocidade de órbita sai de igualar a atração à força centrípeta.',
      '= F = G · [M · m//r^2]',
      'Num fluido parado, a pressão só depende da profundidade: ρ · g · h acima da pressão de fora. Um corpo mergulhado recebe um empuxo igual ao peso do fluido que ele desloca.',
      'Em movimento, a vazão é a mesma ao longo do cano, então ele acelera onde estreita. Bernoulli é a conservação da energia por volume:',
      '= P + [ρ · v^2//2] + ρ · g · h = constante'],
      pratica: sketch('Tanque que esvazia', 'A água sai com √(2gh), e o nível cai cada vez mais devagar. O programa simula o tanque passo a passo. Dobre o furo e veja o tempo cair a um quarto.', prog('Tanque de 0,5 m de raio com furo de 1 cm de raio', '', `
const float G = 9.8, razao = (0.01 / 0.5) * (0.01 / 0.5);
float h = 5, t = 0;
Serial.print("saida = ");  Serial.println(sqrt(2 * G * h), 3);
while (h > 0.0001) {
  h -= razao * sqrt(2 * G * h) * 1.0;
  t += 1.0;
}
Serial.print("minutos = ");  Serial.println(t / 60, 1);`)),
      exercicios: [
        ex('Quantos pascals a mais que na superfície há a 10 metros de profundidade em água doce? Use g = 9,8.', '', 98000, 'ρ · g · h = 1000 · 9,8 · 10 = 98 000, quase uma atmosfera.'),
        ex('Um tanque aberto tem um furo 5 metros abaixo do nível. Com que velocidade a água sai, em m/s?', '', Math.sqrt(98), 'v = √(2 · 9,8 · 5) = √98 = 9,90.')] },
    { id: 'termica', titulo: 'Calor e termodinâmica', teoria: [
      'Calor é energia em trânsito por diferença de temperatura. Para aquecer: Q = m · c · ΔT. Para mudar de fase, a temperatura para enquanto a massa toda não muda.',
      'Primeira lei: a energia interna muda pelo calor que entra menos o trabalho que sai. Segunda lei: nenhuma máquina transforma todo o calor em trabalho. O limite entre duas temperaturas, em kelvin, é o de Carnot:',
      '= rendimento máximo = 1 − [T_{fria}//T_{quente}]',
      'Condução em regime é uma lei de Ohm: a diferença de temperatura faz o papel da tensão, o fluxo de calor o da corrente, e cada camada é um resistor. Com a capacidade térmica como capacitor, o aquecimento de uma peça vira um RC.'],
      pratica: circuito('Aquecimento como um RC', 'Leia volts como dezenas de graus e milissegundos como minutos: a peça tende a 50 °C acima do ambiente, com constante de tempo de 1 minuto. Dobre a capacidade térmica, C, e compare.', 'ELE15940', 'primeira-ordem'),
      exercicios: [
        ex('Quantos joules levam 2 kg de água de 20 a 100 °C? Use c = 4186 J por kg por °C.', '', 669760, 'Q = 2 · 4186 · 80 = 669 760, uns 0,19 kWh.'),
        ex('Uma turbina recebe vapor a 600 K e rejeita calor a 300 K. Qual é o maior rendimento possível?', '%', 50, '1 − [300//600] = 0,5, ou 50 %. As usinas reais ficam bem abaixo.')] },
  ],
  FIS13737: [
    { id: 'medidas', titulo: 'Medidas e erros', teoria: [
      'Nenhuma medida é exata. O erro aleatório espalha os valores e diminui quando se repete a medida; o sistemático, como um instrumento descalibrado, empurra todos para o mesmo lado e só a calibração resolve.',
      '= s = √([Σ (x − média)^2//n − 1])     erro da média = [s//√n]',
      'Escreva o resultado com a incerteza e no mesmo número de casas: 9,80 ± 0,01 m/s². Mais algarismos que isso fingem uma precisão que não existe.'],
      pratica: sketch('Média e desvio', 'O programa trata cinco medidas de g. Junte uma sexta, bem fora das outras, e veja quanto a média e o desvio mudam.', prog('Media, desvio padrao e erro da media', `
float g[] = {9.78, 9.83, 9.80, 9.76, 9.83};
const int N = 5;`, `
float m = 0, q = 0;
for (float x : g) m += x / N;
for (float x : g) q += (x - m) * (x - m);
float s = sqrt(q / (N - 1));
Serial.print("media = ");   Serial.println(m, 3);
Serial.print("desvio = ");  Serial.println(s, 4);
Serial.print("erro = ");    Serial.println(s / sqrt(N), 4);`)),
      exercicios: [
        ex('Cinco medidas de g deram 9,78, 9,83, 9,80, 9,76 e 9,83. Qual é o desvio padrão?', '', Math.sqrt(0.0038 / 4), 'A média é 9,80 e a soma dos quadrados dos desvios, 0,0038. s = √([0,0038//4]) = 0,0308.'),
        ex('E o erro da média dessas medidas?', '', Math.sqrt(0.0038 / 20), '[0,0308//√5] = 0,0138. Escreve-se 9,80 ± 0,01.')] },
    { id: 'propagacao', titulo: 'Propagação de incertezas', teoria: [
      'Quando o resultado sai de uma conta, as incertezas passam para ele. Se os erros são independentes, eles se somam em quadratura, porque raramente apontam todos para o mesmo lado.',
      '= soma ou diferença: σ = √(σ_a^2 + σ_b^2)',
      '= produto ou quociente: some em quadratura os erros relativos, em %',
      'Num expoente, o erro relativo é multiplicado por ele: medir um diâmetro com 1 % de erro dá uma área com 2 %. Cuidado com a diferença de dois números próximos: o erro relativo explode.'],
      pratica: circuito('Resistência por V e I', 'Leia a tensão e a corrente em R2 e calcule a resistência. Depois suponha 2 % de erro no voltímetro e 1 % no amperímetro e escreva o resultado com a incerteza.', 'ELE15924', 'medir'),
      exercicios: [
        ex('R sai de V com 2 % de erro e I com 1 %. Qual é o erro relativo de R?', '%', Math.sqrt(5), '√(2^2 + 1^2) = 2,24 %.'),
        ex('g vem de [4π^2 · L//T^2], com 0,5 % de erro em L e 1 % em T. Qual é o erro relativo de g?', '%', Math.sqrt(4.25), 'O T entra ao quadrado e conta 2 %: √(0,5^2 + 2^2) = 2,06 %. Vale a pena medir melhor o tempo.')] },
    { id: 'graficos', titulo: 'Gráficos e linearização', teoria: [
      'Um gráfico mostra o que a tabela esconde: um ponto errado, uma curva onde se esperava reta. Ponha nome e unidade nos eixos e barras de erro nos pontos, e nunca ligue os pontos com ziguezague.',
      'Uma reta é fácil de reconhecer e de ajustar. Escolha os eixos para que a teoria vire uma reta: no pêndulo, T^2 contra L.',
      '= T^2 = [4π^2//g] · L',
      'Exponencial vira reta em papel monolog, e a potência, em papel dilog, onde a inclinação é o próprio expoente.'],
      pratica: sketch('g pelo pêndulo', 'O programa ajusta uma reta a T² contra L e tira g da inclinação. Troque os dados pelos seus: um fio, um peso e o cronômetro do celular bastam.', prog('Inclinacao de T^2 x L', `
float L[] = {0.2, 0.4, 0.6, 0.8, 1.0};       // metros
float T2[] = {0.81, 1.60, 2.42, 3.23, 4.02}; // segundos ao quadrado`, `
float mx = 0, my = 0, sxy = 0, sxx = 0;
for (int i = 0; i < 5; i++) { mx += L[i] / 5; my += T2[i] / 5; }
for (int i = 0; i < 5; i++) { sxy += (L[i] - mx) * (T2[i] - my); sxx += (L[i] - mx) * (L[i] - mx); }
Serial.print("inclinacao = ");  Serial.println(sxy / sxx, 3);
Serial.print("g = ");           Serial.println(4 * PI * PI / (sxy / sxx), 2);`)),
      exercicios: [
        ex('No gráfico de T^2, em s², contra L, em metros, a inclinação deu 4,05. Quanto vale g, em m/s²?', '', 4 * PI * PI / 4.05, 'g = [4π^2//4,05] = [39,48//4,05] = 9,75.'),
        ex('Num gráfico dilog, a potência medida sobe 3 décadas enquanto a velocidade do vento sobe 1. Qual é o expoente da lei?', '', 3, 'A inclinação no dilog é o expoente: [3//1] = 3. É o cubo da velocidade, como na energia eólica.')] },
  ],
  FIS14461: [
    { id: 'luz', titulo: 'Maxwell, ondas e polarização', teoria: [
      'Um campo elétrico que varia cria campo magnético, e vice-versa. Os dois se sustentam e viajam juntos: é a luz, o rádio, o raio X. No vácuo a velocidade é uma só:',
      '= c = [1//√(µ_0 · ε_0)] = 299 792 458 m/s     E = c · B',
      'E e B são perpendiculares entre si e à direção de propagação. A direção de E é a polarização. Um polarizador deixa passar só a componente alinhada com ele:',
      '= I = I_0 · cos² θ',
      'A luz refletida num vidro ou na água sai polarizada na horizontal, e os óculos polarizados cortam justamente essa parte.'],
      pratica: { texto: 'Luz do ar para o vidro. Procure o ângulo em que a reflexão de uma das polarizações some: é o de Brewster, 56,3°.', ferramenta: 'fronteira', v: { e1: 1, e2: 2.25, ang: 56.3 } },
      exercicios: [
        ex('Uma onda no vácuo tem campo elétrico de 300 V/m. Quantos microteslas tem o campo magnético?', '', 300e6 / LUZ, 'B = [300//3 · 10^8] = 10^{−6} de tesla: 1,00.'),
        ex('Luz já polarizada atravessa um polarizador girado de 60°. Quantos % da intensidade passam?', '%', 25, 'cos² 60° = 0,25, ou 25 %.')] },
    { id: 'optica', titulo: 'Lentes, interferência e difração', teoria: [
      'Na óptica geométrica a luz anda em retas. Para lentes finas e espelhos:',
      '= [1//f] = [1//p] + [1//q]     aumento = −[q//p]',
      'Quando os obstáculos têm o tamanho do comprimento de onda, a luz contorna e interfere. Em duas fendas separadas por d, com a tela à distância L, as franjas claras ficam espaçadas de:',
      '= Δy = [λ · L//d]',
      'A difração limita todo instrumento: um telescópio de abertura D não separa ângulos menores que 1,22 · λ/D. É a mesma conta do feixe de uma antena.'],
      pratica: sketch('Duas fendas', 'O programa soma as duas ondas em cada ponto da tela e desenha a intensidade em barras. Afaste as fendas e veja as franjas se juntarem.', prog('Interferencia de duas fendas', '', `
const float lam = 600e-9, d = 0.2e-3, L = 2;     // metros
for (int mm = -9; mm <= 9; mm++) {
  float fase = PI * d * (mm / 1000.0) / (lam * L), c = cos(fase);
  Serial.print(mm);  Serial.print(" mm ");
  for (int k = 0; k < 20 * c * c; k++) Serial.print('#');
  Serial.println();
}
Serial.print("franja = ");  Serial.println(lam * L / d * 1000);
Serial.print("imagem = ");  Serial.println(1 / (1 / 10.0 - 1 / 30.0));`)),
      exercicios: [
        ex('Um objeto está a 30 cm de uma lente convergente de 10 cm de foco. A quantos centímetros se forma a imagem?', '', 15, '[1//q] = [1//10] − [1//30] = [2//30], então q = 15.'),
        ex('Luz de 600 nm passa por fendas separadas por 0,2 mm, e a tela está a 2 metros. Quantos milímetros separam as franjas claras?', '', 6, 'Δy = [600 · 10^{−9} · 2//0,2 · 10^{−3}] = 0,006 metro, ou 6 milímetros.')] },
    { id: 'quantica', titulo: 'Introdução à física quântica', teoria: [
      'A luz chega em pacotes, os fótons. A energia de cada um só depende da frequência:',
      '= E = h · f = [h · c//λ], ou [1240//λ] em elétron-volts, com λ em nm',
      'Isso explica o efeito fotoelétrico, o limite de cor que uma célula solar aproveita e a tensão de um LED: o azul precisa de mais volts que o vermelho porque o fóton dele tem mais energia.',
      'A matéria também se comporta como onda, com comprimento λ = h/(m·v). Confinada, ela só aceita certas energias, como as notas de uma corda. A equação de Schrödinger calcula essas ondas, e o quadrado delas dá a probabilidade de achar a partícula.',
      '= incerteza: Δx · Δp ≥ [h//4π]'],
      pratica: circuito('Cor e tensão do LED', 'Meça a tensão no LED vermelho. Depois troque a cor para azul e meça de novo: ela sobe, porque o fóton azul tem mais energia.', 'ELE15924', 'led'),
      exercicios: [
        ex('Qual é a energia, em elétron-volts, de um fóton de luz verde de 500 nm?', '', HP * LUZ / 500e-9 / QE, 'E = [1240//500] = 2,48.'),
        ex('Um elétron é acelerado por 100 V. Qual é o comprimento de onda dele, em nanômetros? λ = h / √(2 · m · e · V).', '', 1e9 * HP / Math.sqrt(2 * 9.109e-31 * QE * 100), 'O momento é √(2 · 9,11 · 10^{−31} · 1,6 · 10^{−19} · 100) = 5,4 · 10^{−24}, em kg·m/s. λ = [6,63 · 10^{−34}//5,4 · 10^{−24}] = 0,123 · 10^{−9} de metro: 0,123. É o tamanho de um átomo, e por isso o microscópio eletrônico enxerga tanto.')] },
  ],
  EPR15953: [
    { id: 'mercado', titulo: 'Oferta, demanda e elasticidade', teoria: [
      'Quando o preço sobe, os compradores querem menos e os vendedores oferecem mais. O preço de equilíbrio é o que iguala as duas quantidades. Um preço tabelado abaixo dele causa falta; acima, sobra.',
      'A elasticidade mede a reação em porcentagem, e por isso não depende da unidade:',
      '= elasticidade = [variação % da quantidade//variação % do preço]',
      'Demanda inelástica, menor que 1 em módulo, reage pouco. É o caso da energia elétrica no curto prazo: a tarifa sobe e o consumo quase não cai.'],
      pratica: sketch('Preço de equilíbrio', 'O mercado do programa ajusta o preço aos poucos: sobe quando falta, desce quando sobra. É um laço de realimentação. Aumente a correção até ele oscilar.', prog('Demanda 100 - 2P, oferta 20 + 2P', '', `
float p = 5;
for (int dia = 1; dia <= 40; dia++) {
  float falta = (100 - 2 * p) - (20 + 2 * p);
  p += 0.1 * falta;
  if (dia % 5 == 0) { Serial.print("dia "); Serial.print(dia); Serial.print(": "); Serial.println(p); }
}
Serial.print("preco = ");       Serial.println(p);
Serial.print("quantidade = ");  Serial.println(100 - 2 * p);`)),
      exercicios: [
        ex('A demanda é 100 − 2P e a oferta, 20 + 2P. Qual é o preço de equilíbrio?', '', 20, '100 − 2P = 20 + 2P, então 4P = 80 e P = 20, com 60 unidades.'),
        ex('Nesse equilíbrio, qual é a elasticidade da demanda, em módulo?', '', 2 / 3, 'A quantidade cai 2 por unidade de preço: 2 · [20//60] = 0,667. É inelástica.')] },
    { id: 'custos', titulo: 'Custos, lucro e estruturas de mercado', teoria: [
      'Custo fixo não depende da produção; o variável, sim. O ponto de equilíbrio é a quantidade em que a receita paga os dois:',
      '= Q = [custo fixo//preço − custo variável unitário]',
      'Custo marginal é o da próxima unidade. O lucro é máximo quando ele iguala a receita marginal. Em concorrência perfeita a empresa aceita o preço do mercado; no monopólio ela escolhe a quantidade, cobra mais e produz menos.',
      'Redes de distribuição são monopólios naturais: duas redes de postes na mesma rua custariam o dobro. Por isso a tarifa é regulada.'],
      pratica: sketch('Lucro do monopolista', 'O programa tenta todas as quantidades e guarda a de maior lucro. Mude o custo e veja quanto dele passa para o preço.', prog('Preco 100 - Q, custo 20 por unidade', '', `
float melhor = -1e9;
int q0 = 0;
for (int q = 0; q <= 100; q++) {
  float lucro = (100 - q) * q - 20.0 * q;
  if (lucro > melhor) { melhor = lucro; q0 = q; }
}
Serial.print("quantidade = ");  Serial.println(q0);
Serial.print("preco = ");       Serial.println(100 - q0);
Serial.print("lucro = ");       Serial.println(melhor);`)),
      exercicios: [
        ex('Uma empresa tem R$ 10 000 de custo fixo, gasta R$ 30 por peça e vende a R$ 50. Quantas peças pagam os custos?', '', 500, '[10 000//50 − 30] = 500.'),
        ex('Um monopolista vende Q unidades ao preço 100 − Q, com custo de 20 por unidade. Que quantidade dá o maior lucro?', '', 40, 'Lucro = 80Q − Q^2. A derivada, 80 − 2Q, zera em Q = 40, com preço 60.')] },
    { id: 'macro', titulo: 'PIB, inflação e juros', teoria: [
      'O PIB soma o que o país produz num ano. Pela despesa: consumo, investimento, governo e o saldo do comércio externo.',
      '= PIB = C + I + G + X − M',
      'Inflação é a alta geral dos preços. Juro nominal é o do contrato; o real desconta a inflação, e é o que importa para decidir um investimento:',
      '= 1 + real = [1 + nominal//1 + inflação]',
      'O banco central sobe os juros para esfriar a economia e segurar os preços, ao custo de menos investimento e emprego. A tecnologia muda o que se produz e quem trabalha: ganhos de produtividade não se distribuem sozinhos.'],
      pratica: { texto: 'Um projeto de eficiência com juro real de 3 % ao ano. Suba o juro para 10 % e veja o valor presente cair: é assim que a política monetária chega às decisões de engenharia.', ferramenta: 'viavel', v: { i: 3 } },
      exercicios: [
        ex('Uma aplicação rende 8 % ao ano, com inflação de 5 %. Qual é o juro real?', '%', 100 * (1.08 / 1.05 - 1), '[1,08//1,05] = 1,0286, ou 2,86 %. Subtrair daria 3 %, só uma aproximação.'),
        ex('Em bilhões: consumo 600, investimento 150, governo 200, exportações 120 e importações 100. Qual é o PIB, em bilhões?', '', 970, '600 + 150 + 200 + 120 − 100 = 970.')] },
  ],
  EPR12990: [
    { id: 'juros', titulo: 'Juros e sistemas de financiamento', teoria: [
      'Dinheiro hoje vale mais que o mesmo valor daqui a um ano. A taxa de juros faz a troca entre as datas:',
      '= F = P · (1 + i)^n',
      'Nunca some valores de datas diferentes sem levá-los para a mesma. Taxa mensal vira anual por potência, e não multiplicando por 12.',
      'Na tabela Price a parcela é constante; no começo quase tudo é juro. No SAC a amortização é constante e a parcela cai com o tempo. No total o SAC paga menos juros, porque a dívida diminui antes.',
      '= Price: parcela = P · [i//1 − (1 + i)^{−n}]'],
      pratica: sketch('Tabela Price', 'O programa abre cada parcela em juros e amortização. Troque a taxa e o prazo pelos de um financiamento que você conheça.', prog('Financiamento de 10 mil em 12 vezes, 2 % ao mes', '', `
float divida = 10000, i = 0.02;
const int n = 12;
float parcela = divida * i / (1 - pow(1 + i, -n)), juros = 0;
Serial.print("parcela = ");  Serial.println(parcela);
for (int k = 1; k <= n; k++) {
  float j = divida * i;
  juros += j;
  divida -= parcela - j;
  Serial.print(k);  Serial.print(": juros ");  Serial.print(j);  Serial.print("  divida ");  Serial.println(divida);
}
Serial.print("total = ");  Serial.println(juros);`)),
      exercicios: [
        ex('R$ 1000 rendem 1 % ao mês. Quanto há depois de 12 meses, em reais?', '', 1000 * 1.01 ** 12, '1000 · 1,01^{12} = 1126,83.', 0.005),
        ex('R$ 10 000 são financiados em 12 parcelas iguais, a 2 % ao mês, pela tabela Price. Quanto é a parcela, em reais?', '', 200 / (1 - 1.02 ** -12), '10 000 · [0,02//1 − 1,02^{−12}] = 945,60.', 0.005)] },
    { id: 'vpl', titulo: 'VPL, TIR e tempo de retorno', teoria: [
      'O valor presente líquido traz todas as entradas e saídas para hoje, na taxa que o dinheiro renderia em outro lugar (a taxa mínima de atratividade). Positivo: o projeto ganha dessa alternativa.',
      '= VPL = −investimento + Σ [entrada_k//(1 + i)^k]',
      'A TIR é a taxa que zera o VPL. Serve para comparar com a mínima, mas engana ao comparar projetos de tamanhos diferentes; nesse caso, fique com o VPL.',
      'O tempo de retorno simples é fácil de explicar, e ignora tanto os juros quanto o que acontece depois.'],
      pratica: { texto: 'Trocar motores por outros mais eficientes. Compare VPL, TIR e tempo de retorno, e veja qual muda mais quando a taxa sobe.', ferramenta: 'viavel' },
      exercicios: [
        ex('Um projeto custa R$ 1000 e rende R$ 500 por ano durante 3 anos. Qual é o VPL a 10 % ao ano, em reais?', '', -1000 + 500 / 1.1 + 500 / 1.21 + 500 / 1.331, '[500//1,1] + [500//1,21] + [500//1,331] = 454,5 + 413,2 + 375,7 = 1243,4. Menos 1000: 243,4.'),
        ex('Investem-se R$ 1000 e recebem-se R$ 1200 um ano depois, de uma vez. Qual é a TIR?', '%', 20, '[1200//1000] − 1 = 0,20, ou 20 %.')] },
    { id: 'substituicao', titulo: 'Depreciação, imposto e troca de equipamento', teoria: [
      'Depreciação é o custo do equipamento espalhado pelos anos de uso. Ela não é dinheiro que sai, mas reduz o lucro tributável, e o imposto que se deixa de pagar é uma entrada de verdade.',
      '= linear: [compra − valor residual//vida]',
      'Uma máquina velha custa menos capital por ano e mais manutenção. A vida econômica é a que dá o menor custo anual, somados os dois.',
      'Com incerteza, não confie num número só. Refaça a conta com o preço, a vida e a taxa variando: se o sinal do VPL muda fácil, a decisão depende do que você menos conhece.'],
      pratica: sketch('Vida econômica', 'Custo anual de uma máquina de R$ 50 mil cuja manutenção cresce R$ 2 mil por ano, sem juros. O mínimo é a hora de trocar.', prog('Custo medio por ano de uso', '', `
float melhor = 1e9;
int vida = 0;
for (int n = 1; n <= 15; n++) {
  float manutencao = 2000.0 * (n - 1) / 2;       // media de 0, 2000, 4000...
  float anual = 50000.0 / n + manutencao;
  Serial.print(n);  Serial.print(" anos: ");  Serial.println(anual);
  if (anual < melhor) { melhor = anual; vida = n; }
}
Serial.print("vida = ");  Serial.println(vida);`)),
      exercicios: [
        ex('Uma máquina de R$ 50 000 vale R$ 10 000 depois de 10 anos. Quanto se deprecia por ano, em reais, pelo método linear?', '', 4000, '[50 000 − 10 000//10] = 4000.'),
        ex('R$ 12 000 são pagos em 12 meses pelo SAC, a 1 % ao mês. Quanto é a primeira parcela, em reais?', '', 1120, 'A amortização é [12 000//12] = 1000, e os juros do primeiro mês, 120. Total de 1120.')] },
  ],
};

/** Lições que completam ementas de disciplinas que já existiam. Entram no fim da lista. */
export const COMPLEMENTOS: Record<string, Licao[]> = {
  ELE15924: [
    { id: 'seguranca', titulo: 'Segurança e potência dos componentes', teoria: [
      'O que machuca é a corrente que atravessa o corpo. A partir de uns 10 mA os músculos travam; acima de 30 mA por mais de um segundo, o coração pode fibrilar. Com a pele molhada a resistência despenca, e uma tensão pequena já é perigosa.',
      'Regras de bancada: desligue antes de mexer, descarregue os capacitores, trabalhe com uma mão, longe de anéis e pulseiras, e nunca sozinho com a rede. Osciloscópio ligado à tomada tem a garra no terra: encostá-la numa fase é um curto.',
      'Todo componente tem um limite de potência. O resistor comum aguenta 0,25 W; use a metade disso.',
      '= P = V · I = [V^2//R]'],
      pratica: circuito('Potência no resistor', 'R2 é de 0,25 W. Calcule a potência nele com a tensão e a corrente medidas. Baixe R2 para 100 Ω: ela passa do limite, e na bancada ele escureceria.', 'ELE15924', 'medir', { 'fonte1.v': 9, 'resistor1.r': 47, 'resistor2.r': 1000 }),
      exercicios: [
        ex('Alguém toca 127 V com a pele seca, e o caminho pelo corpo tem 1500 Ω. Que corrente passa?', 'A', 127 / 1500, 'I = [127//1500] = 84,7 mA, o bastante para matar. O DR abre com 30 mA.'),
        ex('Qual é a maior tensão em um resistor de 100 Ω e 0,25 W?', 'V', 5, 'V = √(P · R) = √(0,25 · 100) = 5 V.')] },
    { id: 'sensores', titulo: 'Sensores e atuadores', teoria: [
      'Um sensor transforma uma grandeza em sinal elétrico. Os resistivos, como o LDR e o termistor, entram num divisor de tensão. Outros já dão uma tensão pronta: o LM35 entrega 10 mV por grau.',
      'Escolha o resistor do divisor perto do valor do sensor no meio da faixa: é onde a tensão mais varia.',
      'Sensibilidade é quanto a saída muda por unidade medida; resolução é o menor degrau que se distingue; exatidão é o quanto o valor está certo. Um sensor pode ter muita resolução e pouca exatidão.',
      'Atuadores fazem o caminho de volta, e quase sempre pedem mais corrente do que um pino dá: use transistor ou relé.'],
      pratica: doExemplo('Luz de poste automática', 'LDR em um divisor', 'Toque no sensor e mude a luz até o LED trocar. Leia no código o limite e calcule a tensão do divisor nesse ponto.'),
      exercicios: [
        ex('Um LM35 marca 253 mV. Qual é a temperatura?', '°C', 25.3, 'São 10 mV por grau: [253//10] = 25,3 °C.'),
        ex('Um LM35 é lido por um conversor de 10 bits com referência de 5 V. Quantos graus vale cada degrau?', '°C', 5 / 1024 / 0.01, '[5//1024] = 4,88 mV por degrau, ou 0,488 °C.')] },
  ],
  ELE15935: [
    { id: 'hdl', titulo: 'Linguagens de descrição e FPGA', teoria: [
      'Em VHDL ou Verilog não se escreve um programa que roda passo a passo: descreve-se um circuito, e todas as linhas valem ao mesmo tempo. Uma ferramenta de síntese transforma o texto em portas e flip-flops.',
      'A lógica combinacional sai de atribuições diretas; a sequencial, de um bloco sensível à borda do relógio. Se um caminho do bloco combinacional não define a saída, a ferramenta cria uma memória sem você pedir: é o erro clássico do latch.',
      'Dentro da FPGA não há portas prontas. Há milhares de tabelas pequenas, as LUTs: a de 4 entradas é uma memória de 16 bits, e gravar os bits certos faz dela qualquer função de 4 variáveis. Ao lado de cada LUT fica um flip-flop, e uma malha de fios programável liga tudo.'],
      pratica: circuito('Um multiplexador como LUT', 'O 74151 faz o que uma LUT de 3 entradas faz: as variáveis escolhem qual dos 8 bits gravados sai. Mude as ligações das entradas de dados e você muda a função, sem trocar nenhuma porta.', 'ELE15935', 'combinacionais'),
      exercicios: [
        ex('Quantos bits de configuração tem uma LUT de 6 entradas?', '', 64, 'Um bit para cada linha da tabela-verdade: 2^6 = 64.', 0),
        ex('Um contador divide um relógio de 50 MHz para dar um pulso por segundo. Quantos flip-flops ele precisa ter?', '', 26, 'Ele conta 50 milhões de estados. 2^{25} = 33,6 milhões é pouco; 2^{26} = 67,1 milhões serve: são 26.', 0)] },
  ],
  ELE15940: [
    { id: 'sintese', titulo: 'Síntese de circuitos', teoria: [
      'Analisar é achar a resposta de um circuito dado. Sintetizar é o contrário: a resposta é dada, e o circuito, a incógnita. Em geral há várias soluções.',
      'Uma impedância feita de R, L e C positivos precisa ser uma função real positiva: polos e zeros no semiplano esquerdo, e os que estiverem no eixo, simples.',
      'O método de Foster abre a impedância em frações parciais e reconhece cada parcela: constante é resistor, termo em s é indutor, e a/(s + b) é um resistor em paralelo com um capacitor.',
      '= [a//s + b]: C = [1//a] e R = [a//b]',
      'O método de Cauer faz divisões sucessivas e dá uma escada. É dele que saem os filtros LC em escada.'],
      pratica: circuito('Um RC para medir', 'Em Análise, peça a função de transferência deste circuito. Depois faça a síntese: escolha R e C para um corte de 500 Hz e confira no Bode.', 'ELE15940', 'frequencia'),
      exercicios: [
        ex('Sintetize Z(s) = [s + 3//s + 1] como um resistor em série com um RC em paralelo. Quanto vale o capacitor, em farads?', '', 0.5, 'Z = 1 + [2//s + 1]: resistor de 1 Ω em série, e C = [1//2] = 0,5 em paralelo com R = 2 Ω.'),
        ex('Z(s) = [s^2 + 4//s] é um indutor em série com um capacitor. Quanto vale o capacitor, em farads?', '', 0.25, 'Z = s + [4//s]: L = 1 H e [1//C] = 4, então C = 0,25.')] },
  ],
  ELE15942: [
    { id: 'kernel', titulo: 'Kernel multitarefa e tempo real', teoria: [
      'Um kernel divide o processador entre tarefas. No cooperativo, cada tarefa roda até devolver o controle: é simples e não precisa de trava, mas uma tarefa lenta atrasa todas. No preemptivo, uma interrupção tira a tarefa menos urgente do processador na hora.',
      'Tempo real não é ser rápido, é cumprir prazos sempre. Com prioridades fixas, dê a maior a quem tem o menor período. Uma condição suficiente para n tarefas cumprirem os prazos:',
      '= Σ [tempo de execução//período] ≤ n · (2^{1/n} − 1)',
      'Quando duas tarefas dividem um dado, uma pode ler no meio da escrita da outra. Proteja com um mutex ou desligando a interrupção por um instante. Se a tarefa urgente espera uma trava que está com a lenta, acontece a inversão de prioridade, que já travou uma sonda em Marte.'],
      pratica: circuito('Núcleo cooperativo', 'Duas tarefas, dois períodos, nenhum delay. Ponha delay(400) dentro de relata e veja o LED perder o ritmo: é o preço do cooperativo.', 'ELE15942', 'interrupcao', {}, KERNEL),
      exercicios: [
        ex('Até que ocupação, em %, a condição garante os prazos de 2 tarefas com prioridades fixas?', '%', 200 * (Math.SQRT2 - 1), '2 · (√2 − 1) = 0,828, ou 82,8 %.'),
        ex('Uma tarefa gasta 2 ms a cada 10 ms e outra, 15 ms a cada 50 ms. Quantos % do processador elas ocupam?', '%', 50, '[2//10] + [15//50] = 0,5, ou 50 %. Fica abaixo de 82,8 %: os prazos são cumpridos.')] },
    { id: 'bootloader', titulo: 'Bootloader e confiabilidade', teoria: [
      'O bootloader é um programa pequeno que roda primeiro. No Uno ele ocupa os últimos 512 bytes da memória, espera um instante por um programa novo pela serial, grava se houver, e passa o controle. É o que dispensa um gravador, e é com ele que este app conversa pela USB.',
      'Uma atualização pode ser cortada no meio. Um bootloader sério confere o programa antes de rodar, com uma soma de verificação ou CRC, e guarda a versão anterior.',
      'O cão de guarda (watchdog) é um contador que reinicia o chip se o programa não o zerar a tempo. Ele não conserta o erro: faz o sistema voltar sozinho. Zere-o num ponto só, depois de conferir que todas as tarefas andaram.'],
      pratica: sketch('CRC de um bloco', 'O programa calcula o CRC-8 de um texto e depois troca um único bit: a conta muda por completo. Troque dois bits e veja que ele também percebe.', prog('CRC-8 com polinomio 0x07', `
byte crc8(const char* s) {
  byte c = 0;
  while (*s) {
    c ^= *s++;
    for (int k = 0; k < 8; k++) c = c & 0x80 ? (c << 1) ^ 0x07 : c << 1;
  }
  return c;
}`, `
char bloco[] = "123456789";
Serial.print("crc = ");     Serial.println(crc8(bloco));
bloco[3] ^= 1;
Serial.print("trocado = "); Serial.println(crc8(bloco));`)),
      exercicios: [
        ex('O ATmega328P tem 32 KB de memória de programa (32 768 bytes) e o bootloader ocupa 512 bytes. Quantos bytes sobram?', '', 32256, '32 768 − 512 = 32 256.', 0),
        ex('Quanto tempo levam 30 720 bytes a 115 200 bits/s, com 10 bits por byte, sem contar as confirmações?', 's', 307200 / 115200, '[307 200//115 200] = 2,67 s.')] },
  ],
  ELE15943: [
    { id: 'fonte-linear', titulo: 'Fonte linear e carga ativa', teoria: [
      'A fonte linear tem transformador, retificador, filtro e regulador. O regulador em série é um transistor que segura a diferença entre a entrada e a saída, e essa diferença vira calor. Com um zener na base, a saída é a tensão do zener menos V_{BE}.',
      '= rendimento máximo = [V_{saída}//V_{entrada}]',
      'Num amplificador, um resistor de coletor grande dá mais ganho, mas pede uma fonte de tensão enorme. A saída é trocar o resistor por uma fonte de corrente feita com transistor: a carga ativa. Ela tem resistência alta para o sinal e gasta pouca tensão contínua.',
      '= ganho máximo = g_m · (r_{o1} em paralelo com r_{o2}) = [V_A//2 · V_T], com r_o iguais',
      'É por isso que um único estágio dentro de um circuito integrado ganha mil vezes, e o mesmo circuito com resistores, cem.'],
      pratica: circuito('Referência com zener', 'Este é o começo da fonte: o zener segura a tensão. Mude a carga de 1 kΩ para 200 Ω: ele sai da regulação, porque a corrente toda foi para a carga. O transistor em série resolve isso.', 'ELE15943', 'zener'),
      exercicios: [
        ex('Um regulador em série usa um zener de 5,6 V na base de um transistor com V_{BE} = 0,7 V. Qual é a tensão de saída?', 'V', 4.9, '5,6 − 0,7 = 4,9 V.'),
        ex('Um estágio com carga ativa tem os dois transistores com V_A = 100 V. Qual é o módulo do ganho? Use V_T = 26 mV.', '', 100 / 0.052, '[V_A//2 · V_T] = [100//0,052] = 1923. A corrente não entra na conta.')] },
  ],
};
