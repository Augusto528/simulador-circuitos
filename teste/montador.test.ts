// Montador: contra o NASM (1400 linhas sorteadas) e programas nas duas sintaxes rodando na CPU.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Cpu8086 } from '../src/cpu8086.ts';
import { montar, type Programa } from '../src/montador.ts';

const ok = (t: string): Programa => { const r = montar(t); assert.ok(r.ok, r.ok ? '' : JSON.stringify(r.erros)); return r.prog; };
const falha = (t: string) => { const r = montar(t); assert.ok(!r.ok); return r.erros; };
/** Roda até HLT. */
function roda(t: string) {
  const p = ok(t), c = new Cpu8086();
  for (const b of p.blocos) c.mem.set(b.bytes, b.end);
  c.s.set([p.ds, p.cs, p.ss, p.ds]); c.ip = p.ip; c.r[4] = p.sp;
  for (let i = 0; i < 1e5 && !c.parada; i++) c.passo();
  assert.ok(c.parada, 'não chegou ao HLT');
  return c;
}

test('mesmos bytes que o NASM', () => {
  const j = JSON.parse(readFileSync(new URL('./ref/nasm.json', import.meta.url), 'utf8')), b = Buffer.from(ok(j.texto).blocos[1].bytes).toString('hex');
  assert.equal(b, j.bytes.slice(0, b.length)); assert.equal(b.length, j.bytes.length - 8); // os 4 bytes de RESB no fim não têm conteúdo
});

test('MASM com .MODEL: soma de um vetor, PROC, OFFSET, DUP e EQU', () => {
  const c = roda(`
    .model small
    .stack 100h
    N EQU 5
    .data
vet  dw 10, 20, 30, 40, 50
total dw ?
copia db N dup(1,2), 0
    .code
main proc
    mov ax, @data
    mov ds, ax
    mov cx, N
    lea si, vet          ; o endereço, não o valor
    call soma
    mov total, ax
    mov bx, offset copia
    mov dl, [bx+9]
    mov dh, copia+2
    mov di, 4
    mov bp, vet[di]
    hlt
main endp
soma proc near
    xor ax, ax
volta: add ax, [si]
    add si, 2
    loop volta
    ret
soma endp
end main`);
  assert.equal(c.r[0], 150); assert.equal(c.r[2], 0x0102); assert.equal(c.r[5], 30); assert.equal(c.ler16(c.s[3], 10), 150);
});

test('MASM com SEGMENT e ASSUME: variável no segmento de código ganha CS: sozinha; chamada distante', () => {
  const c = roda(`
dados segment
x db 7
dados ends
pilha segment stack 'stack'
 dw 64 dup(?)
topo label word
pilha ends
codigo segment
 assume cs:codigo, ds:dados, ss:pilha
y db 9
ini: mov ax, dados
 mov ds, ax
 mov al, x
 mov ah, y
 call far ptr longe
 hlt
codigo ends
outro segment
 assume cs:outro
longe proc far
 mov bx, seg x
 mov cx, 1234h
 ret
longe endp
outro ends
end ini`);
  assert.equal(c.r[0], 0x0907); assert.equal(c.r[3], c.s[3]); assert.equal(c.r[1], 0x1234); assert.equal(c.r[4], 128);
});

test('NASM com segment e ..start, rótulos locais e resb', () => {
  const c = roda(`
segment code
..start:
  mov ax, data
  mov ds, ax
  mov ax, stack
  mov ss, ax
  mov sp, stacktop
  mov cx, 3
.l: inc byte [cont]
  loop .l
  mov al, [cont]
  mov bx, cont
  hlt
outra: nop
.l: nop
segment data
  db 1,2
cont: db 0
buf: resb 10
segment stack stack
  resb 256
stacktop:`);
  assert.equal(c.r[0] & 255, 3); assert.equal(c.r[3], 2); assert.equal(c.r[4], 256);
});

test('dados depois do código, ORG 100h, macro com LOCAL e salto condicional longo', () => {
  const c = roda(`
org 100h
dobra macro r
 local fim
 shl r, 1
 jnc fim
 mov r, 0ffffh
fim:
endm
 mov ax, valor
 dobra ax
 mov bx, 9000h
 dobra bx
 cmp ax, 0
 jne longe
 db 200 dup(90h)
longe: mov dl, 'A'
 hlt
valor dw 1234h`);
  assert.equal(c.r[0], 0x2468); assert.equal(c.r[3], 0xffff); assert.equal(c.r[2] & 255, 65);
  const n = roda('%macro poe 2\n mov %1,%2\n%endmacro\n%define X 5\nsection .data\nv: db 42\nsection .text\n poe ax,X\n mov bl,[v]\n hlt');
  assert.equal(n.r[0], 5); assert.equal(n.r[3] & 255, 42);
});

test('divisão, MUL com sinal e pilha: fatorial recursivo de 7', () => {
  const c = roda('mov ax,7\ncall fat\nmov bx,ax\nmov dx,0\nmov cx,100\ndiv cx\nhlt\nfat: cmp ax,1\njbe f1\npush ax\ndec ax\ncall fat\npop bx\nmul bx\nret\nf1: mov ax,1\nret');
  assert.equal(c.r[3], 5040); assert.equal(c.r[0], 50); assert.equal(c.r[2], 40);
});

test('erros dizem a linha e o que fazer', () => {
  const um = (t: string, re: RegExp, linha = 1) => { const e = falha(t); assert.equal(e[0].linha, linha, JSON.stringify(e)); assert.match(e[0].texto, re); };
  um('mov ax,bl', /mesmo tamanho/); um('nop\nmov [bx],5', /BYTE PTR/, 2); um('mov eax,1', /16 e 8 bits/); um('shl ax,4', /CL/); um('push 5', /não tem PUSH de número/);
  um('mov ax,[ax]', /BX, BP, SI e DI/); um('mov ax,[bx+bp]', /impossível/); um('jmp nada', /não foi definido/); um('mov ds,5', /AX/); um('mov ax,12G', /número/);
  um('x db 1\nx db 2\nnop', /já foi definido na linha 1/, 2); um('mov al,300', /8 bits/); um('mov al,"a', /aspas/); um('comeco\nnop', /dois-pontos/); um('pusha', /8086/); um('x dw 5\nmov al,x', /16/, 2);
  um('mov [bx],[si]', /memória nos dois/); um('in al,300h', /DX/); um('', /nenhuma instrução/); um('a equ b\nb equ a\nmov ax,a', /ele mesmo/, 3); um('dw 5 dup(', /valor|Faltou/);
});
