// Divisores de arrastar entre as áreas da tela. Cada tamanho é uma fração, guardada por disposição da tela.
const CHAVE = 'telas';
const main = document.querySelector<HTMLElement>('main')!, raiz = document.documentElement;
const PAINEIS = { circuito: '#lado', osc: '#painelOsc', serial: '#painelSerial' } as const;
type Qual = keyof typeof PAINEIS;

/** Só aproveita frações válidas: o que estiver guardado errado volta ao padrão. */
export function lerTamanhos(texto: string | null): Record<string, number> {
  try {
    return Object.fromEntries(Object.entries(JSON.parse(texto ?? '{}') as object).filter(([, v]) => typeof v === 'number' && v >= 0 && v <= 0.9));
  } catch { return {}; }
}
/** No celular o circuito pode sumir de vez (0); nas outras telas toda área mantém um pedaço à vista. */
export const limitar = (f: number, some: boolean) => (some && f < 0.12 ? 0 : Math.min(0.85, Math.max(some ? 0.12 : 0.1, f)));

let tam: Record<string, number> = {}, mudou = () => {};
const emPe = () => !raiz.hasAttribute('data-deitado');
const chave = (q: Qual) => `${q}-${raiz.dataset.modo}${raiz.dataset.modo === 'abas' && !emPe() ? '-deitado' : ''}${q !== 'circuito' && main.hasAttribute('data-depurar') ? '-depurar' : ''}`;
/** true: as áreas ficam lado a lado e o divisor anda na horizontal. */
function deLado(q: Qual) {
  const m = raiz.dataset.modo;
  if (q === 'circuito') return m === 'lado' || (m === 'abas' && !emPe());
  return q === 'osc' && m === 'retrato' && !main.matches('[data-asm], [data-depurar]');
}
function aplicar() {
  for (const q of Object.keys(PAINEIS) as Qual[]) {
    const f = tam[chave(q)], b = main.querySelector<HTMLElement>(`[data-divisor=${q}]`)!;
    if (f === undefined) { main.style.removeProperty(`--${q}`); main.style.removeProperty(`--${q}-p`); }
    else { main.style.setProperty(`--${q}`, q === 'circuito' ? `0 0 ${f * 100}%` : `0 1 ${f * 100}%`); main.style.setProperty(`--${q}-p`, `${f * 100}%`); }
    if (q === 'circuito') main.toggleAttribute('data-dividida', !!f);
    b.classList.toggle('deLado', deLado(q));
    b.setAttribute('aria-orientation', deLado(q) ? 'vertical' : 'horizontal');
    b.setAttribute('aria-valuenow', String(Math.round((f ?? 0) * 100)));
  }
}
function por(q: Qual, f: number | null) {
  if (f === null) delete tam[chave(q)]; else tam[chave(q)] = limitar(f, q === 'circuito' && raiz.dataset.modo === 'abas');
  aplicar(); mudou();
}
const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(tam)); } catch { /* sem espaço: vale até fechar */ } };

export function restaurarTelas() { tam = {}; guardar(); aplicar(); mudou(); }

export function ligarDivisores(aoMudar: () => void) {
  mudou = aoMudar;
  tam = lerTamanhos(localStorage.getItem(CHAVE));
  for (const [q, painel] of Object.entries(PAINEIS) as [Qual, string][]) {
    const b = document.createElement('div'), nome = { circuito: 'do circuito', osc: 'dos sinais', serial: 'da serial' }[q];
    b.className = 'divisor'; b.dataset.divisor = q; b.tabIndex = 0;
    b.setAttribute('role', 'separator'); b.setAttribute('aria-label', `Tamanho ${nome}. Arraste; dois toques voltam ao padrão.`);
    document.querySelector(painel)!.prepend(b);
    /** Fração que a área teria com o dedo neste ponto. */
    const fracao = (x: number, y: number) => {
      const r = (q === 'circuito' ? main : main.querySelector('#lado')!).getBoundingClientRect();
      const f = deLado(q) ? (x - r.left) / r.width : (y - r.top) / r.height;
      return q === 'serial' ? 1 - f : f;
    };
    let pega: number | null = null, ultimo = 0;
    b.onpointerdown = (e) => {
      e.preventDefault(); b.setPointerCapture(e.pointerId);
      const c = b.getBoundingClientRect();
      pega = fracao(c.left + c.width / 2, c.top + c.height / 2) - fracao(e.clientX, e.clientY);
    };
    b.onpointermove = (e) => { if (pega !== null) { b.classList.add('puxando'); por(q, fracao(e.clientX, e.clientY) + pega); } };
    b.onpointerup = b.onpointercancel = (e) => {
      if (pega === null) return;
      const parado = !b.classList.contains('puxando');
      pega = null; b.classList.remove('puxando');
      if (parado && e.type === 'pointerup') { if (e.timeStamp - ultimo < 400) por(q, null); ultimo = e.timeStamp; }
      guardar();
    };
    b.onkeydown = (e) => {
      const passo = { ArrowUp: -0.04, ArrowLeft: -0.04, ArrowDown: 0.04, ArrowRight: 0.04 }[e.key];
      if (!passo) return;
      e.preventDefault();
      const c = b.getBoundingClientRect();
      por(q, fracao(c.left + c.width / 2, c.top + c.height / 2) + (q === 'serial' ? -passo : passo)); guardar();
    };
  }
  aplicar();
  new MutationObserver(aplicar).observe(raiz, { attributeFilter: ['data-modo', 'data-deitado'] });
  new MutationObserver(aplicar).observe(main, { attributeFilter: ['data-asm', 'data-depurar'] });
}
