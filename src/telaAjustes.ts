// Janela de configurações. Cada toque vale na hora, e a amostra no topo mostra o efeito.
import { ajustar, ajustes, guardarTemas, OPCOES, proprios, TEMAS, vestir, type Ajustes } from './ajustes.ts';
import { compartilhar } from './guardar.ts';
import { CAMPOS, escreverTema, lerTema, paleta, type Campo, type Cores } from './temaProprio.ts';
import { restaurarTelas } from './divisores.ts';
import { CORES_FIO } from './projeto.ts';

const d = document.querySelector<HTMLDialogElement>('#ajustes')!;
type Chave = keyof Ajustes;

function escolha(rotulo: string, k: Chave, nomes: Record<string, string>) {
  const l = document.createElement('label'), s = document.createElement('select');
  s.append(...Object.entries(nomes).map(([v, n]) => new Option(n, v, false, ajustes[k] === v)));
  s.onchange = () => { ajustar({ [k]: s.value }); vestirAmostra(); };
  l.append(rotulo, s);
  return l;
}
const titulo = (t: string) => Object.assign(document.createElement('h3'), { textContent: t });
function botao(texto: string, f: () => void) {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: texto });
  b.onclick = f;
  return b;
}
const SIM = { sim: 'Sim', nao: 'Não' };

// ---- amostra ao vivo: usa as mesmas classes do app, então mostra o que ele vai mostrar
const amostra = d.querySelector<HTMLElement>('.amostra')!;
const vestirAmostra = (t?: Cores) => { if (t) vestir(amostra, t); else vestir(amostra, ajustes.tema); desenharAmostra(); };
function desenharAmostra() {
  const cor = ajustes.corFio === 'auto' ? ['azul', 'preto'] : ajustes.corFio === 'padrao' ? [] : [ajustes.corFio, ajustes.corFio], fio = (dd: string, k: number) => `<path class="fio" style="${cor[k] ? `stroke:var(--f-${cor[k]})` : ''}" d="${dd}"/>`;
  const livre = ajustes.tracado === 'livre', p = Number(ajustes.passo);
  amostra.querySelector<SVGElement>('svg')!.style.backgroundSize = `${p}px ${p}px`;
  amostra.querySelector('svg')!.innerHTML = `${fio(livre ? 'M20 60 C28 20 44 34 60 40' : 'M20 60 V40 H60', 0)}${fio(livre ? 'M190 40 C250 50 200 118 120 108 S30 118 20 100' : 'M190 40 H214 V110 H20 V100', 1)}`
    + '<path class="corpo" d="M60 40 h8 l4 -9 l8 18 l8 -18 l8 18 l8 -18 l4 9 h12"/><path class="corpo" d="M120 40 h20 M140 26 v28 l24 -14 z M164 26 v28 M164 40 h26"/><circle class="corpo" cx="20" cy="80" r="20"/><text class="rotulo" x="88" y="72">R1 220 Ω</text><text class="rotulo" x="152" y="72">LED1</text><text class="rotulo" x="20" y="85">5 V</text>'
    + [[60, 40], [120, 40], [190, 40]].map(([x, y]) => `<circle class="pino" cx="${x}" cy="${y}" r="5"/>`).join('');
}

