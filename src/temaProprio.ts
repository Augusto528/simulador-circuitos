// Temas da pessoa: ela escolhe algumas cores, o resto sai delas, sempre com contraste de leitura.
export const CAMPOS = {
  papel: 'Fundo do circuito', painel: 'Fundo do código e dos painéis', casca: 'Barra do topo e tela inicial', tinta: 'Texto e peças', acento: 'Destaque', amarelo: 'Botão principal', fio: 'Fio sem cor própria',
  'c-chave': 'Código: palavras da linguagem', 'c-tipo': 'Código: tipos', 'c-nome': 'Código: funções', 'c-texto': 'Código: textos', 'c-num': 'Código: números', 'c-nota': 'Código: comentários',
} as const;
export type Campo = keyof typeof CAMPOS;
export type Cores = Record<Campo, string>;
export interface TemaProprio { id: string; nome: string; cores: Cores }

const HEX = /^#[0-9a-f]{6}$/i;
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (h: string) => { const [r, g, b] = rgb(h).map((x) => { const c = x / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contraste = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mistura = (a: string, b: string, t: number) => { const [p, q] = [rgb(a), rgb(b)]; return `#${p.map((x, i) => Math.round(x + (q[i] - x) * t).toString(16).padStart(2, '0')).join('')}`; };
/** Leva a cor na direção de `alvo` só até dar o contraste pedido com cada fundo. */
function ate(cor: string, alvo: string, min: number, ...fundos: string[]) {
  for (let t = 0; t < 1; t += 0.04) { const c = mistura(cor, alvo, t); if (fundos.every((f) => contraste(c, f) >= min)) return c; }
  return alvo;
}
const PRETO = '#000000', BRANCO = '#ffffff';

/** Todas as variáveis de cor do tema, a base (que dá as cores dos fios) e as escolhas que precisaram mudar. */
export function paleta(e: Cores): { base: 'claro' | 'escuro'; vars: Record<string, string>; mudou: Campo[] } {
  const extremo = contraste(PRETO, e.painel) > contraste(BRANCO, e.painel) ? PRETO : BRANCO, oposto = extremo === PRETO ? BRANCO : PRETO, base = extremo === PRETO ? 'claro' : 'escuro';
  const painel = ate(e.painel, oposto, 10, extremo), tinta = ate(e.tinta, extremo, 7.5, painel), papel = ate(e.papel, painel, 6.5, tinta), painel2 = mistura(painel, tinta, 0.08);
  const ler = (c: string) => ate(c, extremo, 4.5, painel), casca = ate(e.casca, PRETO, 8, BRANCO), manta = mistura(casca, BRANCO, 0.05);
  const acento = ler(e.acento), fundo = (cor: string, t: number) => ate(mistura(painel, cor, t), painel, 4.6, tinta), de = (claro: string, escuro: string) => (base === 'claro' ? claro : escuro);
  const vars: Record<string, string> = {
    papel, painel, painel2, tinta, casca, manta, acento, grade: mistura(papel, tinta, 0.2), suave: ate(mistura(tinta, painel, 0.25), extremo, 4.5, painel, painel2, papel), borda: mistura(painel, tinta, 0.45),
    casca2: ate(mistura(casca, BRANCO, 0.18), PRETO, 5, BRANCO), claro: BRANCO, claro2: ate(mistura(BRANCO, casca, 0.25), BRANCO, 4.6, casca), linhaManta: mistura(manta, BRANCO, 0.07), 'acento-fundo': fundo(acento, 0.22),
    amarelo: ate(e.amarelo, BRANCO, 6, '#1c1500'), fio: ate(e.fio, extremo, 3, papel), caixa: mistura(painel, tinta, 0.1), caixa2: mistura(painel, tinta, 0.28),
    'erro-fundo': fundo(de('#b9251f', '#cf3a33'), 0.2), certo: ler(de('#12773a', '#7fe0a5')), errado: ler(de('#b9251f', '#ff9c94')), leitura: ler(de('#a33c00', '#ffc46b')),
  };
  for (const c of ['c-chave', 'c-tipo', 'c-nome', 'c-texto', 'c-num', 'c-nota'] as const) vars[c] = ler(e[c]);
  return { base, vars, mudou: (Object.keys(CAMPOS) as Campo[]).filter((c) => vars[c].toLowerCase() !== e[c].toLowerCase()) };
}
/** Nomes das variáveis que um tema próprio põe, para tirar na troca. */
export const VARIAVEIS = Object.keys(paleta(Object.fromEntries(Object.keys(CAMPOS).map((c) => [c, PRETO])) as Cores).vars);

/** Tema vindo de arquivo ou do armazenamento; lança se faltar cor. */
export function lerTema(d: unknown): Omit<TemaProprio, 'id'> {
  const o = Object(d) as { nome?: unknown; cores?: Record<string, unknown> }, cores = Object(o.cores) as Record<string, unknown>;
  const falta = Object.keys(CAMPOS).filter((c) => typeof cores[c] !== 'string' || !HEX.test(cores[c] as string));
  if (falta.length) throw new Error(`Este arquivo não é um tema do app: falta a cor "${CAMPOS[falta[0] as Campo]}".`);
  return { nome: (typeof o.nome === 'string' && o.nome.trim().slice(0, 40)) || 'Meu tema', cores: Object.fromEntries(Object.keys(CAMPOS).map((c) => [c, (cores[c] as string).toLowerCase()])) as Cores };
}
export function lerTemas(texto: string | null): TemaProprio[] {
  try {
    return (JSON.parse(texto ?? '[]') as unknown[]).flatMap((t) => { try { const id = String(Object(t).id); return /^meu-\w+$/.test(id) ? [{ id, ...lerTema(t) }] : []; } catch { return []; } });
  } catch { return []; }
}
export const escreverTema = (t: Omit<TemaProprio, 'id'>) => JSON.stringify({ tema: 1, nome: t.nome, cores: t.cores }, null, 1);
