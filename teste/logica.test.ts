import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cobre, lerFuncao, mapa, minimizar, produtos, somas } from '../src/booleana.ts';
import { TIPOS } from '../src/pecas.ts';
import { Simulacao } from '../src/simulacao.ts';
import { tabelaDoCircuito } from '../src/tabela.ts';
import { EXEMPLOS } from '../src/exemplos.ts';
import { hexDe, montar } from './util.ts';

/** Um integrado com uma entrada 0/1 em cada pino; devolve como mudar entradas e ler saídas. */
function bancada(tipo: string, v: Record<string, number | string> = {}) {
  const saidas = TIPOS[tipo].pinos.filter((p) => p.x > 0).map((p) => p.n), entradas = TIPOS[tipo].pinos.map((p) => p.n).filter((n) => !saidas.includes(n));
  const p = montar([[tipo, v], ...entradas.map((): [string] => ['nivel'])], entradas.map((n, i) => `${tipo}1.${n} nivel${i + 1}.Y`)), s = new Simulacao(p);
  const por = (m: Record<string, number>) => {
    for (const [k, on] of Object.entries(m)) { const q = p.pecas[1 + entradas.indexOf(k)]; if (!q || !entradas.includes(k)) throw new Error(k); q.v.on = on; s.atualizar(q.id); }
    s.rodar(s.circ.t + 20e-6);
  };
  const ler = (...ns: string[]) => ns.map((n) => Number(s.tensao(`${tipo}1`, n) > 2.5));
  return { por, ler, saidas, pulso: (n = 'CLK') => { por({ [n]: 1 }); por({ [n]: 0 }); } };
}
const n = (b: number[]) => b.reduce((x, k, i) => x + k * 2 ** i, 0), bin = (ps: string[], x: number) => Object.fromEntries(ps.map((p, i) => [p, (x >> i) & 1]));

test('portas: tabela-verdade tirada do circuito', () => {
  const certo: Record<string, number[]> = { e: [0, 0, 0, 1], ou: [0, 1, 1, 1], ne: [1, 1, 1, 0], nou: [1, 0, 0, 0], xou: [0, 1, 1, 0], nxou: [1, 0, 0, 1] };
  for (const [t, saida] of Object.entries(certo)) {
    const r = tabelaDoCircuito(montar([[t], ['nivel'], ['nivel'], ['indicador']], [`nivel1.Y ${t}1.A`, `nivel2.Y ${t}1.B`, `${t}1.Y indicador1.A`]));
    assert.deepEqual(r, { vars: ['A', 'B'], saidas: [{ nome: 'Y1', saida }] }, t);
  }
  assert.deepEqual(tabelaDoCircuito(montar([['nao'], ['nivel'], ['indicador']], ['nivel1.Y nao1.A', 'nao1.Y indicador1.A'])).saidas[0].saida, [1, 0]);
});

test('circuito com memória ou que oscila não vira tabela-verdade', () => {
  const latch = montar([['nou'], ['nou'], ['nivel'], ['nivel'], ['indicador']], ['nivel1.Y nou1.A', 'nivel2.Y nou2.B', 'nou1.Y nou2.A', 'nou2.Y nou1.B', 'nou1.Y indicador1.A']);
  assert.throws(() => tabelaDoCircuito(latch), /memória/);
  assert.throws(() => tabelaDoCircuito(montar([['ffd'], ['nivel'], ['indicador']], ['nivel1.Y ffd1.D', 'ffd1.Q indicador1.A'])), /antes/);
  assert.throws(() => tabelaDoCircuito(montar([['ne'], ['nivel'], ['indicador']], ['nivel1.Y ne1.A', 'ne1.Y ne1.B', 'ne1.Y indicador1.A'])), /oscila|entre/);
});

test('flip-flops: tabelas características, borda e controles', () => {
  for (const [borda, ativa] of [['sobe', 1], ['desce', 0]] as const) {
    const casos: [string, string[], (q: number, e: number[]) => number][] = [['ffd', ['D'], (_, [d]) => d], ['fft', ['T'], (q, [t]) => q ^ t], ['ffjk', ['J', 'K'], (q, [j, k]) => (j ? (k ? 1 - q : 1) : k ? 0 : q)]];
    for (const [tipo, dados, f] of casos) {
      const b = bancada(tipo, { borda });
      for (const q0 of [0, 1]) for (let e = 0; e < 2 ** dados.length; e++) {
        b.por({ "PR'": 1 - q0, "CL'": q0, CLK: 1 - ativa });
        b.por({ "PR'": 1, "CL'": 1, ...bin(dados, e) });
        assert.deepEqual(b.ler('Q', "Q'"), [q0, 1 - q0], 'antes da borda mantém');
        b.por({ CLK: ativa });
        const q = f(q0, dados.map((_, i) => (e >> i) & 1));
        assert.deepEqual(b.ler('Q', "Q'"), [q, 1 - q], `${tipo} ${borda} q=${q0} e=${e}`);
        b.por({ CLK: 1 - ativa });
        assert.deepEqual(b.ler('Q'), [q], 'a outra borda não muda nada');
      }
    }
  }
});

