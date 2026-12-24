// Abre arquivos de fora: projeto do app, .ino, .py, diagram.json do Wokwi e o .zip que o Wokwi baixa.
import { NOME_ABA, type Aba } from './compilador.ts';
import { codigoVazio, emPython } from './exemplos.ts';
import { lerProjeto, novaPeca, novoProjeto, type Projeto } from './projeto.ts';
import { converterWokwi } from './wokwi.ts';

export interface Arquivo { nome: string; dados: Uint8Array }
export interface Importado { projeto: Projeto; avisos: string[] }

const LIMITE = 20e6;

/** Lê um .zip pelo índice que fica no fim do arquivo. Só os métodos sem compressão e deflate, que são os que existem na prática. */
export async function abrirZip(z: Uint8Array): Promise<Arquivo[]> {
  const ruim = () => new Error('Não consegui abrir o .zip: o arquivo está incompleto ou usa um formato diferente.');
  const v = new DataView(z.buffer, z.byteOffset, z.length);
  let fim = z.length - 22;
  while (fim >= 0 && v.getUint32(fim, true) !== 0x06054b50) fim--;
  if (fim < 0) throw ruim();
  const saida: Arquivo[] = [];
  let p = v.getUint32(fim + 16, true), total = 0;
  try {
    for (let n = v.getUint16(fim + 10, true); n--;) {
      if (v.getUint32(p, true) !== 0x02014b50) throw ruim();
      const cifrado = v.getUint16(p + 8, true) & 1, metodo = v.getUint16(p + 10, true), tam = v.getUint32(p + 20, true), nomeTam = v.getUint16(p + 28, true), local = v.getUint32(p + 42, true);
      const nome = new TextDecoder().decode(z.subarray(p + 46, p + 46 + nomeTam));
      p += 46 + nomeTam + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      if (nome.endsWith('/') || !/\.(json|ino|h|hpp|cpp|c|py|txt)$/i.test(nome)) continue;
      if (cifrado || (metodo !== 0 && metodo !== 8)) throw ruim();
      const de = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true), cru = z.slice(de, de + tam);
      if (cru.length !== tam) throw ruim();
      const partes: Uint8Array[] = [];
      const leitor = metodo ? new Blob([cru]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader() : new Blob([cru]).stream().getReader();
      for (let r = await leitor.read(); !r.done; r = await leitor.read()) {
        total += r.value.length;
        if (total > LIMITE) throw new Error('O .zip é grande demais para abrir aqui.');
        partes.push(r.value);
      }
      saida.push({ nome, dados: new Uint8Array(await new Blob(partes as BlobPart[]).arrayBuffer()) });
    }
  } catch (e) { throw e instanceof RangeError || e instanceof TypeError ? ruim() : e; }
  return saida;
}

/** Sketches antigos do Windows não são UTF-8. */
function texto(d: Uint8Array): string {
  let t: string;
  try { t = new TextDecoder('utf-8', { fatal: true }).decode(d); } catch { t = new TextDecoder('windows-1252').decode(d); }
  return t.replace(/\r\n?/g, '\n');
}
const base = (n: string) => n.slice(n.lastIndexOf('/') + 1);
const pasta = (n: string) => n.slice(0, n.lastIndexOf('/') + 1);
const semFim = (n: string) => base(n).replace(/\.[^.]+$/, '');

