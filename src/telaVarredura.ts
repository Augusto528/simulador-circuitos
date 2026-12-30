// Varredura e tolerância do painel Análise. As contas ficam em varredura.ts.
import { Analise } from './analise.ts';
import { CORES, linha, preparar } from './grafico.ts';
import { nomeCurto, TIPOS } from './pecas.ts';
import type { Projeto } from './projeto.ts';
import { aoVer, h } from './telaAnalise.ts';
import { bonito, botao } from './telaSinais.ts';
import { lerValor, mostrarValor } from './valor.ts';
import { COM_TOLERANCIA, linhasDe, medida, NOME, pontos, sortear, UNID, variaveis, varrer, type Medida } from './varredura.ts';

export interface EstadoVarredura { ver: 'valor' | 'tolerancia'; alvo: string; de: string; ate: string; log: boolean | null; y: string; x: string; tol: Record<string, number>; min: string; max: string; semente: number }
export const VARREDURA_PADRAO: EstadoVarredura = { ver: 'valor', alvo: '', de: '', ate: '', log: null, y: '', x: '', tol: { resistor: 5, capacitor: 10, indutor: 10 }, min: '', max: '', semente: 1 };
type Ponto = { x: number; y: number; texto: string };

export function telaVarredura(L: HTMLElement, topo: HTMLElement, est: EstadoVarredura, p: Projeto, f: number, refazer: () => void, criar: (p: Projeto) => void) {
  const lista = (rotulo: string, itens: [string, string][], atual: string, mudar: (v: string) => void) => {
    const s = h('select'); s.append(...itens.map(([v, t]) => new Option(t, v, false, v === atual)));
    s.onchange = () => { mudar(s.value); refazer(); };
    topo.append(h('label', '', '', rotulo, s));
  };
  const campo = (rotulo: string, valor: string, mudar: (t: string) => void, dica = '') => {
    const e = h('input'); e.value = valor; e.placeholder = dica; e.onfocus = () => e.select();
    e.onchange = () => { mudar(e.value.trim()); refazer(); };
    topo.append(h('label', '', '', rotulo, e));
  };
  const base = linhasDe(p, f), medidas = base.flatMap((l) => (l.i ? (['v', 'i', 'p'] as const) : (['v'] as const)).map((tipo): Medida => ({ tipo, nome: l.nome })));
  const chave = (m: Medida) => `${m.tipo} ${m.nome}`, nome = (m: Medida) => `${NOME[m.tipo]} em ${m.nome}`, opcoes = medidas.map((m): [string, string] => [chave(m), nome(m)]), achar = (k: string) => medidas.find((m) => chave(m) === k);
  lista('Ver', [['valor', 'Varrer um valor'], ['tolerancia', 'Tolerância das peças']], est.ver, (v) => { est.ver = v as EstadoVarredura['ver']; });

  if (est.ver === 'tolerancia') {
    const tipos = Object.keys(COM_TOLERANCIA).filter((t) => p.pecas.some((q) => q.tipo === t));
    if (!tipos.length) throw new Error('A tolerância vale para resistor, capacitor e indutor, e este circuito não tem nenhum.');
    const y = achar(est.y) ?? achar(`v ${nomeCurto(p.pecas.findLast((q) => q.tipo in COM_TOLERANCIA)!)}`)!, u = UNID[y.tipo];
    lista('Medir', opcoes, chave(y), (v) => { est.y = v; est.min = est.max = ''; });
    for (const t of tipos) campo(`${TIPOS[t].nome}, ±%`, String(est.tol[t]).replace('.', ','), (v) => { const n = lerValor(v); if (n !== null && n >= 0 && n < 100) est.tol[t] = n; });
    campo('Aceito de', est.min, (v) => { est.min = v; }, 'opcional'); campo('Aceito até', est.max, (v) => { est.max = v; }, 'opcional');
    let s = est.semente;
    // Sorteio com semente: a tela refeita mostra os mesmos valores.
    const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
    const certo = medida(base, y, f)!, r = sortear(p, est.tol, 300, f, y, rnd), vs = r.map((k) => k.valor);
    if (!vs.length) throw new Error('Nenhum sorteio teve solução.');
    const lo = Math.min(...vs), hi = Math.max(...vs), M = (x: number) => mostrarValor(x, u, 4), a = lerValor(est.min), b = lerValor(est.max), pct = (x: number) => (certo ? ` (${x >= certo ? '+' : '−'}${mostrarValor(Math.abs((100 * (x - certo)) / certo), '', 3)} %)` : '');
    const cv = h('canvas'); cv.setAttribute('aria-label', `Distribuição de ${nome(y)}`);
    histograma(cv, vs, certo, [a, b], u);
    L.append(cv, h('p', `Com os valores do desenho: ${M(certo)}. Nos ${vs.length} sorteios: de ${M(lo)}${pct(lo)} a ${M(hi)}${pct(hi)}, média ${M(vs.reduce((t, x) => t + x, 0) / vs.length)}.`));
    if (a !== null || b !== null) L.append(h('p', `${mostrarValor((100 * vs.filter((x) => x >= (a ?? -Infinity) && x <= (b ?? Infinity)).length) / vs.length, '', 3)} % ficaram dentro do que você aceita.`, 'grande'));
    const pior = r.reduce((x, k) => (Math.abs(k.valor - certo) > Math.abs(x.valor - certo) ? k : x));
    L.append(h('div', '', 'linha', botao('Sortear de novo', () => { est.semente++; refazer(); }), botao('Abrir o pior sorteio', () => {
      const n = structuredClone(p); n.nome = `${p.nome}, pior sorteio`.slice(0, 80);
      for (const q of n.pecas) if (q.id in pior.valores) q.v[COM_TOLERANCIA[q.tipo]] = Number(pior.valores[q.id].toPrecision(4));
      criar(n);
    })), h('p', 'Cada peça sai com um valor qualquer dentro da faixa, todos com a mesma chance. Fontes e semicondutores ficam como estão.', 'nota'));
    return;
  }

  const vars = variaveis(p), id = (v: (typeof vars)[0]) => `${v.peca}.${v.campo.id}`, nl = p.pecas.some((q) => ['diodo', 'led', 'zener'].includes(q.tipo));
  if (!vars.length) throw new Error('Este circuito não tem valor para varrer.');
  // Com diodo interessa a fonte; sem ele, um resistor, que pode ser a carga.
  const tipoDe = (v: (typeof vars)[0]) => p.pecas.find((q) => q.id === v.peca)!.tipo, alvo = vars.find((v) => id(v) === est.alvo) ?? vars.find((v) => tipoDe(v) === (nl ? 'fonte' : 'resistor')) ?? vars[0], c = alvo.campo, un = c.unid ?? '';
  lista('Variar', vars.map((v) => [id(v), v.nome]), id(alvo), (v) => { est.alvo = v; est.de = est.ate = ''; est.log = null; est.x = est.y = ''; });
  const positivo = (c.min ?? -Infinity) > 0 && c.max === undefined, auto = c.max !== undefined ? [c.min ?? 0, c.max] : positivo ? [alvo.valor / 20, alvo.valor * 20] : [0, 2 * alvo.valor || 10];
  let de = lerValor(est.de) ?? auto[0], ate = lerValor(est.ate) ?? auto[1];
  const vale = (x: number) => x >= (c.min ?? -Infinity) && x <= (c.max ?? Infinity);
  if (!(vale(de) && vale(ate) && ate > de)) { L.append(h('p', `Faixa inválida para ${alvo.nome}: usei a automática.`)); [de, ate] = auto; }
  const log = (est.log ?? positivo) && de > 0;
  campo('De', mostrarValor(de, un, 4), (v) => { est.de = v; }); campo('Até', mostrarValor(ate, un, 4), (v) => { est.ate = v; });
  lista('Escala', [['lin', 'Linear'], ['log', 'Logarítmica']], log ? 'log' : 'lin', (v) => { est.log = v === 'log'; });
  const dele = nomeCurto(p.pecas.find((q) => q.id === alvo.peca)!), diodo = nl && p.pecas.find((q) => ['diodo', 'led', 'zener'].includes(q.tipo));
  const y = achar(est.y) ?? (diodo ? achar(`i ${nomeCurto(diodo)}`) : achar(`p ${dele}`)) ?? achar(`v ${dele}`) ?? medidas[0], x = est.x ? achar(est.x) : !est.y && diodo ? achar(`v ${nomeCurto(diodo)}`) : undefined;
  lista('Medir', opcoes, chave(y), (v) => { est.x = x ? chave(x) : ''; est.y = v; });
  lista('No eixo de baixo', [['', 'O valor que varia'], ...opcoes], x ? chave(x) : '', (v) => { est.y = chave(y); est.x = v; });

  const xs = pontos(de, ate, log), r = varrer(p, alvo.peca, c.id, xs, f, x ? [y, x] : [y]), M = (v: number) => mostrarValor(v, UNID[y.tipo], 4), ux = x ? UNID[x.tipo] : un;
  const pts = r.map((l, i): Ponto | null => { const X = x ? l[1] : xs[i]; return l[0] === null || X === null ? null : { x: X, y: l[0], texto: `${dele} = ${mostrarValor(xs[i], un, 4)}: ${x ? `${mostrarValor(X, ux, 4)}, ` : ''}${M(l[0])}` }; }), bons = pts.filter((q) => q !== null);
  if (!bons.length) throw new Error('O circuito não tem solução em nenhum ponto desta faixa.');
  // Curva da própria peça: a reta de carga vem do equivalente do resto do circuito.
  const peca = x?.tipo === 'v' && y.tipo === 'i' && x.nome === y.nome && !f ? p.pecas.find((q) => nomeCurto(q) === x.nome && TIPOS[q.tipo].pinos.length === 2) : undefined;
  let reta: { v: number; r: number } | undefined;
  if (peca && peca.id !== alvo.peca) { const a = new Analise(p, peca.id), t = a.thevenin(...a.porta(peca), 0); if (t.z && t.z.re > 1e-6) reta = { v: t.v.re, r: t.z.re }; }
  const agora = medida(base, y, f)!, marca = { x: x ? medida(base, x, f)! : alvo.valor, y: agora };
  const cv = h('canvas'), leitura = h('p', 'Deslize o dedo no gráfico para ler um ponto.');
  cv.style.height = '340px'; cv.setAttribute('aria-label', `${nome(y)} conforme ${x ? nome(x) : alvo.nome}`);
  desenharXY(cv, pts, { ux, uy: UNID[y.tipo], log: log && !x, reta, marca, leitura });
  const topoY = bons.reduce((a, b) => (b.y > a.y ? b : a)), fundo = bons.reduce((a, b) => (b.y < a.y ? b : a)), ponta = topoY === bons[0] || topoY === bons.at(-1);
  L.append(h('p', `${nome(y)}, por ${x ? nome(x).toLowerCase().replace(x.nome.toLowerCase(), x.nome) : alvo.nome}`, 'nota'), cv, leitura);
  if (topoY.y - fundo.y <= 1e-9 * Math.abs(topoY.y)) L.append(h('p', `${nome(y)} não depende deste valor.`));
  else L.append(h('p', `Máximo ${M(topoY.y)}${ponta ? ', na ponta da faixa' : ''}, com ${dele} = ${topoY.texto.split(' = ')[1].split(':')[0]}. Mínimo ${M(fundo.y)}.`));
  if (reta) L.append(h('p', `Tracejado: reta de carga do resto do circuito com os valores de agora, de ${mostrarValor(reta.v, 'V', 4)} a ${mostrarValor(reta.v / reta.r, 'A', 4)} (Rth = ${mostrarValor(reta.r, 'Ω', 4)}). A peça trabalha onde ela cruza a curva.`));
  L.append(h('p', `Bolinha rosa: os valores do desenho.${bons.length < pts.length ? ` Em ${pts.length - bons.length} dos ${pts.length} pontos o circuito não tem solução, e a curva pula.` : ''}`, 'nota'));
}

