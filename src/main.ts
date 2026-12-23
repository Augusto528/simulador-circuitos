import { basicSetup, EditorView } from 'codemirror';
import { cpp } from '@codemirror/lang-cpp';
import { compilar } from './compilador.ts';
import { Esquema } from './esquema.ts';
import { abrirCurva, TEM_CURVA } from './telaCurva.ts';
import * as guardar from './guardar.ts';
import { Osciloscopio } from './osciloscopio.ts';
import { MAX_CANAIS, TIPOS } from './pecas.ts';
import { exemploBlink, lerProjeto, novoProjeto, type Projeto } from './projeto.ts';
import { Simulacao } from './simulacao.ts';
import { lerValor, mostrarValor } from './valor.ts';
import { procurarVersao } from './versao.ts';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const erroDe = (e: unknown) => (e instanceof Error ? e.message : String(e));

let projeto: Projeto = novoProjeto('');
let id = '';
let sim: Simulacao | null = null;
let compilando = false;
const esquema = new Esquema(document.querySelector<SVGSVGElement>('#tela')!, $('#dicaPino'));
const osc = new Osciloscopio($('#painelOsc'));

/** O painel lateral mostra o que o projeto usa: osciloscópio se há canal, código se há Uno. */
function painel() {
  const canais = projeto.pecas.filter((q) => q.tipo === 'canal').length;
  $('main').toggleAttribute('data-canais', canais > 0);
  $('main').toggleAttribute('data-uno', projeto.pecas.some((q) => q.tipo === 'uno'));
  osc.configurar(projeto.osc, canais);
}
osc.aoAjustar = (o, gravacao) => {
  projeto.osc = o;
  agendar();
  if (!sim || !gravacao) return;
  if (o.doInicio) { parar(); void rodar(); return; } // o início só existe recomeçando
  sim.configurarOsc();
  osc.comecar(sim.registro);
};

function avisar(t: string) { $('#aviso').textContent = t; $('#aviso').hidden = !t; }

// ---- salvar e desfazer
let historico: string[] = [];
let agora = '';
let relogio = 0;
let pendente = false;

const foto = () => JSON.stringify({ pecas: projeto.pecas.map((q) => (q.tipo === 'botao' ? { ...q, v: {} } : q)), fios: projeto.fios });

function mudou() {
  const f = foto();
  if (f !== agora) { historico.push(agora); if (historico.length > 100) historico.shift(); agora = f; }
  $<HTMLButtonElement>('#desfazer').disabled = !historico.length;
  painel();
  agendar();
}
function agendar() {
  pendente = true;
  $('#salvo').textContent = 'Salvando…';
  clearTimeout(relogio);
  relogio = window.setTimeout(gravar, 700);
}
async function gravar() {
  if (!pendente) return;
  clearTimeout(relogio);
  pendente = false;
  try {
    await guardar.salvar(id, projeto);
    if (!pendente) $('#salvo').textContent = 'Salvo neste aparelho';
  } catch (e) {
    pendente = true;
    $('#salvo').textContent = 'Não salvo';
    avisar(`Não consegui salvar o projeto: ${erroDe(e)}. Exporte uma cópia antes de fechar.`);
  }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) void gravar(); });

$('#desfazer').onclick = () => {
  const f = historico.pop();
  if (f === undefined) return;
  parar();
  agora = f;
  Object.assign(projeto, JSON.parse(f));
  esquema.abrir(projeto); ficha(); painel();
  $<HTMLButtonElement>('#desfazer').disabled = !historico.length;
  agendar();
};

// ---- código
let trocando = false;
const editor = new EditorView({
  parent: $('#editor'),
  extensions: [basicSetup, cpp(), EditorView.updateListener.of((u) => {
    if (u.docChanged && !trocando) { projeto.codigo = u.state.doc.toString(); agendar(); }
  })],
});
function mostrarErros(erros: { linha: number; texto: string }[], bruto: string) {
  const c = $('#erros');
  c.replaceChildren();
  c.hidden = !erros.length && !bruto;
  for (const e of erros) {
    const b = document.createElement('button');
    b.textContent = `Linha ${e.linha}: ${e.texto}`;
    b.onclick = () => {
      const l = editor.state.doc.line(Math.min(editor.state.doc.lines, Math.max(1, e.linha)));
      editor.dispatch({ selection: { anchor: l.from }, effects: EditorView.scrollIntoView(l.from, { y: 'center' }) });
      editor.focus();
    };
    c.append(b);
  }
  if (!erros.length && bruto) { const p = document.createElement('pre'); p.textContent = bruto; c.append(p); }
}

