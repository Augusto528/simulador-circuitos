import { NOME_ABA, type Aba } from './compilador.ts';
import { lerComponente, usados } from './componente.ts';
import { MAX_CANAIS, MAX_SONDAS, pinoNoMundo, TIPOS, type Peca } from './pecas.ts';

export interface Ponta { peca: string; pino: string }
/** Cores que um fio pode ter, no tema claro; o escuro troca as escuras demais em estilo.css. */
export const CORES_FIO: Record<string, string> = { preto: '#14191c', vermelho: '#d3221a', laranja: '#e07000', amarelo: '#d9a800', verde: '#1c8a3c', ciano: '#0a9bb0', azul: '#1a62d0', roxo: '#7d3bc4', rosa: '#dd3f96', marrom: '#8a5224', cinza: '#7c8a90' };
export interface Fio { a: Ponta; b: Ponta; dobras: [number, number][]; /** Chave de CORES_FIO; sem ela, a cor padrão. */ cor?: string; /** Desenhado à mão livre: as dobras são pontos de uma curva. */ livre?: true }
/** Ajustes do osciloscópio: tempo por divisão, volts por divisão (0 = automático), canal e borda do gatilho. */
export interface Osc { base: number; vdiv: number; doInicio: boolean; gatilho: number; borda: 1 | -1 }
export const OSC_PADRAO: Osc = { base: 5e-3, vdiv: 0, doInicio: false, gatilho: 0, borda: 1 };
export interface Projeto { formato: 'simulador-projeto'; versao: 1; nome: string; codigo: string; /** Arquivos .h e .cpp ao lado do sketch. */ abas?: Aba[]; pecas: Peca[]; fios: Fio[]; osc?: Osc }

const BLINK = `// Pisca o LED do pino 13
void setup() {
  pinMode(13, OUTPUT);
}

void loop() {
  digitalWrite(13, HIGH);
  delay(1000);
  digitalWrite(13, LOW);
  delay(1000);
}
`;

export function novoProjeto(nome: string): Projeto {
  return { formato: 'simulador-projeto', versao: 1, nome, codigo: BLINK, pecas: [], fios: [] };
}

export function novaPeca(tipo: string, x: number, y: number, pecas: Peca[]): Peca {
  let i = 1;
  while (pecas.some((p) => p.id === `${tipo}${i}`)) i++;
  return { id: `${tipo}${i}`, tipo, x, y, rot: 0, v: Object.fromEntries(TIPOS[tipo].campos.map((c) => [c.id, c.padrao])) };
}

/** Retângulo que a peça ocupa no desenho, com os pinos: x0, y0, x1, y1. */
export function areaDa(q: Peca): [number, number, number, number] {
  const t = TIPOS[q.tipo], [x, y, w, h] = t.caixa, ms = [...t.pinos, { n: '', x, y }, { n: '', x: x + w, y: y + h }].map((k) => pinoNoMundo(q, k));
  return [Math.min(...ms.map((m) => m.x)), Math.min(...ms.map((m) => m.y)), Math.max(...ms.map((m) => m.x)), Math.max(...ms.map((m) => m.y))];
}