test('74161 e 74163: conta, carrega, segura, vai-um e limpa', () => {
  for (const clr of ['161', '163']) {
    const b = bancada('ci74161', { clr }), Q = ['QA', 'QB', 'QC', 'QD'];
    b.por({ "CLR'": 0 }); b.pulso();
    b.por({ "CLR'": 1, "LD'": 1, ENP: 1, ENT: 1 });
    for (let k = 0; k < 18; k++) { assert.equal(n(b.ler(...Q)), k % 16); assert.deepEqual(b.ler('RCO'), [Number(k % 16 === 15)]); b.pulso(); }
    b.por({ "LD'": 0, ...bin(['A', 'B', 'C', 'D'], 11) });
    assert.equal(n(b.ler(...Q)), 2, 'a carga espera a borda');
    b.pulso(); assert.equal(n(b.ler(...Q)), 11);
    b.por({ "LD'": 1, ENP: 0 }); b.pulso(); assert.equal(n(b.ler(...Q)), 11);
    b.por({ "CLR'": 0 }); assert.equal(n(b.ler(...Q)), clr === '161' ? 0 : 11);
    b.pulso(); assert.equal(n(b.ler(...Q)), 0);
  }
});

test('somador, decodificador, multiplexador e 7 segmentos contra a conta', () => {
  const s = bancada('ci74283');
  for (let a = 0; a < 16; a += 3) for (let k = 0; k < 16; k += 5) for (const c of [0, 1]) { s.por({ ...bin(['A1', 'A2', 'A3', 'A4'], a), ...bin(['B1', 'B2', 'B3', 'B4'], k), C0: c }); assert.equal(n(s.ler(...s.saidas)), a + k + c); }
  const d = bancada('ci74138'), m = bancada('ci74151');
  d.por({ G1: 1 }); m.por(bin(['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7'], 0b10110010));
  for (let k = 0; k < 8; k++) {
    d.por(bin(['A', 'B', 'C'], k)); assert.equal(n(d.ler(...d.saidas)), 255 - 2 ** k);
    m.por(bin(['A', 'B', 'C'], k)); assert.deepEqual(m.ler('Y', "Y'"), [(0b10110010 >> k) & 1, 1 - ((0b10110010 >> k) & 1)]);
  }
  d.por({ G1: 0 }); assert.equal(n(d.ler(...d.saidas)), 255);
  const seg = bancada('ci4511'); seg.por({ "LT'": 1, "BL'": 1 });
  // Folha de dados do CD4511: o 6 sem o traço de cima e o 9 sem o de baixo; acima de 9, apagado.
  const tab = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'cdefg', 'abc', 'abcdefg', 'abcfg', ''];
  tab.forEach((t, k) => { seg.por(bin(['A', 'B', 'C', 'D'], k)); assert.equal([...'abcdefg'].filter((x) => seg.ler(x)[0]).join(''), t, String(k)); });
  seg.por(bin(['A', 'B', 'C', 'D'], 5)); seg.por({ LE: 1 }); seg.por(bin(['A', 'B', 'C', 'D'], 1)); assert.deepEqual(seg.ler('b', 'g'), [0, 1], 'LE segura o 5');
});

test('74595: desloca 8 bits, mais alto primeiro, e só mostra no RCLK', () => {
  const b = bancada('ci74595'); b.por({ "SRCLR'": 1 });
  for (let k = 7; k >= 0; k--) { b.por({ SER: (0xa6 >> k) & 1 }); b.pulso('SRCLK'); }
  const Q = b.saidas.slice(0, 8);
  assert.equal(n(b.ler(...Q)), 0); b.pulso('RCLK'); assert.equal(n(b.ler(...Q)), 0xa6); assert.deepEqual(b.ler("QH'"), [1]);
});

