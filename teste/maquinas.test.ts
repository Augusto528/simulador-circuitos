// Máquinas trifásicas no tempo contra o circuito equivalente em regime.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { regime } from '../src/maquina.ts';
import { dadosInducao, TIPOS } from '../src/pecas.ts';
import { Simulacao } from '../src/simulacao.ts';
import { montar, perto } from './util.ts';

const rede = (tipo: string, v: Record<string, number | string>, u = 220) => montar([['trifasica', { u }], ['amperimetro', { modo: 'rms' }], ['wattimetro'], ['wattimetro'], ['wattimetro'], [tipo, v]],
  ['trifasica1.A amperimetro1.+', 'amperimetro1.− wattimetro1.I+', 'trifasica1.B wattimetro2.I+', 'trifasica1.C wattimetro3.I+', ...['U', 'V', 'W'].flatMap((k, i) => [`wattimetro${i + 1}.I− ${tipo}1.${k}`, `wattimetro${i + 1}.V+ wattimetro${i + 1}.I+`, `wattimetro${i + 1}.V− trifasica1.N`])]);
const estado = (s: Simulacao, tipo: string) => ({ n: s.tensao(`${tipo}1`, 'rpm') * 1000, T: s.tensao(`${tipo}1`, 'T'), I: s.leitura('amperimetro1'), P: [1, 2, 3].reduce((a, k) => a + s.leitura(`wattimetro${k}`), 0) });
const media = (s: Simulacao, tipo: string, t0: number) => { s.rodar(t0); let T = 0, n = 0; for (let k = 1; k <= 200; k++) { s.rodar(t0 + k / 1200); T += s.tensao(`${tipo}1`, 'T') / 200; n += (s.tensao(`${tipo}1`, 'rpm') * 1000) / 200; } return { ...estado(s, tipo), T, n }; };
const dados = (v: Record<string, number | string> = {}) => dadosInducao({ ...Object.fromEntries(TIPOS.inducao.campos.map((c) => [c.id, c.padrao])), ...v });

test('motor de indução: vazio, carga, Δ e geração batem com o circuito equivalente', () => {
  for (const v of [{ carga: 0 }, { carga: 11.9 }, { carga: 11.9, lig: 'D' }, { carga: -12 }] as Record<string, number | string>[]) {
    const u = v.lig ? 220 / Math.sqrt(3) : 220, m = media(new Simulacao(rede('inducao', v, u)), 'inducao', 2.5), s = 1 - m.n / 1800;
    const r = regime(dados(v), 220 / Math.sqrt(3), 60, s);
    perto(m.T, Number(v.carga), 0.1); perto(m.T, r.torque, 0.15); perto(m.I, r.i * (v.lig ? Math.sqrt(3) : 1), 0.08); perto(m.P, r.pEnt, Math.abs(r.pEnt) * 0.02 + 6);
  }
});

test('partida: corrente e torque de rotor parado', () => {
  const m = media(new Simulacao(rede('inducao', { j: 1e6 })), 'inducao', 0.4), r = regime(dados(), 220 / Math.sqrt(3), 60, 1);
  perto(m.T, r.torque, 0.5); perto(m.I, r.i, 0.3); assert.ok(Math.abs(m.n) < 1);
});

test('fase trocada inverte o sentido', () => {
  const p = rede('inducao', {}); p.pecas.find((q) => q.id === 'trifasica1')!.v.seq = 'acb';
  perto(media(new Simulacao(p), 'inducao', 2).n, -1800, 5);
});

test('síncrona: potência 3·V·E·sen δ/Xs, velocidade presa à rede e perda de sincronismo', () => {
  const V = 220 / Math.sqrt(3), ws = 60 * Math.PI, max = (3 * V * V) / 5 / ws; // E = V, Xs = 5 Ω
  const d = Math.asin(30 / max), m = media(new Simulacao(rede('sincrona', { carga: 30, r1: 1e-3 })), 'sincrona', 3);
  perto(m.n, 1800, 0.5); perto(m.T, 30, 0.1); perto(m.I, (2 * V * Math.sin(d / 2)) / 5, 0.05); perto(m.P, 30 * ws, 40);
  const g = media(new Simulacao(rede('sincrona', { carga: -30, r1: 1e-3 })), 'sincrona', 3); perto(g.P, -30 * ws, 40);
  const fora = media(new Simulacao(rede('sincrona', { carga: max * 1.3, r1: 1e-3 })), 'sincrona', 3).n; assert.ok(fora < 1790, String(fora));
  // Superexcitada em vazio: a corrente é (E − V)/Xs, capacitiva.
  perto(media(new Simulacao(rede('sincrona', { e: 330 })), 'sincrona', 3).I, (0.5 * V) / 5, 0.05);
});
