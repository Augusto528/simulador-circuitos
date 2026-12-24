// Calculadoras de instalações prediais e industriais e de eficiência energética.
// Tabelas da NBR 5410:2004 conferidas em duas publicações (guia da Prysmian e apostila do IFPR); resistências da NBR NM 280.
import type { Ferramenta } from './ferramentas.ts';
import { curva, dec, ErroFerramenta } from './ferramentasEnergia.ts';
import { mostrarValor } from './valor.ts';

const PI = Math.PI, R3 = Math.sqrt(3), n = (x: number | string) => Number(x), soma = (l: number[]) => l.reduce((a, b) => a + b, 0);
const cond = (ok: boolean, m: string) => { if (!ok) throw new ErroFerramenta(m); };

// ---- condutores
export const SECOES = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240];
export const METODOS = ['A1', 'A2', 'B1', 'B2', 'C', 'D'];
/** Ω/km a 20 °C, cobre, por seção. */ export const R20 = [12.1, 7.41, 4.61, 3.08, 1.83, 1.15, 0.727, 0.524, 0.387, 0.268, 0.193, 0.153, 0.124, 0.0991, 0.0754];
/** Tabelas 36 e 37: ampères por seção; em cada uma, A1, A2, B1, B2, C e D com 2 e 3 condutores carregados. */
const tab = (t: string) => t.trim().split('\n').map((l) => l.trim().split(/[ /|]+/).map(Number));
export const CAPACIDADE: Record<string, number[][]> = {
  pvc: tab(`14.5/13.5 14/13 17.5/15.5 16.5/15 19.5/17.5 22/18
    19.5/18 18.5/17.5 24/21 23/20 27/24 29/24
    26/24 25/23 32/28 30/27 36/32 38/31
    34/31 32/29 41/36 38/34 46/41 47/39
    46/42 43/39 57/50 52/46 63/57 63/52
    61/56 57/52 76/68 69/62 85/76 81/67
    80/73 75/68 101/89 90/80 112/96 104/86
    99/89 92/83 125/110 111/99 138/119 125/103
    119/108 110/99 151/134 133/118 168/144 148/122
    151/136 139/125 192/171 168/149 213/184 183/151
    182/164 167/150 232/207 201/179 258/223 216/179
    210/188 192/172 269/239 232/206 299/259 246/203
    240/216 219/196 309/275 265/236 344/299 278/230
    273/245 248/223 353/314 300/268 392/341 312/258
    321/286 291/261 415/370 351/313 461/403 361/297`),
  epr: tab(`19/17 18.5/16.5 23/20 22/19.5 24/22 26/22
    26/23 25/22 31/28 30/26 33/30 34/29
    35/31 33/30 42/37 40/35 45/40 44/37
    45/40 42/38 54/48 51/44 58/52 56/46
    61/54 57/51 75/66 69/60 80/71 73/61
    81/73 76/68 100/88 91/80 107/96 95/79
    106/95 99/89 133/117 119/105 138/119 121/101
    131/117 121/109 164/144 146/128 171/147 146/122
    158/141 145/130 198/175 175/154 209/179 173/144
    200/179 183/164 253/222 221/194 269/229 213/178
    241/216 220/197 306/269 265/233 328/278 252/211
    278/249 253/227 354/312 305/268 382/322 287/240
    318/285 290/259 407/358 349/307 441/371 324/271
    362/324 329/295 464/408 395/348 506/424 363/304
    424/380 386/346 546/481 462/407 599/500 419/351`),
};
const GRAUS = ['10', '15', '20', '25', '30', '35', '40', '45', '50', '55', '60'];
/** Tabela 40: ar (30 °C) e solo (20 °C). */
const TEMP: Record<string, number[]> = {
  pvcAr: [1.22, 1.17, 1.12, 1.06, 1, 0.94, 0.87, 0.79, 0.71, 0.61, 0.5], eprAr: [1.15, 1.12, 1.08, 1.04, 1, 0.96, 0.91, 0.87, 0.82, 0.76, 0.71],
  pvcSolo: [1.1, 1.05, 1, 0.95, 0.89, 0.84, 0.77, 0.71, 0.63, 0.55, 0.45], eprSolo: [1.07, 1.04, 1, 0.96, 0.93, 0.89, 0.85, 0.8, 0.76, 0.71, 0.65],
};
/** Tabela 42: dentro de conduto fechado ou em feixe, e em camada única sobre parede. */
const grupo = (m: string, k: number) => m === 'C' ? [1, 0.85, 0.79, 0.75, 0.73, 0.72, 0.72, 0.71, 0.7][Math.min(k, 9) - 1] : k <= 8 ? [1, 0.8, 0.7, 0.65, 0.6, 0.57, 0.54, 0.52][k - 1] : k <= 11 ? 0.5 : k <= 15 ? 0.45 : k <= 19 ? 0.41 : 0.38;
const DISJUNTORES = [6, 10, 16, 20, 25, 32, 40, 50, 63, 70, 80, 100, 125, 160, 200, 250, 320, 400];
/** Tabela 48: neutro mínimo acima de 25 mm². */ const NEUTRO: Record<number, number> = { 35: 25, 50: 25, 70: 35, 95: 50, 120: 70, 150: 70, 185: 95, 240: 120 };
const ohm = (i: number, iso: string) => R20[i] * (1 + 0.00393 * ((iso === 'pvc' ? 70 : 90) - 20)), secao = (i: number) => `${dec(SECOES[i], SECOES[i] % 1 ? 1 : 0)} mm²`;

