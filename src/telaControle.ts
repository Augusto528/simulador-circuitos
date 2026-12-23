// Tela de controle do painel Análise: malha fechada com C(s), G(s) e H(s). As contas ficam em controle.ts.
import { cx, modulo, type Analise, type Cx } from './analise.ts';
import { desempenho, degrauZ, discretizar, erros, ErroControle, estavelZ, fechar, lerPolos, lugar, margens, nyquist, pid, pidZ, polosCom, porEstados, projetoPid, routh, sketchPid, tustin, vz, znOscilacao, znReacao, type Mat, type Pid } from './controle.ts';
import { faixaAutomatica } from './bode.ts';
import { linha, preparar } from './grafico.ts';
import { deRaizes, ErroPolinomio, escreverPol, fatorar, horizonte, juntar, lerRacional, numero, raizes, resposta, valer, type Racional } from './polinomio.ts';
import type { Projeto } from './projeto.ts';
import { aoVer, blocoBode, h } from './telaAnalise.ts';
import { copiar } from './telaComponente.ts';
import { botao, escreverCx, estavel, pares, plano, puro, rico, tempo } from './telaSinais.ts';
import { lerValor, mostrarValor } from './valor.ts';

const VISTAS = { resposta: 'Resposta no tempo', lugar: 'Lugar das raízes', nyquist: 'Nyquist', bode: 'Bode e margens', routh: 'Routh e erros', digital: 'Controle digital', estados: 'Espaço de estados' };
export interface EstadoControle extends Pid { g: string; h: string; tipo: 'P' | 'PI' | 'PID' | 'C'; c: string; ver: keyof typeof VISTAS; curva: 'T' | 'U' | 'D'; k: number; perto: boolean; /** Aproximação do lugar das raízes. */ zoom: number; Ts: number; polos: string; obs: string }
export const CONTROLE_PADRAO: EstadoControle = { g: '10/((s+1)(s+2)(s+5))', h: '1', tipo: 'P', c: '5(s+2)/(s+20)', kp: 2, ki: 1, kd: 0.5, tf: 0.05, ver: 'resposta', curva: 'T', k: 1, perto: true, zoom: 1, Ts: 0.05, polos: '-2±2j; -10', obs: '-10; -11; -12' };

const fracao = (f: Racional, v = 's') => (f.den.length > 1 ? `[${escreverPol(f.num, v)}//${escreverPol(f.den, v)}]` : escreverPol(f.num.map((c) => c / f.den[0]), v));
const seg = (t: number) => mostrarValor(t, 's', 3);
const rad = (w: number) => (w === Infinity ? 'frequência infinita' : `${numero(w)} rad/s${w ? ` (${mostrarValor(w / 2 / Math.PI, 'Hz', 3)})` : ''}`);

