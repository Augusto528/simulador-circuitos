// Janela de configurações. Cada toque vale na hora, e a amostra no topo mostra o efeito.
import { ajustar, ajustes, OPCOES, TEMAS, vestir, type Ajustes } from './ajustes.ts';
import { restaurarTelas } from './divisores.ts';
import { CORES_FIO } from './projeto.ts';

const d = document.querySelector<HTMLDialogElement>('#ajustes')!;
type Chave = keyof Ajustes;

function escolha(rotulo: string, k: Chave, nomes: Record<string, string>) {
  const l = document.createElement('label'), s = document.createElement('select');
  s.append(...Object.entries(nomes).map(([v, n]) => new Option(n, v, false, ajustes[k] === v)));
  s.onchange = () => ajustar({ [k]: s.value });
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

function montar() {
  const temas = document.createElement('div');
  temas.className = 'temas'; temas.setAttribute('role', 'group'); temas.setAttribute('aria-label', 'Tema');
  for (const [k, nome] of [['auto', 'Do aparelho'], ...TEMAS]) {
    const b = botao('', () => { ajustar({ tema: k }); temas.querySelectorAll('button').forEach((o) => o.setAttribute('aria-pressed', String(o === b))); });
    vestir(b, k); b.setAttribute('aria-pressed', String(ajustes.tema === k));
    b.innerHTML = `<code aria-hidden="true"><i>int</i> <b>a</b> = <u>13</u>;</code><span>${nome}</span>`;
    temas.append(b);
  }
  const bloco = (nome: string, ...e: Node[]) => { const s = document.createElement('section'); s.append(titulo(nome), ...e); return s; };
  d.querySelector('.itens')!.replaceChildren(
    bloco('Tema', temas),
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
      escolha('Traçado dos fios novos', 'tracado', { reto: 'Reto, com cantos', livre: 'À mão livre' }),
      escolha('Cor dos fios novos', 'corFio', { auto: 'Automática', padrao: 'Sem cor própria', ...Object.fromEntries(Object.keys(CORES_FIO).map((c) => [c, c[0].toUpperCase() + c.slice(1)])) }),
      escolha('Mostrar a tensão nos fios ao rodar', 'tensao', SIM)),
    bloco('Tamanho das áreas da tela', Object.assign(document.createElement('p'), { textContent: 'Arraste as alças entre o circuito, o código, os sinais e a análise. Dois toques numa alça voltam aquela área ao padrão.' }), botao('Restaurar todas', restaurarTelas)),
    bloco('Movimento', escolha('Animação na tela inicial', 'animar', SIM)),
  );
}
d.querySelector<HTMLButtonElement>('.fechar')!.onclick = () => d.close();
d.querySelector<HTMLButtonElement>('.padrao')!.onclick = () => { ajustar(Object.fromEntries(Object.entries(OPCOES).map(([k, v]) => [k, v[0]]))); restaurarTelas(); montar(); };
for (const b of document.querySelectorAll<HTMLButtonElement>('.abreAjustes')) b.onclick = () => { montar(); d.showModal(); d.querySelector('.itens')!.scrollTop = 0; };