/** Copia as peças `ids` e os fios entre elas para o primeiro espaço livre abaixo. Devolve as novas e o que ficou de fora. */
export function duplicar(p: Projeto, ids: string[]): { novas: string[]; aviso: string } {
  const cabe: Record<string, number> = { canal: MAX_CANAIS, sonda: MAX_SONDAS }, avisos = new Set<string>();
  const conta = (t: string) => p.pecas.filter((q) => q.tipo === t).length;
  const quais = p.pecas.filter((q) => ids.includes(q.id)).filter((q) => {
    if (TIPOS[q.tipo].placa) { avisos.add('A placa não foi copiada: este app aceita uma por projeto.'); return false; }
    if (cabe[q.tipo] && conta(q.tipo) + p.pecas.filter((k) => k.tipo === q.tipo && ids.includes(k.id) && p.pecas.indexOf(k) <= p.pecas.indexOf(q)).length > cabe[q.tipo]) { avisos.add(`${TIPOS[q.tipo].nome}: o limite é ${cabe[q.tipo]}.`); return false; }
    return true;
  });
  if (!quais.length) return { novas: [], aviso: [...avisos].join(' ') };
  const areas = quais.map(areaDa), outras = p.pecas.map(areaDa), PERTO = 10;
  // Desce pela grade a partir da altura do grupo, até não cobrir ninguém.
  let dy = Math.ceil((Math.max(...areas.map((a) => a[3])) - Math.min(...areas.map((a) => a[1])) + 30) / 20) * 20;
  while (areas.some((a) => outras.some((o) => a[0] < o[2] + PERTO && a[2] > o[0] - PERTO && a[1] + dy < o[3] + PERTO && a[3] + dy > o[1] - PERTO))) dy += 20;
  const novo = new Map<string, string>();
  for (const q of quais) {
    const c = { ...novaPeca(q.tipo, q.x, q.y + dy, p.pecas), rot: q.rot, v: { ...q.v } };
    p.pecas[q.tipo === 'protoboard' ? 'unshift' : 'push'](c); novo.set(q.id, c.id);
  }
  for (const f of [...p.fios]) if (novo.has(f.a.peca) && novo.has(f.b.peca)) {
    p.fios.push({ ...f, a: { ...f.a, peca: novo.get(f.a.peca)! }, b: { ...f.b, peca: novo.get(f.b.peca)! }, dobras: f.dobras.map(([x, y]) => [x, y + dy]) });
  }
  return { novas: [...novo.values()], aviso: [...avisos].join(' ') };
}

/** Projeto pronto do Blink, com LED externo: serve de primeiro exemplo e de teste. */
export function exemploBlink(): Projeto {
  const p = novoProjeto('Pisca LED');
  const por = (t: string, x: number, y: number, rot = 0) => { const q = novaPeca(t, x, y, p.pecas); q.rot = rot; p.pecas.push(q); return q; };
  por('uno', 0, 0);
  const r = por('resistor', -60, -180), led = por('led', 60, -180);
  r.v.r = 220;
  p.fios.push(
    { a: { peca: 'uno1', pino: '13' }, b: { peca: r.id, pino: 'a' }, dobras: [[-120, -180]] },
    { a: { peca: r.id, pino: 'b' }, b: { peca: led.id, pino: 'a' }, dobras: [] },
    { a: { peca: led.id, pino: 'b' }, b: { peca: 'uno1', pino: 'GND' }, dobras: [[120, -180], [120, -220], [-160, -220], [-160, -120], [-140, -120]] },
  );
  return p;
}

/** Texto do arquivo: leva junto os componentes em JSON que o circuito usa. */
export function escreverProjeto(p: Projeto, recuo?: number): string {
  const componentes = usados(p.pecas);
  return JSON.stringify(componentes.length ? { ...p, componentes } : p, null, recuo);
}

