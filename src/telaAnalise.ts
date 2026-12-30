// Painel de análise: tensões e fasores, Bode, Thévenin e equações. As contas ficam em analise.ts.
import { Analise, modulo, mostrarCx, mostrarRet, sobre, vezes, cx, type Cx, type Sistema } from './analise.ts';
import { bode, faixaAutomatica, type Bode } from './bode.ts';
import { cobre, ErroLogico, lerFuncao, mapa, minimizar, produtos, somas, type Termo } from './booleana.ts';
import { CORES, linha, preparar } from './grafico.ts';
import { nomeCurto, TIPOS, type Peca } from './pecas.ts';
import type { Projeto } from './projeto.ts';
import { tabelaDoCircuito } from './tabela.ts';
import { CONTROLE_PADRAO, telaControle } from './telaControle.ts';
import { FILTRO_PADRAO, telaFiltros, telaHs, type EstadoHs } from './telaSinais.ts';
import { telaVarredura, VARREDURA_PADRAO } from './telaVarredura.ts';
import { lerValor, mostrarValor } from './valor.ts';

type Modo = 'logica' | 'hs' | 'filtros' | 'controle' | 'fasores' | 'bode' | 'thevenin' | 'equacoes' | 'varredura';
type Marca = { x: number; y: number; texto: string };

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, texto = '', classe = '', ...filhos: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (texto) e.textContent = texto;
  if (classe) e.className = classe;
  e.append(...filhos);
  return e;
}
const freq = (f: number) => (f ? mostrarValor(f, 'Hz', 6) : 'Contínua (CC)');

export class TelaAnalise {
  aberta = false;
  private modo: Modo = 'fasores';
  private f = -1;
  private rms = false;
  private escolhas: Record<string, string> = {};
  private faixa: [string, string] = ['', ''];
  private fora = new Set<string>(); // fasores escondidos
  private expressao = '';
  private estHs: EstadoHs = { texto: '', entrada: 'degrau' };
  private controle = { ...CONTROLE_PADRAO };
  private filtro = { ...FILTRO_PADRAO };
  private estVar = structuredClone(VARREDURA_PADRAO);
  private p!: Projeto;
  private corpo: HTMLElement; private botoes: HTMLButtonElement[]; private marcar: (m: Marca[]) => void; private criar: (p: Projeto) => void;

