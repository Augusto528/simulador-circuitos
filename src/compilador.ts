// Compila o sketch da placa no próprio aparelho (avr-gcc em WebAssembly).
import { CHIPS } from './chips.ts';

export interface ErroLinha { linha: number; texto: string; /** Nome da aba; sem ele, o sketch. */ aba?: string }
export interface Aba { nome: string; codigo: string }
export const NOME_ABA = /^[A-Za-z_][\w-]*\.(?:h|cpp|py)$/;
type Compilado = { ok: true; hex: string; elf: Uint8Array; bytes: number; ms: number; avisos: ErroLinha[] } | { ok: false; erros: ErroLinha[]; bruto: string };

const apagar = (s: string) => s.replace(/[^\n]/g, ' ');

/**
 * Um texto só para o compilador: cada #include de uma aba vira o conteúdo dela, e os .cpp entram no fim.
 * shortcut: tudo num arquivo só, então dois .cpp não podem repetir um nome `static`, e cada .h entra uma vez; compilar em separado se isso atrapalhar.
 */
export function juntarAbas(codigo: string, abas: Aba[]): string {
  const usadas = new Set<string>();
  const abrir = (texto: string, nome: string): string => {
    // Só comentários: um #include comentado não vale.
    const vale = texto.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\\n])*"/g, (s) => (s[0] === '"' ? s : apagar(s))).split('\n');
    let n = 0;
    return texto.split('\n').map((l, i) => {
      const m = /^\s*#\s*(?:line\s+(\d+)|include\s*["<]([^">]+)[">])/.exec(vale[i]);
      if (m?.[1]) { n = Number(m[1]) - 1; return l; }
      n++;
      const a = m && abas.find((k) => k.nome === m[2]);
      if (!a) return l;
      if (usadas.has(a.nome)) return '';
      usadas.add(a.nome);
      return `#line 1 "${a.nome}"\n${abrir(a.codigo, a.nome)}\n#line ${n + 1} "${nome}"`;
    }).join('\n');
  };
  const partes = [abrir(prepararSketch(codigo), 'sketch')];
  for (const a of abas) if (a.nome.endsWith('.cpp') && !usadas.has(a.nome)) { usadas.add(a.nome); partes.push(`#line 1 "${a.nome}"\n${abrir(a.codigo, a.nome)}`); }
  if (/\b(?:at|de)tachInterrupt\s*\(/.test(partes.join('\n'))) partes.push('#include <interrupcoes.h>');
  return partes.join('\n');
}

/** Bibliotecas que o compilador só liga quando pedidas e as que liga sempre, tiradas quando o texto não as usa. */
const ADAFRUIT = /Adafruit_(?!NeoPixel)/, I2C = /Wire\.h|LiquidCrystal_I2C\.h|Adafruit_(?!NeoPixel)|VL53L0X\.h|Firmata\.h/;
const LIGADAS: Record<string, RegExp> = { Firmata: /Firmata\.h/, FirmataMarshaller: /Firmata\.h/, FirmataParser: /Firmata\.h/, Servo: /Servo\.h|Firmata\.h/, DHT: /DHT(?:_U)?\.h/, BMP085: /Adafruit_BMP085\.h/, BusIO: ADAFRUIT, I2CDevice: ADAFRUIT, SPIDevice: ADAFRUIT, Wire: I2C, twi: I2C };
export const grupos = (texto: string) => [...(/Adafruit_(?:SSD1306|GFX)\.h/.test(texto) ? ['OLED'] : []), ...(/VL53L0X\.h/.test(texto) ? ['TOF'] : []), ...Object.keys(LIGADAS).filter((k) => !LIGADAS[k].test(texto)).map((k) => `sem ${k}`)];

/** Como o Arduino IDE: declara as funções antes da primeira, para poderem ser usadas antes de escritas. */
export function prepararSketch(codigo: string): string {
  // Apaga comentários, textos e diretivas sem mudar posições.
  const limpo = codigo.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|^[ \t]*#(?:\\\r?\n|[^\n])*/gm, apagar);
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
  const re = new RegExp(`(sketch|[\\w-]+\\.(?:h|cpp)):(\\d+):\\d+: (?:fatal )?${tipo}: (.*)`, 'g');
  return [...texto.matchAll(re)].map((m) => ({ linha: Number(m[2]), texto: m[3], ...(m[1] !== 'sketch' && { aba: m[1] }) }));
}

/** O que não cabe ou não existe no ATtiny85, com a saída. */
const FORA_DO_TINY: [RegExp, string][] = [
  [/#\s*include\s*[<"]Servo\.h/, 'A biblioteca Servo usa um timer de 16 bits, que o ATtiny85 não tem.'],
  [/#\s*include\s*[<"](?:Adafruit_(?:SSD1306|GFX|BMP085|MPU6050)|VL53L0X|Firmata|SPI)\.h/, 'Esta biblioteca não cabe no ATtiny85, que tem 512 bytes de RAM. Use uma placa maior.'],
  [/\bSerial\s*\./, 'O ATtiny85 não tem porta serial. Mostre o valor num LED, num LCD por I2C ou no osciloscópio.'],
];
function foraDoTiny(sketch: string, abas: Aba[]): ErroLinha[] {
  return [{ nome: 'sketch', codigo: sketch }, ...abas].flatMap((a) => a.codigo.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, apagar).split('\n').flatMap((l, i) => FORA_DO_TINY.filter(([re]) => re.test(l)).map(([, texto]) => ({ linha: i + 1, texto, ...(a.nome !== 'sketch' && { aba: a.nome }) }))));
}

let ultimo: { codigo: string; placa: string; r: Compilado } | undefined;

export async function compilar(sketch: string, abas: Aba[] = [], tipo = 'uno'): Promise<Compilado> {
  const chip = CHIPS[tipo], placa = tipo === 'nano' ? 'uno' : tipo;
  const fora = placa === 'tiny' ? foraDoTiny(sketch, abas) : [];
  if (fora.length) return { ok: false, erros: fora, bruto: '' };
  const codigo = juntarAbas(sketch, abas);
  if (ultimo?.codigo === codigo && ultimo.placa === placa) return ultimo.r;
  const base = new URL('/avr/', location.href).href;
  const { compile } = await import(/* @vite-ignore */ `${base}index.js`);
  let r: Compilado;
  try {
    const s = await compile({ source: codigo, sensors: grupos(codigo), placa, assetsBase: base });
    const msg = s.stderr.join('\n');
    const erros = lerMensagens(msg, 'error');
    if (erros.length) r = { ok: false, erros, bruto: msg };
    else if (!s.fitsTarget) r = { ok: false, erros: [], bruto: `O programa tem ${s.flashBytes} bytes e o ${chip.placa} comporta ${chip.sketch.toLocaleString('pt-BR')}.` };
    else r = { ok: true, hex: s.hex, elf: s.elf, bytes: s.flashBytes, ms: s.timings.totalMs, avisos: lerMensagens(msg, 'warning') };
  } catch (e) {
    const bruto = String((e as Error)?.message ?? e);
    r = { ok: false, erros: lerMensagens(bruto, 'error'), bruto };
  }
  if (r.ok) ultimo = { codigo, placa, r };
  return r;
}
