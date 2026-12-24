// Calculadoras de comunicações: modulação analógica e digital, códigos de linha e tráfego.
import { bessel } from './espectro.ts';
import type { Ferramenta } from './ferramentas.ts';
import { curva, dec, ErroFerramenta } from './ferramentasEnergia.ts';
import { mostrarValor } from './valor.ts';

const PI = Math.PI, n = (x: number | string) => Number(x), val = (x: number, u: string) => mostrarValor(x, u, 4), cond = (ok: boolean, m: string) => { if (!ok) throw new ErroFerramenta(m); };
/** Q(x), área da cauda da gaussiana, por Simpson em cima da forma de Craig. */
export function Q(x: number): number { if (x < 0) return 1 - Q(-x); if (x === 0) return 0.5; const N = 200; let s = 0; for (let i = 0; i <= N; i++) { const t = (PI / 2) * (i / N), f = i ? Math.exp((-x * x) / (2 * Math.sin(t) ** 2)) : 0; s += f * (i === 0 || i === N ? 1 : i % 2 ? 4 : 2); } return (s * (PI / 2 / N)) / 3 / PI; }
const riscas = (l: [number, number][]): [number, number][] => l.sort((a, b) => a[0] - b[0]).flatMap(([f, a]): [number, number][] => [[f, 0], [f, a], [f, 0]]);

const modula: Ferramenta = {
  id: 'modula', nome: 'Modulação AM e FM', sobre: 'Onda no tempo, espectro, banda e potência de AM, DSB, SSB e FM com um tom.',
  campos: [{ id: 'tipo', rotulo: 'Modulação', padrao: 'am', opcoes: [['am', 'AM com portadora'], ['dsb', 'DSB, sem portadora'], ['ssb', 'SSB, banda superior'], ['fm', 'FM']] }, { id: 'ac', rotulo: 'Amplitude da portadora', padrao: 10, unid: 'V', min: 1e-6 }, { id: 'fc', rotulo: 'Portadora', padrao: 1e5, unid: 'Hz', min: 1 }, { id: 'fm', rotulo: 'Tom da mensagem', padrao: 5e3, unid: 'Hz', min: 1e-3 }, { id: 'm', rotulo: 'Índice AM', padrao: 0.5, min: 0, max: 5, se: (v) => v.tipo === 'am' }, { id: 'df', rotulo: 'Desvio de frequência', padrao: 15e3, unid: 'Hz', min: 0, se: (v) => v.tipo === 'fm' }, { id: 'r', rotulo: 'Carga', padrao: 50, unid: 'Ω', min: 1e-3 }],
  calcular: (v) => {
    const A = n(v.ac), fc = n(v.fc), fm = n(v.fm), m = n(v.m), tipo = String(v.tipo), beta = n(v.df) / fm, w = 2 * PI; cond(fc >= 4 * fm, 'A portadora precisa ser pelo menos 4 vezes a frequência da mensagem para o gráfico fazer sentido.'); cond(tipo !== 'fm' || beta <= 100, 'Índice de FM acima de 100: diminua o desvio.');
    const s = (t: number) => tipo === 'am' ? A * (1 + m * Math.cos(w * fm * t)) * Math.cos(w * fc * t) : tipo === 'dsb' ? A * Math.cos(w * fm * t) * Math.cos(w * fc * t) : tipo === 'ssb' ? (A / 2) * Math.cos(w * (fc + fm) * t) : A * Math.cos(w * fc * t + beta * Math.sin(w * fm * t));
    const L: [number, number][] = tipo === 'am' ? [[fc, A], [fc - fm, (m * A) / 2], [fc + fm, (m * A) / 2]] : tipo === 'dsb' ? [[fc - fm, A / 2], [fc + fm, A / 2]] : tipo === 'ssb' ? [[fc + fm, A / 2]] : Array.from({ length: 2 * Math.ceil(beta + 4) + 1 }, (_, i): [number, number] => { const k = i - Math.ceil(beta + 4); return [fc + k * fm, A * Math.abs(bessel(Math.abs(k), beta))]; }).filter((l) => l[1] > 1e-3 * A);
    const P = L.reduce((a, l) => a + l[1] ** 2 / 2 / n(v.r), 0), banda = tipo === 'ssb' ? fm : tipo === 'fm' ? 2 * (n(v.df) + fm) : 2 * fm, esc = fc >= 1e6 ? 1e6 : fc >= 1e3 ? 1e3 : 1, u = fc >= 1e6 ? 'MHz' : fc >= 1e3 ? 'kHz' : 'Hz', et = 1e3, util = L.filter((l) => l[0] !== fc).reduce((a, l) => a + l[1] ** 2 / 2 / n(v.r), 0);
    return { numeros: [['Banda', `${val(banda, 'Hz')}${tipo === 'fm' ? ', regra de Carson' : ''}`], ['Potência total', val(P, 'W')], ...(tipo === 'am' ? [['Potência na portadora', val((A * A) / 2 / n(v.r), 'W')], ['Eficiência', `${dec((100 * util) / P, 1)} %`], ['Detector de envoltória', m <= 1 ? 'recupera a mensagem' : 'distorce: sobremodulação']] : tipo === 'fm' ? [['Índice β', dec(beta, 3)], ['Raias acima de 1 %', String(L.filter((l) => l[1] > 0.01 * A).length)]] : [['Detecção', 'só síncrona, com portadora local']]) as [string, string][]],
      graficos: [{ x: 'ms', y: 'V', series: [{ nome: 'Modulada', pts: curva((t) => s(t / et), 0, (2 * et) / fm, Math.min(6000, Math.ceil((2 * fc) / fm) * 24)) }] }, { x: u, y: 'V', series: [{ nome: 'Espectro', pts: riscas([[(fc - 1.3 * Math.max(banda, 2 * fm)) / esc, 0], [(fc + 1.3 * Math.max(banda, 2 * fm)) / esc, 0], ...L.map(([f, a]): [number, number] => [f / esc, a])]) }] }],
      notas: ['O segundo gráfico é o espectro de amplitude, um traço por raia. Na FM as raias são as funções de Bessel, Jₖ(β).'] };
  },
};

