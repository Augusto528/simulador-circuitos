// 8255 com aperto de mão, 8259, 8253 e 8251 no kit 8086 completo. Tempos contra a folha de dados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { doDos, montar as asm } from '../src/montador.ts';
import { Pic8259, Pit8253, Ppi8255 } from '../src/perifericos8086.ts';
import { Simulacao } from '../src/simulacao.ts';
import { montar, perto } from './util.ts';

function sim(pecas: Parameters<typeof montar>[0], fios: string[], codigo: string, kit: Record<string, string> = {}) {
  const r = asm(codigo); assert.ok(r.ok, r.ok ? '' : JSON.stringify(r.erros));
  const s = new Simulacao(montar([['m8086c', kit], ...pecas], fios.map((f) => f.replaceAll('kit', 'm8086c1'))), r.prog), t = { s, k: s.kit!, saida: '' };
  t.k.aoEnviar = (b) => { t.saida += doDos(b); };
  return t;
}
/** Instantes em que um pino do kit muda, em µs. */
function bordas(k: ReturnType<typeof sim>['k'], pino: string) {
  const e: number[] = [], antes = k.aoMudar; let v = k.saida(pino).v;
  k.aoMudar = () => { const a = k.saida(pino).v; if (a !== v) { v = a; e.push(k.tempo * 1e6); } antes(); };
  return e;
}

test('8253: os seis modos, contagem ímpar, BCD, trava de leitura e GATE', () => {
  const novo = (c: number, ...n: number[]) => { const p = new Pit8253(1e6); p.escrever(3, c); n.forEach((b) => p.escrever(0, b)); return p; };
  const onda = (p: Pit8253, n: number, de = 0) => Array.from({ length: n }, (_, i) => { p.ate((de + i + 1.5) / 1e6); return +p.k[0].saida; }).join('');
  assert.equal(onda(novo(0x10, 4), 8), '00001111'); // modo 0: sobe N + 1 pulsos depois da escrita
  assert.equal(onda(novo(0x14, 4), 12), '111011101110'); // modo 2: um pulso baixo a cada 4
  assert.equal(onda(novo(0x16, 5), 12), '111001110011'); // modo 3 ímpar: 3 altos e 2 baixos
  assert.equal(onda(novo(0x18, 3), 8), '11101111'); // modo 4: um pulso baixo, N + 1 depois
  const m = novo(0x12, 3); assert.equal(onda(m, 3), '111'); m.k[0].gate(false); m.k[0].gate(true); assert.equal(onda(m, 5, 3), '00011'); // modo 1: 3 pulsos
  const s5 = novo(0x1a, 3); s5.k[0].gate(false); s5.k[0].gate(true); assert.equal(onda(s5, 6), '111011');
  const b = novo(0x31, 0x00, 0x10); b.ate(2.5e-6); b.escrever(3, 0); b.ate(9.5e-6); assert.deepEqual([b.ler(0), b.ler(0)], [0x99, 0x09]); // BCD 1000 − 1, preso
  assert.deepEqual([b.ler(0), b.ler(0)], [0x92, 0x09]);
  const g = novo(0x14, 4); onda(g, 2); g.k[0].gate(false); assert.equal(onda(g, 5, 2), '11111'); g.k[0].gate(true); assert.equal(onda(g, 5, 7), '11101');
});

test('8255: aperto de mão nos modos 1 e 2', () => {
  const p = new Ppi8255(), pc = (b: number, v: boolean) => p.pino(2, 1 << b, v), porA = (v: number) => { for (let i = 0; i < 8; i++) p.pino(0, 1 << i, !!(v >> i & 1)); };
  p.escrever(3, 0xb0); p.escrever(3, 9); // A entrada no modo 1; INTE em PC4
  porA(0x5a); pc(4, false); assert.equal(p.fora(2), 0x20); pc(4, true); assert.equal(p.fora(2), 0x28); porA(0xff); // STB prende o dado, IBF e INTR sobem
  assert.equal(p.ver(2) & 0x38, 0x38); assert.equal(p.ler(0), 0x5a); assert.equal(p.fora(2), 0);
  p.escrever(3, 0xa0); p.escrever(3, 13); assert.equal(p.fora(2), 0x88); // A saída: OBF em repouso e INTR pedindo o primeiro byte
  p.escrever(0, 0x33); assert.equal(p.fora(2), 0); pc(6, false); assert.equal(p.fora(2), 0x80); pc(6, true); assert.equal(p.fora(2), 0x88);
  p.escrever(3, 0x86); p.escrever(3, 5); p.pino(1, 1, true); pc(2, false); pc(2, true); assert.equal(p.fora(2), 3); assert.equal(p.ler(1), 1); assert.equal(p.fora(2), 0); // B entrada
  p.escrever(3, 0xc0); assert.equal(p.entradas(0), 0xff); p.escrever(0, 0x77); assert.equal(p.fora(2), 0); pc(6, false); assert.equal(p.entradas(0), 0); assert.equal(p.fora(0), 0x77); pc(6, true); assert.equal(p.entradas(0), 0xff); // modo 2: só fala durante o ACK
  porA(0x21); pc(4, false); pc(4, true); assert.equal(p.ler(0), 0x21);
});

