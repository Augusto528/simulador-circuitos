// Um servidor de MQTT 3.1.1 dentro do app, para o ESP32 simulado publicar e assinar. Nada sai do aparelho.
export interface Mensagem { topico: string; texto: string; daPlaca: boolean; retida: boolean }
interface Publicacao { topico: string; dados: number[]; qos: number; reter: boolean }
/** Uma placa ligada ao servidor. `envia` leva bytes a ela e `fecha` encerra a conexão. */
export interface Cliente { envia(b: number[]): void; fecha(): void; nome?: string; vontade?: Publicacao; filtros: Map<string, number>; ids: Set<number>; vez: number }

const utf8 = (b: number[]) => new TextDecoder().decode(Uint8Array.from(b)), bytes = (s: string) => [...new TextEncoder().encode(s)];
const texto = (s: string) => { const b = bytes(s); return [b.length >> 8, b.length & 255, ...b]; };
function pacote(tipo: number, corpo: number[]): number[] {
  const n: number[] = [];
  let k = corpo.length;
  do { n.push((k & 127) | (k > 127 ? 128 : 0)); k >>= 7; } while (k);
  return [tipo, ...n, ...corpo];
}

/** O tópico combina com o filtro? `+` vale um nível e `#`, no fim, todos os que faltam. */
export function combina(filtro: string, topico: string): boolean {
  if (topico[0] === '$' && /^[+#]/.test(filtro)) return false;
  const f = filtro.split('/'), t = topico.split('/');
  for (let i = 0; i < f.length; i++) { if (f[i] === '#') return true; if (i >= t.length || (f[i] !== '+' && f[i] !== t[i])) return false; }
  return f.length === t.length;
}
const filtroBom = (f: string) => !!f && f.split('/').every((p, i, l) => p === '+' || (p === '#' ? i === l.length - 1 : !/[+#]/.test(p)));
export const topicoBom = (t: string) => !!t && !/[+#\0]/.test(t);

export class ServidorMqtt {
  private clientes = new Set<Cliente>(); private retidas = new Map<string, Publicacao>();
  /** As últimas mensagens, para a tela. */
  historico: Mensagem[] = [];
  /** Muda a cada novidade. */
  vez = 0;

  novo(envia: Cliente['envia'], fecha: Cliente['fecha']): Cliente { return { envia, fecha, filtros: new Map(), ids: new Set(), vez: 0 }; }
  get assinados() { return [...new Set([...this.clientes].flatMap((c) => [...c.filtros.keys()]))]; }
  get ligados() { return this.clientes.size; }

  /** Publica pelo app; diz quantas placas receberam. */
  publicar(topico: string, dados: string) { return this.entrega({ topico, dados: bytes(dados), qos: 0, reter: false }, false); }
  private entrega(p: Publicacao, daPlaca: boolean): number {
    if (p.reter) { if (p.dados.length) this.retidas.set(p.topico, p); else this.retidas.delete(p.topico); }
    this.historico.push({ topico: p.topico, texto: utf8(p.dados), daPlaca, retida: p.reter });
    if (this.historico.length > 200) this.historico.shift();
    this.vez++;
    let n = 0;
    for (const c of this.clientes) {
      const q = [...c.filtros].filter(([f]) => combina(f, p.topico)).map(([, k]) => k);
      if (q.length) { this.manda(c, p, Math.min(p.qos, Math.max(...q)), false); n++; }
    }
    return n;
  }
  private manda(c: Cliente, p: Publicacao, qos: number, retida: boolean) {
    const id = qos ? (c.vez = (c.vez % 0xffff) + 1) : 0;
    c.envia(pacote(0x30 | (qos << 1) | Number(retida), [...texto(p.topico), ...(qos ? [id >> 8, id & 255] : []), ...p.dados]));
  }
  /** A conexão caiu: sem despedida, o servidor publica a última vontade. */
  caiu(c: Cliente) {
    if (!this.clientes.delete(c)) return;
    this.vez++;
    const v = c.vontade; c.vontade = undefined;
    if (v) this.entrega(v, true);
  }
  private expulsa(c: Cliente) { this.caiu(c); c.fecha(); }

  /** Lê os pacotes inteiros de `b` e os tira de lá. */
  // shortcut: o servidor não derruba quem fica calado além do keep alive; precisa do relógio da simulação aqui.
  receber(c: Cliente, b: number[]) {
    for (;;) {
      let n = 0, k = 1, x = 0;
      do { if (k >= b.length) return; if (k > 4) { b.length = 0; return this.expulsa(c); } x = b[k]; n |= (x & 127) << (7 * (k - 1)); k++; } while (x & 128);
      if (b.length < k + n) return;
      const [tipo] = b, corpo = b.splice(0, k + n).slice(k);
      if (!this.trata(c, tipo, corpo)) { b.length = 0; return this.expulsa(c); }
    }
  }
  /** Falso quando o pacote quebra o protocolo e a conexão deve cair. */
  private trata(c: Cliente, tipo: number, b: number[]): boolean {
    let i = 0;
    const n2 = () => { i += 2; return ((b[i - 2] ?? 0) << 8) | (b[i - 1] ?? 0); }, campo = () => { const n = n2(); i += n; return b.slice(i - n, i); };
    const quem = tipo >> 4;
    if ((quem === 1) === this.clientes.has(c)) return false; // o CONNECT vem primeiro, e só uma vez
    switch (quem) {
      case 1: {
        const nome = utf8(campo()), nivel = b[i++], sinais = b[i++]; n2();
        if (!((nome === 'MQTT' && nivel === 4) || (nome === 'MQIsdp' && nivel === 3))) { c.envia([0x20, 2, 0, 1]); return false; }
        c.nome = utf8(campo());
        if (!c.nome && !(sinais & 2)) { c.envia([0x20, 2, 0, 2]); return false; }
        if (sinais & 4) { const topico = utf8(campo()), dados = campo(); if (!topicoBom(topico)) return false; c.vontade = { topico, dados, qos: (sinais >> 3) & 3, reter: !!(sinais & 32) }; }
        // Usuário e senha: o servidor de testes aceita qualquer um. Um nome repetido derruba a conexão antiga.
        if (c.nome) for (const o of [...this.clientes]) if (o.nome === c.nome) this.expulsa(o);
        this.clientes.add(c); this.vez++; c.envia([0x20, 2, 0, 0]);
        return true;
      }
      case 3: {
        const qos = (tipo >> 1) & 3, topico = utf8(campo()), id = qos ? n2() : 0;
        if (qos > 2 || i > b.length || !topicoBom(topico)) return false;
        const repetida = qos === 2 && c.ids.has(id);
        if (qos === 2) c.ids.add(id);
        if (qos) c.envia([qos === 1 ? 0x40 : 0x50, 2, id >> 8, id & 255]);
        if (!repetida) this.entrega({ topico, dados: b.slice(i), qos, reter: !!(tipo & 1) }, true);
        return true;
      }
      case 6: { const id = n2(); c.ids.delete(id); c.envia([0x70, 2, id >> 8, id & 255]); return true; }
      case 8: {
        const id = n2(), r: number[] = [], novos: string[] = [];
        while (i < b.length) { const f = utf8(campo()), q = Math.min(1, b[i++] ?? 0); if (filtroBom(f)) { c.filtros.set(f, q); novos.push(f); r.push(q); } else r.push(0x80); } // entrega no máximo com qos 1, o que o protocolo permite
        this.vez++; c.envia(pacote(0x90, [id >> 8, id & 255, ...r]));
        for (const p of this.retidas.values()) { const f = novos.find((k) => combina(k, p.topico)); if (f) this.manda(c, p, Math.min(p.qos, c.filtros.get(f)!), true); }
        return r.length > 0 && i === b.length;
      }
      case 10: { const id = n2(); while (i < b.length) c.filtros.delete(utf8(campo())); this.vez++; c.envia([0xb0, 2, id >> 8, id & 255]); return true; }
      case 12: c.envia([0xd0, 0]); return true;
      case 14: c.vontade = undefined; this.caiu(c); c.fecha(); return true;
      case 4: return true;
      default: return false;
    }
  }
}