/** Cores do tema em uso, para o tema novo partir delas. */
function coresDeAgora(): Cores { // o empacotador encurta #ffffff para #fff
  const e = getComputedStyle(document.documentElement);
  return Object.fromEntries(Object.keys(CAMPOS).map((c) => [c, e.getPropertyValue(`--${c}`).trim().replace(/^#(\w)(\w)(\w)$/, '#$1$1$2$2$3$3')])) as Cores;
}
const erro = (t: string) => { d.querySelector('.erroTema')!.textContent = t; };

/** Editor de tema. Só a amostra muda até salvar; cancelar deixa o app como estava. */
function editar(id: string | null) {
  const atual = proprios.find((t) => t.id === id), cores = { ...(atual?.cores ?? coresDeAgora()) }, s = document.createElement('section'), aviso = document.createElement('p');
  const nome = Object.assign(document.createElement('input'), { value: atual?.nome ?? `Meu tema${proprios.length ? ` ${proprios.length + 1}` : ''}`, maxLength: 40 }), rotulo = document.createElement('label');
  rotulo.append('Nome', nome); aviso.className = 'nota'; aviso.setAttribute('role', 'status'); s.className = 'editorTema';
  const mostrar = () => {
    vestirAmostra(cores);
    const { mudou } = paleta(cores);
    aviso.textContent = mudou.length ? `Para dar leitura, o app ajusta um pouco: ${mudou.map((c) => CAMPOS[c].toLowerCase()).join('; ')}.` : 'Todas as cores escolhidas dão boa leitura.';
  };
  const campos = (Object.keys(CAMPOS) as Campo[]).map((c) => {
    const l = document.createElement('label'), dois = document.createElement('span'), cor = Object.assign(document.createElement('input'), { type: 'color', value: cores[c] }), hex = Object.assign(document.createElement('input'), { value: cores[c], maxLength: 7, spellcheck: false, autocapitalize: 'off' });
    cor.setAttribute('aria-label', `${CAMPOS[c]}: cor`); hex.setAttribute('aria-label', `${CAMPOS[c]}: código da cor`);
    cor.oninput = () => { cores[c] = hex.value = cor.value; hex.removeAttribute('aria-invalid'); mostrar(); };
    hex.oninput = () => { const v = `#${hex.value.trim().replace(/^#/, '')}`.toLowerCase(), ok = /^#[0-9a-f]{6}$/.test(v); hex.setAttribute('aria-invalid', String(!ok)); if (ok) { cores[c] = cor.value = v; mostrar(); } };
    dois.className = 'cor'; dois.append(cor, hex); l.append(CAMPOS[c], dois);
    return l;
  });
  const linha = document.createElement('div'); linha.className = 'linha';
  linha.append(botao('Salvar e usar', () => {
    const t = { id: id ?? `meu-${Date.now().toString(36)}`, nome: nome.value.trim() || 'Meu tema', cores };
    if (atual) Object.assign(atual, t); else proprios.push(t);
    guardarTemas(); ajustar({ tema: t.id }); montar(); d.querySelector('.itens')!.scrollTop = 0;
  }), botao('Cancelar', montar));
  s.append(titulo(atual ? 'Editar tema' : 'Criar tema'), rotulo, ...campos, aviso, linha);
  d.querySelector('.itens')!.replaceChildren(s); d.querySelector('.itens')!.scrollTop = 0;
  mostrar();
}
async function importar(f: File) {
  try {
    if (f.size > 20000) throw new Error('Este arquivo é grande demais para ser um tema.');
    let j: unknown;
    try { j = JSON.parse(await f.text()); } catch { throw new Error('Este arquivo não é um tema do app.'); }
    const t = { id: `meu-${Date.now().toString(36)}`, ...lerTema(j) };
    proprios.push(t); guardarTemas(); ajustar({ tema: t.id }); montar();
  } catch (e) { erro(e instanceof Error ? e.message : String(e)); }
}

function montar() {
  const meu = proprios.find((t) => t.id === ajustes.tema), acoes = document.createElement('div'), aviso = Object.assign(document.createElement('p'), { className: 'erroTema' });
  aviso.setAttribute('role', 'alert'); acoes.className = 'linha';
  const arquivo = Object.assign(document.createElement('input'), { type: 'file', hidden: true });
  arquivo.onchange = () => { if (arquivo.files?.[0]) void importar(arquivo.files[0]); arquivo.value = ''; };
  acoes.append(botao('Criar tema', () => editar(null)), ...(meu ? [
    botao('Editar', () => editar(meu.id)),
    botao('Exportar', () => void compartilhar(`Tema ${meu.nome}`, escreverTema(meu)).catch((e) => erro(String(e?.message ?? e)))),
    botao('Apagar', (() => { let certeza = false; return () => { if (!certeza) { certeza = true; ([...acoes.children].find((b) => b.textContent === 'Apagar') as HTMLElement).textContent = 'Apagar mesmo?'; return; } proprios.splice(proprios.indexOf(meu), 1); guardarTemas(); ajustar({ tema: 'auto' }); montar(); }; })()),
  ] : []), botao('Importar', () => arquivo.click()), arquivo);
  vestirAmostra();
  const temas = document.createElement('div');
  temas.className = 'temas'; temas.setAttribute('role', 'group'); temas.setAttribute('aria-label', 'Tema');
  for (const [k, nome] of [['auto', 'Do aparelho'], ...TEMAS, ...proprios.map((t) => [t.id, t.nome])]) {
    const b = botao('', () => { ajustar({ tema: k }); const y = d.querySelector('.itens')!.scrollTop; montar(); d.querySelector('.itens')!.scrollTop = y; d.querySelector<HTMLElement>('.temas [aria-pressed=true]')?.focus({ preventScroll: true }); });
    vestir(b, k); b.setAttribute('aria-pressed', String(ajustes.tema === k));
    b.innerHTML = `<code aria-hidden="true"><i>int</i> <b>a</b> = <u>13</u>;</code><span></span>`; b.querySelector('span')!.textContent = nome; // o nome pode vir de um arquivo
    temas.append(b);
  }
  const bloco = (nome: string, ...e: Node[]) => { const s = document.createElement('section'); s.append(titulo(nome), ...e); return s; };
  d.querySelector('.itens')!.replaceChildren(
    bloco('Tema', temas, acoes, aviso),
    bloco('Letra',
      escolha('Letra do app', 'letra', { atkinson: 'Atkinson (padrão)', inter: 'Inter', lexend: 'Lexend', dislexia: 'OpenDyslexic', aparelho: 'Do aparelho' }),
      escolha('Tamanho do texto', 'texto', { 90: 'Pequeno', 100: 'Normal', 115: 'Grande', 130: 'Muito grande' })),
    bloco('Editor de código',
      escolha('Letra do código', 'mono', { atkinson: 'Atkinson Mono (padrão)', jetbrains: 'JetBrains Mono', fira: 'Fira Code', source: 'Source Code Pro', aparelho: 'Do aparelho' }),
      escolha('Tamanho do código', 'codigo', { 14: 'Pequeno', 17: 'Normal', 20: 'Grande', 24: 'Muito grande' }),
      escolha('Quebrar linhas longas', 'quebra', SIM)),
    bloco('Grade do circuito',
      escolha('Aparência', 'grade', { pontos: 'Pontos', linhas: 'Linhas', nenhuma: 'Escondida' }),
      escolha('Espaçamento', 'passo', { 10: 'Fino', 20: 'Normal', 40: 'Largo' }),
      escolha('Encaixar peças e dobras na grade', 'encaixe', SIM)),
    bloco('Fios',
      escolha('Traçado dos fios novos', 'tracado', { reto: 'Reto, pela grade', livre: 'À mão livre' }),
      escolha('Cor dos fios novos', 'corFio', { auto: 'Automática', padrao: 'Sem cor própria', ...Object.fromEntries(Object.keys(CORES_FIO).map((c) => [c, c[0].toUpperCase() + c.slice(1)])) }),
      escolha('Mostrar a tensão nos fios ao rodar', 'tensao', SIM),
      escolha('Mostrar a corrente andando nos fios', 'corrente', SIM)),
    bloco('Tamanho das áreas da tela', Object.assign(document.createElement('p'), { textContent: 'Arraste as alças entre o circuito, o código, os sinais e a análise. Dois toques numa alça voltam aquela área ao padrão.' }), botao('Restaurar todas', restaurarTelas)),
    bloco('Movimento', escolha('Animação na tela inicial', 'animar', SIM)),
  );
}
d.querySelector<HTMLButtonElement>('.fechar')!.onclick = () => d.close();
d.querySelector<HTMLButtonElement>('.padrao')!.onclick = () => { ajustar(Object.fromEntries(Object.entries(OPCOES).map(([k, v]) => [k, v[0]]))); restaurarTelas(); montar(); };
for (const b of document.querySelectorAll<HTMLButtonElement>('.abreAjustes')) b.onclick = () => { montar(); d.showModal(); d.querySelector('.itens')!.scrollTop = 0; };
