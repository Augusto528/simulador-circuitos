// A janela de MQTT: o que passou pelo servidor simulado e um lugar para publicar.
import { topicoBom, type ServidorMqtt } from './mqtt.ts';

/** `servidor`: o da placa que está rodando, se houver. */
export function ligarMqtt(caixa: HTMLElement, servidor: () => ServidorMqtt | undefined) {
  const form = caixa.querySelector('form')!, topico = form.elements.namedItem('topico') as HTMLInputElement, texto = form.elements.namedItem('texto') as HTMLInputElement, nota = caixa.querySelector('p')!, lista = caixa.querySelector('ol')!;
  let relogio = 0, visto = -1, dito = '';
  const dizer = (t: string) => { if (nota.textContent !== t) nota.textContent = t; };
  const atualizar = () => {
    const s = servidor();
    if (!s) { dizer(lista.childElementCount ? 'A simulação parou. Estas são as últimas mensagens.' : 'Toque em Rodar e espere o programa entrar no Wi-Fi e no servidor de MQTT.'); return; }
    if (s.vez === visto) return;
    visto = s.vez;
    dizer(dito || (!s.ligados ? 'Nenhuma placa ligada ao servidor.' : s.assinados.length ? `A placa assina ${s.assinados.join(', ')}` : 'Placa ligada, ainda sem assinar nenhum tópico.'));
    lista.replaceChildren(...s.historico.toReversed().map((m) => {
      const li = document.createElement('li'), t = document.createElement('span'), x = document.createElement('b'), de = document.createElement('small');
      t.textContent = m.topico; x.textContent = m.texto; de.textContent = `${m.daPlaca ? 'placa' : 'você'}${m.retida ? ', guardada' : ''}`;
      li.append(t, x, de);
      return li;
    }));
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const s = servidor(), t = topico.value.trim();
    if (!s) return dizer('Toque em Rodar antes de publicar.');
    if (!topicoBom(t)) return dizer(t ? 'Para publicar, o tópico não leva + nem #.' : 'Escreva o tópico, como casa/luz.');
    dito = s.publicar(t, texto.value) ? '' : `Publicado, mas nenhuma placa assina ${t}.`;
    atualizar(); dito = '';
  };
  return {
    ver(sim: boolean) { clearInterval(relogio); if (sim) { visto = -1; atualizar(); relogio = window.setInterval(atualizar, 250); } },
    limpar() { visto = -1; },
  };
}