function eixo(lo: number, hi: number) { const p = bonito((hi - lo) / 5 || Math.abs(hi) / 5 || 1); return { p, lo: Math.floor(lo / p + 1e-9) * p, hi: Math.ceil(hi / p - 1e-9) * p || p }; }

function desenharXY(cv: HTMLCanvasElement, pts: (Ponto | null)[], o: { ux: string; uy: string; log: boolean; reta?: { v: number; r: number }; marca: { x: number; y: number }; leitura: HTMLElement }) {
  const bons = pts.filter((q) => q !== null), xs = [...bons.map((q) => q.x), ...(o.reta ? [0, o.reta.v] : [])], ys = [...bons.map((q) => q.y), o.marca.y], ex = eixo(Math.min(...xs), Math.max(...xs)), ey = eixo(Math.min(0, ...ys), Math.max(0, ...ys)), x0 = Math.min(...xs), x1 = Math.max(...xs), E = 62;
  if (o.log) { ex.lo = x0; ex.hi = x1; }
  const desenhar = (dedo?: { x: number; y: number }) => {
    const p = preparar(cv);
    if (!p) return;
    const { g, w, h: alt } = p, base = alt - 24, X = (v: number) => E + (w - E - 10) * (o.log ? Math.log(v / ex.lo) / Math.log(ex.hi / ex.lo) : (v - ex.lo) / (ex.hi - ex.lo)), Y = (v: number) => base - ((v - ey.lo) / (ey.hi - ey.lo)) * (base - 10);
    g.lineWidth = 1; g.fillStyle = '#c3d8ee'; g.textAlign = 'right';
    for (let v = ey.lo; v <= ey.hi + ey.p / 2; v += ey.p) { const z = Math.abs(v) < ey.p / 1e3; linha(g, E, Y(v), w - 10, Y(v), z ? '#86a5c2' : '#1f3850'); g.fillText(mostrarValor(z ? 0 : v, o.uy), E - 5, Math.max(13, Y(v) + 4)); }
    g.textAlign = 'center';
    const rotulo = (v: number, cor: string, com: boolean) => { linha(g, X(v), 10, X(v), base, cor); if (com) g.fillText(mostrarValor(v, o.ux), Math.max(E + 10, Math.min(w - 26, X(v))), alt - 7); };
    if (o.log) for (let d = Math.floor(Math.log10(ex.lo)); d <= Math.log10(ex.hi); d++) for (let m = 1; m < 10; m++) { const v = m * 10 ** d; if (v >= ex.lo * 0.999 && v <= ex.hi * 1.001) rotulo(v, m === 1 ? '#4a6a88' : '#182c40', m === 1); }
    else for (let v = ex.lo; v <= ex.hi + ex.p / 2; v += ex.p) { const z = Math.abs(v) < ex.p / 1e3; rotulo(z ? 0 : v, z ? '#86a5c2' : '#1f3850', true); }
    g.save(); g.beginPath(); g.rect(E, 6, w - E - 8, base - 4); g.clip();
    if (o.reta) { g.setLineDash([7, 6]); g.lineWidth = 2; linha(g, X(ex.lo), Y((o.reta.v - ex.lo) / o.reta.r), X(ex.hi), Y((o.reta.v - ex.hi) / o.reta.r), CORES[1]); g.setLineDash([]); }
    g.strokeStyle = CORES[0]; g.lineWidth = 2.5; g.lineJoin = 'round'; g.beginPath();
    pts.forEach((q, i) => { if (q) { if (pts[i - 1]) g.lineTo(X(q.x), Y(q.y)); else g.moveTo(X(q.x), Y(q.y)); } });
    g.stroke();
    const bola = (q: { x: number; y: number }, cor: string) => { g.fillStyle = cor; g.beginPath(); g.arc(X(q.x), Y(q.y), 6, 0, 7); g.fill(); };
    bola(o.marca, CORES[2]);
    if (dedo) {
      const longe = (q: Ponto) => Math.hypot(X(q.x) - dedo.x, (Y(q.y) - dedo.y) / 8), q = bons.reduce((a, b) => (longe(b) < longe(a) ? b : a));
      g.lineWidth = 1; linha(g, X(q.x), 10, X(q.x), base, '#ffffff'); bola(q, '#ffffff'); o.leitura.textContent = q.texto;
    }
    g.restore();
  };
  cv.onpointerdown = cv.onpointermove = (e) => { if (e.buttons) { const c = cv.getBoundingClientRect(); desenhar({ x: e.clientX - c.left, y: e.clientY - c.top }); } };
  aoVer(cv, () => desenhar());
}