test('contador síncrono de 4 bits com JK e portas segue a tabela de estados', () => {
  // J = K: 1, Q0, Q0·Q1, Q0·Q1·Q2, da excitação do JK.
  const p = montar([['relogio', { f: 1000 }], ['nivel', { on: 1 }], ...Array.from({ length: 4 }, (): [string] => ['ffjk']), ['e'], ['e'], ['canal', {}]],
    [1, 2, 3, 4].map((k) => `relogio1.CLK ffjk${k}.CLK`).concat(...[['nivel1.Y', 1], ['ffjk1.Q', 2], ['e1.Y', 3], ['e2.Y', 4]].map(([de, k]) => [`${de} ffjk${k}.J`, `${de} ffjk${k}.K`]), ['ffjk1.Q e1.A', 'ffjk2.Q e1.B', 'e1.Y e2.A', 'ffjk3.Q e2.B', 'ffjk4.Q canal1.+']));
  const s = new Simulacao(p), q = () => n([1, 2, 3, 4].map((k) => Number(s.tensao(`ffjk${k}`, 'Q') > 2.5)));
  // O relógio sobe no meio de cada período: 0,5 ms, 1,5 ms…
  for (let k = 0; k < 40; k++) { s.rodar(k * 1e-3 + 0.25e-3); assert.equal(q(), k % 16); s.rodar(k * 1e-3 + 0.51e-3); assert.equal(q(), (k + 1) % 16, 'todos os bits mudam juntos'); }
});

test('contador assíncrono propaga: o bit 3 muda depois do bit 0', () => {
  const p = montar([['nivel'], ['nivel', { on: 1 }], ...Array.from({ length: 4 }, (): [string, Record<string, string>] => ['fft', { borda: 'desce' }])],
    ['nivel1.Y fft1.CLK', ...[1, 2, 3].map((k) => `fft${k}.Q fft${k + 1}.CLK`), ...[1, 2, 3, 4].map((k) => `nivel2.Y fft${k}.T`)]);
  const s = new Simulacao(p), q = () => n([1, 2, 3, 4].map((k) => Number(s.tensao(`fft${k}`, 'Q') > 2.5)));
  const nivel = (on: number) => { p.pecas[0].v.on = on; s.atualizar('nivel1'); };
  for (let k = 0; k < 15; k++) { for (const on of [1, 0]) { nivel(on); s.rodar(s.circ.t + 50e-6); } }
  assert.equal(q(), 15); nivel(1); s.rodar(s.circ.t + 50e-6); nivel(0);
  const vistos = new Set<number>(); for (let k = 0; k < 20; k++) { s.rodar(s.circ.t + 1e-6); vistos.add(q()); }
  assert.deepEqual([...vistos], [15, 14, 12, 8, 0].filter((x) => vistos.has(x)), 'passa pelos estados falsos na ordem'); assert.ok(vistos.has(12) && vistos.has(8)); assert.equal(q(), 0);
});

test('expressões e mintermos', () => {
  const v = (t: string) => lerFuncao(t).saida.join('');
  assert.equal(v("A'B + C"), v('Y = !A & B | C')); assert.equal(v("A'B+C"), '01110101');
  assert.equal(v('A ⊕ B'), '0110'); assert.equal(v("(A+B)'"), '1000'); assert.equal(v('A^B C'), v("A(BC)' + A'BC")); assert.equal(v('~~A'), '01');
  assert.deepEqual(lerFuncao('m(1,3) + d(0)'), { vars: ['A', 'B'], saida: [2, 1, 0, 1] }); assert.equal(lerFuncao('Σm(9)').vars.length, 4);
  for (const t of ['', 'A +', '(A', 'A)', 'm(64)', 'm(1) d(1)', 'ABCDEFG', '1']) assert.throws(() => lerFuncao(t), t);
});