const condutor: Ferramenta = {
  id: 'condutor', nome: 'Condutores e disjuntor', sobre: 'Escolhe a seção do cobre por capacidade, queda de tensão e seção mínima, e o disjuntor que a protege (NBR 5410).',
  campos: [
    { id: 'esq', rotulo: 'Circuito', padrao: 'mono', opcoes: [['mono', 'Fase e neutro, ou duas fases'], ['tri', 'Trifásico'], ['trin', 'Trifásico com neutro']] }, { id: 'u', rotulo: 'Tensão (de linha, se trifásico)', padrao: 220, unid: 'V', min: 1 },
    { id: 'p', rotulo: 'Potência', padrao: 5500, unid: 'W', min: 0.1 }, { id: 'fp', rotulo: 'Fator de potência', padrao: 1, min: 0.05, max: 1 }, { id: 'rend', rotulo: 'Rendimento da carga', padrao: 1, min: 0.05, max: 1 },
    { id: 'uso', rotulo: 'Uso', padrao: 'forca', opcoes: [['forca', 'Tomadas e força'], ['luz', 'Iluminação']] }, { id: 'iso', rotulo: 'Isolação', padrao: 'pvc', opcoes: [['pvc', 'PVC, 70 °C'], ['epr', 'EPR ou XLPE, 90 °C']] },
    { id: 'met', rotulo: 'Instalação', padrao: 'B1', opcoes: [['A1', 'A1: fios em eletroduto, parede isolante'], ['A2', 'A2: cabo em eletroduto, parede isolante'], ['B1', 'B1: fios em eletroduto na alvenaria'], ['B2', 'B2: cabo em eletroduto na alvenaria'], ['C', 'C: cabo fixado na parede'], ['D', 'D: em eletroduto enterrado']] },
    { id: 'temp', rotulo: 'Temperatura (°C)', padrao: '30', opcoes: GRAUS.map((g): [string, string] => [g, g]) }, { id: 'grupo', rotulo: 'Circuitos juntos', padrao: 1, min: 1 },
    { id: 'l', rotulo: 'Comprimento', padrao: 25, unid: 'm', min: 0 }, { id: 'du', rotulo: 'Queda máxima', padrao: 4, unid: '%', min: 0.01, max: 50 },
  ],
  calcular: (v) => {
    const mono = v.esq === 'mono', iso = String(v.iso), met = String(v.met), ib = n(v.p) / ((mono ? 1 : R3) * n(v.u) * n(v.fp) * n(v.rend));
    const kt = TEMP[iso + (met === 'D' ? 'Solo' : 'Ar')][GRAUS.indexOf(String(v.temp))], kg = grupo(met, Math.round(n(v.grupo))), col = 2 * METODOS.indexOf(met) + (mono ? 0 : 1);
    const iz = (i: number) => CAPACIDADE[iso][i][col] * kt * kg, seno = Math.sqrt(1 - n(v.fp) ** 2);
    const queda = (i: number) => ((mono ? 2 : R3) * ib * (n(v.l) / 1000) * (ohm(i, iso) * n(v.fp) + 0.1 * seno) * 100) / n(v.u);
    const min = v.uso === 'luz' ? 0 : 1, cap = SECOES.findIndex((_, i) => iz(i) >= ib), qd = SECOES.findIndex((_, i) => queda(i) <= n(v.du));
    cond(cap >= 0 && qd >= 0, `Nem o condutor de 240 mm² basta (${dec(ib, 1)} A). Divida a carga em mais de um circuito ou aumente a tensão.`);
    // O disjuntor tem de caber entre a corrente da carga e a capacidade do condutor.
    let i = Math.max(min, cap, qd); const dj = () => DISJUNTORES.find((d) => d >= ib && d <= iz(i));
    const antes = i; while (dj() === undefined && i < SECOES.length - 1) i++;
    cond(dj() !== undefined, 'Nenhum disjuntor da lista cabe entre a corrente da carga e a capacidade do condutor.');
    const S = SECOES[i];
    return {
      numeros: [['Corrente da carga', `${dec(ib, 2)} A`], ['Seção escolhida', secao(i)], ['Disjuntor', `${dj()} A`], ['Capacidade corrigida', `${dec(iz(i), 1)} A`], ['Queda de tensão', `${dec(queda(i), 2)} %`],
        ['Condutor de proteção', `${dec(S <= 16 ? S : S <= 35 ? 16 : SECOES.find((x) => x >= S / 2)!, S <= 16 && S % 1 ? 1 : 0)} mm²`], ...(v.esq === 'trin' ? [['Neutro, no mínimo', `${dec(NEUTRO[S] ?? S, S % 1 ? 1 : 0)} mm²`] as [string, string]] : [])],
      tabelas: [{ titulo: 'Critérios', cabeca: ['Critério', 'Seção'], linhas: [['Capacidade de corrente', secao(cap)], ['Queda de tensão', secao(qd)], ['Seção mínima', secao(min)], ...(i > antes ? [['Para caber o disjuntor', secao(i)]] : [])] },
        { titulo: 'Correções', cabeca: ['Fator', 'Valor'], linhas: [['Temperatura', dec(kt, 2)], ['Agrupamento', dec(kg, 2)]] }],
      notas: ['Cobre, com reatância de 0,1 Ω/km e resistência na temperatura máxima da isolação. Supõe circuitos vizinhos iguais e harmônicas pequenas.', ...(met === 'D' && n(v.grupo) > 1 ? ['Enterrado, a norma tem tabela própria de agrupamento; aqui foi usada a de condutos fechados, mais severa.'] : []), ...(v.esq === 'trin' && NEUTRO[S] ? ['O neutro só pode ser menor que a fase com carga equilibrada e pouca harmônica de ordem 3.'] : []), 'Confira o curto-circuito na outra calculadora. Projeto real pede responsável técnico.'],
    };
  },
};