/** Lê um projeto de fora (arquivo aberto pela pessoa). Recusa o que não entende em vez de consertar calado. */
export function lerProjeto(texto: string): Projeto {
  const erro = (m: string): never => { throw new Error(m); };
  let d: any;
  try { d = JSON.parse(texto); } catch { return erro('O arquivo não é um projeto: não consegui ler o conteúdo.'); }
  if (d?.formato !== 'simulador-projeto') erro('O arquivo não é um projeto deste app.');
  if (d.versao !== 1) erro('O projeto foi feito numa versão mais nova do app.');
  if (typeof d.nome !== 'string' || typeof d.codigo !== 'string' || !Array.isArray(d.pecas) || !Array.isArray(d.fios)) erro('O projeto está incompleto.');
  const fin = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
  if (d.componentes !== undefined && (!Array.isArray(d.componentes) || d.componentes.length > 100)) erro('O projeto traz componentes com dados inválidos.');
  for (const c of d.componentes ?? []) lerComponente(c);
  const ids = new Map<string, string>();
  const pecas: Peca[] = d.pecas.map((q: any) => {
    const tipo = Object.hasOwn(TIPOS, q?.tipo) ? TIPOS[q.tipo] : erro(`Peça desconhecida: ${q?.tipo}`);
    if (typeof q.id !== 'string' || ids.has(q.id) || !fin(q.x) || !fin(q.y) || !fin(q.rot)) erro('Há uma peça com dados inválidos.');
    ids.set(q.id, q.tipo);
    const v: Peca['v'] = {};
    for (const c of tipo.campos) {
      const x = q.v?.[c.id] ?? c.padrao;
      const ok = c.texto ? typeof x === 'string' && x.length < 200 && !c.texto(x) : c.opcoes ? c.opcoes.some(([k]) => k === x) : fin(x) && x >= (c.min ?? (c.barra ? 0 : -Infinity)) && x <= (c.max ?? (c.barra ? 100 : Infinity));
      if (!ok) erro(`Valor inválido em ${tipo.nome}: ${c.rotulo}.`);
      v[c.id] = x;
    }
    if (tipo.alterna && q.v?.on) v.on = 1;
    return { id: q.id, tipo: q.tipo, x: q.x, y: q.y, rot: q.rot & 3, v };
  });
  const ponta = (p: any): Ponta => {
    const t = ids.get(p?.peca);
    if (!t || !TIPOS[t].pinos.some((k) => k.n === p.pino)) erro('Há um fio ligado a um pino que não existe.');
    return { peca: p.peca, pino: p.pino };
  };
  const fios: Fio[] = d.fios.map((f: any) => {
    if (!Array.isArray(f?.dobras) || !f.dobras.every((q: any) => Array.isArray(q) && fin(q[0]) && fin(q[1]))) erro('Há um fio com dados inválidos.');
    return { a: ponta(f.a), b: ponta(f.b), dobras: f.dobras.map((q: any) => [q[0], q[1]]), ...(typeof f.cor === 'string' && Object.hasOwn(CORES_FIO, f.cor) && { cor: f.cor }), ...(f.livre === true && { livre: true as const }) };
  });
  if (pecas.filter((p) => TIPOS[p.tipo].placa).length > 1) erro('Este app aceita uma placa por projeto.');
  if (pecas.filter((p) => p.tipo === 'canal').length > MAX_CANAIS) erro(`O osciloscópio tem ${MAX_CANAIS} canais.`);
  if (pecas.filter((p) => p.tipo === 'sonda').length > MAX_SONDAS) erro(`O analisador lógico tem ${MAX_SONDAS} pontas.`);
  const abas: Aba[] = (d.abas ?? []).map((a: any) => (typeof a?.nome === 'string' && NOME_ABA.test(a.nome) && typeof a.codigo === 'string' ? { nome: a.nome, codigo: a.codigo } : erro('Há uma aba de código com dados inválidos.')));
  if (new Set(abas.map((a) => a.nome)).size !== abas.length) erro('Há duas abas de código com o mesmo nome.');
  const o = d.osc, osc: Osc | undefined = o && {
    base: fin(o.base) && o.base >= 1e-5 && o.base <= 1 ? o.base : OSC_PADRAO.base,
    vdiv: fin(o.vdiv) && o.vdiv >= 0 ? o.vdiv : 0,
    doInicio: o.doInicio === true, gatilho: Number.isInteger(o.gatilho) && o.gatilho >= 0 && o.gatilho < MAX_CANAIS + MAX_SONDAS ? o.gatilho : 0, borda: o.borda === -1 ? -1 : 1,
  };
  return { formato: 'simulador-projeto', versao: 1, nome: d.nome.slice(0, 80), codigo: d.codigo, ...(abas.length && { abas }), pecas, fios, ...(osc && { osc }) };
}
