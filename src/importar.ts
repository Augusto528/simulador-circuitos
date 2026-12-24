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
  // O celular às vezes salva "main.ino (1)" ou "main.ino.txt".
  lista = lista.map((a) => ({ ...a, nome: a.nome.replace(/(\.(?:ino|py|cpp|c|hpp|h))(?: ?\(\d+\))?(?:\.txt)?$/i, '$1') }));
  // Ficam a pasta mais rasa do desenho e a do código, que pode ser outra, como src/. O nome do arquivo não importa, só a extensão.
  const rasa = (e: RegExp) => lista.filter((a) => e.test(a.nome)).sort((a, b) => a.nome.split('/').length - b.nome.split('/').length)[0];
  const desenhado = rasa(/(^|\/)diagram[^/]*\.json$/i), junto = desenhado && lista.some((a) => /\.(ino|py|cpp)$/i.test(a.nome) && pasta(a.nome) === pasta(desenhado.nome));
  const pastas = [desenhado, junto ? undefined : rasa(/\.(ino|py)$/i) ?? rasa(/\.cpp$/i)].flatMap((a) => (a ? [pasta(a.nome)] : []));
  if (pastas.length) lista = lista.filter((a) => pastas.includes(pasta(a.nome)));
  const fontes = lista.map((a) => ({ nome: base(a.nome), texto: texto(a.dados) }));

  const avisos: string[] = [];
  let desenho: unknown;
  for (const f of fontes.filter((k) => /^\s*\{/.test(k.texto) && !/\.(ino|h|hpp|cpp|c|py)$/i.test(k.nome))) {
    let d: any;
    try { d = JSON.parse(f.texto); } catch { if (fontes.length === 1 || /^diagram/i.test(f.nome)) throw new Error(`Não consegui ler ${f.nome}: o JSON está quebrado.`); continue; }
    if (Array.isArray(d?.parts)) { desenho = d; nome ||= /^diagram/i.test(f.nome) ? '' : semFim(f.nome); } else if (fontes.length === 1 || d?.formato === 'simulador-projeto') return { projeto: lerProjeto(f.texto), avisos };
  }

  const inos = fontes.filter((f) => /\.ino$/i.test(f.nome)).sort((a, b) => a.nome.localeCompare(b.nome)), pys = fontes.filter((f) => /\.py$/i.test(f.nome));
  const temSetup = (f: { texto: string }) => /\bvoid\s+setup\s*\(/.test(f.texto), cpps = inos.length ? [] : fontes.filter((f) => /\.cpp$/i.test(f.nome) && temSetup(f));
  if (!desenho && !inos.length && !pys.length && !cpps.length) throw new Error('Não achei nada que o app saiba abrir. Ele aceita projetos do app, sketches .ino ou .cpp, programas .py do Pico ou do ESP32, e o diagram.json ou o .zip do Wokwi.');
  // Com mais de um candidato, o nome desempata: sketch, main ou o do projeto. Outro .ino só entra como aba se não tiver o próprio setup.
  const nomes = ['sketch', 'main', nome.toLowerCase()], preferido = <T extends { nome: string }>(l: T[]) => nomes.flatMap((n) => l.filter((f) => semFim(f.nome).toLowerCase() === n))[0] ?? l[0];
  const comSetup = inos.filter(temSetup), principal = preferido(comSetup.length ? comSetup : inos) ?? preferido(cpps), abasIno = inos.filter((f) => f !== principal && !temSetup(f));
  const importado = (f: { nome: string }) => pys.some((k) => k !== f && new RegExp(`^\\s*(?:import|from)\\s+${semFim(f.nome).replace(/\W/g, '\\$&')}\\b`, 'm').test(k.texto));
  const main = pys.find((f) => f.nome.toLowerCase() === 'main.py') ?? preferido(pys.filter((f) => !importado(f))) ?? pys[0];

  const c = desenho ? converterWokwi(desenho) : undefined;
  if (c) avisos.push(...c.avisos);
  const p = novoProjeto((nome || (principal && !/^sketch\.ino$/i.test(principal.nome) ? semFim(principal.nome) : '') || 'Projeto importado').slice(0, 80));
  const soPlaca = principal ? (/\b(?:ledc[A-Z]\w+|touchRead|dacWrite)\s*\(|#\s*include\s*[<"](?:WiFi|WebServer|HTTPClient|ESP32Servo)\.h/.test(principal.texto) ? 'esp32' : 'uno') : /\b(esp32|esp|network|espnow|ATTN_\w+|DAC|TouchPad)\b/.test(main?.texto ?? '') ? 'esp32' : 'pico';
  if (c) { p.pecas = c.pecas; p.fios = c.fios; } else p.pecas.push(novaPeca(soPlaca, 0, 0, []));
  const placa = c ? c.placa : soPlaca, ino = !!placa && emPython(placa) && !!principal && !main, python = !ino && ((placa && emPython(placa)) || (!placa && !principal && !!main));
  const abas: Aba[] = [], fora = python ? [] : inos.filter((f) => f !== principal && !abasIno.includes(f)).map((f) => f.nome);
  if (python) {
    p.codigo = main?.texto ?? codigoVazio('pico');
    if (principal || (c && fontes.some((f) => /\.(c|cpp)$/i.test(f.nome)))) avisos.unshift('Esta placa roda MicroPython aqui, e o projeto já traz um programa em Python. O código em C++ dele não veio.');
  } else {
    p.codigo = principal ? [principal, ...abasIno].map((f) => f.texto).join('\n') : codigoVazio(placa ?? 'uno');
    if (ino) avisos.unshift('Esta placa roda MicroPython aqui. O sketch do Arduino é traduzido ao tocar em Rodar; o que não tiver tradução aparece com o número da linha.');
    if (!principal && c?.placa) avisos.push('O arquivo aberto só tem o desenho. Cole o código do sketch na aba Código.');
  }
  for (const f of fontes) {
    if (f === (python ? main : principal)) continue;
    if (!(python ? /\.py$/i : /\.(h|hpp|cpp|c)$/i).test(f.nome)) continue;
    if (NOME_ABA.test(f.nome) && !abas.some((a) => a.nome === f.nome)) abas.push({ nome: f.nome, codigo: f.texto }); else fora.push(f.nome);
  }
  if (fora.length) avisos.push(`Arquivos de código que ficaram de fora, por não serem aceitos ou por serem outro sketch: ${fora.join(', ')}.`);
  if (abas.length) p.abas = abas;
  if (!python && !ino && /#\s*include\s*[<"](?:WiFi|BluetoothSerial|esp_|ESP32|BLE)/.test(p.codigo)) avisos.push('O código usa recursos do ESP32, como Wi-Fi ou Bluetooth, e não compila para as placas do Arduino.');
  // Passa pela mesma conferência de um projeto do app.
  return { projeto: lerProjeto(JSON.stringify(p)), avisos };
}
