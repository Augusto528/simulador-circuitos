// Componentes em JSON, escritos fora do app (à mão ou por um chat): confere o texto e o transforma numa peça comum do catálogo.
// O JSON é só dado: as contas passam por expressao.ts e o desenho só tem formas fixas.
import { compilar, ErroExpressao, numeroDoTexto, RESERVADOS, type Ambiente, type Conta, type Nomes } from './expressao.ts';
import { ABERTO } from './mna.ts';
import type { Ligacao, Modulo } from './modulos.ts';
import { TIPOS, type Campo, type Peca, type Pino, type Tipo } from './pecas.ts';
import type { EscravoI2C } from './i2cPinos.ts';

export class ErroComponente extends Error {
  erros: string[];
  constructor(erros: string[]) { super(erros.join('\n')); this.erros = erros; }
}
export interface ParteDoTeste { id: string; peca: string; valores?: Record<string, number | string> }
export interface Teste {
  valores?: Record<string, number | string>; pecas: ParteDoTeste[]; fios: [string, string][]; codigo?: string;
  mede: { em: number; pino?: string; valor?: number; tolerancia?: number; serial?: string }[];
  muda?: { em: number; peca: string; campo: string; valor: number | string }[];
}
export interface Componente { chave: string; nome: string; descricao: string; /** O texto conferido, para guardar e levar no projeto. */ json: string; pinos: string[]; teste?: Teste }