  constructor(raiz: HTMLElement, marcar: (m: Marca[]) => void, criar: (p: Projeto) => void) {
    this.marcar = marcar; this.criar = criar;
    this.corpo = raiz.querySelector('.conteudo')!;
    this.botoes = [...raiz.querySelectorAll<HTMLButtonElement>('.modos button')];
    for (const b of this.botoes) b.onclick = () => { this.modo = b.dataset.modo as Modo; this.mostrar(this.p); this.corpo.scrollTop = 0; b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); };
  }

  mostrar(p: Projeto) {
    this.p = p;
    if (!this.aberta) { this.marcar([]); return; }
    for (const b of this.botoes) b.setAttribute('aria-pressed', String(b.dataset.modo === this.modo));
    this.corpo.replaceChildren();
    if (this.modo === 'logica') { this.marcar([]); this.logica(); return; }
    const refazer = () => { const y = this.corpo.scrollTop; this.mostrar(this.p); this.corpo.scrollTop = y; };
    if (this.modo === 'filtros') { this.marcar([]); telaFiltros(this.corpo, this.filtro, refazer, this.criar); return; }
    if (this.modo === 'hs' || this.modo === 'controle') {
      this.marcar([]);
      const circuito = () => { const a = new Analise(p), { ent, sai } = this.portas('A função de transferência'); return { a, j: a.ramos.findIndex((e) => e.peca === ent.q.id), porta: a.porta(sai.q), campos: [ent.campo, sai.campo] }; };
      if (this.modo === 'hs') telaHs(this.corpo, this.estHs, refazer, circuito); else telaControle(this.corpo, this.controle, refazer, circuito, this.criar);
      return;
    }
    let marcas: Marca[] = [];
    try {
      const a = new Analise(p);
      if (!a.ramos.some((e) => e.t === 'V' || e.t === 'I')) throw new Error(p.pecas.some((q) => TIPOS[q.tipo].placa) ? 'A análise não considera os pinos digitais da placa, porque o nível deles depende do programa. Para analisar este circuito, troque o pino por uma Fonte DC de 5 V, ou ligue uma peça no 5V da placa. Para medir com o programa rodando, toque num fio.' : 'Desenhe um circuito com pelo menos uma fonte.');
      const fs = a.frequencias();
      if (!fs.includes(this.f)) this.f = fs.at(-1)!;
      marcas = a.marcas(this.f);
      const topo = h('div', '', 'linha');
      this.corpo.append(topo);
      if (this.modo !== 'bode') topo.append(this.lista('Frequência', fs.map((f) => [String(f), freq(f)]), String(this.f), (v) => { this.f = Number(v); }));
      if (this.modo === 'varredura') telaVarredura(this.corpo, topo, this.estVar, p, this.f, refazer, this.criar); else this[this.modo](a, topo);
      const notas = [
        p.pecas.some((q) => TIPOS[q.tipo].grupo === 'Máquinas elétricas' && q.tipo !== 'motor') ? 'As máquinas trifásicas ficam de fora: use as calculadoras de máquinas em Estudos.' : '',
        fs.length > 1 && this.modo !== 'bode' ? 'Cada frequência é resolvida sozinha (superposição).' : '',
        (a.temDiodo || a.ativos.length) && (this.modo === 'bode' || this.f) ? 'Diodo, LED, transistor e amp-op entram linearizados no ponto de operação: vale para sinais pequenos, que não saturam.' : '',
        this.modo !== 'bode' && this.f && p.pecas.some((q) => q.tipo === 'gerador' && q.v.onda !== 'seno') ? 'De onda não senoidal entra só a fundamental.' : '',
        p.pecas.some((q) => q.tipo === 'scr' || q.tipo === 'triac') ? 'Tiristores entram apagados: para vê-los conduzir, rode o circuito.' : '',
        p.pecas.some((q) => TIPOS[q.tipo].placa) ? 'Da placa entram só as alimentações (5V, VBUS e 3V3); os pinos digitais contam como desligados.' : '',
        p.pecas.some((q) => TIPOS[q.tipo].modulo) ? 'Dos módulos e circuitos digitais entra só o consumo; a parte lógica fica de fora.' : '',
        this.modo !== 'bode' ? 'Voltímetros, wattímetros e canais não carregam o circuito nesta conta.' : '',
      ].filter(Boolean);
      this.corpo.append(h('p', notas.join(' '), 'nota'));
    } catch (e) { this.corpo.append(h('p', e instanceof Error ? e.message : String(e))); }
    this.marcar(marcas);
  }

  private lista(rotulo: string, itens: [string, string][], atual: string, mudar: (v: string) => void) {
    const s = h('select');
    s.append(...itens.map(([v, t]) => new Option(t, v, false, v === atual)));
    s.onchange = () => { mudar(s.value); this.mostrar(this.p); };
    return h('label', '', '', rotulo, s);
  }
  private escolha(chave: string, rotulo: string, pecas: Peca[]) {
    const q = pecas.find((k) => k.id === this.escolhas[chave]) ?? pecas[0];
    return { q, campo: this.lista(rotulo, pecas.map((k) => [k.id, `${nomeCurto(k)} (${TIPOS[k.tipo].nome})`]), q?.id ?? '', (v) => { this.escolhas[chave] = v; }) };
  }

  // ---- tensões, correntes e fasores
  private fasores(a: Analise, topo: HTMLElement) {
    const f = this.f, linhas = a.linhas(f), k = f && this.rms ? Math.SQRT1_2 : 1;
    if (f) topo.append(this.lista('Valores', [['pico', 'De pico'], ['rms', 'RMS']], this.rms ? 'rms' : 'pico', (v) => { this.rms = v === 'rms'; }));
    const cor = (i: number) => CORES[i % CORES.length], esc = (v: Cx) => cx(v.re * k, v.im * k);
    if (f) {
      const cv = h('canvas');
      cv.setAttribute('aria-label', 'Diagrama fasorial');
      this.corpo.append(cv, h('p', 'Traço cheio: tensão. Tracejado: corrente. Cada um na sua escala. Ângulo zero = seno sem fase.', 'nota'));
      diagrama(cv, linhas.flatMap((l, i) => (this.fora.has(l.nome) ? [] : [{ nome: l.nome, cor: cor(i), v: l.v, i: l.i }])));
    }
    const t = h('table');
    t.append(h('tr', '', '', ...['Peça', 'Tensão', 'Corrente', ...(f ? ['P', 'Q'] : ['Potência'])].map((x) => h('th', x))));
    linhas.forEach((l, i) => {
      // Potência complexa S = V·I*/2 com valores de pico; positiva = consome.
      const s = l.i && vezes(l.v, cx(l.i.re, -l.i.im)), meio = f ? 0.5 : 1, zero = s ? modulo(s) * 1e-9 : 0;
      const pot = (x: number, u: string) => mostrarValor(Math.abs(x) <= zero ? 0 : x * meio, u, 4);
      const nome = f ? h('button', '', '', h('i'), l.nome) : h('b', l.nome);
      if (nome instanceof HTMLButtonElement) {
        const fora = this.fora.has(l.nome);
        nome.setAttribute('aria-pressed', String(!fora));
        if (!fora) nome.style.setProperty('--cor', cor(i));
        nome.onclick = () => { if (!this.fora.delete(l.nome)) this.fora.add(l.nome); this.mostrar(this.p); };
      }
      t.append(h('tr', '', '', h('td', '', '', nome), ...[mostrarCx(esc(l.v), 'V', f), l.i ? mostrarCx(esc(l.i), 'A', f) : '', ...(s ? [pot(s.re, 'W'), ...(f ? [pot(s.im, 'var')] : [])] : [''])].map((x) => h('td', x))));
    });
    this.corpo.append(h('div', '', 'rola', t), h('p', 'Corrente positiva entra pelo primeiro pino da peça (+ nas fontes). Potência negativa: a peça fornece.', 'nota'));
    const ativos = a.pequenos();
    if (!ativos.length) return;
    this.corpo.append(h('h3', 'Ponto de operação e pequenos sinais'));
    for (const q of ativos) this.corpo.append(h('div', '', 'eq', h('small', `${q.nome}: ${q.regiao}`), q.ponto.join(';  '), ...(q.sinais.length ? [h('span', q.sinais.join(';  '))] : [])));
  }

  // ---- tabela-verdade e mapa de Karnaugh
  private logica() {
    const L = this.corpo, e = h('input'), saida = h('div'), topo = h('div', '', 'linha');
    e.value = this.expressao; e.placeholder = "A'B + C  ou  m(1,3,5,7)"; e.autocapitalize = 'off'; e.spellcheck = false; e.className = 'larga';
    e.onchange = () => { this.expressao = e.value.trim(); this.mostrar(this.p); };
    topo.append(h('label', '', '', 'Expressão ou mintermos (vazio: usa o circuito)', e));
    L.append(topo, saida);
    try {
      let vars: string[], fs: { nome: string; saida: number[] }[];
      if (this.expressao) { const f = lerFuncao(this.expressao); vars = f.vars; fs = [{ nome: 'Y', saida: f.saida }]; }
      else ({ vars, saidas: fs } = tabelaDoCircuito(this.p));
      const f = fs.find((k) => k.nome === this.escolhas.logica) ?? fs[0], n = vars.length;
      if (fs.length > 1) topo.append(this.lista('Saída', fs.map((k) => [k.nome, k.nome]), f.nome, (v) => { this.escolhas.logica = v; }));
      const termos = minimizar(n, f.saida);
      saida.append(h('h3', 'Forma mínima'), h('p', `${f.nome} = ${produtos(vars, termos)}`, 'grande'), h('p', `Em produto de somas: ${f.nome} = ${somas(vars, minimizar(n, f.saida, 0))}`));
      if (n >= 2 && n <= 4) {
        const d = h('div', '', 'mapa');
        d.innerHTML = karnaugh(vars, f.saida, termos);
        saida.append(h('h3', 'Mapa de Karnaugh'), d, h('p', 'Cada contorno é um termo da soma de produtos. Contorno aberto na borda continua do outro lado.', 'nota'));
      } else saida.append(h('p', 'O mapa aparece com 2 a 4 variáveis.', 'nota'));
      const t = h('table', '', 'verdade');
      t.append(h('tr', '', '', ...['', ...vars, ...fs.map((k) => k.nome)].map((x) => h('th', x))));
      for (let l = 0; l < 2 ** n; l++) t.append(h('tr', '', '', h('td', String(l), 'nota'), ...vars.map((_, i) => h('td', String((l >> (n - 1 - i)) & 1))), ...fs.map((k) => h('td', '', '', h('b', '01X'[k.saida[l]])))));
      saida.append(h('h3', 'Tabela-verdade'), h('div', '', 'rola', t));
      if (!this.expressao) saida.append(h('p', 'Tirada do circuito: cada linha foi simulada até as saídas assentarem.', 'nota'));
    } catch (x) { if (!(x instanceof ErroLogico)) throw x; saida.append(h('p', x.message)); }
  }

  // ---- Bode
  private portas(nome: string) {
    const ent = this.escolha('entrada', 'Entrada', this.p.pecas.filter((q) => ['gerador', 'fonte'].includes(q.tipo)).sort((x, y) => Number(y.tipo === 'gerador') - Number(x.tipo === 'gerador')));
    const sai = this.escolha('saida', 'Saída', this.p.pecas.filter((q) => ['canal', 'voltimetro'].includes(q.tipo)));
    if (!ent.q) throw new Error(`${nome} precisa de um gerador de sinal ou de uma fonte como entrada.`);
    if (!sai.q) throw new Error(`Coloque um Canal do osciloscópio ou um Voltímetro no ponto de saída: ${nome} usa essa tensão dividida pela da entrada.`);
    return { ent, sai };
  }
  private bode(a: Analise, topo: HTMLElement) {
    const { ent, sai } = this.portas('O Bode');
    const H = a.ganho(a.ramos.findIndex((e) => e.peca === ent.q.id), ...a.porta(sai.q));
    const auto = faixaAutomatica(H), lidos = this.faixa.map((t) => (t ? lerValor(t) : null));
    let [de, ate] = [lidos[0] ?? auto[0], lidos[1] ?? auto[1]];
    if (!(de > 0 && ate > de * 1.01)) [de, ate] = auto;
    const campo = (i: 0 | 1, rotulo: string, v: number) => {
      const e = h('input'); e.value = mostrarValor(v, 'Hz', 6); e.onfocus = () => e.select();
      e.onchange = () => { this.faixa[i] = e.value.trim(); this.mostrar(this.p); };
      return h('label', '', '', rotulo, e);
    };
    topo.append(ent.campo, sai.campo, campo(0, 'De', de), campo(1, 'Até', ate));
    blocoBode(this.corpo, H, de, ate);
  }

  // ---- Thévenin e Norton
  private thevenin(_: Analise, topo: HTMLElement) {
    const ordem = (q: Peca) => (q.tipo === 'canal' ? 0 : q.tipo === 'resistor' ? 1 : 2); // o que costuma ser a carga vem antes
    const c = this.escolha('carga', 'Visto por', this.p.pecas.filter((q) => TIPOS[q.tipo].pinos.length === 2).sort((x, y) => ordem(x) - ordem(y)));
    if (!c.q) throw new Error('Escolha a carga: qualquer peça de dois pinos, ou um Canal do osciloscópio nos dois pontos.');
    topo.append(c.campo);
    const a = new Analise(this.p, c.q.id), f = this.f, t = a.thevenin(...a.porta(c.q), f), L = this.corpo;
    L.append(h('p', c.q.tipo === 'canal' ? 'Entre os dois pinos do canal, o circuito equivale a:' : `Retirando ${nomeCurto(c.q)}, o que sobra equivale, entre os dois pinos, a:`));
    if (!t.z) { L.append(h('p', `Não há caminho entre os dois pontos: impedância infinita. Tensão em aberto: ${mostrarCx(t.v, 'V', f)}.`)); return; }
    const z = f ? 'Z' : 'R', nulo = modulo(t.z) < 1e-6;
    L.append(h('h3', 'Thévenin'), h('p', `Vth = ${mostrarCx(t.v, 'V', f)}`, 'grande'), h('p', `${z}th = ${nulo ? '0 Ω' : mostrarRet(t.z, 'Ω')}`, 'grande'));
    if (f && !nulo) L.append(h('p', `Em módulo e ângulo: ${mostrarCx(t.z, 'Ω', f)}`));
    L.append(h('h3', 'Norton'));
    if (nulo) { L.append(h('p', 'Não existe: com impedância zero, a porta é uma fonte de tensão ideal.')); return; }
    L.append(h('p', `In = ${mostrarCx(sobre(t.v, t.z), 'A', f)}`, 'grande'), h('p', `${z}n = ${mostrarRet(t.z, 'Ω')}`, 'grande'), h('h3', 'Máxima transferência de potência'));
    const casada = cx(t.z.re, -t.z.im), pmax = modulo(t.v) ** 2 / ((f ? 8 : 4) * t.z.re);
    L.append(h('p', t.z.re < 1e-9 * modulo(t.z) ? 'Sem parte resistiva, não há limite.' : `Carga de ${mostrarRet(casada, 'Ω')}, que recebe ${mostrarValor(pmax, 'W', 4)}.`));
    if (a.temDiodo || a.ativos.length) L.append(h('p', 'Há semicondutor no circuito: o equivalente vale perto da tensão em aberto, não para qualquer carga.', 'nota'));
  }

  // ---- equações
  private equacoes(a: Analise) {
    const f = this.f, L = this.corpo;
    if (this.p.pecas.some((q) => TIPOS[q.tipo].partes?.includes('interno'))) throw new Error('Blocos e transformadores não entram nas equações. Use Tensões, Bode ou H(s).');
    const bloco = (titulo: string, montar: () => Sistema) => {
      L.append(h('h3', titulo));
      try {
        const s = montar();
        for (const q of s.equacoes) L.append(h('div', '', 'eq', h('small', q.titulo), q.texto, ...(q.numeros ? [h('span', q.numeros)] : [])));
        L.append(h('p', '', '', h('b', 'Solução: '), s.incognitas.map((n, i) => `${n} = ${mostrarCx(s.valores[i], s.unidades[i], f)}`).join(';  ') || 'não há malha fechada.'));
      } catch (e) { L.append(h('p', e instanceof Error ? e.message : String(e))); }
    };
    L.append(h('p', `Os números azuis no desenho são os nós; o 0 é o terra.${f ? ' Fasores em valores de pico.' : ''}`));
    bloco('Lei dos nós', () => a.nodais(f));
    L.append(h('p', 'I(E1) é a corrente que entra pelo + da fonte: sai negativa quando ela fornece.', 'nota'));
    bloco('Lei das malhas', () => a.malhas(f));
    L.append(h('p', 'Correntes de malha no sentido horário.', 'nota'));
    if ((a.temDiodo || a.ativos.length) && !f) L.append(h('p', 'Com semicondutor o sistema não é linear: a solução foi achada por tentativas (Newton).', 'nota'));
    L.append(h('h3', 'Onde'), ...a.legenda(f).map((t) => h('div', t)));
  }
}

