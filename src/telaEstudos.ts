// Área de estudos: disciplinas do PPC, lições, exemplo que abre no simulador e exercícios.
import { lerLocal } from './ajustes.ts';
import { corrigir, escrever } from './corrigir.ts';
import { EMENTAS } from './ementas.ts';
import { CORES_CANAL } from './grafico.ts';
import * as guardar from './guardar.ts';
import { cena, type AcoesInicio } from './inicio.ts';
import { GRAFICO_DA_LICAO } from './licoesGrafico.ts';
import { abrirGrafico } from './telaMatematica.ts';
import { calcular, FERRAMENTAS, type Ferramenta, type Valores } from './ferramentas.ts';
import { ENERGIA } from './ferramentasEnergia.ts';
import { INSTALACOES } from './ferramentasInstalacoes.ts';
import { ONDAS } from './ferramentasOndas.ts';
import { SINAL } from './ferramentasSinal.ts';
import { telaFerramenta } from './telaFerramenta.ts';
import { LICOES, type Licao } from './licoes.ts';
import { TREINOS } from './licoesNiveis.ts';
import { NIVEIS, type Nivel, type Treino } from './licoesTreino.ts';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, classe = '', ...filhos: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  e.append(...filhos);
  return e;
}
const botao = (texto: string, f: () => void, classe = '') => { const b = h('button', classe, texto); b.type = 'button'; b.onclick = f; return b; };
const rico = (tag: 'p' | 'div', texto: string, classe = '') => { const e = h(tag, classe); e.innerHTML = escrever(texto); return e; };

const lidos = lerLocal('exercicios'), feitos = new Set<string>(Array.isArray(lidos) ? lidos : []);
const chaves = (cod: string, l: Licao) => l.exercicios.map((_, i) => `${cod}/${l.id}/${i}`);
const chavesNivel = (cod: string, nv: Nivel) => TREINOS[cod][nv].map((_, i) => `${cod}/nivel-${nv}/${i}`);
const daDisciplina = (cod: string) => [...LICOES[cod].flatMap((l) => chaves(cod, l)), ...NIVEIS.flatMap(([nv]) => chavesNivel(cod, nv))];
/** Barra de progresso com o texto embaixo. */
function conta(c: string[]) {
  const n = c.filter((k) => feitos.has(k)).length, barra = h('i', 'barra');
  barra.style.setProperty('--feito', `${(100 * n) / c.length}%`);
  return h('small', n === c.length ? 'andamento completo' : 'andamento', barra, `${n} de ${c.length} exercícios`);
}
/** Cor do assunto, a mesma dos canais do osciloscópio. */
const CANAL: Record<string, string> = {
  ...Object.fromEntries(['23', '24', '29', '34', '40', '43', '49'].map((c) => [c, 'circuitos'])), 35: 'digital', 42: 'digital',
  ...Object.fromEntries(['46', '50', '55', '60', '61', '62', '65', '67'].map((c) => [c, 'energia'])),
};
const AREA: Record<string, string> = { INF: 'digital', FIS: 'energia', QUI: 'energia', EPR: 'circuitos', HID: 'digital' };
const assunto = (cod: string) => (cod.startsWith('ELE') ? CANAL[cod.slice(-2)] : AREA[cod.slice(0, 3)]) ?? 'sinais';

let acoes: AcoesInicio;
let volta: (() => void) | null = null;
let rolagem = 0;
let refazer = () => {};

