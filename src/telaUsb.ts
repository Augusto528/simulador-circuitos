// Janela que grava o programa na placa ligada pela USB e mostra a serial dela.
import { gravarArduino, GRAVAVEIS } from './gravador.ts';
import { listarUsb, nomeUsb, PortaUsb, type PlacaUsb } from './usb.ts';

export interface Pedido { placa: string; codigo: string; /** Compila e devolve o .hex; sem ele, os erros já estão na tela do código. */ compilar: () => Promise<string | undefined> }

const d = document.querySelector<HTMLDialogElement>('#usb')!;
const $ = <T extends HTMLElement>(s: string) => d.querySelector<T>(s)!;
const lista = $<HTMLSelectElement>('select'), diz = $('.estado'), barra = $<HTMLProgressElement>('progress'), tela = $('pre'), gravar = $<HTMLButtonElement>('.gravar'), ver = $<HTMLButtonElement>('.ver'), fechar = $<HTMLButtonElement>('.fechar'), forma = $<HTMLFormElement>('form');
let porta: PortaUsb | undefined, pedido: Pedido, placas: PlacaUsb[] = [], ocupado = false;

const texto = (e: unknown) => (e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e));
const mostrar = (t: string, erro = false) => { diz.textContent = t; diz.classList.toggle('erro', erro); };
const baudDe = (codigo: string) => Number(/\bSerial\s*\.\s*begin\s*\(\s*(\d+)/.exec(codigo.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ''))?.[1] ?? 9600);

function ocupar(x: boolean) { ocupado = x; for (const b of [gravar, ver, fechar, lista]) b.disabled = x; barra.hidden = !x; }
async function soltar() { const p = porta; porta = undefined; forma.hidden = true; if (p) await p.fechar().catch(() => {}); }

async function procurar() {
  try { placas = await listarUsb(); } catch { placas = []; mostrar('O envio pela USB só funciona no app instalado no Android.', true); gravar.hidden = ver.hidden = lista.hidden = true; return; }
  lista.replaceChildren(...placas.map((p, i) => new Option(nomeUsb(p), String(i))));
  lista.hidden = placas.length < 2; ver.hidden = !placas.length; gravar.hidden = false;
  gravar.textContent = placas.length ? 'Gravar' : 'Procurar de novo';
  mostrar(placas.length ? `${placas.length === 1 ? `${nomeUsb(placas[0])} na USB. ` : ''}O programa vai para um ${GRAVAVEIS[pedido.placa].nome} e substitui o que estiver nele.` : 'Nenhuma placa na USB. Ligue a placa com um cabo de dados, usando um adaptador OTG se for preciso.');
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
    mostrar('Compilando…');
    const hex = await pedido.compilar();
    if (hex === undefined) { d.close(); return; }
    mostrar('Abrindo a placa…');
    const g = GRAVAVEIS[pedido.placa], p = porta = await PortaUsb.abrir(placas[Number(lista.value) || 0].id, g.bauds[0]);
    await gravarArduino(p, pedido.placa, hex, (x, t) => { barra.value = x; mostrar(t); });
    const baud = await monitorar(p);
    mostrar(`Gravado e conferido. O programa está rodando na placa; abaixo, a serial a ${baud} bauds.`);
  } catch (e) { await soltar(); mostrar(texto(e), true); } finally { ocupar(false); }
};
ver.onclick = async () => {
  ocupar(true);
  try {
    await soltar();
    const p = porta = await PortaUsb.abrir(placas[Number(lista.value) || 0].id, baudDe(pedido.codigo));
    await p.sinais({ dtr: true, rts: true });
    mostrar(`Serial aberta a ${await monitorar(p)} bauds, a velocidade do Serial.begin do programa.`);
  } catch (e) { await soltar(); mostrar(texto(e), true); } finally { ocupar(false); }
};
forma.onsubmit = (e) => {
  e.preventDefault();
  const i = $<HTMLInputElement>('input');
  porta?.escrever(new TextEncoder().encode(`${i.value}\n`)).catch((x) => mostrar(texto(x), true));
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
