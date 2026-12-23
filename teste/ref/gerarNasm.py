# Monta linhas sorteadas com o NASM (cpu 8086), como referência do montador. Uso: python3 gerarNasm.py saida.json
import itertools, json, os, random, subprocess, sys, tempfile
random.seed(86)
r16 = 'ax cx dx bx sp bp si di'.split(); r8 = 'al cl dl bl ah ch dh bh'.split(); sr = 'es ss ds'.split()
ends = ['bx+si', 'bx+di', 'bp+si', 'bp+di', 'si', 'di', 'bp', 'bx']
def mem(t=''):
    e = random.choice(ends + ['1234h', '5']); d = random.choice(['', '', '+5', '-3', '+127', '-128', '+128', '+1000h', '-200'])
    return f"{t}[{random.choice(['', '', '', 'es:', 'cs:', 'ss:', 'ds:'])}{e}{d if e not in ('1234h', '5') else ''}]"
i8 = lambda: random.choice(['0', '1', '-1', '127', '-128', '255', '80h', '10101010b', "'A'"]); i16 = lambda: random.choice(['0', '1', '-1', '127', '128', '-129', '1234h', '0ffffh', '0FFF0h', '300'])
L = []
for m in 'add or adc sbb and sub xor cmp mov test xchg'.split():
    for _ in range(9):
        L += [f'{m} {random.choice(r16)},{random.choice(r16)}', f'{m} {random.choice(r8)},{random.choice(r8)}', f'{m} {mem()},{random.choice(r16)}', f'{m} {mem()},{random.choice(r8)}']
        if m not in ('test', 'xchg'): L += [f'{m} {random.choice(r16)},{mem()}', f'{m} {random.choice(r8)},{mem()}']
        if m != 'xchg': L += [f'{m} {random.choice(r16)},{i16()}', f'{m} {random.choice(r8)},{i8()}', f"{m} {mem('word ')},{i16()}", f"{m} {mem('byte ')},{i8()}"]
for m in 'rol ror rcl rcr shl sal shr sar'.split():
    for c in ('1', 'cl'): L += [f'{m} {random.choice(r16)},{c}', f'{m} {random.choice(r8)},{c}', f"{m} {mem('byte ')},{c}", f"{m} {mem('word ')},{c}"]
for m in 'not neg mul imul div idiv inc dec'.split(): L += [f'{m} {r}' for r in r16 + r8] + [f"{m} {mem('byte ')}", f"{m} {mem('word ')}"]
for m in ('push', 'pop'): L += [f'{m} {r}' for r in r16 + sr] + [f"{m} {mem('word ')}" for _ in range(4)]
for _ in range(20): L += [f'mov {random.choice(sr)},{random.choice(r16)}', f'mov {random.choice(r16)},{random.choice(sr + ["cs"])}', f'mov {random.choice(sr)},{mem()}', f'mov {mem()},{random.choice(sr)}', f'lea {random.choice(r16)},[{random.choice(ends)}+7]', f'lds {random.choice(r16)},{mem()}', f'les {random.choice(r16)},{mem()}']
L += 'daa das aaa aas nop cbw cwd wait pushf popf sahf lahf movsb movsw cmpsb cmpsw stosb stosw lodsb lodsw scasb scasw into iret hlt cmc clc stc cli sti cld std xlatb aam aad ret retf'.split() + ['ret 4', 'retf 6', 'int 21h', 'int 3', 'push cs', 'rep movsb', 'repne scasb', 'repe cmpsw', 'lock inc word [bx]',
  'in al,60h', 'in ax,60h', 'in al,dx', 'in ax,dx', 'out 60h,al', 'out 61h,ax', 'out dx,al', 'out dx,ax', 'jmp bx', 'call si', 'jmp [bx]', 'call [bx+si+4]', 'jmp far [bx]', 'call far [di]', 'jmp 0F000h:0FFF0h', 'call 1234h:5678h', 'aam 16', 'aad 8',
  "db 'abc',0dh,0ah,'$'", "dw 1,2,-1,'ab'", 'dd 12345678h', 'times 5 db 3', 'dw 3*(4+5)-6/2', 'db 1<<3|5', 'dw 17 % 5', "db 'it''s'" if False else 'db 34']
# rótulos: saltos curtos, longos e condicionais invertidos
prog = ['bits 16', 'cpu 8086', 'org 100h', 'inicio:'] + [f'linha{i}: {l}' for i, l in enumerate(L)]
prog += ['volta1:'] + [f'{j} volta1' for j in 'jo jno jb jnc je jne jbe ja js jns jp jnp jl jge jle jg loop loope loopne jcxz'.split()] + ['.dentro: jmp .dentro', 'jmp volta2', 'jmp short volta2', 'jz longe', 'times 60 nop', 'volta2: call volta1', 'call longe', 'jmp longe', 'mov bx,texto', 'mov al,[texto+1]', 'mov cx,fim-texto', 'mov byte [texto+bx],7', 'add si,tam', 'times 200 db 0', 'longe: jnz volta1', 'tam equ $-texto', "texto db 'oi',0", 'fim:', 'buf resb 4']
with tempfile.TemporaryDirectory() as d:
    a, b = os.path.join(d, 'a.asm'), os.path.join(d, 'a.bin')
    open(a, 'w').write('\n'.join(prog)); subprocess.run(['nasm', '-f', 'bin', '-l', os.path.join(d, 'l'), '-o', b, a], check=True)
    lst = open(os.path.join(d, 'l')).read(); json.dump({'texto': '\n'.join(prog), 'bytes': open(b, 'rb').read().hex()}, open(sys.argv[1], 'w'))
print(len(L))