// ---- curto-circuito na instalação
const curto: Ferramenta = {
  id: 'curto', nome: 'Curto-circuito na instalação', sobre: 'Corrente de curto trifásico no quadro e no fim do cabo, valor de pico e seção mínima que aguenta até o disjuntor abrir.',
  campos: [
    { id: 'st', rotulo: 'Transformador (kVA)', padrao: 300, min: 0.1 }, { id: 'u', rotulo: 'Tensão de linha', padrao: 220, unid: 'V', min: 1 }, { id: 'z', rotulo: 'Impedância', padrao: 4.5, unid: '%', min: 0.01 }, { id: 'pcu', rotulo: 'Perdas no cobre', padrao: 3300, unid: 'W', min: 0 },
    { id: 'scc', rotulo: 'Curto na alta tensão (MVA)', padrao: 100, min: 0.001 }, { id: 's', rotulo: 'Seção do cabo (mm²)', padrao: '95', opcoes: SECOES.map((s): [string, string] => [String(s), dec(s, s % 1 ? 1 : 0)]) }, { id: 'par', rotulo: 'Cabos por fase', padrao: 1, min: 1 }, { id: 'l', rotulo: 'Comprimento', padrao: 30, unid: 'm', min: 0 },
    { id: 't', rotulo: 'Tempo até abrir', padrao: 0.1, unid: 's', min: 0.001, max: 5 }, { id: 'iso', rotulo: 'Isolação', padrao: 'pvc', opcoes: [['pvc', 'PVC'], ['epr', 'EPR ou XLPE']] },
  ],
  calcular: (v) => {
    const u = n(v.u), st = n(v.st) * 1e3, zt = (n(v.z) / 100) * (u * u) / st, rt = (n(v.pcu) * u * u) / (st * st);
    cond(rt <= zt, 'As perdas no cobre não cabem nessa impedância. Confira a placa do transformador.');
    const xt = Math.sqrt(zt * zt - rt * rt), xr = (u * u) / (n(v.scc) * 1e6), i = SECOES.indexOf(n(v.s)), k = n(v.l) / 1000 / n(v.par), rc = R20[i] * k, xc = 0.1 * k;
    const em = (r: number, x: number) => { const icc = u / R3 / Math.hypot(r, x), pico = (1.02 + 0.98 * Math.exp((-3 * r) / x)) * Math.SQRT2 * icc; return { icc, pico, xr: x / r }; };
    const q = em(rt, xt + xr), c = em(rt + rc, xt + xr + xc), smin = (q.icc * Math.sqrt(n(v.t))) / (v.iso === 'pvc' ? 115 : 143) / n(v.par), A = (x: number) => mostrarValor(x, 'A', 4);
    return {
      numeros: [['Curto no quadro geral', A(q.icc)], ['Pico no quadro', A(q.pico)], ['Curto no fim do cabo', A(c.icc)], ['Pico no fim do cabo', A(c.pico)], ['Corrente nominal', A(st / R3 / u)], ['Seção mínima no curto', `${dec(smin, 1)} mm²${smin > n(v.s) ? ' (o cabo não aguenta)' : ''}`]],
      tabelas: [{ titulo: 'Impedâncias por fase', cabeca: ['', 'R', 'X'], linhas: [['Rede', '0', mostrarValor(xr, 'Ω', 4)], ['Transformador', mostrarValor(rt, 'Ω', 4), mostrarValor(xt, 'Ω', 4)], ['Cabo a 20 °C', mostrarValor(rc, 'Ω', 4), mostrarValor(xc, 'Ω', 4)]] }],
      notas: ['Curto trifásico franco, com 1 pu de tensão, e rede só com reatância. A contribuição dos motores fica de fora e pode aumentar o valor nos primeiros ciclos.', 'Seção mínima por S = I·√t/k, com k = 115 no PVC e 143 no EPR, calculada para um curto logo na saída do quadro.'],
    };
  },
};

