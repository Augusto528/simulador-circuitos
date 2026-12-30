// Lista de Componentes: busca, os usados há pouco, os do circuito primeiro e as placas depois.
import { lerLocal } from './ajustes.ts';
import { TIPOS } from './pecas.ts';
import { biblioteca, miniatura } from './telaComponente.ts';

/** Do que mais se usa para o que menos se usa. Grupo que não está aqui entra antes das placas. */
const ORDEM = ['Básicos', 'Fontes', 'Semicondutores', 'Medição', 'Transistores e amp-op', 'Sensores e som', 'Módulos do Arduino', 'Relé e motor', 'Lógica digital', 'Integrados digitais'];
/** Outros nomes que a pessoa pode digitar. */
const SINONIMOS: Record<string, string> = {
  pot: 'trimpot resistor variavel', capacitor: 'condensador', indutor: 'bobina', fonte: 'bateria pilha vcc', terra: 'gnd ground', botao: 'push button', chave: 'interruptor switch', comutadora: 'spdt', display7: 'sete segmentos', ampop: 'opamp lm741 lm358 tl072 mcp6002', neopixel: 'ws2812 ws2812b fita led rgb enderecavel anel adafruit', passo28: 'stepper uln2003 28byj', passoA4988: 'stepper nema 17 drv8825 pololu', mpu6050: 'imu gyro inclinacao', gps: 'neo-6m neo6m nmea localizacao serial', ampop5: 'opamp lm741 lm358 tl072 mcp6002 fonte simples alimentacao saturacao', npn: 'bjt bc548 2n2222', pnp: 'bjt bc558',
  protoboard: 'breadboard matriz de contatos placa de ensaio', m8086c: '8259 8253 8254 8251 pic pit usart contador interrupcao serial', nmos: 'fet irf', pmos: 'fet irf', oled: 'ssd1306 tela', lcd: '1602 hd44780 tela', lcdi2c: '1602 tela', hcsr04: 'sonar distancia', encoder: 'ky-040', teclado: 'keypad', canal: 'scope sinal', gerador: 'senoide onda quadrada pwm', triac: 'tiristor', trafo: 'trafo', ldr: 'fotoresistor', buzzer: 'som', rele: 'relay', servo: 'sg90', dht: 'temperatura umidade', no: 'ponto emenda', matriz: 'led 8x8', m8086: 'assembly intel',
};
const CHAVE = 'recentes', QUANTOS = 6;
export const semAcento = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Todas as palavras digitadas precisam aparecer no nome, no grupo, na sigla ou nos sinônimos. O nome que começa pelo texto vem antes. */
export function procurar(texto: string, tipos: string[]): string[] {
  const ps = semAcento(texto).split(/\s+/).filter(Boolean), nome = (k: string) => semAcento(TIPOS[k].nome);
  const nota = (k: string) => { const n = nome(k), p = ps[0]; return n.startsWith(p) ? 0 : n.includes(` ${p}`) || n.includes(`(${p}`) ? 1 : n.includes(p) ? 2 : 3; };
  return tipos.filter((k) => { const tudo = `${nome(k)} ${semAcento(TIPOS[k].grupo)} ${semAcento(TIPOS[k].sigla ?? '')} ${SINONIMOS[k] ?? ''} ${k}`; return ps.every((p) => tudo.includes(p)); })
    .map((k, i) => ({ k, i, n: nota(k) })).sort((a, b) => a.n - b.n || a.i - b.i).map((x) => x.k);
}

/** Grupos na ordem da lista, só com as peças do próprio app. */
export function grupos(): [string, string[]][] {
  const ks = Object.keys(TIPOS).filter((k) => !k.startsWith('json-')), nomes = [...new Set(ks.map((k) => TIPOS[k].grupo))], peso = (g: string) => (g === 'Placas' ? 99 : ORDEM.includes(g) ? ORDEM.indexOf(g) : 50);
  return nomes.sort((a, b) => peso(a) - peso(b)).map((g) => [g, ks.filter((k) => TIPOS[k].grupo === g)]);
}

