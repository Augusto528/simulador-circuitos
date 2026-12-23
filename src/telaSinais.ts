// Telas de sinais do painel Análise: função de transferência e projeto de filtros. As contas ficam em polinomio.ts e filtros.ts.
import { Analise, cx, modulo, type Cx } from './analise.ts';
import { faixaAutomatica } from './bode.ts';
import { escrever } from './corrigir.ts';
import { analogico, circuitoLC, emFir, emS, emZ, ErroFiltro, fir, iir, JANELAS, projetoSketch, secoes, sketch, zerosFir, type Faixa, type Pedido } from './filtros.ts';
import { linha, preparar } from './grafico.ts';
import { ErroPolinomio, escreverPol, fatorar, juntar, lerRacional, numero, resposta, type Fatores } from './polinomio.ts';
import type { Projeto } from './projeto.ts';
import { aoVer, blocoBode, h } from './telaAnalise.ts';
import { lerValor, mostrarValor } from './valor.ts';

const rico = (tag: 'p' | 'div' | 'td', texto: string, classe = '') => { const e = h(tag, '', classe); e.innerHTML = escrever(texto); return e; };
const botao = (texto: string, f: () => void) => { const b = h('button', texto); b.type = 'button'; b.onclick = f; return b; };
const ordenar = (rs: Cx[]) => [...rs].sort((a, b) => modulo(a) - modulo(b) || b.im - a.im);
/** Um par conjugado ocupa uma linha só. */
const pares = (rs: Cx[]) => ordenar(rs).filter((r) => r.im >= 0);
const escreverCx = (r: Cx) => (r.im ? `${r.re ? `${numero(r.re)} ± ` : '± '}j ${numero(Math.abs(r.im))}` : numero(r.re));

