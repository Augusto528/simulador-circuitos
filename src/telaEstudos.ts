// Área de estudos: disciplinas do PPC, lições, exemplo que abre no simulador e exercícios.
import { corrigir, escrever } from './corrigir.ts';
import { EMENTAS } from './ementas.ts';
import * as guardar from './guardar.ts';
import { cena, type AcoesInicio } from './inicio.ts';
import { FERRAMENTAS } from './ferramentas.ts';
import { telaFerramenta } from './telaFerramenta.ts';
import { LICOES, type Exercicio, type Licao } from './licoes.ts';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, classe = '', ...filhos: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  e.append(...filhos);
  return e;
}
const botao = (texto: string, f: () => void, classe = '') => { const b = h('button', classe, texto); b.type = 'button'; b.onclick = f; return b; };
const rico = (tag: 'p' | 'div', texto: string, classe = '') => { const e = h(tag, classe); e.innerHTML = escrever(texto); return e; };

const feitos = new Set<string>(JSON.parse(localStorage.getItem('exercicios') ?? '[]'));
const chaves = (cod: string, l: Licao) => l.exercicios.map((_, i) => `${cod}/${l.id}/${i}`);
const conta = (cod: string, ls: Licao[]) => { const c = ls.flatMap((l) => chaves(cod, l)); return `${c.filter((k) => feitos.has(k)).length} de ${c.length} exercícios`; };

let acoes: AcoesInicio;
let volta: (() => void) | null = null;
let rolagem = 0;
let refazer = () => {};

export function ligarEstudos(a: AcoesInicio) {
  acoes = a;
  document.querySelectorAll<HTMLButtonElement>('#partes button').forEach((b) => { b.onclick = () => { rolagem = 0; localStorage.setItem('parte', b.dataset.parte!); if (b.dataset.parte === 'estudos') disciplinas(); abrirParte(); }; });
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
  const grade = h('div', 'grade', ...com.map((e) => botao('', () => disciplina(e.codigo), 'cartao disciplina')));
  [...grade.children].forEach((b, i) => { const e = com[i], ls = LICOES[e.codigo]; b.append(h('b', '', e.nome), h('small', '', `${e.periodo}º período, ${ls.length} lições`), h('small', '', conta(e.codigo, ls))); });
  const calculos = h('div', 'grade', ...FERRAMENTAS.map((f) => { const b = botao('', () => ferramenta(f.id), 'cartao disciplina'); b.append(h('b', '', f.nome), h('small', '', f.sobre)); return b; }));
  trocar(null, h('h2', '', 'Disciplinas com lições'), grade, h('h2', '', 'Calculadoras'), calculos, h('h2', '', 'Ainda sem lições'),
    h('p', 'suave', 'Ementas das outras disciplinas obrigatórias de Elétrica no PPC de 2022. As lições chegam nas próximas versões.'),
    ...sem.map((e) => h('details', 'ler', h('summary', '', `${e.nome} (${e.periodo}º período)`), h('p', 'suave', e.ementa))));
}

function ferramenta(id: string) {
  const f = FERRAMENTAS.find((k) => k.id === id)!, caixa = h('div', 'ferramenta');
  trocar(disciplinas, botao('‹ Estudos', disciplinas, 'volta'), h('h2', '', f.nome), h('p', 'suave', f.sobre), caixa);
  telaFerramenta(caixa, f);
}

function disciplina(cod: string) {
  const e = EMENTAS.find((k) => k.codigo === cod)!, ls = LICOES[cod];
  const grade = h('div', 'grade', ...ls.map((l, i) => { const b = botao('', () => licao(cod, i), 'cartao'); b.append(...('projeto' in l.pratica ? [cena(l.pratica.projeto())] : []), h('span', 'legenda', h('b', '', `${i + 1}. ${l.titulo}`), h('small', '', conta(cod, [l])))); return b; }));
  trocar(disciplinas, botao('‹ Disciplinas', disciplinas, 'volta'), h('h2', '', e.nome), h('details', 'ler', h('summary', '', 'Ementa no PPC'), h('p', 'suave', e.ementa)), h('h3', '', 'Lições'), grade);
}

function licao(cod: string, i: number) {
  const ls = LICOES[cod], l = ls[i], nome = EMENTAS.find((k) => k.codigo === cod)!.nome, deVolta = () => disciplina(cod);
  const calc = 'ferramenta' in l.pratica ? l.pratica : null;
  let caixa = calc ? h('div', 'ferramenta') : pratica(l);
  const passar = h('div', 'passar ler');
  if (i) passar.append(botao(`‹ ${ls[i - 1].titulo}`, () => licao(cod, i - 1)));
  if (i < ls.length - 1) passar.append(botao(`${ls[i + 1].titulo} ›`, () => licao(cod, i + 1)));
  trocar(deVolta, botao(`‹ ${nome}`, deVolta, 'volta'), h('h2', '', l.titulo),
    h('div', 'ler', ...l.teoria.map((t) => (t.startsWith('= ') ? rico('div', t.slice(2), 'conta') : rico('p', t))), h('h3', '', 'Na prática'), caixa, h('h3', '', 'Exercícios'), ...l.exercicios.map((e, k) => exercicio(e, chaves(cod, l)[k], k + 1))), passar);
  if (calc) { telaFerramenta(caixa, FERRAMENTAS.find((f) => f.id === calc.ferramenta)!, calc.v); caixa.before(h('p', '', calc.texto)); return; }
  refazer = () => { const nova = pratica(l); caixa.replaceWith(nova); caixa = nova; };
}

function pratica(l: Licao) {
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

function exercicio(e: Exercicio, chave: string, n: number) {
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
  return h('div', 'exercicio', enunciado, form, ver);
}
