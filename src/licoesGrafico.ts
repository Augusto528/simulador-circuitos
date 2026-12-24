// Gráficos que as lições abrem na área Matemática, por disciplina e lição.
import type { Grafico } from './telaMatematica.ts';

export const GRAFICO_DA_LICAO: Record<string, Grafico & { texto: string }> = {
  'MAT15925/derivada': { texto: 'Leve h até perto de zero e veja a reta secante a x³ em x = 2 virar a tangente, de inclinação 12.', linhas: ['f(x) = x^3', 'a = 2', 'h = 1', 'y = f(a) + (f(a + h) - f(a))/h (x - a)', 'P = (a; f(a))', 'Q = (a + h; f(a + h))'], faixas: { h: [0.001, 2] }, caber: true },
  'MAT15925/integral': { texto: 'Toque na curva do seno, abra Integral e área e use de 0 a π: dá 2. De 0 a 2π a integral é zero, mas a área é 4.', linhas: ['f(x) = sen(x)'] },
  'MAT15925/otimizacao': { texto: 'Volume da caixa feita de uma folha de 6 por 6, cortando quadrados de lado x nos cantos. Toque na curva: o máximo é 16, com x = 1.', linhas: ['f(x) = x(6 - 2x)^2 {0 < x < 3}'], caber: true },
  'MAT15931/vetores': { texto: 'O vetor w é o produto vetorial de u e v. Mexa em a: v se inclina, e w não muda enquanto a área do paralelogramo for a mesma.', tres: true, linhas: ['a = 1', 'u = vetor(2; 0; 0)', 'v = vetor(a; 2; 0)', 'w = vetor(0; 0; 4)'], faixas: { a: [-3, 3] } },
  'MAT15931/conicas': { texto: 'Elipse com os dois focos. Iguale a e b e veja os focos se juntarem no centro: virou um círculo.', linhas: ['a = 5', 'b = 3', 'x^2/a^2 + y^2/b^2 = 1', 'F1 = (raiz(a^2 - b^2); 0)', 'F2 = (-raiz(a^2 - b^2); 0)'], faixas: { a: [3, 6], b: [1, 3] } },
  'MAT15931/curvas': { texto: 'A hélice no espaço. Toque nela para ver o comprimento e o vetor tangente, e leve a até zero para achatar num círculo.', tres: true, linhas: ['a = 1', '(3cos(t); 3sen(t); a t/2) {-8 < t < 8}'], faixas: { a: [-1, 1] } },
  'MAT15932/sistemas': { texto: 'Cada equação é um plano, e a solução do sistema é o ponto em que os três se encontram: (1; 1; 1).', tres: true, linhas: ['x + y + z = 3', 'x - y = 0', 'z = 1', 'S = (1; 1; 1)'] },
  'MAT15932/bases': { texto: 'A projeção p de v = (3; 4) sobre u = (1; 1) e a sobra s, que é perpendicular a u. Toque em u: o produto escalar com s é zero.', linhas: ['u = vetor(1; 1)', 'v = vetor(3; 4)', 'p = vetor(3,5; 3,5)', 's = vetor(-0,5; 0,5)'] },
  'MAT15932/autovalores': { texto: 'A matriz de linhas (2; 1) e (1; 2) leva o círculo na elipse. Nas direções das duas retas, que são as dos autovetores, ela só estica: 3 vezes numa e 1 vez na outra.', linhas: ['(cos(t); sen(t))', '(2cos(t) + sen(t); cos(t) + 2sen(t))', 'y = x', 'y = -x'] },
  'MAT15936/gradiente': { texto: 'A superfície x² + 2y² − 4x − 8y. Toque nela: o único ponto crítico é o mínimo em (2; 2), com valor −12.', tres: true, linhas: ['f(x; y) = x^2 + 2y^2 - 4x - 8y'], caber: true },
  'MAT15936/multiplas': { texto: 'O volume entre o paraboloide z = 4 − x² − y² e o plano z = 0 vale 8π, perto de 25,1.', tres: true, linhas: ['z = 4 - x^2 - y^2', 'z = 0'] },
  'MAT15937/primeira': { texto: 'A solução da lição em unidades de τ: em x = 1 ela chega a 3,16 V. Mude o valor inicial c: todas as curvas vão para 5.', linhas: ['c = 0', 'y = 5 + (c - 5)e^(-x) {x > 0}', 'y = 5'], faixas: { c: [0, 8] } },
  'MAT15937/segunda': { texto: 'Oscilação amortecida e a exponencial que a envolve. Leve a até zero: sem amortecimento, ela não para.', linhas: ['a = 0,3', 'y = 4e^(-a x) cos(3x) {x > 0}', 'y = 4e^(-a x) {x > 0}', 'y = -4e^(-a x) {x > 0}'], faixas: { a: [0, 2] } },
  'MAT15937/series': { texto: 'Aumente n: cada termo a mais faz o polinômio acompanhar o seno por mais tempo.', linhas: ['n = 2', 'y = sen(x)', 'y = soma(k; 0; n; (-1)^k x^(2k + 1)/(2k + 1)!)'], faixas: { n: [0, 12] } },
  'STA15932/normal': { texto: 'A curva normal. Toque nela, abra Integral e área e use de −2 a 2: a área é 0,954, com m = 0 e s = 1.', linhas: ['m = 0', 's = 1', 'y = e^(-(x - m)^2/(2s^2))/(s raiz(2π))'], faixas: { s: [0.3, 3] }, caber: true },
};
