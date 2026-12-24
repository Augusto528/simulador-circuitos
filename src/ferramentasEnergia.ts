// Calculadoras de máquinas e de sistemas de potência.
import { cx, grau, modulo, polar, sobre, soma, vezes, type Cx } from './complexo.ts';
import type { Ferramenta, Grafico, Valores } from './ferramentas.ts';
import { regime, type Dados } from './maquina.ts';
import { dadosInducao, TIPOS, type Campo } from './pecas.ts';
import { falta, fluxoCA, fluxoCC, inversa, paraFases, paraSequencias, ybarra, type Barra, type Ramal, type TipoFalta } from './rede.ts';
import { mostrarValor } from './valor.ts';

const PI = Math.PI, R3 = Math.sqrt(3), n = (x: number | string) => Number(x), conj = (a: Cx) => cx(a.re, -a.im);
/** Erro que a tela mostra no lugar do resultado. */
export class ErroFerramenta extends Error {}
export const dec = (x: number, d = 4) => (Math.abs(x) < 0.5 * 10 ** -d ? 0 : x).toFixed(d).replace('.', ',').replace('-', '−');
const fasor = (v: Cx, d = 4) => (modulo(v) < 0.5 * 10 ** -d ? '0' : `${dec(modulo(v), d)} ∠ ${dec(grau(v), 2)}°`);
const ret = (v: Cx, d = 4) => `${dec(v.re, d)} ${v.im < 0 ? '−' : '+'} j${dec(Math.abs(v.im), d)}`;
export const curva = (f: (x: number) => number, a: number, b: number, k = 240): [number, number][] => Array.from({ length: k + 1 }, (_, i) => { const x = a + ((b - a) * i) / k; return [x, f(x)]; });

// ---- rede
const BARRAS: Campo[] = [
  { id: 'tipo', rotulo: 'Tipo', padrao: 'PQ', opcoes: [['ref', 'Referência'], ['PV', 'Gerador (PV)'], ['PQ', 'Carga (PQ)']] }, { id: 'v', rotulo: 'V (pu)', padrao: 1 },
  { id: 'pg', rotulo: 'P gerada (MW)', padrao: 0 }, { id: 'pd', rotulo: 'P carga (MW)', padrao: 0 }, { id: 'qd', rotulo: 'Q carga (Mvar)', padrao: 0 }, { id: 'qc', rotulo: 'Capacitor (Mvar)', padrao: 0 },
  { id: 'xg', rotulo: 'X do gerador (pu)', padrao: 0 }, { id: 'xg0', rotulo: 'X0 do gerador (pu)', padrao: 0 },
];
const LINHAS: Campo[] = [
  { id: 'de', rotulo: 'De', padrao: 1 }, { id: 'para', rotulo: 'Para', padrao: 2 }, { id: 'r', rotulo: 'R (pu)', padrao: 0 }, { id: 'x', rotulo: 'X (pu)', padrao: 0.1 }, { id: 'b', rotulo: 'B total (pu)', padrao: 0 }, { id: 'tap', rotulo: 'Tap', padrao: 1 },
  { id: 'x0', rotulo: 'X0 (pu)', padrao: 0.3 }, { id: 'zero', rotulo: 'Sequência zero', padrao: 'serie', opcoes: [['serie', 'Passa'], ['aberta', 'Aberta'], ['de', 'Terra no lado De'], ['para', 'Terra no lado Para']] },
];
const FALTAS: [TipoFalta, string][] = [['3F', 'Trifásica'], ['FT', 'Fase A e terra'], ['FF', 'Entre as fases B e C'], ['FFT', 'Fases B, C e terra']];

