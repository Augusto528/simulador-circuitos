// Lições de Sinais e Sistemas e de Filtros Analógicos e Digitais. Mesmas regras de licoes.ts.
import { monta } from './exemplos.ts';
import { circuitoLC, fir, iir, noUno, projetoSketch, secoes, type Pedido } from './filtros.ts';
import type { Licao } from './licoes.ts';

const PI = Math.PI, W = 2 * PI;
const pedido = (m: Partial<Pedido>): Pedido => ({ faixa: 'baixas', n: 3, ond: 0, f1: 1e4, f2: 2e4, fs: 1000, ...m });

/** RC passa-baixas: canal 1 na saída e canal 2 na entrada. */
const rc = (nome: string, g: Record<string, number | string>, r: number, c: number, base: number) => () => monta(nome, [['gerador', -220, 60, 1, g], ['terra', -220, 140], ['resistor', -40, 20, 0, { r }], ['capacitor', 80, 60, 1, { c }], ['canal', 220, 60, 1], ['canal', -340, 60, 1]],
  ['gerador1.+ resistor1.a', 'resistor1.b capacitor1.a', 'capacitor1.b gerador1.−', 'canal1.+ capacitor1.a', 'canal1.− capacitor1.b', 'canal2.+ gerador1.+', 'canal2.− gerador1.−', 'terra1.terra gerador1.−'], { osc: { base } });

const AMOSTRA = `// Lê A0 só 100 vezes por segundo e repete o valor no pino 9
const unsigned long PERIODO = 10000;  // em microssegundos
unsigned long proxima;

void setup() {
  TCCR1B = (TCCR1B & 0b11111000) | 1;  // PWM do pino 9 em 31 kHz
  proxima = micros();
}

void loop() {
  if ((long)(micros() - proxima) < 0) return;
  proxima += PERIODO;
  analogWrite(9, analogRead(A0) / 4);
}
`;
const MEDIA = `// y[n] = a*y[n-1] + (1 - a)*x[n], mil vezes por segundo
const float a = 0.9;
const unsigned long PERIODO = 1000;  // em microssegundos
unsigned long proxima;
float y = 0;

void setup() {
  TCCR1B = (TCCR1B & 0b11111000) | 1;  // PWM do pino 9 em 31 kHz
  proxima = micros();
}

void loop() {
  if ((long)(micros() - proxima) < 0) return;
  proxima += PERIODO;
  float x = analogRead(A0) / 4.0;
  y = a * y + (1 - a) * x;
  analogWrite(9, y + 0.5);
}
`;

