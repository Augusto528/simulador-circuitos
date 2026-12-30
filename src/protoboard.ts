// Protoboard: os furos de cada fila são um ponto só, e o pino que cai em cima de um furo está espetado nele.
import { pinoNoMundo, TIPOS, type Peca } from './pecas.ts';
import type { Fio, Projeto } from './projeto.ts';

/** Fila de um furo: meia coluna (a–e ou f–j) ou um trilho de alimentação. */
const fila = (n: string) => (/^[a-j]/.test(n) ? `${n < 'f' ? 'a' : 'f'}${n.slice(1)}` : n.slice(0, 2));
const lugar = (q: Peca, k: { n: string; x: number; y: number }) => { const m = pinoNoMundo(q, k); return `${Math.round(m.x)},${Math.round(m.y)}`; };

/** Furos da protoboard `b`, pelo lugar deles no desenho. */
const furos = (b: Peca) => new Map(TIPOS.protoboard.pinos.map((k) => [lugar(b, k), k.n]));
/** Peças com algum pino espetado em `b`. */
export function espetadas(p: Projeto, b: Peca): string[] {
  const f = furos(b);
  return p.pecas.filter((q) => q.tipo !== 'protoboard' && TIPOS[q.tipo].pinos.some((k) => f.has(lugar(q, k)))).map((q) => q.id);
}

/** O projeto com as ligações de dentro das protoboards no fim da lista, como fios. Sem protoboard, devolve o mesmo. */
export function comProtoboard(p: Projeto): Projeto {
  const placas = p.pecas.filter((q) => q.tipo === 'protoboard');
  if (!placas.length) return p;
  const novos: Fio[] = [];
  for (const b of placas) {
    const f = furos(b), primeiro = new Map<string, string>(), visto = new Set<string>();
    const usa = (n: string) => {
      if (visto.has(n)) return;
      visto.add(n);
      const k = fila(n), a = primeiro.get(k);
      if (a) novos.push({ a: { peca: b.id, pino: a }, b: { peca: b.id, pino: n }, dobras: [] }); else primeiro.set(k, n);
    };
    for (const w of p.fios) for (const e of [w.a, w.b]) if (e.peca === b.id) usa(e.pino);
    for (const q of p.pecas) if (q.tipo !== 'protoboard') for (const k of TIPOS[q.tipo].pinos) {
      const n = f.get(lugar(q, k));
      if (n) { usa(n); novos.push({ a: { peca: b.id, pino: n }, b: { peca: q.id, pino: k.n }, dobras: [] }); }
    }
  }
  // Herda do projeto, para o osciloscópio mudado com o circuito rodando continuar valendo.
  return Object.assign(Object.create(p) as Projeto, { fios: [...p.fios, ...novos] });
}
