// Tela inicial: começar do zero, abrir um exemplo ou voltar a um projeto.
import { miniatura } from './esquema.ts';
import { codigoVazio, EXEMPLOS } from './exemplos.ts';
import * as guardar from './guardar.ts';
import { novaPeca, novoProjeto, type Projeto } from './projeto.ts';
import { ligarVitrine } from './vitrine.ts';

export interface AcoesInicio {
  criar: (p: Projeto) => Promise<unknown>;
  abrir: (id: string) => Promise<unknown>;
  renomear: (id: string, nome: string) => Promise<unknown>;
  apagar: (id: string) => Promise<unknown>;
  tentar: (f: () => Promise<unknown>) => Promise<void>;
}

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const botao = (texto: string, f: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = texto; b.onclick = f; return b; };

const GRUPOS = [['arduino', 'Exemplos com Arduino'], ['pico', 'Exemplos com Raspberry Pi Pico'], ['esp32', 'Exemplos com ESP32'], ['circuitos', 'Exemplos de circuitos e eletrônica'], ['digital', 'Exemplos de lógica digital e 8086']] as const;

/** Nome livre: "Circuito 3". */
async function proximo(base: string) {
  const nomes = new Set((await guardar.listar()).map((i) => i.nome));
  let n = 1;
  while (nomes.has(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

export function ligarInicio(a: AcoesInicio) {
  $('#emBranco').onclick = () => void a.tentar(async () => a.criar(novoProjeto(await proximo('Circuito'))));
  document.querySelectorAll<HTMLButtonElement>('[data-placa]').forEach((b) => {
    b.insertAdjacentHTML('afterbegin', miniatura({ ...novoProjeto(''), pecas: [novaPeca(b.dataset.placa!, 0, 0, [])] }));
    b.onclick = () => void a.tentar(async () => {
      const p = novoProjeto(await proximo(b.dataset.nome!));
      p.codigo = codigoVazio(b.dataset.placa!);
      p.pecas.push(novaPeca(b.dataset.placa!, 0, 0, []));
      return a.criar(p);
    });
  });
  $('#exemplos').replaceChildren(...GRUPOS.flatMap(([grupo, titulo]) => {
    const t = document.createElement('h2'), grade = document.createElement('div');
    t.textContent = titulo; grade.className = 'grade';
    grade.append(...EXEMPLOS.filter((e) => e.grupo === grupo).map((e) => {
      const p = e.projeto(), b = botao('', () => void a.tentar(() => a.criar(e.projeto())));
      b.className = 'cartao';
      b.append(cena(p), texto(p.nome, e.sobre));
      return b;
    }));
    return [t, grade];
  }));
  ligarVitrine(a);
}

export function cena(p: Projeto | null) {
  const d = document.createElement('span');
  d.className = 'cena';
  if (p?.pecas.length) d.innerHTML = miniatura(p);
  else d.textContent = p ? 'Em branco' : 'Arquivo com erro';
  return d;
}
function texto(nome: string, sobre: string) {
  const d = document.createElement('span'), n = document.createElement('b'), s = document.createElement('small');
  d.className = 'legenda'; n.textContent = nome; s.textContent = sobre;
  d.append(n, s);
  return d;
}
const quando = (t: number) => new Date(t).toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export async function mostrarProjetos(a: AcoesInicio) {
  const itens = await guardar.listar();
  $('#semProjetos').hidden = itens.length > 0;
  $('#lista').replaceChildren(...itens.map((it) => {
    const li = document.createElement('li');
    const abre = botao('', () => void a.tentar(() => a.abrir(it.id)));
    abre.className = 'cartao';
    abre.append(cena(it.projeto), texto(it.nome, quando(it.mexido)));
    const apagar = botao('Apagar', () => {
      if (apagar.textContent === 'Apagar') { apagar.textContent = 'Apagar mesmo?'; apagar.classList.add('perigo'); return; }
      void a.tentar(async () => { await a.apagar(it.id); await mostrarProjetos(a); });
    });
    const renomear = botao('Renomear', () => {
      const i = document.createElement('input');
      i.value = it.nome; i.maxLength = 80; i.setAttribute('aria-label', 'Nome do projeto');
      acoes.replaceChildren(i); i.focus(); i.select();
      i.onkeydown = (e) => { if (e.key === 'Enter') i.blur(); };
      i.onblur = () => void a.tentar(async () => {
        const nome = i.value.trim();
        if (nome && nome !== it.nome) await a.renomear(it.id, nome);
        await mostrarProjetos(a);
      });
    });
    const acoes = document.createElement('div');
    acoes.className = 'acoes';
    acoes.append(renomear, botao('Exportar', () => void a.tentar(async () => guardar.exportar(await guardar.carregar(it.id)))), apagar);
    li.append(abre, acoes);
    return li;
  }));
}