export async function importar(arquivos: Arquivo[]): Promise<Importado> {
  if (arquivos.some((a) => a.dados.length > LIMITE)) throw new Error('O arquivo é grande demais para abrir aqui.');
  let nome = '', lista: Arquivo[] = [];
  for (const a of arquivos) {
    if (a.dados[0] === 0x50 && a.dados[1] === 0x4b) { lista.push(...await abrirZip(a.dados)); nome ||= semFim(a.nome); } else lista.push(a);
  }
  // Fica a pasta mais rasa que tem o desenho ou o sketch.
  const alvo = lista.filter((a) => /(^|\/)diagram.*\.json$|\.(ino|py)$/i.test(a.nome)).sort((a, b) => a.nome.split('/').length - b.nome.split('/').length)[0];
  if (alvo) lista = lista.filter((a) => pasta(a.nome) === pasta(alvo.nome));
  const fontes = lista.map((a) => ({ nome: base(a.nome), texto: texto(a.dados) }));

  const avisos: string[] = [];
  let desenho: unknown;
  for (const f of fontes.filter((k) => /^\s*\{/.test(k.texto) && !/\.(ino|h|hpp|cpp|c|py)$/i.test(k.nome))) {
    let d: any;
    try { d = JSON.parse(f.texto); } catch { if (fontes.length === 1 || /^diagram/i.test(f.nome)) throw new Error(`Não consegui ler ${f.nome}: o JSON está quebrado.`); continue; }
    if (Array.isArray(d?.parts)) { desenho = d; nome ||= /^diagram/i.test(f.nome) ? '' : semFim(f.nome); } else if (fontes.length === 1 || d?.formato === 'simulador-projeto') return { projeto: lerProjeto(f.texto), avisos };
  }

  const inos = fontes.filter((f) => /\.ino$/i.test(f.nome)).sort((a, b) => a.nome.localeCompare(b.nome)), pys = fontes.filter((f) => /\.py$/i.test(f.nome));
  if (!desenho && !inos.length && !pys.length) throw new Error('Não achei nada que o app saiba abrir. Ele aceita projetos do app, sketches .ino, programas .py do Pico ou do ESP32, e o diagram.json ou o .zip do Wokwi.');
  // Um sketch com várias abas .ino começa pela que tem o nome da pasta, ou pela que tem o setup.
  const principal = inos.find((f) => /^sketch\.ino$/i.test(f.nome)) ?? inos.find((f) => /\bvoid\s+setup\s*\(/.test(f.texto)) ?? inos[0], main = pys.find((f) => f.nome === 'main.py') ?? pys[0];

  const c = desenho ? converterWokwi(desenho) : undefined;
  if (c) avisos.push(...c.avisos);
  const p = novoProjeto((nome || (principal && !/^sketch\.ino$/i.test(principal.nome) ? semFim(principal.nome) : '') || 'Projeto importado').slice(0, 80));
  const soPlaca = principal ? 'uno' : /\b(esp32|esp|network|espnow|ATTN_\w+|DAC|TouchPad)\b/.test(main?.texto ?? '') ? 'esp32' : 'pico';
  if (c) { p.pecas = c.pecas; p.fios = c.fios; } else p.pecas.push(novaPeca(soPlaca, 0, 0, []));
  const placa = c ? c.placa : soPlaca, python = (placa && emPython(placa)) || (!placa && !principal && !!main);
  const abas: Aba[] = [], fora: string[] = [];
  if (python) {
    p.codigo = main?.texto ?? codigoVazio('pico');
    if (principal || (c && fontes.some((f) => /\.(c|cpp)$/i.test(f.nome)))) avisos.unshift('Esta placa roda MicroPython aqui. O código em C++ deste projeto não veio: reescreva em Python ou troque a placa por um Uno.');
  } else {
    p.codigo = principal ? [principal, ...inos.filter((f) => f !== principal)].map((f) => f.texto).join('\n') : codigoVazio(placa ?? 'uno');
    if (!principal && c?.placa) avisos.push('O arquivo aberto só tem o desenho. Cole o código do sketch na aba Código.');
  }
  for (const f of fontes) {
    if (f === main && python) continue;
    if (!(python ? /\.py$/i : /\.(h|hpp|cpp|c)$/i).test(f.nome)) continue;
    if (NOME_ABA.test(f.nome) && !abas.some((a) => a.nome === f.nome)) abas.push({ nome: f.nome, codigo: f.texto }); else fora.push(f.nome);
  }
  if (fora.length) avisos.push(`Arquivos de código que o app não aceita e ficaram de fora: ${fora.join(', ')}.`);
  if (abas.length) p.abas = abas;
  if (!python && /#\s*include\s*[<"](?:WiFi|BluetoothSerial|esp_|ESP32|BLE)/.test(p.codigo)) avisos.push('O código usa recursos do ESP32, como Wi-Fi ou Bluetooth, e não compila para as placas do Arduino.');
  // Passa pela mesma conferência de um projeto do app.
  return { projeto: lerProjeto(JSON.stringify(p)), avisos };
}