// ---- iluminação
const luz: Ferramenta = {
  id: 'luz', nome: 'Luminotécnica: método dos lúmens', sobre: 'Quantas luminárias um ambiente pede e como distribuí-las.',
  campos: [
    { id: 'c', rotulo: 'Comprimento', padrao: 14, unid: 'm', min: 0.1 }, { id: 'l', rotulo: 'Largura', padrao: 9, unid: 'm', min: 0.1 }, { id: 'h', rotulo: 'Pé-direito', padrao: 3.1, unid: 'm', min: 0.1 }, { id: 'ht', rotulo: 'Altura do plano de trabalho', padrao: 0.75, unid: 'm', min: 0 }, { id: 'hp', rotulo: 'Pendente da luminária', padrao: 0, unid: 'm', min: 0 },
    { id: 'e', rotulo: 'Iluminância desejada (lux)', padrao: 500, min: 1 }, { id: 'fl', rotulo: 'Fluxo por luminária (lm)', padrao: 10800, min: 1 }, { id: 'p', rotulo: 'Potência por luminária', padrao: 160, unid: 'W', min: 0 }, { id: 'u', rotulo: 'Fator de utilização', padrao: 0.42, min: 0.01, max: 1.2 }, { id: 'd', rotulo: 'Fator de depreciação', padrao: 0.7, min: 0.01, max: 1 },
  ],
  calcular: (v) => {
    const C = n(v.c), L = n(v.l), alt = n(v.h) - n(v.ht) - n(v.hp); cond(alt > 0, 'A luminária ficou abaixo do plano de trabalho.');
    const K = (C * L) / (alt * (C + L)), fluxo = (n(v.e) * C * L) / (n(v.u) * n(v.d)), N = Math.ceil(fluxo / n(v.fl) - 1e-9); cond(N <= 2000, 'São luminárias demais: confira o fluxo de cada uma.');
    // Grade com a menor sobra e, no empate, o espaçamento mais quadrado.
    let g = [N, 1], nota = Infinity; for (let a = 1; a <= N; a++) { const b = Math.ceil(N / a), x = a * b - N + Math.abs(Math.log(C / a / (L / b))) * 2; if (x < nota) { nota = x; g = [a, b]; } }
    const [a, b] = g, T = a * b, W = 640, f = Math.min(W / C, 360 / L), w = C * f, hh = L * f, x0 = (W - w) / 2;
    const plano = `<svg viewBox="0 0 ${W} ${hh + 16}" class="unifilar"><rect x="${x0 + 2}" y="8" width="${w - 4}" height="${hh}" class="sala"/>${T <= 400 ? Array.from({ length: T }, (_, i) => `<circle cx="${x0 + (w * ((i % a) + 0.5)) / a}" cy="${8 + (hh * (Math.floor(i / a) + 0.5)) / b}" r="9" class="lampada"/>`).join('') : ''}</svg>`;
    return { desenho: plano, numeros: [['Luminárias', `${T} (${a} × ${b})`], ['Mínimo calculado', dec(fluxo / n(v.fl), 1)], ['Iluminância com elas', `${dec((T * n(v.fl) * n(v.u) * n(v.d)) / C / L, 0)} lux`], ['Índice do local K', dec(K, 2)], ['Fluxo total necessário', `${dec(fluxo, 0)} lm`], ['Espaçamento', `${dec(C / a, 2)} m × ${dec(L / b, 2)} m`], ['Até a parede', `${dec(C / a / 2, 2)} m e ${dec(L / b / 2, 2)} m`], ['Potência instalada', `${mostrarValor(T * n(v.p), 'W', 4)} (${dec((T * n(v.p)) / C / L, 1)} W/m²)`]],
      notas: ['Com o K e as refletâncias, tire o fator de utilização da tabela do fabricante da luminária: ele não se calcula.'] };
  },
};

// ---- fator de potência
const fp: Ferramenta = {
  id: 'fp', nome: 'Correção do fator de potência', sobre: 'Capacitores para chegar ao fator de potência desejado e o que se ganha com isso.',
  campos: [
    { id: 'esq', rotulo: 'Rede', padrao: 'tri', opcoes: [['tri', 'Trifásica'], ['mono', 'Monofásica']] }, { id: 'p', rotulo: 'Potência ativa', padrao: 1e5, unid: 'W', min: 0.1 }, { id: 'a', rotulo: 'Fator de potência atual (indutivo)', padrao: 0.75, min: 0.01, max: 1 }, { id: 'b', rotulo: 'Fator desejado (indutivo)', padrao: 0.95, min: 0.01, max: 1 },
    { id: 'u', rotulo: 'Tensão (de linha, se trifásica)', padrao: 380, unid: 'V', min: 1 }, { id: 'f', rotulo: 'Frequência', padrao: 60, unid: 'Hz', min: 1 }, { id: 'scc', rotulo: 'Potência de curto no ponto (MVA)', padrao: 10, min: 0.001 },
  ],
  calcular: (v) => {
    const P = n(v.p), a = n(v.a), b = n(v.b), tri = v.esq === 'tri', u = n(v.u); cond(b >= a, 'O fator desejado é menor que o atual: não há o que corrigir.');
    const Q = P * (Math.tan(Math.acos(a)) - Math.tan(Math.acos(b))), w = 2 * PI * n(v.f), i = (x: number) => P / x / ((tri ? R3 : 1) * u);
    return { numeros: [['Capacitores', `${dec(Q / 1e3, 2)} kvar`], ...(tri ? [['Em triângulo, por ramo', mostrarValor(Q / 3 / (w * u * u), 'F', 4)], ['Em estrela, por fase', mostrarValor(Q / (w * u * u), 'F', 4)]] as [string, string][] : [['Capacitância', mostrarValor(Q / (w * u * u), 'F', 4)] as [string, string]]),
      ['Corrente antes', `${dec(i(a), 1)} A`], ['Corrente depois', `${dec(i(b), 1)} A`], ['Potência liberada', `${dec((P / a - P / b) / 1e3, 1)} kVA`], ['Perda nos cabos', `cai ${dec(100 * (1 - (a / b) ** 2), 1)} %`], ['Ressonância com a rede', Q ? `perto da harmônica ${dec(Math.sqrt((n(v.scc) * 1e6) / Q), 1)}` : 'sem capacitor']],
      notas: ['Se a harmônica de ressonância cair perto de 5, 7, 11 ou 13 e houver inversores na rede, use reator de dessintonia.'] };
  },
};

