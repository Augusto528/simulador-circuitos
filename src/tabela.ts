// Tabela-verdade tirada do circuito: simula cada combinação das entradas até assentar.
import { ErroLogico } from './booleana.ts';
import { nomeCurto, TIPOS, type Peca } from './pecas.ts';
import type { Projeto } from './projeto.ts';
import { Simulacao } from './simulacao.ts';

const COM_MEMORIA = ['relogio', 'ffd', 'ffjk', 'fft', 'ci74161', 'ci74595'];

export function tabelaDoCircuito(p: Projeto): { vars: string[]; saidas: { nome: string; saida: number[] }[] } {
  const c = structuredClone(p), nome = (a: Peca, b: Peca) => nomeCurto(a).localeCompare(nomeCurto(b), 'pt', { numeric: true });
  const ent = c.pecas.filter((q) => q.tipo === 'nivel').sort(nome), sai = c.pecas.filter((q) => q.tipo === 'indicador').sort(nome);
  if (!ent.length || !sai.length) throw new ErroLogico('Coloque peças "Entrada 0 ou 1" nas entradas e um "Indicador de nível" em cada saída.');
  if (ent.length > 6) throw new ErroLogico(`A tabela vai até 6 entradas; este circuito tem ${ent.length}.`);
  const mem = c.pecas.find((q) => COM_MEMORIA.includes(q.tipo) || TIPOS[q.tipo].placa);
  if (mem) throw new ErroLogico(`O circuito tem ${TIPOS[mem.tipo].nome}: a saída depende do que veio antes, e não só das entradas. Use as pontas do analisador lógico para ver os estados.`);
  c.osc = undefined;
  const linhas = 2 ** ent.length, s = new Simulacao(c);
  const ler = () => sai.map((q) => { const v = s.tensao(q.id, 'A'); return v >= 3 ? 1 : v <= 1.5 ? 0 : -1; });
  const linha = (l: number) => {
    ent.forEach((q, i) => { const on = (l >> (ent.length - 1 - i)) & 1; if (on !== q.v.on) { q.v.on = on; s.atualizar(q.id); } });
    // shortcut: espera 1 ms, bastante para portas; circuito com RC mais lento que isso precisa de espera maior.
    s.rodar(s.circ.t + 1e-3);
    const r = ler();
    for (const dt of [1e-6, 3e-6, 8e-6]) { s.rodar(s.circ.t + dt); if (ler().some((v, i) => v !== r[i])) throw new ErroLogico('A saída não para: o circuito oscila nesta montagem.'); }
    const k = r.indexOf(-1);
    if (k >= 0) throw new ErroLogico(`${nomeCurto(sai[k])} fica entre 1,5 V e 3 V, que não é 0 nem 1. Confira se a saída está ligada e se não há duas saídas no mesmo fio.`);
    return r;
  };
  const ida = Array.from({ length: linhas }, (_, l) => linha(l));
  // Chega em cada linha vindo de cada vizinha: um laço com memória (latch de portas) responde diferente conforme o caminho.
  for (let l = 0; l < linhas; l++) for (let b = 1; b < linhas; b <<= 1) {
    linha(l ^ b);
    if (linha(l).some((v, i) => v !== ida[l][i])) throw new ErroLogico('A saída muda conforme a ordem das entradas: o circuito tem memória (realimentação). Use as pontas do analisador lógico.');
  }
  return { vars: ent.map(nomeCurto), saidas: sai.map((q, i) => ({ nome: nomeCurto(q), saida: ida.map((r) => r[i]) })) };
}