export function ligarEstudos(a: AcoesInicio) {
  acoes = a;
  document.querySelectorAll<HTMLButtonElement>('#partes button').forEach((b) => { b.onclick = () => { rolagem = 0; doGrafico = null; localStorage.setItem('parte', b.dataset.parte!); if (b.dataset.parte === 'estudos') disciplinas(); abrirParte(); }; });
  disciplinas();
}
/** Mostra a parte em que a pessoa estava; quem abriu um exemplo volta à mesma lição. */
export function abrirParte() {
  const parte = localStorage.getItem('parte') ?? 'bancada';
  $('#inicio').dataset.parte = parte;
  document.querySelectorAll<HTMLButtonElement>('#partes button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.parte === parte)));
  refazer(); // depois de abrir a prática, o botão passa a ser o de continuar
  $('#inicio').scrollTop = parte === 'estudos' ? rolagem : 0;
}
/** Um passo para trás dentro dos estudos; falso se já está na lista. */
export function voltarLicao(): boolean {
  if ($('#inicio').dataset.parte === 'matematica' && doGrafico) { doGrafico(); return true; }
  if ($('#inicio').dataset.parte !== 'estudos' || !volta) return false;
  volta();
  return true;
}
function trocar(anterior: (() => void) | null, ...filhos: Node[]) {
  volta = anterior; refazer = () => {};
  $('#estudos').replaceChildren(...filhos);
  $('#inicio').scrollTop = rolagem = 0;
}

function disciplinas() {
  const com = EMENTAS.filter((e) => LICOES[e.codigo]), sem = EMENTAS.filter((e) => !LICOES[e.codigo]);
  const vista = localStorage.getItem('estudo') ?? 'trilha';
  const todos = com.flatMap((e) => daDisciplina(e.codigo)), certos = todos.filter((k) => feitos.has(k)).length;
  const [cod, n] = (localStorage.getItem('ultimaLicao') ?? 'ELE15924/0').split('/'), ultima = LICOES[cod]?.[+n];
  const seguir = botao('', () => licao(cod, +n), 'seguir');
  if (ultima) seguir.append(h('small', '', localStorage.getItem('ultimaLicao') ? 'Continue de onde parou' : 'Comece pela primeira lição'), h('b', '', ultima.titulo), h('small', '', com.find((e) => e.codigo === cod)!.nome));
  const vistas = h('div', 'vistas', ...([['trilha', 'Trilha do curso'], ['contas', 'Calculadoras']] as const).map(([id, nome]) => {
    const b = botao(nome, () => { localStorage.setItem('estudo', id); disciplinas(); }); b.setAttribute('aria-pressed', String(vista === id)); return b;
  }));
  // O número grande é o da disciplina em que a pessoa está; o total do curso assusta quem começa.
  const daqui = LICOES[cod] ? daDisciplina(cod) : [], nome = com.find((e) => e.codigo === cod)?.nome ?? '', placar = h('div', '', h('p', 'placar', h('b', '', String(daqui.filter((k) => feitos.has(k)).length)), ` de ${daqui.length} exercícios certos em ${nome}`), h('p', 'total', `No curso todo: ${certos} de ${todos.length}, em ${com.length} disciplinas.`));
  trocar(null, h('div', 'manta', h('div', 'abertura', h('div', '', placar, vistas), ...(ultima ? [seguir] : []))),
    ...(vista === 'contas' ? calculadoras() : [trilha(com), ...(sem.length ? [h('h2', '', 'Sem lições no app')] : []),
      ...sem.map((e) => h('details', 'ler', h('summary', '', `${e.nome} (${e.periodo}º período)`), h('p', 'suave', e.ementa)))]));
}

function trilha(com: typeof EMENTAS) {
  return h('div', 'trilha', ...[...new Set(com.map((e) => e.periodo))].map((p) => h('section', 'periodo', h('h2', '', `${p}º`, h('small', '', 'período')),
    h('div', 'fileira', ...com.filter((e) => e.periodo === p).map((e) => {
      const ls = LICOES[e.codigo], b = botao('', () => disciplina(e.codigo), 'cartao disciplina');
      b.dataset.assunto = assunto(e.codigo);
      b.append(h('b', '', e.nome), h('small', '', `${ls.length} lições`), conta(daDisciplina(e.codigo)));
      return b;
    })))));
}

const CONTAS: [string, string, Ferramenta[]][] = [['Máquinas e sistemas de potência', 'energia', ENERGIA], ['Instalações e conta de energia', 'energia', INSTALACOES], ['Campos, ondas e linhas', 'sinais', ONDAS], ['Comunicações', 'sinais', SINAL]];
const calculadoras = () => CONTAS.flatMap(([titulo, cor, fs]) => [h('h2', '', titulo), h('div', 'grade contas', ...fs.map((f) => {
  const b = botao('', () => ferramenta(f.id), 'cartao disciplina'); b.dataset.assunto = cor; b.append(h('b', '', f.nome), h('small', '', f.sobre)); return b;
}))]);

function ferramenta(id: string) {
  const f = FERRAMENTAS.find((k) => k.id === id)!, caixa = h('div', 'ferramenta');
  trocar(disciplinas, botao('‹ Calculadoras', disciplinas, 'volta'), h('h2', '', f.nome), h('p', 'suave', f.sobre), caixa);
  telaFerramenta(caixa, f);
}

function disciplina(cod: string) {
  const e = EMENTAS.find((k) => k.codigo === cod)!, ls = LICOES[cod];
  const grade = h('div', 'grade', ...ls.map((l, i) => { const b = botao('', () => licao(cod, i), 'cartao'); b.append('projeto' in l.pratica ? cena(l.pratica.projeto()) : figura(l.pratica.ferramenta, l.pratica.v), h('span', 'legenda', h('b', '', `${i + 1}. ${l.titulo}`), conta(chaves(cod, l)))); return b; }));
  const niveis = h('div', 'grade niveis', ...NIVEIS.map(([nv, nome, sobre]) => { const b = botao('', () => nivel(cod, nv), 'cartao disciplina'); b.dataset.nivel = nv; b.append(h('b', '', nome), h('small', '', sobre), conta(chavesNivel(cod, nv))); return b; }));
  trocar(disciplinas, botao('‹ Disciplinas', disciplinas, 'volta'), h('h2', '', e.nome), h('details', 'ler', h('summary', '', 'Ementa no PPC'), h('p', 'suave', e.ementa)), h('h3', '', 'Exercícios por nível'), niveis, h('h3', '', 'Lições'), grade);
}

/** Os exercícios de um nível. Volta do simulador na mesma altura da página, com os botões de prática refeitos. */
function nivel(cod: string, nv: Nivel) {
  const nome = EMENTAS.find((k) => k.codigo === cod)!.nome, i = NIVEIS.findIndex(([k]) => k === nv), [, titulo, sobre] = NIVEIS[i], deVolta = () => disciplina(cod), ks = chavesNivel(cod, nv);
  const passar = h('div', 'passar ler');
  if (i) passar.append(botao(`‹ ${NIVEIS[i - 1][1]}`, () => nivel(cod, NIVEIS[i - 1][0])));
  if (i < NIVEIS.length - 1) passar.append(botao(`${NIVEIS[i + 1][1]} ›`, () => nivel(cod, NIVEIS[i + 1][0])));
  const praticas: (() => void)[] = [];
  trocar(deVolta, botao(`‹ ${nome}`, deVolta, 'volta'), h('h2', '', `${nome}: ${titulo.toLowerCase()}`), h('p', 'suave', `${sobre}.`),
    h('div', 'ler', ...TREINOS[cod][nv].map((e, k) => {
      const caixa = exercicio(e, ks[k], k + 1), p = e.pratica;
      if (p && 'projeto' in p) { const l = { titulo: `${nome}, ${titulo.toLowerCase()} ${k + 1}`, pratica: p }; let atual = pratica(l); caixa.append(atual); praticas.push(() => { const nova = pratica(l); atual.replaceWith(nova); atual = nova; }); }
      else if (p) { // a calculadora só é montada quando alguém a abre
        const d = h('details', '', h('summary', '', 'Conferir na calculadora'));
        d.addEventListener('toggle', () => { const c = h('div', 'ferramenta'); d.append(h('p', '', p.texto), c); telaFerramenta(c, FERRAMENTAS.find((f) => f.id === p.ferramenta)!, p.v); }, { once: true });
        caixa.append(d);
      }
      return caixa;
    })), passar);
  refazer = () => praticas.forEach((f) => f());
}

/** Figura das lições que usam uma calculadora: o próprio resultado dela, em miniatura. */
function figura(id: string, v?: Valores) {
  const s = calcular(id, v), g = s.graficos?.[0], e = h('span', 'cena');
  if (s.desenho) { e.innerHTML = s.desenho; return e; }
  if (!g) { const t = s.tabelas?.at(-1), [nome, valor] = s.numeros?.[0] ?? [t!.titulo, t!.linhas[0].find((x) => x.length > 2)!]; e.classList.add('numero'); e.append(h('span', '', h('b', '', valor), nome)); return e; }
  const pts = g.series.flatMap((k) => k.pts).filter((p) => Number.isFinite(p[1])), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), lx = Math.max(...xs) - x0 || 1, y0 = Math.min(0, ...ys), ly = Math.max(0, ...ys) - y0 || 1;
  e.classList.add('curva');
  e.innerHTML = `<svg viewBox="0 0 250 154" preserveAspectRatio="none" aria-hidden="true">${g.series.slice(0, 4).map((k, i) => `<polyline style="stroke:${CORES_CANAL[i]}" points="${k.pts.filter((p) => Number.isFinite(p[1])).map(([x, y]) => `${(((x - x0) / lx) * 250).toFixed(1)},${(138 - ((y - y0) / ly) * 122).toFixed(1)}`).join(' ')}"/>`).join('')}</svg>`;
  return e;
}