// ---- partida de motores
const partida: Ferramenta = {
  id: 'partida', nome: 'Partida de motor', sobre: 'Compara partida direta, estrela-triângulo, compensadora e soft-starter pela corrente, pelo torque e pela queda na rede.',
  campos: [
    { id: 'cv', rotulo: 'Potência no eixo (cv)', padrao: 50, min: 0.01 }, { id: 'u', rotulo: 'Tensão de linha', padrao: 380, unid: 'V', min: 1 }, { id: 'rend', rotulo: 'Rendimento', padrao: 0.92, min: 0.05, max: 1 }, { id: 'fp', rotulo: 'Fator de potência', padrao: 0.86, min: 0.05, max: 1 },
    { id: 'ip', rotulo: 'Ip/In da placa', padrao: 7, min: 1 }, { id: 'cp', rotulo: 'Cp/Cn da placa', padrao: 2, min: 0.01 }, { id: 'cr', rotulo: 'Torque da carga na partida (% do nominal)', padrao: 40, min: 0 }, { id: 'tap', rotulo: 'Tap da compensadora', padrao: 65, unid: '%', min: 10, max: 100 }, { id: 'us', rotulo: 'Tensão inicial do soft-starter', padrao: 50, unid: '%', min: 10, max: 100 }, { id: 'scc', rotulo: 'Potência de curto no ponto (MVA)', padrao: 5, min: 0.001 },
  ],
  calcular: (v) => {
    const u = n(v.u), In = (n(v.cv) * 735.5) / (R3 * u * n(v.rend) * n(v.fp)), zr = (u * u) / (n(v.scc) * 1e6), zm = u / R3 / (n(v.ip) * In);
    // k é a tensão no motor sobre a da rede; a corrente da linha cai com k no soft-starter e com k² nas outras.
    const linha = (nome: string, k: number, e: number) => { const zl = zm / k ** e, q = zr / (zr + zl), I = u / R3 / (zr + zl), T = n(v.cp) * (k * (1 - q)) ** 2 * 100; return [nome, `${dec(I, 0)} A`, `${dec(I / In, 2)}`, `${dec(T, 0)} %`, `${dec(q * 100, 1)} %`, T > n(v.cr) ? 'Sim' : 'Não']; };
    return { numeros: [['Corrente nominal', `${dec(In, 1)} A`], ['Corrente de partida na placa', `${dec(n(v.ip) * In, 0)} A`], ['Torque nominal com 4 polos e 60 Hz', `${dec((n(v.cv) * 735.5) / (60 * PI) , 0)} N·m, sem contar o escorregamento`]],
      tabelas: [{ titulo: 'Comparação', cabeca: ['Partida', 'Corrente na linha', 'Sobre a nominal', 'Torque sobre o nominal', 'Queda na rede', 'Vence a carga?'], linhas: [linha('Direta', 1, 0), linha('Estrela-triângulo', 1 / R3, 2), linha(`Compensadora, ${dec(n(v.tap), 0)} %`, n(v.tap) / 100, 2), linha(`Soft-starter, ${dec(n(v.us), 0)} %`, n(v.us) / 100, 1)] }],
      notas: ['Conta do primeiro instante, com a rede e o motor como reatâncias em série. A carga pode exigir mais torque ao longo da subida; confira na curva do motor. O inversor de frequência parte com cerca da corrente nominal.'] };
  },
};

