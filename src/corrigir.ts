// Correção dos exercícios e escrita das contas da área de estudos.
import { ErroLogico, lerFuncao } from './booleana.ts';
import type { Exercicio } from './licoes.ts';
import { lerValor } from './valor.ts';

export function lerResposta(t: string): number | null {
  const s = t.trim(), hex = /^(?:0x([\da-f]+)|([\da-f]+)h)$/i.exec(s);
  return hex ? parseInt(hex[1] ?? hex[2], 16) : lerValor(s.replace(/\s*(rad\/s|s|W|dB|bits|vezes)$/, ''));
}

/** As duas expressões valem o mesmo para qualquer combinação, mesmo que uma cite menos variáveis. */
function equivalem(a: string, b: string) {
  const f = lerFuncao(a), g = lerFuncao(b), vars = [...new Set([...f.vars, ...g.vars])];
  const vale = (h: typeof f, l: number) => h.saida[h.vars.reduce((s, v) => s * 2 + ((l >> vars.indexOf(v)) & 1), 0)];
  return Array.from({ length: 2 ** vars.length }, (_, l) => l).every((l) => vale(f, l) === vale(g, l));
}
const letras = (t: string) => t.replace(/^\s*[A-Z]\w*\s*=/i, '').replace(/[^A-Z]/gi, '').length;

export function corrigir(e: Exercicio, texto: string): { certo: boolean; dica: string } {
  const nao = (dica: string) => ({ certo: false, dica });
  if ('logica' in e) {
    try {
      if (/^\s*(Σ|S)?m\(/i.test(texto)) return nao('Responda com uma expressão, como A\'B + C.');
      if (!equivalem(texto, e.logica)) return nao('Ainda não: alguma linha da tabela-verdade dá diferente.');
      if (/[\^⊕]/.test(texto) || letras(texto) > letras(e.logica)) return nao('Vale o mesmo, mas ainda dá para escrever de forma mais simples, só com E, OU e negação.');
      return { certo: true, dica: 'Certo.' };
    } catch (x) { if (x instanceof ErroLogico) return nao(x.message); throw x; }
  }
  const v = lerResposta(texto), r = e.resposta;
  if (v === null) return nao('Escreva um número, como 4,7 ou 4,7k ou 20m.');
  const perto = (x: number) => Math.abs(x - r) <= Math.abs(r) * (e.tol ?? 0.02) + 1e-15;
  if (perto(v)) return { certo: true, dica: 'Certo.' };
  if ([1e-9, 1e-6, 1e-3, 1e3, 1e6, 1e9].some((k) => perto(v * k))) return nao('O número está certo, mas confira o prefixo da unidade (µ, m, k).');
  return nao(perto(-v) ? 'O valor está certo, mas confira o sinal.' : 'Ainda não. Confira a conta e tente de novo.');
}

/** V_2, V_{th}, x^2, e^{−t} e [a//b] em HTML. O texto vem só das lições, nunca de fora. */
export const escrever = (t: string): string => t.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/(?<![A-Z]{2})_(?:\{([^}]*)\}|(\w))/g, (_, a, b) => `<sub>${a ?? b}</sub>`).replace(/\^(?:\{([^}]*)\}|([\w+]))/g, (_, a, b) => `<sup>${a ?? b}</sup>`)
  .replace(/\[([^[\]]*?)\/\/([^[\]]*?)\]/g, '<span class="fr"><span>$1</span><span>$2</span></span>');
