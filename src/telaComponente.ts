// Janela dos componentes em JSON: pedido para o chat, conferência da resposta e biblioteca.
import { compilar } from './compilador.ts';
import { ErroComponente, extrair, lerComponente, type Componente } from './componente.ts';
import { pedido, pedidoDeConserto } from './pedido.ts';
import { TIPOS } from './pecas.ts';
import type { Projeto } from './projeto.ts';
import { h } from './telaAnalise.ts';
import { projetoDeTeste, testar } from './testeComponente.ts';

export interface AcoesComponente { por: (chave: string) => void; abrir: (p: Projeto) => void }
const CHAVE = 'componentes';
const guardados = (): string[] => { try { const x = JSON.parse(localStorage.getItem(CHAVE) ?? '[]'); return Array.isArray(x) ? x : []; } catch { return []; } };

/** Biblioteca do aparelho; o que não puder mais ser lido fica guardado e só não aparece. */
export function biblioteca(): Componente[] {
  return guardados().flatMap((t) => { try { return [lerComponente(JSON.parse(t))]; } catch { return []; } });
}
const nomeDe = (t: string) => { try { return JSON.parse(t).nome; } catch { return null; } };
function guardar(c: Componente) { localStorage.setItem(CHAVE, JSON.stringify([...guardados().filter((t) => nomeDe(t) !== c.nome), c.json])); }
function esquecer(c: Componente) { localStorage.setItem(CHAVE, JSON.stringify(guardados().filter((t) => nomeDe(t) !== c.nome))); }

export function miniatura(chave: string): string {
  const t = TIPOS[chave], [x, y, w, a] = t.caixa;
  return `<svg viewBox="${x - 26} ${y - 26} ${w + 52} ${a + 52}"><g class="peca">${t.desenho(Object.fromEntries(t.campos.map((c) => [c.id, c.padrao])))}</g></svg>`;
}
export async function copiar(texto: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(texto); return true; } catch {
    // Webview sem permissão de área de transferência. O campo entra na janela aberta, senão não recebe o foco.
    const a = h('textarea'); a.value = texto; (document.querySelector('dialog[open]') ?? document.body).append(a); a.select();
    const ok = document.execCommand('copy'); a.remove(); return ok;
  }
}
const botao = (t: string, f: () => void, classe = '') => { const b = h('button', t, classe); b.type = 'button'; b.onclick = f; return b; };
const copiador = (t: string, texto: () => string) => { const b = botao(t, () => void copiar(texto()).then((ok) => { b.textContent = ok ? 'Copiado' : 'Não consegui copiar'; setTimeout(() => { b.textContent = t; }, 2500); })); return b; };

export function abrirComponentes(dlg: HTMLDialogElement, a: AcoesComponente) {
  const descr = h('textarea'), resp = h('textarea'), saida = h('div', '', 'resultado'), meus = h('div', '', 'meus');
  descr.rows = 2; descr.placeholder = 'Ex.: sensor de luz BH1750, com I2C'; resp.rows = 5; resp.placeholder = 'Cole aqui a resposta inteira do chat'; resp.spellcheck = false; resp.autocapitalize = 'off';
  saida.setAttribute('role', 'status');
  const fazer = (f: () => void) => { try { f(); } catch (e) { saida.replaceChildren(h('p', `Não consegui: ${(e as Error).message}`, 'ruim')); } };
  let vez = 0;

  async function conferir() {
    const minha = ++vez;
    let c: Componente;
    try { c = lerComponente(extrair(resp.value)); } catch (e) {
      if (!(e instanceof ErroComponente)) throw e;
      saida.replaceChildren(h('p', e.erros.length === 1 ? 'Um problema no JSON:' : `${e.erros.length} problemas no JSON:`, 'ruim'), h('ul', '', '', ...e.erros.map((x) => h('li', x))), copiador('Copiar os erros para o chat', () => pedidoDeConserto(e.erros)));
      return;
    }
    const img = h('div', '', 'retrato'), teste = h('div'), troca = guardados().some((t) => nomeDe(t) === c.nome && t !== c.json);
    img.innerHTML = miniatura(c.chave);
    const acoes = h('div', '', 'linha', botao('Pôr no circuito', () => fazer(() => { guardar(c); dlg.close(); a.por(c.chave); }), 'principal'));
    if (c.teste) acoes.append(botao('Abrir o circuito de teste', () => fazer(() => { guardar(c); dlg.close(); a.abrir(projetoDeTeste(c).projeto); })));
    saida.replaceChildren(h('h3', c.nome), ...(c.descricao ? [h('p', c.descricao)] : []), img, teste, acoes, ...(troca ? [h('p', 'Você já tem um componente com esse nome: este fica no lugar dele. Os projetos antigos seguem com o anterior.', 'nota')] : []));
    if (!c.teste) { teste.append(h('p', 'O JSON veio sem circuito de teste. O desenho e as contas foram aceitos, mas nada prova que ele funciona como a peça real.', 'nota')); return; }
    teste.append(h('p', 'Testando…'));
    const rs = await testar(c, async (codigo) => { const r = await compilar(codigo); if (!r.ok) throw new Error(`O sketch do teste não compilou. ${r.erros.map((x) => `Linha ${x.linha}: ${x.texto}`).join(' ') || r.bruto}`); return r.hex; }).catch((e: Error) => [{ ok: false, texto: e.message }]);
    if (minha !== vez) return;
    const ruins = rs.filter((r) => !r.ok);
    teste.replaceChildren(h('p', ruins.length ? `${ruins.length} de ${rs.length} medidas do teste não bateram:` : `Passou no próprio teste, ${rs.length} de ${rs.length} medidas.`, ruins.length ? 'ruim' : 'bom'), h('ul', '', '', ...(ruins.length ? ruins : rs).map((r) => h('li', r.texto))),
      ...(ruins.length ? [copiador('Copiar para o chat', () => pedidoDeConserto(ruins.map((r) => `teste: ${r.texto}`)))] : [h('p', 'O teste também veio do chat. Confira os pinos na folha de dados antes de montar de verdade.', 'nota')]));
  }
  const conferirJa = () => void conferir().catch((e: Error) => { saida.replaceChildren(h('p', `Não consegui conferir: ${e.message}`, 'ruim')); });
  function listar() {
    const cs = biblioteca();
    meus.replaceChildren(...(cs.length ? [h('h3', 'Meus componentes')] : []), ...cs.map((c) => {
      const apagar = botao('Apagar', () => { if (apagar.textContent === 'Apagar') { apagar.textContent = 'Apagar mesmo?'; apagar.classList.add('perigo'); return; } fazer(() => { esquecer(c); listar(); }); });
      return h('div', '', 'linha', h('b', c.nome), botao('Ver', () => { resp.value = JSON.stringify(JSON.parse(c.json), null, 1); conferirJa(); saida.scrollIntoView({ block: 'nearest' }); }), copiador('Copiar JSON', () => c.json), apagar);
    }));
  }
  listar();
  dlg.replaceChildren(h('h2', 'Componente em JSON'),
    h('p', '1. Descreva a peça e copie o pedido. Cole num chat, como Gemini, GPT ou Claude; se tiver a folha de dados, anexe lá.'), h('label', '', '', 'Que componente você quer?', descr), copiador('Copiar pedido', () => pedido(descr.value)),
    h('p', '2. Cole aqui a resposta. O app confere tudo e funciona sem internet.'), h('label', '', '', 'Resposta do chat', resp), botao('Conferir', conferirJa, 'principal'), saida, meus,
    h('div', '', 'linha', botao('Fechar', () => dlg.close())));
  dlg.showModal();
}