/** Probabilidade de erro de bit em função de Eb/N0 (vezes), com código de Gray nas de vários níveis. */
export function erroBit(tipo: string, e: number) {
  if (tipo === 'bpsk' || tipo === 'qpsk') return Q(Math.sqrt(2 * e)); if (tipo === 'fsk' || tipo === 'ook') return Q(Math.sqrt(e)); if (tipo === 'fskn') return Math.exp(-e / 2) / 2;
  const M = Number(tipo.slice(1)), k = Math.log2(M); return tipo[0] === 'p' ? (2 / k) * Q(Math.sqrt(2 * k * e) * Math.sin(PI / M)) : (4 / k) * (1 - 1 / Math.sqrt(M)) * Q(Math.sqrt((3 * k * e) / (M - 1)));
}
const NIVEIS: Record<string, number> = { bpsk: 1, qpsk: 2, p8: 3, q16: 4, q64: 6, q256: 8, fsk: 1, fskn: 1, ook: 1 };
const DIG: [string, string][] = [['bpsk', 'BPSK'], ['qpsk', 'QPSK'], ['p8', '8-PSK'], ['q16', '16-QAM'], ['q64', '64-QAM'], ['q256', '256-QAM'], ['ook', 'ASK liga e desliga, coerente'], ['fsk', 'FSK coerente'], ['fskn', 'FSK não coerente']];
function constelacao(tipo: string) {
  const M = 2 ** NIVEIS[tipo], p: [number, number][] = tipo === 'bpsk' ? [[-1, 0], [1, 0]] : tipo === 'ook' ? [[0, 0], [1, 0]] : tipo.startsWith('fsk') ? [[1, 0], [0, 1]] : tipo === 'qpsk' || tipo === 'p8' ? Array.from({ length: M }, (_, i) => { const a = (2 * PI * (i + (M === 4 ? 0.5 : 0))) / M; return [Math.cos(a), Math.sin(a)]; }) : Array.from({ length: M }, (_, i) => { const L = Math.sqrt(M); return [(2 * (i % L)) / (L - 1) - 1, (2 * Math.floor(i / L)) / (L - 1) - 1]; });
  return `<svg viewBox="0 0 640 300" class="unifilar"><path d="M180 150H460M320 10V290" class="ramal"/>${p.map(([x, y]) => `<circle cx="${320 + 120 * x}" cy="${150 - 120 * y}" r="${M > 64 ? 3.5 : 7}" class="lampada"/>`).join('')}</svg>`;
}
const digital: Ferramenta = {
  id: 'digital', nome: 'Modulação digital e taxa de erro', sobre: 'Constelação, erro de bit, banda e eficiência de PSK, QAM, FSK e ASK em ruído gaussiano.',
  campos: [{ id: 'tipo', rotulo: 'Modulação', padrao: 'q16', opcoes: DIG }, { id: 'eb', rotulo: 'Eb/N0 (dB)', padrao: 10, min: -10, max: 40 }, { id: 'rb', rotulo: 'Taxa (bit/s)', padrao: 1e6, min: 1 }, { id: 'ro', rotulo: 'Fator de decaimento', padrao: 0.25, min: 0, max: 1 }],
  calcular: (v) => {
    const t = String(v.tipo), k = NIVEIS[t], e = 10 ** (n(v.eb) / 10), pb = erroBit(t, e), rs = n(v.rb) / k, banda = (t.startsWith('fsk') ? 2 : 1) * rs * (1 + n(v.ro)); let lo = -10, hi = 40; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (erroBit(t, 10 ** (m / 10)) > 1e-5) lo = m; else hi = m; }
    const log = (q: string) => curva((x) => { const y = Math.log10(erroBit(q, 10 ** (x / 10))); return y < -9 ? NaN : y; }, 0, 24);
    return { desenho: constelacao(t), numeros: [['Erro de bit', pb < 1e-15 ? 'abaixo de 10^−15' : `${dec(pb / 10 ** Math.floor(Math.log10(pb)), 2)}·10^${dec(Math.floor(Math.log10(pb)), 0)}`], ['Símbolos por segundo', `${val(rs, 'Bd')}`], ['Banda ocupada', val(banda, 'Hz')], ['Eficiência', `${dec(n(v.rb) / banda, 2)} bit/s por Hz`], ['Relação sinal-ruído na banda', `${dec(n(v.eb) + 10 * Math.log10(n(v.rb) / banda), 2)} dB`], ['Eb/N0 para erro de 10^−5', `${dec(hi, 2)} dB`]],
      graficos: [{ x: 'dB', y: '', series: [{ nome: DIG.find((d) => d[0] === t)![1], pts: log(t) }, ...(t === 'qpsk' || t === 'bpsk' ? [] : [{ nome: 'QPSK', pts: log('qpsk') }])], marcas: pb > 1e-9 ? [{ x: Math.min(24, Math.max(0, n(v.eb))), y: Math.log10(pb), texto: 'aqui' }] : [] }], notas: ['O gráfico mostra o expoente de 10 do erro: −5 é um bit errado em cem mil. PSK de 8 fases e QAM usam a aproximação de vizinho mais próximo com código de Gray, boa para erros pequenos.'] };
  },
};