test('simplificação: as 256 funções de 3 variáveis contra força bruta, e as de 4 e 6 pela tabela', () => {
  const custo = (n: number, ts: { mascara: number }[]) => ts.reduce((s, t) => s + 100 + n - t.mascara.toString(2).replace(/0/g, '').length, 0);
  // Força bruta: menor custo de cobrir cada função, somando termo a termo a partir da função zero.
  const termos: { f: number; c: number }[] = [];
  for (let mascara = 0; mascara < 8; mascara++) for (let valor = 0; valor < 8; valor++) if (!(valor & mascara)) termos.push({ f: [0, 1, 2, 3, 4, 5, 6, 7].reduce((s, m) => s | (cobre({ valor, mascara }, m) ? 1 << m : 0), 0), c: custo(3, [{ mascara }]) });
  const melhor = Array(256).fill(Infinity); melhor[0] = 0;
  for (let volta = 0; volta < 5; volta++) for (let f = 0; f < 256; f++) for (const t of termos) melhor[f | t.f] = Math.min(melhor[f | t.f], melhor[f] + t.c);
  for (let f = 0; f < 256; f++) assert.equal(custo(3, minimizar(3, [...Array(8)].map((_, m) => (f >> m) & 1))), melhor[f], String(f));
  let x = 7; const sorteio = (k: number) => (x = (x * 48271) % 2147483647) % k;
  for (const n of [4, 5, 6]) for (let r = 0; r < 60; r++) {
    const s = Array.from({ length: 2 ** n }, () => sorteio(5) % 3), um = minimizar(n, s), zero = minimizar(n, s, 0), vars = [...'ABCDEF'].slice(0, n);
    s.forEach((v, m) => { if (v !== 2) { assert.equal(Number(um.some((t) => cobre(t, m))), v); assert.equal(Number(zero.some((t) => cobre(t, m))), 1 - v); } });
    // O texto mostrado tem de valer a mesma coisa.
    for (const t of [produtos(vars, um), somas(vars, zero)]) { const f = lerFuncao(`${t} + 0${vars.join('')}`); s.forEach((v, m) => { if (v !== 2) assert.equal(f.saida[m], v, t); }); }
  }
  assert.equal(produtos(['A', 'B'], minimizar(2, [1, 1, 1, 1])), '1'); assert.equal(somas(['A', 'B'], minimizar(2, [0, 0, 0, 0], 0)), '0');
  // Exemplo clássico com os quatro cantos: m(0,2,8,10) = B'D'.
  assert.equal(produtos(['A', 'B', 'C', 'D'], minimizar(4, lerFuncao('m(0,2,8,10)').saida)), "B'D'");
});

test('mapa: casas vizinhas diferem em uma variável, inclusive na volta', () => {
  for (const k of [2, 3, 4]) { const { lin, col, casa } = mapa(k), um = (a: number, b: number) => assert.ok([1, 2, 4, 8].includes(a ^ b));
    lin.forEach((_, i) => col.forEach((_, j) => { um(casa(i, j), casa(i, (j + 1) % col.length)); um(casa(i, j), casa((i + 1) % lin.length, j)); })); }
});

const exemplo = (nome: string) => EXEMPLOS.map((e) => e.projeto()).find((p) => p.nome === nome)!;
test('exemplos: somador completo, contador síncrono e contador de 0 a 9 no display', () => {
  const t = tabelaDoCircuito(exemplo('Somador completo com portas'));
  for (let l = 0; l < 8; l++) assert.equal(t.saidas[0].saida[l] + 2 * t.saidas[1].saida[l], (l & 1) + ((l >> 1) & 1) + (l >> 2), String(l));
  assert.equal(produtos(t.vars, minimizar(3, t.saidas[1].saida)).split(' + ').sort().join(), 'AB,AC,BC');
  const c = new Simulacao(exemplo('Contador síncrono de 4 bits'));
  for (let k = 0; k < 20; k++) { c.rodar(k * 0.1 + 0.02); assert.equal(n([1, 2, 3, 4].map((i) => Number(c.tensao(`sonda${i}`, 'A') > 2.5))), k % 16); }
  const d = new Simulacao(exemplo('Contador de 0 a 9')), aceso = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'cdefg', 'abc', 'abcdefg', 'abcfg'];
  for (let k = 0; k < 13; k++) { d.rodar(k * 0.5 + 0.1); d.medir(); d.rodar(k * 0.5 + 0.2); d.medir(); assert.equal([...'abcdefg'].filter((_, i) => d.correntes('display71')[2 * i] > 1e-3).join(''), aceso[k % 10]); }
  assert.deepEqual([...d.avisos], []);
});

test('Arduino manda um byte ao 74595 com shiftOut', async () => {
  const hex = await hexDe('void setup() { for (int p = 2; p < 5; p++) pinMode(p, OUTPUT); shiftOut(2, 3, MSBFIRST, 0xA6); digitalWrite(4, HIGH); }\nvoid loop() {}');
  const s = new Simulacao(montar([['uno'], ['ci74595']], ['uno1.2 ci745951.SER', 'uno1.3 ci745951.SRCLK', 'uno1.4 ci745951.RCLK']), hex);
  s.rodar(0.01); assert.equal(n([...'ABCDEFGH'].map((k) => Number(s.tensao('ci745951', `Q${k}`) > 2.5))), 0xa6);
});