// ---- função de transferência
export interface EstadoHs { texto: string; entrada: 'degrau' | 'impulso' }
/** `circuito` devolve entrada, saída e seus campos na tela; só é chamada sem função digitada. */
export function telaHs(L: HTMLElement, est: EstadoHs, refazer: () => void, circuito: () => { a: Analise; j: number; porta: [number, number]; campos: Node[] }) {
  const topo = h('div', '', 'linha'), e = h('input');
  e.value = est.texto; e.placeholder = '10/(s^2 + 2s + 10)'; e.className = 'larga'; e.autocapitalize = 'off'; e.spellcheck = false;
  e.onchange = () => { est.texto = e.value.trim(); refazer(); };
  topo.append(h('label', '', '', 'H(s) (vazio: usa o circuito)', e)); L.append(topo);
  try {
    let f: Fatores;
    if (est.texto) f = fatorar(lerRacional(est.texto));
    else { const c = circuito(); topo.append(...c.campos); f = c.a.laplace(c.j, ...c.porta); }
    if (!f.ganho) { L.append(h('p', 'A saída não depende desta entrada: H(s) = 0.')); return; }
    const r = juntar(f), soDen = f.polos.length > 0;
    L.append(h('h3', 'Função de transferência'), rico('div', `H(s) = ${soDen ? `[${escreverPol(r.num)}//${escreverPol(r.den)}]` : escreverPol(r.num)}`, 'grande rola'));
    if (f.zeros.length + f.polos.length) {
      const t = h('table');
      t.append(h('tr', '', '', ...['', 's (rad/s)', 'ω0 (rad/s)', 'f0', 'ζ'].map((x) => h('th', x))));
      const por = (nome: string, rs: Cx[]) => pares(rs).forEach((p) => { const m = modulo(p); t.append(h('tr', '', '', h('td', nome), rico('td', escreverCx(p)), rico('td', numero(m)), h('td', m ? mostrarValor(m / 2 / Math.PI, 'Hz', 4) : ''), h('td', p.im && nome === 'Polo' ? numero(-p.re / m) : ''))); });
      por('Polo', f.polos); por('Zero', f.zeros);
      const cv = h('canvas'); cv.setAttribute('aria-label', 'Polos e zeros no plano s'); plano(cv, f, false);
      L.append(h('h3', 'Polos e zeros'), h('div', '', 'rola', t), h('p', estavel(f.polos)), cv, h('p', '× polo, ○ zero. À esquerda do eixo vertical a resposta morre com o tempo.', 'nota'));
    }
    if (f.zeros.length <= f.polos.length) {
      const x = resposta(f, est.entrada), cv = h('canvas'), leitura = h('p', 'Deslize o dedo no gráfico para ler um ponto.'), s = h('select');
      s.append(new Option('Degrau de 1', 'degrau', false, est.entrada === 'degrau'), new Option('Impulso', 'impulso', false, est.entrada === 'impulso'));
      s.onchange = () => { est.entrada = s.value as EstadoHs['entrada']; refazer(); };
      cv.setAttribute('aria-label', `Resposta ao ${est.entrada}`);
      tempo(cv, x.v, horizonte(f.polos), leitura);
      L.append(h('h3', 'Resposta no tempo'), h('div', '', 'linha', h('label', '', '', 'Entrada', s)), cv, leitura);
      if (x.direto) L.append(rico('p', `Some a isso um impulso de área ${numero(x.direto)} em t = 0.`));
    } else L.append(h('p', 'Com mais zeros do que polos não há resposta ao degrau para traçar.', 'nota'));
    L.append(h('h3', 'Resposta em frequência'));
    const H = (fr: number) => emS(f, cx(0, 2 * Math.PI * fr));
    blocoBode(L, H, ...faixaAutomatica(H));
  } catch (x) { if (!(x instanceof ErroPolinomio) && !(x instanceof Error && !est.texto)) throw x; L.append(h('p', x.message)); }
}
function estavel(ps: Cx[]) {
  const esc = Math.max(...ps.map(modulo), 1e-30), eixo = ps.filter((p) => Math.abs(p.re) <= 1e-9 * esc);
  if (ps.some((p) => p.re > 1e-9 * esc)) return 'Instável: há polo com parte real positiva, e a resposta cresce sem limite.';
  if (eixo.some((p, i) => eixo.some((q, k) => k !== i && modulo(cx(p.re - q.re, p.im - q.im)) <= 1e-6 * esc))) return 'Instável: há polo repetido sobre o eixo vertical.';
  if (eixo.length) return eixo.some((p) => p.im) ? 'No limite: há polos sobre o eixo vertical, e a oscilação não morre.' : 'No limite: o polo em zero integra a entrada.';
  return 'Estável: todos os polos têm parte real negativa.';
}
/** Tempo que mostra a resposta inteira sem achatar as oscilações. */
export function horizonte(ps: Cx[]): number {
  const esc = Math.max(...ps.map(modulo), 0), vivos = ps.filter((p) => modulo(p) > 1e-9 * esc), res = vivos.map((p) => Math.abs(p.re)).filter((x) => x > 1e-6 * esc);
  if (!vivos.length) return 5;
  const lento = 6 / (res.length ? Math.min(...res) : 1e-30), osc = Math.min(...vivos.filter((p) => p.im).map((p) => (2 * Math.PI) / Math.abs(p.im)), Infinity);
  return Math.min(lento, 20 * osc);
}
function tempo(cv: HTMLCanvasElement, v: (t: number) => number, T: number, leitura: HTMLElement) {
  const N = 800, ys = Array.from({ length: N + 1 }, (_, i) => v((T * i) / N)), lo = Math.min(0, ...ys), hi = Math.max(0, ...ys), F = (hi - lo) * 0.08 || 1;
  const desenhar = (dedo?: number) => {
    const p = preparar(cv);
    if (!p) return;
    const { g, w, h: alt } = p, X = (t: number) => (t / T) * w, Y = (y: number) => 8 + ((hi + F - y) / (hi - lo + 2 * F)) * (alt - 16), passo = bonito((hi - lo + 2 * F) / 5), pt = bonito(T / 5);
    g.lineWidth = 1;
    for (let y = Math.ceil((lo - F) / passo) * passo; y < hi + F; y += passo) { const q = Math.abs(y) < passo / 1e3; linha(g, 0, Y(y), w, Y(y), q ? '#86a5c2' : '#1f3850'); g.fillStyle = '#c3d8ee'; g.fillText(puro(q ? 0 : y), 4, Y(y) - 4); }
    for (let t = pt; t < T * 0.999; t += pt) { linha(g, X(t), 0, X(t), alt, '#1f3850'); g.fillStyle = '#c3d8ee'; g.fillText(mostrarValor(t, 's', 3), X(t) + 4, alt - 6); }
    g.strokeStyle = '#ffd23f'; g.lineWidth = 2.5; g.lineJoin = 'round'; g.beginPath(); ys.forEach((y, i) => g.lineTo(X((T * i) / N), Y(y))); g.stroke();
    if (dedo === undefined) return;
    const t = Math.min(1, Math.max(0, dedo / w)) * T, y = v(t);
    linha(g, X(t), 0, X(t), alt, '#ffffff'); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(X(t), Y(y), 5, 0, 7); g.fill();
    leitura.textContent = `t = ${mostrarValor(t, 's', 4)}: ${puro(y)}`;
  };
  cv.onpointerdown = cv.onpointermove = (e) => { if (e.buttons) desenhar(e.clientX - cv.getBoundingClientRect().left); };
  aoVer(cv, () => desenhar());
}
const bonito = (x: number) => { const p = 10 ** Math.floor(Math.log10(x)); return ([1, 2, 5].find((k) => k * p >= x) ?? 10) * p; };

/** Número sem unidade: 0,5 em vez de 500 m. */
const puro = (x: number) => (x && (Math.abs(x) < 1e-3 || Math.abs(x) >= 1e5) ? mostrarValor(x, '', 4) : numero(x));

/** Plano s, ou plano z com o círculo unitário. */
function plano(cv: HTMLCanvasElement, f: Fatores, z: boolean) {
  aoVer(cv, () => {
    const p = preparar(cv);
    if (!p) return;
    const { g, w, h: alt } = p, todos = [...f.polos, ...f.zeros], R = Math.max(z ? 1 : 1e-30, ...todos.map((q) => Math.max(Math.abs(q.re) * Math.min(1, alt / w), Math.abs(q.im)))) * 1.2, k = alt / 2 / R, X = (r: number) => w / 2 + r * k, Y = (i: number) => alt / 2 - i * k;
    linha(g, 0, Y(0), w, Y(0), '#4a6a88'); linha(g, X(0), 0, X(0), alt, '#86a5c2');
    if (z) { g.strokeStyle = '#86a5c2'; g.beginPath(); g.arc(X(0), Y(0), k, 0, 7); g.stroke(); }
    g.fillStyle = '#c3d8ee'; g.fillText(z ? 'Re z' : 'σ', w - (z ? 34 : 16), Y(0) - 6); g.fillText(z ? 'Im z' : 'jω', X(0) + 6, 16);
    g.lineWidth = 2.5;
    const vezes = (rs: Cx[], i: number) => rs.filter((q) => modulo(cx(q.re - rs[i].re, q.im - rs[i].im)) < 1e-3 * R);
    const marca = (rs: Cx[], cor: string, desenho: (x: number, y: number) => void) => rs.forEach((q, i) => {
      const x = X(q.re), y = Y(q.im), n = vezes(rs, i);
      g.strokeStyle = g.fillStyle = cor; g.beginPath(); desenho(x, y); g.stroke();
      if (n.length > 1 && n[0] === q) g.fillText(String(n.length), x + 9, y - 8);
    });
    marca(f.zeros, '#4cc9f0', (x, y) => g.arc(x, y, 7, 0, 7));
    marca(f.polos, '#ffd23f', (x, y) => { g.moveTo(x - 6, y - 6); g.lineTo(x + 6, y + 6); g.moveTo(x + 6, y - 6); g.lineTo(x - 6, y + 6); });
  });
}

// ---- projeto de filtros
export interface EstadoFiltro { tipo: 'lc' | 'iir' | 'fir'; faixa: Faixa; ordem: number; taps: number; ond: number; janela: string; f1: number; f2: number; fs: number; r: number }
export const FILTRO_PADRAO: EstadoFiltro = { tipo: 'lc', faixa: 'baixas', ordem: 3, taps: 31, ond: 0, janela: 'Hamming', f1: 100, f2: 200, fs: 1000, r: 600 };

export function telaFiltros(L: HTMLElement, est: EstadoFiltro, refazer: () => void, criar: (p: Projeto) => void) {
  const topo = h('div', '', 'linha'), dois = est.faixa === 'faixa' || est.faixa === 'rejeita', { tipo } = est;
  const lista = <K extends keyof EstadoFiltro>(rotulo: string, k: K, itens: [EstadoFiltro[K], string][]) => {
    const s = h('select'); s.append(...itens.map(([v, t]) => new Option(t, String(v), false, v === est[k])));
    s.onchange = () => { est[k] = itens[s.selectedIndex][0]; refazer(); };
    topo.append(h('label', '', '', rotulo, s));
  };
  const campo = (rotulo: string, k: 'ordem' | 'taps' | 'f1' | 'f2' | 'fs' | 'r', u: string) => {
    const e = h('input'); e.value = u ? mostrarValor(est[k], u, 6) : String(est[k]); e.onfocus = () => e.select();
    e.onchange = () => { est[k] = lerValor(e.value) ?? NaN; refazer(); };
    topo.append(h('label', '', '', rotulo, e));
  };
  lista('Filtro', 'tipo', [['lc', 'Analógico, rede LC'], ['iir', 'Digital IIR'], ['fir', 'Digital FIR']]);
  lista('Deixa passar', 'faixa', [['baixas', 'Baixas'], ['altas', 'Altas'], ['faixa', 'Uma faixa'], ['rejeita', 'Tudo menos uma faixa']]);
  if (tipo === 'fir') { lista('Janela', 'janela', Object.keys(JANELAS).map((k) => [k, k])); campo('Coeficientes', 'taps', ''); }
  else { lista('Resposta', 'ond', [[0, 'Butterworth'], [0.5, 'Chebyshev 0,5 dB'], [1, 'Chebyshev 1 dB'], [3, 'Chebyshev 3 dB']]); campo('Ordem', 'ordem', ''); }
  campo(dois ? 'Corte de baixo' : 'Corte', 'f1', 'Hz'); if (dois) campo('Corte de cima', 'f2', 'Hz');
  if (tipo === 'lc') campo('Resistência da fonte e da carga', 'r', 'Ω'); else campo('Amostragem', 'fs', 'Hz');
  L.append(topo);
  try {
    const p: Pedido = { faixa: est.faixa, n: tipo === 'fir' ? est.taps : est.ordem, ond: est.ond, f1: est.f1, f2: est.f2, fs: est.fs };
    if (tipo === 'lc') {
      if (!(est.r > 0)) throw new ErroFiltro('A resistência precisa ser positiva.');
      const f = analogico(p), H = (x: number) => emS(f, cx(0, 2 * Math.PI * x));
      blocoBode(L, H, ...faixaAutomatica(H));
      if (est.ond) L.append(h('p', `No corte a curva está ${String(est.ond).replace('.', ',')} dB abaixo do máximo, onde a ondulação termina.`, 'nota'));
      polosDe(L, f, 's (rad/s)');
      L.append(h('h3', 'Rede LC'));
      try {
        const c = circuitoLC(p, est.r), t = h('table'), n = { indutor: 0, capacitor: 0 };
        for (const q of c.pecas) if (q.tipo === 'indutor' || q.tipo === 'capacitor') t.append(h('tr', '', '', h('td', '', '', h('b', `${q.tipo === 'indutor' ? 'L' : 'C'}${++n[q.tipo]}`)), h('td', mostrarValor(Number(q.v.l ?? q.v.c), q.tipo === 'indutor' ? 'H' : 'F', 4))));
        L.append(h('div', '', 'rola', t), botao('Criar projeto com o circuito', () => criar(c)), h('p', 'A fonte e a carga iguais dividem a tensão por 2: no Bode do circuito, a curva inteira fica 6 dB abaixo desta.', 'nota'));
      } catch (x) { if (!(x instanceof ErroFiltro)) throw x; L.append(h('p', x.message)); }
      return;
    }
    const hn = tipo === 'fir' ? fir(p, est.janela) : null, f = hn ? null : iir(p), k = hn ?? secoes(f!), H = (x: number) => (hn ? emFir(hn, x, p.fs) : emZ(f!, x, p.fs));
    blocoBode(L, H, p.fs / 2000, p.fs * 0.4999, 100);
    L.append(h('p', `${hn ? 'No FIR por janela, o corte pedido fica no ponto de −6 dB. ' : est.ond ? `No corte a curva está ${String(est.ond).replace('.', ',')} dB abaixo do máximo. ` : ''}O gráfico vai até metade da amostragem; acima disso o sinal se confunde com um mais lento.`, 'nota'));
    if (hn) {
      const cv = h('canvas'); cv.setAttribute('aria-label', 'Zeros no plano z'); if (hn.length <= 61) { plano(cv, zerosFir(hn), true); L.append(h('h3', 'Zeros'), cv); }
      L.append(h('p', `Fase linear: atraso igual de ${mostrarValor((hn.length - 1) / 2 / p.fs, 's', 4)} para todas as frequências. Todo FIR é estável.`));
    } else polosDe(L, f!, 'z');
    const texto = sketch(p, k), pre = h('pre', texto, 'codigo'), copiar = botao('Copiar', () => { navigator.clipboard.writeText(texto).then(() => { copiar.textContent = 'Copiado'; }, () => { copiar.textContent = 'Não consegui copiar'; }); });
    L.append(h('h3', 'Programa para o Uno'), h('div', '', 'linha', botao('Criar projeto com o Uno', () => criar(projetoSketch(p, k))), copiar), pre);
    if (p.fs > 2000) L.append(h('p', 'Acima de uns 2 kHz de amostragem as contas podem não caber no período do Uno: o LED 13 aceso avisa.', 'nota'));
  } catch (x) { if (!(x instanceof ErroFiltro)) throw x; L.append(h('p', x.message)); }
}
function polosDe(L: HTMLElement, f: Fatores, eixo: string) {
  const cv = h('canvas'), z = eixo === 'z', lista = (rs: Cx[]) => pares(rs).map((q) => escreverCx(q)).filter((t, i, v) => v.indexOf(t) === i).join(';  ');
  cv.setAttribute('aria-label', `Polos e zeros no plano ${eixo[0]}`); plano(cv, f, z);
  L.append(h('h3', `Polos e zeros, em ${eixo}`), rico('p', `Polos: ${lista(f.polos)}`), ...(f.zeros.length ? [rico('p', `Zeros: ${lista(f.zeros)}`)] : []), cv);
}