const VISTA: Record<string, string> = { protoboard: '-350 -190 720 380', m8086: '-190 -115 380 230', m8086c: '-190 -150 620 300', pico: '-240 -115 450 230', mega: '-300 -205 600 430', tiny: '-100 -80 200 160', display7: '-90 -75 180 160', rgb: '-48 -62 96 124', trifasica: '-48 -62 96 124' };
function vista(k: string) {
  const t = TIPOS[k], ys = t.pinos.map((q) => q.y);
  if (VISTA[k]) return VISTA[k];
  if (t.placa) return k.startsWith('esp32') ? '-245 -115 560 230' : '-185 -115 355 230';
  if (!t.modulo && k !== 'teclado') return '-48 -50 96 100';
  const y = Math.min(...ys, t.caixa[1]);
  return `${t.caixa[0] - 12} ${y - 14} ${t.caixa[2] + 24} ${Math.max(...ys, t.caixa[1] + t.caixa[3]) - y + 28}`;
}

export function ligarPaleta(raiz: HTMLElement, a: { adicionar: (k: string) => void; noProjeto: () => string[]; criar: () => void }) {
  const h = (tag: string, texto = '', classe = '') => Object.assign(document.createElement(tag), { textContent: texto, className: classe });
  const item = (k: string) => {
    const b = document.createElement('button'), t = TIPOS[k];
    b.type = 'button'; b.onclick = () => a.adicionar(k);
    b.innerHTML = k.startsWith('json-') ? miniatura(k) : `<svg viewBox="${vista(k)}">${t.fundo?.() ?? ''}<g class="peca">${t.desenho(Object.fromEntries(t.campos.map((c) => [c.id, c.padrao])))}</g></svg>`;
    b.append(t.nome);
    return b;
  };
  const bloco = (titulo: string, ...es: HTMLElement[]) => { const d = document.createElement('div'); d.append(...es); return [h('h3', titulo), d]; };
  const caixa = h('p', '', 'busca'), busca = document.createElement('input'), corpo = h('section'), achados = h('section');
  busca.type = 'search'; busca.placeholder = 'Procurar componente'; busca.setAttribute('aria-label', 'Procurar componente'); busca.autocomplete = 'off'; busca.spellcheck = false; busca.enterKeyHint = 'search';
  caixa.append(busca); raiz.replaceChildren(caixa, achados, corpo);
  const fixos = grupos().flatMap(([g, ks]) => bloco(g, ...ks.map(item)));
  // Entram também os que vieram num projeto de outro aparelho.
  const meus = () => [...new Set([...biblioteca().map((c) => c.chave), ...a.noProjeto().filter((t) => t.startsWith('json-'))])];
  const recentes = (): string[] => { const l = lerLocal(CHAVE); return (Array.isArray(l) ? l : []).filter((k) => typeof k === 'string' && Object.hasOwn(TIPOS, k)).slice(0, QUANTOS); };
  const buscar = () => {
    const t = busca.value.trim(), acha = t ? procurar(t, [...grupos().flatMap(([, ks]) => ks), ...meus()]) : [];
    corpo.hidden = !!t; achados.hidden = !t;
    achados.replaceChildren(...(!t ? [] : acha.length ? bloco(`${acha.length} ${acha.length === 1 ? 'encontrado' : 'encontrados'}`, ...acha.map(item)) : [h('p', `Nada com “${t}”. Você pode criar a peça em Criar com JSON, no fim da lista.`, 'nada')]));
  };
  busca.oninput = () => { buscar(); raiz.scrollTop = 0; };
  busca.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); achados.querySelector('button')?.click(); } };
  return {
    /** Refeita a cada abertura: a biblioteca e os recentes mudam com o app aberto. */
    abrir() {
      const novo = document.createElement('button'), r = recentes();
      novo.type = 'button'; novo.onclick = a.criar; novo.className = 'novo'; novo.innerHTML = '<svg viewBox="0 0 24 24"><g class="peca"><path d="M12 6v12M6 12h12"/></g></svg>Criar com JSON';
      corpo.replaceChildren(...(r.length ? bloco('Recentes', ...r.map(item)) : []), ...fixos, ...bloco('Meus componentes', ...meus().map(item), novo));
      busca.value = ''; buscar(); raiz.scrollTop = 0;
    },
    usou(k: string) { try { localStorage.setItem(CHAVE, JSON.stringify([k, ...recentes().filter((x) => x !== k)].slice(0, QUANTOS))); } catch { /* sem espaço: fica a lista antiga */ } },
  };
}
