// Janela da curva I-V: desenha a curva, o ponto em que a peça está agora e a leitura sob o dedo.
import { curvaIV, familia, TEM_CURVA, TRANSISTOR } from './curva.ts';
import { escala125, linha, preparar, quadriculado } from './grafico.ts';
import { TIPOS, type Peca } from './pecas.ts';
import type { Simulacao } from './simulacao.ts';
import { mostrarValor } from './valor.ts';

export { TEM_CURVA, TRANSISTOR };

export function abrirCurva(dlg: HTMLDialogElement, q: Peca, sim: Simulacao | null) {
  const cv = dlg.querySelector('canvas')!, out = dlg.querySelector('output')!;
  const tr = TRANSISTOR.has(q.tipo), [p1, p2] = tr ? [TIPOS[q.tipo].pinos[0].n, TIPOS[q.tipo].pinos[2].n] : ['a', 'b'], sinal = q.tipo === 'pnp' || q.tipo === 'pmos' ? -1 : 1;
  dlg.querySelector('h2')!.textContent = `${tr ? 'Curvas de saída' : 'Curva I×V'}: ${TIPOS[q.tipo].nome}`;
  dlg.querySelector('button')!.onclick = () => dlg.close();
  // Rodando, marca o ponto de operação do instante em que a janela abriu.
  const ponto = sim && { v: sinal * (sim.tensao(q.id, p1) - sim.tensao(q.id, p2)), i: sinal * sim.correnteAgora(q.id) };
  const vMax = Math.max(tr ? 10 : 5, Math.abs(ponto?.v ?? 0));
  const curvas = tr ? familia(q, vMax) : [{ nome: '', pts: curvaIV(q, q.tipo === 'resistor' ? -vMax : Math.min(q.tipo === 'zener' ? -Number(q.v.vz) - 2 : -1, ponto?.v ?? 0), vMax) }], pts = curvas.flatMap((c) => c.pts);
  const maior = (f: (p: { v: number; i: number }) => number) => Math.max(...pts.map((p) => Math.abs(f(p))), 1e-12);
  // Transistor usa só o primeiro quadrante; as outras peças, os quatro.
  const [ox, oy, n] = tr ? [0.04, 0.92, 9] : [0.5, 0.5, 8], dv = escala125(maior((p) => p.v) / (tr ? 8 : 4)), di = escala125(Math.max(maior((p) => p.i), tr ? Math.abs(ponto?.i ?? 0) : 0) / (tr ? 8 : 4));

  const desenhar = (dedo?: { x: number; y: number }) => {
    const p = preparar(cv);
    if (!p) return;
    const { g, w, h } = p, X = (v: number) => ox * w + (v / dv / n) * w * (tr ? 0.96 : 1), Y = (i: number) => oy * h - (i / di / n) * h * (tr ? 0.96 : 1);
    if (tr) { for (let k = 0; k <= 9; k++) { g.lineWidth = 1; linha(g, X(k * dv), 0, X(k * dv), h * oy, k ? '#1f3850' : '#86a5c2'); linha(g, X(0), Y(k * di), w, Y(k * di), k ? '#1f3850' : '#86a5c2'); } }
    else quadriculado(g, w, h, 8, 8);
    g.strokeStyle = '#ffd23f'; g.lineWidth = 2.5;
    for (const c of curvas) { g.beginPath(); c.pts.forEach((k) => g.lineTo(X(k.v), Y(k.i))); g.stroke(); }
    const bola = (v: number, i: number, cor: string) => { g.fillStyle = cor; g.beginPath(); g.arc(X(v), Y(i), 6, 0, 7); g.fill(); };
    if (ponto) bola(ponto.v, ponto.i, '#ff7aa2');
    g.fillStyle = '#dceaf7';
    if (tr) { g.textAlign = 'right'; for (const c of curvas) { const k = c.pts.at(-1)!; g.fillText(c.nome, Math.min(w - 6, X(k.v)), Y(k.i) - 6); } g.textAlign = 'left'; }
    else { g.fillText('I', w / 2 + 6, 14); g.fillText('V', w - 14, h / 2 - 6); }
    g.fillText(`${mostrarValor(dv, 'V')}/div   ${mostrarValor(di, 'A')}/div`, 8, h - 8);
    const ler = (v: number, i: number) => `${tr ? `${p1 === 'C' ? 'VCE' : 'VDS'} ` : ''}${mostrarValor(v, 'V', 4)}, ${mostrarValor(i, 'A', 4)}`;
    if (dedo) {
      const longe = (k: { v: number; i: number }) => Math.abs(X(k.v) - dedo.x) * 20 + (tr ? Math.abs(Y(k.i) - dedo.y) : 0);
      const { c, k } = curvas.flatMap((c) => c.pts.map((k) => ({ c, k }))).reduce((a, b) => (longe(b.k) < longe(a.k) ? b : a));
      g.lineWidth = 1; linha(g, X(k.v), 0, X(k.v), h * (tr ? oy : 1), '#ffffff'); bola(k.v, k.i, '#ffffff');
      out.textContent = `${c.nome ? `${c.nome}: ` : ''}${ler(k.v, k.i)}`;
    } else out.textContent = ponto ? `Agora no circuito: ${ler(ponto.v, ponto.i)}` : 'Deslize o dedo na curva para ler um ponto.';
  };
  cv.onpointerdown = cv.onpointermove = (e) => { if (e.buttons) { const c = cv.getBoundingClientRect(); desenhar({ x: e.clientX - c.left, y: e.clientY - c.top }); }; };
  dlg.showModal();
  desenhar();
}
