// Tela única das calculadoras: campos, tabelas editáveis, resultados e gráficos.
import { lerLocal } from './ajustes.ts';
import { padroes, type Ferramenta, type Grafico, type Saida, type Valores } from './ferramentas.ts';
import { ErroFerramenta } from './ferramentasEnergia.ts';
import { CORES, linha, preparar } from './grafico.ts';
import type { Campo } from './pecas.ts';
import { ErroRede } from './rede.ts';
import { aoVer, h } from './telaAnalise.ts';
import { bonito, puro } from './telaSinais.ts';
import { lerValor, mostrarValor } from './valor.ts';

const texto = (c: Campo, v: number | string) => (typeof v === 'string' ? v : c.unid && !['%', 'm', 'kV', 'MW', 'MVA', '°'].includes(c.unid) ? mostrarValor(v, c.unid, 5) : `${puro(v)}${c.unid ? ` ${c.unid}` : ''}`);
/** Lê o número; as unidades que lerValor não conhece saem antes. */
const ler = (c: Campo, t: string) => { const v = lerValor(c.unid ? t.replace(new RegExp(`\\s*${c.unid}$`, 'i'), '') : t); return v === null || (c.min !== undefined && v < c.min) || (c.max !== undefined && v > c.max) ? null : v; };

export function telaFerramenta(L: HTMLElement, f: Ferramenta, inicial: Valores = {}) {
  const chave = `ferramenta:${f.id}`, lido = Object.keys(inicial).length ? null : lerLocal(chave);
  let v: Valores = { ...padroes(f.campos), ...lido?.v, ...inicial };
  let t: Record<string, Valores[]> = { ...Object.fromEntries((f.tabelas ?? []).map((k) => [k.id, (Array.isArray(lido?.t?.[k.id]) ? lido.t[k.id] : k.padrao).map((l: Valores) => ({ ...padroes(k.colunas), ...l }))])) };
  const guardar = () => { if (!Object.keys(inicial).length) localStorage.setItem(chave, JSON.stringify({ v, t })); };
  const entrada = (c: Campo, dono: Valores, mudou: () => void) => {
    if (c.opcoes) { const s = h('select'); s.append(...c.opcoes.map(([k, r]) => new Option(r, k, false, k === String(dono[c.id])))); s.onchange = () => { dono[c.id] = s.value; mudou(); }; return s; }
    const e = h('input'); e.value = texto(c, dono[c.id]); e.autocomplete = 'off'; e.onfocus = () => e.select();
    e.onchange = () => { const x = ler(c, e.value); if (x !== null) dono[c.id] = x; mudou(); };
    return e;
  };
  const tela = () => {
    L.replaceChildren();
    const mudou = () => { guardar(); tela(); }, campos = h('div', '', 'campos');
    for (const c of f.campos) if (!c.se || c.se(v)) campos.append(h('label', '', '', c.rotulo, entrada(c, v, mudou)));
    L.append(campos);
    for (const k of f.tabelas ?? []) {
      const tab = h('table'), corpo = t[k.id];
      tab.append(h('tr', '', '', h('th'), ...k.colunas.map((c) => h('th', c.rotulo)), h('th')));
      corpo.forEach((l, i) => {
        const tira = h('button', '×'); tira.type = 'button'; tira.setAttribute('aria-label', `Tirar a linha ${i + 1} de ${k.nome}`); tira.onclick = () => { corpo.splice(i, 1); mudou(); };
        tab.append(h('tr', '', '', h('th', String(i + 1)), ...k.colunas.map((c) => { const e = entrada(c, l, mudou); e.setAttribute('aria-label', `${c.rotulo}, linha ${i + 1}`); return h('td', '', '', e); }), h('td', '', '', tira)));
      });
      const mais = h('button', `+ ${k.nome}`); mais.type = 'button'; mais.onclick = () => { corpo.push(padroes(k.colunas)); mudou(); };
      L.append(h('h3', k.nome), h('div', '', 'rola entrada', tab), mais);
    }
    const volta = h('button', 'Voltar aos valores iniciais'); volta.type = 'button';
    volta.onclick = () => { v = { ...padroes(f.campos), ...inicial }; t = Object.fromEntries((f.tabelas ?? []).map((k) => [k.id, structuredClone(k.padrao)])); mudou(); };
    L.append(volta);
    const saida = h('div', '', 'saida'); L.append(saida);
    try { resultado(saida, f.calcular(v, t)); } catch (x) { if (!(x instanceof ErroFerramenta) && !(x instanceof ErroRede)) throw x; saida.append(h('p', x.message, 'erro')); }
  };
  tela();
}