/** Gráfico, leitura e cortes de uma resposta em frequência. */
export function blocoBode(L: HTMLElement, H: (f: number) => Cx, de: number, ate: number, fundo?: number, resumo = true) {
  const b = bode(H, de, ate), cv = h('canvas'), leitura = h('p', 'Deslize o dedo no gráfico para ler um ponto.');
  cv.style.height = '380px'; cv.setAttribute('aria-label', 'Diagrama de Bode');
  L.append(cv, leitura);
  desenharBode(cv, b, leitura, fundo);
  if (b.pico.db < -250) { L.append(h('p', 'A saída não depende desta entrada.')); return; }
  if (!resumo) return;
  L.append(h('p', `Ganho máximo: ${num(b.pico.db)} dB (${vezesDe(b.pico.db)} vezes) em ${mostrarValor(b.pico.f, 'Hz', 4)}.`));
  L.append(h('p', b.cortes.length ? `Corte de −3 dB em ${b.cortes.map((c) => mostrarValor(c, 'Hz', 4)).join(' e ')}.` : 'Nenhum corte de −3 dB nesta faixa.'));
  if (b.cortes.length === 2 && b.pico.f > b.cortes[0] && b.pico.f < b.cortes[1]) L.append(h('p', `Banda de ${mostrarValor(b.cortes[1] - b.cortes[0], 'Hz', 4)}, Q = ${mostrarValor(b.pico.f / (b.cortes[1] - b.cortes[0]), '', 4)}.`));
}