// ---- relés de sobrecorrente
const CURVAS: Record<string, [number, number]> = { ni: [0.14, 0.02], mi: [13.5, 1], ei: [80, 2] };
export const tempoRele = (c: string, dial: number, m: number) => (m <= 1 ? Infinity : (dial * CURVAS[c][0]) / (m ** CURVAS[c][1] - 1));
const OPC_REL: [string, string][] = [['ni', 'Normal inversa'], ['mi', 'Muito inversa'], ['ei', 'Extremamente inversa']];
const rele: Ferramenta = {
  id: 'rele', nome: 'Relés de sobrecorrente e coordenação', sobre: 'Tempo de atuação de dois relés em série pelas curvas IEC e o intervalo entre eles.',
  campos: [
    { id: 'ca', rotulo: 'Relé da carga: curva', padrao: 'ni', opcoes: OPC_REL }, { id: 'ia', rotulo: 'Relé da carga: corrente de ajuste', padrao: 200, unid: 'A', min: 0.01 }, { id: 'da', rotulo: 'Relé da carga: dial de tempo', padrao: 0.1, min: 0.01, max: 5 },
    { id: 'cb', rotulo: 'Relé da entrada: curva', padrao: 'ni', opcoes: OPC_REL }, { id: 'ib', rotulo: 'Relé da entrada: corrente de ajuste', padrao: 400, unid: 'A', min: 0.01 }, { id: 'db', rotulo: 'Relé da entrada: dial de tempo', padrao: 0.2, min: 0.01, max: 5 },
    { id: 'icc', rotulo: 'Corrente de curto', padrao: 4000, unid: 'A', min: 0.01 }, { id: 'int', rotulo: 'Intervalo mínimo', padrao: 0.3, unid: 's', min: 0 },
  ],
  calcular: (v) => {
    const t = (r: string, i: number) => tempoRele(String(v[`c${r}`]), n(v[`d${r}`]), i / n(v[`i${r}`])), I = n(v.icc), a = t('a', I), b = t('b', I), s = (x: number) => (Number.isFinite(x) ? `${dec(x, 3)} s` : 'não atua'), hi = Math.max(I * 1.3, 3 * n(v.ib));
    const pts = (r: string): [number, number][] => curva((i) => { const x = t(r, i); return x > 5 ? NaN : x; }, Math.min(n(v.ia), n(v.ib)), hi);
    return { numeros: [['Relé da carga', s(a)], ['Relé da entrada', s(b)], ['Intervalo', Number.isFinite(b - a) ? `${dec(b - a, 3)} s` : 'sem comparação'], ['Coordenação', b - a >= n(v.int) ? 'Coordenados nessa corrente' : 'Não coordenam: aumente o dial da entrada'], ['Dial da entrada para o intervalo', Number.isFinite(a) && Number.isFinite(b) ? dec((n(v.db) * (a + n(v.int))) / b, 3) : 'sem conta']],
      graficos: [{ x: 'A', y: 's', series: [{ nome: 'Carga', pts: pts('a') }, { nome: 'Entrada', pts: pts('b') }], marcas: [a, b].filter((x) => x <= 5).map((y) => ({ x: I, y, texto: `${dec(y, 2)} s` })) }],
      notas: ['t = dial·k/((I/ajuste)^α − 1), com k e α de 0,14 e 0,02 (normal), 13,5 e 1 (muito) e 80 e 2 (extremamente inversa). O gráfico corta em 5 s.'] };
  },
};

// ---- aterramento
/** Haste vertical na superfície; as mútuas são as de hastes iguais alinhadas (formulário clássico de Kindermann). */
export function hastes(rho: number, L: number, d: number, N: number, e: number) {
  const propria = (rho / (2 * PI * L)) * Math.log((4 * L) / d), mutua = (x: number) => { const b = Math.hypot(L, x); return (rho / (4 * PI * L)) * Math.log(((b + L) ** 2 - x * x) / (x * x - (b - L) ** 2)); };
  const cada = Array.from({ length: N }, (_, i) => propria + soma(Array.from({ length: N }, (_, j) => (i === j ? 0 : mutua(Math.abs(i - j) * e)))));
  return { propria, total: 1 / soma(cada.map((r) => 1 / r)) };
}
const aterra: Ferramenta = {
  id: 'aterra', nome: 'Hastes de aterramento', sobre: 'Resistência de hastes iguais em linha e quantas são precisas para um valor.',
  campos: [
    { id: 'dado', rotulo: 'Solo', padrao: 'rho', opcoes: [['rho', 'Resistividade conhecida'], ['wenner', 'Medida pelo método de Wenner']] }, { id: 'rho', rotulo: 'Resistividade (Ω·m)', padrao: 100, min: 0.01, se: (v) => v.dado === 'rho' }, { id: 'a', rotulo: 'Distância entre as estacas', padrao: 4, unid: 'm', min: 0.01, se: (v) => v.dado === 'wenner' }, { id: 'r', rotulo: 'Resistência lida', padrao: 4, unid: 'Ω', min: 0, se: (v) => v.dado === 'wenner' },
    { id: 'l', rotulo: 'Comprimento da haste', padrao: 2.4, unid: 'm', min: 0.1 }, { id: 'd', rotulo: 'Diâmetro (mm)', padrao: 15, min: 0.1 }, { id: 'n', rotulo: 'Número de hastes', padrao: 3, min: 1, max: 50 }, { id: 'e', rotulo: 'Espaçamento', padrao: 3, unid: 'm', min: 0.1 }, { id: 'meta', rotulo: 'Resistência desejada', padrao: 10, unid: 'Ω', min: 0.001 },
  ],
  calcular: (v) => {
    const rho = v.dado === 'rho' ? n(v.rho) : 2 * PI * n(v.a) * n(v.r), N = Math.round(n(v.n)), f = (k: number) => hastes(rho, n(v.l), n(v.d) / 1000, k, n(v.e)), x = f(N), pts = Array.from({ length: Math.max(10, N) }, (_, i): [number, number] => [i + 1, f(i + 1).total]);
    let k = 1; while (k < 200 && f(k).total > n(v.meta)) k++;
    return { numeros: [['Resistividade', `${dec(rho, 1)} Ω·m`], ['Uma haste', mostrarValor(x.propria, 'Ω', 4)], [`${N} em linha`, mostrarValor(x.total, 'Ω', 4)], ['Índice de aproveitamento', dec(x.total / x.propria, 3)], ['Hastes para o valor desejado', k < 200 ? String(k) : 'mais de 200: melhore o solo ou use malha']],
      graficos: [{ x: 'hastes', y: 'Ω', series: [{ nome: 'Resistência', pts }], marcas: [{ x: N, y: x.total, texto: `${dec(x.total, 1)} Ω` }] }], notas: ['Solo de uma camada só. Meça depois de pronto: a resistividade muda com a umidade e com a época do ano.'] };
  },
};

