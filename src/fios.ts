// Cor dos fios: a escolha automática e a conversão das cores do Wokwi.
import { TIPOS } from './pecas.ts';
import { CORES_FIO, type Fio, type Projeto } from './projeto.ts';
import { ALIMENTA, numerarNos } from './simulacao.ts';

const RODIZIO = ['azul', 'laranja', 'verde', 'roxo', 'ciano', 'rosa', 'marrom', 'amarelo'];

/** Dá cor a cada fio que não tem: preto no terra, vermelho na alimentação da placa, a da própria ligação ou a menos usada. */
export function colorir(p: Projeto): void {
  const { no } = numerarNos(p), de = (f: Fio) => no.get(`${f.a.peca}.${f.a.pino}`)!, uso = new Map(RODIZIO.map((c) => [c, 0])), doNo = new Map<number, string>([[0, 'preto']]);
  const placa = p.pecas.find((q) => TIPOS[q.tipo].placa);
  for (const n of placa ? Object.keys(ALIMENTA) : []) { const k = no.get(`${placa!.id}.${n}`); if (k) doNo.set(k, 'vermelho'); }
  const conta = (c: string) => { if (uso.has(c)) uso.set(c, uso.get(c)! + 1); };
  for (const f of p.fios) if (f.cor) { if (!doNo.has(de(f))) doNo.set(de(f), f.cor); conta(f.cor); }
  for (const f of p.fios) if (!f.cor) {
    f.cor = doNo.get(de(f)) ?? RODIZIO.reduce((m, c) => (uso.get(c)! < uso.get(m)! ? c : m));
    doNo.set(de(f), f.cor); conta(f.cor);
  }
}

const NOMES: Record<string, string> = { black: 'preto', red: 'vermelho', orange: 'laranja', gold: 'amarelo', yellow: 'amarelo', green: 'verde', limegreen: 'verde', lime: 'verde', cyan: 'ciano', blue: 'azul', purple: 'roxo', violet: 'roxo', magenta: 'rosa', pink: 'rosa', brown: 'marrom', gray: 'cinza', grey: 'cinza', white: 'cinza' };
/** Cor de fio do Wokwi (nome ou #rrggbb) na mais parecida daqui. */
export function corDoWokwi(v: unknown): string | undefined {
  const t = typeof v === 'string' ? v.trim().toLowerCase() : '', h = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(t)?.[1];
  if (!h) return Object.hasOwn(NOMES, t) ? NOMES[t] : undefined;
  const rgb = (x: string) => (x.length === 3 ? [...x].map((c) => c + c) : x.match(/../g)!).map((c) => parseInt(c, 16)), alvo = rgb(h);
  const longe = (c: string) => rgb(CORES_FIO[c].slice(1)).reduce((s, x, i) => s + (x - alvo[i]) ** 2, 0);
  return Object.keys(CORES_FIO).reduce((m, c) => (longe(c) < longe(m) ? c : m));
}