const num = (x: number) => (Math.abs(x) < 5e-4 ? '0' : String(Number(x.toFixed(2)))).replace('.', ',').replace('-', '−');

const vezesDe = (db: number) => String(Number((10 ** (db / 20)).toPrecision(3))).replace('.', ',');

/** Desenha agora e de novo quando o tamanho mudar (girar o aparelho, abrir a aba). */
export function aoVer(cv: HTMLCanvasElement, f: () => void) { new ResizeObserver(f).observe(cv); }

function diagrama(cv: HTMLCanvasElement, fs: { nome: string; cor: string; v: Cx; i?: Cx }[]) {
  aoVer(cv, () => {
    const p = preparar(cv);
    if (!p) return;
    const { g, w, h: alt } = p, R = Math.min(w, alt) / 2 - 26, X = w / 2, Y = alt / 2;
    g.strokeStyle = '#1f3850';
    for (const r of [0.5, 1]) { g.beginPath(); g.arc(X, Y, R * r, 0, 7); g.stroke(); }
    linha(g, X - R - 12, Y, X + R + 12, Y, '#4a6a88'); linha(g, X, Y - R - 12, X, Y + R + 12, '#4a6a88');
    // Pontas que caem juntas dividem um rótulo; rótulos que se cobrem são afastados.
    const rotulos: { chave: 'v' | 'i'; x: number; y: number; ang: number; nomes: { nome: string; cor: string }[] }[] = [];
    for (const chave of ['v', 'i'] as const) {
      const maior = Math.max(...fs.map((l) => modulo(l[chave] ?? cx(0))));
      if (!(maior > 1e-12)) continue;
      for (const l of fs) {
        const z = l[chave];
        if (!z || modulo(z) < maior * 1e-3) continue;
        const k = (chave === 'v' ? R : R * 0.72) / maior, x = X + z.re * k, y = Y - z.im * k, ang = Math.atan2(y - Y, x - X);
        g.setLineDash(chave === 'i' ? [6, 5] : []); g.lineWidth = 2.5;
        linha(g, X, Y, x, y, l.cor);
        g.setLineDash([]); g.fillStyle = l.cor;
        g.beginPath(); g.moveTo(x, y); for (const d of [2.7, -2.7]) g.lineTo(x + 11 * Math.cos(ang + d), y + 11 * Math.sin(ang + d)); g.fill();
        const junto = rotulos.find((r) => r.chave === chave && Math.hypot(r.x - x, r.y - y) < 12);
        if (junto) junto.nomes.push(l); else rotulos.push({ chave, x, y, ang, nomes: [l] });
      }
    }
    const caixas: { x: number; y: number; l: number }[] = [];
    for (const r of rotulos) {
      const partes = [{ nome: r.chave === 'v' ? 'V' : 'I', cor: '#dceaf7' }, ...r.nomes].map((q) => ({ ...q, l: g.measureText(`${q.nome} `).width }));
      const larg = partes.reduce((s, q) => s + q.l, 0), c = Math.cos(r.ang);
      let x = Math.max(6, Math.min(w - larg - 2, r.x + 7 * c - (c < -0.3 ? larg : 0)));
      const livre = (y: number) => y > 14 && y < alt - 4 && caixas.every((q) => Math.abs(q.y - y) >= 17 || x >= q.x + q.l || q.x >= x + larg);
      const y0 = r.y + 14 * Math.sin(r.ang) + 4, lado = Math.sin(r.ang) > 0 ? 1 : -1;
      const y = [0, 1, -1, 2, -2, 3, -3, 4, -4].map((k) => y0 + 17 * k * lado).find(livre) ?? y0;
      caixas.push({ x, y, l: larg });
      g.fillStyle = '#0b1622cc'; g.fillRect(x - 3, y - 13, larg + 2, 17);
      for (const q of partes) { g.fillStyle = q.cor; g.fillText(q.nome, x, y); x += q.l; }
    }
  });
}