export function telaControle(L: HTMLElement, est: EstadoControle, refazer: () => void, circuito: () => { a: Analise; j: number; porta: [number, number]; campos: Node[] }, criar: (p: Projeto) => void) {
  const topo = h('div', '', 'linha'), ganhos = h('div', '', 'linha');
  const texto = (onde: HTMLElement, rotulo: string, k: 'g' | 'h' | 'c' | 'polos' | 'obs', larga = true) => {
    const e = h('input'); e.value = est[k]; e.autocapitalize = 'off'; e.spellcheck = false; if (larga) e.className = 'larga';
    e.onchange = () => { est[k] = e.value.trim(); est.k = 1; refazer(); };
    onde.append(h('label', '', '', rotulo, e));
  };
  const valor = (onde: HTMLElement, rotulo: string, k: 'kp' | 'ki' | 'kd' | 'tf' | 'Ts', u = '') => {
    const e = h('input'); e.value = u ? mostrarValor(est[k], u, 4) : puro(est[k]); e.onfocus = () => e.select();
    e.onchange = () => { const v = lerValor(e.value); if (v !== null && (k !== 'tf' || v >= 0) && (k !== 'Ts' || v > 0)) { est[k] = v; est.k = 1; } refazer(); };
    onde.append(h('label', '', '', rotulo, e));
  };
  const lista = <K extends 'tipo' | 'ver' | 'curva'>(onde: HTMLElement, rotulo: string, k: K, itens: [EstadoControle[K], string][]) => {
    const s = h('select'); s.append(...itens.map(([v, t]) => new Option(t, v, false, v === est[k])));
    s.onchange = () => { est[k] = s.value as EstadoControle[K]; est.k = 1; refazer(); }; onde.append(h('label', '', '', rotulo, s));
  };
  lista(topo, 'Ver', 'ver', Object.entries(VISTAS) as [EstadoControle['ver'], string][]);
  texto(topo, 'Planta G(s) (vazio: usa o circuito)', 'g');
  L.append(topo);
  const usado: Pid = { kp: est.kp, ki: est.tipo === 'P' ? 0 : est.ki, kd: est.tipo === 'PID' ? est.kd : 0, tf: est.tf };
  try {
    let G: Racional;
    if (est.g) G = lerRacional(est.g); else { const c = circuito(); topo.append(...c.campos); G = juntar(c.a.laplace(c.j, ...c.porta)); }
    if (est.ver === 'estados') { telaEstados(L, est, G, (o, r, k) => texto(o, r, k, false)); return; }
    texto(topo, 'Sensor H(s)', 'h', false);
    lista(ganhos, 'Controlador', 'tipo', [['P', 'P'], ['PI', 'PI'], ['PID', 'PID'], ['C', 'C(s) digitado']]);
    if (est.tipo === 'C') texto(ganhos, 'C(s)', 'c'); else { valor(ganhos, 'Kp', 'kp'); if (est.tipo !== 'P') valor(ganhos, 'Ki', 'ki'); if (est.tipo === 'PID') { valor(ganhos, 'Kd', 'kd'); valor(ganhos, 'Filtro Tf', 'tf', 's'); } }
    if (est.ver === 'digital') valor(ganhos, 'Amostragem Ts', 'Ts', 's');
    L.append(ganhos);
    const H = lerRacional(est.h || '1'), C = est.tipo === 'C' ? lerRacional(est.c) : pid(usado);
    if (!C.num[0]) throw new ErroControle('O controlador está zerado: não há malha para fechar.');
    const dia = h('div', '', 'rola'); dia.innerHTML = diagrama(H.num.length > 1 || H.den.length > 1 || H.num[0] !== H.den[0]); L.append(dia);
    const m = fechar(C, G, H);
    if (est.ver === 'digital') { digital(L, est, usado, C, G, H, criar); return; }
    L.append(rico('div', `C(s) = ${fracao(C)}`, 'rola'), rico('div', `[Y(s)//R(s)] = ${fracao(m.T)}`, 'rola'), h('p', `Malha fechada. ${estavel(raizes(m.den))}`));
    if (est.ver === 'resposta') {
      const barra = h('div', '', 'linha'), F = m[est.curva], esforco = est.curva === 'U';
      lista(barra, 'Curva', 'curva', [['T', 'Saída, degrau na referência'], ['U', 'Esforço u, degrau na referência'], ['D', 'Saída, perturbação na entrada da planta']]); L.append(barra);
      if (F.num.length > F.den.length) throw new ErroControle('O esforço teria um impulso no instante do degrau. Ponha um filtro na derivada (Tf maior que zero).');
      const f = fatorar(F), cv = h('canvas'), leitura = h('p', 'Deslize o dedo no gráfico para ler um ponto.'); cv.setAttribute('aria-label', 'Resposta ao degrau');
      tempo(cv, resposta(f, 'degrau').v, horizonte(f.polos), leitura); L.append(cv, leitura);
      if (est.curva === 'T' && raizes(m.den).every((p) => p.re < 0) && F.num.at(-1)) {
        const d = desempenho(F), t = h('table', '', 'livre');
        for (const [a, b] of [['Valor final', puro(d.final)], ['Sobressinal', d.sobressinal ? `${numero(d.sobressinal, 3)} %, no pico de ${puro(d.pico)} em ${seg(d.tPico)}` : 'não há'], ['Subida, 10 a 90 %', seg(d.subida)], ['Acomodação em 2 %', seg(d.acomodacao)]]) t.append(h('tr', '', '', h('th', a), h('td', b)));
        L.append(t);
      }
      if (esforco) L.append(h('p', 'Compare com o que o seu atuador consegue dar. Num Uno a saída vai de 0 a 5 V.', 'nota'));
      if (est.tipo !== 'C') sintonia(L, est, vz(G, H), refazer);
    } else if (est.ver === 'lugar') telaLugar(L, est, m.L, refazer);
    else if (est.ver === 'nyquist') telaNyquist(L, est, m.L, refazer);
    else if (est.ver === 'bode') { const f = (x: number) => valer(m.L, cx(0, 2 * Math.PI * x)); blocoBode(L, f, ...faixaAutomatica(f), undefined, false); L.append(h('p', 'O gráfico é o da malha aberta, C·G·H.', 'nota')); textoMargens(L, m.L); }
    else telaRouth(L, m.L, m.den, H);
  } catch (x) { if (!(x instanceof ErroPolinomio) && !(x instanceof Error && !est.g)) throw x; L.append(h('p', x.message)); }
}