test('8259: prioridade, máscara, EOI, rodízio e consulta', () => {
  const p = new Pic8259(), pulso = (k: number) => { p.pino(k, false); p.pino(k, true); };
  pulso(1); assert.equal(p.pedido, -1); // sem ICW nada passa
  p.escrever(0, 0x13); p.escrever(1, 0x40); p.escrever(1, 1); p.escrever(1, 0x20);
  pulso(3); pulso(5); assert.equal(p.atender(), 0x43); assert.equal(p.pedido, -1); // 5 está mascarado
  pulso(6); assert.equal(p.pedido, -1); pulso(1); assert.equal(p.atender(), 0x41); // 1 interrompe 3; 6 espera
  p.escrever(0, 0x0b); assert.equal(p.ler(0), 0x0a); p.escrever(0, 0x20); assert.equal(p.ler(0), 8); p.escrever(0, 0x63); assert.equal(p.atender(), 0x46);
  p.escrever(0, 0xa0); pulso(6); pulso(7); assert.equal(p.pedido, 7); // depois do rodízio, 6 é o último
  p.escrever(0, 0x0c); assert.equal(p.ler(0), 0x87);
});

const TEMPO = `org 100h
mov ax,2520h
mov dx,offset rot
int 21h
mov al,13h
out 20h,al
mov al,20h
out 21h,al
mov al,1
out 21h,al
mov al,0feh
out 21h,al
mov al,34h
out 43h,al
mov al,0e8h
out 40h,al
mov al,3
out 40h,al
xor bx,bx
sti
fim: hlt
jmp fim
rot: inc bx
mov al,20h
out 20h,al
iret`;
test('8253 no IR0 do 8259 interrompe a cada 1000 pulsos, e o 8253 divide em cascata por fio', () => {
  const { s, k } = sim([], ['kit.OUT0 kit.IR0', 'kit.OUT0 kit.CLK1'], TEMPO.replace('xor bx,bx', 'mov al,56h\nout 43h,al\nmov al,4\nout 41h,al\nxor bx,bx')), e = bordas(k, 'OUT0'), f = bordas(k, 'OUT1');
  s.rodar(0.0205);
  assert.equal(k.fim, ''); assert.equal(k.cpu.r[3], 20); assert.deepEqual([...k.avisos], []);
  for (let i = 3; i < 15; i++) perto(e[i + 2] - e[i], 1000, 1e-6);
  for (let i = 2; i < 6; i++) perto(f[i + 1] - f[i], 2000, 1e-6); // modo 3 com 4: meio período de 2 pulsos de 1 ms
});

test('8251: quadro 8E1 a 9600 no fio, laço TXD com RXD, tela e erro de escrita cedo', () => {
  const COD = `org 100h
xor al,al
out 81h,al
out 81h,al
out 81h,al
mov al,40h
out 81h,al
mov al,7eh
out 81h,al
mov al,5
out 81h,al
mov si,offset msg
envia: in al,81h
test al,1
jz envia
lodsb
out 80h,al
volta: in al,81h
test al,2
jz volta
in al,80h
mov dl,al
mov ah,2
int 21h
cmp dl,'K'
jne envia
mov ah,4ch
int 21h
msg db 'OK'`;
  const t = sim([], ['kit.TXD kit.RXD'], COD), e = bordas(t.k, 'TXD');
  t.s.rodar(0.01); assert.match(t.k.fim, /terminado/); assert.equal([...t.saida].sort().join(''), 'KKOO'); // o byte aparece ao sair e pelo INT 21h
  // 'O' = 4Fh, do bit 0 para cima: 11110010, cinco uns; paridade par = 1.
  const b = 1e6 / 9600; [1, 5, 7, 8, 9].forEach((n, i) => perto(e[i + 1] - e[0], n * b, 1e-3));
  assert.equal(t.k.usart!.status & 0x38, 0);
  const u = sim([], [], COD); u.s.rodar(0.005); assert.equal(u.saida, 'O'); u.k.receber(new TextEncoder().encode('zK')); u.s.rodar(0.02); assert.match(u.k.fim, /terminado/); assert.equal([...u.saida].sort().join(''), 'KKOz');
  const g = sim([], [], 'mov al,1\nout 80h,al\nhlt'); g.s.rodar(0.001); assert.match([...g.k.avisos][0], /palavra de modo/);
});