function desenharBode(cv: HTMLCanvasElement, b: Bode, leitura: HTMLElement, fundo = 160) {
  const lim = (v: number[], passos: number[], folga: number) => {
    const lo = Math.min(...v), hi = Math.max(...v), p = passos.find((k) => (hi - lo + folga) / k <= 6) ?? passos.at(-1)!;
    return { lo: Math.floor((lo - folga / 2) / p) * p, hi: Math.ceil((hi + folga / 2) / p) * p, p };
  };
  const topo = b.pico.db, M = lim(b.pontos.map((q) => Math.max(q.db, topo - fundo)), [1, 2, 5, 10, 20, 40], 2), F = lim(b.pontos.map((q) => q.fase), [5, 15, 30, 45, 90, 180, 360], 4);
  const E = 46, desenhar = (dedo?: number) => {
    const p = preparar(cv);
    if (!p) return;
    const { g, w, h: alt } = p, L = w - E - 8, meio = alt * 0.52, base = alt - 20, k = Math.log(b.ate / b.de);
    const X = (f: number) => E + (Math.log(f / b.de) / k) * L;
    for (let d = Math.floor(Math.log10(b.de)); d <= Math.ceil(Math.log10(b.ate)); d++) for (let m = 1; m < 10; m++) {
      const f = m * 10 ** d, x = X(f);
      if (f < b.de * 0.999 || f > b.ate * 1.001) continue;
      linha(g, x, 6, x, base, m === 1 ? '#4a6a88' : '#182c40');
      if (m === 1 && L / (k / Math.LN10) > 26) { g.fillStyle = '#dceaf7'; g.textAlign = x > w - 24 ? 'right' : 'center'; g.fillText(mostrarValor(f, '').replace(' ', ''), x > w - 24 ? w - 4 : x, alt - 6); }
    }
    const faixa = (e: typeof M, y0: number, y1: number, unid: string, val: (q: Bode['pontos'][0]) => number, cor: string) => {
      const Y = (v: number) => y1 - ((v - e.lo) / (e.hi - e.lo)) * (y1 - y0);
      g.textAlign = 'right';
      for (let v = e.lo; v <= e.hi + 1e-9; v += e.p) { g.lineWidth = 1; linha(g, E, Y(v), w - 8, Y(v), v === 0 ? '#86a5c2' : '#1f3850'); g.fillStyle = '#c3d8ee'; g.fillText(`${String(v).replace('-', '−')}${unid}`, E - 4, Math.max(12, Y(v) + 4)); }
      g.strokeStyle = cor; g.lineWidth = 2.5; g.lineJoin = 'round';
      g.save(); g.beginPath(); g.rect(E, y0 - 3, L, y1 - y0 + 6); g.clip();
      g.beginPath(); for (const q of b.pontos) g.lineTo(X(q.f), Y(val(q))); g.stroke(); g.restore();
      return Y;
    };
    const YM = faixa(M, 8, meio - 8, '', (q) => q.db, CORES[0]), YF = faixa(F, meio + 8, base, '°', (q) => q.fase, CORES[1]);
    g.textAlign = 'left'; g.fillStyle = CORES[0]; g.fillText('dB', E + 6, 20); g.fillStyle = CORES[1]; g.fillText('fase', E + 6, meio + 20);
    g.setLineDash([4, 4]); g.lineWidth = 1; for (const c of b.cortes) linha(g, X(c), 8, X(c), meio - 8, '#ff7aa2'); g.setLineDash([]);
    if (dedo === undefined) return;
    const f = b.de * Math.exp(Math.min(1, Math.max(0, (dedo - E) / L)) * k), q = b.pontos.reduce((a, c) => (Math.abs(Math.log(c.f / f)) < Math.abs(Math.log(a.f / f)) ? c : a));
    linha(g, X(q.f), 6, X(q.f), base, '#ffffff');
    for (const [y, cor] of [[YM(q.db), CORES[0]], [YF(q.fase), CORES[1]]] as const) { g.fillStyle = cor; g.beginPath(); g.arc(X(q.f), y, 5, 0, 7); g.fill(); }
    leitura.textContent = `${mostrarValor(q.f, 'Hz', 4)}: ${num(q.db)} dB (${vezesDe(q.db)} vezes), fase ${num(q.fase)}°`;
  };
  cv.onpointerdown = cv.onpointermove = (e) => { if (e.buttons) desenhar(e.clientX - cv.getBoundingClientRect().left); };
  aoVer(cv, () => desenhar());
}