/** 10^−3 vira 10⁻³. */
const sup = (t: string) => t.replace(/\^([−\d]+)/g, (_, e: string) => [...e].map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)] ?? '⁻').join(''));

function resultado(L: HTMLElement, s: Saida) {
  if (s.desenho) { const d = h('div', '', 'desenho'); d.innerHTML = s.desenho; L.append(d); }
  if (s.numeros?.length) L.append(h('dl', '', '', ...s.numeros.map(([a, b]) => h('div', '', '', h('dt', sup(a)), h('dd', sup(b))))));
  for (const g of s.graficos ?? []) { const cv = h('canvas'), leitura = h('p', 'Deslize o dedo no gráfico para ler um ponto.', 'suave'); L.append(cv, leitura); grafico(cv, g, leitura); }
  for (const t of s.tabelas ?? []) L.append(h('h3', t.titulo), h('div', '', 'rola', h('table', '', '', h('tr', '', '', ...t.cabeca.map((c) => h('th', c))), ...t.linhas.map((l) => h('tr', '', '', ...l.map((c) => h('td', sup(c))))))));
  for (const n of s.notas ?? []) L.append(h('p', sup(n), 'suave'));
}

function grafico(cv: HTMLCanvasElement, q: Grafico, leitura: HTMLElement) {
  const xs = q.series.flatMap((s) => s.pts.map((p) => p[0])), ys = [...q.series.flatMap((s) => s.pts.map((p) => p[1])), ...(q.marcas ?? []).map((m) => m.y)].filter(Number.isFinite);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), lo = Math.min(0, ...ys), hi = Math.max(0, ...ys), F = (hi - lo || 1) * 0.08;
  const desenhar = (dedo?: number) => {
    const p = preparar(cv); if (!p) return;
    const { g, w, h: alt } = p, X = (x: number) => ((x - x0) / (x1 - x0)) * w, Y = (y: number) => 8 + ((hi + F - y) / (hi - lo + 2 * F)) * (alt - 16), px = bonito((x1 - x0) / 6), py = bonito((hi - lo + 2 * F) / 6);
    g.lineWidth = 1;
    for (let y = Math.ceil((lo - F) / py) * py; y < hi + F; y += py) { const z = Math.abs(y) < py / 1e3; linha(g, 0, Y(y), w, Y(y), z ? '#86a5c2' : '#1f3850'); g.fillStyle = '#c3d8ee'; g.fillText(`${puro(z ? 0 : y)} ${q.y}`, 4, Y(y) - 4); }
    for (let x = Math.ceil(x0 / px) * px; x < x1; x += px) { if (x <= x0) continue; linha(g, X(x), 0, X(x), alt, '#1f3850'); g.fillStyle = '#c3d8ee'; g.fillText(`${puro(Math.abs(x) < px / 1e3 ? 0 : x)} ${q.x}`, X(x) + 4, alt - 6); }
    g.lineWidth = 2.5; g.lineJoin = 'round';
    q.series.forEach((s, i) => { g.strokeStyle = CORES[i % CORES.length]; g.beginPath(); let pena = false; for (const [x, y] of s.pts) { if (!Number.isFinite(y)) { pena = false; continue; } if (pena) g.lineTo(X(x), Y(y)); else g.moveTo(X(x), Y(y)); pena = true; } g.stroke(); });
    g.textAlign = 'right'; if (q.series.length > 1) q.series.forEach((s, i) => { g.fillStyle = CORES[i % CORES.length]; g.fillText(s.nome, w - 8, 20 + 18 * i); });
    for (const m of q.marcas ?? []) { g.fillStyle = '#ff7aa2'; g.beginPath(); g.arc(X(m.x), Y(m.y), 6, 0, 7); g.fill(); g.textAlign = X(m.x) > w / 2 ? 'right' : 'left'; g.fillText(m.texto, X(m.x) + (X(m.x) > w / 2 ? -10 : 10), Y(m.y) - 10); }
    g.textAlign = 'left';
    if (dedo === undefined) return;
    const x = x0 + (Math.min(w, Math.max(0, dedo)) / w) * (x1 - x0); linha(g, X(x), 0, X(x), alt, '#ffffff');
    const perto = (s: Grafico['series'][0]) => s.pts.reduce((a, b) => (Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a));
    leitura.textContent = `${puro(perto(q.series[0])[0])} ${q.x}: ${q.series.map((s) => `${q.series.length > 1 ? `${s.nome} ` : ''}${puro(perto(s)[1])} ${q.y}`).join('; ')}`;
  };
  cv.onpointerdown = cv.onpointermove = (e) => { if (e.buttons) desenhar(e.clientX - cv.getBoundingClientRect().left); };
  aoVer(cv, () => desenhar());
}