// ---- abas (telas estreitas)
function aba(a: string) {
  $('main').dataset.aba = a;
  document.querySelectorAll<HTMLElement>('#abas button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.aba === a)));
}
$('#abas').onclick = (e) => { const a = (e.target as HTMLElement).dataset.aba; if (a) aba(a); };
aba('circuito');

// ---- simulação
let serial = '';
const decod = { d: new TextDecoder() };
function parar() {
  sim = null; esquema.sim = null;
  for (const q of projeto.pecas) if (q.tipo === 'botao') q.v.on = 0;
  $('#rodar').textContent = 'Rodar'; $('#rodar').classList.remove('parar');
  $('#ritmo').textContent = '';
  esquema.desenhar();
}

async function rodar() {
  if (compilando) return;
  if (sim) return parar();
  avisar(''); mostrarErros([], '');
  esquema.cancelarFio();
  const alvo = projeto;
  let hex: string | undefined;
  if (projeto.pecas.some((q) => q.tipo === 'uno')) {
    compilando = true;
    $('#rodar').textContent = 'Compilando…';
    $<HTMLButtonElement>('#rodar').disabled = true;
    const r = await compilar(projeto.codigo);
    compilando = false;
    $<HTMLButtonElement>('#rodar').disabled = false;
    $('#rodar').textContent = 'Rodar';
    if (alvo !== projeto) return; // trocou de projeto enquanto compilava
    if (!r.ok) { mostrarErros(r.erros, r.bruto); avisar('O código não compilou. Toque num erro para ir até a linha.'); aba('codigo'); return; }
    hex = r.hex;
    serial = ''; decod.d = new TextDecoder(); $('#saida').textContent = '';
    $('#salvo').title = `${r.bytes} bytes, ${Math.round(r.ms)} ms`;
  } else if (!projeto.pecas.length) return avisar('Coloque um componente para começar.');
  try {
    sim = new Simulacao(projeto, hex);
    if (sim.uno) sim.uno.aoEnviar = (b) => { serial = (serial + decod.d.decode(new Uint8Array([b]), { stream: true })).slice(-20000); };
  } catch (e) { sim = null; return avisar(erroDe(e)); }
  esquema.sim = sim;
  osc.comecar(sim.registro);
  $('#rodar').textContent = 'Parar'; $('#rodar').classList.add('parar');
  esquema.desenhar(); ficha();
  ultimo = performance.now(); janela = { real: ultimo, sim: 0 }; quadro = 0;
  requestAnimationFrame(tique);
}
$('#rodar').onclick = () => void rodar();

let ultimo = 0, quadro = 0, janela = { real: 0, sim: 0 };
let avisado = '';
function tique(t: number) {
  const s = sim;
  if (!s) return;
  // Voltar de outra aba não faz a simulação correr atrás do tempo perdido.
  const dt = Math.min(0.05, Math.max(0, (t - ultimo) / 1000));
  ultimo = t;
  const fim = performance.now() + 24;
  let n = 0;
  try {
    s.rodar(s.circ.t + dt, () => (++n & 15) === 0 && performance.now() > fim);
  } catch (e) { parar(); return avisar(erroDe(e)); }
  if (++quadro % 3 === 0) {
    s.medir();
    esquema.atualizar();
    osc.desenhar();
    const a = [...s.avisos].join(' ');
    if (a !== avisado) { avisado = a; avisar(a); }
    const pre = $('#saida');
    if (pre.textContent !== serial) {
      const noFim = pre.scrollHeight - pre.scrollTop - pre.clientHeight < 40;
      pre.textContent = serial;
      if (noFim) pre.scrollTop = pre.scrollHeight;
    }
  }
  if (t - janela.real > 1000) {
    const k = ((s.circ.t - janela.sim) / (t - janela.real)) * 1e5;
    $('#ritmo').textContent = `${s.circ.t.toFixed(0)} s${k < 95 ? `, a ${k < 1 ? k.toFixed(1) : k.toFixed(0)} % do tempo real` : ''}`;
    janela = { real: t, sim: s.circ.t };
  }
  requestAnimationFrame(tique);
}
esquema.aoAcionar = (q) => sim?.atualizar(q);

$('#enviar').onsubmit = (e) => {
  e.preventDefault();
  const i = $<HTMLInputElement>('#entrada');
  if (!sim?.uno) return avisar('Toque em Rodar antes de enviar pela serial.');
  sim.uno.receber(new TextEncoder().encode(`${i.value}\n`));
  i.value = '';
};
$('#limpar').onclick = () => { serial = ''; $('#saida').textContent = ''; };

// ---- componentes
for (const grupo of new Set(Object.values(TIPOS).map((t) => t.grupo))) {
  const h = document.createElement('h3'), d = document.createElement('div');
  h.textContent = grupo;
  for (const [k, t] of Object.entries(TIPOS)) {
    if (t.grupo !== grupo) continue;
    const b = document.createElement('button');
    b.innerHTML = `<svg viewBox="${k === 'uno' ? '-185 -115 355 230' : '-44 -42 88 84'}"><g class="peca" fill="none" stroke="#1d2b28" stroke-width="2.2">${t.desenho(Object.fromEntries(t.campos.map((c) => [c.id, c.padrao])))}</g></svg>${t.nome}`;
    b.onclick = () => {
      if (k === 'uno' && projeto.pecas.some((q) => q.tipo === 'uno')) return avisar('Este app aceita um Arduino Uno por projeto.');
      if (k === 'canal' && projeto.pecas.filter((q) => q.tipo === 'canal').length >= MAX_CANAIS) return avisar(`O osciloscópio tem ${MAX_CANAIS} canais.`);
      if (sim) parar();
      $('#paleta').hidden = true;
      esquema.adicionar(k);
    };
    d.append(b);
  }
  $('#paleta').append(h, d);
}
$('#mais').onclick = () => { $('#paleta').hidden = !$('#paleta').hidden; };
document.querySelector('#tela')!.addEventListener('pointerdown', () => { $('#paleta').hidden = true; (document.activeElement as HTMLElement | null)?.blur(); });
$('#enquadrar').onclick = () => esquema.enquadrar();

function botao(texto: string, f: () => void) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = texto; b.onclick = f;
  return b;
}
function ficha() {
  const f = $('#ficha');
  f.replaceChildren();
  const titulo = document.createElement('strong');
  f.append(titulo);
  f.hidden = false;
  if (esquema.ligando()) {
    titulo.textContent = 'Toque no outro pino. No vazio, faz uma dobra.';
    f.append(botao('Cancelar fio', () => { esquema.cancelarFio(); ficha(); }));
    return;
  }
  const q = esquema.pecaSel();
  if (!esquema.sel) { f.hidden = true; return; }
  if (!q) {
    titulo.textContent = 'Fio';
    f.append(botao('Apagar', () => { if (sim) parar(); esquema.apagarSel(); }));
    return;
  }
  const t = TIPOS[q.tipo];
  titulo.textContent = t.nome;
  for (const c of t.campos) {
    if (c.se && !c.se(q.v)) continue;
    const l = document.createElement('label');
    l.append(c.rotulo);
    const aplicar = (v: number | string) => { q.v[c.id] = v; if (sim) sim.atualizar(q.id); esquema.atualizar(); };
    if (c.opcoes) {
      const s = document.createElement('select');
      s.append(...c.opcoes.map(([k, n]) => new Option(n, k, false, q.v[c.id] === k)));
      s.onchange = () => { aplicar(s.value); mudou(); ficha(); };
      l.append(s);
    } else {
      const i = document.createElement('input');
      if (c.barra) { i.type = 'range'; i.min = '0'; i.max = '100'; i.value = String(q.v[c.id]); i.oninput = () => aplicar(Number(i.value)); i.onchange = mudou; }
      else {
        i.value = mostrarValor(Number(q.v[c.id]), c.unid, 6);
        i.onfocus = () => i.select();
        i.onchange = () => {
          const v = lerValor(i.value), ruim = v === null || (c.min !== undefined && v < c.min) || (c.max !== undefined && v > c.max);
          i.setAttribute('aria-invalid', String(ruim));
          if (ruim) return avisar(`Não entendi "${i.value}". Escreva algo como 4k7, 220 ou 100n.`);
          avisar(''); aplicar(v); i.value = mostrarValor(v, c.unid, 6); mudou();
        };
      }
      l.append(i);
    }
    f.append(l);
  }
  if (TEM_CURVA.has(q.tipo)) f.append(botao('Curva I×V', () => abrirCurva($<HTMLDialogElement>('#curva'), q, sim)));
  f.append(botao('Girar', () => esquema.girar()), botao('Apagar', () => { if (sim) parar(); esquema.apagarSel(); }));
}
$('#ficha').onsubmit = (e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); };
esquema.aoSelecionar = ficha;
esquema.aoMudar = mudou;

