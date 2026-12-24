// Osciloscópio da tela inicial: o degrau num RLC em série, calculado pelo mesmo motor do simulador.
import { ajustes } from './ajustes.ts';
import { monta } from './exemplos.ts';
import { linha, preparar, quadriculado } from './grafico.ts';
import { Circuito } from './mna.ts';
import type { AcoesInicio } from './inicio.ts';

const [L, C, F, AMP] = [10e-3, 1e-6, 200, 5]; // amortecimento crítico em 200 Ω
const PONTOS = 1000;

/** Tensão no capacitor por um período da onda quadrada de 0 a 5 V, já em regime. */
export function respostaRLC(r: number): number[] {
  const c = new Circuito(4, [
    { t: 'V', a: 1, b: 0, v: (t) => ((t * F + 1e-9) % 1 < 0.5 ? AMP : 0) }, { t: 'R', a: 1, b: 2, r }, { t: 'L', a: 2, b: 3, l: L }, { t: 'C', a: 3, b: 0, c: C },
  ]);
  const h = 1 / F / PONTOS, saida: number[] = [];
  for (let k = 1; k <= 3 * PONTOS; k++) {
    if (k % (PONTOS / 2) === 1) c.degrau();
    c.avancar(k * h, h);
    if (k > 2 * PONTOS) saida.push(c.tensao(3));
  }
  return saida;
}
/** Quanto a onda passa dos 5 V, em % do degrau. */
export const sobressinal = (v: number[]) => Math.max(0, (Math.max(...v) / AMP - 1) * 100);

export const projeto = (r: number) => monta('Degrau no RLC', [['gerador', -200, 60, 1, { onda: 'quadrada', amp: AMP / 2, dc: AMP / 2, f: F }], ['resistor', -120, 0, 0, { r }], ['indutor', 0, 0, 0, { l: L }], ['capacitor', 100, 60, 1, { c: C }], ['canal', 200, 60, 1], ['terra', -200, 150]],
  ['gerador1.+ resistor1.a', 'resistor1.b indutor1.a', 'indutor1.b capacitor1.a', 'capacitor1.a canal1.+', 'gerador1.− capacitor1.b', 'capacitor1.b canal1.−', 'gerador1.− terra1.terra'], { osc: { base: 5e-4 } });

export function ligarVitrine(a: AcoesInicio) {
  const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(`#vitrine ${s}`)!;
  const cv = $<HTMLCanvasElement>('canvas'), r = $<HTMLInputElement>('input'), valor = $('output'), frase = $('p');
  let v: number[] = [], ate = 1;
  const desenhar = () => {
    const p = preparar(cv);
    if (!p) return;
    const { g, w, h } = p, y = (x: number) => h * (2 / 3 - x / 15.6);
    quadriculado(g, w, h, 10, 6);
    g.setLineDash([5, 5]); linha(g, 0, y(AMP), w, y(AMP), '#86a5c2'); g.setLineDash([]);
    g.fillStyle = '#c3d8ee'; g.fillText('5 V', w - 32, y(AMP) - 7); g.fillText('0 V', 8, y(0) + 17);
    g.strokeStyle = '#ffd23f'; g.lineJoin = 'round'; g.lineWidth = 3; g.shadowColor = '#ffd23f'; g.shadowBlur = 10;
    g.beginPath();
    for (let k = 0; k < v.length * ate; k++) g.lineTo((k / (v.length - 1)) * w, y(v[k]));
    g.stroke(); g.shadowBlur = 0;
  };
  const mudar = () => {
    const ohm = Number(r.value), passa = Math.round(sobressinal(v = respostaRLC(ohm)));
    valor.textContent = `${ohm} Ω`;
    frase.textContent = passa ? `A tensão passa ${passa} % do valor final e oscila até assentar.` : 'A tensão chega ao valor final sem passar dele.';
    desenhar();
  };
  r.oninput = () => { ate = 1; mudar(); };
  $('button').onclick = () => void a.tentar(() => a.criar(projeto(Number(r.value))));
  new ResizeObserver(desenhar).observe(cv);
  mudar();
  // Uma varredura só, ao abrir o app.
  if (ajustes.animar === 'nao' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const t0 = performance.now(); ate = 0;
  const quadro = (t: number) => { if (ate === 1) return; ate = Math.min(1, Math.max(0, (t - t0) / 1400)); desenhar(); requestAnimationFrame(quadro); };
  requestAnimationFrame(quadro);
}