/** Peças do catálogo que podem ir dentro de um componente. */
export const INTERNAS = ['resistor', 'capacitor', 'indutor', 'diodo', 'zener', 'led', 'npn', 'pnp', 'nmos', 'pmos', 'ampop', 'fonte', 'corrente'];
const LADOS = ['esquerda', 'direita', 'cima', 'baixo'];
const CORES: Record<string, string> = { preto: '#1c232b', branco: '#ffffff', cinza: '#8a97a5', vermelho: '#e0322b', verde: '#1fae4c', azul: '#2f7de0', amarelo: '#e8b10c', laranja: '#e8791c', roxo: '#8a4fc4', marrom: '#7a4a26', prata: '#c6d0da' };
const MAX_TEXTO = 60_000, PINO = /^[A-Za-z0-9_+\-−']{1,10}$/, NOME = /^(?!__)[A-Za-z_][A-Za-z0-9_]{0,30}$/;

type Obj = Record<string, unknown>;
interface Regra { quando?: Conta; cada?: Conta; faz: { nome: string; indice?: Conta; valor: Conta }[] }
interface Saida { de: string; ref?: string; tensao: Conta; r: Conta; ligada?: Conta }
interface Interna { tipo: string; liga: Record<string, string>; valores: Record<string, string | Conta>; }
type Forma = (a: Ambiente) => string;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n1 = (x: number) => String(Math.round(Math.min(1e4, Math.max(-1e4, x)) * 10) / 10);

/** Tira o JSON do meio da resposta do chat, com ou sem cercas e explicação. */
export function extrair(texto: string): unknown {
  const a = texto.indexOf('{'), b = texto.lastIndexOf('}');
  if (a < 0 || b < a) throw new ErroComponente(['Não encontrei um JSON no texto. Ele começa com { e termina com }.']);
  const t = texto.slice(a, b + 1).replace(/[“”]/g, '"');
  if (t.length > MAX_TEXTO) throw new ErroComponente([`O JSON tem ${t.length} letras e o limite é ${MAX_TEXTO}.`]);
  try { return JSON.parse(t); } catch (e) {
    const m = (e as Error).message, pos = Number(/position (\d+)/.exec(m)?.[1] ?? NaN), linha = Number.isNaN(pos) ? '' : ` Perto da linha ${t.slice(0, pos).split('\n').length}: ${t.slice(Math.max(0, pos - 30), pos + 20).replace(/\s+/g, ' ')}`;
    throw new ErroComponente([`O JSON está malformado.${linha} Causas comuns: vírgula sobrando, aspas faltando ou comentário no meio.`]);
  }
}

/** Confere tudo e põe a peça no catálogo. Junta todos os erros, para o chat consertar de uma vez. */
export function lerComponente(bruto: unknown): Componente {
  const erros: string[] = [], erro = (onde: string, m: string) => { if (erros.length < 40) erros.push(onde ? `${onde}: ${m}` : m); };
  const ehObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
  if (!ehObj(bruto)) throw new ErroComponente(['O componente precisa ser um objeto JSON, entre { e }.']);
  const d = bruto;
  const chaves = (o: Obj, onde: string, aceitas: string[]) => { for (const k of Object.keys(o)) if (!aceitas.includes(k) && !k.startsWith('_')) erro(onde, `não conheço "${k}". Aceitos: ${aceitas.join(', ')}.`); };
  const lista = (x: unknown, onde: string, max: number): Obj[] => {
    if (x === undefined) return [];
    if (!Array.isArray(x)) { erro(onde, 'precisa ser uma lista, entre [ e ].'); return []; }
    if (x.length > max) { erro(onde, `tem ${x.length} itens e o limite é ${max}.`); return []; }
    return x.filter((o, i): o is Obj => { if (ehObj(o)) return true; erro(`${onde}[${i}]`, 'precisa ser um objeto, entre { e }.'); return false; });
  };
  const texto = (x: unknown, onde: string, max: number, padrao?: string) => {
    if (x === undefined && padrao !== undefined) return padrao;
    if (typeof x !== 'string' || !x.trim()) { erro(onde, 'falta um texto.'); return ''; }
    if (x.length > max) erro(onde, `passou de ${max} letras.`);
    return x.trim();
  };
  const numero = (x: unknown, onde: string, padrao: number, min = -Infinity, max = Infinity) => {
    if (x === undefined) return padrao;
    if (typeof x !== 'number' || !Number.isFinite(x)) { erro(onde, 'precisa ser um número, sem aspas nem unidade.'); return padrao; }
    if (x < min || x > max) erro(onde, `precisa ficar entre ${min} e ${max}.`);
    return x;
  };

  chaves(d, '', ['formato', 'versao', 'nome', 'sigla', 'descricao', 'largura', 'altura', 'corpo', 'cor', 'referencia', 'pinos', 'campos', 'desenho', 'interno', 'memoria', 'regras', 'saidas', 'i2c', 'teste']);
  if (d.formato !== 'simulador-componente') erro('formato', 'precisa ser "simulador-componente".');
  if (d.versao !== 1) erro('versao', 'precisa ser 1.');
  const nome = texto(d.nome, 'nome', 40), descricao = texto(d.descricao, 'descricao', 300, ''), sigla = texto(d.sigla, 'sigla', 4, 'U');
  if (!/^[A-Za-z]+$/.test(sigla)) erro('sigla', 'use só letras.');

  // ---- pinos: a posição sai do lado e da ordem na lista
  const lados: Record<string, string[]> = { esquerda: [], direita: [], cima: [], baixo: [] }, nomesPinos: string[] = [];
  lista(d.pinos, 'pinos', 48).forEach((o, i) => {
    const onde = `pinos[${i}]`, n = String(o.nome ?? '');
    chaves(o, onde, ['nome', 'lado']);
    if (!PINO.test(n)) return erro(onde, `o nome "${n}" não serve: até 10 letras, números, _, +, - ou apóstrofo, sem espaço.`);
    if (nomesPinos.includes(n)) return erro(onde, `o pino "${n}" aparece duas vezes. Use nomes diferentes, como GND e GND2.`);
    if (!LADOS.includes(o.lado as string)) return erro(onde, `"lado" precisa ser ${LADOS.join(', ')}.`);
    nomesPinos.push(n); lados[o.lado as string].push(n);
  });
  if (!nomesPinos.length && !erros.length) erro('pinos', 'o componente precisa de pelo menos um pino.');
  const precisa = (a: string, b: string, min: number) => Math.max(min, 40 * Math.max(lados[a].length, lados[b].length));
  const par = (x: number) => Math.ceil(x / 40) * 40;
  const minL = precisa('cima', 'baixo', 80), minA = precisa('esquerda', 'direita', 40);
  const larg = par(Math.max(minL, numero(d.largura, 'largura', minL, 40, 600))), alt = par(Math.max(minA, numero(d.altura, 'altura', minA, 40, 1200)));
  const pinos: Pino[] = nomesPinos.map((n) => {
    const l = LADOS.find((k) => lados[k].includes(n))!, i = lados[l].indexOf(n), s = 40 * i - 20 * (lados[l].length - 1);
    return l === 'esquerda' ? { n, x: -larg / 2 - 20, y: s } : l === 'direita' ? { n, x: larg / 2 + 20, y: s } : l === 'cima' ? { n, x: s, y: -alt / 2 - 20 } : { n, x: s, y: alt / 2 + 20 };
  });

  // ---- campos que a pessoa ajusta
  const textos: string[] = [], campos: Campo[] = lista(d.campos, 'campos', 20).flatMap((o, i): Campo[] => {
    const onde = `campos[${i}]`, id = String(o.id ?? '');
    chaves(o, onde, ['id', 'rotulo', 'unidade', 'padrao', 'min', 'max', 'barra', 'opcoes']);
    if (!NOME.test(id) || RESERVADOS.has(id)) { erro(onde, `o id "${id}" não serve: use letras sem acento, números e _, e evite nomes de função.`); return []; }
    const rotulo = texto(o.rotulo, `${onde}.rotulo`, 40, id), unid = texto(o.unidade, `${onde}.unidade`, 8, '') || undefined;
    if (o.opcoes !== undefined) {
      const ops = Array.isArray(o.opcoes) ? o.opcoes.slice(0, 30).map(String) : [];
      if (ops.length < 2) { erro(`${onde}.opcoes`, 'precisa de uma lista com pelo menos duas opções.'); return []; }
      if (ops.some((k) => k.length > 40)) erro(`${onde}.opcoes`, 'cada opção tem até 40 letras.');
      const padrao = o.padrao === undefined ? ops[0] : String(o.padrao);
      if (!ops.includes(padrao)) erro(`${onde}.padrao`, `precisa ser uma das opções: ${ops.join(', ')}.`);
      textos.push(...ops.filter((k) => !textos.includes(k)));
      return [{ id, rotulo, padrao, opcoes: ops.map((k): [string, string] => [k, k]) }];
    }
    const min = o.min === undefined ? undefined : numero(o.min, `${onde}.min`, 0), max = o.max === undefined ? undefined : numero(o.max, `${onde}.max`, 0), barra = o.barra === true;
    if (barra && (min === undefined || max === undefined)) erro(onde, 'com "barra": true é preciso dar min e max.');
    if (o.padrao === undefined) erro(`${onde}.padrao`, 'falta o valor inicial.');
    return [{ id, rotulo, padrao: numero(o.padrao, `${onde}.padrao`, 0, min, max), ...(unid && { unid }), ...(min !== undefined && { min }), ...(max !== undefined && { max }), ...(barra && { barra }) }];
  });

  // ---- memória
  const memIni: Record<string, number> = {}, vetIni: Record<string, number> = {};
  if (d.memoria !== undefined && !ehObj(d.memoria)) erro('memoria', 'precisa ser um objeto, como {"conta": 0}.');
  else for (const [k, x] of Object.entries((d.memoria ?? {}) as Obj).slice(0, 100)) {
    const onde = `memoria.${k}`;
    if (!NOME.test(k) || RESERVADOS.has(k) || campos.some((c) => c.id === k)) erro(onde, 'esse nome não serve: use letras sem acento, números e _, diferente dos campos e das funções.');
    else if (ehObj(x)) { chaves(x, onde, ['tamanho']); vetIni[k] = Math.trunc(numero(x.tamanho, `${onde}.tamanho`, 1, 1, 4096)); }
    else memIni[k] = numero(x, onde, 0);
  }

  // ---- o circuito de dentro
  const nos = new Set(nomesPinos), dentro = lista(d.interno, 'interno', 40), brutas = lista(d.saidas, 'saidas', 48);
  const no = (x: unknown, onde: string) => { const s = String(x ?? ''); if (PINO.test(s)) nos.add(s); else erro(onde, `"${s}" não serve como nome de nó.`); return s; };
  const ligas = dentro.map((o, i) => {
    const onde = `interno[${i}]`, t = String(o.peca ?? '');
    chaves(o, onde, ['peca', 'liga', 'valores', 'id']);
    if (!INTERNAS.includes(t)) { erro(`${onde}.peca`, `"${t}" não existe. Aceitas: ${INTERNAS.join(', ')}.`); return null; }
    if (!ehObj(o.liga)) { erro(`${onde}.liga`, 'falta dizer onde cada pino liga, como {"a": "VCC", "b": "meio"}.'); return null; }
    const quer = TIPOS[t].pinos.map((k) => k.n), liga: Record<string, string> = {};
    for (const [k, x] of Object.entries(o.liga)) { const r = k.replace('-', '−'); if (quer.includes(r)) liga[r] = no(x, `${onde}.liga.${k}`); else erro(`${onde}.liga`, `${t} não tem o pino "${k}". Tem: ${quer.join(', ')}.`); }
    for (const k of quer) if (!liga[k]) { erro(`${onde}.liga`, `falta ligar o pino "${k}" de ${t}.`); liga[k] = quer[0]; }
    return { t, liga, valores: o.valores };
  });
  brutas.forEach((o, i) => { no(o.pino, `saidas[${i}].pino`); if (o.referencia !== undefined) no(o.referencia, `saidas[${i}].referencia`); });

  const ref = d.referencia === undefined ? (nomesPinos.includes('GND') ? 'GND' : undefined) : String(d.referencia);
  if (ref !== undefined && !nomesPinos.includes(ref)) erro('referencia', `"${ref}" não é um pino.`);
  const nomes: Nomes = { nos: [...nos], pinos: nomesPinos, campos: campos.map((c) => c.id), memoria: Object.keys(memIni), vetores: Object.keys(vetIni), textos };
  const ZERO: Conta = Object.assign(() => 0, { viva: false });
  const conta = (x: unknown, onde: string, n = nomes): Conta => {
    try { return compilar(typeof x === 'boolean' ? Number(x) : (x as string | number), n); } catch (e) { if (!(e instanceof ErroExpressao)) throw e; erro(onde, e.message); return ZERO; }
  };

  const internas: Interna[] = ligas.flatMap((l, i) => {
    if (!l) return [];
    const onde = `interno[${i}].valores`, cs = TIPOS[l.t].campos, valores: Interna['valores'] = {};
    if (l.valores !== undefined && !ehObj(l.valores)) erro(onde, 'precisa ser um objeto, como {"r": 1000}.');
    else for (const [k, x] of Object.entries((l.valores ?? {}) as Obj)) {
      const c = cs.find((q) => q.id === k);
      if (!c) { erro(onde, `${l.t} não tem "${k}". Tem: ${cs.map((q) => q.id).join(', ')}.`); continue; }
      if (c.opcoes) { if (c.opcoes.some(([o]) => o === x)) valores[k] = x as string; else erro(`${onde}.${k}`, `precisa ser uma destas: ${c.opcoes.map(([o]) => o).join(', ')}.`); continue; }
      const v = conta(x, `${onde}.${k}`);
      if (v.viva && l.t !== 'resistor') erro(`${onde}.${k}`, 'só o valor do resistor pode mudar com o circuito rodando. Nos outros, use números e campos. Para uma tensão que muda, use "saidas".');
      valores[k] = v;
    }
    return [{ tipo: l.t, liga: l.liga, valores }];
  });
  const saidas: Saida[] = brutas.map((o, i) => {
    const onde = `saidas[${i}]`;
    chaves(o, onde, ['pino', 'referencia', 'tensao', 'nivel', 'resistencia', 'ligada']);
    if ((o.tensao === undefined) === (o.nivel === undefined)) erro(onde, 'dê "tensao" (em volts) ou "nivel" (0 ou 1, que vira 0 V ou 5 V), um dos dois.');
    const x = conta(o.tensao ?? o.nivel ?? 0, `${onde}.${o.nivel === undefined ? 'tensao' : 'nivel'}`);
    return { de: String(o.pino), ref: o.referencia === undefined ? ref : String(o.referencia), tensao: o.nivel === undefined ? x : Object.assign((a: Ambiente) => (x(a) ? 5 : 0), { viva: x.viva }), r: conta(o.resistencia ?? 50, `${onde}.resistencia`), ...(o.ligada !== undefined && { ligada: conta(o.ligada, `${onde}.ligada`) }) };
  });

  const lerRegras = (x: unknown, onde: string, n = nomes): Regra[] => lista(x, onde, 100).map((o, i) => {
    const aqui = `${onde}[${i}]`, faz: Regra['faz'] = [];
    chaves(o, aqui, n.i2c ? ['quando', 'faz'] : ['quando', 'a_cada', 'faz']);
    if (!ehObj(o.faz)) erro(`${aqui}.faz`, 'falta o que fazer, como {"conta": "conta + 1"}.');
    else for (const [k, v] of Object.entries(o.faz)) {
      const m = /^\s*(\w+)\s*(?:\[(.+)\])?\s*$/.exec(k), alvo = m?.[1] ?? k;
      if (alvo === 'acorda' && !m?.[2]) faz.push({ nome: 'acorda', valor: conta(v, `${aqui}.faz.acorda`, n) });
      else if (m?.[2] && nomes.vetores.includes(alvo)) faz.push({ nome: alvo, indice: conta(m[2], `${aqui}.faz.${k}`, n), valor: conta(v, `${aqui}.faz.${k}`, n) });
      else if (!m?.[2] && nomes.memoria.includes(alvo)) faz.push({ nome: alvo, valor: conta(v, `${aqui}.faz.${k}`, n) });
      else erro(`${aqui}.faz`, `"${k}" não está em "memoria". Só dá para mudar o que está lá: ${[...nomes.memoria, ...nomes.vetores.map((q) => `${q}[…]`)].join(', ') || 'nada declarado'}.`);
    }
    return { ...(o.quando !== undefined && { quando: conta(o.quando, `${aqui}.quando`, n) }), ...(o.a_cada !== undefined && { cada: conta(o.a_cada, `${aqui}.a_cada`, n) }), faz };
  });
  const regras = lerRegras(d.regras, 'regras');
  let i2c: { endereco: Conta; escreve: Regra[]; le: Conta } | undefined;
  if (d.i2c !== undefined) {
    if (!ehObj(d.i2c)) erro('i2c', 'precisa ser um objeto.');
    else {
      chaves(d.i2c, 'i2c', ['endereco', 'aoEscrever', 'aoLer']);
      if (!nomesPinos.includes('SDA') || !nomesPinos.includes('SCL')) erro('i2c', 'o componente precisa dos pinos SDA e SCL.');
      const com = { ...nomes, i2c: true };
      i2c = { endereco: conta(d.i2c.endereco, 'i2c.endereco'), escreve: lerRegras(d.i2c.aoEscrever, 'i2c.aoEscrever', com), le: conta(d.i2c.aoLer ?? 255, 'i2c.aoLer', com) };
    }
  }

  // ---- desenho
  const cor = (x: unknown, onde: string, padrao: string) => {
    if (x === undefined) return padrao;
    if (typeof x === 'string' && (x === 'nenhuma' || /^#([\da-f]{3}|[\da-f]{6})$/i.test(x))) return x === 'nenhuma' ? 'none' : x;
    if (typeof x === 'string' && Object.hasOwn(CORES, x)) return CORES[x];
    erro(onde, `cor "${String(x).slice(0, 20)}" não serve. Use #rrggbb, "nenhuma" ou ${Object.keys(CORES).join(', ')}.`); return padrao;
  };
  const formas: Forma[] = lista(d.desenho, 'desenho', 120).flatMap((o, i): Forma[] => {
    const onde = `desenho[${i}]`, comum = ['forma', 'cor', 'borda', 'espessura', 'visivel', 'opacidade'];
    const num = (k: string, padrao?: number) => { if (o[k] === undefined && padrao === undefined) { erro(onde, `falta "${k}".`); return ZERO; } return conta(o[k] ?? padrao!, `${onde}.${k}`); };
    const visivel = o.visivel === undefined ? null : conta(o.visivel, `${onde}.visivel`), opaco = o.opacidade === undefined ? null : conta(o.opacidade, `${onde}.opacidade`);
    const traco = cor(o.borda, `${onde}.borda`, o.forma === 'linha' || o.forma === 'poligono' && o.cor === undefined ? CORES.preto : 'none'), esp = num('espessura', 2), enche = cor(o.cor, `${onde}.cor`, o.forma === 'texto' ? CORES.preto : 'none');
    const pinta = (a: Ambiente) => `style="fill:${o.forma === 'linha' ? 'none' : enche};stroke:${o.forma === 'linha' && o.cor !== undefined ? enche : o.forma === 'texto' ? 'none' : traco};stroke-width:${n1(esp(a))}${opaco ? `;opacity:${Math.min(1, Math.max(0, opaco(a))).toFixed(2)}` : ''}"`;
    const com = (f: Forma): Forma[] => [visivel ? (a) => (visivel(a) ? f(a) : '') : f];
    if (o.forma === 'retangulo') { chaves(o, onde, [...comum, 'x', 'y', 'largura', 'altura', 'raio']); const [x, y, w, h, r] = [num('x'), num('y'), num('largura'), num('altura'), num('raio', 0)]; return com((a) => `<rect x="${n1(x(a))}" y="${n1(y(a))}" width="${n1(Math.max(0, w(a)))}" height="${n1(Math.max(0, h(a)))}" rx="${n1(Math.max(0, r(a)))}" ${pinta(a)}/>`); }
    if (o.forma === 'circulo') { chaves(o, onde, [...comum, 'x', 'y', 'raio']); const [x, y, r] = [num('x'), num('y'), num('raio')]; return com((a) => `<circle cx="${n1(x(a))}" cy="${n1(y(a))}" r="${n1(Math.max(0, r(a)))}" ${pinta(a)}/>`); }
    if (o.forma === 'linha' || o.forma === 'poligono') {
      chaves(o, onde, [...comum, 'pontos']);
      if (!Array.isArray(o.pontos) || o.pontos.length < 2 || o.pontos.length > 200 || !o.pontos.every((q) => Array.isArray(q) && q.length === 2)) { erro(`${onde}.pontos`, 'precisa de 2 a 200 pontos, como [[0, 0], [20, 10]].'); return []; }
      const ps = (o.pontos as unknown[][]).map((q, k) => q.map((x) => conta(x, `${onde}.pontos[${k}]`)));
      return com((a) => `<path d="M${ps.map(([x, y]) => `${n1(x(a))} ${n1(y(a))}`).join('L')}${o.forma === 'poligono' ? 'Z' : ''}" ${pinta(a)}/>`);
    }
    if (o.forma === 'texto') {
      chaves(o, onde, [...comum, 'x', 'y', 'texto', 'tamanho']);
      const [x, y, tam] = [num('x'), num('y'), num('tamanho', 12)], s = texto(o.texto, `${onde}.texto`, 80);
      // {conta} ou {conta:casas}
      const partes = s.split(/(\{[^{}]*\})/).filter(Boolean).map((k) => { const m = k.includes('?') ? /^\{(.*)\}$/.exec(k) : /^\{(.*?)(?::(\d))?\}$/.exec(k); if (!m) return () => k; const c = conta(m[1], `${onde}.texto`), casas = Number(m[2] ?? 0); return (a: Ambiente) => c(a).toFixed(casas).replace('.', ','); });
      return com((a) => `<text x="${n1(x(a))}" y="${n1(y(a))}" text-anchor="middle" dominant-baseline="central" style="fill:${enche};stroke:none;font-size:${n1(Math.min(60, Math.max(4, tam(a))))}px${opaco ? `;opacity:${Math.min(1, Math.max(0, opaco(a))).toFixed(2)}` : ''}">${esc(partes.map((f) => f(a)).join(''))}</text>`);
    }
    erro(`${onde}.forma`, `"${String(o.forma)}" não existe. Aceitas: retangulo, circulo, linha, poligono, texto.`); return [];
  });
  const fundo = cor(d.cor, 'cor', ''), comCorpo = d.corpo !== false;
  // Nome do pino em branco sobre corpo escuro.
  const rgb = (/^#(..)(..)(..)$/.exec(fundo.length === 4 ? fundo.replace(/[^#]/g, '$&$&') : fundo) ?? []).slice(1).map((k) => parseInt(k, 16)), tinta = !rgb.length || !comCorpo ? 'var(--tinta)' : rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11 < 140 ? '#fff' : '#0e2238'

  // ---- circuito de teste
  let teste: Teste | undefined;
  if (d.teste !== undefined) {
    const t = d.teste, antes = erros.length;
    if (!ehObj(t)) erro('teste', 'precisa ser um objeto.');
    else {
      chaves(t, 'teste', ['valores', 'pecas', 'fios', 'mede', 'muda', 'codigo']);
      const pecas = lista(t.pecas, 'teste.pecas', 40).map((o, i) => {
        const onde = `teste.pecas[${i}]`, id = String(o.id ?? ''), tp = String(o.peca ?? '');
        chaves(o, onde, ['id', 'peca', 'valores']);
        if (!NOME.test(id) || id === 'X') erro(onde, `o id "${id}" não serve. X é o próprio componente.`);
        if (!Object.hasOwn(TIPOS, tp) || tp.startsWith('json-') || /^m8086|^protoboard$/.test(tp)) { erro(onde, `não existe a peça "${tp}".`); return { id, peca: 'resistor' }; }
        conferirValores(o.valores, TIPOS[tp].campos, `${onde}.valores`, tp);
        return { id, peca: tp, valores: (o.valores ?? {}) as Record<string, number | string> };
      });
      if (new Set(pecas.map((q) => q.id)).size !== pecas.length) erro('teste.pecas', 'há dois ids iguais.');
      conferirValores(t.valores, campos, 'teste.valores', 'X');
      const ponta = (x: unknown, onde: string) => {
        const s = String(x ?? '').replace(/-$/, '−'), k = s.indexOf('.'), id = s.slice(0, k), p = s.slice(k + 1), q = pecas.find((m) => m.id === id), tem = id === 'X' ? nomesPinos : q ? TIPOS[q.peca].pinos.map((m) => m.n) : null;
        const cru = String(x ?? '').slice(k + 1);
        if (!tem) erro(onde, `"${s}": não existe a peça "${id}" no teste.`); else if (!tem.includes(p) && !tem.includes(cru)) erro(onde, `"${s}": o pino não existe. ${id} tem: ${tem.join(', ')}.`);
        return tem?.includes(cru) ? `${id}.${cru}` : s;
      };
      const fios = (Array.isArray(t.fios) ? t.fios.slice(0, 200) : []).map((f: unknown, i): [string, string] => { if (!Array.isArray(f) || f.length !== 2) { erro(`teste.fios[${i}]`, 'cada fio é um par, como ["F1.+", "X.VCC"].'); return ['', '']; } return [ponta(f[0], `teste.fios[${i}]`), ponta(f[1], `teste.fios[${i}]`)]; });
      if (!fios.length) erro('teste.fios', 'faltam os fios.');
      const mede = lista(t.mede, 'teste.mede', 60).map((o, i) => {
        const onde = `teste.mede[${i}]`; chaves(o, onde, ['em', 'pino', 'valor', 'tolerancia', 'serial']);
        const em = numero(o.em, `${onde}.em`, 0.01, 1e-6, 5);
        if (o.serial !== undefined) return { em, serial: texto(o.serial, `${onde}.serial`, 100) };
        if (o.valor === undefined) erro(onde, 'falta "valor", a tensão esperada em volts, ou "serial".');
        return { em, pino: ponta(o.pino, `${onde}.pino`), valor: numero(o.valor, `${onde}.valor`, 0), tolerancia: numero(o.tolerancia, `${onde}.tolerancia`, 0.1, 0) };
      });
      if (!mede.length) erro('teste.mede', 'falta pelo menos uma medida esperada.');
      const muda = lista(t.muda, 'teste.muda', 60).map((o, i) => {
        const onde = `teste.muda[${i}]`, peca = String(o.peca ?? ''), campo = String(o.campo ?? ''); chaves(o, onde, ['em', 'peca', 'campo', 'valor']);
        const q = pecas.find((m) => m.id === peca), cs = peca === 'X' ? campos : q ? TIPOS[q.peca].campos : null;
        if (!cs) erro(onde, `não existe a peça "${peca}" no teste.`); else if (campo !== 'on') conferirValores({ [campo]: o.valor }, cs, onde, peca);
        return { em: numero(o.em, `${onde}.em`, 0, 0, 5), peca, campo, valor: o.valor as number | string };
      });
      if (t.codigo !== undefined && !pecas.some((q) => TIPOS[q.peca].placa)) erro('teste.codigo', 'há código, mas nenhum "uno" ou "nano" no teste.');
      if (erros.length === antes) teste = { valores: (t.valores ?? {}) as Teste['valores'], pecas, fios, mede, muda, ...(t.codigo !== undefined && { codigo: texto(t.codigo, 'teste.codigo', 20_000) }) };
    }
  }
  function conferirValores(x: unknown, cs: Campo[], onde: string, dono: string) {
    if (x === undefined) return;
    if (!ehObj(x)) return erro(onde, 'precisa ser um objeto.');
    for (const [k, v] of Object.entries(x)) {
      const c = cs.find((q) => q.id === k);
      if (!c) erro(onde, `${dono} não tem "${k}". Tem: ${cs.map((q) => q.id).join(', ') || 'nenhum campo'}.`);
      else if (c.opcoes) { if (!c.opcoes.some(([o]) => o === v)) erro(onde, `${k} precisa ser uma destas: ${c.opcoes.map(([o]) => o).join(', ')}.`); } else numero(v, `${onde}.${k}`, 0, c.min, c.max);
    }
  }
  if (!internas.length && !saidas.length && !erros.length) erro('', 'O componente não faz nada: falta "interno" (peças por dentro) ou "saidas" (pinos que ele aciona).');
  if (erros.length) throw new ErroComponente(erros);

  // ---- vira uma peça do catálogo
  const json = JSON.stringify(d), chave = `json-${resumo(json)}x`;
  const ambiente = (v: Peca['v'], tensao: (no: string) => number): Ambiente => ({
    v: tensao, campo: (id) => { const x = v[id]; return typeof x === 'number' ? x : numeroDoTexto(textos, String(x)); },
    mem: { ...memIni }, vetor: Object.fromEntries(Object.entries(vetIni).map(([k, t]) => [k, new Float64Array(t)])),
    alto: Object.fromEntries(nomesPinos.map((k) => [k, false])), antes: Object.fromEntries(nomesPinos.map((k) => [k, false])), t: 0, dt: 0, byte: 0, indice: 0,
  });
  const volts = (s: Saida, a: Ambiente) => limite(s.tensao(a), -1e4, 1e4), ohms = (s: Saida, a: Ambiente) => (s.ligada && !s.ligada(a) ? ABERTO : limite(s.r(a), 0.01, ABERTO));
  const valoresDe = (q: Interna, a: Ambiente) => ({ ...Object.fromEntries(TIPOS[q.tipo].campos.map((c) => [c.id, c.padrao])), ...Object.fromEntries(Object.entries(q.valores).map(([k, x]) => {
    if (typeof x === 'string') return [k, x];
    const c = TIPOS[q.tipo].campos.find((m) => m.id === k)!; return [k, limite(x(a), Math.max(c.min ?? -1e12, q.tipo === 'resistor' ? 1e-4 : -1e12), c.max ?? 1e12)];
  })) });
  const vivos = internas.map((q) => Object.values(q.valores).some((x) => typeof x !== 'string' && x.viva));
  const temParteViva = regras.length > 0 || !!i2c || vivos.some(Boolean) || saidas.some((s) => s.tensao.viva || s.r.viva || s.ligada?.viva);

  const tipo: Tipo = {
    nome, grupo: 'Meus componentes', sigla, pinos, campos, caixa: [-larg / 2, -alt / 2, larg, alt],
    desenho: (v, l) => {
      const m = l?.modulo, a = m instanceof Comportamento ? m.a : ambiente(v, () => 0);
      const nomesNoDesenho = pinos.map((k) => {
        const lat = Math.abs(k.x) > larg / 2, s = Math.sign(lat ? k.x : k.y);
        return `<path d="M${k.x} ${k.y}${lat ? `H${(s * larg) / 2}` : `V${(s * alt) / 2}`}"/>` + `<text style="font-size:11px;stroke:none;fill:${tinta}" x="${lat ? s * (larg / 2 - 5) : k.x}" y="${lat ? k.y : s * (alt / 2 - 9)}" text-anchor="${lat ? (s > 0 ? 'end' : 'start') : 'middle'}" dominant-baseline="central">${esc(k.n)}</text>`;
      }).join('');
      return (comCorpo ? `<rect class="fundo" x="${-larg / 2}" y="${-alt / 2}" width="${larg}" height="${alt}" rx="6"${fundo ? ` style="fill:${fundo}"` : ''}/>` : '') + formas.map((f) => f(a)).join('') + nomesNoDesenho;
    },
    elementos: (v, no) => {
      const a = ambiente(v, () => 0);
      return [
        ...saidas.map((s) => ({ t: 'P' as const, a: no(s.de), b: s.ref === undefined ? 0 : no(s.ref), v: volts(s, a), r: ohms(s, a) })),
        ...internas.flatMap((q) => TIPOS[q.tipo].elementos(valoresDe(q, a), (p) => no(q.liga[p] ?? `${internas.indexOf(q)}~${p}`))),
      ];
    },
    rotulo: () => (campos.length || nome.length > 18 ? '' : nome),
    ...(temParteViva && { modulo: (l: Ligacao) => new Comportamento(l, ambiente(l.campos, (k) => l.v(k) - (ref === undefined ? 0 : l.v(ref)))) }),
  };
  // Posição do primeiro elemento de cada resistor interno que muda com o circuito.
  const zero = ambiente(Object.fromEntries(campos.map((c) => [c.id, c.padrao])), () => 0), inicio: number[] = [];
  let k0 = saidas.length;
  for (const q of internas) { inicio.push(k0); k0 += TIPOS[q.tipo].elementos(valoresDe(q, zero), () => 0).length; }

  class Comportamento implements Modulo {
    proximo?: number; i2c?: EscravoI2C; a: Ambiente;
    private l: Ligacao; private t0: number; private pedidos: number[] = []; private cada: number[];
    constructor(l: Ligacao, a: Ambiente) {
      this.l = l; this.a = a; this.cada = regras.map(() => 0);
      // Cada peça acorda 1 µs depois da outra, como em logica.ts.
      this.t0 = this.proximo = (l.ordem + 1) * 1e-6;
      if (i2c) this.i2c = {
        inicio: (end) => { a.indice = 0; return end === i2c!.endereco(a); },
        escrever: (b) => { a.byte = b; this.fazer(i2c!.escreve); a.indice++; return true; },
        ler: () => { const b = i2c!.le(a) & 255; a.indice++; return b; },
      };
    }
    private fazer(rs: Regra[], t = this.a.t) {
      const { a } = this;
      rs.forEach((r, i) => {
        if (r.cada) {
          if (t < this.cada[i] - 1e-9) return;
          this.cada[i] = t + Math.max(5e-6, r.cada(a));
          if (t <= this.t0 + 1e-9) return; // o primeiro disparo vem depois do intervalo
        }
        if (r.quando && !r.quando(a)) return;
        for (const f of r.faz) {
          const x = f.valor(a);
          if (f.nome === 'acorda') { if (x > t && this.pedidos.length < 64) this.pedidos.push(x); } else if (f.indice) { const v = a.vetor[f.nome], k = Math.trunc(f.indice(a)); if (k >= 0 && k < v.length) v[k] = x; } else a.mem[f.nome] = x;
        }
      });
    }
    passo(t: number) {
      if (t < this.t0 - 1e-9) return;
      const { a, l } = this;
      for (const k of nomesPinos) { const v = a.v(k); a.antes[k] = a.alto[k]; a.alto[k] = v >= 3 || (v > 1.5 && a.alto[k]); }
      // Enquanto o circuito se acomoda ao ligar, mudança de nível não conta como borda.
      if (t < (2 * l.total + 5) * 1e-6) Object.assign(a.antes, a.alto);
      a.dt = a.t ? t - a.t : 0; a.t = t;
      this.pedidos = this.pedidos.filter((x) => x > t + 1e-9);
      this.fazer(regras, t);
      saidas.forEach((s, i) => l.aciona(i, { v: volts(s, a), r: ohms(s, a) }));
      internas.forEach((q, i) => { if (vivos[i]) l.aciona(inicio[i], { r: valoresDe(q, a).r as number }); });
      this.proximo = Math.min(...this.pedidos, ...regras.flatMap((r, i) => (r.cada ? [this.cada[i]] : [])));
    }
  }
  TIPOS[chave] ??= tipo;
  const c: Componente = { chave, nome, descricao, json, pinos: nomesPinos, ...(teste && { teste }) };
  COMPONENTES.set(chave, c);
  return c;
}
const limite = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Os que já foram lidos nesta sessão, da biblioteca ou de um projeto. */
export const COMPONENTES = new Map<string, Componente>();

/** Mesmo texto, mesma chave: projeto antigo segue com a versão com que foi feito. */
function resumo(s: string): string {
  let a = 0x811c9dc5, b = 0x9e3779b9;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 0x85ebca6b) ^ (b >>> 13); }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
/** Definições das peças em JSON que o projeto usa, para irem junto no arquivo. */
export const usados = (pecas: Peca[]): unknown[] => [...new Set(pecas.map((q) => q.tipo))].flatMap((t) => { const c = COMPONENTES.get(t); return c ? [JSON.parse(c.json)] : []; });
