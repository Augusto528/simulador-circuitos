// Painel de depuração. No Uno: onde parou, variáveis e pinos. No 8086: passo a passo, registradores, flags, variáveis, pilha, memória e 8255. Também a cor da linguagem no editor.
import { StreamLanguage } from '@codemirror/language';
import { type EditorState, RangeSet, StateEffect, StateField, type Extension } from '@codemirror/state';
import { Decoration, EditorView, gutter, GutterMarker } from '@codemirror/view';
import type { Kit8086 } from './kit8086.ts';
import type { Uno } from './uno.ts';
import { doDos } from './montador.ts';

// ---- editor
const REG = /^(?:[abcd][xhl]|[sd]i|[sb]p|[cdes]s|ip)$/i;
const DIR = /^(?:\.\w+|org|end|ends|endp|proc|segment|section|assume|equ|db|dw|dd|dup|resb|resw|times|offset|seg|ptr|byte|word|dword|near|far|short|macro|endm|local|label|even|align|global|public|bits|%\w+|\.\.start|@data|@code)$/i;
const lingua = StreamLanguage.define({
  token(f) {
    if (f.eatSpace()) return null;
    if (f.match(/^;.*/)) return 'comment';
    if (f.match(/^'[^']*'?|^"[^"]*"?/)) return 'string';
    if (f.match(/^\d\w*/)) return 'number';
    if (f.match(/^[%.@\w?$]+/)) {
      const p = f.current();
      return DIR.test(p) ? 'typeName' : REG.test(p) ? 'atom' : f.peek() === ':' ? 'labelName' : /^\s*$/.test(f.string.slice(0, f.start)) || /:\s*$/.test(f.string.slice(0, f.start)) ? 'keyword' : null;
    }
    f.next();
    return null;
  },
  languageData: { commentTokens: { line: ';' } },
});

export const marcarLinha = StateEffect.define<number>(), trocarParada = StateEffect.define<number>();
const ATUAL = Decoration.line({ class: 'linhaAtual' });
const linhaAtual = StateField.define({
  create: () => Decoration.none,
  update(v, tr) {
    v = v.map(tr.changes);
    for (const e of tr.effects) if (e.is(marcarLinha)) v = e.value > 0 && e.value <= tr.state.doc.lines ? Decoration.set(ATUAL.range(tr.state.doc.line(e.value).from)) : Decoration.none;
    return v;
  },
  provide: (f) => EditorView.decorations.from(f),
});
class Ponto extends GutterMarker { toDOM() { return document.createTextNode('●'); } }
const PONTO = new Ponto();
export const paradas = StateField.define<RangeSet<GutterMarker>>({
  create: () => RangeSet.empty,
  update(v, tr) {
    v = v.map(tr.changes);
    for (const e of tr.effects) if (e.is(trocarParada)) {
      let havia = false;
      v.between(e.value, e.value, () => { havia = true; });
      v = v.update(havia ? { filter: (de) => de !== e.value } : { add: [PONTO.range(e.value)] });
    }
    return v;
  },
});
/** Linhas com ponto de parada. */
export function linhasParadas(e: EditorState): Set<number> {
  const r = new Set<number>(), campo = e.field(paradas, false);
  campo?.between(0, e.doc.length, (de) => { r.add(e.doc.lineAt(de).number); });
  return r;
}
/** Pontos de parada ao lado do número e a linha onde o programa parou. */
export const depuravel: Extension = [linhaAtual, paradas, gutter({
  class: 'cm-paradas', markers: (v) => v.state.field(paradas), initialSpacer: () => PONTO,
  domEventHandlers: { click(v, l) { v.dispatch({ effects: trocarParada.of(l.from) }); return true; } },
})];
export const assembly: Extension = [lingua, depuravel];

// ---- painel
const hex = (n: number, d = 4) => n.toString(16).toUpperCase().padStart(d, '0');
const NOMES = ['AX', 'BX', 'CX', 'DX', 'SI', 'DI', 'BP', 'SP', 'CS', 'DS', 'SS', 'ES', 'IP'];
const FLAGS: [string, 'cf' | 'zf' | 'sf' | 'of' | 'pf' | 'af' | 'if' | 'df' | 'tf', string][] = [
  ['CF', 'cf', 'Vai-um'], ['ZF', 'zf', 'Zero'], ['SF', 'sf', 'Sinal'], ['OF', 'of', 'Estouro com sinal'], ['PF', 'pf', 'Paridade par'], ['AF', 'af', 'Vai-um do meio byte'], ['IF', 'if', 'Interrupção ligada'], ['DF', 'df', 'Direção'], ['TF', 'tf', 'Passo a passo']];

export class Tela8086 {
  private raiz: HTMLElement;
  private antes: number[] = [];
  private mudou: boolean[] = [];
  private estado: HTMLElement; private regs: HTMLElement[] = []; private flags: HTMLElement[] = []; private mem: HTMLElement; private portas: HTMLElement;
  private ver: HTMLSelectElement; private end: HTMLInputElement;
  private kit: Kit8086 | undefined;

  constructor(raiz: HTMLElement) {
    this.raiz = raiz;
    const g = raiz.querySelector('.regs')!, f = raiz.querySelector('.flags')!;
    for (const n of NOMES) { const d = document.createElement('div'), b = document.createElement('b'), v = document.createElement('span'); b.textContent = n; d.append(b, v); g.append(d); this.regs.push(v); }
    for (const [n, , t] of FLAGS) { const s = document.createElement('span'); s.textContent = n; s.title = t; f.append(s); this.flags.push(s); }
    this.estado = raiz.querySelector('.estado')!; this.mem = raiz.querySelector('.mem')!; this.portas = raiz.querySelector('.portas')!;
    this.ver = raiz.querySelector('select')!; this.end = raiz.querySelector('input')!;
    this.ver.onchange = () => { this.end.hidden = this.ver.value !== 'end'; this.desenhar(this.kit); };
    this.end.onchange = () => this.desenhar(this.kit);
  }

  /** Marca o valor atual como ponto de comparação: o que mudar depois aparece destacado. */
  desenhar(kit: Kit8086 | undefined, passo = false) {
    this.kit = kit;
    this.raiz.toggleAttribute('data-parado', !kit);
    if (!kit) { this.antes = []; this.estado.textContent = 'Toque em Passo para começar pela primeira instrução, ou em Rodar.'; this.regs.forEach((v) => { v.textContent = '····'; v.className = ''; }); this.flags.forEach((v) => { v.className = ''; }); this.mem.textContent = ''; this.portas.textContent = ''; return; }
    const c = kit.cpu, r = c.r, s = c.s, v = [r[0], r[3], r[1], r[2], r[6], r[7], r[5], r[4], s[1], s[3], s[2], s[0], c.ip, ...FLAGS.map(([, k]) => c[k])];
    if (passo || !this.antes.length) { this.mudou = v.map((x, i) => this.antes.length > 0 && x !== this.antes[i]); this.antes = v; }
    else if (!kit.pausada) { this.mudou = []; this.antes = v; }
    this.regs.forEach((e, i) => { e.textContent = hex(v[i]); e.className = this.mudou[i] ? 'mudou' : ''; e.title = `${v[i]}${v[i] > 32767 ? ` ou ${v[i] - 65536} com sinal` : ''}`; });
    this.flags.forEach((e, i) => { e.className = `${v[NOMES.length + i] ? 'um' : ''} ${this.mudou[NOMES.length + i] ? 'mudou' : ''}`; });
    this.estado.textContent = kit.fim || (kit.esperando ? 'Esperando uma tecla. Escreva no campo da saída.' : c.parada ? 'Parado em HLT, esperando uma interrupção.' : kit.pausada ? `Parado antes da linha ${kit.linha || '?'}.` : 'Rodando.');
    this.portas.textContent = ['A', 'B', 'C'].map((n, p) => { const e = kit.ppi.entradas(p); return `P${n} ${e === 255 ? 'entrada' : e ? 'metade entrada' : 'saída'} ${hex(kit.ppi.ler(p), 2)}h ${kit.ppi.ler(p).toString(2).padStart(8, '0')}`; }).concat(this.chips(kit)).join('\n');
    this.mem.textContent = this.memoria(kit);
  }

  private chips({ pic, pit, usart, ppi }: Kit8086): string[] {
    if (!pic || !pit || !usart) return [];
    return [`8255 grupo A modo ${ppi.modoA}, B modo ${ppi.modoB}`, `8259 ${pic.pronto ? `vetor ${hex(pic.base, 2)}h` : 'sem iniciar'} IRR ${hex(pic.irr, 2)}h ISR ${hex(pic.isr, 2)}h IMR ${hex(pic.imr, 2)}h`,
      ...pit.k.map((c, i) => `8253 contador ${i} ${c.modo < 0 ? 'sem modo' : `modo ${c.modo} ${String(c.valor).padStart(5)} OUT ${+c.saida}`}`), `8251 ${usart.resumo} status ${hex(usart.status, 2)}h`];
  }

  /** Uno: linha onde parou, nível dos pinos e variáveis globais. */
  desenharUno(u: Uno | undefined) {
    this.raiz.toggleAttribute('data-parado', !u);
    const l = u?.linha;
    this.estado.textContent = !u ? 'Toque no número de uma linha para marcar uma parada, ou em Passo para começar pela primeira.'
      : u.pausada ? (l ? `Parado antes da linha ${l.linha}${l.aba === 'sketch' ? '' : ` de ${l.aba}`}.` : 'Parado dentro de uma função do Arduino.') : 'Rodando.';
    const pino = (p: string) => { const { v, r } = u!.saida(p); return `${/^\d+$/.test(p) ? `D${p}` : p}`.padEnd(4) + (r > 1e4 ? (v ? 'pull-up' : 'entrada') : v ? 'HIGH' : 'LOW').padEnd(8); };
    const pinos = u ? Object.keys(u.chip.pinos).sort((a, b) => Number(isNaN(+a)) - Number(isNaN(+b)) || a.localeCompare(b, 'pt', { numeric: true })) : [], L = Math.ceil(pinos.length / 3);
    this.portas.textContent = Array.from({ length: L }, (_, i) => pinos.filter((_, k) => k % L === i).map(pino).join(' ')).join('\n');
    const v = u?.depuracao?.mostrar((e, n) => new DataView(u.cpu.data.buffer, u.cpu.data.byteOffset + e, n), u.cpu.data.length) ?? [];
    this.mem.textContent = !u ? '' : v.length ? v.join('\n') : 'O sketch não tem variáveis globais. As locais não aparecem aqui.';
  }

  private memoria(k: Kit8086): string {
    const c = k.cpu;
    if (this.ver.value === 'var') {
      const l = k.prog.simbolos.filter((s) => s.tam);
      if (!l.length) return 'O programa não tem variáveis com nome.';
      return l.slice(0, 200).map((s) => {
        const b = Array.from({ length: 8 }, (_, i) => c.ler8(s.seg, s.off + i)), x = s.tam === 1 ? b[0] : s.tam === 2 ? c.ler16(s.seg, s.off) : c.ler16(s.seg, s.off) + c.ler16(s.seg, s.off + 2) * 65536;
        return `${s.nome.padEnd(10)} ${hex(x, 2 * s.tam)}h  ${String(x).padEnd(6)} ${s.tam === 1 ? b.map(letra).join('') : ''}`.trimEnd();
      }).join('\n');
    }
    if (this.ver.value === 'pilha') {
      const n = Math.min(24, (0x10000 - c.r[4]) >> 1, Math.max(0, (k.prog.sp - c.r[4]) >> 1) || 0);
      return n ? Array.from({ length: n }, (_, i) => `${hex(c.s[2])}:${hex(c.r[4] + 2 * i)}  ${hex(c.ler16(c.s[2], c.r[4] + 2 * i))}h${i ? '' : '  ← SP'}`).join('\n') : 'Pilha vazia.';
    }
    const t = this.end.value.trim().toUpperCase().replace(/H$/, ''), m = /^(?:([0-9A-F]{1,4}|[CDES]S):)?([0-9A-F]{1,4}|[ABCD]X|[SD]I|[SB]P)$/.exec(t);
    if (!m) return 'Escreva um endereço como DS:0000, 0700:0100 ou DS:SI.';
    const val = (x: string): number => { const i = NOMES.indexOf(x); return i < 0 ? parseInt(x, 16) : parseInt(this.regs[i].textContent!, 16); };
    const seg = val(m[1] ?? 'DS'), off = val(m[2]);
    return Array.from({ length: 16 }, (_, l) => { const b = Array.from({ length: 8 }, (_, i) => c.ler8(seg, off + 8 * l + i)); return `${hex(seg)}:${hex((off + 8 * l) & 0xffff)}  ${b.map((x) => hex(x, 2)).join(' ')}  ${b.map(letra).join('')}`; }).join('\n');
  }
}
const letra = (b: number) => (b < 32 || b === 127 ? '.' : doDos(b));