/** Níveis de cada meio bit no código de linha. */
export function codigoLinha(tipo: string, bits: number[]) {
  let ultimo = -1, nivel = -1; return bits.flatMap((b) => { if (tipo === 'nrz') return [b, b]; if (tipo === 'polar') return [2 * b - 1, 2 * b - 1]; if (tipo === 'rz') return [b, 0]; if (tipo === 'man') return b ? [1, -1] : [-1, 1]; if (tipo === 'nrzi') { if (b) nivel = -nivel; return [nivel, nivel]; } if (b) { ultimo = -ultimo; return [ultimo, ultimo]; } return [0, 0]; });
}
const LINHA: [string, string][] = [['nrz', 'NRZ unipolar'], ['polar', 'NRZ polar'], ['nrzi', 'NRZI: troca no 1'], ['rz', 'RZ unipolar'], ['ami', 'AMI bipolar'], ['man', 'Manchester']];
const codigo: Ferramenta = {
  id: 'codigo', nome: 'Códigos de linha', sobre: 'Forma de onda de uma sequência de bits, nível médio, transições e banda.',
  campos: [{ id: 'tipo', rotulo: 'Código', padrao: 'man', opcoes: LINHA }, { id: 'bits', rotulo: 'Oito bits, em decimal (0 a 255)', padrao: 178, min: 0, max: 255 }, { id: 'a', rotulo: 'Amplitude', padrao: 5, unid: 'V', min: 0 }, { id: 'rb', rotulo: 'Taxa (bit/s)', padrao: 9600, min: 1 }],
  calcular: (v) => {
    const b = Array.from({ length: 8 }, (_, i) => (Math.round(n(v.bits)) >> (7 - i)) & 1), l = codigoLinha(String(v.tipo), b).map((x) => x * n(v.a)), nulo = (v.tipo === 'man' || v.tipo === 'rz' ? 2 : 1) * n(v.rb);
    return { numeros: [['Bits', b.join('')], ['Valor médio', val(l.reduce((a, x) => a + x, 0) / 16, 'V')], ['Transições', String(l.filter((x, i) => i && x !== l[i - 1]).length)], ['Primeiro nulo do espectro', val(nulo, 'Hz')], ['Relógio na própria onda', v.tipo === 'man' ? 'sempre' : v.tipo === 'rz' || v.tipo === 'ami' || v.tipo === 'nrzi' ? 'só nos bits 1' : 'só quando o bit muda']],
      graficos: [{ x: 'bits', y: 'V', series: [{ nome: 'Linha', pts: l.flatMap((x, i): [number, number][] => [[i / 2, x], [(i + 1) / 2, x]]) }] }], notas: ['No Manchester daqui o 1 desce no meio do bit; a norma Ethernet usa o contrário.'] };
  },
};

