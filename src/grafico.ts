// Desenho comum ao osciloscópio e à curva I-V.
export const CORES_CANAL = ['#ffd23f', '#4cc9f0', '#ff7aa2', '#9be564'];

/** Para diagramas com mais de quatro sinais. */
export const CORES = [...CORES_CANAL, '#c9a7ff', '#ff9f43', '#5ee6c5', '#e6e6e6'];

/** Próximo valor da escala 1-2-5 que comporta x. */
export function escala125(x: number): number {
  if (!(x > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(x) + 1e-9);
  return ([1, 2, 5, 10].find((k) => k * p >= x * (1 - 1e-9)) ?? 10) * p;
}

/** Prepara a tela na resolução do aparelho; devolve null se ela não está visível. */
export function preparar(cv: HTMLCanvasElement) {
  const w = cv.clientWidth, h = cv.clientHeight, d = window.devicePixelRatio || 1;
  if (!w || !h) return null;
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  const g = cv.getContext('2d')!;
  g.setTransform(d, 0, 0, d, 0, 0);
  g.fillStyle = '#0b1622';
  g.fillRect(0, 0, w, h);
  g.font = `14px ${getComputedStyle(document.documentElement).fontFamily}`;
  return { g, w, h };
}

export function quadriculado(g: CanvasRenderingContext2D, w: number, h: number, nx: number, ny: number) {
  g.lineWidth = 1;
  for (let i = 0; i <= nx; i++) linha(g, (w * i) / nx, 0, (w * i) / nx, h, i === nx / 2 ? '#4a6a88' : '#1f3850');
  for (let i = 0; i <= ny; i++) linha(g, 0, (h * i) / ny, w, (h * i) / ny, i === ny / 2 ? '#4a6a88' : '#1f3850');
}

export function linha(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, cor: string) {
  g.strokeStyle = cor;
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
}
