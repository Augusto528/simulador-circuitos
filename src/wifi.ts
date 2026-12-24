// O outro lado do Wi-Fi do ESP32: um servidor de testes para a placa acessar e um navegador que acessa a placa. Nada sai do aparelho.
import type { Aba } from './compilador.ts';
import type { Rede } from './esp32.ts';
import { ServidorMqtt, type Cliente } from './mqtt.ts';

/** Páginas servidas pelo programa ficam em http://10.0.2.15, o endereço que a rede dá à placa. */
export const IP_PLACA = '10.0.2.15';
export interface Resposta { status: number; tipo: string; corpo: string; /** O corpo com um caractere por byte. */ bruto: string; cabecalhos: Record<string, string> }
interface Conexao { paraPlaca: number[]; daPlaca: number[]; /** Nada mais vai para a placa. */ acabou: boolean; pronto?: (r: Resposta | Error) => void; mqtt?: Cliente }

const latim = (b: number[]) => { let s = ''; for (const x of b) s += String.fromCharCode(x); return s; };
const utf8 = (s: string) => new TextDecoder().decode(Uint8Array.from(s, (c) => c.charCodeAt(0)));
const bytes = (s: string) => new TextEncoder().encode(s);

/** Uma mensagem HTTP inteira, ou null se ainda falta chegar. `fechou`: o outro lado terminou, e o que veio é tudo. */
export function lerHttp(b: number[], fechou = false): { linha: string; cab: Record<string, string>; corpo: string; bruto: string } | null {
  const s = latim(b), fim = /\r?\n\r?\n/.exec(s);
  if (!fim) return null;
  const [linha, ...resto] = s.slice(0, fim.index).split(/\r?\n/), cab: Record<string, string> = {};
  for (const l of resto) { const k = l.indexOf(':'); if (k > 0) cab[l.slice(0, k).trim().toLowerCase()] = l.slice(k + 1).trim(); }
  const pronta = (bruto: string) => ({ linha, cab, corpo: utf8(bruto), bruto });
  let corpo = s.slice(fim.index + fim[0].length);
  if (/chunked/i.test(cab['transfer-encoding'] ?? '')) {
    let r = '';
    for (;;) {
      const m = /^([0-9a-f]+)[^\n]*\n/i.exec(corpo);
      if (!m) return fechou ? pronta(r) : null;
      const n = parseInt(m[1], 16);
      if (!n) return pronta(r);
      if (corpo.length < m[0].length + n && !fechou) return null;
      r += corpo.substr(m[0].length, n); corpo = corpo.slice(m[0].length + n).replace(/^\r?\n/, '');
    }
  }
  const n = cab['content-length'];
  if (n !== undefined) { if (corpo.length < Number(n) && !fechou) return null; corpo = corpo.slice(0, Number(n)); }
  // Pedido sem tamanho não tem corpo; resposta sem tamanho vai até a conexão fechar.
  else if (/^HTTP\//.test(linha) && !fechou) return null;
  return pronta(corpo);
}

/** O servidor de testes devolve o que recebeu, para o programa conferir. */
function eco(p: NonNullable<ReturnType<typeof lerHttp>>): string {
  const [metodo, alvo = '/'] = p.linha.split(' '), u = new URL(alvo, 'http://x');
  const corpo = JSON.stringify({ metodo, caminho: u.pathname, parametros: Object.fromEntries(u.searchParams), host: p.cab.host ?? '', corpo: p.corpo });
  return `HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: ${bytes(corpo).length}\r\nConnection: close\r\n\r\n${metodo === 'HEAD' ? '' : corpo}`;
}

export class RedeSimulada implements Rede {
  private con = new Map<number, Conexao>(); private novas: number[] = []; private n = 0;
  /** Portas que a placa tentou e não existem aqui, para avisar uma vez. */
  recusadas = new Set<number>();

  readonly mqtt = new ServidorMqtt();

  private nova(c: Conexao) { do this.n = (this.n % 0xffff) + 1; while (this.con.has(this.n)); this.con.set(this.n, c); return this.n; }
  abrir(_: number, porta: number) {
    const c: Conexao = { paraPlaca: [], daPlaca: [], acabou: false };
    if (porta === 1883 || porta === 8883) c.mqtt = this.mqtt.novo((b) => c.paraPlaca.push(...b), () => { c.acabou = true; });
    else if (porta !== 80 && porta !== 443) { this.recusadas.add(porta); return 0; }
    return this.nova(c);
  }
  escrever(id: number, b: Uint8Array) {
    const c = this.con.get(id);
    if (c) { for (const x of b) c.daPlaca.push(x); this.conferir(c, false); }
    return b.length;
  }
  private conferir(c: Conexao, fechou: boolean) {
    if (c.mqtt) { if (!c.acabou) this.mqtt.receber(c.mqtt, c.daPlaca); if (fechou) this.mqtt.caiu(c.mqtt); return; }
    if (c.pronto) {
      const r = lerHttp(c.daPlaca, fechou);
      if (r) this.entregar(c, { status: Number(r.linha.split(' ')[1]) || 200, tipo: r.cab['content-type'] ?? 'text/html', corpo: r.corpo, bruto: r.bruto, cabecalhos: r.cab });
      // Muitos exemplos mandam só o HTML, sem cabeçalho nenhum.
      else if (fechou) this.entregar(c, c.daPlaca.length ? { status: 200, tipo: 'text/html', corpo: utf8(latim(c.daPlaca)), bruto: latim(c.daPlaca), cabecalhos: {} } : new Error('A placa fechou a conexão sem responder.'));
    } else if (!c.acabou) {
      const p = lerHttp(c.daPlaca);
      if (p) { c.paraPlaca.push(...bytes(eco(p))); c.acabou = true; }
    }
  }
  private entregar(c: Conexao, r: Resposta | Error) { const f = c.pronto; if (c.acabou) return; c.acabou = true; f?.(r); }
  ler(id: number, b: Uint8Array) {
    const c = this.con.get(id);
    if (!c) return 0;
    if (c.paraPlaca.length) { const x = c.paraPlaca.splice(0, b.length); b.set(x); return x.length; }
    return c.acabou ? 0 : -1;
  }
  fim(id: number) { const c = this.con.get(id); if (c) this.conferir(c, true); }
  fechar(id: number) { this.fim(id); this.con.delete(id); }
  aceitar() { const id = this.novas.shift(); return id ? (id | (80 << 16)) >>> 0 : 0; }

  /** Pede uma página à placa, na porta 80. */
  pedir(metodo: string, caminho: string, corpo = '', tipo = ''): Promise<Resposta> {
    return new Promise((ok, falha) => {
      const b = bytes(corpo), cab = `${metodo} ${caminho} HTTP/1.1\r\nHost: ${IP_PLACA}\r\nUser-Agent: Simulador\r\nAccept: */*\r\nConnection: close\r\n${b.length || metodo === 'POST' ? `Content-Type: ${tipo || 'application/x-www-form-urlencoded'}\r\nContent-Length: ${b.length}\r\n` : ''}\r\n`;
      this.novas.push(this.nova({ paraPlaca: [...bytes(cab), ...b], daPlaca: [], acabou: false, pronto: (r) => (r instanceof Error ? falha(r) : ok(r)) }));
    });
  }
}

/** Troca o ssl da placa por um que não cifra: o outro lado é este arquivo, sem certificado para conferir. As linhas do programa seguem como se fosse a conexão segura. */
// shortcut: uma conexão sem ssl nas portas 443 e 8883 também é aceita em Python; numa placa de verdade ela falha. Trocar se um dia houver TLS deste lado.
export const SSL_PY = `import network
network.WLAN(network.STA_IF)
def _f():
    import sys
    class C:
        verify_mode = 0
        check_hostname = False
        def __init__(self, *a): pass
        def wrap_socket(self, s, *a, **k): return s
        def load_verify_locations(self, *a, **k): pass
        load_cert_chain = set_ciphers = load_verify_locations
        def get_ciphers(self): return []
    class M:
        SSLContext = C
        CERT_NONE, CERT_OPTIONAL, CERT_REQUIRED = 0, 1, 2
        PROTOCOL_TLS_CLIENT, PROTOCOL_TLS_SERVER = 0, 1
        wrap_socket = lambda s, *a, **k: s
    sys.modules['ssl'] = sys.modules['tls'] = M
_f()
del _f
`;
/** O programa usa MQTT? */
export const usaMqtt = (codigo: string, abas: Aba[] = []) => [codigo, ...abas.map((a) => a.codigo)].some((c) => /mqtt|PubSubClient/i.test(c));
/** O programa usa o Wi-Fi? */
export const usaWifi = (codigo: string, abas: Aba[] = []) => [codigo, ...abas.map((a) => a.codigo)].some((c) => /^\s*(?:import|from)\s+.*\bnetwork\b/m.test(c));

/** Redes no ar: a do simulador e as que o programa procura, com a senha que ele usa. Uma por linha, como o emulador lê. */
export function redesDoPrograma(codigo: string, abas: Aba[] = [], agora = Date.now()): { texto: string; avisos: string[] } {
  const tudo = [codigo, ...abas.filter((a) => !/^arduino\d*\.py$/.test(a.nome)).map((a) => a.codigo)].join('\n'), avisos: string[] = [];
  const valor = (x = ''): string | undefined => {
    const t = x.trim().replace(/^\w+\s*=\s*/, ''), s = /^b?(["'])(.*?)\1$/.exec(t);
    if (s) return s[2];
    return /^[A-Za-z_]\w*$/.test(t) ? new RegExp(`^\\s*${t}\\s*=\\s*(?:const\\()?b?(["'])(.*?)\\1`, 'm').exec(tudo)?.[2] : undefined;
  };
  const redes = new Map<string, string>([['Simulador', ''], ['Wokwi-GUEST', '']]);
  for (const m of tudo.matchAll(/\.(?:connect|begin)\(\s*((?:"[^"\n]*"|'[^'\n]*'|[^,()\n"'])+)(?:,\s*((?:"[^"\n]*"|'[^'\n]*'|[^,()\n"'])*))?/g)) {
    const nome = valor(m[1]), senha = valor(m[2]) ?? '';
    if (!nome || nome.includes('://') || /^\s*\d+\s*$/.test(m[2] ?? '')) continue; // com um número é uma porta, não uma rede
    if (/[,\r\n]/.test(nome + senha)) { avisos.push(`A rede ${nome} tem vírgula no nome ou na senha, e o simulador não aceita. Troque no programa.`); continue; }
    if (senha && (senha.length < 8 || senha.length > 63)) { avisos.push(`A senha da rede ${nome} precisa ter de 8 a 63 letras.`); continue; }
    if (redes.size < 8 || redes.has(nome)) redes.set(nome, senha);
  }
  if (/\bAP_IF\b/.test(tudo)) avisos.push('O simulador não tem o modo em que a placa cria a própria rede (AP). Entre numa rede com WLAN(STA_IF).');
  return { texto: [...redes].map(([n, s], i) => `ssid=${n}${s && `,psk=${s}`}${i ? '' : `,epoch=${Math.floor(agora / 1000)}`}`).join('\n'), avisos };
}
