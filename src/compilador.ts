// Compila o sketch do Uno no próprio aparelho (avr-gcc em WebAssembly).
export interface ErroLinha { linha: number; texto: string }
export type Compilado = { ok: true; hex: string; bytes: number; ms: number; avisos: ErroLinha[] } | { ok: false; erros: ErroLinha[]; bruto: string };

/** Como o Arduino IDE: declara as funções antes da primeira, para poderem ser usadas antes de escritas. */
export function prepararSketch(codigo: string): string {
  // Apaga comentários, textos e diretivas sem mudar posições.
  const limpo = codigo.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|^[ \t]*#(?:\\\r?\n|[^\n])*/gm, (s) => s.replace(/[^\n]/g, ' '));
  let nivel = 0, raso = '';
  for (const c of limpo) {
    if (c === '}') nivel--;
    raso += nivel === 0 || c === '\n' ? c : ' ';
    if (c === '{') nivel++;
  }
  const re = /(?:^|[;}])[ \t\r\n]*((?:[A-Za-z_][\w:]*[\s*&]+)+[A-Za-z_]\w*\s*\([^;{}()=]*\))\s*\{/gm;
  const prots: string[] = [];
  let primeira = -1;
  for (let m; (m = re.exec(raso)); ) {
    re.lastIndex = m.index + m[0].length;
    if (/^(?:struct|class|enum|union|namespace|extern|typedef|template)\b/.test(m[1])) continue;
    if (primeira < 0) primeira = m.index + m[0].indexOf(m[1]);
    prots.push(m[1].replace(/\s+/g, ' ') + ';');
  }
  const cab = '#include <Arduino.h>\n';
  if (primeira < 0) return `${cab}#line 1 "sketch"\n${codigo}`;
  const linha = codigo.slice(0, primeira).split('\n').length;
  return `${cab}#line 1 "sketch"\n${codigo.slice(0, primeira)}\n${prots.join('\n')}\n#line ${linha} "sketch"\n${codigo.slice(primeira)}`;
}

export function lerMensagens(texto: string, tipo: 'error' | 'warning'): ErroLinha[] {
  const re = new RegExp(`sketch:(\\d+):\\d+: (?:fatal )?${tipo}: (.*)`, 'g');
  return [...texto.matchAll(re)].map((m) => ({ linha: Number(m[1]), texto: m[2] }));
}

let ultimo: { codigo: string; r: Compilado } | undefined;

export async function compilar(codigo: string): Promise<Compilado> {
  if (ultimo?.codigo === codigo) return ultimo.r;
  const base = new URL('/avr/', location.href).href;
  const { compile } = await import(/* @vite-ignore */ `${base}index.js`);
  let r: Compilado;
  try {
    const s = await compile({ source: prepararSketch(codigo), assetsBase: base });
    const msg = s.stderr.join('\n');
    const erros = lerMensagens(msg, 'error');
    if (erros.length) r = { ok: false, erros, bruto: msg };
    else if (!s.fitsTarget) r = { ok: false, erros: [], bruto: `O programa tem ${s.flashBytes} bytes e o Uno comporta 32.256.` };
    else r = { ok: true, hex: s.hex, bytes: s.flashBytes, ms: s.timings.totalMs, avisos: lerMensagens(msg, 'warning') };
  } catch (e) {
    const bruto = String((e as Error)?.message ?? e);
    r = { ok: false, erros: lerMensagens(bruto, 'error'), bruto };
  }
  if (r.ok) ultimo = { codigo, r };
  return r;
}