/** Malha padrão, com o bloco do sensor só quando ele não é 1. */
function diagrama(sensor: boolean) {
  const cxa = (x: number, y: number, t: string) => `<rect class="fundo" x="${x}" y="${y - 20}" width="72" height="40" rx="3"/><text x="${x + 36}" y="${y + 5}">${t}</text>`, seta = (x: number, y: number, a = 0) => `<path class="cheio" transform="translate(${x} ${y}) rotate(${a})" d="M0 0l-9-5v10z"/>`;
  return `<svg class="malha" viewBox="0 0 520 120" role="img" aria-label="Diagrama de blocos da malha"><path d="M20 34H66M94 34H150M222 34H300M372 34H500M440 34V92H${sensor ? '312M240 92H80' : '80'}V48"/><circle class="fundo" cx="80" cy="34" r="14"/>${cxa(150, 34, 'C(s)')}${cxa(300, 34, 'G(s)')}${sensor ? cxa(240, 92, 'H(s)') : ''}${seta(66, 34)}${seta(150, 34)}${seta(300, 34)}${seta(500, 34)}${seta(80, 48, -90)}<text x="30" y="24">r</text><text x="122" y="24">e</text><text x="262" y="24">u</text><text x="480" y="24">y</text><text x="58" y="56">−</text><text x="58" y="24">+</text></svg>`;
}

function sintonia(L: HTMLElement, est: EstadoControle, G: Racional, refazer: () => void) {
  const saida = h('div'), regra = est.tipo as 'P' | 'PI' | 'PID';
  const usar = (f: () => { pid: Pid; texto: string }) => () => {
    try { const r = f(); saida.replaceChildren(h('p', r.texto), rico('p', `Kp = ${numero(r.pid.kp)}${r.pid.ki ? `;  Ki = ${numero(r.pid.ki)}` : ''}${r.pid.kd ? `;  Kd = ${numero(r.pid.kd)};  Tf = ${numero(r.pid.tf)} s` : ''}`), botao('Usar estes ganhos', () => { Object.assign(est, r.pid, r.pid.kd ? {} : { kd: est.kd, tf: est.tf }, r.pid.ki ? {} : { ki: est.ki }); refazer(); })); }
    catch (e) { if (!(e instanceof ErroPolinomio)) throw e; saida.replaceChildren(h('p', e.message)); }
  };
  L.append(h('h3', 'Sintonia de Ziegler-Nichols'), h('div', '', 'linha',
    botao('Pela oscilação', usar(() => { const r = znOscilacao(G, regra); return { pid: r.pid, texto: `Só com ganho, a malha oscila sem parar em Ku = ${puro(r.Ku)}, com período Tu = ${seg(r.Tu)}.` }; })),
    botao('Pela curva de reação', usar(() => { const r = znReacao(G, regra); return { pid: r.pid, texto: `Da tangente no degrau da planta: ganho ${puro(r.K)}, atraso ${seg(r.atraso)} e constante de tempo ${seg(r.T)}.` }; }))), saida,
    h('p', 'É um ponto de partida: costuma dar sobressinal alto. Reduza Kp e confira o esforço.', 'nota'));
}

