// O circuito em PNG, com as cores do tema, para colar num relatório.
const LEVA = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'font', 'letter-spacing', 'text-anchor', 'paint-order', 'text-decoration', 'transform', 'transform-box', 'transform-origin', 'display'];

/** Desenha o que está em #mundo, inteiro, sem seleção nem grade. Devolve base64. */
export async function circuitoEmPng(svg: SVGSVGElement): Promise<string> {
  const mundo = svg.querySelector<SVGGElement>('#mundo')!, copia = mundo.cloneNode(true) as SVGGElement, de = [...mundo.querySelectorAll('*')], para = [...copia.querySelectorAll<SVGElement>('*')];
  de.forEach((e, i) => {
    const s = getComputedStyle(e), alvo = para[i].style;
    for (const p of LEVA) { const v = s.getPropertyValue(p); if (p !== 'transform' || !e.hasAttribute('transform')) alvo.setProperty(p, v); }
  });
  copia.querySelectorAll('.toque, .fioToque, #previa, .halo.sel, .corrente').forEach((e) => e.remove());
  copia.removeAttribute('transform');
  const caixa = [...mundo.querySelectorAll<SVGGElement>('#base, #fios, #pecas')].map((g) => g.getBBox()).filter((b) => b.width || b.height), m = 24;
  if (!caixa.length) throw new Error('Não há circuito para salvar.');
  const x0 = Math.min(...caixa.map((b) => b.x)) - m, y0 = Math.min(...caixa.map((b) => b.y)) - m, w = Math.max(...caixa.map((b) => b.x + b.width)) + m - x0, h = Math.max(...caixa.map((b) => b.y + b.height)) + m - y0;
  const k = Math.min(3, 6000 / Math.max(w, h)); // o aparelho recusa telas de desenho muito grandes
  const texto = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * k}" height="${h * k}" viewBox="${x0} ${y0} ${w} ${h}">${new XMLSerializer().serializeToString(copia)}</svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(texto)}`;
  await img.decode();
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--papel') || '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/png').split(',')[1];
}