function licao(cod: string, i: number) {
  localStorage.setItem('ultimaLicao', `${cod}/${i}`);
  const ls = LICOES[cod], l = ls[i], nome = EMENTAS.find((k) => k.codigo === cod)!.nome, deVolta = () => disciplina(cod);
  const calc = 'ferramenta' in l.pratica ? l.pratica : null;
  let caixa = calc ? h('div', 'ferramenta') : pratica(l);
  const passar = h('div', 'passar ler');
  if (i) passar.append(botao(`‹ ${ls[i - 1].titulo}`, () => licao(cod, i - 1)));
  if (i < ls.length - 1) passar.append(botao(`${ls[i + 1].titulo} ›`, () => licao(cod, i + 1)));
  trocar(deVolta, botao(`‹ ${nome}`, deVolta, 'volta'), h('h2', '', l.titulo),
    h('div', 'licao', h('div', 'teoria', ...l.teoria.map((t) => (t.startsWith('= ') ? rico('div', t.slice(2), 'conta') : rico('p', t)))), h('aside', '', h('h3', '', 'Na prática'), caixa, ...noGrafico(`${cod}/${l.id}`)), h('div', 'treino', h('h3', '', 'Exercícios'), ...l.exercicios.map((e, k) => exercicio(e, chaves(cod, l)[k], k + 1)))), passar);
  if (calc) { telaFerramenta(caixa, FERRAMENTAS.find((f) => f.id === calc.ferramenta)!, calc.v); caixa.before(h('p', '', calc.texto)); return; }
  refazer = () => { const nova = pratica(l); caixa.replaceWith(nova); caixa = nova; };
}

