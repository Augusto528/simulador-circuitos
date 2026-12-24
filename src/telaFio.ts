// Cartão do fio: as medidas dele, pequeno e num canto do desenho.
import { Analise } from './analise.ts';
import type { Grandeza, LeituraFio } from './medidaFio.ts';
import { nomeCurto, TIPOS } from './pecas.ts';
import type { Projeto } from './projeto.ts';
import { numerarNos } from './simulacao.ts';
import { mostrarValor } from './valor.ts';

let recolhido = false, linhas: HTMLElement, resumo: HTMLElement, pontas = ['', ''], fixas: [string, string][] = [];

const ponta = (p: Projeto, e: { peca: string; pino: string }) => {
  const q = p.pecas.find((k) => k.id === e.peca)!, t = TIPOS[q.tipo];
  if (q.tipo === 'terra') return 'terra';
  const nome = nomeCurto(q) || t.nome;
  return t.pinos.length > 2 ? `${nome} ${e.pino}` : nome;
};

/** Número do nó, igual ao da Análise, e a resistência dele até o terra com as fontes zeradas. */
function doNo(p: Projeto, k: number) {
  const { a } = p.fios[k], no = numerarNos(p).no.get(`${a.peca}.${a.pino}`)!;
  if (!no) return { nome: 'Terra (0 V)', r: '' };
  try {
    const an = new Analise(p), num = an.numeros().get(no), z = p.pecas.some((q) => TIPOS[q.tipo].placa || TIPOS[q.tipo].modulo) ? null : an.thevenin(no, 0, 0).z;
    return { nome: num ? `Nó ${num}` : 'Fio', r: z ? mostrarValor(Math.max(0, z.re), 'Ω') : '' };
  } catch { return { nome: 'Fio', r: '' }; } // circuito que a análise não aceita: as medidas seguem valendo
}

export function fichaFio(p: Projeto, k: number): HTMLElement {
  const c = document.createElement('div'), b = document.createElement('button'), t = document.createElement('b'), no = doNo(p, k);
  pontas = [ponta(p, p.fios[k].a), ponta(p, p.fios[k].b)];
  fixas = no.r ? [['Resistência do nó ao terra', no.r]] : [];
  linhas = document.createElement('dl'); resumo = document.createElement('span');
  t.textContent = no.nome; b.type = 'button'; b.className = 'recolhe';
  const arrumar = () => { linhas.hidden = recolhido; resumo.hidden = !recolhido; b.textContent = recolhido ? '+' : '–'; b.setAttribute('aria-label', recolhido ? 'Mostrar as medidas' : 'Recolher as medidas'); b.setAttribute('aria-expanded', String(!recolhido)); c.closest('#ficha')?.classList.toggle('recolhida', recolhido); };
  b.onclick = () => { recolhido = !recolhido; arrumar(); };
  const topo = document.createElement('div'); topo.className = 'topoFio'; topo.append(t, resumo, b);
  c.className = 'medidasFio'; c.append(topo, linhas);
  queueMicrotask(arrumar);
  return c;
}

const varia = (g: Grandeza) => g.max - g.min > Math.max(1e-6, 0.01 * Math.max(Math.abs(g.max), Math.abs(g.min)));

/** Linhas do cartão, separadas da tela para conferir em teste. */
export function descrever(l: LeituraFio | null, rodando: boolean, [de, para]: string[]): [string, string][] {
  if (!l) return [['', rodando ? 'Medindo…' : 'Toque em Rodar para medir.']];
  const r: [string, string][] = [], por = (nome: string, g: Grandeza, u: string) => {
    if (!varia(g)) return r.push([nome, mostrarValor(g.media, u)]);
    return r.push([`${nome} média`, mostrarValor(Math.abs(g.media) < 1e-4 * g.rms ? 0 : g.media, u)], [`${nome} RMS`, mostrarValor(g.rms, u)], [`${nome} mín./máx.`, `${mostrarValor(g.min, u)} a ${mostrarValor(g.max, u)}`]);
  };
  por('Tensão', l.v, 'V');
  if (!l.i) return [...r, ['Corrente', l.motivo]];
  // O sentido escrito é o da corrente média: assim o número não sai negativo.
  const volta = l.i.media < 0, g = volta ? { media: -l.i.media, rms: l.i.rms, min: -l.i.max, max: -l.i.min } : l.i, nada = l.i.rms < 1e-9;
  por('Corrente', nada ? { media: 0, rms: 0, min: 0, max: 0 } : g, 'A');
  if (!nada) r.push(['Sentido', g.media < 1e-3 * g.rms ? 'vai e volta' : volta ? `${para} → ${de}` : `${de} → ${para}`]);
  if (!nada) r.push(['Potência', mostrarValor(Math.abs(l.p) < 1e-3 * l.v.rms * l.i.rms ? 0 : Math.abs(l.p), 'W')]);
  if (!nada && !varia(l.v) && !varia(l.i) && Math.abs(l.v.media) > 1e-6) r.push(['Tensão ÷ corrente', mostrarValor(Math.abs(l.v.media / l.i.media), 'Ω')]);
  return r;
}

export function lerFio(l: LeituraFio | null, rodando: boolean) {
  if (!linhas?.isConnected) return;
  const ls = [...descrever(l, rodando, pontas), ...fixas];
  resumo.textContent = l ? `${mostrarValor(varia(l.v) ? l.v.rms : l.v.media, 'V')}${l.i ? `, ${mostrarValor(varia(l.i) ? l.i.rms : Math.abs(l.i.media), 'A')}` : ''}` : '';
  linhas.replaceChildren(...ls.flatMap(([a, b]) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = a; dd.textContent = b; if (!a || b.length > 28) dd.className = 'longa'; return a ? [dt, dd] : [dd]; }));
}
