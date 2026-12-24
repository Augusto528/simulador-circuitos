// Osciloscópio da tela inicial: um circuito curioso por vez, sorteado, calculado pelo mesmo motor do simulador.
import { ajustes } from './ajustes.ts';
import { monta } from './exemplos.ts';
import { linha, preparar, quadriculado } from './grafico.ts';
import type { AcoesInicio } from './inicio.ts';
import type { Projeto } from './projeto.ts';
import { Simulacao } from './simulacao.ts';
import { mostrarValor } from './valor.ts';

/** Uma varredura: instantes e a tensão de cada canal. */
export interface Onda { t: number[]; v: number[][] }
export interface Cena {
  nome: string; controle: string; unid: string; min: number; max: number; passo: number; padrao: number; escala?: number;
  projeto(x: number): Projeto;
  /** Segundos para assentar, segundos na tela e pontos nela. */
  tempo: [number, number, number]; y: [number, number]; ref?: number;
  frase(x: number, o: Onda): string;
}

/** Roda o próprio projeto da cena e guarda o que os canais dele veem. */
export function onda(c: Cena, x: number): Onda {
  const p = c.projeto(x), s = new Simulacao(p), [antes, dura, n] = c.tempo, h = dura / n, canais = p.pecas.filter((q) => q.tipo === 'canal'), o: Onda = { t: [], v: canais.map(() => []) };
  s.circ.avancar(antes, h);
  for (let k = 1; k <= n; k++) {
    s.circ.avancar(antes + k * h, h);
    o.t.push(k * h); canais.forEach((q, j) => o.v[j].push(s.tensao(q.id, '+') - s.tensao(q.id, '−')));
  }
  return o;
}
const pico = (v: number[]) => Math.max(...v), vale = (v: number[]) => Math.min(...v);
const mostra = (v: number, u: string) => mostrarValor(v, u, 2);

const DEGRAU = 5;
/** Quanto a onda passa do degrau, em %. */
export const sobressinal = (v: number[]) => Math.max(0, (pico(v) / DEGRAU - 1) * 100);
/** Parte da potência que a carga resistiva recebe com disparo no ângulo `a`, em graus. */
export const partePotencia = (a: number) => { const r = (a * Math.PI) / 180; return 1 - r / Math.PI + Math.sin(2 * r) / (2 * Math.PI); };
/** Oscilador com histerese de metade da saída: T = 2·R·C·ln 3. */
export const freqRelaxacao = (r: number, c: number) => 1 / (2 * r * c * Math.log(3));
/** Maior R·C em que o detector acompanha a voz: √(1−m²)/(2π·f·m). */
export const limiteDetector = (m: number, f: number) => Math.sqrt(1 - m * m) / (2 * Math.PI * f * m);