function histograma(cv: HTMLCanvasElement, vs: number[], certo: number, limites: (number | null)[], u: string) {
  const N = 20, lims = limites.filter((v) => v !== null), lo = Math.min(...vs, certo), hi = Math.max(...vs, certo), L = (hi - lo) / N || Math.abs(hi) / 100 || 1, n = Array.from({ length: N }, () => 0);
  for (const v of vs) n[Math.min(N - 1, Math.floor((v - lo) / L))]++;
  const a = Math.min(lo, ...lims), b = Math.max(lo + N * L, ...lims), maior = Math.max(...n);
  aoVer(cv, () => {
    const p = preparar(cv);
    if (!p) return;
    const { g, w, h: alt } = p, base = alt - 24, X = (v: number) => 14 + ((v - a) / (b - a)) * (w - 28);
    g.fillStyle = CORES[1]; n.forEach((k, i) => g.fillRect(X(lo + i * L) + 1, base - (k / maior) * (base - 14), Math.max(1, X(lo + (i + 1) * L) - X(lo + i * L) - 2), (k / maior) * (base - 14)));
    g.lineWidth = 1; linha(g, 14, base, w - 14, base, '#86a5c2');
    g.lineWidth = 2; linha(g, X(certo), 8, X(certo), base, CORES[2]);
    g.setLineDash([5, 5]); for (const v of lims) linha(g, X(v), 8, X(v), base, '#ffffff'); g.setLineDash([]);
    g.fillStyle = '#c3d8ee'; const m = mostrarValor(certo, u, 4), meia = g.measureText(m).width / 2;
    g.textAlign = 'center'; g.fillText(m, Math.min(w - meia - 4, Math.max(meia + 4, X(certo))), alt - 7);
    g.textAlign = 'left'; if (X(certo) - meia > 90) g.fillText(mostrarValor(a, u, 4), 6, alt - 7); g.textAlign = 'right'; if (X(certo) + meia < w - 90) g.fillText(mostrarValor(b, u, 4), w - 6, alt - 7);
  });
}
