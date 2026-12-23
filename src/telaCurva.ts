// Janela da curva I-V: desenha a curva, o ponto em que a peça está agora e a leitura sob o dedo.
import { curvaIV, TEM_CURVA } from './curva.ts';
import { escala125, linha, preparar, quadriculado } from './grafico.ts';
import { TIPOS, type Peca } from './pecas.ts';
import type { Simulacao } from './simulacao.ts';
import { mostrarValor } from './valor.ts';

export { TEM_CURVA };

export function abrirCurva(dlg: HTMLDialogElement, q: Peca, sim: Simulacao | null) {
  const cv = dlg.querySelector('canvas')!, out = dlg.querySelector('output')!;
  dlg.querySelector('h2')!.textContent = `Curva I×V: ${TIPOS[q.tipo].nome}`;
  dlg.querySelector('button')!.onclick = () => dlg.close();
  // Rodando, marca o ponto de operação do instante em que a janela abriu.
  const ponto = sim && { v: sim.tensao(q.id, 'a') - sim.tensao(q.id, 'b'), i: sim.correnteAgora(q.id) };
  const vMax = Math.max(5, Math.abs(ponto?.v ?? 0));
  const pts = curvaIV(q, q.tipo === 'resistor' ? -vMax : Math.min(q.tipo === 'zener' ? -Number(q.v.vz) - 2 : -1, ponto?.v ?? 0), vMax);
  const maior = (f: (p: { v: number; i: number }) => number) => Math.max(...pts.map((p) => Math.abs(f(p))), 1e-12);
  const dv = escala125(maior((p) => p.v) / 4), di = escala125(maior((p) => p.i) / 4);

  const desenhar = (dedo?: number) => {
    const p = preparar(cv);
    if (!p) return;
    const { g, w, h } = p, X = (v: number) => w / 2 + (v / dv / 8) * w, Y = (i: number) => h / 2 - (i / di / 8) * h;
    quadriculado(g, w, h, 8, 8);
    g.strokeStyle = '#ffd23f'; g.lineWidth = 2.5;
    g.beginPath(); pts.forEach((k) => g.lineTo(X(k.v), Y(k.i))); g.stroke();
    const bola = (v: number, i: number, cor: string) => { g.fillStyle = cor; g.beginPath(); g.arc(X(v), Y(i), 6, 0, 7); g.fill(); };
    if (ponto) bola(ponto.v, ponto.i, '#ff7aa2');
    g.fillStyle = '#dceaf7';
    g.fillText('I', w / 2 + 6, 14); g.fillText('V', w - 14, h / 2 - 6);
    g.fillText(`${mostrarValor(dv, 'V')}/div   ${mostrarValor(di, 'A')}/div`, 8, h - 8);
    const ler = (v: number, i: number) => `${mostrarValor(v, 'V', 4)}, ${mostrarValor(i, 'A', 4)}`;
    if (dedo !== undefined) {
      const v = ((dedo - w / 2) / w) * 8 * dv, k = pts.reduce((a, b) => (Math.abs(b.v - v) < Math.abs(a.v - v) ? b : a));
      g.lineWidth = 1; linha(g, X(k.v), 0, X(k.v), h, '#ffffff'); bola(k.v, k.i, '#ffffff');
      out.textContent = ler(k.v, k.i);
    } else out.textContent = ponto ? `Agora no circuito: ${ler(ponto.v, ponto.i)}` : 'Deslize o dedo na curva para ler um ponto.';
  };
  cv.onpointerdown = cv.onpointermove = (e) => { if (e.buttons) desenhar(e.clientX - cv.getBoundingClientRect().left); };
  dlg.showModal();
  desenhar();
}
