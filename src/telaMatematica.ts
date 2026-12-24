// Área de matemática: linhas escritas pela pessoa, controles deslizantes, gráfico e estudo da linha escolhida.
import { comExato, compilar, controles, criticos, derivada, derivar, encontros, ErroCalculo, escrever, extremos, funcaoDaLinha, funcaoDe, integralDupla, integrar, interpretar, lerUm, letra, mais, mostrar, raizes, sobre, vezes, type Letras, type N, type Objeto } from './calculo.ts';
import { CORES, escala125 } from './grafico.ts';
import { Espaco } from './espaco.ts';
import { limite, type Limite } from './limite.ts';
import { primitiva } from './primitiva.ts';
import { Plano, type Marca } from './plano.ts';
import { h } from './telaAnalise.ts';

/** As duas telas da área: o plano e o espaço. */
type Trocar = (tres: boolean, linha?: string) => void;
interface Linha { t: string; cor: string; oculta: boolean; min: number; max: number }
interface Vista { linha: Linha; el: HTMLElement; campo: HTMLInputElement; bola: HTMLButtonElement; nota: HTMLElement; barra: HTMLElement; faixa: HTMLInputElement }
const MAX = 40;
const TECLAS = ['x', 'y', '=', '(', ')', '^', '√', 'π', '|', ';', 'sen(', 'cos(', 'tan(', 'ln(', 'e^', 'θ', 't', '<', '>', '{', '}', "'"];

/** Exemplos por matéria: cada um troca as linhas por estas. */
export interface Grafico { linhas: string[]; /** Limites dos controles; o padrão vai de −5 a 5. */ faixas?: Record<string, [number, number]>; tres?: boolean; /** Ajusta a altura ao abrir. */ caber?: boolean }
export const GRAFICOS: (Grafico & { materia: string; nome: string })[] = [
  { materia: 'Cálculo I', nome: 'Função, derivada e segunda derivada', linhas: ['f(x) = x^3 - 3x', "y = f'(x)", "y = f''(x)"] },
  { materia: 'Cálculo I', nome: 'Reta secante virando tangente', linhas: ['f(x) = x^2 / 2', 'a = 1', 'h = 2', 'y = f(a) + (f(a + h) - f(a))/h (x - a)', 'P = (a; f(a))', 'Q = (a + h; f(a + h))'], faixas: { h: [0.01, 3] } },
  { materia: 'Cálculo I', nome: 'Amplitude, frequência e fase do seno', linhas: ['A = 2', 'w = 1', 'p = 0', 'y = A sen(w x + p)'] },
  { materia: 'Cálculo I', nome: 'Soma de Taylor da exponencial', linhas: ['n = 3', 'y = e^x', 'y = soma(k; 0; n; x^k/k!)'], faixas: { n: [0, 12] } },
  { materia: 'Cálculo II', nome: 'Curva em coordenadas polares', linhas: ['a = 2', 'r = a(1 + cos(θ))'] },
  { materia: 'Cálculo II', nome: 'Curva de Lissajous', linhas: ['m = 3', 'n = 2', '(4 sen(m t); 4 sen(n t))'], faixas: { m: [1, 9], n: [1, 9] } },
  { materia: 'Sinais', nome: 'Série de Fourier da onda quadrada', linhas: ['n = 3', 'y = 4/π soma(k; 1; n; sen((2k - 1) x)/(2k - 1))', 'y = sinal(sen(x))'], faixas: { n: [1, 25] } },
  { materia: 'Álgebra Linear', nome: 'Vetores e combinação linear', linhas: ['a = 1', 'b = 2', 'u = vetor(2; 1)', 'v = vetor(-1; 1)', 'w = vetor(2a - b; a + b)'] },
  { materia: 'Álgebra Linear', nome: 'Sistema de duas equações', linhas: ['2x + y = 5', 'x - 3y = -1'] },
  { materia: 'Cálculo II', nome: 'Elipse e reta', linhas: ['x^2/16 + y^2/9 = 1', 'y = x/2 + 1'] },
];
export const GRAFICOS3: typeof GRAFICOS = [
  { materia: 'Cálculo III', nome: 'Dois máximos e uma sela', linhas: ['f(x; y) = 3e^(-(x - 2)^2 - y^2) + 2e^(-(x + 2)^2 - y^2)'] },
  { materia: 'Cálculo III', nome: 'Sela', linhas: ['f(x; y) = (x^2 - y^2)/5'] },
  { materia: 'Cálculo II', nome: 'Hélice', linhas: ['a = 1', '(3cos(t); 3sen(t); a t/2) {-8 < t < 8}'], faixas: { a: [-1, 1] } },
  { materia: 'Cálculo III', nome: 'Toro', linhas: ['r1 = 3', 'r2 = 1', '((r1 + r2 cos(v)) cos(u); (r1 + r2 cos(v)) sen(u); r2 sen(v))'], faixas: { r1: [0, 4], r2: [0, 2] } },
  { materia: 'Cálculo II', nome: 'Esfera e cilindro', linhas: ['x^2 + y^2 + z^2 = 16', '(x - 2)^2 + y^2 = 4'] },
  { materia: 'Cálculo II', nome: 'De uma folha a duas: o hiperboloide', linhas: ['k = 2', 'x^2 + y^2 - z^2 = k'] },
  { materia: 'Álgebra Linear', nome: 'Sistema de três planos', linhas: ['x + y + z = 3', 'x - y = 0', 'z = 1', 'S = (1; 1; 1)'] },
  { materia: 'Cálculo II', nome: 'Produto vetorial', linhas: ['a = 1', 'u = vetor(2; 0; 0)', 'v = vetor(a; 2; 0)', 'w = vetor(0; 0; 4)'], faixas: { a: [-3, 3] } },
  { materia: 'Ondas', nome: 'Onda circular na água', linhas: ['t0 = 0', 'z = 2sen(3raiz(x^2 + y^2) - t0)/(1 + raiz(x^2 + y^2))'], faixas: { t0: [0, 12] } },
];