function textoMargens(L: HTMLElement, A: Racional) {
  const m = margens(A), inf = (k: number) => (k === Infinity ? 'sem limite' : puro(k));
  L.append(h('h3', 'Margens'));
  if (!m.faixas.some(([a, b]) => a < 1 && b > 1)) L.append(h('p', 'A malha fechada não é estável com este controlador, então não há margem.'));
  else {
    L.append(h('p', m.ganho ? `Margem de ganho: ${numero(20 * Math.log10(m.ganho.k), 3)} dB. Multiplicar o ganho por ${puro(m.ganho.k)} põe a malha no limite, em ${rad(m.ganho.w)}.` : 'Margem de ganho infinita: nenhum aumento de ganho desestabiliza este modelo.'));
    L.append(h('p', m.fase ? `Margem de fase: ${numero(m.fase.graus, 3)}°, em ${rad(m.fase.w)}. A malha aguenta um atraso de até ${seg(m.fase.atraso)}.` : 'O ganho da malha aberta não passa por 1: não há margem de fase para medir.'));
  }
  L.append(h('p', m.faixas.length ? `Estável com o ganho multiplicado por K: ${m.faixas.map(([a, b]) => (a ? (b === Infinity ? `acima de ${puro(a)}` : `de ${puro(a)} a ${inf(b)}`) : b === Infinity ? 'qualquer K positivo' : `até ${puro(b)}`)).join(' e ')}.` : 'Nenhum K positivo estabiliza a malha.'));
}

function telaNyquist(L: HTMLElement, est: EstadoControle, A: Racional, refazer: () => void) {
  const n = nyquist(A), cv = h('canvas'), maior = Math.max(...n.pontos.map((p) => modulo(p.v))), R = est.perto ? 2.2 : Math.min(60, Math.max(1.5, maior * 1.15)), m = margens(A);
  cv.style.height = '380px'; cv.setAttribute('aria-label', 'Diagrama de Nyquist');
  aoVer(cv, () => {
    const p = preparar(cv); if (!p) return;
    const { g, w, h: alt } = p, k = Math.min(w, alt) / 2 / R, X = (x: number) => w / 2 + x * k, Y = (y: number) => alt / 2 - y * k;
    linha(g, 0, Y(0), w, Y(0), '#4a6a88'); linha(g, X(0), 0, X(0), alt, '#4a6a88');
    g.strokeStyle = '#4a6a88'; g.setLineDash([4, 5]); g.beginPath(); g.arc(X(0), Y(0), k, 0, 7); g.stroke(); g.setLineDash([]);
    // Longe da tela a curva é cortada, para o traço de um integrador não virar números enormes.
    const visivel = (v: Cx) => modulo(v) < 40 * R;
    for (const s of [-1, 1]) { g.strokeStyle = s > 0 ? '#ffd23f' : '#4cc9f0'; g.setLineDash(s > 0 ? [] : [7, 5]); g.lineWidth = 2.5; g.beginPath(); n.pontos.forEach(({ v }) => { if (visivel(v)) g.lineTo(X(v.re), Y(s * v.im)); }); g.stroke(); }
    g.setLineDash([]);
    // Seta no trecho visível, no sentido de ω crescente.
    const vis = n.pontos.filter((q) => Math.abs(q.v.re) < R * 0.9 && Math.abs(q.v.im) < R * 0.9 && modulo(q.v) > R * 0.15), i = n.pontos.indexOf(vis[vis.length >> 1]);
    if (i > 0) { const a = n.pontos[i - 1].v, b = n.pontos[i].v, ang = Math.atan2(-(b.im - a.im), b.re - a.re), x = X(b.re), y = Y(b.im); g.fillStyle = '#ffd23f'; g.beginPath(); for (const d of [0, 2.6, -2.6]) g.lineTo(x + 12 * Math.cos(ang + d), y + 12 * Math.sin(ang + d)); g.fill(); }
    g.strokeStyle = '#ff7aa2'; g.lineWidth = 3; g.beginPath(); g.moveTo(X(-1) - 7, Y(0)); g.lineTo(X(-1) + 7, Y(0)); g.moveTo(X(-1), Y(0) - 7); g.lineTo(X(-1), Y(0) + 7); g.stroke();
    g.fillStyle = '#ff7aa2'; g.fillText('−1', X(-1) - 26, Y(0) - 8); g.fillStyle = '#c3d8ee'; g.fillText('Re', w - 24, Y(0) - 6); g.fillText('Im', X(0) + 6, 16);
  });
  L.append(cv, h('p', 'Amarelo: ω positivo, com a seta para onde ω cresce. Azul tracejado: ω negativo, o espelho.', 'nota'), h('div', '', 'linha', botao(est.perto ? 'Ver a curva inteira' : 'Ver perto de −1', () => { est.perto = !est.perto; refazer(); })));
  const voltas = n.N ? `${Math.abs(n.N)} no sentido ${n.N > 0 ? 'horário' : 'anti-horário'}` : 'nenhuma';
  L.append(h('p', `Polos da malha aberta à direita: P = ${n.P}. Voltas em torno de −1: ${voltas}, N = ${n.N}. Polos da malha fechada à direita: Z = N + P = ${n.Z}.`));
  if (raizes(A.den).some((p) => modulo(p) === 0)) L.append(h('p', 'Há polo na origem: a curva se fecha por um arco de raio infinito no sentido horário, que o desenho não mostra, mas que conta nas voltas.', 'nota'));
  if (m.giros.length) L.append(h('p', `Cruza o eixo real negativo em ${m.giros.map((g) => `−${puro(1 / g.k)} (${rad(g.w)})`).join('; ')}.`));
  textoMargens(L, A);
}

