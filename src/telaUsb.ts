// Janela que grava o programa na placa ligada pela USB e mostra a serial dela.
import type { Aba } from './compilador.ts';
import { arquivoEsp, MODELOS } from './esp32.ts';
import { emPython } from './exemplos.ts';
import { enviarPython, instalarPython, SemPython } from './gravadorEsp.ts';
import { gravarArduino, GRAVAVEIS } from './gravador.ts';
import { listarUsb, nomeUsb, PortaUsb, type PlacaUsb } from './usb.ts';

export interface Pedido { placa: string; codigo: string; abas: Aba[]; /** Compila e devolve o .hex; sem ele, os erros já estão na tela do código. */ compilar: () => Promise<string | undefined> }

const d = document.querySelector<HTMLDialogElement>('#usb')!;
const $ = <T extends HTMLElement>(s: string) => d.querySelector<T>(s)!;
const lista = $<HTMLSelectElement>('select'), diz = $('.estado'), barra = $<HTMLProgressElement>('progress'), tela = $('pre'), gravar = $<HTMLButtonElement>('.gravar'), instalar = $<HTMLButtonElement>('.instalar'), ver = $<HTMLButtonElement>('.ver'), fechar = $<HTMLButtonElement>('.fechar'), forma = $<HTMLFormElement>('form');
let porta: PortaUsb | undefined, pedido: Pedido, placas: PlacaUsb[] = [], ocupado = false;

const texto = (e: unknown) => (e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e));
const mostrar = (t: string, erro = false) => { diz.textContent = t; diz.classList.toggle('erro', erro); };
const baudDe = (codigo: string) => (emPython(pedido.placa) ? 115200 : Number(/\bSerial\s*\.\s*begin\s*\(\s*(\d+)/.exec(codigo.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ''))?.[1] ?? 9600));
const nomeDa = (placa: string) => GRAVAVEIS[placa]?.nome ?? MODELOS[placa]?.nome ?? 'Raspberry Pi Pico';
const escolhida = () => placas[Number(lista.value) || 0];

function ocupar(x: boolean) { ocupado = x; for (const b of [gravar, instalar, ver, fechar, lista]) b.disabled = x; barra.hidden = !x; }
async function soltar() { const p = porta; porta = undefined; forma.hidden = true; if (p) await p.fechar().catch(() => {}); }

async function procurar() {
  try { placas = await listarUsb(); } catch { placas = []; mostrar('O envio pela USB só funciona no app instalado no Android.', true); gravar.hidden = instalar.hidden = ver.hidden = lista.hidden = true; return; }
  lista.replaceChildren(...placas.map((p, i) => new Option(nomeUsb(p), String(i))));
  lista.hidden = placas.length < 2; ver.hidden = !placas.length; instalar.hidden = !placas.length || !MODELOS[pedido.placa]; gravar.hidden = false;
  gravar.textContent = placas.length ? 'Gravar' : 'Procurar de novo';
  mostrar(placas.length ? `${placas.length === 1 ? `${nomeUsb(placas[0])} na USB. ` : ''}${emPython(pedido.placa) ? `O programa vai para um ${nomeDa(pedido.placa)} com MicroPython e passa a rodar sempre que ele ligar.${MODELOS[pedido.placa] ? ' Na primeira vez, instale o MicroPython: isso apaga o que estiver na placa.' : ''}` : `O programa vai para um ${nomeDa(pedido.placa)} e substitui o que estiver nele.`}` : 'Nenhuma placa na USB. Ligue a placa com um cabo de dados, usando um adaptador OTG se for preciso.');
}

/** Deixa a serial aberta, na velocidade do Serial.begin do programa. */
async function monitorar(p: PortaUsb) {
  const baud = baudDe(pedido.codigo), dec = new TextDecoder();
  await p.velocidade(baud);
  tela.hidden = forma.hidden = false; tela.textContent = '';
  p.aoReceber = (b) => {
    const fim = tela.scrollHeight - tela.scrollTop - tela.clientHeight < 40;
    tela.textContent = (tela.textContent + dec.decode(b, { stream: true }).replace(/\r/g, '')).slice(-20000);
    if (fim) tela.scrollTop = tela.scrollHeight;
  };
  p.aoCair = () => { void soltar(); mostrar('A placa saiu da USB.', true); };
  return baud;
}