// ---- descargas atmosféricas
const CLASSES: [string, number, number, number][] = [['I', 20, 5, 10], ['II', 30, 10, 10], ['III', 45, 15, 15], ['IV', 60, 20, 20]];
const spda: Ferramenta = {
  id: 'spda', nome: 'Proteção contra raios', sobre: 'Quantos raios por ano caem numa edificação e as medidas do sistema de proteção por classe (NBR 5419).',
  campos: [
    { id: 'l', rotulo: 'Comprimento', padrao: 40, unid: 'm', min: 0.1 }, { id: 'w', rotulo: 'Largura', padrao: 20, unid: 'm', min: 0.1 }, { id: 'h', rotulo: 'Altura', padrao: 15, unid: 'm', min: 0.1 }, { id: 'ng', rotulo: 'Raios por km² por ano', padrao: 5, min: 0 },
    { id: 'cd', rotulo: 'Vizinhança', padrao: '0.5', opcoes: [['0.25', 'Cercada de objetos mais altos'], ['0.5', 'Objetos da mesma altura ou menores'], ['1', 'Isolada'], ['2', 'Isolada no alto de um morro']] }, { id: 'cl', rotulo: 'Classe do sistema', padrao: 'III', opcoes: CLASSES.map(([c]): [string, string] => [c, c]) }, { id: 'hm', rotulo: 'Altura do captor sobre o teto', padrao: 3, unid: 'm', min: 0.01 },
  ],
  calcular: (v) => {
    const L = n(v.l), W = n(v.w), H = n(v.h), AD = L * W + 6 * H * (L + W) + 9 * PI * H * H, ND = n(v.ng) * AD * n(v.cd) * 1e-6, [, R, malha, desc] = CLASSES.find(([c]) => c === v.cl)!, hm = Math.min(n(v.hm), R);
    return { numeros: [['Área de exposição', `${dec(AD, 0)} m²`], ['Raios por ano na edificação', dec(ND, 4)], ['Em média, um a cada', ND ? `${dec(1 / ND, 0)} anos` : 'sem raios'], ['Raio da esfera rolante', `${R} m`], ['Malha do teto', `até ${malha} m × ${malha} m`], ['Descidas', `${Math.max(2, Math.ceil((2 * (L + W)) / desc))}, a cada ${desc} m`], ['Alcance do captor no teto', `${dec(Math.sqrt(2 * R * hm - hm * hm), 2)} m`]],
      tabelas: [{ titulo: 'Classes', cabeca: ['Classe', 'Esfera (m)', 'Malha (m)', 'Descidas (m)'], linhas: CLASSES.map((c) => c.map(String)) }],
      notas: ['A decisão de proteger sai da análise de risco completa da NBR 5419-2, que soma várias parcelas. O número de raios é só o começo dela.', 'O alcance é o de um mastro no método da esfera rolante, no nível do teto.'] };
  },
};

// ---- conta de energia
const tarifa: Ferramenta = {
  id: 'tarifa', nome: 'Conta de energia em média tensão', sobre: 'Monta a fatura das modalidades verde e azul, com ultrapassagem de demanda e reativo excedente.',
  campos: [
    { id: 'mod', rotulo: 'Modalidade', padrao: 'verde', opcoes: [['verde', 'Verde: uma demanda'], ['azul', 'Azul: demanda por posto']] },
    { id: 'dc', rotulo: 'Demanda contratada, fora de ponta (kW)', padrao: 300, min: 0 }, { id: 'dm', rotulo: 'Demanda medida, fora de ponta (kW)', padrao: 330, min: 0 }, { id: 'dcp', rotulo: 'Demanda contratada, ponta (kW)', padrao: 100, min: 0, se: (v) => v.mod === 'azul' }, { id: 'dmp', rotulo: 'Demanda medida, ponta (kW)', padrao: 90, min: 0, se: (v) => v.mod === 'azul' },
    { id: 'ef', rotulo: 'Consumo fora de ponta (kWh)', padrao: 60000, min: 0 }, { id: 'ep', rotulo: 'Consumo na ponta (kWh)', padrao: 5000, min: 0 }, { id: 'fp', rotulo: 'Fator de potência', padrao: 0.85, min: 0.05, max: 1 },
    { id: 'td', rotulo: 'Demanda fora de ponta (R$/kW)', padrao: 30, min: 0 }, { id: 'tdp', rotulo: 'Demanda na ponta (R$/kW)', padrao: 60, min: 0, se: (v) => v.mod === 'azul' }, { id: 'tf', rotulo: 'Energia fora de ponta (R$/kWh)', padrao: 0.4, min: 0 }, { id: 'tp', rotulo: 'Energia na ponta (R$/kWh)', padrao: 2, min: 0 }, { id: 'tr', rotulo: 'Reativo excedente (R$/kWh)', padrao: 0.3, min: 0 },
    { id: 'mult', rotulo: 'Multiplicador da ultrapassagem', padrao: 2, min: 0 }, { id: 'imp', rotulo: 'Impostos por dentro', padrao: 22, unid: '%', min: 0, max: 90 },
  ],
  calcular: (v) => {
    const linhas: [string, number][] = [], demanda = (nome: string, c: number, m: number, t: number) => { linhas.push([`Demanda ${nome}: ${dec(Math.max(c, m), 0)} kW`, Math.max(c, m) * t]); if (m > 1.05 * c) linhas.push([`Ultrapassagem ${nome}: ${dec(m - c, 0)} kW`, (m - c) * n(v.mult) * t]); };
    demanda('fora de ponta', n(v.dc), n(v.dm), n(v.td)); if (v.mod === 'azul') demanda('na ponta', n(v.dcp), n(v.dmp), n(v.tdp));
    linhas.push(['Energia fora de ponta', n(v.ef) * n(v.tf)], ['Energia na ponta', n(v.ep) * n(v.tp)]);
    const E = n(v.ef) + n(v.ep); if (n(v.fp) < 0.92) linhas.push(['Reativo excedente', E * (0.92 / n(v.fp) - 1) * n(v.tr)]);
    const sub = soma(linhas.map((l) => l[1])), total = sub / (1 - n(v.imp) / 100), real = (x: number) => `R$ ${dec(x, 2).replace(/\B(?=(\d{3})+(?!\d)(?=.*,))/g, '.')}`, pico = Math.max(n(v.dm), v.mod === 'azul' ? n(v.dmp) : 0);
    return { numeros: [['Total', real(total)], ['Preço médio', E ? `${real(total / E)} por kWh` : 'sem consumo'], ['Fator de carga', pico ? dec(E / (pico * 730), 3) : 'sem demanda']],
      tabelas: [{ titulo: 'Parcelas', cabeca: ['Item', 'Valor'], linhas: [...linhas.map(([a, b]) => [a, real(b)]), ['Impostos', real(total - sub)]] }],
      notas: ['As tarifas daqui são só exemplos redondos: ponha as da sua distribuidora, que mudam todo ano.', 'A ultrapassagem só é cobrada acima de 5 % da contratada e o fator de referência é 0,92. O reativo real é medido hora a hora; aqui entra o fator de potência médio.', 'Mês de 730 horas no fator de carga.'] };
  },
};