function telaLugar(L: HTMLElement, est: EstadoControle, A: Racional, refazer: () => void) {
  const l = lugar(A), m = margens(A), cv = h('canvas'), barra = h('input'), texto = h('p'), aplicar = botao('Usar este ganho', () => { if (est.tipo === 'C') est.c = `${Number(est.k.toPrecision(4))}*(${est.c})`; else for (const c of ['kp', 'ki', 'kd'] as const) est[c] *= est.k; est.k = 1; refazer(); });
  cv.style.height = '400px'; cv.setAttribute('aria-label', 'Lugar das raízes');
  const eixo = m.giros.filter((g) => g.w > 0 && g.w < Infinity), marcos = [...l.polos, ...l.zeros, ...l.rupturas.map((r) => cx(r.s)), ...eixo.map((g) => cx(0, g.w)), ...polosCom(A, 1)];
  const R = 1.35 * Math.max(1e-9, ...marcos.map(modulo)) / est.zoom || 1;
  const desenhar = () => {
    const p = preparar(cv); if (!p) return;
    const { g, w, h: alt } = p, k = Math.min((0.68 * w) / R, alt / 2 / R), x0 = Math.min(0.72 * w, w - 0.3 * R * k), X = (r: number) => x0 + r * k, Y = (i: number) => alt / 2 - i * k;
    g.fillStyle = 'rgba(255, 122, 162, .09)'; g.fillRect(X(0), 0, w, alt);
    linha(g, 0, Y(0), w, Y(0), '#4a6a88'); linha(g, X(0), 0, X(0), alt, '#86a5c2'); g.fillStyle = '#c3d8ee'; g.fillText('σ', w - 14, Y(0) - 6); g.fillText('jω', X(0) + 6, 16);
    g.setLineDash([5, 6]); for (const a of l.assintotas.angulos) linha(g, X(l.assintotas.centro), Y(0), X(l.assintotas.centro) + 3000 * Math.cos((a * Math.PI) / 180), Y(0) - 3000 * Math.sin((a * Math.PI) / 180), '#4a6a88'); g.setLineDash([]);
    g.lineWidth = 2.5; l.ramos.forEach((r, i) => { g.strokeStyle = ['#ffd23f', '#4cc9f0', '#9be564', '#c9a7ff', '#ff9f43', '#5ee6c5'][i % 6]; g.beginPath(); for (const q of r) if (modulo(q) < 50 * R * est.zoom) g.lineTo(X(q.re), Y(q.im)); g.stroke(); });
    g.strokeStyle = '#ffffff'; g.lineWidth = 2;
    for (const q of l.polos) { const x = X(q.re), y = Y(q.im); g.beginPath(); g.moveTo(x - 6, y - 6); g.lineTo(x + 6, y + 6); g.moveTo(x + 6, y - 6); g.lineTo(x - 6, y + 6); g.stroke(); }
    for (const q of l.zeros) { g.beginPath(); g.arc(X(q.re), Y(q.im), 7, 0, 7); g.stroke(); }
    const agora = polosCom(A, est.k); g.fillStyle = '#ff7aa2'; for (const q of agora) { g.beginPath(); g.arc(X(q.re), Y(q.im), 6, 0, 7); g.fill(); }
    texto.replaceChildren(rico('p', `K = ${puro(est.k)}. Polos: ${pares(agora).map((q) => `${escreverCx(q)}${q.im ? ` (ζ = ${numero(-q.re / modulo(q), 3)})` : ''}`).join(';  ')}`), agora.every((q) => q.re < 0) ? 'Estável.' : 'Não é estável.');
    aplicar.disabled = est.k === 1;
  };
  const LO = Math.log10(Math.min(1, l.kMax / 1e8)), HI = Math.log10(Math.max(1, l.kMax)); barra.type = 'range'; barra.min = '0'; barra.max = '1000'; barra.value = String((1000 * (Math.log10(est.k) - LO)) / (HI - LO)); barra.className = 'larga'; barra.setAttribute('aria-label', 'Ganho K');
  barra.oninput = () => { est.k = Number((10 ** (LO + (Number(barra.value) / 1000) * (HI - LO))).toPrecision(3)); desenhar(); };
  aoVer(cv, desenhar);
  L.append(cv, h('label', 'Ganho K, que multiplica o controlador', '', barra), texto, h('div', '', 'linha', aplicar, botao('Aproximar', () => { est.zoom *= 3; refazer(); }), ...(est.zoom > 1 ? [botao('Afastar', () => { est.zoom /= 3; refazer(); })] : [])), h('p', '× polos da malha aberta (K = 0), ○ zeros (K infinito), ponto rosa: polos com o K escolhido. Faixa rosa: lado instável.', 'nota'));
  if (l.assintotas.angulos.length) L.append(h('p', `Assíntotas: saem de σ = ${puro(l.assintotas.centro)}, em ${l.assintotas.angulos.map((a) => `${numero(a > 180 ? a - 360 : a)}°`).join(', ')}.`));
  if (l.rupturas.length) L.append(h('p', `Ramos se encontram no eixo real em ${l.rupturas.map((r) => `${puro(r.s)} (K = ${puro(r.k)})`).join('; ')}.`));
  if (eixo.length) L.append(h('p', `Cruza o eixo vertical em ${eixo.map((g) => `±${numero(g.w)} rad/s (K = ${puro(g.k)})`).join('; ')}.`));
}

