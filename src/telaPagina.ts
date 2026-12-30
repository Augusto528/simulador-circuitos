// O navegador que abre a página web servida pela placa. A página roda isolada, sem acesso ao app, e todo pedido dela volta para a placa simulada.
import { IP_PLACA, type RedeSimulada, type Resposta } from './wifi.ts';

const BASE = `http://${IP_PLACA}/`;

/** Roda dentro da página: leva links, formulários, fetch e XMLHttpRequest para o simulador. */
const PONTE = `(()=>{const manda=(m)=>parent.postMessage({placa:1,...m},'*'),espera=new Map();let n=0;
const abs=(u)=>new URL(u,document.baseURI),ir=(u,o)=>{u=abs(u);if(u.origin+'/'===${JSON.stringify(BASE)})manda({ir:u.pathname+u.search,...o})};
Object.defineProperty(window,'__ir',{set:(u)=>ir(u)});window.__denovo=()=>ir(document.baseURI);
addEventListener('message',(e)=>{const f=espera.get(e.data.id);espera.delete(e.data.id);f&&f(e.data)});
const pede=(u,metodo,corpo,tipo)=>new Promise((ok,nao)=>{u=abs(u);if(u.origin+'/'!==${JSON.stringify(BASE)})return nao(new TypeError('O simulador só acessa a placa.'));if(corpo instanceof URLSearchParams){tipo=tipo||'application/x-www-form-urlencoded';corpo=corpo.toString()}
espera.set(++n,(r)=>r.erro?nao(new TypeError(r.erro)):ok(r));manda({id:n,pede:u.pathname+u.search,metodo:(metodo||'GET').toUpperCase(),corpo:corpo==null?'':String(corpo),tipo:tipo||''})});
window.fetch=(u,o={})=>pede(u&&u.url||u,o.method,o.body,new Headers(o.headers).get('content-type')).then((r)=>new Response([204,304].includes(r.status)?null:r.corpo,{status:r.status,headers:{'content-type':r.tipo}}));
window.XMLHttpRequest=class extends EventTarget{readyState=0;status=0;statusText='';responseText='';response='';responseType='';tipo='';open(m,u){this.m=m;this.u=u;this.estado(1)}setRequestHeader(k,v){if(k.toLowerCase()==='content-type')this.tipo=v}getResponseHeader(k){return k.toLowerCase()==='content-type'?this.ct:null}abort(){this.m=''}
estado(n){this.readyState=n;this.dar('readystatechange')}dar(e){const v=new Event(e);this['on'+e]&&this['on'+e](v);this.dispatchEvent(v)}
send(b){pede(this.u,this.m,b,this.tipo).then((r)=>{if(!this.m)return;this.status=r.status;this.statusText=r.status===200?'OK':'';this.ct=r.tipo;this.responseText=r.corpo;this.response=this.responseType==='json'?JSON.parse(r.corpo):r.corpo;this.estado(4);this.dar('load')},()=>{this.estado(4);this.dar('error')}).then(()=>this.dar('loadend'))}};
addEventListener('click',(e)=>{const a=e.target.closest&&e.target.closest('a[href]');if(!a||e.defaultPrevented||a.getAttribute('href')[0]==='#'||/^javascript:/i.test(a.getAttribute('href')))return;e.preventDefault();ir(a.href)});
addEventListener('submit',(e)=>{if(e.defaultPrevented)return;e.preventDefault();const f=e.target,d=new FormData(f,e.submitter),q=new URLSearchParams([...d].map(([k,v])=>[k,String(v)])),u=abs(f.getAttribute('action')||document.baseURI);if(f.method==='post')ir(u,{metodo:'POST',corpo:q.toString()});else{u.search=q;ir(u)}});
})()`;

/** Um arquivo que a página pede à placa vira parte dela. */
const embutir = (r: Resposta) => `data:${r.tipo.split(';')[0]};base64,${btoa(r.bruto)}`;

