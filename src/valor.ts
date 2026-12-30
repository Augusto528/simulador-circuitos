// Valores no jeito de engenharia: 4k7, 10u, 100n, 1,5M.
const MULT: Record<string, number> = { p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, G: 1e9 };

export function lerValor(texto: string): number | null {
  const s = texto.trim().replace(',', '.').replace('−', '-').replace(/\s+/g, '').replace(/(ohms?|Ω|F|H|V|A|Hz|°C?|%)$/i, '');
  const meio = /^(-?\d+)([pnuµmkKMGR])(\d+)$/.exec(s); // 4k7, 2R2
  if (meio) return Number(`${meio[1]}.${meio[3]}`) * (meio[2] === 'R' ? 1 : MULT[meio[2]]);
  const m = /^(-?\d*\.?\d+(?:e[+-]?\d+)?)([pnuµmkKMG]?)$/.exec(s);
  const v = m ? Number(m[1]) * (m[2] ? MULT[m[2]] : 1) : NaN;
  return Number.isFinite(v) ? v : null; // infinito não cabe no arquivo do projeto: ao reabrir, viraria o valor padrão
}

export function mostrarValor(v: number, unidade = '', digitos = 3): string {
  const a = Number(Math.abs(v).toPrecision(digitos)); // 999,6 m já se escreve 1
  if (!Number.isFinite(v)) return '—';
  if (a < 1e-12) return `0 ${unidade}`.trim();
  const [f, p] = ([[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']] as const)
    .find(([f]) => a >= f) ?? [1e-12, 'p'];
  return `${String(Number((v / f).toPrecision(digitos))).replace('.', ',').replace('-', '−')} ${p}${unidade}`.trim();
}
