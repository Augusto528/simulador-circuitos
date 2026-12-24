// Põe o MicroPython e o programa numa placa ESP de verdade. A gravação da flash fala com o carregador que vem na ROM do chip,
// no protocolo do esptool; o programa vai depois, pelo modo cru do MicroPython.
import type { Aba } from './compilador.ts';
import type { Porta, Progresso } from './gravador.ts';

/** O que muda de um chip para outro: o valor que o identifica no endereço 0x40001000, onde o firmware mora na flash e o MD5 do arquivo que vem no app. */
export const GRAVAVEIS_ESP: Record<string, { nome: string; magica: number[]; em: number; md5: string; /** Registradores do cão de guarda, na ordem: configuração, trava, o do SWD e a trava dele. */ cao?: number[] }> = {
  esp32: { nome: 'ESP32', magica: [0x00f01d83], em: 0x1000, md5: '9bc5ba8866e70b194d92af536c143070' },
  esp32s3: { nome: 'ESP32-S3', magica: [0x9], em: 0, md5: 'b29a5195ee1ffbed6cd0b6413c6e95bf', cao: [0x60008098, 0x600080b0, 0x600080b4, 0x600080b8] },
  esp32c3: { nome: 'ESP32-C3', magica: [0x6921506f, 0x1b31506f, 0x4881606f, 0x4361606f], em: 0, md5: 'a252d59b8752c739fd2eb33f34b1d571', cao: [0x60008090, 0x600080a8, 0x600080ac, 0x600080b0] },
};
const FLASH = 4 << 20, BLOCO = 0x400;
const le = (...v: number[]) => new Uint8Array(Uint32Array.from(v).buffer);
const junta = (...b: Uint8Array[]) => { const r = new Uint8Array(b.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of b) { r.set(x, i); i += x.length; } return r; };

/** O carregador da ROM: pacotes entre dois 0xC0, com 0xDB para escapar. */
class Rom {
  private p: Porta;
  constructor(p: Porta) { this.p = p; }

  private async quadro(ms: number) {
    const um = async () => (await this.p.ler(1, ms))[0], b: number[] = [];
    // Uma placa vazia reinicia sem parar e enche a serial de texto.
    for (let k = 0; await um() !== 0xc0; k++) if (k > 4096) throw new Error('sem resposta');
    for (let x = await um(); x !== 0xc0 || !b.length; x = await um()) {
      if (x === 0xdb) b.push(await um() === 0xdc ? 0xc0 : 0xdb); else if (x !== 0xc0) b.push(x);
    }
    return Uint8Array.from(b);
  }
  /** Pede e devolve o valor e os dados da resposta. */
  async pedir(op: number, dados: Uint8Array, ms = 3000, soma = 0) {
    const q = junta(Uint8Array.of(0, op, dados.length & 0xff, dados.length >> 8), le(soma), dados), s = [0xc0];
    for (const x of q) if (x === 0xc0) s.push(0xdb, 0xdc); else if (x === 0xdb) s.push(0xdb, 0xdd); else s.push(x);
    await this.p.escrever(Uint8Array.from([...s, 0xc0]));
    for (let k = 0; k < 100; k++) {
      const r = await this.quadro(ms);
      if (r.length < 10 || r[0] !== 1 || r[1] !== op) continue;
      const d = r.subarray(8), estado = d.subarray(op === MD5 && d.length >= 32 ? 32 : 0);
      if (estado[0]) throw new Error(`O carregador da placa recusou um pedido (${op.toString(16)}, erro ${estado[1]}).`);
      return { valor: new DataView(r.buffer).getUint32(4, true), dados: d };
    }
    throw new Error('A placa respondeu fora do combinado.');
  }
  ler32(onde: number) { return this.pedir(0x0a, le(onde)).then((r) => r.valor); }
  escrever32(onde: number, v: number) { return this.pedir(0x09, le(onde, v, 0xffffffff, 0)); }
}
const MD5 = 0x13;