// ---- projetos
function usar(novoId: string, p: Projeto) {
  if (sim) parar();
  id = novoId; projeto = p;
  localStorage.setItem('ultimo', id);
  $('#nome').textContent = p.nome;
  $('#salvo').textContent = 'Salvo neste aparelho';
  historico = []; agora = foto(); $<HTMLButtonElement>('#desfazer').disabled = true;
  trocando = true;
  editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: p.codigo } });
  trocando = false;
  mostrarErros([], ''); avisar(''); serial = ''; $('#saida').textContent = '';
  esquema.abrir(p); ficha(); painel(); esquema.enquadrar();
}
async function criar(p: Projeto) {
  await gravar();
  const novo = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  await guardar.salvar(novo, p);
  usar(novo, p);
}
const dlg = $<HTMLDialogElement>('#projetos');
async function mostrarLista() {
  await gravar();
  const itens = await guardar.listar();
  $('#lista').replaceChildren(...itens.map((it) => {
    const li = document.createElement('li');
    const abre = botao(it.nome, () => void tentar(async () => { usar(it.id, await guardar.carregar(it.id)); dlg.close(); }));
    abre.className = it.id === id ? 'abre atual' : 'abre';
    const apagar = botao('Apagar', () => void tentar(async () => {
      if (apagar.textContent === 'Apagar') { apagar.textContent = 'Apagar mesmo?'; return; }
      if (it.id === id) { parar(); pendente = false; clearTimeout(relogio); }
      await guardar.apagar(it.id);
      if (it.id === id) {
        const resto = (await guardar.listar())[0];
        if (resto) usar(resto.id, await guardar.carregar(resto.id)); else await criar(novoProjeto('Meu projeto'));
      }
      await mostrarLista();
    }));
    const renomear = botao('Renomear', () => {
      const i = document.createElement('input');
      i.value = it.nome; i.maxLength = 80; i.style.flex = '1'; i.setAttribute('aria-label', 'Nome do projeto');
      abre.replaceWith(i); i.focus(); i.select();
      i.onkeydown = (e) => { if (e.key === 'Enter') i.blur(); };
      i.onblur = () => void tentar(async () => {
        const nome = i.value.trim();
        if (nome && nome !== it.nome) {
          const p = it.id === id ? projeto : await guardar.carregar(it.id);
          p.nome = nome;
          await guardar.salvar(it.id, p);
          if (it.id === id) $('#nome').textContent = nome;
        }
        await mostrarLista();
      });
    });
    li.append(abre, renomear, botao('Exportar', () => void tentar(async () => guardar.exportar(await guardar.carregar(it.id)))), apagar);
    return li;
  }));
}
async function tentar(f: () => Promise<unknown>) {
  try { await f(); } catch (e) { dlg.close(); avisar(erroDe(e)); }
}
$('#abrirProjetos').onclick = () => void tentar(async () => { await mostrarLista(); dlg.showModal(); });
$('#fecharProjetos').onclick = () => dlg.close();
$('#novo').onclick = () => void tentar(async () => { await criar(novoProjeto(`Projeto de ${new Date().toLocaleDateString('pt-BR')}`)); dlg.close(); });
$('#abrirArquivo').onclick = () => $('#arquivo').click();
$<HTMLInputElement>('#arquivo').onchange = (e) => void tentar(async () => {
  const i = e.target as HTMLInputElement, a = i.files?.[0];
  if (!a) return;
  const texto = await a.text();
  i.value = '';
  await criar(lerProjeto(texto));
  dlg.close();
});

// ---- versão nova
void procurarVersao().then((v) => {
  if (!v) return;
  const a = document.querySelector<HTMLAnchorElement>('#versao a')!;
  a.href = v.url; a.textContent = `Versão ${v.versao} disponível. Toque para baixar.`;
  document.querySelector<HTMLButtonElement>('#versao button')!.onclick = () => { $('#versao').hidden = true; };
  $('#versao').hidden = false;
});

// ---- início
void (async () => {
  const itens = await guardar.listar();
  const quer = localStorage.getItem('ultimo');
  for (const it of [...itens.filter((k) => k.id === quer), ...itens]) {
    try { usar(it.id, await guardar.carregar(it.id)); return; } catch { /* tenta o próximo; o ilegível fica na lista */ }
  }
  await criar(exemploBlink());
})().catch((e) => avisar(`Não consegui abrir os projetos: ${erroDe(e)}`));
