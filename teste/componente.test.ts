import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Analise } from '../src/analise.ts';
import { ErroComponente, extrair, lerComponente, COMPONENTES } from '../src/componente.ts';
import { ACS712, PRONTOS } from '../src/componentesProntos.ts';
import { compilar, ErroExpressao, type Ambiente, type Nomes } from '../src/expressao.ts';
import { pedido } from '../src/pedido.ts';
import { TIPOS } from '../src/pecas.ts';
import { escreverProjeto, lerProjeto } from '../src/projeto.ts';
import { Simulacao } from '../src/simulacao.ts';
import { projetoDeTeste, testar } from '../src/testeComponente.ts';
import { hexDe, montar, perto } from './util.ts';

const nomes: Nomes = { nos: ['A', 'IP+', "CL'", 'meio'], pinos: ['A', "CL'"], campos: ['temp', 'modo'], memoria: ['q'], vetores: ['ram'], textos: ['frio', 'quente'] };
const amb = (): Ambiente => ({ v: (k) => ({ A: 2.5, 'IP+': 1, "CL'": 5 })[k] ?? 0, campo: (k) => (k === 'temp' ? 25 : 1e12 + 1), mem: { q: 6 }, vetor: { ram: Float64Array.of(1, 2, 3) }, alto: { A: true, "CL'": false }, antes: { A: false, "CL'": true }, t: 0.5, dt: 1e-6, byte: 0, indice: 0 });
const vale = (s: string) => compilar(s, nomes)(amb());

test('expressões: precedência igual à do JavaScript, sem executar nada', () => {
  // Contas sem nomes, sorteadas, comparadas com o próprio JavaScript.
  let x = 7; const sorteia = (n: number) => (x = (x * 16807) % 2147483647) % n, num = () => String(sorteia(9) + 1), op = () => ['+', '-', '*', '/', '%', '<', '<=', '==', '!=', '&&', '||', '&', '|', '<<', '>>'][sorteia(15)];
  const gera = (f: number): string => (f > 3 || !sorteia(3) ? num() : sorteia(6) === 0 ? `(${gera(f + 1)} ? ${gera(f + 1)} : ${gera(f + 1)})` : sorteia(4) === 0 ? `-(${gera(f + 1)})` : sorteia(3) ? `${gera(f + 1)} ${op()} ${gera(f + 1)}` : `(${gera(f + 1)}) ${op()} !${num()}`);
  // Aqui && e || dão 0 ou 1; no JavaScript devolvem o operando.
  for (let i = 0; i < 3000; i++) { const s = gera(0); if (/&&|\|\|/.test(s)) continue; const js = Number(new Function(`return (${s})`)()); perto(vale(s), Number.isFinite(js) ? js : 0, 1e-9 * Math.max(1, Math.abs(js) || 0)); }
  for (const [s, v] of [['2 + 3 * 4', 14], ['-2 ** 2', -4], ['2 ** 3 ** 2', 512], ['1 || 0 && 0', 1], ['5 && 3', 1], ['V(A) * 2', 5], ['V(IP+) + V("A")', 3.5], ["desce(CL') + sobe(A) * 10", 11], ['temp > 20 ? 1 : 2', 1], ['modo == "quente"', 1], ['modo == "frio"', 0], ['ram[1] + ram[9]', 2], ['q % 4', 2], ['se(q == 6, 1, 0)', 1], ['limita(9, 0, 5)', 5], ['bit(6, 1)', 1], ['sqrt(16) + floor(2.7)', 6], ['0x1F', 31], ['1/0', 0], ['min(3, 1, 2)', 1], ['1e3', 1000], ['!alto(A)', 0], ['t * 2', 1]] as [string, number][]) assert.equal(vale(s), v, s);
});