export const SINAIS: Record<string, Licao[]> = {
  ELE15947: [
    { id: 'fourier', titulo: 'Série de Fourier', teoria: [
      'Todo sinal periódico que se vê na bancada é uma soma de senos: a fundamental, na frequência do sinal, e as harmônicas, em múltiplos inteiros dela. A média do sinal é o termo de frequência zero.',
      '= x(t) = a_0 + Σ A_n · cos(n·ω_0·t + φ_n)',
      'Sinal com simetria de meia onda (a segunda metade é a primeira invertida) só tem harmônicas ímpares. Para onda de pico A:',
      '= quadrada: A_n = [4·A//n·π], n ímpar',
      '= triangular: A_n = [8·A//n^2·π^2], n ímpar',
      'As harmônicas da quadrada caem devagar (1/n) por causa dos saltos; as da triangular caem com 1/n^2, porque ela só tem quinas. A distorção harmônica total (DHT) compara tudo o que não é fundamental com a fundamental.',
      '= DHT = [√(A_2^2 + A_3^2 + …)//A_1]'],
      pratica: { texto: 'Rode e toque em Espectro: aparecem 100 Hz, 300 Hz, 500 Hz e assim por diante. Compare as amplitudes com a fórmula. Depois pare, toque no gerador e troque para triangular.', projeto: () => monta('Série de Fourier', [['gerador', -160, 60, 1, { onda: 'quadrada', amp: 5, f: 100 }], ['terra', -160, 140], ['resistor', 0, 60, 1, { r: 1000 }], ['canal', 140, 60, 1]],
        ['gerador1.+ resistor1.a', 'gerador1.− resistor1.b', 'canal1.+ resistor1.a', 'canal1.− resistor1.b', 'terra1.terra gerador1.−'], { osc: { base: 5e-3 } }) },
      exercicios: [
        { pergunta: 'Qual é a amplitude de pico da 3ª harmônica de uma quadrada de ±5 V?', unidade: 'V', resposta: 20 / 3 / PI, resolucao: 'A_3 = [4 · 5//3 · π] = 2,122 V.' },
        { pergunta: 'E a da fundamental de uma triangular de ±5 V?', unidade: 'V', resposta: 40 / PI ** 2, resolucao: 'A_1 = [8 · 5//π^2] = 4,053 V, menor que o pico da onda.' },
        { pergunta: 'Qual é a distorção harmônica total da onda quadrada, em %?', unidade: '%', resposta: 100 * Math.sqrt(PI ** 2 / 8 - 1), resolucao: 'A soma de 1/n^2 nos ímpares dá π^2/8. Tirando a fundamental, DHT = √([π^2//8] − 1) = 48,3 %.' }] },
    { id: 'frequencia', titulo: 'Resposta em frequência de um sistema LIT', teoria: [
      'Um sistema linear e invariante no tempo (LIT) não cria frequências. Se entra um seno, sai um seno na mesma frequência, com outra amplitude e outra fase. Quem diz quanto muda é H(jω).',
      '= Y(jω) = H(jω) · X(jω)',
      'Com a série de Fourier isso resolve qualquer sinal periódico: calcule cada harmônica sozinha e some. Um passa-baixas arredonda a quadrada porque segura as harmônicas mais que a fundamental.',
      '= RC: |H| = [1//√(1 + (f/f_c)^2)],  fase = −arctg(f/f_c),  f_c = [1//2·π·R·C]'],
      pratica: { texto: 'Rode, toque em Espectro e compare os dois canais: cada harmônica do CH1 é a do CH2 vezes |H| naquela frequência. Em Análise, o Bode mostra os mesmos fatores.', projeto: rc('Quadrada num RC', { onda: 'quadrada', amp: 5, f: 160 }, 1000, 1e-6, 2e-3) },
      exercicios: [
        { pergunta: 'Na prática (±5 V, 160 Hz, 1 kΩ, 1 µF), qual é a amplitude da 3ª harmônica na saída?', unidade: 'V', resposta: 20 / 3 / PI / Math.hypot(1, 480 * W * 1e-3), resolucao: 'Na entrada são 2,122 V em 480 Hz. Com f_c = 159,2 Hz, |H| = [1//√(1 + 3,016^2)] = 0,3147. Saem 0,668 V.' },
        { pergunta: 'Qual é a fase da saída de um RC passa-baixas bem no corte, em graus?', unidade: '°', resposta: -45, resolucao: '−arctg(1) = −45°: a saída atrasa um oitavo de período.' }] },
    { id: 'convolucao', titulo: 'Convolução e resposta ao impulso', teoria: [
      'A resposta ao impulso h(t) descreve um sistema LIT por inteiro. Qualquer entrada é uma fila de impulsos, e a saída é a soma das respostas a cada um. Essa soma é a convolução.',
      '= y(t) = ∫ x(τ) · h(t − τ) dτ',
      'No RC passa-baixas, com τ_0 = R·C:',
      '= h(t) = [1//τ_0] · e^{−t/τ_0}',
      '= degrau de altura E:  y(t) = E · (1 − e^{−t/τ_0})',
      'Um pulso é um degrau menos o mesmo degrau atrasado. Convolver no tempo é multiplicar em frequência: é o teorema da convolução.'],
      pratica: { texto: 'Pulsos de 5 V e 2 ms num RC de 1 ms. Rode, use os cursores e leia o pico no fim do pulso. Depois encurte o pulso, mudando o ciclo alto para 1 %: a saída fica quase igual a h(t).', projeto: rc('Pulso num RC', { onda: 'quadrada', amp: 2.5, dc: 2.5, f: 50, ciclo: 10 }, 1000, 1e-6, 2e-3) },
      exercicios: [
        { pergunta: 'Pulso de 5 V e 2 ms num RC de 1 ms descarregado. Quanto vale a saída no fim do pulso?', unidade: 'V', resposta: 5 * (1 - Math.exp(-2)), resolucao: 'y = 5 · (1 − e^{−2}) = 4,323 V.' },
        { pergunta: 'E 1 ms depois do fim do pulso?', unidade: 'V', resposta: 5 * (1 - Math.exp(-2)) * Math.exp(-1), resolucao: 'O capacitor descarrega a partir de 4,323 V: y = 4,323 · e^{−1} = 1,59 V.' }] },
    { id: 'laplace', titulo: 'Laplace, polos e zeros', teoria: [
      'A transformada de Laplace troca derivada por multiplicação por s, e a equação diferencial vira conta de polinômio. Com condições iniciais nulas, o capacitor vale 1/(s·C) e o indutor, s·L.',
      '= H(s) = [Y(s)//X(s)]',
      'Os polos (raízes do denominador) mandam na resposta natural: cada polo p dá um termo e^{p·t}. Parte real negativa some com o tempo; parte imaginária faz oscilar. O sistema é estável se todos os polos estão à esquerda do eixo vertical.',
      '= 2ª ordem: H(s) = [ω_0^2//s^2 + 2·ζ·ω_0·s + ω_0^2]',
      '= RLC série, saída no capacitor: ω_0 = [1//√(L·C)],  ζ = [R//2] · √([C//L])',
      'Com ζ menor que 1 a resposta ao degrau passa do valor final. O sobressinal só depende de ζ:',
      '= M_p = e^{−π·ζ/√(1 − ζ²)}'],
      pratica: { texto: 'Abra Análise e toque em H(s): o app tira a função de transferência do circuito e mostra polos, ζ e a resposta ao degrau. Mude R1 para 200 Ω (ζ = 1) e veja o sobressinal sumir.', projeto: () => monta('Polos de um RLC', [['gerador', -260, 60, 1, { onda: 'quadrada', amp: 0.5, dc: 0.5, f: 100 }], ['terra', -260, 140], ['resistor', -100, 20, 0, { r: 40 }], ['indutor', 20, 20, 0, { l: 0.01 }], ['capacitor', 120, 60, 1, { c: 1e-6 }], ['canal', 260, 60, 1]],
        ['gerador1.+ resistor1.a', 'resistor1.b indutor1.a', 'indutor1.b capacitor1.a', 'capacitor1.b gerador1.−', 'canal1.+ capacitor1.a', 'canal1.− capacitor1.b', 'terra1.terra gerador1.−'], { osc: { base: 1e-3 } }) },
      exercicios: [
        { pergunta: 'Qual é ω_0 do circuito da prática (40 Ω, 10 mH, 1 µF)?', unidade: 'rad/s', resposta: 1e4, resolucao: 'ω_0 = [1//√(0,01 · 10^{−6})] = 10000 rad/s, perto de 1,59 kHz.' },
        { pergunta: 'E o amortecimento ζ?', unidade: '', resposta: 0.2, resolucao: 'ζ = 20 · √([10^{−6}//0,01]) = 20 · 0,01 = 0,2.' },
        { pergunta: 'De quanto é o sobressinal, em % do valor final?', unidade: '%', resposta: 100 * Math.exp((-PI * 0.2) / Math.sqrt(0.96)), resolucao: 'M_p = e^{−π · 0,2/√0,96} = e^{−0,6413} = 52,7 %.' }] },
    { id: 'amostragem', titulo: 'Teorema da amostragem', teoria: [
      'Amostrar é guardar o valor do sinal de tempos em tempos. Se o sinal não tem nada acima de f_{max}, dá para recuperá-lo inteiro desde que a amostragem passe do dobro disso.',
      '= f_s > 2 · f_{max}',
      'Metade de f_s é a frequência de Nyquist. Uma frequência acima dela aparece disfarçada de outra mais baixa, e depois de amostrada não há como distinguir as duas. É o rebatimento (aliasing):',
      '= f_{vista} = |f − k·f_s|, com k inteiro que deixa o resultado abaixo de f_s/2',
      'Por isso há um filtro analógico passa-baixas antes de todo conversor: o filtro antirrebatimento.'],
      pratica: { texto: 'O Uno lê 90 Hz só 100 vezes por segundo e repete no pino 9. Rode: a saída (CH1) é uma onda bem mais lenta que a entrada (CH2). Troque o gerador para 10 Hz e a saída continua em 10 Hz.', projeto: () => noUno('Rebatimento', { amp: 2, dc: 2.5, f: 90 }, AMOSTRA, 2e-2) },
      exercicios: [
        { pergunta: 'Que frequência aparece ao amostrar 90 Hz a 100 Hz?', unidade: 'Hz', resposta: 10, resolucao: '|90 − 1 · 100| = 10 Hz.' },
        { pergunta: 'E 2300 Hz amostrados a 1 kHz?', unidade: 'Hz', resposta: 300, resolucao: 'O múltiplo mais próximo é 2000: |2300 − 2 · 1000| = 300 Hz.' },
        { pergunta: 'A voz no telefone vai até 3,4 kHz. A partir de que amostragem ela pode ser recuperada?', unidade: 'Hz', resposta: 6800, resolucao: '2 · 3,4 = 6,8 kHz. O telefone digital usa 8 kHz, para dar folga ao filtro.' }] },
    { id: 'dft', titulo: 'Transformada discreta e FFT', teoria: [
      'O computador só tem N amostras. A transformada discreta de Fourier (DFT) devolve N raias, e a FFT é um jeito rápido de fazer a mesma conta: N·log_2(N) operações no lugar de N^2.',
      '= X[k] = Σ x[n] · e^{−j·2·π·k·n/N}',
      'A distância entre as raias é o inverso do tempo observado. Para separar duas frequências próximas é preciso olhar por mais tempo; amostrar mais rápido não ajuda.',
      '= Δf = [f_s//N] = [1//T]',
      'Se o trecho não tem um número inteiro de períodos, a energia vaza para as raias vizinhas. Uma janela, como a de Hann, reduz esse vazamento e em troca alarga o pico. O espectro deste app usa Hann.'],
      pratica: { texto: 'Dois geradores em série, 100 Hz e 130 Hz. Rode e toque em Espectro: com 5 ms/div aparece um pico só. Passe para 50 ms/div e os dois se separam.', projeto: () => monta('Duas frequências', [['gerador', -160, -40, 1, { amp: 3, f: 100 }], ['gerador', -160, 80, 1, { amp: 2, f: 130 }], ['terra', -160, 160], ['resistor', 0, 20, 1, { r: 1000 }], ['canal', 140, 20, 1]],
        ['gerador1.− gerador2.+', 'gerador1.+ resistor1.a 0,-80', 'resistor1.b gerador2.− 0,120', 'canal1.+ resistor1.a', 'canal1.− resistor1.b', 'terra1.terra gerador2.−'], { osc: { base: 5e-3 } }) },
      exercicios: [
        { pergunta: '1024 amostras a 8 kHz. Qual é a distância entre as raias?', unidade: 'Hz', resposta: 7.8125, resolucao: 'Δf = [8000//1024] = 7,8125 Hz.' },
        { pergunta: 'Quanto tempo de sinal é preciso para ter raias a cada 0,5 Hz?', unidade: 's', resposta: 2, resolucao: 'T = [1//0,5] = 2 s, com qualquer amostragem.' }] },
    { id: 'transformada-z', titulo: 'Transformada Z e sistemas discretos', teoria: [
      'No tempo discreto o sistema é uma equação de diferenças: a saída de agora depende das entradas e das saídas anteriores. Na transformada Z, atrasar uma amostra é multiplicar por z^{−1}.',
      '= y[n] = a·y[n−1] + (1 − a)·x[n]',
      '= H(z) = [1 − a//1 − a·z^{−1}]',
      'O polo está em z = a. O sistema discreto é estável quando todos os polos ficam dentro do círculo de raio 1. Aqui a resposta ao degrau é 1 − a^{n}, contando n amostras.',
      'Um polo s de um sistema contínuo, amostrado a cada T, corresponde a z = e^{s·T}. O RC, com polo em −1/τ, vira:',
      '= a = e^{−T/τ}'],
      pratica: { texto: 'O sketch faz essa conta com a = 0,9, mil vezes por segundo. Rode: a quadrada sai com a curva de um RC de 9,5 ms, sem capacitor grande nenhum. Mude a para 0,98 e veja ficar mais lenta.', projeto: () => noUno('RC feito em software', { onda: 'quadrada', amp: 2, dc: 2.5, f: 10 }, MEDIA, 2e-2) },
      exercicios: [
        { pergunta: 'Com a = 0,9, quanto vale a resposta a um degrau de 1 depois de 10 amostras?', unidade: '', resposta: 1 - 0.9 ** 10, resolucao: 'y = 1 − 0,9^{10} = 0,6513.' },
        { pergunta: 'Que valor de a imita um RC de 10 ms, amostrando a cada 1 ms?', unidade: '', resposta: Math.exp(-0.1), tol: 0.005, resolucao: 'a = e^{−1/10} = 0,9048.' }] },
  ],

  ELE15954: [
    { id: 'butterworth', titulo: 'Especificação e Butterworth', teoria: [
      'Filtro ideal deixa passar tudo numa faixa e nada fora dela, mas não existe: ele precisaria responder antes da entrada. O projeto começa pelo que se aceita: até onde vai a faixa de passagem e quantos dB são exigidos na de rejeição.',
      'O Butterworth é o mais plano possível na passagem. Na ordem n, com corte f_c em −3 dB:',
      '= |H| = [1//√(1 + (f/f_c)^{2n})]',
      '= atenuação A em f_r:  n ≥ [log(10^{A/10} − 1)//2 · log(f_r/f_c)]',
      'Longe do corte a curva cai 20·n dB por década. Os n polos ficam igualmente espaçados num semicírculo de raio ω_c, à esquerda do eixo vertical.'],
      pratica: { texto: 'Butterworth de ordem 3 em 10 kHz feito com L e C. Abra Análise e toque em Bode: o topo fica em −6 dB, por causa da divisão entre fonte e carga, e o corte cai 3 dB abaixo dele. Em Filtros dá para projetar outros.', projeto: () => circuitoLC(pedido({}), 600) },
      exercicios: [
        { pergunta: 'Butterworth de ordem 3: quantos dB ele atenua no dobro da frequência de corte?', unidade: 'dB', resposta: 10 * Math.log10(65), resolucao: 'A = 10 · log(1 + 2^{6}) = 10 · log(65) = 18,13 dB.' },
        { pergunta: 'Corte em 1 kHz e pelo menos 40 dB em 3 kHz. Qual é a menor ordem?', unidade: '', resposta: 5, tol: 0, resolucao: '[log(9999)//2 · log(3)] = 4,19, e a ordem é inteira: 5.' }] },
    { id: 'chebyshev', titulo: 'Chebyshev: ondulação em troca de queda', teoria: [
      'O Chebyshev aceita uma ondulação de r dB na faixa de passagem e, com a mesma ordem, cai mais rápido logo depois do corte. Aqui f_c é o fim da ondulação, não o ponto de −3 dB.',
      '= ε = √(10^{r/10} − 1)',
      '= n ≥ [arccosh(√(10^{A/10} − 1)/ε)//arccosh(f_r/f_c)]',
      'O preço é a fase menos linear: a resposta ao degrau oscila mais que a do Butterworth. Os polos ficam numa elipse em vez de num semicírculo.'],
      pratica: { texto: 'Chebyshev de ordem 3 com 1 dB de ondulação em 10 kHz. Abra o Bode e deslize o dedo antes do corte para ver a ondulação. Compare com o Butterworth da lição anterior em 20 kHz.', projeto: () => circuitoLC(pedido({ ond: 1 }), 600) },
      exercicios: [
        { pergunta: 'Com 1 dB de ondulação, corte em 1 kHz e pelo menos 40 dB em 3 kHz, qual é a menor ordem?', unidade: '', resposta: 4, tol: 0, resolucao: 'ε = 0,5088. [arccosh(99,995/0,5088)//arccosh(3)] = [5,974//1,763] = 3,39, então ordem 4. O Butterworth precisou de 5.' },
        { pergunta: 'Numa ondulação de 1 dB, a quanto do máximo o ganho desce, em vezes?', unidade: 'vezes', resposta: 10 ** -0.05, resolucao: '10^{−1/20} = 0,891 vezes.' }] },
    { id: 'escada', titulo: 'Rede LC duplamente terminada', teoria: [
      'A síntese passiva usa uma escada de indutores em série e capacitores em paralelo entre duas resistências iguais. É a forma preferida porque, onde o filtro entrega a potência máxima, um pequeno erro num componente quase não muda a resposta.',
      'Projeta-se para 1 Ω e 1 rad/s, com valores normalizados g_k. No Butterworth:',
      '= g_k = 2 · sen([(2·k − 1)·π//2·n])',
      'Depois se passa para a resistência R e o corte ω_c:',
      '= C = [g//R·ω_c],   L = [g·R//ω_c]',
      'Ordem 3 dá g = 1, 2, 1: capacitor, indutor, capacitor. O ganho máximo é ½, porque fonte e carga iguais dividem a tensão.'],
      pratica: { texto: 'A mesma escada em 10 kHz e 600 Ω. Mude o indutor em 10 % e veja no Bode como a faixa de passagem quase não sente. Em H(s), confira os três polos sobre o semicírculo.', projeto: () => circuitoLC(pedido({}), 600) },
      exercicios: [
        { pergunta: 'Butterworth de ordem 3, 600 Ω, corte em 10 kHz. Qual é o primeiro capacitor?', unidade: 'F', resposta: 1 / (600 * W * 1e4), resolucao: 'g_1 = 1. C = [1//600 · 62832] = 26,53 nF.' },
        { pergunta: 'E o indutor do meio?', unidade: 'H', resposta: 1200 / (W * 1e4), resolucao: 'g_2 = 2. L = [2 · 600//62832] = 19,1 mH.' }] },
    { id: 'transformacao', titulo: 'De passa-baixas para as outras faixas', teoria: [
      'Não é preciso refazer a síntese: troca-se a variável e cada componente do passa-baixas vira outro.',
      'Passa-altas: s vira ω_c/s. O capacitor vira indutor e o indutor vira capacitor.',
      '= L = [R//g·ω_c],   C = [1//g·R·ω_c]',
      'Passa-faixa entre f_1 e f_2: o componente em paralelo vira um par LC em paralelo e o componente em série vira um par LC em série, todos ressonando no centro. A ordem dobra.',
      '= f_0 = √(f_1·f_2),   B = f_2 − f_1',
      'O centro é a média geométrica, porque em frequência o que conta é a razão, não a diferença.'],
      pratica: { texto: 'Passa-faixa de 10 a 20 kHz, feito a partir da ordem 3. No Bode, veja os dois cortes e a queda dos dois lados. Em H(s) aparecem seis polos e três zeros na origem.', projeto: () => circuitoLC(pedido({ faixa: 'faixa' }), 600) },
      exercicios: [
        { pergunta: 'Qual é o centro de um passa-faixa de 300 Hz a 3400 Hz?', unidade: 'Hz', resposta: Math.sqrt(300 * 3400), resolucao: '√(300 · 3400) = 1010 Hz.' },
        { pergunta: 'Passa-altas Butterworth de ordem 3, 600 Ω, 10 kHz. Qual é o indutor que substitui o primeiro capacitor (g = 1)?', unidade: 'H', resposta: 600 / (W * 1e4), resolucao: 'L = [600//1 · 62832] = 9,549 mH.' }] },
    { id: 'ativo', titulo: 'Filtro ativo Sallen-Key', teoria: [
      'Em baixa frequência os indutores ficam grandes e caros. O filtro ativo faz o mesmo par de polos só com resistores, capacitores e um amp-op.',
      'No Sallen-Key passa-baixas de ganho 1, com dois resistores iguais, C_1 volta da saída e C_2 vai ao terra:',
      '= ω_0 = [1//R·√(C_1·C_2)],   Q = ½ · √([C_1//C_2])',
      '= C_1 = [2·Q//ω_0·R],   C_2 = [1//2·Q·ω_0·R]',
      'Q = 0,707 dá o Butterworth de ordem 2. Ordens maiores são seções em cascata, cada uma com o Q do seu par de polos. O amp-op precisa ter banda bem maior que o corte.'],
      pratica: { texto: 'Butterworth de ordem 2 em 1 kHz. Abra o Bode e confira o corte. Em H(s) aparecem também os polos do próprio amp-op, bem mais altos. Troque C1 por 90 nF (Q = 1,41) e veja surgir um pico.', projeto: () => monta('Sallen-Key', [['gerador', -200, 80, 1, { amp: 1, f: 1000 }], ['terra', -200, 160], ['resistor', -120, 20, 0, { r: 1e4 }], ['resistor', 60, 20, 0, { r: 1e4 }], ['capacitor', 60, -100, 0, { c: 22.51e-9 }], ['capacitor', 140, 80, 1, { c: 11.25e-9 }], ['ampop', 240, 0, 0, { modelo: 'TL072' }], ['canal', 400, 80, 1], ['canal', -300, 80, 1]],
        ['gerador1.+ resistor1.a -200,20', 'resistor1.b resistor2.a', 'resistor1.b capacitor1.a -40,20 -40,-100', 'capacitor1.b ampop1.saída 300,-100', 'resistor2.b ampop1.+', 'capacitor2.a resistor2.b 140,20', 'capacitor2.b gerador1.−', 'ampop1.− ampop1.saída 180,-60 300,-60', 'canal1.+ ampop1.saída 400,0', 'canal1.− capacitor2.b', 'canal2.+ gerador1.+', 'canal2.− gerador1.−', 'terra1.terra gerador1.−'], { osc: { base: 5e-4 } }) },
      exercicios: [
        { pergunta: 'Butterworth de ordem 2, 1 kHz, resistores de 10 kΩ. Qual é C_1, o que volta da saída?', unidade: 'F', resposta: Math.SQRT2 / (W * 1e7), resolucao: 'C_1 = [2 · 0,7071//6283 · 10000] = 22,5 nF, e C_2 é a metade.' },
        { pergunta: 'Se C_1 for 9 vezes C_2, qual é o Q?', unidade: '', resposta: 1.5, resolucao: 'Q = ½ · √9 = 1,5.' }] },
    { id: 'iir', titulo: 'Filtro IIR pela transformação bilinear', teoria: [
      'O filtro IIR usa saídas anteriores: tem polos, e com poucas contas imita um filtro analógico. A transformação bilinear leva H(s) para H(z) trocando:',
      '= s = 2·f_s · [z − 1//z + 1]',
      'Todo polo estável em s cai dentro do círculo unitário. Em troca, o eixo de frequência fica torto: o infinito vira f_s/2. Por isso o corte analógico é corrigido antes (pré-distorção):',
      '= f_a = [f_s//π] · tg(π·f_c/f_s)',
      'Em software, divide-se o filtro em seções de 2ª ordem. Escrito de uma vez só, em ordem alta, ele perde precisão nas contas em float.'],
      pratica: { texto: 'Butterworth de ordem 2, corte em 50 Hz, a 1000 amostras por segundo, rodando no Uno. A entrada está em 25 Hz. Mude o gerador para 100 Hz e veja a saída encolher para perto de 0,23 da entrada.', projeto: () => { const p = pedido({ n: 2, f1: 50 }); return projetoSketch(p, secoes(iir(p))); } },
      exercicios: [
        { pergunta: 'Corte em 250 Hz com f_s = 1 kHz. Para que frequência se projeta o filtro analógico?', unidade: 'Hz', resposta: 1000 / PI, resolucao: 'f_a = [1000//π] · tg(π/4) = 318,3 Hz.' },
        { pergunta: 'Passa-baixas de ordem 1: b_0 = K/(1 + K), com K = tg(π·f_c/f_s). Quanto vale b_0 para 100 Hz a 1 kHz?', unidade: '', resposta: Math.tan(PI / 10) / (1 + Math.tan(PI / 10)), resolucao: 'K = tg(18°) = 0,3249 e b_0 = [0,3249//1,3249] = 0,2452.' }] },
    { id: 'fir', titulo: 'Filtro FIR por janela', teoria: [
      'O filtro FIR usa só entradas: a saída é a convolução das últimas N amostras com os coeficientes. Não tem realimentação, então é sempre estável.',
      '= y[n] = Σ h[k] · x[n − k]',
      'Os coeficientes do passa-baixas ideal vêm da transformada inversa e não acabam nunca. Cortam-se os N do meio e multiplica-se por uma janela, que reduz a ondulação do corte brusco.',
      '= h[k] = [sen(2·π·k·f_c/f_s)//π·k],   h[0] = [2·f_c//f_s]',
      'Janela retangular: queda mais rápida, mas só uns 21 dB de rejeição. Hamming: uns 53 dB. Blackman: uns 74 dB, com a transição mais larga. Coeficientes simétricos dão fase linear, ou seja, o mesmo atraso para todas as frequências:',
      '= atraso = [N − 1//2·f_s]'],
      pratica: { texto: 'FIR de 21 coeficientes com janela de Hamming, corte em 100 Hz. Rode e meça o atraso entre a entrada e a saída com os cursores. Se o LED 13 acender, a conta não coube no período.', projeto: () => { const p = pedido({ n: 21, f1: 100 }); return projetoSketch(p, fir(p, 'Hamming')); } },
      exercicios: [
        { pergunta: 'FIR simétrico de 21 coeficientes a 1 kHz. De quanto é o atraso?', unidade: 's', resposta: 0.01, resolucao: '[20//2 · 1000] = 10 ms.' },
        { pergunta: 'Passa-baixas ideal com corte em 100 Hz e f_s = 1 kHz. Quanto vale h[1]?', unidade: '', resposta: Math.sin(0.2 * PI) / PI, resolucao: 'h[1] = [sen(0,2 · π)//π] = [0,5878//π] = 0,1871.' }] },
  ],
};
