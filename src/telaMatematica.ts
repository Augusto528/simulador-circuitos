// Área de matemática: linhas escritas pela pessoa, controles deslizantes, gráfico e estudo da linha escolhida.
import { comExato, compilar, controles, derivada, derivar, encontros, ErroCalculo, escrever, extremos, funcaoDaLinha, funcaoDe, integrar, interpretar, lerUm, mostrar, raizes, sobre, type Letras, type N, type Objeto } from './calculo.ts';
import { CORES, escala125 } from './grafico.ts';
import { Plano, type Marca } from './plano.ts';
import { h } from './telaAnalise.ts';

interface Linha { t: string; cor: string; oculta: boolean; min: number; max: number }
interface Vista { linha: Linha; el: HTMLElement; campo: HTMLInputElement; bola: HTMLButtonElement; nota: HTMLElement; barra: HTMLElement; faixa: HTMLInputElement }
const CHAVE = 'matematica', MAX = 40;
const TECLAS = ['x', 'y', '=', '(', ')', '^', '√', 'π', '|', ';', 'sen(', 'cos(', 'tan(', 'ln(', 'e^', 'θ', 't', '<', '>', '{', '}', "'"];

/** Exemplos por matéria: cada um troca as linhas por estas. */
export const GRAFICOS: { materia: string; nome: string; linhas: string[]; faixas?: Record<string, [number, number]> }[] = [
  { materia: 'Cálculo I', nome: 'Função, derivada e segunda derivada', linhas: ['f(x) = x^3 - 3x', "y = f'(x)", "y = f''(x)"] },
  { materia: 'Cálculo I', nome: 'Reta secante virando tangente', linhas: ['f(x) = x^2 / 2', 'a = 1', 'h = 2', 'y = f(a) + (f(a + h) - f(a))/h (x - a)', 'P = (a; f(a))', 'Q = (a + h; f(a + h))'], faixas: { h: [0.01, 3] } },
  { materia: 'Cálculo I', nome: 'Amplitude, frequência e fase do seno', linhas: ['A = 2', 'w = 1', 'p = 0', 'y = A sen(w x + p)'] },
  { materia: 'Cálculo I', nome: 'Soma de Taylor da exponencial', linhas: ['n = 3', 'y = e^x', 'y = soma(k; 0; n; x^k/k!)'], faixas: { n: [0, 12] } },
  { materia: 'Cálculo II', nome: 'Curva em coordenadas polares', linhas: ['a = 2', 'r = a(1 + cos(θ))'] },
  { materia: 'Cálculo II', nome: 'Curva de Lissajous', linhas: ['m = 3', 'n = 2', '(4 sen(m t); 4 sen(n t))'], faixas: { m: [1, 9], n: [1, 9] } },
  { materia: 'Sinais', nome: 'Série de Fourier da onda quadrada', linhas: ['n = 3', 'y = 4/π soma(k; 1; n; sen((2k - 1) x)/(2k - 1))', 'y = sinal(sen(x))'], faixas: { n: [1, 25] } },
  { materia: 'Álgebra Linear', nome: 'Vetores e combinação linear', linhas: ['a = 1', 'b = 2', 'u = vetor(2; 1)', 'v = vetor(-1; 1)', 'w = vetor(2a - b; a + b)'] },
  { materia: 'Álgebra Linear', nome: 'Sistema de duas equações', linhas: ['2x + y = 5', 'x - 3y = -1'] },
  { materia: 'Geometria Analítica', nome: 'Elipse e reta', linhas: ['x^2/16 + y^2/9 = 1', 'y = x/2 + 1'] },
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

export function ligarMatematica(raiz: HTMLElement) {
  let linhas: Vista[] = [], objetos: Objeto[] = [], e: Letras = {}, escolhida = -1, desfazer: Linha[] | null = null, espera = 0, foco: HTMLInputElement | null = null;
  const est = { x: '1', a: '0', b: '1', de: '-5', passo: '1' }, abertos = new Set<string>();
  let recalcular = () => {}, montado = '';
  const lista = h('ul', '', 'linhas'), estudo = h('div', '', 'estudo'), cv = h('canvas');
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Gráfico das linhas escritas. Arraste para mover, use dois dedos para aproximar.');
  const plano = new Plano(cv, (i, x) => { if (i >= 0) est.x = num(x); escolher(i, i >= 0); }, () => { clearTimeout(espera); espera = window.setTimeout(() => recalcular(), 120); });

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
      if (tresEixos(o)) l.nota.append('Este precisa de três eixos. O gráfico 3D chega na próxima versão.');
    });
    try { localStorage.setItem(CHAVE, JSON.stringify(linhas.map((l) => l.linha))); } catch { /* sem espaço: vale até fechar */ }
    escolher(escolhida);
  }
  function escolher(i: number, rola = false) {
    escolhida = i;
    linhas.forEach((l, k) => l.el.classList.toggle('escolhida', k === i));
    plano.mostrar(linhas.map((l, k) => ({ o: objetos[k], cor: l.linha.cor, oculta: l.linha.oculta })), e, i);
    montarEstudo();
    if (rola) linhas[i].el.scrollIntoView({ block: 'nearest' });
  }

  // ---- estudo da linha escolhida
  function montarEstudo() {
    const o = objetos[escolhida] as Objeto | undefined, tipo = o?.tipo ?? '', quem = `${tipo}-${linhas[escolhida]?.linha.cor}`;
    if (quem !== montado) { montado = quem; construir(o); }
    recalcular();
  }
  const campoDe = (rotulo: string, k: keyof typeof est) => { const c = h('input'); c.value = est[k]; c.dataset.k = k; c.autocomplete = 'off'; c.setAttribute('autocapitalize', 'off'); c.oninput = () => { est[k] = c.value; recalcular(); }; return h('label', '', '', rotulo, c); };
  function dobra(nome: string, ...filhos: Node[]) { const d = h('details', '', '', h('summary', nome), ...filhos); d.open = abertos.has(nome); d.ontoggle = () => { if (d.open) abertos.add(nome); else abertos.delete(nome); recalcular(); }; return d; }
  const linhaDe = (dt: string, dd: string | Node) => [h('dt', dt), h('dd', '', '', dd)];
  const par = ([x, y]: [number, number]) => `(${mostrar(x)}; ${mostrar(y)})`;

  function construir(o?: Objeto) {
    estudo.replaceChildren();
    plano.marcas = []; plano.traco = null; plano.tangente = null; plano.area = null;
    recalcular = () => {};
    if (!o || !['funcao', 'deitada', 'implicita', 'curva'].includes(o.tipo) || tresEixos(o)) return;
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
    if (o.tipo === 'funcao') {
      const ponto = h('p'), integral = h('p'), tabela = h('div', '', 'rola');
      estudo.append(dobra('Valor num ponto e reta tangente', campoDe('x', 'x'), ponto), dobra('Integral e área', h('div', '', 'campos', campoDe('De', 'a'), campoDe('Até', 'b')), integral), dobra('Tabela de valores', h('div', '', 'campos', campoDe('Começa em', 'de'), campoDe('Passo', 'passo')), tabela));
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
        resumo.replaceChildren(...linhaDe('Derivada', deriv), ...linhaDe('Raízes na parte visível', varios(rs.map(comExato), 'nenhuma')), ...linhaDe('Máximos e mínimos locais na parte visível', d ? varios(ex.map((k) => `${k.tipo} ${par([k.x, k.y])}`), 'nenhum') : 'precisa da derivada'), ...linhaDe('Corta o eixo y em', Number.isFinite(y0) ? comExato(y0) : 'não corta'), ...encontrosDaqui(eu));
        // ponto e tangente
        plano.traco = plano.tangente = null;
        const x = valorDe(est.x);
        for (const c of estudo.querySelectorAll<HTMLInputElement>('input')) if (c !== document.activeElement) c.value = est[c.dataset.k as keyof typeof est];
        if (typeof x === 'string') ponto.textContent = x;
        else {
          const y = f(x), m = d ? d(x) : NaN;
          plano.traco = { i: escolhida, x };
          ponto.textContent = !Number.isFinite(y) ? `A função não existe em x = ${mostrar(x)}.` : `${nome.replace('(x)', `(${mostrar(x)})`)} = ${comExato(y)}. ${Number.isFinite(m) ? `A derivada ali vale ${comExato(m)}, e a reta tangente é y = ${escrever(maisReta(m, y - m * x))}.` : 'A derivada não existe ali.'}`;
          if (Number.isFinite(y) && Number.isFinite(m) && abertos.has('Valor num ponto e reta tangente')) plano.tangente = (k) => y + m * (k - x);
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
    } else if (o.tipo === 'curva') {
      const tabela = h('div', '', 'rola');
      estudo.append(dobra('Tabela de valores', h('div', '', 'campos', campoDe('Começa em', 'de'), campoDe('Passo', 'passo')), tabela));
      recalcular = () => {
        const eu = objetos[escolhida]; if (eu?.tipo !== 'curva') return;
        const t = eu.letra, [a, b] = eu.t.map((n) => compilar(n)(e)), fs = eu.xs.map((n) => funcaoDe(n, t, e)), ds = eu.xs.map((n) => derivada(n, t));
        titulo.textContent = `x = ${escrever(eu.xs[0])}, y = ${escrever(eu.xs[1])}`;
        plano.marcas = [];
        let comp = 'precisa da derivada';
        if (ds.every(Boolean)) { const v = ds.map((n) => funcaoDe(n!, t, e)); try { comp = comExato(Math.abs(integrar((k) => Math.hypot(...v.map((f) => f(k))), a, b))); } catch (k) { if (!(k instanceof ErroCalculo)) throw k; comp = 'não fecha num número neste intervalo'; } }
        const inclina = ds.every(Boolean) ? [...linhaDe('Inclinação dy/dx', escrever(sobre(derivar(eu.xs[1], t), derivar(eu.xs[0], t))))] : [];
        resumo.replaceChildren(...linhaDe(`Intervalo de ${t}`, `de ${comExato(a)} a ${comExato(b)}`), ...linhaDe('Comprimento da curva', comp), ...inclina, ...encontrosDaqui(eu));
        if (abertos.has('Tabela de valores')) porTabela(tabela, [t, 'x', 'y'], (v) => [v, ...fs.map((f) => f(v))]);
        plano.redesenhar();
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
  const trocar = (novas: string[], faixas: Record<string, [number, number]> = {}) => {
    if (linhas.some((l) => l.linha.t.trim())) { desfazer = linhas.map((l) => ({ ...l.linha })); volta.hidden = false; }
    carregar(novas.map((t, i) => ({ t, cor: CORES[i % CORES.length], oculta: false, ...(([min, max]) => ({ min, max }))(faixas[t.split(' ')[0]] ?? [-5, 5]) }))); plano.centralizar();
    lista.parentElement!.scrollTop = 0;
  };
  const exemplos = h('details', '', 'exemplos', h('summary', 'Exemplos por matéria'), ...GRAFICOS.map((g) => { const b = botao('', () => { trocar(g.linhas, g.faixas); exemplos.open = false; }); b.append(h('span', '', '', g.nome, h('small', g.materia))); return b; }));
  const ajuda = h('details', '', '', h('summary', 'O que dá para escrever'), h('dl', '', '', ...[
    ['Função', 'y = x^2 − 3 ou f(x) = 2sen(x)'], ['Só num intervalo', 'y = x^2 {0 < x < 2}'], ['Derivada', "y = f'(x)"], ['Equação', 'x^2 + y^2 = 9'], ['Região', 'y > x + 1'], ['Polar', 'r = 1 + cos(θ)'], ['Com parâmetro', '(3cos(t); 2sen(t)) {0 < t < 2π}'], ['Ponto e vetor', 'A = (1; 2) e v = vetor(3; 1)'], ['Controle deslizante', 'a = 2'], ['Conta', 'raiz(2) + 5!'],
    ['Funções', 'sen, cos, tan, sec, cossec, cotg, arcsen, arccos, arctan, senh, cosh, tanh, ln, log (base 10), exp, raiz, raiz(3; x), abs, sinal, piso, teto, resto(a; b), max, min, se(x > 0; a; b), soma(k; 1; n; …)'], ['Ângulos', 'sempre em radianos'],
  ].flatMap(([a, b]) => linhaDe(a, b))));
  const painel = h('div', '', 'painel', lista, h('div', '', 'fim', volta, botao('Limpar', () => trocar([]))), estudo, exemplos, ajuda), divisor = h('div', '', 'divisor');
  const grafico = h('div', '', 'grafico', cv, h('div', '', 'zoom', botao('+', () => plano.zoom(1.4), '', 'Aproximar'), botao('−', () => plano.zoom(1 / 1.4), '', 'Afastar'), Object.assign(botao('', () => plano.centralizar(), '', 'Voltar à origem'), { innerHTML: icone('M12 4v5M12 15v5M4 12h5M15 12h5M12 11v2M11 12h2') }), Object.assign(botao('', () => plano.ajustarAltura(), '', 'Caber na altura'), { innerHTML: icone('M4 3h16M4 21h16M12 7v10M9 10l3-3 3 3M9 14l3 3 3-3') })));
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

  carregar(lerGuardado(localStorage.getItem(CHAVE)) ?? ['f(x) = x^3/3 - a x', 'a = 2', 'y = x/2 + 1'].map((t, i) => ({ t, cor: CORES[i], oculta: false, min: -5, max: 5 })));
}
/** m x + b na forma de se ler. */
function maisReta(m: number, b: number): N {
  const r = (v: number) => Number(v.toPrecision(6));
  return lerUm(`${r(m)}x + (${r(b)})`.replace(/e([+-]?\d+)/g, '*10^($1)'));
}