test('expressões: recusa o que não conhece e explica', () => {
  for (const [s, r] of [['constructor', /Não conheço/], ['this', /Não conheço/], ['a.b', /Não conheço/], ['q.x', /Não esperava/], ['alert(1)', /Não conheço/], ['q = 3', /==/], ['2 ^ 3', /\*\*/], ['A + 1', /V\(A\)/], ['V(B)', /Existem: A/], ['4k7', /4\.7e3/], ['(1 + 2', /Faltou|Esperava/], ['', /falta/], ['1 +', /terminou/], ['modo == "morno"', /Opções: frio, quente/], ['limita(1, 2)', /3 valores/], ['byte', /i2c/], ['ram', /\[/], ['('.repeat(200) + '1', /demais/], ['-'.repeat(500) + '1', /demais/], ['`x`', /Não esperava/]] as [string, RegExp][]) assert.throws(() => compilar(s, nomes), (e: Error) => e instanceof ErroExpressao && r.test(e.message), s);
});

const errosDe = (m: (c: any) => void) => { const c = structuredClone(ACS712) as any; m(c); try { lerComponente(c); } catch (e) { assert.ok(e instanceof ErroComponente, String(e)); return e.erros.join('\n'); } return ''; };
test('componente: erros dizem onde e como consertar, todos de uma vez', () => {
  assert.equal(errosDe(() => {}), '');
  const casos: [(c: any) => void, RegExp][] = [
    [(c) => { delete c.pinos; }, /pinos/], [(c) => { c.pinos[0].lado = 'left'; }, /pinos\[0\].*esquerda, direita/], [(c) => { c.pinos[1].nome = 'IP+'; }, /duas vezes/], [(c) => { c.regra = []; }, /não conheço "regra"/],
    [(c) => { c.saidas[0].tensao = 'V(VDD)'; }, /saidas\[0\]\.tensao: V\(VDD\)/], [(c) => { c.saidas[0].nivel = 1; }, /um dos dois/], [(c) => { c.interno[0].peca = 'uno'; }, /interno\[0\]\.peca/], [(c) => { delete c.interno[0].liga.b; }, /falta ligar o pino "b"/], [(c) => { c.interno[0].valores = { ohms: 1 }; }, /não tem "ohms"\. Tem: r/],
    [(c) => { c.regras = [{ faz: { x: 1 } }]; }, /"x" não está em "memoria"/], [(c) => { c.campos = [{ id: 'se', rotulo: 'a', padrao: 1 }]; }, /campos\[0\]/], [(c) => { c.campos = [{ id: 'a', rotulo: 'a', padrao: 9, min: 0, max: 5 }]; }, /entre 0 e 5/],
    [(c) => { c.desenho[0].cor = 'url(http://x)'; }, /cor/], [(c) => { c.desenho[0].forma = 'imagem'; }, /retangulo, circulo/], [(c) => { c.i2c = { endereco: 72 }; }, /SDA e SCL/], [(c) => { c.teste.fios[0][1] = 'X.VDD'; }, /teste\.fios\[0\].*IP\+/], [(c) => { c.teste.pecas[0].peca = 'bateria'; }, /não existe a peça "bateria"/], [(c) => { c.teste.mede = []; }, /pelo menos uma medida/],
    [(c) => { c.interno = [{ peca: 'capacitor', liga: { a: 'VCC', b: 'GND' }, valores: { c: 'V(VCC)' } }]; }, /só o valor do resistor/], [(c) => { c.interno = []; c.saidas = []; }, /não faz nada/],
  ];
  for (const [m, r] of casos) assert.match(errosDe(m), r);
  const varios = errosDe((c) => { c.pinos[0].lado = 'x'; c.desenho[0].cor = 'z'; c.versao = 2; }); assert.ok(varios.split('\n').length >= 3, varios);
  assert.match((() => { try { extrair('claro! {"a": 1,}'); } catch (e) { return (e as Error).message; } return ''; })(), /malformado/); assert.throws(() => extrair('oi'), /Não encontrei/);
  assert.deepEqual(extrair('Aqui está:\n```json\n{"a": 1}\n```\nEspero ter ajudado.'), { a: 1 });
  for (const lixo of [null, 3, [], '{}', { pinos: 5, campos: 'x', saidas: [null], teste: [] }, { nome: {}, pinos: [{ nome: {} }], desenho: [{ forma: 'texto', texto: '{' }], regras: [[]], memoria: { __proto__: 1 } }]) assert.throws(() => lerComponente(lixo), ErroComponente);
});

test('desenho do componente não deixa passar marcação', () => {
  const c = structuredClone(ACS712) as any; c.nome = '<img src=x onerror=alert(1)>'; c.desenho[1].texto = '</text><script>"&'; c.pinos[0].nome = 'IP+';
  const s = TIPOS[lerComponente(c).chave].desenho({}); assert.doesNotMatch(s, /<script|<img|<\/text><s/); assert.match(s, /&#60;script&#62;/);
});

test('componentes prontos passam no próprio teste', async () => {
  for (const p of PRONTOS) { const r = await testar(lerComponente(p), hexDe); assert.ok(r.length); assert.deepEqual(r.filter((x) => !x.ok), [], p.nome); }
  const ruim = structuredClone(ACS712) as any; ruim.teste.mede[0].valor = 4; const r = await testar(lerComponente(ruim), hexDe); assert.deepEqual(r.map((x) => x.ok), [false, true]); assert.match(r[0].texto, /2,87 V/);
});

test('o projeto leva o componente junto e abre num aparelho que não o tem', () => {
  const c = lerComponente(ACS712), { projeto } = projetoDeTeste(c), txt = escreverProjeto(projeto);
  delete TIPOS[c.chave]; COMPONENTES.delete(c.chave);
  const p = lerProjeto(txt); assert.equal(p.pecas[0].tipo, c.chave); const s = new Simulacao(p); s.rodar(1e-3); perto(s.tensao(p.pecas[0].id, 'OUT') - s.tensao(p.pecas[0].id, 'GND'), 2.87, 0.005);
  delete TIPOS[c.chave]; assert.throws(() => lerProjeto(txt.replace('"componentes"', '"outros"')), /desconhecida/);
  assert.equal(JSON.parse(escreverProjeto(montar([['resistor']], []))).componentes, undefined);
});

test('peças por dentro entram na análise; tempo exato com acorda e a_cada', () => {
  // Filtro RC fechado numa caixa: corte em 1/(2πRC), com o valor vindo de um campo.
  const rc = lerComponente({ formato: 'simulador-componente', versao: 1, nome: 'RC', pinos: [{ nome: 'E', lado: 'esquerda' }, { nome: 'S', lado: 'direita' }, { nome: 'GND', lado: 'baixo' }], campos: [{ id: 'fc', rotulo: 'Corte', unidade: 'Hz', padrao: 1000, min: 1 }],
    interno: [{ peca: 'resistor', liga: { a: 'E', b: 'S' }, valores: { r: 1000 } }, { peca: 'capacitor', liga: { a: 'S', b: 'GND' }, valores: { c: '1 / (2 * pi * 1000 * fc)' } }] });
  assert.equal(TIPOS[rc.chave].modulo, undefined);
  const p = montar([['gerador'], [rc.chave, { fc: 500 }], ['canal']], [`gerador1.+ ${rc.chave}1.E`, `gerador1.− ${rc.chave}1.GND`, `canal1.+ ${rc.chave}1.S`, 'canal1.− gerador1.−']), a = new Analise(p), H = a.ganho(a.ramos.findIndex((e) => e.peca === 'gerador1'), ...a.porta(p.pecas[2]))(500);
  perto(Math.hypot(H.re, H.im), Math.SQRT1_2, 1e-6);
  // Pulso de 123,4 µs, 200 µs depois da subida; e uma onda de 1 kHz por a_cada.
  const m = lerComponente({ formato: 'simulador-componente', versao: 1, nome: 'Pulso', pinos: [{ nome: 'T', lado: 'esquerda' }, { nome: 'P', lado: 'direita' }, { nome: 'Q', lado: 'direita' }], memoria: { ini: 1e9, fim: 1e9, q: 0 },
    regras: [{ quando: 'sobe(T)', faz: { ini: 't + 200e-6', fim: 'ini + 123.4e-6', acorda: 'ini' } }, { quando: 't >= ini && t < fim', faz: { acorda: 'fim' } }, { a_cada: '0.0005', faz: { q: '1 - q' } }], saidas: [{ pino: 'P', nivel: 't >= ini && t < fim' }, { pino: 'Q', nivel: 'q' }] });
  const s = new Simulacao(montar([['gerador', { onda: 'quadrada', amp: 2.5, dc: 2.5, f: 100, fase: 180 }], [m.chave]], [`gerador1.+ ${m.chave}1.T`])); const bordas: number[] = [], q: number[] = []; let ant = 0, aq = 0;
  while (s.circ.t < 0.012) { s.rodar(s.circ.t + 1e-6); const v = +(s.tensao(`${m.chave}1`, 'P') > 2.5), w = +(s.tensao(`${m.chave}1`, 'Q') > 2.5); if (v !== ant) bordas.push(s.circ.t); if (w !== aq) q.push(s.circ.t); ant = v; aq = w; }
  perto(bordas[0], 0.0052, 3e-6); perto(bordas[1] - bordas[0], 123.4e-6, 2e-6); perto(q[1] - q[0], 5e-4, 2e-6); assert.ok(q.length >= 22, String(q.length));
});

test('o pedido para o chat traz exemplos que o próprio app aceita', () => {
  const s = pedido('sensor BH1750'), exs = [...s.matchAll(/^\{.*\}$/gm)].map((m) => JSON.parse(m[0])); assert.equal(exs.length, 2); exs.forEach((e) => lerComponente(e));
  assert.match(s, /sensor BH1750/); assert.doesNotMatch(s, /undefined|\[object/); assert.ok(s.length < 14_000, String(s.length));
});