export const CENAS: Cena[] = [
  { nome: 'Degrau no RLC', controle: 'Resistor', unid: 'Ω', min: 10, max: 300, passo: 10, padrao: 30, tempo: [0.01, 0.005, 1000], y: [-5.2, 10.4], ref: DEGRAU,
    projeto: (r) => monta('Degrau no RLC', [['gerador', -200, 60, 1, { onda: 'quadrada', amp: DEGRAU / 2, dc: DEGRAU / 2, f: 200 }], ['resistor', -120, 0, 0, { r }], ['indutor', 0, 0, 0, { l: 10e-3 }], ['capacitor', 100, 60, 1, { c: 1e-6 }], ['canal', 200, 60, 1], ['terra', -200, 150]],
      ['gerador1.+ resistor1.a', 'resistor1.b indutor1.a', 'indutor1.b capacitor1.a', 'capacitor1.a canal1.+', 'gerador1.− capacitor1.b', 'capacitor1.b canal1.−', 'gerador1.− terra1.terra'], { osc: { base: 5e-4 } }),
    frase: (_, o) => { const s = Math.round(sobressinal(o.v[0])); return s ? `A tensão passa ${s} % do valor final e oscila até assentar.` : 'A tensão chega ao valor final sem passar dele.'; } },
  { nome: 'Dimmer de lâmpada', controle: 'Ângulo de disparo', unid: '°', min: 10, max: 170, passo: 5, padrao: 90, tempo: [1 / 60, 1 / 30, 1000], y: [-240, 240],
    projeto: (alfa) => monta('Dimmer de lâmpada', [['gerador', -160, 60, 1, { amp: 180, f: 60 }], ['triac', -60, 0, 0, { modo: 'angulo', alfa, f: 60 }], ['resistor', 60, 60, 1, { r: 160 }], ['canal', 180, 60, 1], ['terra', -160, 150]],
      ['gerador1.+ triac1.MT2', 'triac1.MT1 resistor1.a', 'gerador1.− resistor1.b', 'resistor1.a canal1.+', 'resistor1.b canal1.−', 'gerador1.− terra1.terra'], { osc: { base: 5e-3 } }),
    frase: (a) => `O TRIAC corta o começo de cada meia onda: a lâmpada recebe ${Math.round(partePotencia(a) * 100)} % da potência.` },
  { nome: 'Fonte com ponte de diodos', controle: 'Capacitor', unid: 'F', escala: 1e-6, min: 20, max: 1000, passo: 20, padrao: 200, tempo: [0.1, 1 / 30, 1000], y: [-14, 14],
    projeto: (c) => monta('Fonte com ponte de diodos', [['diodo', -160, -60, 3], ['diodo', -160, 60, 3], ['diodo', 40, -60, 3], ['diodo', 40, 60, 3], ['gerador', -60, 0, 0, { amp: 12, f: 60 }], ['capacitor', 140, 0, 1, { c }], ['resistor', 270, 0, 1, { r: 100 }], ['canal', 390, 0, 1], ['canal', -60, -60], ['terra', 140, 150]],
      ['gerador1.+ diodo1.a -160,0', 'diodo1.a diodo2.b', 'gerador1.− diodo3.a 40,0', 'diodo3.a diodo4.b', 'diodo1.b diodo3.b', 'diodo3.b capacitor1.a 140,-100', 'capacitor1.a resistor1.a', 'resistor1.a canal1.+', 'diodo2.a diodo4.a', 'diodo4.a capacitor1.b 140,100', 'capacitor1.b resistor1.b', 'resistor1.b canal1.−', 'capacitor1.b terra1.terra', 'canal2.+ gerador1.+', 'canal2.− gerador1.−'], { osc: { base: 5e-3 } }),
    frase: (_, o) => `A rede inverte 60 vezes por segundo; aqui sobram ${mostra(pico(o.v[0]) - vale(o.v[0]), 'V')} de ondulação.` },
  { nome: 'Oscilador que se liga sozinho', controle: 'Resistor', unid: 'Ω', min: 2000, max: 20000, passo: 500, padrao: 6000, tempo: [0.15, 0.06, 1200], y: [-18, 18],
    projeto: (r) => monta('Oscilador de relaxação', [['ampop', 0, 0, 0, { modelo: 'TL072' }], ['resistor', 0, -100, 0, { r }], ['capacitor', -160, 60, 1, { c: 1e-6 }], ['resistor', 0, 100, 0, { r: 10000 }], ['resistor', -100, 160, 1, { r: 10000 }], ['canal', 200, 60, 1], ['canal', -260, 60, 1], ['terra', -100, 250]],
      ['capacitor1.a ampop1.− -160,-20', 'resistor1.a ampop1.− -100,-100 -100,-20', 'resistor1.b ampop1.saída 100,-100 100,0', 'resistor2.b ampop1.saída 100,100 100,0', 'resistor2.a ampop1.+ -100,100 -100,20', 'resistor3.a resistor2.a -100,100', 'resistor3.b terra1.terra', 'capacitor1.b resistor3.b -160,200', 'canal1.+ ampop1.saída 200,0', 'canal1.− resistor3.b 200,200', 'canal2.+ capacitor1.a', 'canal2.− capacitor1.b'], { osc: { base: 5e-3 } }),
    frase: (r) => `Sem nenhum sinal de entrada, ele oscila a ${mostra(freqRelaxacao(r, 1e-6), 'Hz')}.` },
  { nome: 'Batimento de dois sons', controle: 'Segundo som', unid: 'Hz', min: 101, max: 120, passo: 1, padrao: 108, tempo: [0, 0.4, 1600], y: [-6, 6],
    projeto: (f) => monta('Batimento de dois sons', [['gerador', -160, -40, 1, { amp: 2, f: 100 }], ['gerador', -160, 60, 1, { amp: 2, f }], ['resistor', 0, 10, 1, { r: 1000 }], ['canal', 120, 10, 1], ['terra', -160, 150]],
      ['gerador1.− gerador2.+', 'gerador1.+ resistor1.a 0,-80', 'gerador2.− resistor1.b 0,100', 'resistor1.a canal1.+', 'resistor1.b canal1.−', 'gerador2.− terra1.terra'], { osc: { base: 0.05 } }),
    frase: (f) => `Somado a 100 Hz, o som cresce e some ${f - 100} ${f === 101 ? 'vez' : 'vezes'} por segundo. É assim que se afina um violão.` },
  { nome: 'Distorção de guitarra', controle: 'Volume da entrada', unid: 'V', min: 1, max: 15, passo: 0.5, padrao: 10, tempo: [0, 0.003, 900], y: [-18, 18],
    projeto: (amp) => monta('Distorção de guitarra', [['gerador', -200, 80, 1, { amp, f: 1000 }], ['resistor', -120, 0, 0, { r: 1000 }], ['zener', 0, 40, 1], ['zener', 0, 120, 3], ['canal', 120, 80, 1], ['canal', -300, 80, 1], ['terra', -200, 210]],
      ['gerador1.+ resistor1.a -200,0', 'resistor1.b zener1.a', 'zener1.b zener2.b', 'gerador1.− zener2.a -200,160', 'canal1.+ zener1.a 120,0', 'canal1.− zener2.a 120,160', 'canal2.+ gerador1.+', 'canal2.− gerador1.−', 'gerador1.− terra1.terra'], { osc: { base: 5e-4 } }),
    frase: (a, o) => (pico(o.v[0]) > 0.97 * a ? 'O som passa limpo: a tensão não chega aos zeners.' : `Os zeners cortam o topo da onda em ${mostra(pico(o.v[0]), 'V')}: é daí que vem o som sujo.`) },
  { nome: 'Rádio AM de um diodo', controle: 'Capacitor', unid: 'F', escala: 1e-9, min: 5, max: 600, passo: 5, padrao: 100, tempo: [0.01, 0.02, 2500], y: [-9, 9],
    projeto: (c) => monta('Rádio AM de um diodo', [['gerador', -200, 60, 1, { onda: 'am', amp: 5, f: 5000, fm: 100, mod: 0.5 }], ['diodo', -120, 0], ['capacitor', 0, 60, 1, { c }], ['resistor', 130, 60, 1, { r: 10000 }], ['canal', 260, 60, 1], ['canal', -300, 60, 1], ['terra', -200, 150]],
      ['gerador1.+ diodo1.a', 'diodo1.b capacitor1.a', 'capacitor1.a resistor1.a', 'resistor1.a canal1.+', 'gerador1.− capacitor1.b', 'capacitor1.b resistor1.b', 'resistor1.b canal1.−', 'canal2.+ gerador1.+', 'canal2.− gerador1.−', 'gerador1.− terra1.terra'], { osc: { base: 2e-3 } }),
    // R·C tem de ficar entre três períodos da portadora e o limite em que o detector perde os vales.
    frase: (c) => (c * 1e4 > limiteDetector(0.5, 100) ? 'Capacitor grande demais: a saída não desce com a voz.' : c * 1e4 < 3 / 5000 ? 'Capacitor pequeno demais: sobra portadora na saída.' : 'O diodo e o capacitor tiram a voz de dentro da onda de rádio.') },
];

