// Lições das disciplinas de laboratório de química, ambiente, pesquisa, segurança, gestão, leis e extensão. Leis e normas conferidas só em parte em 24/12/2026: antes de usar um número fora do exercício, veja o texto da lei.
import type { Licao } from './licoes.ts';
import { circuito, ex, prog, sketch } from './licoesExatas.ts';
import { doExemplo } from './licoesCiencias.ts';

const PI = Math.PI;

export const GERAIS: Record<string, Licao[]> = {
  QUI15928: [
    { id: 'bancada', titulo: 'Segurança, vidraria e diluição', teoria: [
      'Antes de abrir um frasco, leia a ficha de segurança (FDS). Óculos, jaleco e calçado fechado sempre; o que solta vapor vai para a capela. Ao diluir ácido, ponha o ácido na água, devagar. O contrário ferve e espirra.',
      'A vidraria tem precisão diferente. Béquer e erlenmeyer servem para misturar; proveta mede de modo grosseiro; pipeta, bureta e balão volumétrico medem com erro de décimos de por cento.',
      'Diluir não muda a quantidade de soluto, só o volume:',
      '= C_1 · V_1 = C_2 · V_2',
      'Resíduo não vai para a pia: cada tipo tem o seu frasco, com rótulo.'],
      pratica: sketch('Diluição em série', 'O programa dilui dez vezes por etapa, como numa fileira de tubos. Troque o fator e veja em quantas etapas a solução chega a um milésimo.', prog('Diluicao simples e em serie', '', `
float c1 = 12, c2 = 0.6, v2 = 250;      // mol/L, mol/L, mL
Serial.print("pipetar = ");  Serial.println(c1 > 0 ? c2 * v2 / c1 : 0);
float c = 1;
for (int tubo = 1; tubo <= 5; tubo++) {
  c = c * 1 / (1 + 9);                  // 1 mL da anterior e 9 mL de agua
  Serial.print("tubo ");  Serial.print(tubo);  Serial.print(": ");  Serial.println(c, 6);
}`)),
      exercicios: [
        ex('Quantos mililitros de HCl a 12 mol por litro fazem 250 mL de solução a 0,6 mol por litro?', '', 12.5, 'V_1 = [0,6 · 250//12] = 12,5. Ponha água no balão antes do ácido.'),
        ex('Uma bureta tem incerteza de 0,05 mL e mediu 20 mL. Qual é o erro relativo?', '%', 0.25, '[0,05//20] = 0,0025, ou 0,25 %. Gastar pouco volume piora a medida.')] },
    { id: 'estrutura', titulo: 'Átomos, tabela periódica e ligações', teoria: [
      'No átomo de hidrogênio a energia só tem certos valores. Quando o elétron desce de um nível a outro, sai luz de uma cor certa. É por isso que cada metal dá a sua cor à chama: sódio amarelo, cobre verde, potássio violeta.',
      '= [1//λ] = R_H · (1/n_1^2 − 1/n_2^2)',
      'R_H vale 1,097 · 10^7 por metro, e n_1 e n_2 são os níveis de chegada e de saída.',
      'A coluna da tabela diz quantos elétrons de valência o átomo tem, e eles decidem a ligação. Metal com ametal troca elétrons (iônica); ametais compartilham (covalente); nos metais os elétrons ficam soltos, e por isso eles conduzem.',
      'No laboratório, um teste de condutividade separa os casos: sal sólido não conduz, sal dissolvido conduz, açúcar dissolvido não conduz.'],
      pratica: sketch('Linhas do hidrogênio', 'O programa calcula as cores da série de Balmer, as que se veem numa lâmpada de hidrogênio. Mude o nível de chegada para 1 e as linhas vão para o ultravioleta.', prog('Serie de Balmer', '', `
const float R = 1.0968e7;
int chega = 2;
for (int n = 3; n <= 6; n++) {
  float um = R * (1.0 / (chega * chega) - 1.0 / (n * n));
  Serial.print("de ");  Serial.print(n);  Serial.print(": ");  Serial.print(1e9 / um);  Serial.println(" nm");
  if (n == 3) { Serial.print("vermelha = "); Serial.println(1e9 / um); }
}`)),
      exercicios: [
        ex('Qual é o comprimento de onda, em nanômetros, da luz do hidrogênio quando o elétron desce do nível 3 para o 2?', '', 1e9 / (1.0968e7 * (1 / 4 - 1 / 9)), '[1//λ] = 1,097 · 10^7 · (0,25 − 0,1111) = 1,523 · 10^6. λ = 656, uma luz vermelha.'),
        ex('Quantos elétrons de valência a molécula de CO₂ tem ao todo?', '', 16, 'O carbono tem 4 e cada oxigênio, 6: 4 + 12 = 16. São 4 pares nas ligações duplas e 4 pares livres.', 0)] },
    { id: 'titulacao', titulo: 'Titulação', teoria: [
      'Titular é medir uma concentração desconhecida gastando uma conhecida. A bureta pinga a base no ácido até o indicador mudar de cor: é o ponto final, que deve cair perto do ponto de equivalência.',
      '= C_a · V_a = C_b · V_b, para ácido e base de um próton',
      'A curva de pH é quase plana no começo e dá um salto na equivalência. Por isso uma gota basta para virar a cor. Com ácido e base fortes, a equivalência é em pH 7.',
      'Faça três titulações e use a média das que concordam. A primeira serve só para achar a região.'],
      pratica: sketch('Curva de titulação', 'O programa calcula o pH a cada volume de NaOH. Veja o salto perto de 25 mL. Dobre a concentração do ácido e veja para onde ele vai.', prog('25 mL de HCl 0,1 M com NaOH 0,1 M', '', `
float ca = 0.1, va = 25, cb = 0.1;
for (float vb = 0; vb <= 40; vb += 2.5) {
  float sobra = (ca * va - cb * vb) / (va + vb);   // mol/L de acido, ou de base se negativo
  float ph = fabs(sobra) < 1e-6 ? 7 : sobra > 0 ? -log10(sobra) : 14 + log10(-sobra);
  Serial.print(vb, 1);  Serial.print(" mL: ");  Serial.println(ph);
  if (vb == 10) { Serial.print("dez = "); Serial.println(ph, 3); }
}
Serial.print("equivale = ");  Serial.println(ca * va / cb);`)),
      exercicios: [
        ex('Titularam-se 25 mL de HCl com 20 mL de NaOH a 0,1 mol por litro. Qual é a concentração do ácido, em mol por litro?', '', 0.08, 'C_a = [0,1 · 20//25] = 0,08.'),
        ex('A 25 mL de HCl a 0,1 mol por litro juntam-se 10 mL de NaOH a 0,1. Qual é o pH?', '', -Math.log10(1.5 / 35), 'Sobram 2,5 − 1,0 = 1,5 milimol de ácido em 35 mL: 0,0429 mol por litro. pH = −log 0,0429 = 1,37.')] },
    { id: 'calor-velocidade', titulo: 'Calorimetria e cinética na bancada', teoria: [
      'Um copo de isopor com tampa é um calorímetro razoável. Meça a temperatura antes e depois: o calor que a reação soltou foi parar na água.',
      '= Q = m · c · ΔT, com c = 4,18 J por g por °C',
      'Divida pelo número de mols para achar o ΔH. Se a água esquentou, a reação é exotérmica e o ΔH é negativo.',
      'Para achar a ordem de uma reação, dobre um reagente e mantenha os outros. Se a velocidade não muda, a ordem é zero; se dobra, um; se quadruplica, dois.',
      '= v = k · A^a · B^b'],
      pratica: sketch('Calorímetro', 'O programa acha o ΔH pela temperatura e a ordem pela razão de velocidades. Ponha os seus dados no lugar.', prog('Calor de reacao e ordem de reacao', '', `
float massa = 100, dT = 6.5, mols = 0.05;
float q = massa * 4.18 * dT;
Serial.print("calor = ");  Serial.println(q);
Serial.print("entalpia = ");  Serial.println(-q / mols / 1000);
float c[] = {0.1, 0.2}, v[] = {0.003, 0.012};
Serial.print("ordem = ");  Serial.println(log(v[1] / v[0]) / log(c[1] / c[0]));`)),
      exercicios: [
        ex('Uma reação de 0,05 mol esquenta 100 g de solução em 6,5 °C. Qual é o ΔH, em kJ por mol?', '', -100 * 4.18 * 6.5 / 0.05 / 1000, 'Q = 100 · 4,18 · 6,5 = 2717 J. Dividido por 0,05 mol dá 54 340 J, e a reação solta calor: ΔH = −54,3.'),
        ex('Dobrar a concentração de um reagente faz a velocidade passar de 0,003 para 0,012 mol por litro por segundo. Qual é a ordem nesse reagente?', '', 2, 'A velocidade ficou 4 vezes maior, e 2^2 = 4: ordem 2.')] },
  ],
  HID15930: [
    { id: 'ecossistemas', titulo: 'Ecossistemas, recursos e sustentabilidade', teoria: [
      'Num ecossistema a energia passa e a matéria circula. De um nível da cadeia alimentar ao seguinte sobra perto de 10 % da energia, e por isso há poucos predadores no topo.',
      'Uma população sem limites cresce como exponencial. Com recursos finitos ela se acomoda na capacidade de suporte K:',
      '= [dN//dt] = r · N · (1 − N/K)',
      'O crescimento é maior em N = K/2. Um recurso renovável, como peixe ou madeira, só é sustentável se a retirada não passar desse crescimento.',
      'Desenvolvimento sustentável é atender às necessidades de hoje sem tirar das próximas gerações o meio de atender às delas. Pesa ao mesmo tempo o ambiente, as pessoas e a economia.'],
      pratica: sketch('Pesca sustentável', 'O programa simula 40 anos de um cardume com pesca. Com 100 toneladas por ano ele se mantém; suba para 140 e ele acaba.', prog('Crescimento logistico com retirada', '', `
float K = 1000, r = 0.5, N = 800, pesca = 100;
for (int ano = 1; ano <= 40; ano++) {
  N += r * N * (1 - N / K) - pesca;
  if (N < 0) N = 0;
  if (ano % 5 == 0) { Serial.print("ano "); Serial.print(ano); Serial.print(": "); Serial.println(N); }
}
Serial.print("final = ");   Serial.println(N);
Serial.print("maximo = ");  Serial.println(r * K / 4);`)),
      exercicios: [
        ex('Um cardume tem K = 1000 toneladas e r = 0,5 por ano. Quantas toneladas por ano, no máximo, dá para pescar sem acabar com ele?', '', 125, 'O crescimento é maior em N = 500: 0,5 · 500 · 0,5 = 125.'),
        ex('Uma casa gasta 200 kWh por mês, e a rede emite 0,05 kg de CO₂ por kWh. Quantos quilogramas ela emite por ano?', '', 120, '200 · 12 · 0,05 = 120. O fator muda a cada ano, conforme quanto as térmicas rodam.')] },
    { id: 'agua', titulo: 'Água, esgoto e saneamento', teoria: [
      'A DBO mede quanto oxigênio as bactérias gastam para comer a matéria orgânica da água. Esgoto doméstico tem perto de 300 mg/L. Num rio limpo ela fica abaixo de 5, que é o limite da classe 2 na CONAMA 357.',
      'Onde o esgoto entra no rio, a concentração é a média ponderada pelas vazões:',
      '= C = [Q_r · C_r + Q_e · C_e//Q_r + Q_e]',
      'Rio abaixo o oxigênio cai, passa por um mínimo e volta: é a autodepuração. O mínimo fica longe do lançamento, onde ninguém olha.',
      'A CONAMA 430 pede, no lançamento de esgoto tratado, pH de 5 a 9, menos de 40 °C e DBO de até 120 mg/L, ou remoção de pelo menos 60 %. Estados podem ser mais rígidos.',
      'Saneamento é água, esgoto, lixo e drenagem. É saúde pública: evita diarreia, hepatite e leptospirose.'],
      pratica: sketch('Oxigênio num rio', 'O programa segue o oxigênio rio abaixo depois de um lançamento de esgoto. Ache o dia pior. Reduza a DBO inicial, como faria uma estação de tratamento, e compare.', prog('Modelo de Streeter-Phelps', '', `
float mistura = (10 * 2 + 0.5 * 120) / 10.5;   // rio e esgoto, em m3/s e mg/L
Serial.print("mistura = ");  Serial.println(mistura, 3);
float L = 20, D = 1, kd = 0.3, kr = 0.6, h = 0.01, pior = 0, dia = 0;
for (int i = 1; i <= 1000; i++) {
  float dD = kd * L - kr * D;
  L -= h * kd * L;
  D += h * dD;
  if (D > pior) { pior = D; dia = i * h; }
}
Serial.print("deficit = ");  Serial.println(pior);
Serial.print("critico = ");  Serial.println(dia);`)),
      exercicios: [
        ex('Um rio de 10 m³/s com DBO de 2 mg/L recebe 0,5 m³/s de esgoto com 120 mg/L. Qual é a DBO da mistura, em mg/L?', '', 80 / 10.5, '[10 · 2 + 0,5 · 120//10,5] = 7,62. Passa do limite de 5 da classe 2.'),
        ex('Uma estação recebe esgoto com DBO de 300 mg/L e lança com 90. Que remoção ela consegue?', '%', 70, '[300 − 90//300] = 0,7, ou 70 %. Cumpre os 60 % e os 120 mg/L.')] },
    { id: 'ar-residuos', titulo: 'Ar, resíduos e licença ambiental', teoria: [
      'Os poluentes do ar mais vigiados são material particulado, ozônio, SO₂, NO₂ e CO. A CONAMA 506, de 2024, aperta os limites por etapas: a segunda vale desde 2025 e a terceira começa em 2033. A inversão térmica, comum no inverno, põe uma tampa de ar quente sobre a cidade e prende a poluição.',
      'Para passar de ppm a mg/m³ a 25 °C e 1 atm, use a massa molar M e o volume molar, 24,45 L:',
      '= mg/m³ = [ppm · M//24,45]',
      'A Política Nacional de Resíduos Sólidos põe em ordem: não gerar, reduzir, reutilizar, reciclar, tratar e, por último, aterrar. Pilhas, lâmpadas, pneus e eletrônicos têm logística reversa: quem vende recebe de volta.',
      'O licenciamento clássico tem três fases: prévia (o lugar serve?), de instalação (pode construir) e de operação (pode funcionar). A Lei 15.190, de 2025, reviu as regras e criou caminhos simplificados. Confira o que vale para o seu caso no órgão do estado.'],
      pratica: sketch('Vida de um aterro', 'O programa enche um aterro ano a ano. Separe 30 % para reciclagem e veja quantos anos ele ganha.', prog('Enchimento de um aterro', '', `
float pessoas = 50000, porDia = 1.0, densidade = 700;   // kg por pessoa, kg/m3
float recicla = 0, volume = 500000, usado = 0;
Serial.print("diario = ");  Serial.println(pessoas * porDia / densidade);
int anos = 0;
while (usado < volume) {
  usado += pessoas * porDia * 365 * (1 - recicla) / densidade;
  pessoas *= 1.01;
  anos++;
}
Serial.print("anos = ");  Serial.println(anos);
Serial.print("monoxido = ");  Serial.println(9 * 28.0 / 24.45);`)),
      exercicios: [
        ex('Uma cidade de 50 mil pessoas gera 1 kg de lixo por pessoa por dia. Compactado a 700 kg/m³, quantos m³ ocupa por dia?', '', 500 / 7, '[50 000//700] = 71,4.'),
        ex('Quantos mg/m³ são 9 ppm de CO (M = 28) a 25 °C e 1 atm?', '', 9 * 28 / 24.45, '[9 · 28//24,45] = 10,3.')] },
  ],
  ELE15938: [
    { id: 'pergunta', titulo: 'Pergunta, hipótese e tipo de pesquisa', teoria: [
      'Uma pesquisa começa por uma pergunta que ainda não tem resposta e que um dado pode responder. A hipótese é um palpite que pode dar errado: se nenhum resultado possível a derruba, ela não é científica.',
      'Pela finalidade, a pesquisa é básica ou aplicada. Pelo objetivo, exploratória, descritiva ou explicativa. Pelo método, bibliográfica, experimental, estudo de caso, levantamento ou simulação.',
      'Num experimento muda-se um fator e controla-se o resto. Sorteie a ordem dos ensaios: assim o aquecimento da bancada ou o cansaço não se confundem com o efeito que você procura.',
      'Num levantamento de opinião, o tamanho da amostra depende da margem de erro E, não do tamanho da população:',
      '= n = [1,96^2 · p · (1 − p)//E^2], com p = 0,5 no pior caso'],
      pratica: sketch('Sorteio de ensaios', 'O programa lista os oito ensaios de três fatores com dois níveis, em ordem sorteada. Mude a semente para sortear de novo e anote a semente no relatório: é o que permite repetir.', prog('Planejamento fatorial 2x2x2 em ordem sorteada', '', `
randomSeed(42);
int ordem[8];
for (int i = 0; i < 8; i++) ordem[i] = i;
for (int i = 7; i > 0; i--) { int j = random(i + 1), t = ordem[i]; ordem[i] = ordem[j]; ordem[j] = t; }
int soma = 0;
for (int i = 0; i < 8; i++) {
  int e = ordem[i];  soma += e;
  Serial.print(e & 4 ? "tensao alta " : "tensao baixa ");
  Serial.print(e & 2 ? "carga alta " : "carga baixa ");
  Serial.println(e & 1 ? "quente" : "frio");
}
Serial.print("confere = ");  Serial.println(soma);
Serial.print("amostra = ");  Serial.println(ceil(1.96 * 1.96 * 0.25 / (0.05 * 0.05)));`)),
      exercicios: [
        ex('Quantas pessoas é preciso ouvir para uma margem de 5 % com 95 % de confiança, no pior caso? Arredonde para cima.', '', 385, '[1,96^2 · 0,25//0,05^2] = 384,2, ou seja, 385.', 0),
        ex('Um experimento cruza 3 fatores com 2 níveis cada, e cada combinação é repetida 2 vezes. Quantos ensaios são?', '', 16, '2^3 = 8 combinações, vezes 2: 16.', 0)] },
    { id: 'dados', titulo: 'Tirar conclusão dos dados', teoria: [
      'Duas médias diferentes não provam nada: pode ser acaso. O teste t compara a diferença com o quanto ela oscila:',
      '= t = [diferença das médias//s · √(2/n)], para dois grupos de n medidas com desvio s',
      'Com |t| acima de 2, mais ou menos, a diferença dificilmente é acaso. O valor p diz a chance de ver uma diferença assim se não houvesse efeito nenhum. Ele não diz a chance de a hipótese ser verdadeira.',
      'Testar vinte coisas e contar só a que deu certo é erro grave: com 5 % de falso alarme em cada uma, quase sempre alguma dá certo por sorte. Decida antes o que vai testar.',
      'Correlação não é causa. As vendas de sorvete e os afogamentos sobem juntos por causa do verão.'],
      pratica: sketch('Vinte testes sem efeito', 'O programa repete 500 vezes uma pesquisa com 20 testes em que nada acontece de verdade, e conta em quantas algum teste "deu certo". Troque 20 por 1 e compare.', prog('Falsos positivos por sorte', '', `
int testes = 20, enganos = 0;
for (int p = 0; p < 500; p++) {
  bool achou = false;
  for (int i = 0; i < testes; i++) if (random(10000) < 500) achou = true;
  if (achou) enganos++;
}
Serial.print("enganos = ");  Serial.println(enganos / 500.0);
Serial.print("t = ");  Serial.println((10.2 - 9.6) / (0.5 * sqrt(2.0 / 10)), 3);`)),
      exercicios: [
        ex('Dois grupos de 10 medidas têm médias 10,2 e 9,6 e desvio 0,5 em ambos. Quanto vale t?', '', 0.6 / (0.5 * Math.sqrt(0.2)), '[0,6//0,5 · √0,2] = [0,6//0,2236] = 2,68. Passa de 2: a diferença deve ser real.'),
        ex('Fazem-se 20 testes independentes, cada um com 5 % de falso alarme. Qual é a probabilidade de ao menos um falso alarme?', '', 1 - 0.95 ** 20, '1 − 0,95^{20} = 0,642.')] },
    { id: 'relatorio', titulo: 'Projeto, relatório, ética e financiamento', teoria: [
      'O projeto de pesquisa diz o quê (tema e objetivos), por quê (justificativa), como (método), quando (cronograma) e com quanto (orçamento). O relatório acrescenta o que deu, inclusive o que deu errado.',
      'As normas da ABNT mais usadas são a NBR 14724 (trabalhos acadêmicos), a 6023 (referências), a 10520 (citações) e a 6028 (resumo). Toda ideia de outra pessoa leva citação, mesmo reescrita.',
      'Copiar sem citar, inventar e escolher só os dados que agradam são fraudes. Guarde os dados brutos e o código: quem lê precisa poder repetir.',
      'Pesquisa com pessoas, até um questionário que as identifique, precisa passar antes por um Comitê de Ética, com consentimento de quem participa. A Lei 14.874, de 2024, e o Decreto 12.651, de 2025, tratam disso.',
      'Quem paga: CNPq e Capes no país, a Fapes no Espírito Santo, a Finep para inovação, os editais da própria universidade e os programas de pesquisa das concessionárias de energia.'],
      pratica: sketch('Índice h', 'O índice h é o maior número h de artigos com pelo menos h citações cada. O programa calcula o de uma lista já em ordem. Acrescente um artigo com 500 citações: o índice quase não muda.', prog('Indice h de uma lista de citacoes', 'int citacoes[] = {10, 8, 5, 4, 3};', `
int h = 0, n = sizeof(citacoes) / sizeof(citacoes[0]);
while (h < n && citacoes[h] >= h + 1) h++;
Serial.print("h = ");  Serial.println(h);`)),
      exercicios: [
        ex('Um pesquisador tem 5 artigos, com 10, 8, 5, 4 e 3 citações. Qual é o índice h?', '', 4, 'Há 4 artigos com 4 ou mais citações, mas não há 5 com 5 ou mais: h = 4.', 0),
        ex('Uma folha A4 tem 21 cm de largura. Com as margens da NBR 14724 na frente da folha, 3 cm à esquerda e 2 cm à direita, quantos centímetros sobram para o texto?', '', 16, '21 − 3 − 2 = 16. Uma figura mais larga que isso não cabe.')] },
  ],
  ELE15948: [
    { id: 'comunidade', titulo: 'Ouvir antes de projetar', teoria: [
      'Extensão não é levar uma solução pronta. É trabalhar com uma comunidade de fora da universidade num problema que ela reconhece como seu, e aprender com isso. A Resolução CNE/CES 7, de 2018, reserva a ela pelo menos 10 % da carga horária do curso.',
      'Comece por uma visita e uma conversa sem proposta na mão. Pergunte o que já foi tentado, quem usa, quem conserta e quem paga. Escreva o problema em uma frase e leia de volta para a pessoa.',
      'Para escolher entre vários problemas, a matriz GUT dá de 1 a 5 à gravidade, à urgência e à tendência de piorar, e multiplica:',
      '= prioridade = G · U · T',
      'Combine por escrito o que o grupo vai entregar, até quando, o que fica com a comunidade e como as fotos e os dados das pessoas serão usados.'],
      pratica: sketch('Matriz GUT', 'O programa ordena três problemas de uma escola. Discuta as notas com quem usa o lugar, não só com o grupo: a ordem muda?', prog('Gravidade x urgencia x tendencia', `
const char* nome[] = {"tomadas soltas", "sala escura", "sirene quebrada"};
int g[] = {5, 3, 4}, u[] = {4, 4, 5}, t[] = {4, 2, 3};`, `
int melhor = 0;
for (int i = 0; i < 3; i++) {
  Serial.print(nome[i]);  Serial.print(": ");  Serial.println(g[i] * u[i] * t[i]);
  if (g[i] * u[i] * t[i] > g[melhor] * u[melhor] * t[melhor]) melhor = i;
}
Serial.print("primeiro: ");  Serial.println(nome[melhor]);
Serial.print("sirene = ");   Serial.println(g[2] * u[2] * t[2]);`)),
      exercicios: [
        ex('Um curso tem 3600 horas. Quantas horas de extensão, no mínimo, ele precisa ter?', '', 360, '10 % de 3600 = 360.'),
        ex('Um problema recebe gravidade 4, urgência 5 e tendência 3. Qual é a prioridade na matriz GUT?', '', 60, '4 · 5 · 3 = 60, de um máximo de 125.')] },
    { id: 'consumo', titulo: 'Diagnóstico de energia de uma casa', teoria: [
      'O diagnóstico mais simples cabe numa folha: aparelho, potência, horas por dia, dias por mês. A soma tem de bater com a conta de luz; se não bater, falta um aparelho ou as horas estão erradas.',
      '= kWh = [W · horas · dias//1000]',
      'Chuveiro, geladeira e ar-condicionado costumam ser a maior parte. A geladeira liga e desliga sozinha: use o consumo da etiqueta, não a potência da placa.',
      'Veja também a segurança: tomada quente, benjamim em cima de benjamim, fio emendado sem proteção, falta de aterramento e de DR. Aponte o risco e chame um profissional. Aluno não mexe em instalação energizada.',
      'Confira se a família tem direito à tarifa social de energia: às vezes é o que mais ajuda.'],
      pratica: sketch('Conta da casa', 'O programa soma o consumo por aparelho. Troque a lista pela da sua casa e compare com a conta de luz.', prog('Consumo mensal por aparelho', `
struct Item { const char* nome; float w, h; int dias; };
Item casa[] = {{"chuveiro", 5500, 1.0, 30}, {"lampadas", 90, 5, 30}, {"televisao", 100, 6, 30}, {"ventilador", 80, 8, 30}};`, `
float total = 35;                        // geladeira, pela etiqueta
for (Item& i : casa) {
  float k = i.w * i.h * i.dias / 1000;
  total += k;
  Serial.print(i.nome);  Serial.print(" = ");  Serial.println(k);
}
Serial.print("total = ");  Serial.println(total);`)),
      exercicios: [
        ex('Quatro pessoas tomam um banho de 15 minutos por dia num chuveiro de 5500 W. Quantos kWh dá em 30 dias?', '', 165, 'São 4 · 0,25 = 1 hora por dia: 5,5 · 1 · 30 = 165.'),
        ex('Trocam-se 10 lâmpadas de 60 W por outras de 9 W, acesas 5 horas por dia. Quantos kWh se economizam em 30 dias?', '', 76.5, '10 · 51 · 5 · 30 = 76 500 Wh, ou seja, 76,5.')] },
    { id: 'oficina', titulo: 'Oficina de eletrônica numa escola', teoria: [
      'Uma oficina boa tem um objeto que funciona no fim e cabe em duas horas. Prefira pilha ou USB: nada de 127 V na mão de criança.',
      'Faça o roteiro em passos curtos, com uma foto por passo, e teste com alguém que nunca viu eletrônica. Onde a pessoa travar, o roteiro está errado, não ela.',
      'Leve peças a mais: LED queimado e fio partido são certos. Dez por cento de reserva costuma bastar.',
      '= R do LED = [V_{fonte} − V_{LED}//I]',
      'No fim, pergunte o que aprenderam e o que mudariam. Essa resposta vai para o relatório e melhora a próxima.'],
      pratica: doExemplo('Semáforo', 'Semáforo da oficina', 'Um semáforo é um bom primeiro projeto: três LEDs, três resistores e um programa curto. Mude os tempos e peça à turma um botão para o pedestre.'),
      exercicios: [
        ex('Um LED vermelho de 2 V vai trabalhar com 10 mA numa bateria de 9 V. Qual é o resistor?', 'Ω', 700, '[9 − 2//0,01] = 700 Ω. O comercial mais perto é 680 Ω.'),
        ex('Cada kit custa R$ 8,50 e a turma tem 30 alunos. Com 10 % de kits de reserva, quanto custa a oficina, em reais?', '', 280.5, '33 kits · 8,50 = 280,50.')] },
  ],
  ELE15959: [
    { id: 'solar', titulo: 'Iluminação solar sem rede', teoria: [
      'Onde a rede não chega, painel, controlador de carga e bateria dão conta de luz e celular. Comece pela energia de um dia, em Wh, e só depois escolha as peças.',
      'O sol de um dia cabe num número: as horas de sol pleno, HSP, perto de 4,5 a 5 no Espírito Santo. O painel precisa repor o dia, com as perdas:',
      '= P_{painel} = [E_{dia}//HSP · η]',
      'A bateria segura os dias nublados sem ser esvaziada até o fim. Chumbo-ácido aguenta uso diário até uns 50 %; lítio-ferro-fosfato, até 80 % ou mais:',
      '= C em Ah = [E_{dia} · dias de autonomia//V · profundidade]',
      'Dimensione pelo mês de menos sol, não pela média do ano. E combine com a comunidade quem limpa o painel e quem guarda dinheiro para a próxima bateria.'],
      pratica: sketch('Bateria dia a dia', 'O programa segue a carga da bateria por dez dias com alguns nublados. Troque a sequência de sol e ache a menor bateria que não deixa faltar luz.', prog('Sistema de 180 Wh por dia', 'float sol[] = {4.5, 4.5, 1.0, 0.5, 4.5, 5.0, 2.0, 1.0, 4.5, 4.5};', `
float consumo = 180, painel = 70, perdas = 0.7, bateria = 720;
Serial.print("painel = ");  Serial.println(consumo / (4.5 * perdas));
Serial.print("horas = ");   Serial.println(consumo * 2 / (12 * 0.5));
float carga = bateria, menor = bateria;
for (int d = 0; d < 10; d++) {
  carga = min(bateria, carga + painel * sol[d] * perdas) - consumo;
  if (carga < menor) menor = carga;
  Serial.print("dia ");  Serial.print(d + 1);  Serial.print(": ");  Serial.println(100 * carga / bateria);
}
Serial.print("menor = ");  Serial.println(100 * menor / bateria);`)),
      exercicios: [
        ex('Quatro lâmpadas de 9 W ficam acesas 5 horas por noite. Com 4,5 horas de sol pleno e rendimento de 70 %, que painel repõe o gasto?', 'W', 180 / 3.15, 'São 180 Wh por dia. [180//4,5 · 0,7] = 57,1 W. Compra-se um de 60 W ou mais.'),
        ex('Para esses 180 Wh por dia, qual é a bateria de 12 V, em Ah, que aguenta 2 dias sem sol com descarga de até 50 %?', '', 60, '[180 · 2//12 · 0,5] = 60.')] },
    { id: 'nivel', titulo: 'Medir e avisar: a caixa d\'água', teoria: [
      'Muito projeto de extensão é um sensor, uma regra e um aviso. A caixa d\'água da escola é um bom exemplo: falta água, ninguém vê, a aula para.',
      'O sensor ultrassônico mede o tempo de ida e volta do som. A 20 °C ele anda a 343 m/s:',
      '= d = [343 · t//2]',
      'A altura da água é a do sensor menos a distância. O volume sai da forma da caixa. Num cilindro, V = π · r^2 · h.',
      'Nunca ligue e desligue a bomba no mesmo nível: qualquer onda faz ela tremer. Use dois níveis, um para ligar e outro para desligar. É a histerese.',
      'Pense na falha: se o sensor parar, a bomba deve desligar, não ficar ligada.'],
      pratica: doExemplo('Trena ultrassônica', 'Nível da caixa d\'água', 'Imagine o sensor na tampa da caixa. Mude a distância e veja a leitura. Acrescente ao código a conta do volume e um LED que acende com menos de 30 %.'),
      exercicios: [
        ex('O eco volta em 5,8 ms. A quantos metros está a superfície da água, com o som a 343 m/s?', '', 343 * 0.0058 / 2, '[343 · 0,0058//2] = 0,995 metros.'),
        ex('Uma caixa cilíndrica de 1,2 metro de diâmetro tem 0,8 metro de água. Quantos litros são?', '', PI * 0.36 * 0.8 * 1000, 'π · 0,6^2 · 0,8 = 0,905 em m³, ou 905 litros.')] },
    { id: 'campo', titulo: 'Testar com quem vai usar', teoria: [
      'O protótipo que funciona na bancada falha no campo por motivos chatos: chuva, formiga, tomada desligada para ligar o ventilador. Teste no lugar, por semanas, antes de dizer que está pronto.',
      'A disponibilidade junta o tempo entre falhas e o tempo de conserto. Peça comum, que se acha no bairro, vale mais que peça melhor que vem de longe:',
      '= A = [MTBF//MTBF + MTTR]',
      'Alarme que toca à toa é desligado. Conte quantos avisos eram verdade, a precisão, e quantos problemas foram avisados, a revocação.',
      'Entregue junto um manual de uma página, com foto, o nome de quem chamar e o que fazer quando parar.'],
      pratica: sketch('Histerese da bomba', 'O programa enche uma caixa com o nível tremendo. Com um só limite a bomba parte muitas vezes; com dois, poucas. Partida demais queima motor.', prog('Partidas da bomba com e sem histerese', `
int partidas(float liga, float desliga) {
  randomSeed(7);
  float nivel = 50;  bool bomba = false;  int n = 0;
  for (int i = 0; i < 2000; i++) {
    nivel += bomba ? 0.5 : -0.3;
    float lido = nivel + random(-10, 11) / 10.0;
    if (!bomba && lido < liga)  { bomba = true;  n++; }
    else if (bomba && lido > desliga) bomba = false;
  }
  return n;
}`, `
Serial.print("junto = ");     Serial.println(partidas(50, 50));
Serial.print("separado = ");  Serial.println(partidas(30, 80));`)),
      exercicios: [
        ex('Um equipamento falha em média a cada 900 horas e leva 100 horas para ser consertado. Qual é a disponibilidade?', '%', 90, '[900//900 + 100] = 0,9, ou 90 %.'),
        ex('Em um mês o sistema deu 45 avisos, e 36 eram verdade. Qual é a precisão?', '%', 80, '[36//45] = 0,8, ou 80 %.')] },
  ],
  ELE15968: [
    { id: 'solar-rede', titulo: 'Energia solar num centro comunitário', teoria: [
      'No sistema ligado à rede não há bateria: o que sobra de dia vira crédito para a noite, pelas regras da micro e minigeração (Lei 14.300, de 2022). Quem se conecta hoje paga parte do uso da rede sobre a energia compensada.',
      '= E_{mês} = P · HSP · dias · PR',
      'O PR junta calor, sujeira, fios e inversor. Fica entre 0,75 e 0,85. Uma sombra pequena sobre uma fileira derruba a fileira toda: visite o telhado às 9, às 12 e às 15 horas.',
      'O projeto precisa de profissional com ART, parecer da concessionária e avaliação da estrutura do telhado. Aluno faz o estudo e acompanha; quem assina é o responsável técnico.',
      'Calcule o retorno com a tarifa que a entidade paga de verdade, e reserve dinheiro para trocar o inversor uma vez em 25 anos.'],
      pratica: { texto: 'Um sistema de R$ 22 mil para um centro comunitário. A potência média com sol é de 4 kW, por 4,8 horas ao dia. Mude as horas e a tarifa e veja o valor presente e o tempo de retorno. Depois suba o juro: até onde o projeto se paga?', ferramenta: 'viavel', v: { inv: 22000, p0: 4000, p1: 0, h: 1752, t: 0.85, i: 10, n: 25 } },
      exercicios: [
        ex('Um sistema de 5 kW de pico recebe 4,8 horas de sol pleno por dia, com PR de 0,8. Quantos kWh gera em 30 dias?', '', 576, '5 · 4,8 · 30 · 0,8 = 576.'),
        ex('Ele custa R$ 22 000 e cada kWh poupa R$ 0,85. Em quantos meses se paga, sem juros?', '', 22000 / 489.6, '576 · 0,85 = 489,60 por mês. [22 000//489,60] = 44,9.')] },
    { id: 'telemetria', titulo: 'Telemetria de baixo consumo', teoria: [
      'Um nó de medição passa quase toda a vida dormindo. O que decide a duração da bateria é a corrente média:',
      '= I_{média} = I_{sono} + I_{ativa} · [t_{ativo}//período]',
      'Wi-Fi é fácil e gasta muito; LoRa alcança quilômetros com pouca energia, mas leva poucos bytes. Mandar a média de uma hora em vez de sessenta leituras costuma bastar.',
      'Guarde os dados no aparelho quando a rede cair e mande depois, com a hora da medida. Todo sistema remoto perde a conexão.',
      'Dado de consumo revela quando a casa está vazia. Colete o mínimo, diga para quê, peça consentimento e apague no prazo: é o que a LGPD pede.'],
      pratica: sketch('Vida da bateria', 'O programa calcula a vida para vários períodos de envio. De 1 para 10 minutos a vida cresce quase dez vezes; de 60 para 120, nem dobra, porque aí o sono já pesa. Na prática, a autodescarga da bateria limita tudo a poucos anos.', prog('Bateria de 2000 mAh', '', `
float sono = 0.02, ativa = 100, segundos = 2;    // mA, mA, s
int minutos[] = {1, 10, 60, 120};
for (int m : minutos) {
  float media = sono + ativa * segundos / (m * 60.0);
  Serial.print(m);  Serial.print(" min: ");  Serial.println(2000 / media / 24);
  if (m == 10) { Serial.print("media = "); Serial.println(media, 4); Serial.print("dias = "); Serial.println(2000 / media / 24); }
}`)),
      exercicios: [
        ex('Um nó dorme com 20 µA e, a cada 10 minutos, acorda por 2 s com 100 mA. Qual é a corrente média?', 'A', 0.02e-3 + 0.1 * 2 / 600, '0,02 mA + 100 · [2//600] mA = 0,02 + 0,333 = 0,353 mA.'),
        ex('Quantos dias ele dura com uma bateria de 2000 mAh, sem contar a autodescarga?', '', 2000 / (0.02 + 100 / 300) / 24, '[2000//0,353] = 5660 horas, ou 236 dias.')] },
    { id: 'impacto', titulo: 'Medir o impacto e passar adiante', teoria: [
      'Atividade é o que o grupo fez: três oficinas. Resultado é o que mudou: a conta caiu. Financiador e comunidade querem o segundo.',
      'Meça antes de começar; depois é tarde. E compare com um grupo parecido que não participou, porque o clima e a tarifa mudam para todos:',
      '= efeito = (depois − antes) do grupo − (depois − antes) da comparação',
      'Se só ficaram no projeto as pessoas mais animadas, a média engana. Conte também quem saiu e por quê.',
      'O projeto termina quando funciona sem o grupo. Deixe o desenho, o código aberto, a lista de peças com preço e duas pessoas do lugar treinadas.'],
      pratica: sketch('Antes e depois', 'O programa separa o efeito do projeto da mudança que aconteceria de qualquer jeito. Troque os números e veja quando uma queda grande não quer dizer nada.', prog('Diferenca das diferencas, em kWh por mes', `
float antes[] = {220, 180, 260}, depois[] = {180, 150, 210};
float outroAntes[] = {210, 230, 190}, outroDepois[] = {200, 222, 178};
float media(float* v) { return (v[0] + v[1] + v[2]) / 3; }`, `
float projeto = media(depois) - media(antes);
float comparacao = media(outroDepois) - media(outroAntes);
Serial.print("projeto = ");     Serial.println(projeto);
Serial.print("comparacao = ");  Serial.println(comparacao);
Serial.print("efeito = ");      Serial.println(projeto - comparacao);`)),
      exercicios: [
        ex('O consumo médio das casas do projeto foi de 220 para 180 kWh. Nas casas de comparação, de 220 para 210. Quantos kWh por mês foi o efeito do projeto?', '', -30, '(180 − 220) − (210 − 220) = −40 + 10 = −30.'),
        ex('Quarenta casas economizam 30 kWh por mês cada. Quantos MWh isso dá em um ano?', '', 14.4, '40 · 30 · 12 = 14 400 kWh, ou seja, 14,4.')] },
  ],
  HID15964: [
    { id: 'riscos', titulo: 'Perigo, risco e prevenção', teoria: [
      'Perigo é o que pode causar dano; risco é a chance de isso acontecer junto com o tamanho do dano. Um barramento energizado é perigo; trabalhar nele sem bloqueio é risco alto.',
      'A ordem das medidas importa: eliminar, trocar por algo menos perigoso, isolar com engenharia, organizar o trabalho e, só no fim, o EPI. O EPI não evita o acidente: diminui a lesão.',
      'A NR-1 manda toda empresa gerenciar os riscos e registrar no PGR o inventário e o plano de ação. Desde 26 de maio de 2026 entram nele também os riscos psicossociais, como sobrecarga e assédio.',
      'A frequência de acidentes é comparada por milhão de horas trabalhadas:',
      '= F = [acidentes · 1 000 000//horas trabalhadas]',
      'Quase acidente é aviso grátis. Investigue a causa, não o culpado.'],
      pratica: sketch('Matriz de risco', 'O programa multiplica probabilidade por severidade e classifica. Aplique uma medida de cada vez e veja qual derruba mais o risco.', prog('Probabilidade x severidade, de 1 a 5', `
const char* tarefa[] = {"trocar disjuntor energizado", "o mesmo, desligado e bloqueado", "subir na escada"};
int p[] = {4, 1, 3}, s[] = {5, 5, 3};`, `
for (int i = 0; i < 3; i++) {
  int r = p[i] * s[i];
  Serial.print(tarefa[i]);  Serial.print(": ");  Serial.print(r);
  Serial.println(r >= 15 ? " alto, nao comece" : r >= 8 ? " medio" : " baixo");
}
Serial.print("frequencia = ");  Serial.println(3 * 1e6 / 500000);`)),
      exercicios: [
        ex('Uma empresa teve 3 acidentes com afastamento em 500 mil horas trabalhadas. Qual é a taxa de frequência?', '', 6, '[3 · 1 000 000//500 000] = 6.'),
        ex('Esses acidentes somaram 120 dias perdidos. Qual é a taxa de gravidade, também por milhão de horas?', '', 240, '[120 · 1 000 000//500 000] = 240.')] },
    { id: 'higiene', titulo: 'Ruído, calor e agentes químicos', teoria: [
      'A higiene ocupacional antecipa, reconhece, avalia e controla o que adoece devagar: ruído, calor, poeira, vapores, vibração, radiação, microrganismos.',
      'Pela NR-15, o limite de ruído contínuo é 85 dB(A) por 8 horas. A cada 5 dB a mais, o tempo cai à metade: 90 dB por 4 horas, 95 por 2, 100 por 1. Acima de 115 dB(A) sem proteção o risco é grave e iminente.',
      '= T = [8//2^{(L − 85)/5}]     dose = C_1/T_1 + C_2/T_2 + …',
      'Dose acima de 100 % passa do limite. Com 50 % já se exige ação: medir de novo, treinar, fazer audiometria.',
      'Decibéis não se somam direto. Duas máquinas iguais dão 3 dB a mais, e dobrar a distância de uma fonte pequena, ao ar livre, tira 6 dB.'],
      pratica: sketch('Dose de ruído', 'O programa soma a dose de uma jornada. Troque os níveis e as horas. Meia hora perto de uma serra pesa mais que a manhã inteira no escritório.', prog('Dose pela NR-15', 'float nivel[] = {90, 85}, horas[] = {4, 4};', `
float dose = 0;
for (int i = 0; i < 2; i++) {
  float limite = 8 / pow(2, (nivel[i] - 85) / 5);
  dose += horas[i] / limite;
  Serial.print(nivel[i]);  Serial.print(" dB por ate ");  Serial.print(limite);  Serial.println(" h");
}
Serial.print("dose = ");  Serial.println(100 * dose);
Serial.print("soma = ");  Serial.println(10 * log10(2 * pow(10, 8.8)));`)),
      exercicios: [
        ex('Um operador passa 4 horas a 90 dB(A) e 4 horas a 85. Qual é a dose de ruído?', '%', 150, '[4//4] + [4//8] = 1,5, ou 150 %. Passa do limite.'),
        ex('Duas máquinas dão 88 dB cada uma no mesmo ponto. Quanto dão juntas?', 'dB', 88 + 10 * Math.log10(2), '88 + 10 · log 2 = 91 dB.')] },
    { id: 'emergencia', titulo: 'Choque, incêndio e emergência', teoria: [
      'A NR-10 trata da eletricidade. Trabalho desenergizado segue uma sequência: seccionar, impedir a religação, constatar que não há tensão, aterrar, proteger o que ficou vivo por perto e sinalizar. Medir a ausência de tensão não é opcional.',
      'No choque, desligue a fonte antes de tocar na pessoa. Chame o 192 ou o 193 e comece a reanimação se ela não respira. O dano depende da corrente, do caminho e do tempo:',
      '= I = [V//R_{corpo}]',
      'O fogo precisa de combustível, oxigênio, calor e reação em cadeia. Classe A é papel e madeira; B, líquidos; C, equipamento energizado; D, metais; K, óleo de cozinha. Água serve na A e mata na C. CO₂ e pó servem na C.',
      'Rota de fuga fica livre, iluminada e com porta que abre para fora. As larguras saem da norma do corpo de bombeiros do estado, por unidade de passagem de 0,55 metro.'],
      pratica: circuito('Extrabaixa tensão', 'R1 é a pele e R2 o resto do corpo, com 24 V. Leia a corrente: uns 22 mA, já difícil de soltar com a mão molhada. Troque R1 por 2000 Ω, pele seca, e compare.', 'ELE15924', 'medir', { 'fonte1.v': 24, 'resistor1.r': 100, 'resistor2.r': 1000 }),
      exercicios: [
        ex('Alguém molhado toca 220 V, com 1100 Ω no caminho pelo corpo. Que corrente passa?', 'A', 0.2, '[220//1100] = 0,2 A, muito acima dos 30 mA do DR.'),
        ex('Um salão tem 240 pessoas. Cada unidade de passagem, de 0,55 metro, atende 100. Qual é a largura mínima da saída, em metros?', '', 1.65, '[240//100] = 2,4, arredondado para 3 unidades: 3 · 0,55 = 1,65.')] },
  ],
  EPR15963: [
    { id: 'producao', titulo: 'Empresa, processo e gargalo', teoria: [
      'Administrar é planejar, organizar, dirigir e controlar. Taylor mediu tarefas, Fayol dividiu funções, a escola das relações humanas lembrou que gente não é peça. Hoje se olha a empresa como um sistema, com entradas, processos e retorno.',
      'Numa linha, quem manda é o gargalo: a etapa mais lenta. Uma hora ganha fora dele não produz nada a mais; uma hora perdida nele é perdida pela fábrica toda.',
      'A lei de Little liga o que está em andamento, o ritmo e o tempo de travessia, em qualquer fila:',
      '= estoque em processo = ritmo · tempo de travessia',
      'Produção empurrada faz para o estoque; puxada faz quando o cliente pede. A enxuta corta desperdício: espera, transporte, excesso, defeito, retrabalho.'],
      pratica: sketch('Linha com gargalo', 'O programa simula três postos em série. Aumente o mais lento e veja a produção subir; aumente outro e nada muda, só cresce a pilha na frente do gargalo.', prog('Tres postos em serie', 'float ritmo[] = {40, 25, 30};   // pecas por hora', `
float pronta = 0, fila1 = 0, fila2 = 0;
for (int h = 0; h < 8; h++) {
  fila1 += ritmo[0];
  float a = min(fila1, ritmo[1]);  fila1 -= a;  fila2 += a;
  float b = min(fila2, ritmo[2]);  fila2 -= b;  pronta += b;
}
Serial.print("hora = ");  Serial.println(pronta / 8);
Serial.print("pilha = "); Serial.println(fila1);`)),
      exercicios: [
        ex('Três postos em série fazem 40, 25 e 30 peças por hora. Quantas peças por hora a linha entrega?', '', 25, 'Manda o mais lento: 25.'),
        ex('Uma fábrica tem 120 peças em andamento e entrega 30 por hora. Quantas horas uma peça leva para atravessar?', '', 4, '[120//30] = 4.')] },
    { id: 'estoque', titulo: 'Logística e cadeia de suprimentos', teoria: [
      'A cadeia de suprimentos vai da matéria-prima ao cliente. Cada elo que só vê o pedido do vizinho exagera um pouco, e a variação cresce rumo à origem: é o efeito chicote. Compartilhar a demanda real amansa a cadeia.',
      'Modais: o rodoviário chega à porta e custa mais por tonelada; o ferroviário e o aquaviário levam muito, devagar; o aéreo é rápido e caro; o dutoviário só serve a líquido e gás.',
      'Comprar muito de cada vez custa para guardar; comprar pouco custa em pedidos. O lote econômico equilibra os dois:',
      '= Q = √([2 · D · S//H])',
      'D é a demanda por ano, S o custo de um pedido e H o de guardar uma unidade por um ano. O pedido sai quando o estoque cobre só o prazo de entrega mais uma segurança:',
      '= ponto de pedido = demanda por dia · prazo + segurança'],
      pratica: sketch('Lote econômico', 'O programa testa tamanhos de lote e mostra o custo. Perto do mínimo a curva é quase plana: errar 20 % no lote quase não custa.', prog('Custo anual por tamanho de lote', '', `
float D = 1200, S = 50, H = 3, menor = 1e9;
int lote = 0;
for (int q = 20; q <= 600; q += 5) {
  float custo = D / q * S + q / 2.0 * H;
  if (custo < menor) { menor = custo; lote = q; }
  if (q % 100 == 0) { Serial.print(q); Serial.print(": "); Serial.println(custo); }
}
Serial.print("lote = ");   Serial.println(lote);
Serial.print("custo = ");  Serial.println(menor);`)),
      exercicios: [
        ex('A demanda é de 1200 peças por ano, cada pedido custa R$ 50 e guardar uma peça custa R$ 3 por ano. Qual é o lote econômico?', '', 200, '√([2 · 1200 · 50//3]) = √40 000 = 200.'),
        ex('Usam-se 20 peças por dia, a entrega leva 5 dias e a segurança é de 30 peças. Com que estoque se faz o pedido?', '', 130, '20 · 5 + 30 = 130.')] },
    { id: 'qualidade', titulo: 'Mercado, pessoas e qualidade', teoria: [
      'O composto de marketing tem quatro decisões: produto, preço, praça (onde vende) e promoção (como conta). Antes delas vem a escolha do público: quem tenta agradar a todos não agrada a ninguém.',
      'Gestão de pessoas é seleção, formação, avaliação, remuneração e clima. Trabalho com autonomia, variedade e retorno motiva mais que prêmio isolado.',
      'Qualidade total é de todos, e contínua: planejar, fazer, checar, agir, e de novo. Ferramentas simples resolvem quase tudo: Pareto, causa e efeito, carta de controle, os cinco porquês.',
      'Um processo é capaz quando a sua variação cabe com folga na tolerância:',
      '= C_{pk} = [d//3σ]',
      'Aqui d é a distância da média ao limite mais próximo. Pede-se em geral C_{pk} de 1,33 ou mais. A carta de controle avisa quando o processo mudou, antes de sair peça ruim.'],
      pratica: sketch('Carta de controle', 'O programa acusa pontos fora de três desvios. A máquina se desajusta na metade: veja quantas peças passam até o aviso. Diminua o desvio e compare.', prog('Media 10,1 e desvio 0,05', '', `
randomSeed(3);
float media = 10.1, s = 0.05;
int aviso = 0;
for (int i = 1; i <= 60; i++) {
  float x = media + (i > 30 ? 0.12 : 0);
  for (int k = 0; k < 12; k++) x += s * random(-500, 501) / 1000.0;   // soma de sorteios imita a normal
  if (fabs(x - media) > 3 * s && !aviso && i > 30) aviso = i;
}
Serial.print("aviso na peca ");  Serial.println(aviso);
Serial.print("cpk = ");  Serial.println(min(10.3 - media, media - 9.7) / (3 * s), 3);`)),
      exercicios: [
        ex('Uma medida deve ficar entre 9,7 e 10,3. O processo tem média 10,1 e desvio 0,05. Qual é o C_{pk}?', '', 4 / 3, 'O limite mais perto é 10,3: [0,2//3 · 0,05] = 1,33.'),
        ex('De 100 clientes, 60 recomendariam a empresa com nota 9 ou 10, e 15 deram nota 6 ou menos. Qual é o NPS?', '', 45, 'Promotores menos detratores: 60 − 15 = 45.')] },
  ],
  EPR15969: [
    { id: 'direito', titulo: 'Leis, contratos e empresas', teoria: [
      'A Constituição está no topo; abaixo vêm leis complementares e ordinárias, decretos e portarias. Norma técnica não é lei, mas a lei costuma mandar cumpri-la, e o juiz a usa para dizer o que era o certo.',
      'Direito civil: contrato pede partes capazes, objeto lícito e acordo. Quem causa dano por ação, descuido ou imperícia indeniza. Pelo artigo 618 do Código Civil, o construtor responde por cinco anos pela solidez e segurança da obra.',
      'Empresas: na sociedade limitada cada sócio arrisca, em regra, o valor das suas quotas; na anônima, o das ações. Os títulos de crédito mais comuns são duplicata, nota promissória e cheque. Eles circulam e valem por si.',
      'Tributos: serviço de engenharia paga ISS ao município, de 2 % a 5 %. A reforma tributária troca ISS e ICMS pelo IBS aos poucos, até 2033.',
      'Administração pública compra por licitação, pela Lei 14.133, de 2021. Compras pequenas têm dispensa, com valores corrigidos todo ano por decreto.',
      '= atraso = dívida · (1 + multa + juro · meses)'],
      pratica: sketch('Boleto atrasado', 'O programa calcula multa e juros simples de um pagamento atrasado. Troque pelos termos de um contrato que você tenha e confira a cobrança.', prog('Multa de 2 % e juros simples de 1 % ao mes', '', `
float divida = 8000, multa = 0.02, juro = 0.01;
for (int m = 0; m <= 6; m++) {
  float v = divida * (1 + (m ? multa : 0) + juro * m);
  Serial.print(m);  Serial.print(" meses: ");  Serial.println(v);
  if (m == 3) { Serial.print("tres = "); Serial.println(v); }
}`)),
      exercicios: [
        ex('Uma parcela de R$ 8000 é paga com 3 meses de atraso. O contrato prevê multa de 2 % e juros simples de 1 % ao mês. Quanto se paga, em reais?', '', 8400, 'Multa de 160 e juros de 3 · 80 = 240: 8000 + 400 = 8400.'),
        ex('Um projeto é cobrado por R$ 20 000, com ISS de 5 % já dentro do preço. Quanto sobra depois do imposto, em reais?', '', 19000, '20 000 − 0,05 · 20 000 = 19 000.')] },
    { id: 'trabalho', titulo: 'Trabalho, igualdade e direitos', teoria: [
      'Há emprego quando existem pessoa física, pessoalidade, frequência, salário e subordinação. Se tudo isso está lá, chamar de "PJ" não muda o fato.',
      'A jornada mudou agora: a Emenda Constitucional 141, promulgada em outubro de 2026, pôs o limite em 42 horas por semana, com dois dias de descanso, desde meados de dezembro de 2026. Ela cai para 40 horas catorze meses depois da promulgação. Há regras próprias para alguns casos e para acordos coletivos.',
      'Hora extra vale pelo menos 50 % a mais. O empregador deposita 8 % do salário no FGTS. Há férias com um terço a mais e 13º.',
      '= hora extra = [salário//divisor] · 1,5',
      'O piso do engenheiro vem da Lei 4.950-A, em salários mínimos, mas o STF congelou a base em 2022: o piso já não sobe junto com o mínimo.',
      'Discriminar por sexo, cor, etnia, religião, deficiência ou idade é ilegal, e racismo é crime. A Lei 14.611, de 2023, exige salário igual para mulheres e homens na mesma função. Empresa com 100 ou mais empregados reserva de 2 % a 5 % das vagas para pessoas com deficiência.'],
      pratica: sketch('Folha do mês', 'O programa calcula hora extra e FGTS. Troque o divisor de 210, das 42 horas semanais, por 200, das 40 horas: a mesma hora passa a valer mais.', prog('Hora extra e FGTS', '', `
float salario = 8400, divisor = 210, extras = 10;
float hora = salario / divisor;
Serial.print("hora = ");    Serial.println(hora);
Serial.print("extras = ");  Serial.println(extras * hora * 1.5);
Serial.print("fgts = ");    Serial.println(0.08 * salario);`)),
      exercicios: [
        ex('O salário é de R$ 8400 e o divisor, 210 horas. Quanto valem 10 horas extras com 50 % de acréscimo, em reais?', '', 600, 'A hora vale [8400//210] = 40. 10 · 40 · 1,5 = 600.'),
        ex('Quanto o empregador deposita de FGTS sobre um salário de R$ 8400, em reais?', '', 672, '0,08 · 8400 = 672. Sai do bolso da empresa, não do salário.')] },
    { id: 'etica', titulo: 'CREA, ART, ética e perícia', teoria: [
      'A profissão é regida pela Lei 5.194, de 1966. Só exerce quem tem registro no CREA, dentro das suas atribuições. É exercício ilegal também emprestar o nome a uma obra de que não se participa e trabalhar durante uma suspensão.',
      'Toda obra ou serviço tem ART, pela Lei 6.496, de 1977. Ela diz quem é o responsável técnico e forma o seu acervo. Faça a ART antes de começar.',
      'O Código de Ética, da Resolução 1.002 do Confea, pede cuidado com as pessoas e o ambiente, honestidade, sigilo e respeito aos colegas. Assinar o que não se conferiu é a falta mais comum e a mais cara.',
      'As penas da lei, da menor para a maior: advertência reservada, censura pública, multa, suspensão e cancelamento do registro.',
      'Perícia é prova técnica para o juiz. O perito responde a quesitos com método que outro possa repetir, e se declara impedido se tem ligação com uma das partes.',
      '= honorários = horas · valor da hora · (1 + encargos)'],
      pratica: sketch('Proposta de honorários', 'O programa monta o preço de um serviço técnico. Quase todo iniciante esquece as horas de visita, revisão e imposto: acrescente-as e veja o preço mudar.', prog('Horas, encargos e imposto', '', `
float horas = 40, valor = 150, encargos = 0.20, imposto = 0.05;
float custo = horas * valor * (1 + encargos);
Serial.print("honorarios = ");  Serial.println(custo);
Serial.print("com imposto por dentro = ");  Serial.println(custo / (1 - imposto));`)),
      exercicios: [
        ex('Um serviço leva 40 horas a R$ 150, com 20 % de encargos. Qual é o preço, em reais?', '', 7200, '40 · 150 = 6000. Com 20 %: 6000 · 1,2 = 7200.'),
        ex('Quantos tipos de pena a Lei 5.194 prevê para o profissional?', '', 5, 'Advertência reservada, censura pública, multa, suspensão temporária e cancelamento do registro: 5.', 0)] },
  ],
};