// ---- viabilidade
const vpl = (inv: number, a: number, i: number, anos: number, resid: number) => -inv + soma(Array.from({ length: anos }, (_, k) => a / (1 + i) ** (k + 1))) + resid / (1 + i) ** anos;
const viavel: Ferramenta = {
  id: 'viavel', nome: 'Viabilidade de um projeto de eficiência', sobre: 'Retorno simples e descontado, valor presente e taxa interna de retorno de um investimento que economiza energia.',
  campos: [
    { id: 'inv', rotulo: 'Investimento (R$)', padrao: 20000, min: 0.01 }, { id: 'p0', rotulo: 'Potência atual', padrao: 12000, unid: 'W', min: 0 }, { id: 'p1', rotulo: 'Potência depois', padrao: 5000, unid: 'W', min: 0 }, { id: 'h', rotulo: 'Horas por ano', padrao: 3000, min: 0, max: 8784 }, { id: 't', rotulo: 'Preço da energia (R$/kWh)', padrao: 0.8, min: 0 },
    { id: 'm', rotulo: 'Manutenção por ano (R$)', padrao: 0 }, { id: 'i', rotulo: 'Taxa de juros por ano', padrao: 10, unid: '%', min: 0 }, { id: 'n', rotulo: 'Vida útil (anos)', padrao: 10, min: 1, max: 60 }, { id: 'res', rotulo: 'Valor no fim (R$)', padrao: 0 },
  ],
  calcular: (v) => {
    const kwh = ((n(v.p0) - n(v.p1)) * n(v.h)) / 1e3, a = kwh * n(v.t) - n(v.m), i = n(v.i) / 100, N = Math.round(n(v.n)), inv = n(v.inv), f = (x: number) => vpl(inv, a, x, N, n(v.res)), real = (x: number) => `R$ ${dec(x, 2)}`;
    let ac = -inv, pb = Infinity; const pts: [number, number][] = [[0, -inv]]; for (let k = 1; k <= N; k++) { const d = a / (1 + i) ** k; if (ac < 0 && ac + d >= 0) pb = k - 1 - ac / d; ac += d; pts.push([k, ac]); }
    let lo = -0.99, hi = 100; if (f(lo) > 0 && f(hi) < 0) for (let k = 0; k < 100; k++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; } else lo = NaN;
    return { numeros: [['Energia economizada por ano', `${dec(kwh, 0)} kWh`], ['Economia por ano', real(a)], ['Retorno simples', a > 0 ? `${dec(inv / a, 2)} anos` : 'não se paga'], ['Retorno descontado', Number.isFinite(pb) ? `${dec(pb, 2)} anos` : 'não se paga na vida útil'], ['Valor presente líquido', real(f(i))], ['Taxa interna de retorno', Number.isNaN(lo) ? 'não existe' : `${dec(lo * 100, 2)} % ao ano`]],
      graficos: [{ x: 'anos', y: 'R$', series: [{ nome: 'Saldo descontado', pts }] }], notas: [f(i) >= 0 ? 'Com esses números o projeto rende mais que a taxa de juros.' : 'Com esses números o dinheiro rende mais parado na taxa de juros.'] };
  },
};

export const INSTALACOES: Ferramenta[] = [condutor, curto, luz, fp, partida, rele, aterra, spda, tarifa, viavel];