/** O HTML da placa pronto para a janela isolada; `busca` traz os arquivos que ele pede. */
async function prepararPagina(r: Resposta, caminho: string, busca: (caminho: string) => Promise<Resposta>): Promise<{ html: string; volta?: { s: number; url: string } }> {
  const d = new DOMParser().parseFromString(/html/.test(r.tipo) ? r.corpo : '', 'text/html'), aqui = new URL(caminho, BASE);
  if (!/html/.test(r.tipo)) { if (/^image\//.test(r.tipo)) d.body.append(Object.assign(d.createElement('img'), { src: embutir(r) })); else d.body.append(Object.assign(d.createElement('pre'), { textContent: r.corpo })); }
  for (const [seletor, attr] of [['link[rel~=stylesheet]', 'href'], ['script[src]', 'src'], ['img[src]', 'src']]) for (const e of d.querySelectorAll(seletor)) {
    const t = e.getAttribute(attr) ?? '';
    if (!URL.canParse(t, aqui) || new URL(t, aqui).origin !== aqui.origin) continue;
    const u = new URL(t, aqui);
    const x = await busca(u.pathname + u.search).catch(() => null);
    if (x?.status === 200) e.setAttribute(attr, embutir(x)); else e.removeAttribute(attr);
  }
  const m = d.querySelector('meta[http-equiv=refresh i]'), t = /^\s*(\d+(?:\.\d+)?)\s*(?:;\s*url\s*=\s*['"]?([^'"]*))?/i.exec(m?.getAttribute('content') ?? '');
  m?.remove();
  d.querySelectorAll('base').forEach((b) => b.remove());
  d.head.prepend(Object.assign(d.createElement('base'), { href: aqui.href }), Object.assign(d.createElement('script'), { textContent: PONTE }));
  // Trocar location não dá para interceptar numa janela isolada, então o texto do programa muda antes.
  const troca = (s: string) => s.replace(/\b(?:(?:window|document|self)\s*\.\s*)?location(?:\s*\.\s*href)?\s*=(?!=)/g, '__ir=').replace(/\b(?:(?:window|document|self)\s*\.\s*)?location\s*\.\s*reload\s*\([^)]*\)/g, '__denovo()').replace(/\b(?:(?:window|document|self)\s*\.\s*)?location\s*\.\s*(?:assign|replace)\s*\(/g, '__ir=(');
  d.querySelectorAll('script:not([src])').forEach((s, i) => { if (i) s.textContent = troca(s.textContent ?? ''); });
  for (const e of d.querySelectorAll('*')) for (const a of e.attributes) if (a.name.startsWith('on')) a.value = troca(a.value);
  return { html: `<!doctype html>${d.documentElement.outerHTML}`, ...(t && { volta: { s: Math.max(1, Number(t[1])), url: ((u) => u.pathname + u.search)(new URL(t[2]?.trim() || aqui.href, aqui)) } }) };
}

/** `rede`: a rede da placa que está rodando, se houver. */
export function ligarPagina(caixa: HTMLElement, rede: () => RedeSimulada | undefined) {
  const form = caixa.querySelector('form')!, campo = caixa.querySelector('input')!, quadro = caixa.querySelector('iframe')!, nota = caixa.querySelector('p')!;
  let vez = 0, volta = 0;
  const dizer = (t: string) => { nota.textContent = t; nota.hidden = !t; };
  const pedir = async (caminho: string, metodo = 'GET', corpo = '', tipo = '') => {
    const r = rede();
    if (!r) throw new Error('Toque em Rodar e espere o programa entrar no Wi-Fi.');
    // A placa simulada pode andar devagar; meio minuto dá para qualquer página.
    let relogio = 0;
    const tarde = new Promise<never>((_, nao) => { relogio = window.setTimeout(() => nao(new Error('A placa não respondeu. Veja se o programa já entrou no Wi-Fi e se atende na porta 80.')), 30e3); });
    try { return await Promise.race([r.pedir(metodo, caminho, corpo, tipo), tarde]); } finally { clearTimeout(relogio); }
  };
  const abrir = async (caminho: string, metodo?: string, corpo?: string): Promise<void> => {
    const minha = ++vez;
    clearTimeout(volta);
    campo.value = caminho;
    dizer(`Abrindo ${IP_PLACA}${caminho}`);
    try {
      let r = await pedir(caminho, metodo, corpo);
      for (let k = 0; k < 5 && r.status >= 300 && r.status < 400 && r.cabecalhos.location; k++) { const u = new URL(r.cabecalhos.location, new URL(caminho, BASE)); caminho = u.pathname + u.search; r = await pedir(caminho); }
      const p = await prepararPagina(r, caminho, pedir);
      if (minha !== vez) return;
      campo.value = caminho;
      quadro.srcdoc = p.html; quadro.hidden = false;
      dizer(r.status >= 400 ? `A placa respondeu com o código ${r.status}.` : '');
      if (p.volta) volta = window.setTimeout(() => { if (rede()) void abrir(p.volta!.url); }, p.volta.s * 1e3);
    } catch (e) { if (minha === vez) dizer((e as Error).message); }
  };
  form.onsubmit = (e) => { e.preventDefault(); const t = campo.value.trim().replace(/^(?:http:\/\/)?10\.0\.2\.15/, ''); void abrir(t[0] === '/' ? t : `/${t}`); };
  addEventListener('message', (e) => {
    const m = e.data;
    if (e.source !== quadro.contentWindow || !m?.placa) return;
    if (typeof m.ir === 'string') return void abrir(m.ir, m.metodo, m.corpo);
    const responde = (r: object) => (e.source as Window).postMessage({ id: m.id, ...r }, '*');
    pedir(String(m.pede), String(m.metodo), String(m.corpo), String(m.tipo)).then(({ status, tipo, corpo }) => responde({ status, tipo, corpo }), (x: Error) => responde({ erro: x.message }));
  });
  return { limpar() { vez++; clearTimeout(volta); quadro.hidden = true; quadro.srcdoc = ''; dizer('Quando o programa estiver no Wi-Fi, com um servidor na porta 80, toque em Abrir para ver a página dele.'); } };
}
