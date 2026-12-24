import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lerAjustes, OPCOES, TEMAS } from '../src/ajustes.ts';
import { simplificar } from '../src/esquema.ts';
import { CORES_FIO, escreverProjeto, exemploBlink, lerProjeto } from '../src/projeto.ts';

test('ajustes: padrão, tema da versão antiga e valores estranhos', () => {
  const padrao = lerAjustes(null);
  assert.equal(padrao.tema, 'auto'); assert.equal(padrao.passo, '20');
  assert.equal(lerAjustes(null, 'escuro').tema, 'escuro');
  assert.deepEqual(lerAjustes('{"tema":"x","letra":3,"passo":null,"outra":1}'), padrao);
  for (const t of ['não é json', 'null', '7', '[]']) assert.deepEqual(lerAjustes(t), padrao);
  assert.equal(lerAjustes('{"tema":"nord"}', 'claro').tema, 'nord');
  assert.deepEqual(OPCOES.corFio.slice(2), Object.keys(CORES_FIO));
});

test('todo tema tem contraste de leitura', () => {
  const css = ['src/estilo.css', 'src/temas.css'].map((f) => readFileSync(f, 'utf8')).join('\n');
  const vars = (sel: string) => Object.fromEntries([...(css.split(`${sel} {`)[1] ?? assert.fail(sel)).split('}')[0].matchAll(/--([\w-]+): (#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
  const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contraste = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const erros: string[] = [];
  for (const [k, , base] of TEMAS) {
    const v: Record<string, string> = { ...vars(':root, [data-tema=claro]'), ...(base === 'escuro' && vars('[data-tema=escuro]')), ...(k !== base && vars(`[data-paleta=${k}]`)) };
    const pares = [...['tinta', 'suave', 'acento', 'certo', 'errado', 'leitura', 'c-chave', 'c-tipo', 'c-texto', 'c-num', 'c-nota', 'c-nome'].map((c) => [c, 'painel']),
      ['tinta', 'papel'], ['suave', 'papel'], ['tinta', 'painel2'], ['suave', 'painel2'], ['tinta', 'acento-fundo'], ['tinta', 'erro-fundo'], ['claro', 'casca'], ['claro2', 'casca'], ['claro', 'casca2'], ['claro', 'manta'], ['claro', 'verde'], ['claro', 'vermelho']];
    for (const [a, b] of pares) { const c = contraste(v[a], v[b]); if (c < 4.5) erros.push(`${k}: ${a} em ${b} ${c.toFixed(2)}`); }
    if (contraste(v.fio, v.papel) < 3) erros.push(`${k}: fio`);
  }
  assert.deepEqual(erros, []);
});

test('fio à mão livre: simplifica o traço sem mudar a forma e vai no arquivo', () => {
  const reta = Array.from({ length: 50 }, (_, i): [number, number] => [i, 0]);
  assert.deepEqual(simplificar(reta, 2), [[0, 0], [49, 0]]);
  assert.deepEqual(simplificar([[0, 0], [10, 0.5], [20, 0], [20, 20]], 2), [[0, 0], [20, 0], [20, 20]]);
  assert.equal(simplificar([[0, 0], [30, 30], [0, 0]], 2).length, 3); // volta ao começo
  const p = exemploBlink(); p.fios[0].livre = true;
  assert.deepEqual(lerProjeto(escreverProjeto(p)).fios, p.fios);
});
