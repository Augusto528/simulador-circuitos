// Preferências da pessoa: tema, letra, grade e fios. Ficam neste aparelho e valem antes de o resto desenhar.
import { lerTemas, paleta, VARIAVEIS, type Cores, type TemaProprio } from './temaProprio.ts';
export const TEMAS: [string, string, 'claro' | 'escuro'][] = [
  ['claro', 'Bancada clara', 'claro'], ['escuro', 'Bancada escura', 'escuro'], ['github', 'GitHub claro', 'claro'], ['solarized-claro', 'Solarized claro', 'claro'], ['solarized-escuro', 'Solarized escuro', 'escuro'],
  ['dracula', 'Dracula', 'escuro'], ['monokai', 'Monokai', 'escuro'], ['onedark', 'One Dark', 'escuro'], ['nord', 'Nord', 'escuro'], ['contraste', 'Alto contraste', 'escuro'],
];
const LETRAS = { atkinson: "'Atkinson Hyperlegible Next'", inter: "'Inter Variable'", lexend: "'Lexend Variable'", dislexia: 'OpenDyslexic', aparelho: 'system-ui' };
const MONOS = { atkinson: "'Atkinson Hyperlegible Mono'", jetbrains: "'JetBrains Mono Variable'", fira: "'Fira Code Variable'", source: "'Source Code Pro Variable'", aparelho: 'ui-monospace' };

/** Cada ajuste: valores aceitos, o primeiro é o padrão. */
export const OPCOES = {
  tema: ['auto', ...TEMAS.map(([k]) => k)],
  letra: Object.keys(LETRAS), texto: ['100', '90', '115', '130'],
  mono: Object.keys(MONOS), codigo: ['17', '14', '20', '24'], quebra: ['nao', 'sim'],
  grade: ['pontos', 'linhas', 'nenhuma'], passo: ['20', '10', '40'], encaixe: ['sim', 'nao'],
  tracado: ['reto', 'livre'], corFio: ['auto', 'padrao', 'preto', 'vermelho', 'laranja', 'amarelo', 'verde', 'ciano', 'azul', 'roxo', 'rosa', 'marrom', 'cinza'], tensao: ['sim', 'nao'], corrente: ['sim', 'nao'],
  animar: ['sim', 'nao'],
} satisfies Record<string, string[]>;
export type Ajustes = Record<keyof typeof OPCOES, string>;

/** O que o app guardou com esta chave; estragado conta como vazio, para a tela abrir do mesmo jeito. */
export function lerLocal(chave: string): any { try { return JSON.parse(localStorage.getItem(chave) ?? 'null'); } catch { return null; } }

/** Aceita só o que conhece: um valor estranho ou de outra versão volta ao padrão. */
export function lerAjustes(texto: string | null, temaAntigo: string | null = null): Ajustes {
  let d: Record<string, unknown> = {};
  try { d = Object(JSON.parse(texto ?? '{}')); } catch { /* fica o padrão */ }
  d.tema ??= temaAntigo;
  return Object.fromEntries(Object.entries(OPCOES).map(([k, v]) => [k, v.includes(d[k] as string) || (k === 'tema' && /^meu-\w+$/.test(String(d[k]))) ? d[k] : v[0]])) as Ajustes;
}

export const ajustes = lerAjustes(globalThis.localStorage?.getItem('ajustes') ?? null, globalThis.localStorage?.getItem('tema'));

/** Avisa quem desenha por conta própria: o circuito e o editor. */
const ouvintes: (() => void)[] = [];
export const aoAjustar = (f: () => void) => { ouvintes.push(f); };
export function ajustar(novos: Partial<Ajustes>) {
  Object.assign(ajustes, novos);
  localStorage.setItem('ajustes', JSON.stringify(ajustes));
  aplicar();
}

const escuro = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
export const proprios: TemaProprio[] = lerTemas(globalThis.localStorage?.getItem('temas') ?? null);
export const guardarTemas = () => localStorage.setItem('temas', JSON.stringify(proprios));

/** Põe um tema no elemento: pronto, próprio (pelo nome guardado) ou as cores soltas do editor de temas. */
export function vestir(e: HTMLElement, tema: string | Cores) {
  const cores = typeof tema === 'string' ? proprios.find((k) => k.id === tema)?.cores : tema;
  for (const v of VARIAVEIS) e.style.removeProperty(`--${v}`);
  if (cores) {
    const { base, vars } = paleta(cores);
    e.dataset.tema = base; e.dataset.paleta = 'meu';
    for (const [k, v] of Object.entries(vars)) e.style.setProperty(`--${k}`, v);
    return;
  }
  const t = TEMAS.some(([k]) => k === tema) ? (tema as string) : escuro!.matches ? 'escuro' : 'claro';
  e.dataset.tema = TEMAS.find(([k]) => k === t)![2]; e.dataset.paleta = t;
}
function aplicar() {
  const raiz = document.documentElement, a = ajustes, poe = (k: string, v: string) => raiz.style.setProperty(k, v);
  vestir(raiz, a.tema);
  raiz.dataset.grade = a.grade;
  poe('--letra', `${LETRAS[a.letra as keyof typeof LETRAS]}, system-ui, Roboto, sans-serif`);
  if (a.letra === 'atkinson') raiz.style.removeProperty('--titulo'); else poe('--titulo', 'var(--letra)');
  poe('--mono', `${MONOS[a.mono as keyof typeof MONOS]}, ui-monospace, 'Roboto Mono', monospace`);
  poe('--txt', String(Number(a.texto) / 100)); poe('--cod', `${a.codigo}px`);
  ouvintes.forEach((f) => f());
}

// A orientação vem da tela, não da janela: o teclado aberto encolhe a janela e não pode trocar a disposição.
function dispor() {
  const emPe = screen.orientation?.type.startsWith('portrait') ?? innerHeight > innerWidth;
  document.documentElement.toggleAttribute('data-deitado', !emPe);
  document.documentElement.dataset.modo = emPe ? (innerWidth >= 700 ? 'retrato' : 'abas') : innerWidth >= 900 ? 'lado' : 'abas';
}
if (globalThis.document) {
  escuro!.addEventListener('change', aplicar);
  addEventListener('resize', dispor);
  aplicar(); dispor();
}