export function ligarVitrine(a: AcoesInicio) {
  const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(`#vitrine ${s}`)!;
  const cv = $<HTMLCanvasElement>('canvas'), r = $<HTMLInputElement>('input'), valor = $('output'), frase = $('p');
  let k = Math.floor(Math.random() * CENAS.length), c = CENAS[k], o: Onda = { t: [], v: [] }, ate = 1, vez = 0;
  const x = () => Number((Number(r.value) * (c.escala ?? 1)).toPrecision(6));
  const desenhar = () => {
    const p = preparar(cv);
    if (!p) return;
    const { g, w, h } = p, [lo, hi] = c.y, y = (v: number) => h * (1 - (v - lo) / (hi - lo));
    quadriculado(g, w, h, 10, 6);
    for (const v of [0, ...(c.ref ? [c.ref] : [])]) {
      g.setLineDash([5, 5]); linha(g, 0, y(v), w, y(v), '#86a5c2'); g.setLineDash([]);
      g.fillStyle = '#c3d8ee'; g.fillText(`${v} V`, v ? w - 32 : 8, y(v) + (v ? -7 : 17));
    }
    // O canal 1 é a saída e fica por cima.
    g.lineJoin = 'round';
    for (const [j, cor] of [[1, '#4cc9f0'], [0, '#ffd23f']] as const) {
      const v = o.v[j];
      if (!v) continue;
      g.strokeStyle = cor; g.lineWidth = j ? 1.4 : 3; g.shadowColor = cor; g.shadowBlur = j ? 0 : 10;
      g.beginPath();
      for (let i = 0; i < v.length * ate; i++) g.lineTo((i / (v.length - 1)) * w, y(v[i]));
      g.stroke(); g.shadowBlur = 0;
    }
  };
  const mudar = () => { o = onda(c, x()); valor.textContent = c.escala ? mostrarValor(x(), c.unid) : `${r.value.replace('.', ',')}${c.unid === '°' ? '' : ' '}${c.unid}`; frase.textContent = c.frase(x(), o); desenhar(); };
  const abrir = () => {
    c = CENAS[k];
    $('h2').textContent = c.nome; $('label span').textContent = c.controle; cv.setAttribute('aria-label', `Tela do osciloscópio: ${c.nome}`);
    Object.assign(r, { min: String(c.min), max: String(c.max), step: String(c.passo) }); r.value = String(c.padrao);
    const esta = ++vez;
    ate = 1;
    const parada = ajustes.animar === 'nao' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!parada) ate = 0;
    mudar();
    if (parada) return;
    // Uma varredura só, ao abrir o app ou trocar de circuito.
    const t0 = performance.now(), quadro = (t: number) => { if (ate === 1 || esta !== vez) return; ate = Math.min(1, Math.max(0, (t - t0) / 1400)); desenhar(); requestAnimationFrame(quadro); };
    requestAnimationFrame(quadro);
  };
  r.oninput = () => { ate = 1; mudar(); };
  $('.abre').onclick = () => void a.tentar(() => a.criar(c.projeto(x())));
  $('.outro').onclick = () => { k = (k + 1 + Math.floor(Math.random() * (CENAS.length - 1))) % CENAS.length; abrir(); };
  new ResizeObserver(desenhar).observe(cv);
  abrir();
}