let doGrafico: (() => void) | null = null;
/** Convite para ver o assunto da lição na área Matemática. */
function noGrafico(chave: string): Node[] {
  const g = GRAFICO_DA_LICAO[chave]; if (!g) return [];
  const ir = (parte: string) => { localStorage.setItem('parte', parte); abrirParte(); };
  return [h('p', '', g.texto), botao('Ver no gráfico', () => { rolagem = $('#inicio').scrollTop; doGrafico = () => { doGrafico = null; ir('estudos'); }; ir('matematica'); abrirGrafico(g, doGrafico); }, 'principal')];
}

function pratica(l: Pick<Licao, 'titulo' | 'pratica'>) {
  if (!('projeto' in l.pratica)) throw new Error('prática sem circuito');
  const pr = l.pratica, p = pr.projeto(), nome = `Lição: ${l.titulo}`, lado = h('div', '', h('p', '', pr.texto));
  const criar = () => { rolagem = $('#inicio').scrollTop; void acoes.tentar(() => acoes.criar({ ...pr.projeto(), nome })); };
  const abrir = botao('Abrir no simulador', criar, 'principal'), acao = h('div', 'linha', abrir);
  lado.append(acao);
  // Quem já mexeu nesta prática continua de onde parou, em vez de juntar cópias.
  void guardar.listar().then((its) => {
    const meu = its.find((k) => k.nome === nome);
    if (!meu) return;
    abrir.textContent = 'Continuar no simulador';
    abrir.onclick = () => { rolagem = $('#inicio').scrollTop; void acoes.tentar(() => acoes.abrir(meu.id)); };
    acao.append(botao('Começar de novo', criar));
  }).catch(() => {}); // sem a lista, o botão só cria uma cópia nova
  return h('div', 'pratica', cena(p), lado);
}

function exercicio(e: Treino, chave: string, n: number) {
  const campo = h('input'), saida = h('output'), form = h('form', '', campo, 'unidade' in e ? e.unidade : '', h('button', '', 'Conferir')), feito = h('b', '', feitos.has(chave) ? ' ✓' : '');
  campo.placeholder = 'logica' in e ? "A'B + C" : '4,7k'; campo.autocapitalize = 'off'; campo.autocomplete = 'off'; campo.spellcheck = false; campo.setAttribute('aria-label', `Resposta do exercício ${n}`);
  const enunciado = rico('p', `${n}. ${e.pergunta}`), resolucao = rico('p', e.resolucao), ver = h('details', '', h('summary', '', 'Ver a resolução'), resolucao);
  enunciado.append(feito);
  form.append(saida);
  form.onsubmit = (x) => {
    x.preventDefault();
    const r = corrigir(e, campo.value);
    saida.textContent = r.dica; saida.dataset.certo = String(r.certo);
    if (r.certo) { feitos.add(chave); localStorage.setItem('exercicios', JSON.stringify([...feitos])); feito.textContent = ' ✓'; campo.blur(); }
  };
  const caixa = h('div', 'exercicio', enunciado, form, ver);
  if (e.outra) caixa.append(h('details', '', h('summary', '', 'Outro caminho'), rico('p', e.outra)));
  return caixa;
}