gravar.onclick = async () => {
  if (!placas.length) return void procurar();
  ocupar(true); barra.removeAttribute('value'); tela.hidden = true;
  try {
    await soltar();
    if (emPython(pedido.placa)) return await gravarPython();
    mostrar('Compilando…');
    const hex = await pedido.compilar();
    if (hex === undefined) { d.close(); return; }
    mostrar('Abrindo a placa…');
    const g = GRAVAVEIS[pedido.placa], p = porta = await PortaUsb.abrir(escolhida().id, g.bauds[0]);
    await gravarArduino(p, pedido.placa, hex, (x, t) => { barra.value = x; mostrar(t); });
    const baud = await monitorar(p);
    mostrar(`Gravado e conferido. O programa está rodando na placa; abaixo, a serial a ${baud} bauds.`);
  } catch (e) { await soltar(); mostrar(texto(e), true); } finally { ocupar(false); }
};
async function gravarPython() {
  mostrar('Abrindo a placa…');
  const p = porta = await PortaUsb.abrir(escolhida().id, 115200), esp = MODELOS[pedido.placa];
  await p.sinais({ dtr: true, rts: true }); // juntos, não reiniciam a placa
  try { await enviarPython(p, esp?.nome ?? 'RP2040', [...pedido.abas, { nome: 'main.py', codigo: pedido.codigo }], (x, t) => { barra.value = x; mostrar(t); }); } catch (e) {
    throw e instanceof SemPython ? new Error(`${e.message} ${esp ? 'Toque em Instalar MicroPython e depois em Gravar.' : 'Para instalar, ligue o Pico com o botão BOOTSEL apertado: ele aparece como um pendrive, e basta copiar para ele o arquivo .uf2 de micropython.org.'}`) : e;
  }
  await monitorar(p);
  mostrar('Gravado e conferido. O programa está rodando na placa; abaixo, o que ela imprime.');
}
instalar.onclick = async () => {
  ocupar(true); barra.removeAttribute('value'); tela.hidden = true;
  try {
    await soltar();
    mostrar('Abrindo a placa…');
    const u = escolhida(), p = porta = await PortaUsb.abrir(u.id, 115200);
    await instalarPython(p, pedido.placa, await arquivoEsp(`${pedido.placa}.bin`), u.vid === 0x303a, (x, t) => { if (x) barra.value = x; else barra.removeAttribute('value'); mostrar(t); });
    await soltar();
    await new Promise((r) => setTimeout(r, 3000)); // a primeira partida prepara a memória, e a USB do próprio chip sai e volta
    await procurar();
    mostrar(placas.length ? 'MicroPython instalado. Agora toque em Gravar para enviar o programa.' : 'MicroPython instalado. Aperte o botão RST da placa e toque em Procurar de novo.');
  } catch (e) { await soltar(); mostrar(texto(e), true); } finally { ocupar(false); }
};
ver.onclick = async () => {
  ocupar(true);
  try {
    await soltar();
    const p = porta = await PortaUsb.abrir(escolhida().id, baudDe(pedido.codigo));
    await p.sinais({ dtr: true, rts: true });
    mostrar(`Serial aberta a ${await monitorar(p)} bauds, ${emPython(pedido.placa) ? 'a do MicroPython' : 'a velocidade do Serial.begin do programa'}.`);
  } catch (e) { await soltar(); mostrar(texto(e), true); } finally { ocupar(false); }
};
forma.onsubmit = (e) => {
  e.preventDefault();
  const i = $<HTMLInputElement>('input');
  porta?.escrever(new TextEncoder().encode(i.value + (emPython(pedido.placa) ? '\r' : '\n'))).catch((x) => mostrar(texto(x), true));
  i.value = '';
};
fechar.onclick = () => d.close();
d.addEventListener('cancel', (e) => { if (ocupado) e.preventDefault(); });
d.addEventListener('close', () => void soltar());

export async function abrirUsb(p: Pedido) {
  pedido = p;
  ocupar(false); tela.hidden = forma.hidden = true;
  d.showModal();
  await procurar();
}
