// Kit 8086 dentro do circuito: 8255, interrupções, DOS, tempo e pontos de parada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EXEMPLOS } from '../src/exemplos.ts';
import { doDos, montar as asm } from '../src/montador.ts';
import { Simulacao } from '../src/simulacao.ts';
import { montar, perto } from './util.ts';

function sim(pecas: Parameters<typeof montar>[0], fios: string[], codigo: string, kit: Record<string, string> = {}) {
  const r = asm(codigo); assert.ok(r.ok, r.ok ? '' : JSON.stringify(r.erros));
  const s = new Simulacao(montar([['m8086', kit], ...pecas], fios.map((f) => f.replaceAll('kit', 'm80861'))), r.prog), t = { s, k: s.kit!, saida: '' };
  t.k.aoEnviar = (b) => { t.saida += doDos(b); };
  return t;
}

test('chaves na porta B acendem os LEDs da porta A, com o 8255 em endereços pares ou seguidos', () => {
  for (const [base, passo, n] of [['96', '1', ['60h', '61h', '63h']], ['128', '2', ['80h', '82h', '86h']]] as const) {
    const { s } = sim([['chave'], ['resistor', { r: 10000 }], ['resistor', { r: 470 }], ['led'], ['resistor', { r: 470 }], ['led']],
      ['kit.5V chave1.a', 'chave1.b kit.PB0', 'resistor1.a kit.PB0', 'resistor1.b kit.GND', 'kit.PA0 resistor2.a', 'resistor2.b led1.a', 'led1.b kit.GND', 'kit.PA1 resistor3.a', 'resistor3.b led2.a', 'led2.b kit.GND'],
      `mov al,82h\nout ${n[2]},al\nvolta: in al,${n[1]}\nand al,1\njz solta\nmov al,2\nsolta: xor al,1\nout ${n[0]},al\njmp volta`, { base, passo });
    s.rodar(0.01); s.medir(); s.rodar(0.02); s.medir();
    // LED vermelho: 1,9 V com 20 mA; pela porta de 150 Ω + 470 Ω passam uns 5 mA.
    assert.ok(s.corrente('led1') > 0.004 && s.corrente('led2') < 1e-6, `${s.corrente('led1')}`);
    const c = (s as unknown as { p: { pecas: { id: string; v: Record<string, number> }[] } }).p.pecas.find((q) => q.id === 'chave1')!; c.v.on = 1; s.atualizar('chave1');
    s.rodar(0.03); s.medir(); s.rodar(0.04); s.medir();
    assert.ok(s.corrente('led2') > 0.004 && s.corrente('led1') > 0.004); // 2 xor 1 = 3
    assert.equal(s.avisos.size, 0);
  }
});

test('liga e desliga bit da porta C; tempo de um laço pelos ciclos do manual', () => {
  // MOV r,imm 4 + LOOP 17·999 + 5; dois OUT de 10 e dois MOV de 4.
  const { s, k } = sim([], [], 'mov al,80h\nout 63h,al\nmov al,0fh\nout 63h,al\nmov cx,1000\nespera: loop espera\nmov al,0eh\nout 63h,al\nhlt');
  const mudou: number[] = []; const antes = k.aoMudar; k.aoMudar = () => { antes(); mudou.push(k.cpu.ciclos); };
  s.rodar(0.001); assert.equal(k.ppi.saida[2], 0x80);
  s.rodar(0.01); assert.equal(k.ppi.saida[2], 0); assert.equal(mudou[2] - mudou[1], 4 + 17 * 999 + 5 + 4 + 10); perto(k.tempo, 0.01, 1e-5);
});

test('INTR por borda chama a rotina gravada com INT 21h/25h; NMI sem rotina explica', () => {
  const cod = 'org 100h\nmov ax,2508h\nmov dx,offset rot\nint 21h\nsti\nxor bx,bx\nfim: hlt\njmp fim\nrot: inc bx\niret';
  const { s, k } = sim([['gerador', { onda: 'quadrada', amp: 2.5, dc: 2.5, f: 100 }]], ['gerador1.+ kit.INTR', 'gerador1.− kit.GND'], cod);
  s.rodar(0.0505); assert.equal(k.fim, ''); assert.ok(k.cpu.r[3] >= 4 && k.cpu.r[3] <= 6, `${k.cpu.r[3]}`);
  const b = sim([['gerador', { onda: 'quadrada', amp: 2.5, dc: 2.5, f: 100 }]], ['gerador1.+ kit.NMI', 'gerador1.− kit.GND'], cod);
  b.s.rodar(0.05); assert.match(b.k.fim, /NMI.*02h/);
});

