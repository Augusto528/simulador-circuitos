# Gera casos de teste do 8086 com o QEMU (unicorn) como referência independente.
import random,json,sys
from unicorn import *
from unicorn.x86_const import *
random.seed(8086)
R=[UC_X86_REG_AX,UC_X86_REG_CX,UC_X86_REG_DX,UC_X86_REG_BX,UC_X86_REG_SP,UC_X86_REG_BP,UC_X86_REG_SI,UC_X86_REG_DI]
CF,PF,AF,ZF,SF,DF,OF=1,4,16,64,128,1024,2048
ALL=CF|PF|AF|ZF|SF|DF|OF
def modrm(reg):
    m=random.choice([0,1,2,3]);rm=random.randrange(8);b=[m<<6|reg<<3|rm]
    if m==1:b+=[random.randrange(256)]
    elif m==2 or (m==0 and rm==6): b+=[random.randrange(256),random.randrange(256)]
    return b,m
rnd8=lambda:random.choice([0,1,0x7f,0x80,0xff,random.randrange(256)])
im=lambda w:[rnd8() for _ in range(w+1)]
def caso(k):
    w=random.randrange(2);mask=ALL;reg=random.randrange(8);regm=None
    if k<8: b,m=modrm(reg);c=[k*8+random.randrange(2)*2+w]+b
    elif k<16: c=[(k-8)*8+4+w]+im(w)
    elif k==16: b,m=modrm(reg);op=random.choice([0x80,0x81,0x83]);c=[op]+b+(im(1) if op==0x81 else im(0))
    elif k==17: c=[0x40+random.randrange(16)]
    elif k==18: b,m=modrm(random.randrange(2));c=[0xfe+w]+b
    elif k in(19,20,21,22):
        b,m=modrm(random.choice([0,1,2,3,4,5,7]));c=[0xd0+w]+b;op=b[0]>>3&7
        if op>=4: mask&=~AF
    elif k in(23,24):
        b,m=modrm(random.choice([0,1,2,3,4,5,7]));c=[0xd2+w]+b;op=b[0]>>3&7;mask&=~(OF|AF);regm='cl'
    elif k==25: b,m=modrm(random.choice([0,2,3]));c=[0xf6+w]+b+(im(w) if (b[0]>>3&7)==0 else [])
    elif k in(26,27): b,m=modrm(random.choice([4,5]));c=[0xf6+w]+b;mask=CF|OF|DF
    elif k in(28,29): b,m=modrm(random.choice([6,7]));c=[0xf6+w]+b;mask=DF;regm='div'
    elif k==30: b,m=modrm(reg);c=[random.choice([0x84,0x85,0x86,0x87,0x88,0x89,0x8a,0x8b])]+b
    elif k==31: c=[random.choice([0x27,0x2f])];mask&=~OF
    elif k==32: c=[random.choice([0x37,0x3f])];mask=AF|CF|DF
    elif k==33: c=random.choice([[0xd4,10],[0xd5,10],[0xd4,random.randrange(1,256)]]);mask=SF|ZF|PF|DF
    elif k==34: c=[random.choice([0x98,0x99,0xf5,0xf8,0xf9,0xfc,0xfd,0x9f,0x9e,0xd7])]
    elif k in(35,36): c=random.choice([[],[0xf2],[0xf3]])+[random.choice([0xa4,0xa5,0xa6,0xa7,0xaa,0xab,0xac,0xad,0xae,0xaf])];regm='str'
    elif k==37: c=[random.choice([0x70+i for i in range(16)]+[0xe0,0xe1,0xe2,0xe3,0xeb]),random.randrange(256)]
    elif k==38: c=random.choice([[0x50+random.choice([0,1,2,3,5,6,7])],[0x58+random.randrange(8)],[0x06],[0x16],[0x1e],[0xe8,random.randrange(256),random.randrange(256)],[0xe9,random.randrange(256),random.randrange(256)],[0xc3],[0xc2,8,0]])
    elif k==39:
        b,m=modrm(reg)
        while m==3:b,m=modrm(reg)
        c=[random.choice([0x8d,0xc4,0xc5])]+b
    elif k==40: c=random.choice([[0xa0+random.randrange(4)]+im(1),[0xa8+w]+im(w),[0xb0+random.randrange(16)]+im(1),[0x26,0x8b,7],[0x2e,0x8a,0x47,3],[0x36,0x89,4]]); 
    elif k==41: b,m=modrm(random.randrange(4));c=[0x8c]+b
    elif k==42: b,m=modrm(random.choice([2,4,6]));c=[0xff]+b
    else: b,m=modrm(0);c=[random.choice([0xc6,0xc7])]+b+im(1);c=c if c[0]==0xc7 else c[:-1]
    regs=[random.choice([0,1,0xffff,0x8000,0x7fff,random.randrange(65536)]) if random.random()<.3 else random.randrange(65536) for _ in range(8)]
    if regm=='cl': regs[1]=regs[1]&0xff00|random.randrange(32)
    if regm=='str': regs[1]=random.randrange(6)
    regs[4]&=~1
    if c[0] in(0x37,0x3f): regs[0]=regs[0]&0xff00|random.randrange(6,0xfa) # fora daí o 386 leva o vai-um para AH, o 8086 não
    return c,regs,mask
