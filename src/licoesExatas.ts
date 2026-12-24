// Lições de matemática, estatística e programação. Mesmas regras de escrita de licoes.ts; conferência em teste/basico.ts.
// Quase toda prática é um programa do Uno que faz a conta e escreve "nome = valor" na serial; o teste lê esses números.
import { monta } from './exemplos.ts';
import { LICOES, type Exercicio, type Licao, type Pratica } from './licoes.ts';

const PI = Math.PI;
export const ex = (pergunta: string, unidade: string, resposta: number, resolucao: string, tol?: number): Exercicio => ({ pergunta, unidade, resposta, resolucao, ...(tol === undefined ? {} : { tol }) });
/** Programa que roda uma vez: o que vem antes do setup e o que vai dentro dele. */
export const prog = (sobre: string, antes: string, corpo: string) => `// ${sobre}\n${antes.trim() ? antes.trim() + '\n\n' : ''}void setup() {\n  Serial.begin(9600);\n${corpo.trim().split('\n').map((l) => (l ? '  ' + l : l)).join('\n')}\n}\n\nvoid loop() {\n}\n`;
export const sketch = (nome: string, texto: string, codigo: string): Pratica => ({ texto, projeto: () => monta(nome, [['uno', 0, 0]], [], { codigo }) });
/** O circuito de outra lição, com nome e valores próprios. */
export const circuito = (nome: string, texto: string, cod: string, id: string, v: Record<string, number | string> = {}, codigo?: string): Pratica => ({ texto, projeto: () => {
  const q = LICOES[cod].find((k) => k.id === id)!.pratica;
  if (!('projeto' in q)) throw new Error(`${cod}/${id} não tem circuito`);
  const p = q.projeto(); p.nome = nome;
  for (const [k, x] of Object.entries(v)) { const [a, c] = k.split('.'); p.pecas.find((m) => m.id === a)!.v[c] = x; }
  if (codigo) p.codigo = codigo;
  return p;
} });