/** Reinicia pela ligação de DTR e RTS com os pinos BOOT e EN, igual em quase toda placa; `nativa` é a USB do próprio chip. */
async function entrarNoCarregador(p: Porta, nativa: boolean) {
  if (nativa) {
    await p.sinais({ rts: false, dtr: false }); await p.esperar(100);
    await p.sinais({ dtr: true, rts: false }); await p.esperar(100);
    await p.sinais({ rts: true }); await p.sinais({ dtr: false }); await p.sinais({ rts: true }); await p.esperar(100);
    await p.sinais({ dtr: false }); await p.sinais({ rts: false });
  } else {
    await p.sinais({ dtr: false }); await p.sinais({ rts: true }); await p.esperar(100);
    await p.sinais({ dtr: true }); await p.sinais({ rts: false }); await p.esperar(50);
    await p.sinais({ dtr: false });
  }
}
async function reiniciar(p: Porta) { await p.sinais({ rts: true }); await p.esperar(200); await p.sinais({ rts: false }); await p.esperar(200); }

const comprimir = async (b: Uint8Array) => new Uint8Array(await new Response(new Blob([b as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());

/** Grava o MicroPython na flash, confere e reinicia a placa. Apaga o que estiver no começo dela. */
export async function instalarPython(p: Porta, tipo: string, firmware: Uint8Array, nativa: boolean, diz: Progresso) {
  const g = GRAVAVEIS_ESP[tipo], rom = new Rom(p), vai = await comprimir(firmware), n = Math.ceil(vai.length / BLOCO);
  for (const baud of nativa ? [115200] : [460800, 115200]) {
    diz(0, 'Procurando a placa…');
    await p.velocidade(115200);
    let ligou = false;
    for (let k = 0; k < 10 && !ligou; k++) {
      if (k % 5 === 0) await entrarNoCarregador(p, nativa);
      p.limpar();
      try { await rom.pedir(0x08, Uint8Array.from([7, 7, 0x12, 0x20, ...Array(32).fill(0x55)]), 300); ligou = true; } catch { /* insiste */ }
    }
    if (!ligou) throw new Error('A placa não entrou no modo de gravação. Segure o botão BOOT, aperte e solte o RST (ou EN), solte o BOOT e tente de novo.');
    await p.esperar(100); p.limpar(); // o carregador responde várias vezes ao primeiro pedido
    const magica = await rom.ler32(0x40001000);
    if (!g.magica.includes(magica)) {
      const outra = Object.values(GRAVAVEIS_ESP).find((x) => x.magica.includes(magica));
      throw new Error(`A placa no cabo ${outra ? `é um ${outra.nome}` : 'não é a do projeto'}, e o projeto usa um ${g.nome}. Troque a placa do projeto.`);
    }
    if (nativa && g.cao) { // pela USB do chip, o cão de guarda continua contando e reiniciaria a placa no meio
      const [conf, trava, swd, travaSwd] = g.cao;
      await rom.escrever32(trava, 0x50d83aa1); await rom.escrever32(conf, 0); await rom.escrever32(trava, 0);
      await rom.escrever32(travaSwd, 0x8f1d312a); await rom.escrever32(swd, ((await rom.ler32(swd)) | 0x80000000) >>> 0); await rom.escrever32(travaSwd, 0);
    }
    try {
      if (baud !== 115200) { await rom.pedir(0x0f, le(baud, 0)); await p.velocidade(baud); await p.esperar(50); p.limpar(); await rom.ler32(0x40001000); }
    } catch { continue; } // conversor ou cabo que não aguenta a velocidade alta
    await rom.pedir(0x0d, le(0, 0));
    await rom.pedir(0x0b, le(0, FLASH, 0x10000, 0x1000, 0x100, 0xffff));
    diz(0, 'Apagando a memória da placa…');
    await rom.pedir(0x10, le(Math.ceil(firmware.length / BLOCO) * BLOCO, n, BLOCO, g.em, ...(tipo === 'esp32' ? [] : [0])), 90e3);
    for (let i = 0; i < n; i++) {
      const b = vai.subarray(i * BLOCO, (i + 1) * BLOCO);
      await rom.pedir(0x11, junta(le(b.length, i, 0, 0), b), 15e3, b.reduce((x, y) => x ^ y, 0xef));
      diz((i + 1) / n, `Gravando o MicroPython: ${Math.round((100 * (i + 1)) / n)}%`);
    }
    diz(1, 'Conferindo…');
    const { dados } = await rom.pedir(MD5, le(g.em, firmware.length, 0, 0), 30e3);
    if (new TextDecoder().decode(dados.subarray(0, 32)).toLowerCase() !== g.md5) throw new Error('O que ficou na placa saiu diferente do MicroPython enviado. Tente de novo, de preferência com outro cabo.');
    if (tipo === 'esp32s3') await rom.pedir(0x09, le(0x6000812c, 0, 1, 0)).catch(() => {}); // senão pode voltar ao carregador ao reiniciar
    await reiniciar(p);
    return;
  }
  throw new Error('A placa parou de responder durante a gravação. Troque o cabo e tente de novo.');
}

const CTRL = { a: '\x01', b: '\x02', c: '\x03', d: '\x04' };
/** Placa ainda sem MicroPython, ou parada no carregador. */
export class SemPython extends Error {}

/** Grava os arquivos na placa e a reinicia; `main.py` roda sempre que ela liga. `chip` é o nome que o MicroPython dela informa. */
export async function enviarPython(p: Porta, chip: string, arquivos: Aba[], diz: Progresso) {
  const manda = (t: string) => p.escrever(new TextEncoder().encode(t));
  const ate = async (fim: string, ms: number) => {
    const b: number[] = [], f = [...fim].map((c) => c.charCodeAt(0));
    while (f.some((c, i) => b[b.length - f.length + i] !== c)) { if (b.length > 8192) throw new Error('sem resposta'); b.push((await p.ler(1, ms))[0]); }
    return new TextDecoder().decode(Uint8Array.from(b.slice(0, -f.length)));
  };
  /** Executa no modo cru e devolve o que o trecho imprimiu. */
  const faz = async (codigo: string) => {
    await manda(codigo + CTRL.d);
    await ate('OK', 3000);
    const saiu = await ate(CTRL.d, 10e3), erro = await ate(`${CTRL.d}>`, 3000);
    if (erro) throw new Error(`A placa recusou o programa: ${erro.trim().split(/\r?\n/).at(-1)}`);
    return saiu.trim();
  };
  diz(0, 'Chamando o MicroPython…');
  for (let k = 0; ; k++) {
    p.limpar();
    await manda(`\r${CTRL.c}${CTRL.c}`); await p.esperar(100);
    await manda(`\r${CTRL.a}`);
    try { await ate('raw REPL; CTRL-B to exit\r\n>', 1000); break; } catch (e) { if (k === 4) throw new SemPython(`O MicroPython não respondeu (${(e as Error).message}).`); }
  }
  const placa = (await faz('import sys;print(sys.implementation._machine)')).split(' with ').at(-1)!, so = (t: string) => t.replace('-', '').toUpperCase();
  if (so(placa) !== so(chip)) throw new Error(`A placa no cabo tem um ${placa}, e o projeto usa um ${chip}. Troque a placa do projeto.`);
  const dados = arquivos.map((a) => ({ nome: JSON.stringify(a.nome), b: new TextEncoder().encode(a.codigo) })), total = dados.reduce((s, a) => s + a.b.length, 0);
  let foi = 0;
  for (const { nome, b } of dados) {
    await faz(`import binascii,hashlib;f=open(${nome},'wb')`);
    // A placa guarda 260 bytes da serial e não avisa quando enche: cada pedaço cabe inteiro nela, e o próximo espera a resposta.
    for (let i = 0; i < b.length; i += 64) {
      await faz(`f.write(binascii.unhexlify('${[...b.subarray(i, i + 64)].map((x) => x.toString(16).padStart(2, '0')).join('')}'))`);
      diz((foi += Math.min(64, b.length - i)) / total, `Enviando: ${foi} de ${total} bytes`);
    }
    const resumo = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource))].map((x) => x.toString(16).padStart(2, '0')).join('');
    if (await faz(`f.close();f=open(${nome},'rb');print(binascii.hexlify(hashlib.sha256(f.read()).digest()).decode());f.close()`) !== resumo) throw new Error('O arquivo chegou diferente do enviado. Tente de novo.');
  }
  await manda(CTRL.b); await ate('>>> ', 3000);
  await manda(CTRL.d); // reinicia o Python, que roda o main.py
}