/** Mapa com um contorno por termo. As casas seguem a ordem de Gray, então cada termo é um bloco, com volta pela borda. */
function karnaugh(vars: string[], saida: number[], termos: Termo[]): string {
  const { nl, lin, col, casa } = mapa(vars.length), T = 54, X0 = 58, Y0 = 50, larg = X0 + T * col.length + 16, alt = Y0 + T * lin.length + 16;
  const bin = (x: number, n: number) => x.toString(2).padStart(n, '0'), txt = (x: number, y: number, t: string | number, classe = '') => `<text x="${x}" y="${y}" class="${classe}">${t}</text>`;
  let s = txt(X0 + (T * col.length) / 2, 16, vars.slice(nl).join('')) + txt(22, Y0 - 8, vars.slice(0, nl).join(''));
  col.forEach((c, j) => { s += txt(X0 + T * (j + 0.5), 40, bin(c, vars.length - nl)); });
  lin.forEach((l, i) => {
    s += txt(28, Y0 + T * (i + 0.5) + 6, bin(l, nl));
    col.forEach((_, j) => { const k = casa(i, j), x = X0 + T * j, y = Y0 + T * i; s += `<rect x="${x}" y="${y}" width="${T}" height="${T}"/>` + txt(x + T / 2, y + T / 2 + 7, '01X'[saida[k]], saida[k] ? 'forte' : '') + txt(x + T - 11, y + T - 6, k, 'indice'); });
  });
  // Pedaços contínuos; se o termo passa pela borda, dois pedaços que saem do mapa.
  const pedacos = (ks: number[], n: number): [number, number][] => (ks.at(-1)! - ks[0] === ks.length - 1 ? [[ks[0], ks.at(-1)! + 1]] : [[-0.6, 1], [n - 1, n + 0.6]]);
  let contornos = '';
  termos.forEach((t, q) => {
    const m = 4 + (q % 4) * 3, cor = ['#d3352b', '#1f78d8', '#1f9447', '#a94fc4', '#c77700', '#0b8f94'][q % 6];
    const ls = lin.flatMap((_, i) => (col.some((_, j) => cobre(t, casa(i, j))) ? [i] : [])), cs = col.flatMap((_, j) => (lin.some((_, i) => cobre(t, casa(i, j))) ? [j] : []));
    for (const [a, b] of pedacos(ls, lin.length)) for (const [c, d] of pedacos(cs, col.length))
      contornos += `<rect class="grupo" x="${X0 + c * T + m}" y="${Y0 + a * T + m}" width="${(d - c) * T - 2 * m}" height="${(b - a) * T - 2 * m}" rx="12" style="stroke:${cor};fill:${cor}"/>`;
  });
  return `<svg viewBox="0 0 ${larg} ${alt}" style="max-width:${larg * 1.3}px" role="img" aria-label="Mapa de Karnaugh"><defs><clipPath id="recorteMapa"><rect x="${X0 - 9}" y="${Y0 - 4}" width="${T * col.length + 18}" height="${T * lin.length + 12}"/></clipPath></defs>${s}<g clip-path="url(#recorteMapa)">${contornos}</g></svg>`;
}
