// Tema claro ou escuro e disposição da tela, antes de o resto desenhar.
const raiz = document.documentElement, escuro = matchMedia('(prefers-color-scheme: dark)');
const sel = document.querySelector<HTMLSelectElement>('#tema')!;
sel.value = localStorage.getItem('tema') ?? 'auto';

function aplicar() {
  raiz.dataset.tema = sel.value === 'auto' ? (escuro.matches ? 'escuro' : 'claro') : sel.value;
}
sel.onchange = () => { localStorage.setItem('tema', sel.value); aplicar(); };
escuro.addEventListener('change', aplicar);

// A orientação vem da tela, não da janela: o teclado aberto encolhe a janela e não pode trocar a disposição.
function dispor() {
  const emPe = screen.orientation?.type.startsWith('portrait') ?? innerHeight > innerWidth;
  raiz.dataset.modo = emPe ? (innerWidth >= 700 ? 'retrato' : 'abas') : innerWidth >= 900 ? 'lado' : 'abas';
}
addEventListener('resize', dispor);
aplicar(); dispor();