export const EXATAS: Record<string, Licao[]> = {
  INF15927: [
    { id: 'tipos', titulo: 'Variáveis, tipos e expressões', teoria: [
      'Uma variável é um pedaço da memória com nome e tipo. O tipo diz quantos bytes ela ocupa e como ler esses bits. No Arduino Uno, int tem 2 bytes e vai de −32 768 a 32 767; byte tem 1 e vai de 0 a 255; long tem 4; float tem 4 e guarda uns 7 algarismos.',
      'Passou do limite, o valor dá a volta: num byte, 255 + 1 é 0. No computador o int costuma ter 4 bytes, e o mesmo programa pode funcionar lá e falhar na placa.',
      'A divisão entre inteiros joga fora a parte decimal: 7 / 2 é 3. Para obter 3,5, um dos dois precisa ser real, como em 7 / 2.0. O operador % dá o resto da divisão.'],
      pratica: sketch('Tipos e divisões', 'Rode e abra a aba Serial. Antes de cada linha, tente prever o número. Depois troque os valores.', prog('Divisão inteira, resto e volta do byte', '', `
int q = 7 / 2;
float d = 7 / 2.0;
int resto = 17 % 5;
byte b = 250;
b = b + 10;           // passa de 255 e dá a volta
Serial.print("inteira = ");  Serial.println(q);
Serial.print("real = ");     Serial.println(d);
Serial.print("resto = ");    Serial.println(resto);
Serial.print("byte = ");     Serial.println(b);`)),
      exercicios: [
        ex('Uma variável do tipo byte vale 250 e o programa soma 10. Quanto ela passa a valer?', '', 4, '250 + 10 = 260, que não cabe em 8 bits. 260 − 256 = 4.', 0),
        ex('Quanto vale a expressão 17 % 5 + 7 / 2, só com inteiros?', '', 5, 'O resto de 17 por 5 é 2, e 7 / 2 inteiro é 3. A soma é 5.', 0)] },
    { id: 'repeticao', titulo: 'Decisão e repetição', teoria: [
      'O if escolhe um caminho; o while repete enquanto a condição vale; o for junta início, condição e passo numa linha, e serve quando se sabe o número de voltas.',
      'Para conferir um laço, faça o teste de mesa: escreva as variáveis numa tabela e atualize linha a linha, como o processador faria. O erro mais comum é dar uma volta a mais ou a menos.',
      'Um algoritmo bom pode fazer o mesmo com muito menos voltas. O de Euclides acha o maior divisor comum trocando o par (a, b) por (b, resto de a por b) até o resto ser zero.'],
      pratica: sketch('Laços', 'Rode e compare com o teste de mesa. Troque 48 e 36 por outros números e conte as voltas.', prog('Soma de 1 a 100 e o algoritmo de Euclides', '', `
long soma = 0;
for (int i = 1; i <= 100; i++) soma += i;
int a = 48, b = 36, voltas = 0;
while (b != 0) {
  int r = a % b;
  a = b;
  b = r;
  voltas++;
}
Serial.print("soma = ");    Serial.println(soma);
Serial.print("mdc = ");     Serial.println(a);
Serial.print("voltas = ");  Serial.println(voltas);`)),
      exercicios: [
        ex('Quanto vale a soma dos inteiros de 1 a 100?', '', 5050, 'Junte 1 com 100, 2 com 99 e assim por diante: 50 pares de 101, ou 5050.', 0),
        ex('Um for começa com i = 0, repete enquanto i é menor que 20 e soma 3 a cada volta. Quantas voltas ele dá?', '', 7, 'i vale 0, 3, 6, 9, 12, 15 e 18: são 7 voltas. Com 21 ele para.', 0)] },
    { id: 'vetores', titulo: 'Vetores, funções e registros', teoria: [
      'Um vetor guarda vários valores do mesmo tipo em posições vizinhas, numeradas a partir de zero. Num vetor de 5 posições a última é a 4; escrever na 5 estraga outra variável, e o C não avisa.',
      'Uma função dá nome a um pedaço do programa, recebe parâmetros e devolve um valor. Ela recebe cópias: para mudar a variável de quem chamou, passe o endereço ou uma referência. Vetores já passam o endereço.',
      'Um registro, ou struct, junta valores de tipos diferentes que andam juntos, como o nome de um sensor, o pino e a última leitura.'],
      pratica: sketch('Vetor em ordem', 'O programa ordena pelo método da bolha e conta as trocas. Mude o vetor para já começar em ordem e veja a contagem ir a zero.', prog('Ordena um vetor trocando vizinhos', `
int v[] = {12, 7, 25, 18, 3};
const int N = 5;

int ordena(int x[], int n) {
  int trocas = 0;
  for (int f = n - 1; f > 0; f--)
    for (int i = 0; i < f; i++)
      if (x[i] > x[i + 1]) {
        int t = x[i];
        x[i] = x[i + 1];
        x[i + 1] = t;
        trocas++;
      }
  return trocas;
}`, `
int t = ordena(v, N);
float soma = 0;
for (int i = 0; i < N; i++) soma += v[i];
Serial.print("trocas = ");  Serial.println(t);
Serial.print("menor = ");   Serial.println(v[0]);
Serial.print("media = ");   Serial.println(soma / N);`)),
      exercicios: [
        ex('O método da bolha ordena 4, 3, 2, 1. Quantas trocas ele faz?', '', 6, 'Cada par fora de ordem custa uma troca, e aqui todos os pares estão: [4 · 3//2] = 6.', 0),
        ex('Quantos bytes ocupa, no Uno, um vetor de 50 posições do tipo int?', '', 100, 'Cada int tem 2 bytes: 50 · 2 = 100. O Uno inteiro tem 2048 de RAM.', 0)] },
  ],
  INF15933: [
    { id: 'classes', titulo: 'Classes e objetos', teoria: [
      'Uma classe descreve um tipo de coisa: os dados que ela guarda (atributos) e o que sabe fazer (métodos). O objeto é um exemplar. Dois LEDs são dois objetos da mesma classe, cada um com seu pino.',
      'O construtor roda quando o objeto nasce e deixa tudo num estado válido. O que é private só os métodos da classe mexem: quem usa o objeto não depende de como ele é feito por dentro, e isso se chama encapsulamento.',
      'Um atributo static é da classe, não do objeto: existe um só, dividido por todos.'],
      pratica: circuito('Classe Led', 'Cada objeto pisca no seu ritmo, sem delay. O LED da placa é o pino 13. Crie outro objeto no pino 12 com um período diferente e ligue um LED nele.', 'ELE15942', 'interrupcao', {}, `// Uma classe que faz um LED piscar sem travar o programa
class Led {
    int pino;
    unsigned long periodo, trocou = 0;
    bool aceso = false;
  public:
    static int total;
    Led(int p, unsigned long ms) : pino(p), periodo(ms) { total++; }
    void inicia() { pinMode(pino, OUTPUT); }
    void atualiza() {
      if (millis() - trocou < periodo) return;
      trocou += periodo;
      aceso = !aceso;
      digitalWrite(pino, aceso);
    }
};
int Led::total = 0;

Led vermelho(13, 250);

void setup() {
  Serial.begin(9600);
  vermelho.inicia();
  Serial.print("objetos = ");
  Serial.println(Led::total);
}

void loop() {
  vermelho.atualiza();
}
`),
      exercicios: [
        ex('A classe Contador tem um atributo n, que começa em 0, e o método soma, que acrescenta 1 a ele. Criam-se a e b; chama-se soma 3 vezes em a e 5 vezes em b. Quanto vale n no objeto a?', '', 3, 'Cada objeto tem o próprio n: em a vale 3 e em b vale 5.', 0),
        ex('E se n fosse static, quanto valeria no fim?', '', 8, 'Um atributo static é um só para a classe: 3 + 5 = 8.', 0)] },
    { id: 'heranca', titulo: 'Herança e polimorfismo', teoria: [
      'Uma classe pode herdar de outra e acrescentar ou trocar comportamentos. A classe derivada é um caso particular da base: todo resistor é uma carga. Se a frase com "é um" soa errada, use composição, um objeto dentro do outro.',
      'Com um método virtual, quem decide qual versão roda é o objeto de verdade, na hora da execução, e não o tipo do ponteiro. É o polimorfismo: o mesmo laço percorre cargas diferentes sem perguntar o tipo de cada uma.',
      'Uma classe abstrata tem ao menos um método sem corpo. Não dá para criar objetos dela; ela só define o que as derivadas têm de saber fazer.'],
      pratica: sketch('Cargas polimórficas', 'O laço soma a potência de cargas de tipos diferentes chamando o mesmo método. Crie uma terceira classe e ponha um objeto dela na lista.', prog('O mesmo laço para cargas de tipos diferentes', `
class Carga {
  public:
    virtual float potencia(float v) = 0;
};
class Resistor : public Carga {
    float r;
  public:
    Resistor(float x) : r(x) {}
    float potencia(float v) { return v * v / r; }
};
class FonteDeCorrente : public Carga {
    float i;
  public:
    FonteDeCorrente(float x) : i(x) {}
    float potencia(float v) { return v * i; }
};
Resistor r1(100);
FonteDeCorrente c1(0.5);
Carga* cargas[] = {&r1, &c1};`, `
float total = 0;
for (int k = 0; k < 2; k++) total += cargas[k]->potencia(10);
Serial.print("total = ");  Serial.println(total);`)),
      exercicios: [
        ex('Na prática desta lição, um resistor de 100 Ω e uma carga de corrente constante de 0,5 A estão em 10 V. Que potência o laço soma?', 'W', 6, 'O resistor dá [10^2//100] = 1 W e a outra carga, 10 · 0,5 = 5 W. Total de 6 W.'),
        ex('A base tem um método f que devolve 1, sem virtual, e a derivada tem outro f que devolve 2. Um ponteiro do tipo da base aponta para um objeto da derivada. Quanto devolve f chamado pelo ponteiro?', '', 1, 'Sem virtual, vale o tipo do ponteiro: roda o f da base, que devolve 1. Com virtual, seria a outra versão.', 0)] },
    { id: 'modelos', titulo: 'Sobrecarga, modelos e exceções', teoria: [
      'Sobrecarregar é ter funções com o mesmo nome e parâmetros diferentes. Em C++ até os operadores podem ser sobrecarregados, e números complexos passam a ser somados com o sinal de mais.',
      'Um modelo, ou template, é uma função ou classe com o tipo em aberto. O compilador gera uma versão para cada tipo usado: a mesma fila serve para int e para float.',
      'Uma exceção separa o caminho normal do tratamento do erro: throw avisa, e o catch mais próximo cuida. O compilador do Arduino vem com exceções desligadas para poupar memória, então ali se devolve um código de erro.'],
      pratica: sketch('Complexos com operadores', 'A classe ensina o sinal de vezes a multiplicar complexos. Acrescente o operador de divisão e confira com a conta à mão.', prog('Operador sobrecarregado e função modelo', `
struct Complexo {
  float re, im;
  Complexo operator*(const Complexo& o) const {
    return {re * o.re - im * o.im, re * o.im + im * o.re};
  }
};
template <class T> T maior(T a, T b) { return a > b ? a : b; }`, `
Complexo a = {1, 2}, b = {3, -1};
Complexo p = a * b;
Serial.print("real = ");       Serial.println(p.re);
Serial.print("imaginaria = "); Serial.println(p.im);
Serial.print("maior = ");      Serial.println(maior(2.5, 1.5));`)),
      exercicios: [
        ex('Qual é a parte real de (1 + j2) · (3 − j1)?', '', 5, '1 · 3 − 2 · (−1) = 3 + 2 = 5.'),
        ex('Uma fila circular tem 8 posições, de 0 a 7. A próxima gravação cai na 6. Depois de gravar 4 valores, em que posição cai a próxima?', '', 2, '6 + 4 = 10, e o resto de 10 por 8 é 2.', 0)] },
  ],
  INF15939: [
    { id: 'raizes', titulo: 'Raízes de equações', teoria: [
      'Muitas equações não têm solução em fórmula, como a corrente de um diodo com resistor. O computador procura a raiz de f(x) = 0 por tentativas cada vez melhores.',
      'A bisseção parte de um intervalo em que f troca de sinal e corta pela metade o lado sem a raiz. É lenta, mas não falha: o erro cai à metade por passo.',
      'O método de Newton segue a reta tangente. Perto da raiz ele dobra o número de algarismos certos a cada passo; longe dela, pode fugir.',
      '= x_{novo} = x − [f(x)//f\'(x)]'],
      pratica: sketch('Newton num diodo', 'O programa acha a tensão de um diodo em série com 1 kΩ em 5 V. Em poucas voltas o número para de mudar. Troque a fonte e compare com o circuito da lição de diodo.', prog('Corrente do diodo pelo método de Newton', '', `
const float E = 5, R = 1000, IS = 1e-14, VT = 0.02585;
float v = 0.7;
for (int k = 1; k <= 8; k++) {
  float i = IS * exp(v / VT);
  float f = E - R * i - v;         // o que falta para fechar a malha
  float df = -R * i / VT - 1;
  v -= f / df;
  Serial.print("passo ");  Serial.print(k);  Serial.print(": ");  Serial.println(v, 4);
}
Serial.print("tensao = ");  Serial.println(v, 4);
float x = 1;                        // raiz de 2, para o exercicio
x -= (x * x - 2) / (2 * x);
Serial.print("newton1 = ");  Serial.println(x, 4);`)),
      exercicios: [
        ex('Para achar √2, use Newton em f(x) = x^2 − 2 a partir de x = 1. Quanto dá o primeiro passo?', '', 1.5, 'x = 1 − [1 − 2//2] = 1,5. O segundo passo já dá 1,4167.'),
        ex('A bisseção começa num intervalo de largura 1. Quantos cortes deixam a largura abaixo de 0,001?', '', 10, 'Depois de n cortes a largura é 1/2^n. 2^9 = 512 não basta, e 2^{10} = 1024 sim: são 10 cortes.', 0)] },
    { id: 'ajuste', titulo: 'Sistemas, interpolação e mínimos quadrados', teoria: [
      'A eliminação de Gauss zera os coeficientes abaixo da diagonal e resolve de baixo para cima. É assim que este simulador acha as tensões dos nós. Trocar linhas para dividir pelo maior número disponível, o pivotamento, evita que o arredondamento estrague a conta.',
      'Interpolar é passar uma curva exatamente pelos pontos e ler entre eles. Ajustar é achar a curva simples que passa mais perto de todos, e serve quando as medidas têm erro.',
      '= inclinação = [Σ (x − x_{méd}) · (y − y_{méd})//Σ (x − x_{méd})^2]'],
      pratica: sketch('Reta por mínimos quadrados', 'O programa ajusta uma reta aos pontos e mostra o quanto cada um fica longe dela. Troque um dos valores por um bem errado e veja a reta ser puxada.', prog('Ajusta y = a x + b', `
float x[] = {0, 1, 2};
float y[] = {1, 3, 4};
const int N = 3;`, `
float mx = 0, my = 0, sxy = 0, sxx = 0;
for (int i = 0; i < N; i++) { mx += x[i] / N; my += y[i] / N; }
for (int i = 0; i < N; i++) {
  sxy += (x[i] - mx) * (y[i] - my);
  sxx += (x[i] - mx) * (x[i] - mx);
}
float a = sxy / sxx, b = my - a * mx;
Serial.print("a = ");  Serial.println(a, 3);
Serial.print("b = ");  Serial.println(b, 3);
for (int i = 0; i < N; i++) { Serial.print("sobra: "); Serial.println(y[i] - a * x[i] - b, 3); }`)),
      exercicios: [
        ex('Um termistor tem 12,5 kΩ a 20 °C e 8,1 kΩ a 30 °C. Por interpolação linear, quanto ele tem a 24 °C?', 'Ω', 10740, 'São 4 dos 10 graus: 12 500 − 0,4 · 4400 = 10 740 Ω. O valor real é um pouco menor, porque a curva é exponencial.'),
        ex('Qual é a inclinação da reta de mínimos quadrados pelos pontos (0; 1), (1; 3) e (2; 4)?', '', 1.5, 'As médias são 1 e 2,667. a = [(−1) · (−1,667) + 0 + 1 · 1,333//1 + 0 + 1] = [3//2] = 1,5.')] },
    { id: 'integracao', titulo: 'Integração e equações diferenciais', teoria: [
      'Para integrar uma função medida ou difícil, some áreas de faixas estreitas. A regra dos trapézios liga os pontos por retas; a de Simpson usa parábolas e erra bem menos com o mesmo número de pontos.',
      '= trapézio: h · ([y_0 + y_n//2] + y_1 + … )',
      'Numa equação diferencial, a derivada diz para onde ir. O método de Euler anda em linha reta por um passo h. O de Runge-Kutta de ordem 4 olha a inclinação em quatro lugares do passo, e o erro cai 16 vezes quando h cai à metade.',
      'Passo grande demais não só erra: a conta pode explodir. Num RC, Euler só é estável com h menor que 2τ.'],
      pratica: sketch('Euler e Runge-Kutta', 'Os dois métodos resolvem a descarga de um capacitor, y\' = −2y. Compare com o valor exato e aumente h até o Euler sair do controle.', prog('Dois metodos para dy/dt = -2 y', 'float f(float y) { return -2 * y; }', `
const float h = 0.1;
float e = 1, r = 1;
for (int k = 0; k < 3; k++) {
  e += h * f(e);
  float a = f(r), b = f(r + h / 2 * a), c = f(r + h / 2 * b), d = f(r + h * c);
  r += h / 6 * (a + 2 * b + 2 * c + d);
}
Serial.print("euler = ");  Serial.println(e, 4);
Serial.print("rk4 = ");    Serial.println(r, 4);
Serial.print("exato = ");  Serial.println(exp(-0.6), 4);`)),
      exercicios: [
        ex('Integre x^2 de 0 a 2 pela regra dos trapézios com 2 intervalos. Quanto dá?', '', 3, 'h = 1 e os valores são 0, 1 e 4: [0 + 4//2] + 1 = 3. O valor exato é 2,667.'),
        ex('Use Euler em y\' = −2y, com y(0) = 1 e h = 0,1. Quanto vale y depois de 3 passos?', '', 0.512, 'Cada passo multiplica por 1 − 0,2 = 0,8: 0,8^3 = 0,512. O exato é 0,549.')] },
  ],
  MAT15925: [
    { id: 'derivada', titulo: 'Limite e derivada', teoria: [
      'O limite diz para onde uma função vai quando x se aproxima de um ponto, mesmo que ali ela não exista. A derivada é o limite da inclinação entre dois pontos cada vez mais próximos: a taxa de variação naquele instante.',
      '= f\'(x) = lim_{h→0} [f(x + h) − f(x)//h]',
      'Regra da cadeia: numa função dentro da outra, as taxas se multiplicam. Quando duas grandezas estão ligadas por uma equação, derive a equação no tempo e as taxas aparecem ligadas também.',
      'Em circuitos a derivada está por toda parte: corrente é a derivada da carga, i = C · dv/dt no capacitor e v = L · di/dt no indutor.'],
      pratica: sketch('Da secante à tangente', 'O programa calcula a inclinação de x³ em x = 2 com h cada vez menor. Ela vai a 12, até o arredondamento do float começar a atrapalhar. Esse efeito é real, e aparece em todo computador.', prog('Inclinacao da secante de x^3 em x = 2', 'float f(float x) { return x * x * x; }', `
for (float h = 1; h > 1e-6; h /= 10) {
  Serial.print("h = ");  Serial.print(h, 6);
  Serial.print("  inclinacao = ");  Serial.println((f(2 + h) - f(2)) / h, 4);
}
float h = 0.01;                       // centrada: erro bem menor
Serial.print("centrada = ");  Serial.println((f(2 + h) - f(2 - h)) / (2 * h), 3);`)),
      exercicios: [
        ex('A carga num fio é q(t) = 3t^2 + 2t, em coulombs. Qual é a corrente em t = 2 s?', 'A', 14, 'i = [dq//dt] = 6t + 2. Em t = 2 s, i = 14 A.'),
        ex('O lado de um quadrado cresce 2 cm por segundo. Com que taxa cresce a área, em cm² por segundo, quando o lado tem 5 cm?', '', 20, 'A = L^2, então [dA//dt] = 2L · [dL//dt] = 2 · 5 · 2 = 20.')] },
    { id: 'integral', titulo: 'Integral e teorema fundamental', teoria: [
      'A integral soma infinitas fatias: área sob a curva, carga a partir da corrente, energia a partir da potência. O teorema fundamental liga as duas ideias: para integrar, ache uma função cuja derivada seja a que está dentro da integral.',
      '= ∫_a^b f(x) dx = F(b) − F(a)',
      'Técnicas: a substituição desfaz a regra da cadeia; a integração por partes desfaz a do produto.',
      '= valor médio = [1//b − a] · ∫_a^b f(x) dx'],
      pratica: sketch('Soma de Riemann', 'O programa integra o seno de 0 a π com 10, 100 e 1000 faixas. O resultado vai a 2. Mude a função.', prog('Integra sen(x) de 0 a pi por faixas', '', `
float s = 0;
for (int n = 10; n <= 1000; n *= 10) {
  s = 0;
  float dx = PI / n;
  for (int k = 0; k < n; k++) s += sin((k + 0.5) * dx) * dx;
  Serial.print(n);  Serial.print(" faixas: ");  Serial.println(s, 5);
}
Serial.print("integral = ");  Serial.println(s, 4);
Serial.print("medio = ");     Serial.println(10 * s / PI, 3);`)),
      exercicios: [
        ex('Quanto vale a integral de 2x + 1, de 0 a 3?', '', 12, 'A primitiva é x^2 + x. Em 3 vale 12, e em 0 vale zero: 12.'),
        ex('Um seno de 10 V de pico é retificado em onda completa. Qual é o valor médio?', 'V', 20 / PI, 'Num semiciclo, V_{méd} = [1//π] · ∫ 10 · sen θ dθ = [20//π] = 6,37 V.')] },
    { id: 'otimizacao', titulo: 'Máximos, mínimos e otimização', teoria: [
      'No topo ou no fundo de uma curva suave a derivada é zero. O sinal da segunda derivada separa os casos: negativa no máximo, positiva no mínimo. Num intervalo fechado, confira também as pontas.',
      'Para otimizar, escreva a grandeza como função de uma variável só, derive, iguale a zero e teste. Um exemplo clássico: uma fonte com resistência interna r entrega a maior potência quando a carga vale r.',
      'A regra de L\'Hôpital resolve limites do tipo 0/0: derive em cima e embaixo, e tente de novo.'],
      pratica: circuito('Maior potência na carga', 'R1 faz o papel da resistência interna, 50 Ω, e R2 é a carga. Meça tensão e corrente e calcule a potência em R2 com 25, 50 e 100 Ω: a maior é a do meio.', 'ELE15924', 'medir', { 'fonte1.v': 10, 'resistor1.r': 50, 'resistor2.r': 50 }),
      exercicios: [
        ex('Com 40 metros de tela, cerca-se um terreno retangular encostado num muro, que dispensa um dos lados. Qual é a maior área, em m²?', '', 200, 'A = x · (40 − 2x). A derivada, 40 − 4x, zera em x = 10. A área é 10 · 20 = 200.'),
        ex('Quanto vale o limite de [sen 3x//x] quando x vai a zero?', '', 3, 'É 0/0. Pela regra de L\'Hôpital, [3 · cos 3x//1] em zero dá 3.')] },
  ],
  MAT15931: [
    { id: 'vetores', titulo: 'Vetores, retas e planos', teoria: [
      'O produto escalar mede o quanto dois vetores apontam para o mesmo lado, e zera quando são perpendiculares. O produto vetorial dá um vetor perpendicular aos dois, com módulo igual à área do paralelogramo; é ele que aparece na força magnética.',
      '= u · v = |u| · |v| · cos θ     |u × v| = |u| · |v| · sen θ',
      'Um plano fica definido por um ponto e um vetor normal. No plano ax + by + cz = d a normal é (a, b, c), e a distância de um ponto P até ele é:',
      '= distância = [|a·x_P + b·y_P + c·z_P − d|//√(a^2 + b^2 + c^2)]'],
      pratica: sketch('Produtos de vetores', 'O programa calcula os dois produtos e o ângulo. Troque b por um vetor paralelo ao a e veja o produto vetorial ir a zero.', prog('Escalar, vetorial e angulo', `
float a[] = {1, 2, 2}, b[] = {2, 0, 1};
float dot(float* p, float* q) { return p[0] * q[0] + p[1] * q[1] + p[2] * q[2]; }`, `
float c[] = {a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]};
Serial.print("escalar = ");   Serial.println(dot(a, b));
Serial.print("angulo = ");    Serial.println(acos(dot(a, b) / sqrt(dot(a, a) * dot(b, b))) * 180 / PI, 2);
Serial.print("vetorial: ");   Serial.print(c[0]); Serial.print(", "); Serial.print(c[1]); Serial.print(", "); Serial.println(c[2]);
Serial.print("area = ");      Serial.println(sqrt(dot(c, c)), 3);`)),
      exercicios: [
        ex('Qual é o ângulo entre (1, 2, 2) e (2, 0, 1)?', '°', (Math.acos(4 / (3 * Math.sqrt(5))) * 180) / PI, 'O produto escalar é 4 e os módulos são 3 e √5. cos θ = [4//6,708] = 0,596 e θ = 53,4°.'),
        ex('Qual é a distância do ponto (1, 2, 3) ao plano x + 2y + 2z = 2?', '', 3, '[|1 + 4 + 6 − 2|//√(1 + 4 + 4)] = [9//3] = 3.')] },
    { id: 'conicas', titulo: 'Cônicas e quádricas', teoria: [
      'Elipse: a soma das distâncias a dois focos é constante. Parábola: a distância ao foco é igual à distância à diretriz. Hipérbole: a diferença das distâncias aos focos é constante, e a navegação por rádio usa isso.',
      '= [x^2//a^2] + [y^2//b^2] = 1, com focos em c = √(a^2 − b^2)',
      'A parábola manda ao foco tudo o que chega paralelo ao eixo, e por isso as antenas têm essa forma. Girando as curvas aparecem as quádricas: elipsoide, paraboloide e hiperboloide.',
      '= foco da antena = [D^2//16 · profundidade]'],
      pratica: sketch('Elipse e seus focos', 'O programa anda pela elipse e soma as distâncias aos dois focos. A soma não muda. Troque os semieixos.', prog('Soma das distancias aos focos', '', `
const float A = 5, B = 3;
float c = sqrt(A * A - B * B), soma = 0;
for (int g = 0; g < 360; g += 45) {
  float x = A * cos(g * PI / 180), y = B * sin(g * PI / 180);
  soma = sqrt((x - c) * (x - c) + y * y) + sqrt((x + c) * (x + c) + y * y);
  Serial.print(g);  Serial.print(" graus: ");  Serial.println(soma, 3);
}
Serial.print("focos = ");  Serial.println(2 * c, 3);
Serial.print("soma = ");   Serial.println(soma, 3);`)),
      exercicios: [
        ex('Qual é a distância entre os focos da elipse [x^2//25] + [y^2//9] = 1?', '', 8, 'c = √(25 − 9) = 4, e os focos estão em ±4: distância 8.'),
        ex('Uma antena parabólica tem 1 metro de diâmetro e 10 cm de profundidade. A quantos metros do fundo fica o foco?', '', 0.625, 'f = [D^2//16 · p] = [1//1,6] = 0,625.')] },
    { id: 'curvas', titulo: 'Curvas parametrizadas e polares', teoria: [
      'Uma curva parametrizada dá a posição em função de um parâmetro, em geral o tempo. A derivada é a velocidade, tangente à curva; o módulo dela, integrado, dá o comprimento.',
      '= L = ∫ √(x\'^2 + y\'^2 + z\'^2) dt',
      'Em coordenadas polares a curva é r(θ). A área varrida soma triângulos finos:',
      '= A = [1//2] · ∫ r^2 dθ',
      'A curvatura diz o quanto a curva vira por unidade de comprimento. Num círculo de raio R ela vale 1/R em todo ponto.'],
      pratica: sketch('Comprimento de uma hélice', 'O programa soma pedacinhos retos ao longo de uma volta da hélice, que é a forma de uma bobina. Aumente o passo e compare.', prog('Comprimento de (cos t, sen t, P t) em uma volta', '', `
const float P = 1;            // quanto sobe por radiano
const int N = 500;
float L = 0, area = 0, d = 2 * PI / N;
for (int k = 0; k < N; k++) {
  float t = k * d, dx = cos(t + d) - cos(t), dy = sin(t + d) - sin(t);
  L += sqrt(dx * dx + dy * dy + P * P * d * d);
  float r = 1 + cos(t);       // cardioide em polares
  area += r * r * d / 2;
}
Serial.print("helice = ");     Serial.println(L, 3);
Serial.print("cardioide = ");  Serial.println(area, 3);`)),
      exercicios: [
        ex('Qual é o comprimento de uma volta da hélice (cos t, sen t, t), com t de 0 a 2π?', '', 2 * PI * Math.SQRT2, 'A velocidade tem módulo √(1 + 1) = √2, constante. L = 2π · √2 = 8,89.'),
        ex('Que área a cardioide r = 1 + cos θ cerca? É a forma do alcance de muitos microfones.', '', 1.5 * PI, 'A = [1//2] · ∫ (1 + 2 · cos θ + cos² θ) dθ = [1//2] · (2π + π) = 4,71.')] },
  ],
  MAT15932: [
    { id: 'sistemas', titulo: 'Sistemas lineares, matrizes e determinantes', teoria: [
      'Um sistema linear vira uma matriz: A · x = b. Resolver um circuito resistivo pelas correntes de malha é montar e resolver um desses.',
      'O determinante diz se há solução única. Zero significa que uma equação é combinação das outras: ou falta informação, ou elas se contradizem. Num sistema de duas variáveis:',
      '= x = [b_1 · a_{22} − b_2 · a_{12}//a_{11} · a_{22} − a_{12} · a_{21}]',
      'A ordem importa: A · B em geral é diferente de B · A.'],
      pratica: circuito('Sistema de duas malhas', 'Cada malha é uma equação. Em Análise, Equações, veja a matriz que o app monta e compare a solução com a sua.', 'ELE15934', 'nos-malhas'),
      exercicios: [
        ex('Resolva 3x + y = 9 e x + 2y = 8. Quanto vale x?', '', 2, 'O determinante é 6 − 1 = 5. x = [9 · 2 − 8 · 1//5] = 2, e y = 3.'),
        ex('Qual é o determinante da matriz com linhas (1, 2, 0), (0, 3, 1) e (2, 0, 1)?', '', 7, 'Pela primeira linha: 1 · (3 − 0) − 2 · (0 − 2) + 0 = 3 + 4 = 7.')] },
    { id: 'bases', titulo: 'Espaços, bases e projeções', teoria: [
      'Vetores são independentes quando nenhum é combinação dos outros. Uma base tem o número exato para alcançar todo o espaço, sem sobra; esse número é a dimensão. O posto de uma matriz é quantas linhas independentes ela tem.',
      'Projetar é achar a parte de um vetor que está numa direção. A série de Fourier faz isso: projeta um sinal em senos e cossenos, que são perpendiculares entre si.',
      '= projeção de v em u = [v · u//u · u] · u',
      'Gram-Schmidt transforma uma base qualquer em perpendicular: tire de cada vetor as projeções nos anteriores.'],
      pratica: sketch('Gram-Schmidt', 'O programa tira de v a parte que está em u. O que sobra é perpendicular: o produto escalar dá zero.', prog('Projecao e a sobra perpendicular', 'float u[] = {1, 1}, v[] = {3, 4};', `
float k = (v[0] * u[0] + v[1] * u[1]) / (u[0] * u[0] + u[1] * u[1]);
float px = k * u[0], py = k * u[1];
float sx = v[0] - px, sy = v[1] - py;
Serial.print("projecao = ");  Serial.println(sqrt(px * px + py * py), 3);
Serial.print("sobra = ");     Serial.println(sqrt(sx * sx + sy * sy), 3);
Serial.print("escalar = ");   Serial.println(sx * u[0] + sy * u[1], 3);`)),
      exercicios: [
        ex('Qual é o módulo da projeção de (3, 4) na direção de (1, 1)?', '', 7 / Math.SQRT2, 'O produto escalar é 7, e o módulo de (1, 1) é √2. [7//√2] = 4,95.'),
        ex('Qual é o posto da matriz com linhas (1, 2, 3), (2, 4, 6) e (1, 0, 1)?', '', 2, 'A segunda linha é o dobro da primeira. Sobram 2 independentes.', 0)] },
    { id: 'autovalores', titulo: 'Autovalores e diagonalização', teoria: [
      'Um autovetor é uma direção que a matriz só estica ou encolhe, sem girar. O fator é o autovalor. Eles saem da equação característica:',
      '= det(A − λ · I) = 0',
      'Numa base de autovetores a matriz vira diagonal e o problema se separa em partes independentes. Num sistema dinâmico x\' = A · x, cada autovalor é um polo: parte real negativa quer dizer que aquele modo morre com o tempo.',
      'Matrizes simétricas sempre têm autovalores reais e autovetores perpendiculares. As componentes simétricas dos sistemas trifásicos são uma troca para a base certa.'],
      pratica: sketch('Método das potências', 'Aplicar a matriz muitas vezes leva qualquer vetor à direção do maior autovalor. Troque a matriz e confira com a equação característica.', prog('Maior autovalor por repeticao', 'float A[2][2] = {{4, 1}, {2, 3}};', `
float x = 1, y = 0, L = 0;
for (int k = 1; k <= 12; k++) {
  float nx = A[0][0] * x + A[0][1] * y, ny = A[1][0] * x + A[1][1] * y;
  L = max(fabs(nx), fabs(ny));
  x = nx / L;  y = ny / L;
  Serial.print(k);  Serial.print(": ");  Serial.println(L, 4);
}
Serial.print("maior = ");  Serial.println(L, 3);
Serial.print("outro = ");  Serial.println(A[0][0] + A[1][1] - L, 3);   // a soma e o traco`)),
      exercicios: [
        ex('Qual é o maior autovalor da matriz com linhas (4, 1) e (2, 3)?', '', 5, 'λ² − 7λ + 10 = 0, com raízes 2 e 5. O maior é 5. A soma dá o traço, 7, e o produto, o determinante, 10.'),
        ex('Um sistema x\' = A · x tem A com linhas (0, 1) e (−6, −5). Qual é o polo mais lento?', 'rad/s', -2, 'λ² + 5λ + 6 = 0: λ = −2 rad/s e λ = −3 rad/s. O mais lento é o mais perto de zero.')] },
  ],
  STA15932: [
    { id: 'bayes', titulo: 'Probabilidade e regra de Bayes', teoria: [
      'A probabilidade de dois eventos independentes juntos é o produto. Por isso um equipamento com muitas peças em série falha mais que qualquer uma delas, e a redundância, em paralelo, falha menos.',
      'Probabilidade condicional é a de A sabendo que B aconteceu. A regra de Bayes inverte a pergunta: do que o teste acerta para o que o resultado do teste significa.',
      '= P(D dado +) = [P(+ dado D) · P(D)//P(+)]',
      'Quando o defeito é raro, a maior parte dos alarmes pode ser falsa, mesmo com um teste bom.'],
      pratica: sketch('Alarmes falsos', 'O programa sorteia 20 mil peças: 2 % têm defeito, o teste pega 99 % delas e erra em 5 % das boas. Veja quantos alarmes são verdadeiros. O resultado oscila um pouco em torno da conta.', prog('Sorteio de pecas e de testes', '', `
long alarmes = 0, certos = 0;
for (long k = 0; k < 20000; k++) {
  bool ruim = random(10000) < 200;
  bool toca = random(10000) < (ruim ? 9900 : 500);
  if (toca) { alarmes++; if (ruim) certos++; }
}
Serial.print("alarmes = ");      Serial.println(alarmes);
Serial.print("verdadeiros = ");  Serial.println(float(certos) / alarmes, 3);`)),
      exercicios: [
        ex('Dois módulos em série funcionam com probabilidades 0,90 e 0,95. Qual é a probabilidade de o conjunto funcionar?', '', 0.855, 'Os dois precisam funcionar: 0,90 · 0,95 = 0,855.'),
        ex('Um defeito atinge 2 % das peças. O teste acusa 99 % das defeituosas e, por engano, 5 % das boas. Uma peça foi acusada: qual é a probabilidade de ter mesmo o defeito?', '', 0.0198 / 0.0688, 'Acusadas: 0,02 · 0,99 + 0,98 · 0,05 = 0,0688. Com defeito: 0,0198. [0,0198//0,0688] = 0,288.')] },
    { id: 'distribuicoes', titulo: 'Variáveis aleatórias e distribuições', teoria: [
      'Uma variável aleatória associa um número a cada resultado. A média é o centro de massa da distribuição, e a variância, o quadrado do espalhamento.',
      'Binomial: número de sucessos em n tentativas independentes. Poisson: número de eventos num intervalo, quando eles caem ao acaso com uma taxa média, como chamadas numa central.',
      '= Poisson: P(k) = [λ^k · e^{−λ}//k!]',
      'Exponencial: o tempo entre eventos de Poisson. É o modelo da vida de um equipamento sem desgaste. Na binomial a média é n · p e a variância, n · p · (1 − p).'],
      pratica: sketch('Binomial e Poisson', 'O programa calcula as duas distribuições lado a lado. Com n grande e p pequeno elas quase coincidem: tente n = 100 e p = 0,02.', prog('Binomial com n e p; Poisson com a mesma media', '', `
const int n = 10;
const float p = 0.05;
float b = pow(1 - p, n), q = exp(-n * p), soma = 0;
for (int k = 0; k <= 4; k++) {
  Serial.print(k);  Serial.print(": ");  Serial.print(b, 4);  Serial.print("  ");  Serial.println(q, 4);
  if (k == 0) { Serial.print("nenhum = "); Serial.println(b, 4); }
  soma += k * b;
  b *= float(n - k) / (k + 1) * p / (1 - p);
  q *= n * p / (k + 1);
}
Serial.print("media = ");  Serial.println(soma, 3);`)),
      exercicios: [
        ex('Um lote tem 5 % de peças ruins. Tiram-se 10 ao acaso. Qual é a probabilidade de nenhuma ser ruim?', '', 0.95 ** 10, '0,95^{10} = 0,599.'),
        ex('Uma linha sofre em média 2 interrupções por ano, ao acaso. Qual é a probabilidade de um ano sem nenhuma?', '', Math.exp(-2), 'Poisson com λ = 2 e k = 0: e^{−2} = 0,135.')] },
    { id: 'normal', titulo: 'Normal, intervalo de confiança e testes', teoria: [
      'A soma de muitos efeitos pequenos e independentes tende à curva normal, não importa a distribuição de cada um. É o teorema central do limite. Em ±1 desvio padrão ficam 68 % dos valores, em ±2 ficam 95,4 % e em ±3, 99,7 %.',
      'A média de n medidas espalha menos que uma medida:',
      '= erro da média = [σ//√n]     intervalo de 95 % = média ± 1,96 · [σ//√n]',
      'Num teste de hipótese, supõe-se que nada mudou e calcula-se o quanto o resultado seria raro. Abaixo de 5 %, costuma-se rejeitar a hipótese. Com poucas medidas e σ desconhecido, use a tabela t em vez de 1,96.'],
      pratica: sketch('Teorema central do limite', 'Cada valor é a soma de 12 sorteios uniformes de 0 a 1, menos 6. A média vai a 0 e o desvio a 1, e uns 95 % caem entre −2 e 2, como na normal.', prog('Soma de 12 uniformes imita a normal', '', `
const int N = 2000;
float s = 0, q = 0;
int dentro = 0;
for (int k = 0; k < N; k++) {
  float x = -6;
  for (int i = 0; i < 12; i++) x += random(10000) / 10000.0;
  s += x;  q += x * x;
  if (fabs(x) < 2) dentro++;
}
Serial.print("media = ");   Serial.println(s / N, 3);
Serial.print("desvio = ");  Serial.println(sqrt(q / N), 3);
Serial.print("dentro = ");  Serial.println(100.0 * dentro / N, 1);`)),
      exercicios: [
        ex('Um voltímetro tem σ = 5 mV. Fazem-se 25 medidas. Qual é a meia largura do intervalo de 95 % para a média?', 'V', 1.96e-3, 'O erro da média é [5//√25] = 1 mV. Vezes 1,96: 1,96 mV.'),
        ex('Numa distribuição normal, quantos % dos valores ficam a menos de 2 desvios padrão da média?', '%', 95.45, 'Da tabela, 2 · 0,4772 = 0,9545, ou 95,4 %.')] },
  ],
  MAT15936: [
    { id: 'gradiente', titulo: 'Derivadas parciais, gradiente e extremos', teoria: [
      'A derivada parcial mede a variação numa direção só, com as outras variáveis paradas. O gradiente junta todas: aponta para onde a função cresce mais depressa, e o módulo é essa taxa. O campo elétrico é o gradiente do potencial, com o sinal trocado.',
      '= E = −∇V',
      'Nos extremos o gradiente é zero. Nem todo zero serve: na sela a função sobe numa direção e desce na outra. O sinal de f_{xx} · f_{yy} − f_{xy}^2 decide.',
      'Com uma restrição, use multiplicadores de Lagrange: no ponto ótimo, o gradiente da função e o da restrição são paralelos.'],
      pratica: sketch('Descida pelo gradiente', 'O programa anda contra o gradiente até o fundo de x² + 2y² − 4x − 8y. É assim que se treinam redes neurais. Aumente o passo para 0,6 e veja a conta explodir.', prog('Procura o minimo andando contra o gradiente', '', `
float x = 0, y = 0;
const float passo = 0.1;
for (int k = 0; k < 60; k++) {
  float gx = 2 * x - 4, gy = 4 * y - 8;
  x -= passo * gx;
  y -= passo * gy;
}
Serial.print("x = ");  Serial.println(x, 3);
Serial.print("y = ");  Serial.println(y, 3);
Serial.print("minimo = ");  Serial.println(x * x + 2 * y * y - 4 * x - 8 * y, 3);`)),
      exercicios: [
        ex('Qual é o módulo do gradiente de f = x^2 · y no ponto (1, 2)?', '', Math.sqrt(17), '∇f = (2xy, x^2) = (4, 1). O módulo é √17 = 4,12.'),
        ex('Qual é o menor valor de x^2 + 2y^2 − 4x − 8y?', '', -12, 'As parciais zeram em x = 2 e y = 2. Ali, 4 + 8 − 8 − 16 = −12.')] },
    { id: 'multiplas', titulo: 'Integrais duplas e triplas', teoria: [
      'A integral dupla soma colunas finas sobre uma região: volume, massa de uma placa, fluxo por uma superfície. Calcula-se uma variável por vez, e a ordem pode ser trocada quando os limites são ajustados.',
      'Troque as coordenadas pela forma do problema. A área ou o volume do pedacinho muda junto:',
      '= polares: r dr dθ     cilíndricas: r dr dθ dz     esféricas: r^2 · sen θ dr dθ dφ',
      'Esquecer esse fator é o erro mais comum. Ele vem do determinante das derivadas parciais, o jacobiano.'],
      pratica: sketch('Volume em coordenadas polares', 'O programa soma o volume sob z = 4 − x² − y², em anéis. Tire o fator r da soma e veja quanto a conta erra.', prog('Volume sob z = 4 - r^2 por aneis', '', `
const int N = 200;
float v = 0, dr = 2.0 / N;
for (int k = 0; k < N; k++) {
  float r = (k + 0.5) * dr;
  v += (4 - r * r) * 2 * PI * r * dr;
}
Serial.print("volume = ");  Serial.println(v, 3);`)),
      exercicios: [
        ex('Quanto vale a integral dupla de x · y, com x de 0 a 2 e y de 0 a 3?', '', 9, 'As variáveis se separam: [4//2] · [9//2] = 2 · 4,5 = 9.'),
        ex('Qual é o volume entre o plano z = 0 e o paraboloide z = 4 − x^2 − y^2?', '', 8 * PI, 'Em polares: 2π · ∫ (4 − r^2) · r dr de 0 a 2 = 2π · (8 − 4) = 25,1.')] },
    { id: 'campos', titulo: 'Campos vetoriais, Green, Gauss e Stokes', teoria: [
      'A integral de linha soma a parte do campo ao longo do caminho: é o trabalho, ou a tensão. O fluxo soma a parte que atravessa uma superfície.',
      'O divergente diz se o ponto é fonte de campo; o rotacional, se o campo gira ali. Os teoremas trocam uma conta por outra mais fácil:',
      '= Gauss: fluxo pela superfície fechada = integral do divergente no volume',
      '= Stokes: circulação na borda = fluxo do rotacional pela superfície',
      'Green é Stokes no plano. As equações de Maxwell na forma integral e na forma pontual são ligadas por esses dois teoremas.'],
      pratica: { texto: 'O campo de um dipolo: as linhas nascem na carga positiva, onde o divergente é positivo, e morrem na negativa. Leia o campo em vários pontos: nenhum deles gira, porque o campo eletrostático tem rotacional zero.', ferramenta: 'campo' },
      exercicios: [
        ex('Qual é a circulação do campo F = (−y, x) num círculo de raio 2, no sentido anti-horário?', '', 8 * PI, 'O rotacional vale 2 em todo ponto. Por Green: 2 · área = 2 · 4π = 25,1.'),
        ex('Qual é o fluxo do campo F = (x, y, z) para fora de uma esfera de raio 1?', '', 4 * PI, 'O divergente é 3, e o volume, [4π//3]. O fluxo é 4π = 12,6.')] },
  ],
  MAT15937: [
    { id: 'primeira', titulo: 'Equações diferenciais de primeira ordem', teoria: [
      'Uma equação diferencial liga uma função à sua derivada. Quando a taxa é proporcional ao que falta, a solução é uma exponencial: carga do capacitor, resfriamento de uma peça, decaimento radioativo.',
      '= y\' + a · y = b   →   y(t) = [b//a] + (y_0 − [b//a]) · e^{−a·t}',
      'Nas separáveis, junte y de um lado e t do outro, e integre. Nas lineares com coeficiente variável, multiplique tudo pelo fator integrante, a exponencial da integral de a(t).'],
      pratica: circuito('Equação do RC', 'O circuito resolve a equação v\' = (5 − v)/τ, com τ = 1 ms. Ponha o cursor em 1, 2 e 3 ms: a solução dá 3,16, 4,32 e 4,75 V.', 'ELE15940', 'primeira-ordem'),
      exercicios: [
        ex('Um café a 90 °C esfria numa sala a 25 °C, com constante de tempo de 20 minutos. A quantos graus está depois de 20 minutos?', '°C', 25 + 65 / Math.E, 'T = 25 + 65 · e^{−1} = 48,9 °C.'),
        ex('A solução de y\' = −3y parte de 6. Em que instante ela vale 2?', 's', Math.log(3) / 3, '6 · e^{−3t} = 2, então t = [ln 3//3] = 0,366 s.')] },
    { id: 'segunda', titulo: 'Lineares de segunda ordem', teoria: [
      'Para y\'\' + b · y\' + c · y = 0, tente y = e^{λt}. Sobra uma equação do segundo grau, e as raízes dizem tudo:',
      '= λ^2 + b · λ + c = 0',
      'Duas reais: a resposta morre sem oscilar. Um par complexo −α ± jω: oscila com frequência ω dentro da envoltória e^{−α·t}. Raiz dupla: amortecimento crítico, a volta mais rápida sem passar do ponto.',
      'Com um termo do outro lado, some uma solução particular, que é o regime permanente. Se a excitação estiver na frequência natural, há ressonância.'],
      pratica: circuito('Equação do RLC', 'O RLC em série obedece a v\'\' + (R/L) · v\' + v/(LC) = E/(LC). Rode com 100 Ω e meça a oscilação. Com 200 Ω ela some: é o amortecimento crítico.', 'ELE15940', 'segunda-ordem'),
      exercicios: [
        ex('Com que frequência oscila a solução de y\'\' + 6y\' + 25y = 0?', 'rad/s', 4, 'λ = −3 ± √(9 − 25) = −3 ± j4. Oscila a 4 rad/s.'),
        ex('Que valor de b deixa y\'\' + b · y\' + 16y = 0 com amortecimento crítico?', '', 8, 'A raiz é dupla quando b^2 = 4 · 16 = 64: b = 8.')] },
    { id: 'series', titulo: 'Séries e transformada de Laplace', teoria: [
      'Uma série converge quando as somas parciais se aproximam de um número. O termo ir a zero não basta: 1 + 1/2 + 1/3 + 1/4 + … cresce sem limite. O teste da razão resolve a maioria dos casos.',
      '= geométrica: a + a·r + a·r^2 + … = [a//1 − r], com |r| menor que 1',
      'A série de Taylor troca uma função por um polinômio perto de um ponto. É como as calculadoras fazem seno e exponencial, e é o que está por trás do modelo de pequenos sinais.',
      'A transformada de Laplace troca derivada por multiplicação por s: a equação diferencial vira álgebra, já com as condições iniciais.',
      '= derivada: s · Y(s) − y(0)'],
      pratica: sketch('Seno por Taylor', 'O programa soma termos da série do seno e mostra o quanto falta. Troque 0,5 por 3 e veja quantos termos a mais são precisos.', prog('sen(x) = x - x^3/3! + x^5/5! ...', '', `
const float x = 0.5;
float termo = x, soma = 0;
for (int k = 1; k <= 5; k++) {
  soma += termo;
  Serial.print(k);  Serial.print(" termos: ");  Serial.println(soma, 6);
  if (k == 2) { Serial.print("dois = "); Serial.println(soma, 5); }
  termo *= -x * x / ((2 * k) * (2 * k + 1));
}
Serial.print("exato = ");  Serial.println(sin(x), 6);`)),
      exercicios: [
        ex('Quanto vale a soma infinita 3 + 0,6 + 0,12 + 0,024 + …?', '', 3.75, 'É geométrica com razão 0,2: [3//1 − 0,2] = 3,75.'),
        ex('Aproxime sen 0,5 com os dois primeiros termos da série de Taylor em zero. Quanto dá?', '', 0.5 - 0.125 / 6, '0,5 − [0,5^3//6] = 0,5 − 0,0208 = 0,479. O valor exato é 0,4794.', 0.005)] },
  ],
  MAT09590: [
    { id: 'complexos', titulo: 'Números complexos', teoria: [
      'Um complexo é um ponto do plano: a + jb, ou módulo e ângulo. Somar é mais fácil na forma retangular; multiplicar, na polar, porque os módulos se multiplicam e os ângulos se somam. Na matemática usa-se i; na elétrica, j, para não confundir com a corrente.',
      '= e^{jθ} = cos θ + j · sen θ',
      'Multiplicar por j é girar 90°. Por isso a derivada de um seno, que é ele mesmo adiantado de 90° e multiplicado por ω, vira a multiplicação por jω dos fasores.',
      'A raiz de ordem n tem n respostas, espalhadas por igual num círculo.'],
      pratica: circuito('Complexos num circuito', 'A impedância é 30 + j40 Ω: módulo 50 Ω e ângulo 53,1°. Meça a corrente pelo resistor e a defasagem entre os dois canais.', 'ELE15934', 'fasores'),
      exercicios: [
        ex('Qual é a parte real de [3 + j4//1 − j2]?', '', -1, 'Multiplique em cima e embaixo por 1 + j2: [3 − 8 + j(6 + 4)//5] = −1 + j2. A parte real é −1.'),
        ex('Qual é a parte real da raiz quadrada de j4 que está no primeiro quadrante?', '', Math.SQRT2, 'O módulo é √4 = 2 e o ângulo, a metade de 90°. 2 · cos 45° = 1,414.')] },
    { id: 'analiticas', titulo: 'Funções analíticas e Cauchy', teoria: [
      'Uma função complexa tem derivada quando o limite é o mesmo por qualquer direção. Isso amarra as partes real e imaginária, u e v, pelas equações de Cauchy-Riemann:',
      '= u_x = v_y     u_y = −v_x',
      'Função analítica é a que cumpre isso em toda uma região. Suas partes u e v obedecem à equação de Laplace, a mesma do potencial elétrico.',
      'Teorema de Cauchy: a integral de uma função analítica por um caminho fechado é zero. O que sobra vem só dos pontos em que ela não é analítica. O caso básico é 1/z, que dá 2πj em torno da origem, qualquer que seja o caminho.'],
      pratica: sketch('Integral em volta da origem', 'O programa soma 1/z e z² ao longo de um círculo. A de z² dá zero e a de 1/z dá 2π. Mude o raio: nada muda.', prog('Integral de 1/z e de z^2 num circulo', '', `
const float R = 2;
const int N = 360;
float im = 0, q = 0, d = 2 * PI / N;
for (int k = 0; k < N; k++) {
  float t = k * d, x = R * cos(t), y = R * sin(t);
  float dx = -y * d, dy = x * d;                 // dz = j z dt
  im += (x * dy - y * dx) / (R * R);             // parte imaginaria de dz / z
  q  += (x * x - y * y) * dx - 2 * x * y * dy;   // parte real de z^2 dz
}
Serial.print("inversa = ");   Serial.println(im, 4);
Serial.print("quadrado = ");  Serial.println(fabs(q), 3);`)),
      exercicios: [
        ex('Qual é o módulo da derivada de z^2 no ponto 1 + j2?', '', 2 * Math.sqrt(5), 'A derivada é 2z = 2 + j4, com módulo √20 = 4,47.'),
        ex('A integral de 1/z num círculo em volta da origem, no sentido anti-horário, é imaginária. Quanto vale a parte imaginária?', '', 2 * PI, 'Com z = R · e^{jθ}, dz/z = j dθ. Em uma volta soma j2π: 6,28.')] },
    { id: 'residuos', titulo: 'Séries de Laurent e resíduos', teoria: [
      'Perto de um polo a série de Taylor não serve; a de Laurent admite também potências negativas. O coeficiente do termo 1/(z − z_0) é o resíduo, o único que sobrevive à integral em volta do ponto.',
      '= integral fechada = 2πj · (soma dos resíduos de dentro)',
      '= polo simples: resíduo = lim_{z→a} (z − a) · F(z)',
      'Você já usa isso: os coeficientes das frações parciais na transformada de Laplace são resíduos, e a transformada inversa é a soma deles com e^{st}.'],
      pratica: sketch('Resíduo numérico', 'O programa integra 1/(s(s + 2)) num círculo pequeno em volta de s = 0 e divide por 2πj. Aumente o raio para 3: o círculo passa a cercar os dois polos, e os resíduos se cancelam.', prog('Residuo de 1/(s(s+2)) em s = 0', '', `
const float R = 0.5;
const int N = 360;
float soma = 0;
for (int k = 0; k < N; k++) {
  float t = k * 2 * PI / N, x = R * cos(t), y = R * sin(t);
  // s F(s) = 1/(s+2); a media dele no circulo e o residuo
  soma += (x + 2) / ((x + 2) * (x + 2) + y * y);
}
Serial.print("residuo = ");  Serial.println(soma / N, 4);`)),
      exercicios: [
        ex('Qual é o resíduo de F(s) = [1//s(s + 2)] em s = 0?', '', 0.5, 'Multiplique por s e faça s = 0: [1//2] = 0,5. É a parte constante de f(t) = 0,5 · (1 − e^{−2t}).'),
        ex('Quanto vale a integral de [1//1 + x^2], com x de −∞ a +∞?', '', PI, 'Feche o caminho por cima. O polo é j, com resíduo [1//j2]. 2πj · [1//j2] = π = 3,14. A primitiva é o arco tangente, que confirma.')] },
  ],
};