function telaRouth(L: HTMLElement, A: Racional, den: number[], H: Racional) {
  const r = routh(den), t = h('table', '', 'verdade');
  for (const l of r.linhas) t.append(h('tr', '', '', rico('td', `s^{${l.grau}}`), ...l.v.map((x, i) => h('td', '', '', i ? puro(x) : h('b', puro(x))))));
  L.append(h('h3', 'Tabela de Routh'), rico('p', `Polinômio característico: ${escreverPol(den)}`), h('div', '', 'rola', t));
  for (const l of r.linhas) if (l.nota) L.append(h('p', `Linha ${l.grau}: ${l.nota}.`, 'nota'));
  const nula = r.linhas.some((l) => l.nota?.startsWith('linha'));
  L.append(h('p', r.trocas ? `${r.trocas} ${r.trocas > 1 ? 'trocas' : 'troca'} de sinal na primeira coluna: ${r.trocas > 1 ? `${r.trocas} polos` : '1 polo'} à direita. Instável.` : nula ? 'Nenhuma troca de sinal, mas houve linha nula: há polos sobre o eixo vertical, e a malha está no limite.' : 'Nenhuma troca de sinal na primeira coluna: estável.'));
  const e = erros(A), v = (x: number) => (x === Infinity ? 'infinito' : puro(x));
  L.append(h('h3', 'Erro em regime'), h('p', `Sistema do tipo ${e.tipo}: ${e.tipo === 1 ? '1 integrador' : `${e.tipo > 0 ? e.tipo : 'nenhum'} integrador${e.tipo > 1 ? 'es' : ''}`} na malha aberta.`));
  const q = h('table'); q.append(h('tr', '', '', ...['Entrada', 'Constante', 'Erro'].map((x) => h('th', x))));
  for (const [a, b, d] of [['Degrau', `Kp = ${v(e.Kp)}`, e.degrau], ['Rampa', `Kv = ${v(e.Kv)}`, e.rampa], ['Parábola', `Ka = ${v(e.Ka)}`, e.parabola]] as const) q.append(h('tr', '', '', h('td', a), h('td', b), h('td', v(d))));
  L.append(q, h('p', `Só vale se a malha fechada for estável.${H.num.length > 1 || H.den.length > 1 || H.num[0] !== H.den[0] ? ' Com sensor diferente de 1, é o erro medido, r − H·y.' : ''}`, 'nota'));
}

