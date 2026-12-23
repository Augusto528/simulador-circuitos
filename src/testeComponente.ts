// Circuito de teste que vem com o componente em JSON: monta o projeto e compara as tensões com as esperadas.
import type { Componente, ParteDoTeste } from './componente.ts';
import { TIPOS } from './pecas.ts';
import { lerProjeto, novaPeca, novoProjeto, escreverProjeto, type Projeto } from './projeto.ts';
import { Simulacao } from './simulacao.ts';
import { mostrarValor } from './valor.ts';

/** `ids` leva do nome usado no teste para a peça do projeto. */
export function projetoDeTeste(c: Componente): { projeto: Projeto; ids: Map<string, string> } {
  const t = c.teste!, p = novoProjeto(`Teste: ${c.nome}`), ids = new Map<string, string>(), tipo = TIPOS[c.chave], [, , larg, alt] = tipo.caixa;
  p.codigo = t.codigo ?? '';
  const por = (id: string, tp: string, x: number, y: number, rot: number, v?: ParteDoTeste['valores']) => { const q = novaPeca(tp, x, y, p.pecas); q.rot = rot; Object.assign(q.v, v); p.pecas.push(q); ids.set(id, q.id); };
  por('X', c.chave, 0, 0, 0, t.valores);
  // Cada peça fica do lado do pino a que está ligada; a placa e o terra, embaixo.
  const lado = (id: string) => { for (const [a, b] of t.fios) { const [x, o] = a.startsWith(`${id}.`) ? [b, a] : [a, b]; if (o.startsWith(`${id}.`) && x.startsWith('X.')) { const k = tipo.pinos.find((q) => `X.${q.n}` === x)!; if (k.x) return Math.sign(k.x); } } return 0; };
  const conta = { '-1': 0, 0: 0, 1: 0, chao: 0 }, meio = (n: number, total: number) => Math.round(((n - (total - 1) / 2) * 140) / 20) * 20;
  const lados = t.pecas.map((q) => (TIPOS[q.peca].placa || q.peca === 'terra' ? null : lado(q.id) || (conta[0]++ % 2 ? 1 : -1))), total = (s: number) => lados.filter((l) => l === s).length;
  // A placa fica acima ou abaixo conforme a fileira de pinos mais usada, para os fios não passarem por trás dela.
  const naPlaca = (id: string, tp: string) => (t.fios.flat().reduce((s, f) => { const k = f.startsWith(`${id}.`) && TIPOS[tp].pinos.find((m) => `${id}.${m.n}` === f); return k ? s + Math.sign(k.y) : s; }, 0) > 0 ? -1 : 1);
  t.pecas.forEach((q, i) => {
    const s = lados[i];
    if (TIPOS[q.peca].placa) por(q.id, q.peca, 0, naPlaca(q.id, q.peca) * (Math.round(alt / 40) * 20 + 260), 0, q.valores);
    else if (s === null) por(q.id, q.peca, -larg / 2 - 60 - 60 * conta.chao++, Math.round(alt / 40) * 20 + 60, 0, q.valores);
    else { const k = String(s) as '1' | '-1', n = conta[k]++; por(q.id, q.peca, s * (Math.round(larg / 40) * 20 + 160 + (n % 2) * 100), meio(n, total(s)), TIPOS[q.peca].pinos.length === 2 ? 1 : 0, q.valores); }
  });
  const ponta = (s: string) => { const k = s.indexOf('.'); return { peca: ids.get(s.slice(0, k))!, pino: s.slice(k + 1) }; };
  p.fios = t.fios.map(([a, b]) => ({ a: ponta(a), b: ponta(b), dobras: [] }));
  return { projeto: lerProjeto(escreverProjeto(p)), ids };
}

export interface Resultado { ok: boolean; texto: string }
/** Roda aos poucos, para a tela não travar; desiste depois de `limite` ms de processador. */
export async function testar(c: Componente, compilar: (codigo: string) => Promise<string>, limite = 20_000): Promise<Resultado[]> {
  const t = c.teste;
  if (!t) return [];
  const { projeto, ids } = projetoDeTeste(c), s = new Simulacao(projeto, t.codigo ? await compilar(t.codigo) : undefined), fim = performance.now() + limite;
  let serial = '';
  const letras = new TextDecoder();
  if (s.uno) s.uno.aoEnviar = (b) => { serial += letras.decode(new Uint8Array([b]), { stream: true }); };
  const ate = async (x: number) => {
    while (x - s.circ.t > 1e-12) {
      if (performance.now() > fim) throw new Error(`O teste ficou lento demais e parou em ${mostrarValor(s.circ.t, 's')}. Peça tempos menores.`);
      s.rodar(Math.min(x, s.circ.t + 2e-3));
      await new Promise((r) => setTimeout(r));
    }
  };
  const res: Resultado[] = [], passos = [...(t.muda ?? []).map((m) => ({ em: m.em, m, k: null })), ...t.mede.map((k) => ({ em: k.em, m: null, k }))].sort((a, b) => a.em - b.em || (a.m ? 1 : 0) - (b.m ? 1 : 0));
  for (const { em, m, k } of passos) {
    await ate(em);
    if (m) { const id = ids.get(m.peca)!; projeto.pecas.find((q) => q.id === id)!.v[m.campo] = m.valor; s.atualizar(id); continue; }
    const quando = `Em ${mostrarValor(em, 's')}`;
    if (k!.serial !== undefined) { const ok = serial.includes(k!.serial); res.push({ ok, texto: `${quando}, a serial ${ok ? 'mostrou' : 'deveria mostrar'} "${k!.serial}"${ok ? '.' : ` e mostrou "${serial.slice(-120)}".`}` }); continue; }
    const j = k!.pino!.indexOf('.'), v = s.tensao(ids.get(k!.pino!.slice(0, j))!, k!.pino!.slice(j + 1)), ok = Math.abs(v - k!.valor!) <= k!.tolerancia! + 1e-9;
    res.push({ ok, texto: `${quando}, ${k!.pino} deu ${mostrarValor(v, 'V', 4)}${ok ? ', dentro do esperado' : ''} (esperado ${mostrarValor(k!.valor!, 'V', 4)} ± ${mostrarValor(k!.tolerancia!, 'V')}).` });
  }
  return res;
}