/** Diagrama com as barras em volta de uma elipse, a tensão em cada uma e o fluxo no meio de cada linha. */
function unifilar(bs: Barra[], rs: Ramal[], texto: string[], meio: { t: string; ida: boolean }[]) {
  const N = bs.length, W = 640, H = 90 + 60 * Math.min(6, Math.ceil(N / 2)) + 60, p = bs.map((_, i) => { const a = -PI / 2 - PI / N + (2 * PI * i) / N; return [W / 2 + (W / 2 - 90) * Math.cos(a), H / 2 + (H / 2 - 50) * Math.sin(a)]; });
  const linhas = rs.map((r, i) => {
    const [a, b] = [p[r.de], p[r.para]], m = meio[i], [x, y] = [(2 * a[0] + b[0]) / 3, (2 * a[1] + b[1]) / 3], g = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / PI + (m.ida ? 0 : 180);
    return `<path d="M${a.join(' ')}L${b.join(' ')}" class="ramal"/><path d="M-7-7L7 0L-7 7Z" transform="translate(${x} ${y})rotate(${g})" class="seta"/><text x="${x}" y="${y - 12}">${m.t}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" class="unifilar">${linhas.join('')}${p.map(([x, y], i) => `<path d="M${x - 26} ${y}h52" class="barra"/><text class="nome" x="${x}" y="${y + (y < H / 2 ? -26 : 24)}">${i + 1}${bs[i].tipo === 'ref' ? ' (ref)' : bs[i].tipo === 'PV' ? ' (ger)' : ''}</text><text x="${x}" y="${y + (y < H / 2 ? -9 : 41)}">${texto[i]}</text>`).join('')}</svg>`;
}
export function lerRede(t: Record<string, Valores[]>, base: number): [Barra[], Ramal[]] {
  return [t.barras.map((b) => ({ tipo: b.tipo as Barra['tipo'], v: n(b.v), pg: n(b.pg) / base, qg: 0, pd: n(b.pd) / base, qd: n(b.qd) / base, b: n(b.qc) / base, xg: n(b.xg), xg0: n(b.xg0) })),
    t.linhas.map((r) => ({ de: n(r.de) - 1, para: n(r.para) - 1, r: n(r.r), x: n(r.x), b: n(r.b), tap: n(r.tap), x0: n(r.x0), zero: r.zero as Ramal['zero'] }))];
}
const matriz = (titulo: string, M: Cx[][]) => ({ titulo, cabeca: ['', ...M.map((_, i) => String(i + 1))], linhas: M.map((l, i) => [String(i + 1), ...l.map((x) => ret(x, 3))]) });
const linhaTab = (v: Valores) => ({ de: 1, para: 2, r: 0, x: 0.1, b: 0, tap: 1, x0: 0.3, zero: 'serie', ...v }), barraTab = (v: Valores) => ({ tipo: 'PQ', v: 1, pg: 0, pd: 0, qd: 0, qc: 0, xg: 0, xg0: 0, ...v });

const rede: Ferramenta = {
  id: 'rede', nome: 'Rede elétrica: fluxo de potência e faltas', sobre: 'Matrizes nodais, fluxo de carga CA por Newton-Raphson, fluxo CC e curtos-circuitos simétricos e assimétricos.',
  campos: [
    { id: 'ver', rotulo: 'Calcular', padrao: 'ca', opcoes: [['ca', 'Fluxo de potência CA'], ['cc', 'Fluxo de potência CC'], ['falta', 'Curto-circuito'], ['matrizes', 'Ybarra e Zbarra']] },
    { id: 'base', rotulo: 'Potência de base', padrao: 100, unid: 'MVA', min: 1e-6 }, { id: 'kv', rotulo: 'Tensão de linha de base', padrao: 230, unid: 'kV', min: 1e-6 },
    { id: 'barra', rotulo: 'Barra da falta', padrao: 3, min: 1, se: (v) => v.ver === 'falta' }, { id: 'tipo', rotulo: 'Falta', padrao: '3F', opcoes: FALTAS, se: (v) => v.ver === 'falta' },
    { id: 'zf', rotulo: 'Resistência da falta (pu)', padrao: 0, min: 0, se: (v) => v.ver === 'falta' }, { id: 'antes', rotulo: 'Tensão antes da falta', padrao: 'um', opcoes: [['um', '1 pu em todas'], ['fluxo', 'A do fluxo de potência']], se: (v) => v.ver === 'falta' },
  ],
  tabelas: [
    { id: 'barras', nome: 'Barras', colunas: BARRAS, padrao: [barraTab({ tipo: 'ref', pd: 50, qd: 30.99, xg: 0.2, xg0: 0.05 }), barraTab({ pd: 170, qd: 105.35 }), barraTab({ pd: 200, qd: 123.94 }), barraTab({ tipo: 'PV', v: 1.02, pg: 318, pd: 80, qd: 49.58, xg: 0.25, xg0: 0.08 })] },
    { id: 'linhas', nome: 'Linhas e transformadores', colunas: LINHAS, padrao: [linhaTab({ r: 0.01008, x: 0.0504, b: 0.1025, x0: 0.15 }), linhaTab({ para: 3, r: 0.00744, x: 0.0372, b: 0.0775, x0: 0.11 }), linhaTab({ de: 2, para: 4, r: 0.00744, x: 0.0372, b: 0.0775, x0: 0.11 }), linhaTab({ de: 3, para: 4, r: 0.01272, x: 0.0636, b: 0.1275, x0: 0.19 })] },
  ],
  calcular(v, t) {
    const S = n(v.base), [bs, rs] = lerRede(t, S), nome = (r: Ramal) => `${r.de + 1}–${r.para + 1}`, mw = (x: number) => dec(x * S, 2), ib = (S * 1e3) / (R3 * n(v.kv));
    if (v.ver === 'matrizes') {
      const Y = ybarra(bs, rs), T = Y.map((l, i) => l.map((y, k) => (i === k && bs[i].xg > 0 ? soma(y, cx(0, -1 / bs[i].xg)) : y)));
      return { tabelas: [matriz('Ybarra só da rede (pu)', Y), matriz('Zbarra, com a reatância dos geradores (pu)', inversa(T))] };
    }
    if (v.ver === 'cc') {
      const f = fluxoCC(bs, rs);
      return { desenho: unifilar(bs, rs, f.th.map((x) => `${dec((x * 180) / PI, 2)}°`), f.ramais.map((p) => ({ t: `${dec(Math.abs(p) * S, 1)} MW`, ida: p >= 0 }))), numeros: [['Potência da barra de referência', `${mw(f.ref + bs.find((b) => b.tipo === 'ref')!.pd)} MW`]], notas: ['O fluxo CC supõe tensões de 1 pu e despreza as perdas e o reativo. É rápido e serve para uma primeira ideia.'] };
    }
    if (v.ver === 'falta') {
      const k = n(v.barra) - 1, f = falta(bs, rs, k, v.tipo as TipoFalta, cx(n(v.zf)), v.antes === 'fluxo' ? fluxoCA(bs, rs).v : bs.map(() => cx(1))), maior = Math.max(...f.i.map(modulo));
      return {
        numeros: [['Corrente de falta', `${dec(maior)} pu, ${mostrarValor(maior * ib, 'A', 4)}`], ['Impedância Z1 vista da falta', `${ret(f.z1)} pu`], ['Impedância Z0 vista da falta', f.z0 ? `${ret(f.z0)} pu` : 'sem caminho para a terra']],
        tabelas: [{ titulo: 'Correntes na falta (pu)', cabeca: ['Fase A', 'Fase B', 'Fase C', 'Zero', 'Positiva', 'Negativa'], linhas: [[...f.i, ...f.seq].map((x) => fasor(x))] },
          { titulo: 'Tensões durante a falta (pu)', cabeca: ['Barra', 'Fase A', 'Fase B', 'Fase C'], linhas: f.v.map((x, i) => [String(i + 1), ...x.map((y) => fasor(y))]) }],
        notas: ['Cargas, capacitância das linhas e taps ficam de fora desta conta, e a sequência negativa usa os valores da positiva. A defasagem de 30° dos transformadores Δ–Y não é aplicada.', ...(f.z0 || v.tipo !== 'FT' ? [] : ['Sem caminho de sequência zero a corrente para a terra é praticamente nula, e as fases sãs sobem para a tensão de linha.'])],
      };
    }
    const f = fluxoCA(bs, rs), ger = f.s.map((s, i) => soma(s, cx(bs[i].pd, bs[i].qd)));
    return {
      desenho: unifilar(bs, rs, f.v.map((x) => fasor(x, 3)), f.ramais.map((r) => ({ t: `${dec(Math.abs(r.ida.re) * S, 1)} MW`, ida: r.ida.re >= 0 }))),
      numeros: [['Perdas', `${mw(f.perdas.re)} MW`], ['Iterações', String(f.erros.length - 1)]],
      tabelas: [{ titulo: 'Barras', cabeca: ['Barra', 'V (pu)', 'P gerada (MW)', 'Q gerada (Mvar)'], linhas: f.v.map((x, i) => [String(i + 1), fasor(x), mw(ger[i].re), mw(ger[i].im)]) },
        { titulo: 'Linhas', cabeca: ['Linha', 'P que entra (MW)', 'Q que entra (Mvar)', 'P que sai (MW)', 'Q que sai (Mvar)', 'Corrente'], linhas: f.ramais.map((r, i) => [nome(rs[i]), mw(r.ida.re), mw(r.ida.im), mw(-r.volta.re), mw(-r.volta.im), mostrarValor((modulo(r.ida) / modulo(f.v[rs[i].de])) * rs[i].tap * ib, 'A', 4)]) },
        { titulo: 'Convergência', cabeca: ['Iteração', 'Maior erro (pu)'], linhas: f.erros.map((e, i) => [String(i), e.toExponential(1).replace('.', ',')]) }],
      notas: ['Os limites de reativo dos geradores não são verificados: compare a coluna Q gerada com a placa.'],
    };
  },
};

// ---- linha de transmissão
/** Seno e cosseno hiperbólicos de um complexo. */
const senh = (z: Cx) => cx(Math.sinh(z.re) * Math.cos(z.im), Math.cosh(z.re) * Math.sin(z.im)), cosh = (z: Cx) => cx(Math.cosh(z.re) * Math.cos(z.im), Math.sinh(z.re) * Math.sin(z.im));
export const raizCx = (z: Cx) => polar(Math.sqrt(modulo(z)), Math.atan2(z.im, z.re) / 2);
export function quadripolo(modelo: string, r: number, l: number, c: number, km: number, f: number): [Cx, Cx, Cx, Cx] {
  const w = 2 * PI * f, z = cx(r, w * l), y = cx(0, w * c), Z = vezes(z, cx(km)), Y = vezes(y, cx(km)), um = cx(1);
  if (modelo === 'curta') return [um, Z, cx(0), um];
  if (modelo === 'media') { const a = soma(um, vezes(vezes(Z, Y), cx(0.5))); return [a, Z, vezes(Y, soma(um, vezes(vezes(Z, Y), cx(0.25)))), a]; }
  const g = vezes(raizCx(vezes(z, y)), cx(km)), zc = raizCx(sobre(z, y)), ch = cosh(g), sh = senh(g);
  return [ch, vezes(zc, sh), sobre(sh, zc), ch];
}
const linhaT: Ferramenta = {
  id: 'linha', nome: 'Linha de transmissão: curta, média e longa', sobre: 'Parâmetros pela geometria da torre, modelos de linha, regulação e rendimento.',
  campos: [
    { id: 'dado', rotulo: 'Parâmetros', padrao: 'geometria', opcoes: [['geometria', 'Pela geometria'], ['direto', 'Informar L e C']] },
    { id: 'raio', rotulo: 'Raio do condutor', padrao: 0.014, unid: 'm', min: 1e-5, se: (v) => v.dado === 'geometria' }, { id: 'feixe', rotulo: 'Condutores por fase', padrao: '2', opcoes: ['1', '2', '3', '4'].map((k) => [k, k]), se: (v) => v.dado === 'geometria' },
    { id: 'esp', rotulo: 'Distância entre condutores do feixe', padrao: 0.4, unid: 'm', min: 0.01, se: (v) => v.dado === 'geometria' && v.feixe !== '1' },
    ...['ab', 'bc', 'ca'].map((k, i): Campo => ({ id: k, rotulo: `Distância ${k.toUpperCase().split('').join('–')}`, padrao: [8, 8, 16][i], unid: 'm', min: 0.05, se: (v) => v.dado === 'geometria' })),
    { id: 'l', rotulo: 'L por km', padrao: 1e-3, unid: 'H', min: 1e-9, se: (v) => v.dado === 'direto' }, { id: 'c', rotulo: 'C por km', padrao: 1.1e-8, unid: 'F', min: 1e-15, se: (v) => v.dado === 'direto' },
    { id: 'r', rotulo: 'R por km, por fase', padrao: 0.03, unid: 'Ω', min: 0 }, { id: 'km', rotulo: 'Comprimento (km)', padrao: 200, min: 0.01 }, { id: 'f', rotulo: 'Frequência', padrao: 60, unid: 'Hz', min: 1 },
    { id: 'modelo', rotulo: 'Modelo', padrao: 'longa', opcoes: [['curta', 'Curta (só série)'], ['media', 'Média (π)'], ['longa', 'Longa (parâmetros distribuídos)']] },
    { id: 'kv', rotulo: 'Tensão de linha na carga', padrao: 345, unid: 'kV', min: 0.01 }, { id: 'mw', rotulo: 'Potência da carga', padrao: 300, unid: 'MW', min: 0 }, { id: 'fp', rotulo: 'Fator de potência', padrao: 0.95, min: 0.01, max: 1 }, { id: 'ind', rotulo: 'Carga', padrao: 'ind', opcoes: [['ind', 'Indutiva'], ['cap', 'Capacitiva']] },
  ],
  calcular(v) {
    let l = n(v.l), c = n(v.c); const num: [string, string][] = [];
    if (v.dado === 'geometria') {
      // Feixe em segmento, triângulo ou quadrado: raio médio geométrico com e⁻¹ᐟ⁴ para L e sem ele para C.
      const k = n(v.feixe), e = n(v.esp), junto = [1, e, e * e, e ** 3 * Math.SQRT2][k - 1], dmg = Math.cbrt(n(v.ab) * n(v.bc) * n(v.ca)), rl = (n(v.raio) * Math.exp(-0.25) * junto) ** (1 / k), rc = (n(v.raio) * junto) ** (1 / k);
      l = 2e-4 * Math.log(dmg / rl); c = (2 * PI * 8.8541878e-9) / Math.log(dmg / rc); num.push(['Distância média geométrica', mostrarValor(dmg, 'm', 4)]);
    }
    const [A, B, C, D] = quadripolo(String(v.modelo), n(v.r), l, c, n(v.km), n(v.f)), vr = cx((n(v.kv) * 1e3) / R3), ir = polar((n(v.mw) * 1e6) / (R3 * n(v.kv) * 1e3 * n(v.fp)), (v.ind === 'cap' ? 1 : -1) * Math.acos(n(v.fp)));
    const vs = soma(vezes(A, vr), vezes(B, ir)), is = soma(vezes(C, vr), vezes(D, ir)), s = vezes(vezes(vs, conj(is)), cx(3)), zc = Math.sqrt(l / c), vazio = modulo(vs) / modulo(A);
    return {
      numeros: [...num, ['L', `${mostrarValor(l, 'H', 4)}/km`], ['C', `${mostrarValor(c, 'F', 4)}/km`], ['Reatância série', `${mostrarValor(2 * PI * n(v.f) * l, 'Ω', 4)}/km`], ['Impedância de surto', mostrarValor(zc, 'Ω', 4)], ['Potência natural (SIL)', `${dec(n(v.kv) ** 2 / zc, 1)} MW`],
        ['A = D', fasor(A)], ['B', `${fasor(B, 2)} Ω`], ['C do quadripolo', `${mostrarValor(modulo(C), 'S', 4)} ∠ ${dec(modulo(C) ? grau(C) : 0, 2)}°`],
        ['Tensão de linha no início', `${dec((modulo(vs) * R3) / 1e3, 2)} kV ∠ ${dec(grau(vs), 2)}°`], ['Corrente no início', `${dec(modulo(is), 1)} A ∠ ${dec(grau(is), 2)}°`], ['Corrente na carga', `${dec(modulo(ir), 1)} A`],
        ['Potência no início', `${dec(s.re / 1e6, 2)} MW, ${dec(s.im / 1e6, 2)} Mvar`], ['Rendimento', s.re > 0 ? `${dec((n(v.mw) * 1e8) / s.re, 2)} %` : 'sem carga'], ['Regulação', `${dec(((vazio - modulo(vr)) / modulo(vr)) * 100, 2)} %`]],
      notas: ['Linha trifásica transposta. O modelo curto serve até uns 80 km e o médio até uns 250 km.'],
    };
  },
};

// ---- máquinas
const camposMI = TIPOS.inducao.campos.filter((c) => ['r1', 'x1', 'xm', 'r2', 'x2', 'f', 'polos'].includes(c.id));
const inducao: Ferramenta = {
  id: 'inducao', nome: 'Motor de indução: torque e velocidade', sobre: 'Curvas de torque e corrente pelo circuito equivalente, com partida, torque máximo e ponto de operação.',
  campos: [{ id: 'u', rotulo: 'Tensão de linha', padrao: 220, unid: 'V', min: 1 }, { id: 'lig', rotulo: 'Ligação', padrao: 'Y', opcoes: [['Y', 'Estrela'], ['D', 'Triângulo']] }, ...camposMI, { id: 'carga', rotulo: 'Torque da carga (N·m)', padrao: 11.9, min: 0 }, { id: 'rext', rotulo: "Comparar com R2' extra", padrao: 0, unid: 'Ω', min: 0 }],
  calcular(v) {
    const d: Dados = dadosInducao({ ...v, j: 1, b: 0, carga: 0 }), delta = v.lig === 'D', vf = n(v.u) / (delta ? 1 : R3), kI = delta ? R3 : 1, f = n(v.f), T = (s: number, x = d) => regime(x, vf, f, s).torque;
    // Torque máximo pelo Thévenin visto do rotor.
    const w = 2 * PI * f, zm = cx(0, w * d.lm), z1 = cx(d.rs, w * d.lls), zt = sobre(vezes(zm, z1), soma(zm, z1)), sm = d.rr / Math.hypot(zt.re, zt.im + w * d.llr), tm = T(sm), part = regime(d, vf, f, 1), ws = part.ws, rpm = (s: number) => ((1 - s) * ws * 30) / PI;
    const op = n(v.carga) <= tm ? (() => { let a = 0, b = sm; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (T(m) < n(v.carga)) a = m; else b = m; } return a; })() : null, o = op === null ? null : regime(d, vf, f, op);
    const serie = (nome: string, x: Dados): Grafico['series'][0] => ({ nome, pts: curva((k) => T(Math.max(1e-6, 1 - k / rpm(0)), x), 0, rpm(0)) }), e = n(v.rext);
    return {
      numeros: [['Velocidade síncrona', `${dec(rpm(0), 0)} rpm`], ['Corrente de partida', `${dec(part.i * kI, 1)} A`], ['Torque de partida', `${dec(part.torque, 1)} N·m`], ['Torque máximo', `${dec(tm, 1)} N·m a ${dec(rpm(sm), 0)} rpm (s = ${dec(sm, 3)})`],
        ...(o && op !== null ? [['Ponto de operação', `${dec(rpm(op), 0)} rpm (s = ${dec(op, 4)})`], ['Corrente', `${dec(o.i * kI, 2)} A, FP ${dec(o.fp, 3)}`], ['Potência no eixo', `${dec(o.pMec, 0)} W (${dec(o.pMec / 735.5, 2)} cv)`], ['Rendimento', o.pEnt > 0 ? `${dec((100 * o.pMec) / o.pEnt, 1)} %, sem perdas no ferro nem mecânicas` : '']] as [string, string][] : [['Ponto de operação', 'a carga passa do torque máximo: o motor para'] as [string, string]])],
      graficos: [{ x: 'rpm', y: 'N·m', series: [serie("Torque", d), ...(e ? [serie(`Com R2' + ${dec(e, 2)} Ω`, { ...d, rr: d.rr + e })] : [])], marcas: o && op !== null ? [{ x: rpm(op), y: n(v.carga), texto: 'operação' }] : [] },
        { x: 'rpm', y: 'A', series: [{ nome: 'Corrente de linha', pts: curva((k) => regime(d, vf, f, Math.max(1e-6, 1 - k / rpm(0))).i * kI, 0, rpm(0)) }] }],
    };
  },
};
const sincrona: Ferramenta = {
  id: 'sincrona', nome: 'Máquina síncrona: potência e ângulo', sobre: 'Tensão interna, ângulo de potência e curva P×δ, com polos lisos ou salientes.',
  campos: [
    { id: 'modo', rotulo: 'Funciona como', padrao: 'ger', opcoes: [['ger', 'Gerador'], ['mot', 'Motor']] }, { id: 'u', rotulo: 'Tensão de linha', padrao: 220, unid: 'V', min: 1 }, { id: 'i', rotulo: 'Corrente de linha', padrao: 20, unid: 'A', min: 0 }, { id: 'fp', rotulo: 'Fator de potência', padrao: 0.8, min: 0, max: 1 }, { id: 'ind', rotulo: 'Corrente', padrao: 'atr', opcoes: [['atr', 'Atrasada'], ['adi', 'Adiantada']] },
    { id: 'polo', rotulo: 'Rotor', padrao: 'liso', opcoes: [['liso', 'Polos lisos'], ['sal', 'Polos salientes']] }, { id: 'xd', rotulo: 'Xs (ou Xd), por fase', padrao: 5, unid: 'Ω', min: 1e-3 }, { id: 'xq', rotulo: 'Xq, por fase', padrao: 3, unid: 'Ω', min: 1e-3, se: (v) => v.polo === 'sal' },
  ],
  calcular(v) {
    const V = n(v.u) / R3, s = v.modo === 'mot' ? -1 : 1, xd = n(v.xd), xq = v.polo === 'sal' ? n(v.xq) : xd, i = polar(n(v.i), (v.ind === 'adi' ? 1 : -1) * Math.acos(n(v.fp)));
    // E' = V ± jXq·I dá a direção do eixo q; depois soma-se (Xd − Xq)·Id.
    const e1 = soma(cx(V), vezes(cx(0, s * xq), i)), delta = Math.atan2(e1.im, e1.re), id = modulo(i) * Math.sin(delta - Math.atan2(i.im, i.re)) * s, E = modulo(e1) + (xd - xq) * id;
    const P = (x: number) => 3 * ((V * E * Math.sin(x)) / xd + ((V * V) / 2) * (1 / xq - 1 / xd) * Math.sin(2 * x)), pts = curva((g) => P((g * PI) / 180) / 1e3, 0, 180), max = pts.reduce((a, b) => (b[1] > a[1] ? b : a)), d = Math.abs(delta), pot = 3 * V * n(v.i) * n(v.fp);
    return {
      numeros: [['Tensão interna E, por fase', mostrarValor(E, 'V', 4)], ['E de linha', mostrarValor(E * R3, 'V', 4)], ['Ângulo de potência δ', `${dec((delta * 180) / PI, 2)}°`], ['Potência', mostrarValor(pot, 'W', 4)], ['Potência máxima com esse campo', `${dec(max[1], 2)} kW em δ = ${dec(max[0], 0)}°`], ['Folga até o máximo', `${dec((100 * (max[1] * 1e3 - pot)) / (max[1] * 1e3), 1)} %`]],
      graficos: [{ x: 'graus', y: 'kW', series: [{ nome: 'Potência', pts }], marcas: [{ x: (d * 180) / PI, y: P(d) / 1e3, texto: 'operação' }] }],
      notas: ['A resistência da armadura é desprezada.'],
    };
  },
};
const simetricas: Ferramenta = {
  id: 'simetricas', nome: 'Componentes simétricas', sobre: 'Separa três fasores em sequência zero, positiva e negativa, e faz o caminho de volta.',
  campos: [{ id: 'modo', rotulo: 'Converter', padrao: 'ida', opcoes: [['ida', 'De fases para sequências'], ['volta', 'De sequências para fases']] }, ...[0, 1, 2].flatMap((k): Campo[] => [{ id: `m${k}`, rotulo: `Módulo ${k + 1}`, padrao: [10, 10, 0][k] }, { id: `a${k}`, rotulo: `Ângulo ${k + 1} (graus)`, padrao: [0, 180, 0][k] }])],
  calcular(v) {
    const f = [0, 1, 2].map((k) => polar(n(v[`m${k}`]), (n(v[`a${k}`]) * PI) / 180)), ida = v.modo === 'ida', r = ida ? paraSequencias(f) : paraFases(f), a = ['Fase A', 'Fase B', 'Fase C'], b = ['Zero', 'Positiva', 'Negativa'];
    return { tabelas: [{ titulo: 'Entrada', cabeca: ida ? a : b, linhas: [f.map((x) => fasor(x))] }, { titulo: 'Resultado', cabeca: ida ? b : a, linhas: [r.map((x) => fasor(x))] }], notas: ['A ordem dos campos é a das colunas da entrada: fases A, B e C, ou sequências zero, positiva e negativa.'] };
  },
};

export const ENERGIA: Ferramenta[] = [rede, linhaT, inducao, sincrona, simetricas];