test('DOS: texto, tecla com espera, linha inteira e fim; ajuda nos erros comuns', () => {
  const t = sim([], [], ".model small\n.stack\n.data\nm db 'Olá$'\nb db 5,?,5 dup(?)\n.code\nini: mov ax,@data\nmov ds,ax\nmov ah,9\nlea dx,m\nint 21h\nmov ah,1\nint 21h\nmov cl,al\nmov ah,0ah\nlea dx,b\nint 21h\nmov ch,b+1\nmov ax,4c00h\nint 21h\nend ini");
  t.s.rodar(0.01); assert.equal(t.saida, 'Olá'); assert.ok(t.k.esperando);
  t.k.receber(new TextEncoder().encode('xabcdefg')); t.s.rodar(0.02); assert.equal(t.saida, 'Oláxabcd'); assert.ok(t.k.esperando);
  t.k.receber(Uint8Array.of(13)); t.s.rodar(0.03); assert.equal(t.k.fim, 'Programa terminado.'); assert.equal(t.k.cpu.r[1], 0x0400 | 120);
  const fim = (c: string) => { const x = sim([], [], c); x.s.rodar(0.05); return x.k.fim; };
  assert.match(fim('mov ax,1\nmov bl,0\ndiv bl'), /Divisão por zero.*linha 3/); assert.match(fim('nop'), /saiu do código depois da linha 1/);
  assert.match(fim('mov ah,9\nmov dx,8000h\nint 21h'), /"\$"/); assert.equal(fim('ret'), 'Programa terminado.'); assert.match(fim('int 70h'), /INT 70h/);
  const p = sim([], [], 'in al,10h\nhlt'); p.s.rodar(0.001); p.s.medir(); assert.match([...p.s.avisos][0], /60h, 61h, 62h, 63h/);
});

test('ponto de parada, passo a passo e continuar', () => {
  const { s, k } = sim([], [], 'mov cx,3\nv: inc ax\nloop v\nhlt');
  k.paradas = new Set([2]); s.rodar(0.01); assert.ok(k.pausada); assert.equal(k.linha, 2); assert.equal(k.cpu.r[0], 0);
  s.passo(); assert.equal(k.linha, 3); assert.equal(k.cpu.r[0], 1); perto(s.circ.t, k.tempo, 1e-9);
  k.pausada = false; s.rodar(0.01); assert.equal(k.linha, 2); assert.equal(k.cpu.r[0], 1);
  k.paradas = new Set(); k.pausada = false; s.rodar(0.01); assert.equal(k.cpu.r[0], 3); assert.ok(k.cpu.parada);
});

test('exemplos do 8086 fazem o que dizem', () => {
  const abre = (nome: string) => { const p = EXEMPLOS.map((e) => e.projeto()).find((q) => q.nome === nome)!, r = asm(p.codigo); assert.ok(r.ok, JSON.stringify(r)); const s = new Simulacao(p, r.prog); let t = ''; s.kit!.aoEnviar = (b) => { t += doDos(b); }; return { p, s, texto: () => t }; };
  const soma = abre('8086: soma de um vetor'); soma.s.rodar(0.01); assert.equal(soma.texto(), 'Total: 200'); assert.equal(soma.s.kit!.fim, 'Programa terminado.');
  const c = abre('8086: contador no display'); c.s.rodar(0.1); const n0 = c.s.kit!.ppi.saida[0]; c.s.rodar(2.7); c.s.medir();
  const tab = [0x3f, 0x06, 0x5b, 0x4f, 0x66]; assert.equal(tab.indexOf(c.s.kit!.ppi.saida[0]) - tab.indexOf(n0), 2 + Number(n0 === 0x3f && c.s.kit!.ppi.saida[0] === 0x4f)); assert.deepEqual([...c.s.avisos], []);
  const i = abre('8086: pisca por interrupção'), pa: boolean[] = []; for (const t of [0.4, 0.6, 1.1]) { i.s.rodar(t); pa.push(i.s.kit!.saida('PA0').v > 0); } assert.deepEqual(pa, [false, true, false]); assert.deepEqual([...i.s.avisos], []);
  const k = abre('8086: chaves e LEDs'); for (const i of [0, 2]) k.p.pecas.find((q) => q.id === `chave${i + 1}`)!.v.on = 1;
  for (const i of [0, 2]) k.s.atualizar(`chave${i + 1}`); k.s.rodar(0.01); k.s.medir(); k.s.rodar(0.02); k.s.medir();
  assert.deepEqual([1, 2, 3, 4].map((i) => k.s.corrente(`led${i}`) > 0.003), [true, false, true, false]);
});