function digital(L: HTMLElement, est: EstadoControle, p: Pid, C: Racional, G: Racional, H: Racional, criar: (p: Projeto) => void) {
  const Gz = discretizar(G, est.Ts), GHz = discretizar(vz(G, H), est.Ts), Cz = est.tipo === 'C' ? tustin(C, est.Ts) : pidZ(p, est.Ts);
  // O sensor é contínuo e fica entre a planta e o amostrador: com dinâmica, entra na malha junto de G.
  const dinamico = H.den.length > 1, laco = dinamico ? fechar(Cz, GHz, { num: [1], den: [1] }) : fechar(Cz, Gz, H), num = vz(vz(Cz, Gz), { num: GHz.den, den: [1] }).num, T: Racional = dinamico ? { num, den: vz({ num: laco.den, den: [1] }, { num: Gz.den, den: [1] }).num } : laco.T;
  const ok = estavelZ(laco.den), cont = fechar(C, G, H), fc = fatorar(cont.T), prop = cont.T.num.length <= cont.T.den.length;
  L.append(rico('div', `G(z) = ${fracao(Gz, 'z')}`, 'rola'), rico('div', `C(z) = ${fracao(Cz, 'z')}`, 'rola'), h('p', ok ? 'Malha digital estável: todos os polos dentro do círculo.' : 'Malha digital instável: há polo fora do círculo, ou em cima dele.'));
  let Tf = prop ? horizonte(fc.polos) : 100 * est.Ts;
  const y = degrauZ(T, Math.min(5000, Math.ceil(Tf / est.Ts) + 1)), estoura = y.findIndex((q) => !(Math.abs(q) < 50)); if (estoura > 0) Tf = Math.min(Tf, estoura * est.Ts);
  const cv = h('canvas'), leitura = h('p', 'Deslize o dedo no gráfico para ler um ponto.'), cz = h('canvas'); cv.setAttribute('aria-label', 'Resposta ao degrau com controle digital'); cz.setAttribute('aria-label', 'Polos da malha digital no plano z');
  tempo(cv, (t) => y[Math.min(y.length - 1, Math.floor(t / est.Ts + 1e-9))], Tf, leitura, prop ? resposta(fc, 'degrau').v : undefined);
  plano(cz, { ganho: 1, zeros: [], polos: raizes(laco.den) }, true);
  L.append(h('h3', 'Resposta ao degrau'), cv, leitura, h('p', `Amarelo: a saída nas amostras. Azul: com o controlador contínuo.${est.tipo === 'C' ? ' C(z) vem da transformação bilinear (Tustin).' : ' C(z) usa diferença para trás, igual ao programa.'}`, 'nota'), h('h3', 'Polos em z'), cz);
  if (raizes(cont.den).every((q) => q.re < 0) && prop && cont.T.num.at(-1)) { const s = desempenho(cont.T).subida; if (s > 0) L.append(h('p', `Regra prática: de 10 a 30 amostras na subida, ou seja, Ts entre ${seg(s / 30)} e ${seg(s / 10)}.`)); }
  if (est.tipo === 'C') { L.append(h('p', 'O programa para o Uno sai com os controladores P, PI e PID.', 'nota')); return; }
  const meia = Number(Math.max(0.05, Tf).toPrecision(2)), codigo = sketchPid(p, est.Ts, meia), copia = botao('Copiar', () => void copiar(codigo).then((x) => { copia.textContent = x ? 'Copiado' : 'Não consegui copiar'; })), aviso = h('p');
  L.append(h('h3', 'Programa para o Uno'), h('div', '', 'linha', botao('Criar projeto com o Uno e a planta', () => { try { criar(projetoPid(G, p, est.Ts, meia)); } catch (x) { if (!(x instanceof ErroPolinomio)) throw x; aviso.textContent = x.message; } }), copia), aviso);
  if (est.Ts < 1e-3) L.append(h('p', 'Abaixo de 1 ms a conta pode não caber no período do Uno.', 'nota'));
  if (H.num.length > 1 || H.den.length > 1 || H.num[0] !== H.den[0]) L.append(h('p', 'O circuito pronto liga a planta direto em A0: o sensor H(s) fica de fora.', 'nota'));
  L.append(h('p', 'O Uno só dá de 0 a 5 V. Se o esforço passar disso, a resposta real fica mais lenta que a do gráfico.', 'nota'), h('pre', codigo, 'codigo'));
}

