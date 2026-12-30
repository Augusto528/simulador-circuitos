import { ajustes, aoAjustar } from './ajustes.ts';
import './telaAjustes.ts';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { basicSetup, EditorView } from 'codemirror';
import { Compartment, EditorState } from '@codemirror/state';
import { EEPROMMemoryBackend } from 'avr8js';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import { cpp } from '@codemirror/lang-cpp';
import { python } from '@codemirror/lang-python';
import { codigoVazio, emPython, intocado } from './exemplos.ts';
import { carregarFirmware, type ProgramaPico } from './pico.ts';
import { carregarEsp32, Esp32, type ProgramaEsp32 } from './esp32.ts';
import { MicroPython } from './micropython.ts';
import { GRAVAVEIS } from './gravador.ts';
import { abrirUsb } from './telaUsb.ts';
import { ligarPagina } from './telaPagina.ts';
import { ligarMqtt } from './telaMqtt.ts';
import { usaMqtt, usaWifi } from './wifi.ts';
import { TelaAnalise } from './telaAnalise.ts';
import { compilar, NOME_ABA, type Aba, type ErroLinha } from './compilador.ts';
import { ehArduino, traduzir, type Traduzido } from './tradutor.ts';
import { Depuracao } from './depurar.ts';
import { fichaFio, lerFio } from './telaFio.ts';
import { ligarDivisores } from './divisores.ts';
import { Esquema } from './esquema.ts';
import { abrirComponentes } from './telaComponente.ts';
import { abrirCurva, TEM_CURVA, TRANSISTOR } from './telaCurva.ts';
import * as guardar from './guardar.ts';
import { abrirParte, ligarEstudos, voltarLicao } from './telaEstudos.ts';
import { ligarMatematica } from './telaMatematica.ts';
import { ligarInicio, mostrarProjetos, type AcoesInicio } from './inicio.ts';
import { Osciloscopio } from './osciloscopio.ts';
import { circuitoEmPng } from './imagem.ts';
import { lerCopia } from './copia.ts';
import { ligarPaleta } from './paleta.ts';
import { MAX_CANAIS, MAX_SONDAS, TIPOS } from './pecas.ts';
import { importar } from './importar.ts';
import { colorir } from './fios.ts';
import { CORES_FIO, novoProjeto, type Projeto } from './projeto.ts';
import { doDos, montar, type Programa } from './montador.ts';
import { Simulacao } from './simulacao.ts';
import { CHIPS } from './chips.ts';
import { Uno } from './uno.ts';
import { assembly, depuravel, linhasParadas, marcarLinha, Tela8086 } from './tela8086.ts';
import { lerValor, mostrarValor } from './valor.ts';
import { procurarVersao } from './versao.ts';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const erroDe = (e: unknown) => (e instanceof Error ? e.message : String(e));

let projeto: Projeto = novoProjeto('');
let id = '';
let sim: Simulacao | null = null;
let compilando = false;
/** Código que está na placa simulada e por que o último não rodou. */
let naPlaca = '', falhou = '';
/** Dura enquanto o projeto está aberto, como na placa sem trocar o chip. */
let eeprom = new EEPROMMemoryBackend(1024);
const esquema = new Esquema(document.querySelector<SVGSVGElement>('#tela')!, $('#dicaPino'));
const osc = new Osciloscopio($('#painelOsc'));
const cpu = new Tela8086($('#painelCpu'));
const analise = new TelaAnalise($('#painelAnalise'), (m) => esquema.marcar(m), (p) => void tentar(() => criar(p)));

/** O painel lateral mostra o que o projeto usa: osciloscópio se há canal, código se há Uno. */
function painel() {
  const canais = projeto.pecas.filter((q) => q.tipo === 'canal').length, sondas = projeto.pecas.filter((q) => q.tipo === 'sonda').length;
  $('main').toggleAttribute('data-canais', canais + sondas > 0);
  $('main').toggleAttribute('data-uno', projeto.pecas.some((q) => TIPOS[q.tipo].placa));
  $('main').toggleAttribute('data-usb', projeto.pecas.some((q) => gravavel(q.tipo)));
  const asm = projeto.pecas.some((q) => /^m8086/.test(q.tipo));
  const uno = !asm && $('main').hasAttribute('data-uno');
  if (!uno && $('main').hasAttribute('data-depurar')) depurando(false);
  const pico = projeto.pecas.some((q) => emPython(q.tipo)), ino = pico && ehArduino(projeto.codigo);
  if (asm !== $('main').hasAttribute('data-asm') || pico !== $('main').hasAttribute('data-pico') || ino !== $('main').hasAttribute('data-ino')) {
    for (const e of ['main', 'header']) { $(e).toggleAttribute('data-asm', asm); $(e).toggleAttribute('data-pico', pico); $(e).toggleAttribute('data-ino', ino); }
    if (pico) depurando(false); else listarArquivos();
    editor.dispatch({ effects: lingua.reconfigure(linguagem()) });
    $('[data-aba=serial]').textContent = asm ? 'Saída' : 'Serial';
    $<HTMLInputElement>('#entrada').placeholder = asm ? 'Teclas para o programa' : pico ? 'Enviar para o Python' : 'Enviar para o Arduino';
    $('[data-aba=cpu]').textContent = asm ? 'CPU' : 'Depurar';
    mostrarCpu(false);
  }
  redeNaTela();
  $('#convite').hidden = projeto.pecas.length > 0;
  osc.configurar(projeto.osc, canais, sondas);
  analise.mostrar(projeto);
}
osc.aoAjustar = (o, gravacao) => {
  projeto.osc = o;
  agendar();
  if (!sim || !gravacao) return;
  if (o.doInicio) { parar(); void rodar(); return; } // o início só existe recomeçando
  sim.configurarOsc();
  osc.comecar(sim.registro);
};