const num = (v: number) => String(Number(v.toPrecision(10))).replace('.', ',');
const icone = (d: string) => `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
function botao(texto: string, f: () => void, classe = '', nome = '') { const b = h('button', texto, classe); b.type = 'button'; b.onclick = f; if (nome) { b.setAttribute('aria-label', nome); b.title = nome; } return b; }

/** O que estava guardado, se ainda estiver inteiro. */
export function lerGuardado(texto: string | null): Linha[] | null {
  try {
    const l = JSON.parse(texto ?? '') as Partial<Linha>[];
    if (!Array.isArray(l) || !l.length) return null;
    return l.slice(0, MAX).map((k, i) => ({ t: String(k.t ?? '').slice(0, 500), cor: CORES.includes(k.cor!) ? k.cor! : CORES[i % CORES.length], oculta: k.oculta === true, ...(Number.isFinite(k.min) && Number.isFinite(k.max) && k.min! < k.max! ? { min: k.min!, max: k.max! } : { min: -5, max: 5 }) }));
  } catch { return null; }
}

/** Abre um gráfico pronto; `voltar` leva de volta a quem pediu. */
export let abrirGrafico: (g: Grafico, voltar: () => void) => void = () => {};
export function ligarMatematica(area: HTMLElement) {
  const abrir: Trocar = (tres, linha) => {
    localStorage.setItem('matematica-tres', tres ? 'sim' : 'nao');
    [plano, espaco].forEach((q, i) => { q.el.hidden = !!i !== tres; });
    if (linha) (tres ? espaco : plano).acrescentar(linha);
  };
  const plano = quadro(false, abrir), espaco = quadro(true, abrir);
  abrirGrafico = (g, voltar) => { abrir(!!g.tres); (g.tres ? espaco : plano).pronto(g, voltar); };
  area.append(plano.el, espaco.el);
  abrir(localStorage.getItem('matematica-tres') === 'sim');
}
function quadro(tres: boolean, abrir: Trocar) {
  const raiz = h('div', '', 'quadro'), CHAVE = tres ? 'matematica-3d' : 'matematica', prontos = tres ? GRAFICOS3 : GRAFICOS;
  let linhas: Vista[] = [], objetos: Objeto[] = [], e: Letras = {}, escolhida = -1, desfazer: Linha[] | null = null, espera = 0, foco: HTMLInputElement | null = null;
  const est = { x: '1', y: '1', a: '0', b: '1', c: '0', d: '1', de: '-5', passo: '1', lim: '0' }, abertos = new Set<string>();
  let recalcular = () => {}, montado = '';
  const lista = h('ul', '', 'linhas'), estudo = h('div', '', 'estudo'), cv = h('canvas');
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `Gráfico das linhas escritas. Arraste para ${tres ? 'girar' : 'mover'}, use dois dedos para aproximar.`);
  const mexeu = () => { clearTimeout(espera); espera = window.setTimeout(() => recalcular(), 120); }, capa = h('canvas', '', 'capa');
  // Só existe um dos dois; o estudo de cada tipo de linha usa o seu.
  const plano = tres ? null! : new Plano(cv, (i, x) => { if (i >= 0) est.x = num(x); escolher(i, i >= 0); }, mexeu);
  const espaco = tres ? new Espaco(cv, capa, (i, x, y) => { if (i >= 0) { est.x = num(x); est.y = num(y); } escolher(i, i >= 0); }, mexeu) : null!, desenho = tres ? espaco : plano;

  // ---- linhas
  const nova = (t = ''): Linha => { const c = CORES.map((cor) => linhas.filter((l) => l.linha.cor === cor).length); return { t, cor: CORES[c.indexOf(Math.min(...c))], oculta: false, min: -5, max: 5 }; };
  function criarLinha(linha: Linha): Vista {
    const campo = h('input'), nota = h('div', '', 'nota'), barra = h('div', '', 'barra'), faixa = h('input'), lados = [h('input'), h('input')];
    campo.value = linha.t; campo.spellcheck = false; campo.autocomplete = 'off'; campo.maxLength = 500; campo.setAttribute('autocapitalize', 'off'); campo.setAttribute('autocorrect', 'off'); campo.enterKeyHint = 'next'; campo.setAttribute('aria-label', 'Função, equação, ponto ou número');
    const l: Vista = { linha, campo, nota, barra, faixa, bola: botao('', () => { linha.oculta = !linha.oculta; atualizar(); }, 'bola'), el: h('li') };
    l.bola.style.setProperty('--cor', linha.cor);
    campo.oninput = () => { linha.t = campo.value; atualizar(); };
    campo.onfocus = () => { foco = campo; raiz.classList.add('escrevendo'); escolher(linhas.indexOf(l)); };
    campo.onblur = () => { foco = null; setTimeout(() => { if (!foco) raiz.classList.remove('escrevendo'); }, 300); }; // espera o toque terminar: tirar as teclas antes deslocaria o botão tocado
    campo.onkeydown = (ev) => {
      const i = linhas.indexOf(l);
      if (ev.key === 'Enter' || ev.key === 'ArrowDown') { ev.preventDefault(); linhas[i + 1]?.campo.focus(); } else if (ev.key === 'ArrowUp') { ev.preventDefault(); linhas[i - 1]?.campo.focus(); } else if (ev.key === 'Backspace' && !campo.value && i) { ev.preventDefault(); tirar(l); linhas[i - 1].campo.focus(); }
    };
    faixa.type = 'range'; faixa.oninput = () => por(l, Number(faixa.value));
    lados.forEach((c, k) => {
      c.value = num(k ? linha.max : linha.min); c.inputMode = 'text'; c.setAttribute('aria-label', k ? 'Maior valor' : 'Menor valor');
      c.onchange = () => { const v = valorDe(c.value); if (typeof v === 'number' && (k ? v > linha.min : v < linha.max)) linha[k ? 'max' : 'min'] = v; c.value = num(k ? linha.max : linha.min); atualizar(); };
    });
    const anda = botao('', () => { if (animando === l) parar(); else animar(l); }, 'anda', 'Animar'); anda.innerHTML = icone('M8 5l11 7-11 7z');
    barra.append(lados[0], faixa, lados[1], anda);
    l.el.append(l.bola, campo, botao('×', () => tirar(l), 'tira', 'Apagar linha'), nota, barra);
    return l;
  }
  function por(l: Vista, v: number) { l.linha.t = l.campo.value = `${/^[^=]*/.exec(l.linha.t)![0].trim()} = ${num(v)}`; atualizar(); }
  function tirar(l: Vista) { if (animando === l) parar(); const i = linhas.indexOf(l); if (i < 0) return; l.el.remove(); linhas.splice(i, 1); if (escolhida === i) escolhida = -1; else if (escolhida > i) escolhida--; atualizar(); }
  function acrescentar(t: string) {
    if (linhas.length >= MAX) return;
    const l = criarLinha(nova(t)), vazia = linhas.findIndex((k) => !k.linha.t.trim());
    if (vazia >= 0) { linhas.splice(vazia, 0, l); lista.insertBefore(l.el, linhas[vazia + 1].el); if (escolhida >= vazia) escolhida++; } else { linhas.push(l); lista.append(l.el); }
    atualizar();
  }
  function carregar(novas: Linha[]) { parar(); linhas = []; for (const l of novas) linhas.push(criarLinha(l)); lista.replaceChildren(...linhas.map((l) => l.el)); escolhida = -1; atualizar(); }

  /** Por costume, k, m e n contam: o controle anda de um em um. */
  const contavel = (nome: string) => /^[kmn]$/.test(nome);

  // ---- animação de um controle: vai e volta em 8 s
  let animando: Vista | null = null, quadro = 0;
  function parar() { cancelAnimationFrame(quadro); animando?.el.classList.remove('animando'); animando = null; }
  function animar(l: Vista) {
    parar(); animando = l; l.el.classList.add('animando');
    let antes = 0, sobe = true, v = NaN;
    const passo = (t: number) => {
      if (animando !== l || !raiz.offsetParent) { parar(); return; }
      const { min, max } = l.linha, o = objetos[linhas.indexOf(l)];
      if (o?.tipo !== 'controle') { parar(); return; }
      v = Math.min(max, Math.max(min, Number.isNaN(v) ? o.valor : v)) + (antes ? Math.min(0.1, (t - antes) / 1000) * (max - min) / 4 * (sobe ? 1 : -1) : 0);
      if (v >= max) { v = max; sobe = false; } if (v <= min) { v = min; sobe = true; }
      antes = t; por(l, contavel(o.nome) ? Math.round(v) : Number(v.toPrecision(4))); quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
  }

  /** Conta escrita num campo do estudo; aceita π, frações e os controles. Devolve o erro em texto. */
  function valorDe(t: string): number | string {
    try { const v = compilar(lerUm(t, { funcao: () => undefined, valor: () => undefined, nomes: Object.keys(e) }))({ ...e }); return Number.isFinite(v) ? v : 'Este número não existe.'; } catch (x) { if (x instanceof ErroCalculo) return x.message; throw x; }
  }

  function atualizar() {
    if (!linhas.length || (linhas[linhas.length - 1].linha.t.trim() && linhas.length < MAX)) { const l = criarLinha(nova()); linhas.push(l); lista.append(l.el); }
    objetos = interpretar(linhas.map((l) => l.linha.t)); e = controles(objetos);
    linhas.forEach((l, i) => {
      const o = objetos[i], { linha } = l, desenha = !['vazia', 'erro', 'controle', 'conta'].includes(o.tipo);
      l.bola.classList.toggle('apagada', linha.oculta || !desenha); l.bola.disabled = !desenha;
      const nome = linha.oculta ? 'Mostrar no gráfico' : 'Esconder do gráfico'; l.bola.setAttribute('aria-label', nome); l.bola.title = nome;
      l.barra.hidden = o.tipo !== 'controle';
      if (o.tipo === 'controle') {
        if (o.valor < linha.min) linha.min = o.valor; if (o.valor > linha.max) linha.max = o.valor;
        const [a, , b] = l.barra.children as unknown as HTMLInputElement[]; if (document.activeElement !== a) a.value = num(linha.min); if (document.activeElement !== b) b.value = num(linha.max);
        l.faixa.min = String(linha.min); l.faixa.max = String(linha.max); l.faixa.step = contavel(o.nome) ? '1' : String(escala125((linha.max - linha.min) / 200)); l.faixa.value = String(o.valor); l.faixa.setAttribute('aria-label', o.nome); l.faixa.setAttribute('aria-valuetext', num(o.valor));
      }
      l.nota.className = `nota${o.tipo === 'erro' ? ' erro' : ''}`; l.nota.replaceChildren();
      if (o.tipo === 'erro') { l.nota.append(o.texto); const f = o.falta; if (f) l.nota.append(botao(`Criar ${f}`, () => { acrescentar(`${f} = 1`); }, 'cria')); }
      if (o.tipo === 'conta') l.nota.append(`= ${comExato(compilar(o.n)({ ...e }))}`);
      if (!tres && tresEixos(o)) l.nota.append('Isto precisa de três eixos.', botao('Levar ao 3D', () => { abrir(true, linha.t); tirar(l); }, 'cria'));
      if (tres && o.tipo === 'implicita' && o.op === '<') l.nota.append('No 3D só dá para desenhar igualdades.');
    });
    try { localStorage.setItem(CHAVE, JSON.stringify(linhas.map((l) => l.linha))); } catch { /* sem espaço: vale até fechar */ }
    escolher(escolhida);
  }
  function escolher(i: number, rola = false) {
    escolhida = i;
    linhas.forEach((l, k) => l.el.classList.toggle('escolhida', k === i));
    desenho.mostrar(linhas.map((l, k) => ({ o: objetos[k], cor: l.linha.cor, oculta: l.linha.oculta })), e, i);
    montarEstudo();
    if (rola) linhas[i].el.scrollIntoView({ block: 'nearest' });
  }

  // ---- estudo da linha escolhida
  function montarEstudo() {
    const o = objetos[escolhida] as Objeto | undefined, tipo = o?.tipo ?? '', quem = `${tipo}-${linhas[escolhida]?.linha.cor}`;
    // As curvas de encontro pesam: com um controle andando, só são refeitas quando ele para.
    if (quem === montado && tres) { espaco.semEncontros(); mexeu(); return; }
    if (quem !== montado) { montado = quem; construir(o); }
    recalcular();
  }
  const campoDe = (rotulo: string, k: keyof typeof est) => { const c = h('input'); c.value = est[k]; c.dataset.k = k; c.autocomplete = 'off'; c.setAttribute('autocapitalize', 'off'); c.oninput = () => { est[k] = c.value; recalcular(); }; return h('label', '', '', rotulo, c); };
  function dobra(nome: string, ...filhos: Node[]) { const d = h('details', '', '', h('summary', nome), ...filhos); d.open = abertos.has(nome); d.ontoggle = () => { if (d.open) abertos.add(nome); else abertos.delete(nome); recalcular(); }; return d; }
  let ultima: [string, N | null] = ['', null];
  /** A busca leva alguns milissegundos: só se refaz quando a função muda. */
  const achaPrimitiva = (n: N) => { const k = JSON.stringify([n, e]); if (k !== ultima[0]) ultima = [k, primitiva(n, 'x', e)]; return ultima[1]; };
  /** O toque no gráfico muda os números: os campos acompanham. */
  const porCampos = () => { for (const c of estudo.querySelectorAll<HTMLInputElement>('input')) if (c !== document.activeElement) c.value = est[c.dataset.k as keyof typeof est]; };
  const linhaDe = (dt: string, dd: string | Node) => [h('dt', dt), h('dd', '', '', dd)];
  const par = ([x, y]: [number, number]) => `(${mostrar(x)}; ${mostrar(y)})`;

  function construir(o?: Objeto) {
    estudo.replaceChildren();
    desenho.marcas = []; desenho.tangente = null; if (tres) espaco.semEncontros(); else { plano.traco = null; plano.area = null; }
    recalcular = () => {};
    if (!o || !(tres ? ['superficie', 'curva', 'vetor', 'malha', 'implicita', 'funcao', 'deitada'] : ['funcao', 'deitada', 'implicita', 'curva', 'vetor']).includes(o.tipo) || (!tres && tresEixos(o))) return;
    const titulo = h('h3'), resumo = h('dl'), i = () => escolhida;
    titulo.style.setProperty('--cor', linhas[escolhida].linha.cor);
    estudo.append(titulo, resumo);
    /** Interseções com as outras linhas visíveis, escritas e marcadas no gráfico. */
    const encontrosDaqui = (eu: Objeto): (HTMLElement)[] => {
      const r: HTMLElement[] = [];
      objetos.forEach((q, k) => {
        if (k === escolhida || linhas[k].linha.oculta || !['funcao', 'deitada', 'implicita', 'curva'].includes(q.tipo)) return;
        const p = encontros(eu, q, plano.tela, e), nome = linhas[k].linha.t.trim();
        if (p) for (const m of p) plano.marcas.push({ x: m[0], y: m[1], texto: `interseção ${par(m)}` });
        r.push(...linhaDe(`Encontros com ${nome}`, !p ? 'Entre duas curvas com t o app ainda não calcula.' : p.length ? p.slice(0, 12).map(par).join(', ') + (p.length > 12 ? ` e mais ${p.length - 12}` : '') : 'nenhum na parte visível'));
      });
      return r;
    };
    /** Curvas de encontro com as outras superfícies, desenhadas em branco. */
    const cortes = () => espaco.encontros(escolhida).flatMap(({ k, tamanho: t }) => linhaDe(`Encontro com ${linhas[k].linha.t.trim()}`, t === null ? 'Entre duas superfícies com u e v o app não calcula.' : t ? `curva em branco, com ${mostrar(t, 4)} de comprimento na parte visível` : 'não se cortam na parte visível'));
    if (tres && ['malha', 'implicita', 'funcao', 'deitada'].includes(o.tipo)) {
      recalcular = () => { titulo.textContent = linhas[escolhida].linha.t.trim(); const r = cortes(); resumo.replaceChildren(...(r.length ? r : linhaDe('Encontros', 'Escreva outra superfície para ver onde as duas se cortam.'))); };
    } else if (o.tipo === 'funcao') {
      const ponto = h('p'), integral = h('p'), limites = h('p'), tabela = h('div', '', 'rola');
      estudo.append(dobra('Valor num ponto e reta tangente', campoDe('x', 'x'), ponto), dobra('Limite', campoDe('x tende a', 'lim'), limites), dobra('Integral e área', h('div', '', 'campos', campoDe('De', 'a'), campoDe('Até', 'b')), integral), dobra('Tabela de valores', h('div', '', 'campos', campoDe('Começa em', 'de'), campoDe('Passo', 'passo')), tabela));
      recalcular = () => {
        const eu = objetos[escolhida]; if (eu?.tipo !== 'funcao') return;
        const f = funcaoDaLinha(eu, e), dn = derivada(eu.n, 'x'), d = dn && funcaoDaLinha(eu, e, dn), nome = eu.nome === 'y' ? 'y' : `${eu.nome}(x)`, linha = eu.nome === 'y' ? 'y′' : `${eu.nome}′(x)`, [x0, x1] = plano.tela;
        titulo.textContent = `${nome} = ${escrever(eu.n)}`;
        const rs = raizes(f, d, x0, x1), ex = d ? extremos(f, d, x0, x1) : [], marcas: Marca[] = [];
        for (const x of rs) marcas.push({ x, y: 0, texto: `raiz x = ${comExato(x)}` });
        for (const k of ex) marcas.push({ x: k.x, y: k.y, texto: `${k.tipo} ${par([k.x, k.y])}` });
        plano.marcas = marcas;
        const varios = (xs: string[], nada: string) => (xs.length ? xs.slice(0, 12).join(', ') + (xs.length > 12 ? ` e mais ${xs.length - 12}` : '') : nada), y0 = f(0);
        const deriv = h('span', dn ? `${linha} = ${escrever(dn)} ` : 'O app não sabe derivar esta função.');
        if (dn) deriv.append(botao('Desenhar', () => acrescentar(eu.nome === 'y' ? `y = ${escrever(dn)}${/\{.*$/.exec(linhas[i()].linha.t)?.[0] ?? ''}` : `y = ${eu.nome}'(x)`), 'cria'));
        const F = achaPrimitiva(eu.n), inte = h('span', F ? `${escrever(F)} + C ` : 'O app não achou uma fórmula. Muitas funções, como e^(x²), não têm; o valor entre dois pontos sai em Integral e área.');
        if (F) inte.append(botao('Desenhar', () => acrescentar(`y = ${escrever(F)}`), 'cria'));
        resumo.replaceChildren(...linhaDe('Derivada', deriv), ...linhaDe('Integral', inte), ...linhaDe('Raízes na parte visível', varios(rs.map(comExato), 'nenhuma')), ...linhaDe('Máximos e mínimos locais na parte visível', d ? varios(ex.map((k) => `${k.tipo} ${par([k.x, k.y])}`), 'nenhum') : 'precisa da derivada'), ...linhaDe('Corta o eixo y em', Number.isFinite(y0) ? comExato(y0) : 'não corta'), ...encontrosDaqui(eu));
        // ponto e tangente
        plano.traco = plano.tangente = null;
        const x = valorDe(est.x);
        porCampos();
        if (typeof x === 'string') ponto.textContent = x;
        else {
          const y = f(x), m = d ? d(x) : NaN;
          plano.traco = { i: escolhida, x };
          ponto.textContent = !Number.isFinite(y) ? `A função não existe em x = ${mostrar(x)}.` : `${nome.replace('(x)', `(${mostrar(x)})`)} = ${comExato(y)}. ${Number.isFinite(m) ? `A derivada ali vale ${comExato(m)}, e a reta tangente é y = ${escrever(maisReta(m, y - m * x))}.` : 'A derivada não existe ali.'}`;
          if (Number.isFinite(y) && Number.isFinite(m) && abertos.has('Valor num ponto e reta tangente')) plano.tangente = (k) => y + m * (k - x);
        }
        if (abertos.has('Limite')) {
          const t = est.lim.trim(), inf = /^([+\-−]?)\s*(?:inf\w*|∞)$/i.exec(t), a = inf ? (/[-−]/.test(inf[1]) ? -Infinity : Infinity) : valorDe(t);
          if (typeof a === 'string') limites.textContent = a;
          else {
            const lado = (s: 1 | -1) => limite(eu.n, 'x', a, s, e, f), diz = (l: Limite) => (l === 'oscila' ? 'a função oscila e o limite não existe' : l === 'fora' ? 'a função não existe desse lado' : l === 'indeciso' ? 'o app não conseguiu decidir' : `vai a ${l.exato || !l.valor || !Number.isFinite(l.valor) ? comExato(l.valor) : `cerca de ${comExato(l.valor)}`}`);
            const [p, q] = inf ? [lado(1), null] : [lado(-1), lado(1)], iguais = q && typeof p === 'object' && typeof q === 'object' && (p.valor === q.valor || Math.abs(p.valor - q.valor) < 1e-6 * (1 + Math.abs(p.valor)));
            limites.textContent = !q ? `Quando x vai a ${mostrar(a)}, ${diz(p)}.` : iguais ? `Dos dois lados de ${mostrar(a)}, ${diz(p)}.${Number.isFinite((p as { valor: number }).valor) && Number.isFinite(f(a)) && Math.abs(f(a) - (p as { valor: number }).valor) > 1e-6 * (1 + Math.abs(f(a))) ? ` A função ali vale ${comExato(f(a))}: há um salto no ponto.` : ''}` : `Pela esquerda, ${diz(p)}. Pela direita, ${diz(q)}.${typeof p === 'object' && typeof q === 'object' ? ' Como os lados são diferentes, o limite não existe.' : ''}`;
          }
        }
        // integral
        plano.area = null;
        if (abertos.has('Integral e área')) {
          const a = valorDe(est.a), b = valorDe(est.b);
          if (typeof a === 'string' || typeof b === 'string') integral.textContent = typeof a === 'string' ? a : (b as string);
          else {
            plano.area = { i: escolhida, a, b };
            try { const v = integrar(f, a, b), total = Math.abs(integrar((k) => Math.abs(f(k)), a, b)); integral.textContent = `A integral de ${mostrar(a)} a ${mostrar(b)} vale ${comExato(v)}. ${Math.abs(total - Math.abs(v)) > 1e-7 * total ? `A área entre a curva e o eixo x é ${comExato(total)}, porque a parte abaixo do eixo desconta na integral.` : ''}`; } catch (k) { if (!(k instanceof ErroCalculo)) throw k; integral.textContent = k.message; }
          }
        }
        if (abertos.has('Tabela de valores')) porTabela(tabela, ['x', nome, ...(d ? [linha] : [])], (v) => [v, f(v), ...(d ? [d(v)] : [])]);
        plano.redesenhar();
      };
    } else if (o.tipo === 'superficie') {
      const ponto = h('p'), dupla = h('p');
      estudo.append(dobra('Valor num ponto e plano tangente', h('div', '', 'campos', campoDe('x', 'x'), campoDe('y', 'y')), ponto), dobra('Integral dupla', h('div', '', 'campos', campoDe('x de', 'a'), campoDe('até', 'b')), h('div', '', 'campos', campoDe('y de', 'c'), campoDe('até', 'd')), dupla));
      recalcular = () => {
        const eu = objetos[escolhida]; if (eu?.tipo !== 'superficie') return;
        const k = { ...e }, conta = (n: N) => { const f = compilar(n); return (x: number, y: number) => { k.x = x; k.y = y; return f(k); }; }, f = conta(eu.n), dx = derivada(eu.n, 'x'), dy = derivada(eu.n, 'y');
        titulo.textContent = `${eu.nome === 'z' || eu.nome === 'y' ? 'z' : `${eu.nome}(x; y)`} = ${escrever(eu.n)}`;
        const cs = dx && dy ? criticos(eu.n, espaco.tela, e) : [];
        espaco.marcas = cs.map((c) => ({ ...c, texto: `${c.tipo} (${mostrar(c.x, 5)}; ${mostrar(c.y, 5)}; ${mostrar(c.z, 5)})` }));
        resumo.replaceChildren(...linhaDe('Derivada parcial em x', dx ? escrever(dx) : 'O app não sabe derivar esta função.'), ...linhaDe('Derivada parcial em y', dy ? escrever(dy) : 'O app não sabe derivar esta função.'), ...linhaDe('Pontos críticos na parte visível', cs.length ? cs.slice(0, 12).map((c) => `${c.tipo} (${mostrar(c.x)}; ${mostrar(c.y)}; ${mostrar(c.z)})`).join(', ') + (cs.length > 12 ? ` e mais ${cs.length - 12}` : '') : 'nenhum'), ...cortes());
        espaco.tangente = null;
        porCampos();
        const [x, y, a, b, c, d] = [est.x, est.y, est.a, est.b, est.c, est.d].map(valorDe), erro = [x, y].find((v) => typeof v === 'string');
        if (erro) ponto.textContent = erro as string;
        else if (typeof x === 'number' && typeof y === 'number') {
          const z = f(x, y), p = dx ? conta(dx)(x, y) : NaN, q = dy ? conta(dy)(x, y) : NaN, bom = Number.isFinite(p + q + z), r = (v: number) => lerUm(`(${Number(v.toPrecision(6))})`.replace(/e([+-]?\d+)/g, '*10^($1)'));
          ponto.textContent = !Number.isFinite(z) ? 'A função não existe neste ponto.' : `O valor ali é ${comExato(z)}. ${bom ? `O gradiente é (${mostrar(p)}; ${mostrar(q)}) e o plano tangente é z = ${escrever(mais(mais(vezes(r(p), letra('x')), vezes(r(q), letra('y'))), r(z - p * x - q * y)))}.` : 'O plano tangente não existe ali.'}`;
          if (bom && abertos.has('Valor num ponto e plano tangente')) { espaco.tangente = { f: (s, t) => z + p * (s - x) + q * (t - y), x, y }; espaco.marcas.push({ x, y, z, texto: `(${mostrar(x, 5)}; ${mostrar(y, 5)}; ${mostrar(z, 5)})` }); }
        }
        if (abertos.has('Integral dupla')) {
          const ruim = [a, b, c, d].find((v) => typeof v === 'string');
          if (ruim) dupla.textContent = ruim as string;
          else try { dupla.textContent = `A integral dupla no retângulo vale ${comExato(integralDupla(f, a as number, b as number, c as number, d as number))}.`; } catch (m) { if (!(m instanceof ErroCalculo)) throw m; dupla.textContent = m.message; }
        }
        espaco.redesenhar();
      };
    } else if (o.tipo === 'vetor') {
      recalcular = () => {
        const eu = objetos[escolhida]; if (eu?.tipo !== 'vetor') return;
        const val = (v: N[]) => v.map((n) => compilar(n)(e)), a = val(eu.xs), mod = (v: number[]) => Math.hypot(...v), t = (v: number[]) => `(${v.map((k) => mostrar(k)).join('; ')})`;
        titulo.textContent = `${eu.nome || 'vetor'} = ${t(a)}`;
        resumo.replaceChildren(...linhaDe('Módulo', comExato(mod(a))), ...objetos.flatMap((q, k) => {
          if (q.tipo !== 'vetor' || k === escolhida || q.xs.length !== eu.xs.length) return [];
          const b = val(q.xs), esc = a.reduce((s, v, i) => s + v * b[i], 0), ang = Math.acos(Math.min(1, Math.max(-1, esc / (mod(a) * mod(b))))), nome = q.nome || 'outro vetor';
          return [...linhaDe(`Produto escalar com ${nome}`, comExato(esc)), ...linhaDe(`Ângulo com ${nome}`, Number.isNaN(ang) ? 'não existe: um deles é nulo' : `${mostrar((ang * 180) / Math.PI)}°`), ...(a.length === 3 ? linhaDe(`Produto vetorial com ${nome}`, t([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]])) : linhaDe(`Determinante com ${nome}`, comExato(a[0] * b[1] - a[1] * b[0])))];
        }));
      };
    } else if (o.tipo === 'curva') {
      const tabela = h('div', '', 'rola');
      estudo.append(dobra('Tabela de valores', h('div', '', 'campos', campoDe('Começa em', 'de'), campoDe('Passo', 'passo')), tabela));
      recalcular = () => {
        const eu = objetos[escolhida]; if (eu?.tipo !== 'curva') return;
        const t = eu.letra, [a, b] = eu.t.map((n) => compilar(n)(e)), fs = eu.xs.map((n) => funcaoDe(n, t, e)), ds = eu.xs.map((n) => derivada(n, t));
        titulo.textContent = eu.xs.map((n, i) => `${'xyz'[i]} = ${escrever(n)}`).join(', ');
        if (!tres) plano.marcas = [];
        let comp = 'precisa da derivada';
        if (ds.every(Boolean)) { const v = ds.map((n) => funcaoDe(n!, t, e)); try { comp = comExato(Math.abs(integrar((k) => Math.hypot(...v.map((f) => f(k))), a, b))); } catch (k) { if (!(k instanceof ErroCalculo)) throw k; comp = 'não fecha num número neste intervalo'; } }
        const inclina = !ds.every(Boolean) ? [] : tres ? linhaDe('Vetor tangente', `(${ds.map((n) => escrever(n!)).join('; ')})`) : [...linhaDe('Inclinação dy/dx', escrever(sobre(derivar(eu.xs[1], t), derivar(eu.xs[0], t))))];
        resumo.replaceChildren(...linhaDe(`Intervalo de ${t}`, `de ${comExato(a)} a ${comExato(b)}`), ...linhaDe('Comprimento da curva', comp), ...inclina, ...(tres ? [] : encontrosDaqui(eu)));
        if (abertos.has('Tabela de valores')) porTabela(tabela, [t, ...['x', 'y', 'z'].slice(0, fs.length)], (v) => [v, ...fs.map((f) => f(v))]);
        desenho.redesenhar();
      };
    } else recalcular = () => {
      const eu = objetos[escolhida]; if (!eu || eu.tipo !== o.tipo) return;
      titulo.textContent = linhas[escolhida].linha.t.trim(); plano.marcas = [];
      const r = encontrosDaqui(eu);
      resumo.replaceChildren(...(r.length ? r : linhaDe('Encontros', 'Escreva outra linha para ver onde as duas se cruzam.')));
      plano.redesenhar();
    };
  }
  const tresEixos = (o: Objeto) => o.tipo === 'superficie' || o.tipo === 'malha' || (o.tipo === 'implicita' && o.tres) || ('xs' in o && o.xs.length === 3);
  function porTabela(onde: HTMLElement, titulos: string[], conta: (v: number) => number[]) {
    const de = valorDe(est.de), passo = valorDe(est.passo);
    if (typeof de === 'string' || typeof passo === 'string') { onde.textContent = typeof de === 'string' ? de : (passo as string); return; }
    onde.replaceChildren(h('table', '', '', h('tr', '', '', ...titulos.map((t) => h('th', t))), ...Array.from({ length: 11 }, (_, k) => h('tr', '', '', ...conta(Number((de + k * passo).toPrecision(12))).map((v) => h('td', mostrar(v)))))));
  }

  // ---- montagem da tela
  const teclas = h('div', '', 'teclas', ...TECLAS.map((t) => { const b = botao(t.replace('(', t.length > 1 ? '' : '('), () => { if (!foco) return; foco.setRangeText(t, foco.selectionStart ?? foco.value.length, foco.selectionEnd ?? foco.value.length, 'end'); foco.dispatchEvent(new Event('input')); }); b.onpointerdown = (ev) => ev.preventDefault(); b.onmousedown = (ev) => ev.preventDefault(); return b; }));
  const volta = botao('Desfazer', () => { if (desfazer) { const l = desfazer; desfazer = null; carregar(l); volta.hidden = true; } }); volta.hidden = true;
  const guardaAntes = () => { if (linhas.some((l) => l.linha.t.trim())) { desfazer = linhas.map((l) => ({ ...l.linha })); volta.hidden = false; } };
  const deVolta = botao('‹ Voltar à lição', () => {}, 'licao'); deVolta.hidden = true;
  const trocar = ({ linhas: novas, faixas = {}, caber }: Grafico, voltar?: () => void) => {
    deVolta.hidden = !voltar; deVolta.onclick = () => { deVolta.hidden = true; voltar!(); };
    guardaAntes(); nomeNovo.value = '';
    carregar(novas.map((t, i) => ({ t, cor: CORES[i % CORES.length], oculta: false, ...(([min, max]) => ({ min, max }))(faixas[t.split(' ')[0]] ?? [-5, 5]) }))); desenho.centralizar(); if (caber) requestAnimationFrame(() => requestAnimationFrame(() => desenho.ajustarAltura())); // só depois do primeiro desenho a altura é conhecida
    lista.parentElement!.scrollTop = 0;
  };
  // ---- gráficos guardados, em ordem do mais novo
  const GUARDADOS = `${CHAVE}-guardados`, nomeNovo = h('input'), meus = h('ul'), aviso = h('p');
  const lerMeus = (): { nome: string; linhas: unknown }[] => { try { const l = JSON.parse(localStorage.getItem(GUARDADOS) ?? '[]'); return Array.isArray(l) ? l.filter((g) => typeof g?.nome === 'string') : []; } catch { return []; } };
  const porMeus = (l: { nome: string; linhas: unknown }[]) => { try { localStorage.setItem(GUARDADOS, JSON.stringify(l)); aviso.textContent = ''; } catch { aviso.textContent = 'Não coube na memória do aparelho. Apague algum gráfico e tente de novo.'; } mostrarMeus(); };
  function mostrarMeus() {
    meus.replaceChildren(...lerMeus().map((g) => {
      const apaga = botao('Apagar', () => { if (apaga.textContent === 'Apagar') { apaga.textContent = 'Apagar mesmo?'; apaga.classList.add('perigo'); return; } porMeus(lerMeus().filter((k) => k.nome !== g.nome)); });
      return h('li', '', '', botao(g.nome, () => { const l = lerGuardado(JSON.stringify(g.linhas)); if (!l) { aviso.textContent = 'Este gráfico está com defeito e não abriu.'; return; } deVolta.hidden = true; guardaAntes(); carregar(l); nomeNovo.value = g.nome; desenho.centralizar(); lista.parentElement!.scrollTop = 0; }), apaga);
    }));
  }
  nomeNovo.maxLength = 60; nomeNovo.placeholder = 'Nome do gráfico'; nomeNovo.setAttribute('aria-label', 'Nome do gráfico');
  const guardar = botao('Guardar', () => {
    const cheias = linhas.filter((l) => l.linha.t.trim()).map((l) => l.linha), nome = nomeNovo.value.trim() || cheias[0]?.t.trim().slice(0, 60);
    if (!nome) { aviso.textContent = 'Escreva alguma linha antes de guardar.'; return; }
    const outros = lerMeus();
    // Guardar com um nome que já existe atualiza aquele gráfico, e pede um segundo toque.
    if (outros.some((g) => g.nome === nome) && guardar.textContent === 'Guardar') { guardar.textContent = 'Trocar o antigo?'; return; }
    guardar.textContent = 'Guardar'; nomeNovo.value = nome; porMeus([{ nome, linhas: cheias }, ...outros.filter((g) => g.nome !== nome)]);
  });
  nomeNovo.oninput = () => { guardar.textContent = 'Guardar'; };
  const caixaMeus = h('details', '', 'meus', h('summary', 'Meus gráficos'), h('div', '', 'campos', nomeNovo, guardar), aviso, meus); mostrarMeus();
  const exemplos = h('details', '', 'exemplos', h('summary', 'Exemplos por matéria'), ...prontos.map((g) => { const b = botao('', () => { trocar(g); exemplos.open = false; }); b.append(h('span', '', '', g.nome, h('small', g.materia))); return b; }));
  const ajuda = h('details', '', '', h('summary', 'O que dá para escrever'), h('dl', '', '', ...[
    ...(tres ? [['Superfície', 'z = x^2 − y^2 ou f(x; y) = sen(x y)'], ['Equação no espaço', 'x^2 + y^2 + z^2 = 9. Sem o z, como x^2 + y^2 = 9, vira um cilindro'], ['Superfície com dois parâmetros', '(cos(u) sen(v); sen(u) sen(v); cos(v)) {0 < u < 2π; 0 < v < π}'], ['Curva', '(cos(t); sen(t); t/3) {0 < t < 9}'], ['Ponto e vetor', 'A = (1; 2; 3) e v = vetor(1; 0; 2)']] : [
    ['Função', 'y = x^2 − 3 ou f(x) = 2sen(x)'], ['Só num intervalo', 'y = x^2 {0 < x < 2}'], ['Derivada', "y = f'(x)"], ['Equação', 'x^2 + y^2 = 9'], ['Região', 'y > x + 1'], ['Polar', 'r = 1 + cos(θ)'], ['Com parâmetro', '(3cos(t); 2sen(t)) {0 < t < 2π}'], ['Ponto e vetor', 'A = (1; 2) e v = vetor(3; 1)']]),
    ['Controle deslizante', 'a = 2'], ['Conta', 'raiz(2) + 5!'],
    ['Funções', 'sen, cos, tan, sec, cossec, cotg, arcsen, arccos, arctan, senh, cosh, tanh, ln, log (base 10), exp, raiz, raiz(3; x), abs, sinal, piso, teto, resto(a; b), max, min, se(x > 0; a; b), soma(k; 1; n; …)'], ['Ângulos', 'sempre em radianos'],
  ].flatMap(([a, b]) => linhaDe(a, b))));
  const painel = h('div', '', 'painel', deVolta, h('div', '', 'telas', ...['Plano 2D', 'Espaço 3D'].map((t, i) => { const b = botao(t, () => abrir(!!i)); b.setAttribute('aria-pressed', String(!!i === tres)); return b; })), lista, h('div', '', 'fim', volta, botao('Limpar', () => trocar({ linhas: [] }))), estudo, caixaMeus, exemplos, ajuda), divisor = h('div', '', 'divisor');
  const grafico = h('div', '', 'grafico', cv, ...(tres ? [capa] : []), h('div', '', 'zoom', botao('+', () => desenho.zoom(1.4), '', 'Aproximar'), botao('−', () => desenho.zoom(1 / 1.4), '', 'Afastar'), Object.assign(botao('', () => desenho.centralizar(), '', 'Voltar à origem'), { innerHTML: icone('M12 4v5M12 15v5M4 12h5M15 12h5M12 11v2M11 12h2') }), Object.assign(botao('', () => desenho.ajustarAltura(), '', 'Caber na altura'), { innerHTML: icone('M4 3h16M4 21h16M12 7v10M9 10l3-3 3 3M9 14l3 3 3-3') })));
  raiz.append(grafico, h('div', '', 'coluna', divisor, painel, teclas));

  // ---- divisor entre o gráfico e as linhas
  const deLado = () => getComputedStyle(raiz).flexDirection === 'row', chaveTela = () => `matematica-${deLado() ? 'lado' : 'pe'}`;
  const tamanho = (f?: number) => { const c = chaveTela(); if (f !== undefined) localStorage.setItem(c, String(Math.min(0.8, Math.max(0.2, f)))); const v = Number(localStorage.getItem(c)); divisor.classList.toggle('deLado', deLado()); raiz.style.setProperty('--grafico', v >= 0.2 && v <= 0.8 ? `${v * 100}%` : ''); };
  divisor.tabIndex = 0; divisor.setAttribute('role', 'separator'); divisor.setAttribute('aria-label', 'Tamanho do gráfico. Arraste para mudar.');
  divisor.onpointerdown = (ev) => { ev.preventDefault(); divisor.setPointerCapture(ev.pointerId); divisor.classList.add('puxando'); };
  divisor.onpointermove = (ev) => { if (!divisor.classList.contains('puxando')) return; const r = raiz.getBoundingClientRect(); tamanho(deLado() ? (ev.clientX - r.left) / r.width : (ev.clientY - r.top) / r.height); };
  divisor.onpointerup = divisor.onpointercancel = () => divisor.classList.remove('puxando');
  divisor.onkeydown = (ev) => { const p = { ArrowUp: -0.05, ArrowLeft: -0.05, ArrowDown: 0.05, ArrowRight: 0.05 }[ev.key]; if (p) { ev.preventDefault(); tamanho((deLado() ? grafico.offsetWidth / raiz.offsetWidth : grafico.offsetHeight / raiz.offsetHeight) + p); } };
  new ResizeObserver(() => { if (raiz.offsetParent) tamanho(); }).observe(raiz);

  carregar(lerGuardado(localStorage.getItem(CHAVE)) ?? (tres ? ['f(x; y) = a cos(x) sen(y)', 'a = 1'] : ['f(x) = x^3/3 - a x', 'a = 2', 'y = x/2 + 1']).map((t, i) => ({ t, cor: CORES[i], oculta: false, min: -5, max: 5 })));
  return { el: raiz, acrescentar, pronto: trocar };
}
/** m x + b na forma de se ler. */
function maisReta(m: number, b: number): N {
  const r = (v: number) => Number(v.toPrecision(6));
  return lerUm(`${r(m)}x + (${r(b)})`.replace(/e([+-]?\d+)/g, '*10^($1)'));
}