function telaEstados(L: HTMLElement, est: EstadoControle, G: Racional, texto: (onde: HTMLElement, rotulo: string, k: 'polos' | 'obs') => void) {
  const barra = h('div', '', 'linha'); texto(barra, 'Polos da malha fechada', 'polos'); texto(barra, 'Polos do observador', 'obs'); L.append(barra);
  const e = porEstados(G, deRaizes(lerPolos(est.polos)), deRaizes(lerPolos(est.obs))), mat = (nome: string, M: Mat) => { const t = h('table', '', 'matriz'); M.forEach((l) => t.append(h('tr', '', '', ...l.map((x) => h('td', puro(x)))))); return h('div', '', 'linha', h('b', `${nome} =`), t); };
  L.append(rico('p', 'ẋ = A·x + B·u;  y = C·x + D·u.  Os estados são os da forma canônica controlável.'), h('div', '', 'rola', mat('A', e.A), mat('B', e.B), mat('C', e.C), h('p', `D = ${puro(e.D)}`)));
  L.append(h('h3', 'Ganhos'), h('p', 'u = N·r − K·x', 'grande'), h('div', '', 'rola', mat('K', [e.K])), h('p', `N = ${puro(e.N)}, para a saída chegar à referência.`), h('p', 'Observador: a correção é L·(y − ŷ).'), h('div', '', 'rola', mat('L', e.L.map((x) => [x]))));
  const f = fatorar(e.T), cv = h('canvas'), leitura = h('p', 'Deslize o dedo no gráfico para ler um ponto.'); cv.setAttribute('aria-label', 'Resposta ao degrau com realimentação de estados');
  L.append(h('h3', 'Resposta ao degrau'), h('p', estavel(f.polos))); tempo(cv, resposta(f, 'degrau').v, horizonte(f.polos), leitura); L.append(cv, leitura, h('p', 'Vale com o observador já acertado: ele não muda esta curva, só esconde os estados que você não mede.', 'nota'));
}