// ---- página da placa
const redeDaPlaca = () => (sim?.uno instanceof Esp32 ? sim.uno.rede : undefined), pagina = ligarPagina($('#pagina'), redeDaPlaca), mqtt = ligarMqtt($('#mqtt'), () => redeDaPlaca()?.mqtt);
const VISTAS = ['serial', 'pagina', 'mqtt'], botoesRede = document.querySelectorAll<HTMLButtonElement>('#painelSerial .modos button');
function verRede(vista: string) {
  $('main').dataset.vista = vista;
  botoesRede.forEach((b, i) => b.setAttribute('aria-pressed', String(VISTAS[i] === vista)));
  mqtt.ver(vista === 'mqtt');
}
botoesRede.forEach((b, i) => { b.onclick = () => verRede(VISTAS[i]); });
function redeNaTela() {
  const tem = projeto.pecas.some((q) => q.tipo.startsWith('esp32')) && (usaWifi(projeto.codigo, projeto.abas) || /#\s*include\s*<WiFi\.h>/.test(projeto.codigo));
  $('main').toggleAttribute('data-rede', tem);
  botoesRede[2].hidden = !usaMqtt(projeto.codigo, projeto.abas);
  if (!tem || (botoesRede[2].hidden && $('main').dataset.vista === 'mqtt')) verRede('serial');
}
pagina.limpar();

function avisar(t: string) { $('#aviso').textContent = t; $('#aviso').hidden = !t; }

// ---- salvar e desfazer
let historico: string[] = [], futuro: string[] = [];
let agora = '';
let relogio = 0;
let pendente = false;

const foto = () => JSON.stringify({ pecas: projeto.pecas.map((q) => (TIPOS[q.tipo].aperta ? { ...q, v: { ...q.v, on: 0 } } : q)), fios: projeto.fios });

function mudou() {
  const f = foto();
  if (f !== agora) { historico.push(agora); if (historico.length > 100) historico.shift(); agora = f; futuro = []; }
  botoesHistorico();
  painel();
  agendar();
}
function agendar() {
  estado();
  pendente = true;
  $('#salvo').textContent = 'Salvando…';
  clearTimeout(relogio);
  relogio = window.setTimeout(gravar, 700);
}
/** Uma gravação de cada vez: quem chega no meio espera a que está em curso. */
let gravando: Promise<void> = Promise.resolve();
const gravar = () => (gravando = gravando.then(gravarJa));
async function gravarJa() {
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

function botoesHistorico() { $<HTMLButtonElement>('#desfazer').disabled = !historico.length; $<HTMLButtonElement>('#refazer').disabled = !futuro.length; }
/** Tira uma foto de `de` e guarda a atual em `para`: desfazer e refazer são o mesmo caminho nos dois sentidos. */
function voltar(de: string[], para: string[]) {
  const f = de.pop();
  if (f === undefined) return;
  parar();
  para.push(agora); agora = f;
  Object.assign(projeto, JSON.parse(f));
  esquema.abrir(projeto); ficha(); painel(); botoesHistorico();
  agendar();
}
$('#desfazer').onclick = () => voltar(historico, futuro);
$('#refazer').onclick = () => voltar(futuro, historico);

// ---- código
const cores = syntaxHighlighting(HighlightStyle.define([
  { tag: [tags.keyword, tags.processingInstruction], color: 'var(--c-chave)', fontWeight: '700' }, { tag: tags.typeName, color: 'var(--c-tipo)' },
  { tag: [tags.string, tags.character], color: 'var(--c-texto)' }, { tag: [tags.number, tags.bool], color: 'var(--c-num)' },
  { tag: tags.atom, color: 'var(--c-num)' }, { tag: tags.labelName, color: 'var(--c-nome)', fontWeight: '700' },
  { tag: tags.comment, color: 'var(--c-nota)' }, { tag: tags.function(tags.variableName), color: 'var(--c-nome)' },
]));
const lingua = new Compartment(), quebra = new Compartment(), quebrar = () => (ajustes.quebra === 'sim' ? EditorView.lineWrapping : []);
const linguagem = () => ($('main').hasAttribute('data-asm') ? assembly : $('main').hasAttribute('data-ino') ? cpp() : $('main').hasAttribute('data-pico') ? python() : [cpp(), depuravel]);
const novoEstado = (texto: string) => EditorState.create({ doc: texto, extensions: [basicSetup, lingua.of(linguagem()), quebra.of(quebrar()), cores, EditorView.updateListener.of((u) => {
  levarParadas();
  if (!u.docChanged) return;
  const a = projeto.abas?.find((k) => k.nome === arquivo);
  if (a) a.codigo = u.state.doc.toString(); else projeto.codigo = u.state.doc.toString();
  falhou = ''; agendar();
  // Um sketch do Arduino numa placa com Python troca as cores do editor; dentro do aviso de mudança isso não pode ser feito.
  if (!a && $('main').hasAttribute('data-pico') && ehArduino(projeto.codigo) !== $('main').hasAttribute('data-ino')) setTimeout(painel);
})] });
const editor = new EditorView({ parent: $('#editor') });
aoAjustar(() => { editor.dispatch({ effects: quebra.reconfigure(quebrar()) }); editor.requestMeasure(); if (projeto.pecas.length) esquema.ajustado(); });

// ---- arquivos do sketch: cada um com o seu desfazer e os seus pontos de parada
let arquivo = 'sketch';
const guardados = new Map<string, EditorState>();
function abrirArquivo(nome: string) {
  if (nome === arquivo) return;
  guardados.set(arquivo, editor.state);
  arquivo = nome;
  editor.setState(guardados.get(nome) ?? novoEstado(projeto.abas?.find((a) => a.nome === nome)?.codigo ?? projeto.codigo));
  editor.dispatch({ effects: quebra.reconfigure(quebrar()) }); // o ajuste pode ter mudado com a aba fechada
  marcada = 0;
  listarArquivos();
}
function listarArquivos() {
  const c = $('#arquivos'), nomes = ['sketch', ...(projeto.abas ?? []).map((a) => a.nome)];
  const abas = nomes.map((n) => { const b = botao(n === 'sketch' && $('main').hasAttribute('data-pico') && !$('main').hasAttribute('data-ino') ? 'main.py' : n, () => abrirArquivo(n)); b.setAttribute('aria-pressed', String(n === arquivo)); return b; });
  const nova = botao('+ Aba', () => {
    const i = document.createElement('input');
    const py = $('main').hasAttribute('data-pico') && !$('main').hasAttribute('data-ino'), fim = py ? '.py' : '.h ou .cpp';
    i.placeholder = py ? 'sensor.py' : 'sensor.h'; i.autocapitalize = 'none'; i.autocomplete = 'off'; i.setAttribute('aria-label', `Nome da aba, terminado em ${fim}`);
    nova.replaceWith(i); i.focus();
    i.onkeydown = (e) => { if (e.key === 'Enter') i.blur(); };
    i.onblur = () => {
      const nome = i.value.trim();
      if (nome && (!NOME_ABA.test(nome) || nome.endsWith('.py') !== py || nome === 'main.py')) avisar(`O nome da aba precisa terminar em ${fim}, sem espaço nem acento.`);
      else if (nomes.includes(nome)) avisar(`Já existe uma aba ${nome}.`);
      else if (nome) {
        avisar('');
        (projeto.abas ??= []).push({ nome, codigo: py ? '' : nome.endsWith('.h') ? '#pragma once\n#include <Arduino.h>\n\n' : `#include <Arduino.h>\n${nomes.includes(nome.replace('.cpp', '.h')) ? `#include "${nome.replace('.cpp', '.h')}"\n` : ''}\n` });
        agendar(); abrirArquivo(nome);
        return;
      }
      listarArquivos();
    };
  });
  const apagar = botao('Apagar aba', () => {
    if (apagar.textContent === 'Apagar aba') { apagar.textContent = 'Apagar mesmo?'; apagar.classList.add('perigo'); return; }
    const some = arquivo;
    projeto.abas = projeto.abas?.filter((a) => a.nome !== some);
    abrirArquivo('sketch'); guardados.delete(some); listarArquivos(); agendar();
  });
  const dep = botao('Depurar', () => { depurando(!$('main').hasAttribute('data-depurar')); if ($('main').hasAttribute('data-depurar') && document.documentElement.dataset.modo === 'abas') aba('cpu'); });
  dep.className = 'dep'; dep.setAttribute('aria-pressed', String($('main').hasAttribute('data-depurar')));
  const usb = botao(noIos ? 'Exportar para gravar no computador' : 'Gravar em placa real (USB)', () => void tentar(gravarNaPlaca));
  usb.className = 'paraPlaca';
  const ver = $('main').hasAttribute('data-ino') ? [botao('Ver em Python', () => { const t = emPy(); if (t) verPython(t); })] : [];
  c.replaceChildren(...abas, nova, ...(arquivo === 'sketch' ? [] : [apagar]), dep, ...ver, usb);
}
/** O que vai para uma placa com MicroPython: o próprio código, ou o sketch do Arduino traduzido. Sem tradução, mostra os erros. */
function emPy(): { codigo: string; abas: Aba[]; linhas?: (Traduzido & { ok: true })['linhas'] } | undefined {
  if (!ehArduino(projeto.codigo)) return { codigo: projeto.codigo, abas: projeto.abas ?? [] };
  const t = traduzir(projeto.codigo, projeto.abas);
  if (t.ok) return t;
  mostrarErros(t.erros, ''); falhou = 'Esta placa roda Python, e uma parte do sketch não tem tradução. Toque num aviso para ir até a linha.'; estado(); aba('codigo');
}
function verPython(t: { codigo: string; abas: Aba[] }) {
  const d = $<HTMLDialogElement>('#emPython');
  d.querySelector('pre')!.textContent = t.codigo;
  d.querySelector<HTMLButtonElement>('.copia')!.onclick = () => {
    d.close();
    void tentar(() => criar({ ...structuredClone(projeto), nome: `${projeto.nome} em Python`.slice(0, 80), codigo: t.codigo, abas: t.abas }));
  };
  d.showModal();
}
// O iOS não deixa apps conversarem com placas pela USB; de lá sai o arquivo pronto para o computador gravar.
const noIos = Capacitor.getPlatform() === 'ios';
const gravavel = (placa: string) => !!GRAVAVEIS[placa] || emPython(placa);
async function gravarNaPlaca() {
  const alvo = projeto, { tipo } = projeto.pecas.find((q) => gravavel(q.tipo))!;
  if (sim) parar();
  const py = emPython(tipo) ? emPy() : { codigo: projeto.codigo, abas: projeto.abas ?? [] };
  if (!py) return;
  const compilarAlvo = async () => {
    mostrarErros([], '');
    const r = await compilar(alvo.codigo, alvo.abas, tipo);
    if (r.ok) return r.hex;
    mostrarErros(r.erros, r.bruto); avisar('O código não compilou. Toque num erro para ir até a linha.'); aba('codigo');
  };
  if (!noIos) return abrirUsb({ placa: tipo, codigo: py.codigo, abas: py.abas, compilar: compilarAlvo });
  if (emPython(tipo)) return guardar.compartilharArquivos(alvo.nome, [{ nome: 'main.py', dados: py.codigo }, ...py.abas.map((a) => ({ nome: a.nome, dados: a.codigo }))]);
  const hex = await compilarAlvo();
  if (hex !== undefined) await guardar.compartilhar(alvo.nome, hex, 'hex');
}
function depurando(sim: boolean) {
  for (const e of ['main', 'header']) $(e).toggleAttribute('data-depurar', sim);
  if (!sim && $('main').dataset.aba === 'cpu') aba('codigo');
  listarArquivos(); mostrarCpu(false);
}
/** Passa à placa os pontos de parada de todas as abas. */
function levarParadas() {
  const u = sim?.uno;
  if (!u) return;
  if (u instanceof MicroPython) return;
  if (!(u instanceof Uno)) { u.paradas = linhasParadas(editor.state); return; }
  guardados.set(arquivo, editor.state);
  u.parar([...guardados].flatMap(([aba, e]) => [...linhasParadas(e)].map((linha) => ({ aba, linha }))));
}
function mostrarErros(erros: ErroLinha[], bruto: string) {
  const c = $('#erros');
  c.replaceChildren();
  c.hidden = !erros.length && !bruto;
  for (const e of erros) {
    const b = document.createElement('button');
    b.textContent = `${e.aba ? `${e.aba}, linha` : 'Linha'} ${e.linha}: ${e.texto}`;
    b.onclick = () => {
      abrirArquivo(e.aba ?? 'sketch');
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
  document.querySelector(`#abas [data-aba=${a}]`)?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
ligarDivisores(() => esquema.enquadrar());
$('#abas').onclick = (e) => { const a = (e.target as HTMLElement).dataset.aba; if (a === 'analise' && !analise.aberta) analisar(true); else if (a) aba(a); };
aba('circuito');
function analisar(abre: boolean) {
  analise.aberta = abre;
  $('main').toggleAttribute('data-analise', abre);
  $('#analisar').setAttribute('aria-pressed', String(abre));
  analise.mostrar(projeto);
  if (abre && document.documentElement.dataset.modo === 'abas') aba('analise');
}
$('#analisar').onclick = () => analisar(!analise.aberta);

// ---- simulação
const fonte = () => JSON.stringify([projeto.codigo, projeto.abas ?? []]);
/** Faixa embaixo do cabeçalho: diz sempre o que está acontecendo e o que tocar. */
function estado() {
  const placa = projeto.pecas.find((q) => TIPOS[q.tipo].placa), u = sim?.uno;
  const curto = document.documentElement.dataset.modo === 'abas'; // no celular a faixa cabe numa linha
  let e = 'parado', t = curto ? 'Parado' : placa ? 'Parado. Toque em Rodar para pôr o código na placa simulada.' : 'Parado. Toque em Rodar para ligar o circuito.', botao = '';
  if (compilando) { e = 'espera'; t = placa && emPython(placa.tipo) ? 'Ligando a placa simulada…' : 'Compilando o código…'; }
  else if (sim && placa && naPlaca !== fonte()) { e = 'atencao'; t = curto ? 'O código mudou' : 'Você mudou o código, mas a placa ainda roda o anterior.'; botao = 'Rodar o novo'; }
  else if (falhou) { e = 'erro'; t = falhou; }
  else if (sim?.kit?.fim) { e = 'parado'; t = 'O programa terminou.'; }
  else if (u?.pausada) { e = 'espera'; t = curto ? 'Pausado' : 'Programa pausado. Toque em Continuar no painel Depurar.'; }
  else if (sim && u) { const r = sim.resumoSaidas(); e = r.alerta ? 'atencao' : 'rodando'; t = curto ? r.curto : `Rodando o seu código. ${r.texto}`; }
  else if (sim) { e = 'rodando'; t = 'Circuito ligado.'; }
  const c = $('#estado'), s = c.querySelector('span')!, b = c.querySelector('button')!;
  c.dataset.e = e;
  if (s.textContent !== t) s.textContent = t;
  if (b.textContent !== botao) b.textContent = botao;
  b.hidden = !botao;
}
$('#estado button').onclick = () => { parar(); void rodar(); };
let relogioPino = 0;
esquema.aoTocarPino = () => {
  const t = 'Para mudar os fios, toque em Parar. Rodando, o pino só mostra a tensão.';
  avisar(t); clearTimeout(relogioPino);
  relogioPino = window.setTimeout(() => { if ($('#aviso').textContent === t) avisar(avisado); }, 5000);
};
let serial = '';
const decod = { d: new TextDecoder() };
function parar() {
  cancelAnimationFrame(proximo);
  sim = null; esquema.sim = null; falhou = ''; pagina.limpar(); mqtt.limpar();
  for (const q of projeto.pecas) if (TIPOS[q.tipo].aperta) q.v.on = 0;
  $('#rodar').textContent = 'Rodar'; $('#rodar').classList.remove('parar');
  $('#ritmo').textContent = '';
  seguir(0); mostrarCpu(false);
  if (esquema.sel && 'fio' in esquema.sel) lerFio(null, false);
  esquema.desenhar(); estado();
}

/** Linha marcada no editor enquanto o programa está parado. */
let marcada = 0;
function seguir(l: number) {
  if (l === marcada) return;
  marcada = l;
  const doc = editor.state.doc, e = [marcarLinha.of(l)];
  editor.dispatch({ effects: l > 0 && l <= doc.lines ? [...e, EditorView.scrollIntoView(doc.line(l).from, { y: 'nearest', yMargin: 60 })] : e });
}
/** Mostra o estado do programa depois de um passo ou de uma pausa. */
function mostrarCpu(passo: boolean) {
  const u = sim?.uno, k = sim?.kit;
  $<HTMLButtonElement>('#continuar').disabled = !u || !!k?.fim;
  $('#continuar').textContent = !u || u.pausada ? 'Continuar' : 'Pausar';
  if (u instanceof Uno) { if (u.pausada && u.linha) abrirArquivo(u.linha.aba); seguir(u.pausada ? u.linha?.linha ?? 0 : 0); cpu.desenharUno(u); return; }
  if (!k) { if ($('main').hasAttribute('data-asm')) cpu.desenhar(undefined); else cpu.desenharUno(undefined); return; }
  seguir(k.pausada && !k.fim ? k.linha : 0);
  cpu.desenhar(k, passo);
}
/** Um passo; `porCima` executa a rotina chamada inteira. */
async function passo(porCima: boolean) {
  if (!sim) { await rodar(true); return; }
  const u = sim.uno;
  if (u instanceof Uno) { if (u.pausada) u.proximaLinha(porCima); else pausarUno(u); mostrarCpu(true); return; }
  const k = sim.kit;
  if (!k || k.fim) return;
  if (!k.pausada) k.pausada = true;
  else try {
    const c = k.cpu, [sp, seg] = [c.r[4], c.s[1]], op = c.ler8(seg, c.ip), volta = c.ip + ({ 0xe8: 3, 0x9a: 5, 0xe2: 2 }[op] ?? 0), fim = performance.now() + 1500;
    sim.passo();
    // CALL e LOOP: segue até a instrução de baixo, sem travar a tela se ela nunca chegar.
    if (porCima && volta !== c.ip && [0xe8, 0x9a, 0xe2].includes(op)) while (!(c.s[1] === seg && c.ip === volta && c.r[4] === sp) && !k.fim && !k.esperando && !c.parada && !k.paradas.has(k.linha) && performance.now() < fim) sim.passo();
  } catch (e) { parar(); return avisar(erroDe(e)); }
  mostrarCpu(true);
}
/** Para na próxima linha do sketch; se ela não vier (preso numa biblioteca), o segundo toque para onde estiver. */
function pausarUno(u: Uno) {
  if (u.pedidoDePausa) { u.linha = undefined; u.pausada = true; } else { u.linha = undefined; u.proximaLinha(false); }
}
$('#passo').onclick = () => void passo(false);
$('#porCima').onclick = () => void passo(true);
$('#continuar').onclick = () => {
  const k = sim?.uno;
  if (!k) return;
  if (!(k instanceof Uno)) k.pausada = !k.pausada; else if (k.pausada) k.continuar(); else pausarUno(k);
  mostrarCpu(k.pausada);
};

async function rodar(passoAPasso = false) {
  if (compilando) return;
  if (sim) return parar();
  avisado = ''; avisar(''); mostrarErros([], ''); falhou = '';
  esquema.cancelarFio();
  const alvo = projeto, codigoNovo = fonte();
  let programa: string | Programa | ProgramaPico | ProgramaEsp32 | undefined, elf: Uint8Array | undefined;
  if (projeto.pecas.some((q) => /^m8086/.test(q.tipo))) {
    const r = montar(projeto.codigo);
    if (!r.ok) { mostrarErros(r.erros, ''); falhou = 'O programa não montou e nada está rodando. Toque num erro para ir até a linha.'; estado(); aba('codigo'); return; }
    programa = r.prog;
    serial = ''; $('#saida').textContent = '';
    $('#salvo').title = `${r.prog.bytes} bytes, sintaxe ${r.prog.nasm ? 'NASM' : 'MASM'}`;
  } else if (projeto.pecas.some((q) => emPython(q.tipo))) {
    const py = emPy();
    if (!py) return;
    linhasPy = py.linhas;
    compilando = true;
    $('#rodar').textContent = 'Ligando…'; estado();
    const { codigo, abas } = py, esp = projeto.pecas.find((q) => q.tipo.startsWith('esp32'));
    try {
      programa = esp ? { esp32: await carregarEsp32(esp.tipo), codigo, abas } : { firmware: await carregarFirmware(), codigo, abas };
      if (esp) await new Promise((r) => setTimeout(r, 30)); // ligar prende a tela por um instante: o texto do botão precisa aparecer antes
    } catch (e) { return avisar(erroDe(e)); } finally { compilando = false; $('#rodar').textContent = 'Rodar'; estado(); }
    if (alvo !== projeto || !$('#inicio').hidden) return;
    serial = ''; decod.d = new TextDecoder(); $('#saida').textContent = '';
  } else if (projeto.pecas.some((q) => TIPOS[q.tipo].placa)) {
    compilando = true;
    $('#rodar').textContent = 'Compilando…'; estado();
    $<HTMLButtonElement>('#rodar').disabled = true;
    const { tipo } = projeto.pecas.find((q) => TIPOS[q.tipo].placa)!;
    let r: Awaited<ReturnType<typeof compilar>>;
    try { r = await compilar(projeto.codigo, projeto.abas, tipo); } catch (e) { return avisar(erroDe(e)); } finally {
      compilando = false;
      $<HTMLButtonElement>('#rodar').disabled = false;
      $('#rodar').textContent = 'Rodar'; estado();
    }
    if (alvo !== projeto || !$('#inicio').hidden) return; // trocou de projeto ou voltou ao início enquanto compilava
    if (!r.ok) { mostrarErros(r.erros, r.bruto); falhou = 'O código não compilou e nada está rodando. Toque num erro para ir até a linha.'; estado(); aba('codigo'); return; }
    programa = r.hex; elf = r.elf;
    if (eeprom.memory.length !== CHIPS[tipo].eeprom) eeprom = new EEPROMMemoryBackend(CHIPS[tipo].eeprom);
    serial = ''; decod.d = new TextDecoder(); $('#saida').textContent = '';
    $('#salvo').title = `${r.bytes} bytes, ${Math.round(r.ms)} ms`;
  } else if (!projeto.pecas.length) return avisar('Coloque um componente para começar.');
  try {
    sim = new Simulacao(projeto, programa, eeprom);
    const k = sim.kit;
    if (k) {
      k.pausada = passoAPasso;
      k.aoEnviar = (b) => { serial = b === 8 ? serial.slice(0, -1) : b === 12 ? '' : b === 13 || b === 7 ? serial : (serial + (b === 10 ? '\n' : doDos(b))).slice(-20000); };
    } else if (sim.uno instanceof Uno || sim.uno instanceof MicroPython) {
      if (sim.uno instanceof Uno) { sim.uno.depuracao = new Depuracao(elf!); if (passoAPasso) sim.uno.proximaLinha(false); }
      sim.uno.aoEnviar = (b) => { serial = (serial + decod.d.decode(new Uint8Array([b]), { stream: true })).slice(-20000); };
    }
    levarParadas();
  } catch (e) { sim = null; $('#rodar').textContent = 'Rodar'; return avisar(erroDe(e)); }
  esquema.sim = sim; naPlaca = codigoNovo; redeNaTela();
  osc.comecar(sim.registro);
  $('#rodar').textContent = 'Parar'; $('#rodar').classList.add('parar');
  esquema.desenhar(); ficha(); mostrarCpu(true); estado();
  ultimo = performance.now(); janela = { real: ultimo, sim: 0 }; quadro = 0;
  proximo = requestAnimationFrame(tique);
}
$('#rodar').onclick = () => void rodar();

/** Linha do sketch de cada linha do Python que está na placa. */
let linhasPy: (Traduzido & { ok: true })['linhas'] | undefined;
let ultimo = 0, quadro = 0, proximo = 0, janela = { real: 0, sim: 0 };
let avisado = '';
function tique(t: number) {
  const s = sim;
  if (!s) return;
  // Voltar de outra aba não faz a simulação correr atrás do tempo perdido.
  const dt = Math.min(0.05, Math.max(0, (t - ultimo) / 1000));
  ultimo = t;
  const fim = performance.now() + 24;
  let n = 0;
  const placa = s.uno, parado = placa?.pausada;
  if (!parado) try {
    s.rodar(s.circ.t + dt, () => (++n & 15) === 0 && performance.now() > fim);
  } catch (e) { parar(); return avisar(erroDe(e)); }
  if (placa && !parado && (placa.pausada || (quadro % 6 === 0 && $('#painelCpu').offsetParent))) mostrarCpu(placa.pausada);
  if (placa instanceof MicroPython && placa.erro) { const e = placa.erro, de = e.aba ? undefined : linhasPy?.[e.linha - 1]; mostrarErros([de ? { ...de, texto: e.texto } : e], ''); falhou = 'O programa parou com um erro. Toque nele para ir até a linha.'; placa.erro = undefined; }
  if (++quadro % 3 === 0) {
    s.medir();
    esquema.atualizar();
    osc.desenhar(); estado();
    if (esquema.sel && 'fio' in esquema.sel) lerFio(s.leituraFio(), true);
    const a = [...s.avisos].join(' ');
    if (a !== avisado) { avisado = a; avisar(a); }
    const pre = $('#saida');
    if (pre.textContent !== serial) {
      const noFim = pre.scrollHeight - pre.scrollTop - pre.clientHeight < 40;
      pre.textContent = serial;
      if (noFim) pre.scrollTop = pre.scrollHeight;
    }
  }
  if (parado) { $('#ritmo').textContent = ''; janela = { real: t, sim: s.circ.t }; }
  else if (t - janela.real > 1000) {
    const k = ((s.circ.t - janela.sim) / (t - janela.real)) * 1e5;
    $('#ritmo').textContent = `${s.circ.t.toFixed(0)} s${k < 95 ? `, a ${k < 1 ? k.toFixed(1).replace('.', ',') : k.toFixed(0)} % do tempo real` : ''}`;
    janela = { real: t, sim: s.circ.t };
  }
  proximo = requestAnimationFrame(tique);
}
esquema.aoAcionar = (q) => sim?.atualizar(q);

$('#enviar').onsubmit = (e) => {
  e.preventDefault();
  const i = $<HTMLInputElement>('#entrada');
  if (!sim?.uno) return avisar('Toque em Rodar antes de enviar.');
  if (sim.kit) teclar(i.value); else sim.uno.receber(new TextEncoder().encode(`${i.value}\n`));
  i.value = '';
};
const teclar = (t: string) => sim?.kit?.receber(Uint8Array.from(t, (c) => c.charCodeAt(0) & 0xff));
$('#teclaEnter').onclick = () => { if (!sim?.kit) return avisar('Toque em Rodar antes de enviar.'); teclar('\r'); };
$('#limpar').onclick = () => { serial = ''; $('#saida').textContent = ''; };

// ---- componentes
function adicionar(k: string) {
  const conta = (t: string) => projeto.pecas.filter((q) => q.tipo === t).length;
  if (TIPOS[k].placa && projeto.pecas.some((q) => TIPOS[q.tipo].placa)) return avisar('Este app aceita uma placa por projeto.');
  if (k === 'canal' && conta(k) >= MAX_CANAIS) return avisar(`O osciloscópio tem ${MAX_CANAIS} canais.`);
  if (k === 'sonda' && conta(k) >= MAX_SONDAS) return avisar(`O analisador lógico tem ${MAX_SONDAS} pontas.`);
  if (sim) parar();
  $('#paleta').hidden = true;
  if (TIPOS[k].placa && intocado(projeto.codigo)) { abrirArquivo('sketch'); editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: codigoVazio(k) } }); }
  paleta.usou(k);
  selecionando(false);
  esquema.adicionar(k);
}
const paleta = ligarPaleta($('#paleta'), {
  adicionar, noProjeto: () => projeto.pecas.map((q) => q.tipo),
  criar: () => { $('#paleta').hidden = true; abrirComponentes($<HTMLDialogElement>('#componente'), { por: adicionar, abrir: (p) => void tentar(() => criar(p)) }); },
});
$('#mais').onclick = () => { $('#paleta').hidden = !$('#paleta').hidden; if (!$('#paleta').hidden) paleta.abrir(); };
function selecionando(liga: boolean) {
  if (liga) esquema.cancelarFio();
  esquema.varias = liga;
  $('#selecionar').setAttribute('aria-pressed', String(liga));
  esquema.escolher(esquema.escolhidas());
}
$('#selecionar').onclick = () => { $('#paleta').hidden = true; selecionando(!esquema.varias); };
$('#imagem').onclick = () => void tentar(async () => guardar.compartilharArquivos(projeto.nome, [{ nome: `${guardar.limpar(projeto.nome)}.png`, dados: await circuitoEmPng(document.querySelector<SVGSVGElement>('#tela')!), binario: true }]));
$('#painelOsc .csv').onclick = () => void tentar(async () => {
  const c = osc.csv();
  if (!c) throw new Error('Ainda não há sinal para salvar. Toque em Rodar.');
  await guardar.compartilhar(`${projeto.nome} sinais`, c, 'csv');
});
document.querySelector('#tela')!.addEventListener('pointerdown', () => { $('#paleta').hidden = true; (document.activeElement as HTMLElement | null)?.blur(); });
$('#enquadrar').onclick = () => esquema.enquadrar();

function botao(texto: string, f: () => void) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = texto; b.onclick = f;
  return b;
}
const ICONES = { girar: 'M19 8a8 8 0 1 0 1 6M20 3v5h-5', duplicar: 'M8 8h12v12H8zM4 16V4h12', apagar: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5' };
function comIcone(icone: keyof typeof ICONES, texto: string, f: () => void) {
  const b = botao('', f);
  b.className = `acao ${icone}`;
  b.innerHTML = `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONES[icone]}"/></svg>`;
  b.append(texto);
  return b;
}
const bDuplicar = () => comIcone('duplicar', 'Duplicar', () => { if (sim) parar(); avisar(esquema.duplicarSel()); });
const bApagar = () => comIcone('apagar', 'Apagar', () => { if (sim) parar(); esquema.apagarSel(); });
let corAberta = false, fioVisto = -1;
function ficha() {
  const f = $('#ficha');
  f.replaceChildren();
  const titulo = document.createElement('strong');
  f.append(titulo);
  f.hidden = false; f.className = '';
  sim?.medirFio(null);
  if (esquema.ligando()) {
    titulo.textContent = 'Toque no outro pino. No vazio, faz uma dobra.';
    f.append(botao('Cancelar fio', () => { esquema.cancelarFio(); ficha(); }));
    return;
  }
  const q = esquema.pecaSel(), n = esquema.escolhidas().length;
  if (esquema.varias && !n) { titulo.textContent = 'Toque nas peças ou cerque-as com o dedo.'; return; }
  if (!esquema.sel) { f.hidden = true; return; }
  if ('pecas' in esquema.sel) {
    titulo.textContent = `${n} ${n === 1 ? 'peça' : 'peças'}`;
    f.append(bDuplicar(), bApagar());
    return;
  }
  if (!q) {
    const k = (esquema.sel as { fio: number }).fio, f0 = projeto.fios[k], cores = document.createElement('div');
    cores.className = 'cores'; cores.setAttribute('role', 'group'); cores.setAttribute('aria-label', 'Cor do fio');
    cores.append(...Object.keys(CORES_FIO).map((c) => {
      const b = botao('', () => { f0.cor = c; esquema.desenhar(); mudou(); ficha(); });
      b.style.background = `var(--f-${c})`; b.title = c; b.setAttribute('aria-label', c); b.setAttribute('aria-pressed', String(f0.cor === c));
      return b;
    }));
    const mais = document.createElement('details'), rotulo = document.createElement('summary');
    rotulo.textContent = 'Cor e apagar'; if (k !== fioVisto) corAberta = false; fioVisto = k; mais.open = corAberta; mais.ontoggle = () => { corAberta = mais.open; };
    mais.append(rotulo, cores, botao('Colorir todos', () => { for (const w of projeto.fios) delete w.cor; colorir(projeto); esquema.desenhar(); mudou(); ficha(); }), bApagar());
    titulo.remove();
    f.append(fichaFio(projeto, k), mais);
    f.className = `fio ${esquema.ladoLivre()}`;
    if (sim) sim.medirFio(k);
    lerFio(sim?.leituraFio() ?? null, !!sim);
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
    } else if (c.texto) {
      const i = document.createElement('input');
      i.value = String(q.v[c.id]); i.autocapitalize = 'off'; i.spellcheck = false; i.maxLength = 199; l.className = 'larga';
      i.onchange = () => {
        const erro = c.texto!(i.value);
        i.setAttribute('aria-invalid', String(!!erro)); avisar(erro);
        if (erro) return;
        if (sim) parar(); // o circuito muda de tamanho com o grau
        aplicar(i.value.trim()); mudou();
      };
      l.append(i);
    } else {
      const i = document.createElement('input');
      if (c.barra) { i.type = 'range'; i.min = String(c.min ?? 0); i.max = String(c.max ?? 100); i.value = String(q.v[c.id]); i.oninput = () => aplicar(Number(i.value)); i.onchange = mudou; }
      else {
        i.value = mostrarValor(Number(q.v[c.id]), c.unid, 6);
        i.onfocus = () => i.select();
        i.onchange = () => {
          const v = lerValor(i.value), ruim = v === null || (c.min !== undefined && v < c.min) || (c.max !== undefined && v > c.max);
          i.setAttribute('aria-invalid', String(ruim));
          if (v === null) return avisar(`Não entendi "${i.value}". Escreva algo como 4k7, 220 ou 100n.`);
          if (ruim) return avisar(`${c.rotulo}: use um valor ${[c.min !== undefined ? `a partir de ${mostrarValor(c.min, c.unid, 6)}` : '', c.max !== undefined ? `até ${mostrarValor(c.max, c.unid, 6)}` : ''].filter(Boolean).join(' e ')}.`);
          avisar(''); aplicar(v); i.value = mostrarValor(v, c.unid, 6); mudou();
        };
      }
      l.append(i);
    }
    f.append(l);
  }
  if (TEM_CURVA.has(q.tipo)) f.append(botao(TRANSISTOR.has(q.tipo) ? 'Curvas de saída' : 'Curva I×V', () => abrirCurva($<HTMLDialogElement>('#curva'), q, sim)));
  f.append(comIcone('girar', 'Girar', () => esquema.girar()), bDuplicar(), bApagar());
}
$('#ficha').onsubmit = (e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); };
esquema.aoSelecionar = ficha;
esquema.aoMudar = mudou;

// ---- projetos e tela inicial
function usar(novoId: string, p: Projeto) {
  if (sim) parar();
  id = novoId; projeto = p; falhou = '';
  $('#nome').textContent = p.nome;
  $('#salvo').textContent = 'Salvo neste aparelho';
  eeprom = new EEPROMMemoryBackend(1024);
  historico = []; futuro = []; agora = foto(); botoesHistorico();
  arquivo = 'sketch'; guardados.clear(); marcada = 0;
  editor.setState(novoEstado(p.codigo));
  depurando(false);
  mostrarErros([], ''); avisar(''); serial = ''; $('#saida').textContent = '';
  if (analise.aberta) analisar(false);
  $('#paleta').hidden = true; $('#selecionar').setAttribute('aria-pressed', 'false');
  for (const e of ['header', '#estado', 'main']) $(e).hidden = false;
  $('#inicio').hidden = true;
  aba('circuito');
  esquema.abrir(p); ficha(); painel(); estado(); esquema.enquadrar();
}
async function criar(p: Projeto) {
  await gravar();
  const novo = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  await guardar.salvar(novo, p);
  usar(novo, p);
}
async function inicio() {
  if (sim) parar();
  await gravar();
  if (pendente) return; // não conseguiu salvar: fica no projeto, com o aviso
  await mostrarProjetos(acoes);
  if (sim) parar(); // uma compilação que estava no fim pode ter ligado enquanto se gravava
  for (const e of ['header', '#estado', 'main']) $(e).hidden = true;
  $('#inicio').hidden = false;
  abrirParte();
}
async function tentar(f: () => Promise<unknown>) {
  try { avisar(''); await f(); } catch (e) { avisar(erroDe(e)); }
}
const acoes: AcoesInicio = {
  criar, tentar, apagar: guardar.apagar,
  abrir: async (k) => usar(k, await guardar.carregar(k)),
  renomear: async (k, nome) => { const p = await guardar.carregar(k); p.nome = nome; await guardar.salvar(k, p); },
};
ligarInicio(acoes);
ligarEstudos(acoes);
ligarMatematica($('#matematica'));
$('#irInicio').onclick = () => void tentar(inicio);
$('#abrirArquivo').onclick = () => $('#arquivo').click();
$<HTMLInputElement>('#arquivo').onchange = (e) => void tentar(async () => {
  const i = e.target as HTMLInputElement, lista = [...(i.files ?? [])];
  if (!lista.length) return;
  const arquivos = await Promise.all(lista.map(async (a) => ({ nome: a.name, dados: new Uint8Array(await a.arrayBuffer()) })));
  i.value = '';
  const copia = arquivos.length === 1 ? lerCopia(new TextDecoder().decode(arquivos[0].dados)) : null;
  if (copia) {
    const { novos, iguais } = await guardar.restaurar(copia);
    // Reabre o app: ajustes, componentes e progresso são lidos só na partida.
    return contar('Cópia de segurança aberta', [`Projetos trazidos: ${novos}.`, ...(iguais ? [`Já estavam aqui, iguais: ${iguais}.`] : []), ...(copia.ruins ? [`Não consegui ler: ${copia.ruins}.`] : []), 'Os projetos que já estavam no aparelho não mudaram.'], () => location.reload());
  }
  const { projeto: novo, avisos } = await importar(arquivos);
  await criar(novo);
  if (avisos.length) contar('Projeto aberto, com ressalvas', avisos);
});
function contar(titulo: string, itens: string[], depois?: () => void) {
  const d = $<HTMLDialogElement>('#importado');
  d.querySelector('h2')!.textContent = titulo;
  d.querySelector('ul')!.replaceChildren(...itens.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  d.querySelector<HTMLElement>('.wokwi')!.hidden = !!depois;
  d.onclose = depois ?? null;
  d.showModal();
}
$('#importado button').onclick = () => $<HTMLDialogElement>('#importado').close();
$('#copiarTudo').onclick = () => void tentar(async () => {
  const { total, ruins } = await guardar.exportarTudo();
  if (ruins) avisar(`${ruins} de ${total} projetos não puderam ser lidos: o texto deles foi junto na cópia, mas o app não os abre.`);
});
if (Capacitor.isNativePlatform()) void App.addListener('backButton', () => {
  const d = document.querySelector<HTMLDialogElement>('dialog[open]');
  if (d) d.close();
  else if (!$('#inicio').hidden && voltarLicao()) return;
  else if (!$('#inicio').hidden) void App.minimizeApp();
  // O primeiro toque fecha o que está por cima do circuito; só o seguinte sai do projeto.
  else if (!$('#paleta').hidden) $('#paleta').hidden = true;
  else if (esquema.ligando() || esquema.varias || esquema.sel) { esquema.cancelarFio(); selecionando(false); esquema.selecionar(null); }
  else void tentar(inicio);
});

// O teclado do iOS cobre a página em vez de encolhê-la, como faz o Android.
if (noIos) visualViewport!.addEventListener('resize', () => {
  const { height } = visualViewport!;
  document.body.style.height = innerHeight - height > 80 ? `${height}px` : '';
  scrollTo(0, 0);
});

// ---- versão nova
let procurouEm = -Infinity, dispensada = '';
async function verVersao() {
  if (Date.now() - procurouEm < 600_000) return; // o GitHub aceita 60 perguntas por hora de cada rede
  procurouEm = Date.now();
  const v = await procurarVersao();
  if (!v || v.versao === dispensada) return;
  const a = document.querySelector<HTMLAnchorElement>('#versao a')!;
  a.href = v.url; a.textContent = `Versão ${v.versao} disponível. Toque para baixar.`;
  document.querySelector<HTMLButtonElement>('#versao button')!.onclick = () => { dispensada = v.versao; $('#versao').hidden = true; };
  $('#versao').hidden = false;
}
void verVersao();
// O Android guarda o app aberto por dias: sem isto o aviso só viria depois de fechá-lo por completo.
document.addEventListener('visibilitychange', () => { if (!document.hidden) void verVersao(); });

// ---- início
void inicio().catch((e) => avisar(`Não consegui abrir os projetos: ${erroDe(e)}`));