S=[0x4000,0x1000,0x3000,0x2000] # ES CS SS DS
SR=[UC_X86_REG_ES,UC_X86_REG_CS,UC_X86_REG_SS,UC_X86_REG_DS]
base=bytes((i*167+(i>>8)*31+(i>>16)*7)&255 for i in range(0x100000))
out=[];n=0
while len(out)<2200:
    c,regs,mask=caso(n%44);n+=1
    fl=2|random.randrange(65536)&(ALL)
    u=Uc(UC_ARCH_X86,UC_MODE_16);u.mem_map(0,0x120000);u.mem_write(0,base)
    ip=0x5000;code=bytes(c);u.mem_write(0x10000+ip,code)
    for r,v in zip(R,regs):u.reg_write(r,v)
    for r,v in zip(SR,S):u.reg_write(r,v)
    u.reg_write(UC_X86_REG_IP,ip);u.reg_write(UC_X86_REG_EFLAGS,fl)
    wr=[]
    u.hook_add(UC_HOOK_MEM_WRITE,lambda uc,a,ad,sz,v,d:wr.append((ad,sz)))
    bad=[False]
    def rd(uc,a,ad,sz,v,d):
        if ad>=0x100000 or (sz==2 and (ad&0xffff)==0xffff): bad[0]=True # palavra que dá a volta no segmento: o 8086 volta ao zero, o 386 não
    u.hook_add(UC_HOOK_MEM_READ|UC_HOOK_MEM_WRITE,rd)
    itr=[False]
    def hi(uc,i,d): itr[0]=True;uc.emu_stop()
    u.hook_add(UC_HOOK_INTR,hi)
    # uma instrução com REP conta como uma só no 8086; no unicorn, roda até sair do endereço
    try:
        rep=c[0] in(0xf2,0xf3)
        for _ in range(12 if rep else 1):
            u.emu_start(0x10000+u.reg_read(UC_X86_REG_IP),0xfffff,count=1)
            if not rep or u.reg_read(UC_X86_REG_IP)!=ip: break
    except UcError: continue
    if itr[0] or bad[0]: continue
    r2=[u.reg_read(r) for r in R];s2=[u.reg_read(r) for r in SR]
    ends=sorted({(a+k)&0xfffff for a,z in wr for k in range(z)})
    # dado escrito em cima do código, ou volta de segmento no fim: fora do teste
    out.append([code.hex(),regs,fl,mask,r2,s2,u.reg_read(UC_X86_REG_IP),u.reg_read(UC_X86_REG_EFLAGS)&mask,[[a,u.mem_read(a,1)[0]] for a in ends]])
json.dump(out,open(sys.argv[1],'w'),separators=(',',':'))
print(len(out),n)