export const erlangB = (A: number, N: number) => { let b = 1; for (let k = 1; k <= N; k++) b = (A * b) / (k + A * b); return b; };
const trafego: Ferramenta = {
  id: 'trafego', nome: 'Tráfego e filas', sobre: 'Bloqueio de chamadas por Erlang B e atraso numa fila de pacotes M/M/1.',
  campos: [{ id: 'mod', rotulo: 'Modelo', padrao: 'b', opcoes: [['b', 'Circuitos: Erlang B'], ['q', 'Pacotes: M/M/1']] }, { id: 'c', rotulo: 'Chamadas por hora', padrao: 200, min: 0, se: (v) => v.mod === 'b' }, { id: 't', rotulo: 'Duração média (minutos)', padrao: 3, min: 0, se: (v) => v.mod === 'b' }, { id: 'n', rotulo: 'Canais', padrao: 15, min: 1, max: 2000, se: (v) => v.mod === 'b' }, { id: 'meta', rotulo: 'Bloqueio aceito', padrao: 2, unid: '%', min: 0.0001, max: 99, se: (v) => v.mod === 'b' },
    { id: 'p', rotulo: 'Pacotes por segundo', padrao: 800, min: 0, se: (v) => v.mod === 'q' }, { id: 'l', rotulo: 'Tamanho médio (bytes)', padrao: 1000, min: 1, se: (v) => v.mod === 'q' }, { id: 'r', rotulo: 'Taxa do enlace (bit/s)', padrao: 1e7, min: 1, se: (v) => v.mod === 'q' }],
  calcular: (v) => {
    if (v.mod === 'b') { const A = (n(v.c) * n(v.t)) / 60, N = Math.round(n(v.n)), B = erlangB(A, N); let k = 1; while (k < 5000 && erlangB(A, k) > n(v.meta) / 100) k++; return { numeros: [['Tráfego oferecido', `${dec(A, 2)} erlang`], ['Bloqueio', `${dec(100 * B, 3)} %`], ['Tráfego que passa', `${dec(A * (1 - B), 2)} erlang`], ['Uso de cada canal', `${dec((100 * A * (1 - B)) / N, 1)} %`], ['Canais para o bloqueio aceito', String(k)]], graficos: [{ x: 'canais', y: '%', series: [{ nome: 'Bloqueio', pts: Array.from({ length: Math.max(N, k) + 5 }, (_, i): [number, number] => [i + 1, 100 * erlangB(A, i + 1)]) }], marcas: [{ x: N, y: 100 * B, texto: `${dec(100 * B, 1)} %` }] }], notas: ['Chegadas ao acaso; quem acha tudo ocupado desiste.'] }; }
    const mu = n(v.r) / (8 * n(v.l)), ro = n(v.p) / mu; cond(ro < 1, `O enlace só dá conta de ${dec(mu, 0)} pacotes por segundo: a fila cresce sem parar.`);
    return { numeros: [['Uso do enlace', `${dec(100 * ro, 1)} %`], ['Atraso médio, com a transmissão', val(1 / (mu - n(v.p)), 's')], ['Só na fila', val(ro / (mu - n(v.p)), 's')], ['Pacotes no sistema, em média', dec(ro / (1 - ro), 2)], ['Tempo de transmissão', val(1 / mu, 's')]], graficos: [{ x: '% de uso', y: 'ms', series: [{ nome: 'Atraso', pts: curva((x) => 1e3 / (mu * (1 - x / 100)), 0, 97) }], marcas: ro <= 0.97 ? [{ x: 100 * ro, y: 1e3 / (mu - n(v.p)), texto: 'aqui' }] : [] }], notas: ['Chegadas ao acaso e tamanhos variados (exponenciais), uma fila só e sem limite.'] };
  },
};

export const SINAL: Ferramenta[] = [modula, digital, codigo, trafego];
