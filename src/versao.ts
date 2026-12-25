// Pergunta ao GitHub se há versão nova. Sem internet, não faz nada.
import { Capacitor } from '@capacitor/core';
import pacote from '../package.json' with { type: 'json' };

const REPO = 'Augusto528/simulador-circuitos';

export function maisNova(a: string, b: string): boolean {
  const n = (s: string) => s.replace(/^v/, '').split('.').map(Number), x = n(a), y = n(b);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}

export async function procurarVersao(): Promise<{ versao: string; url: string } | null> {
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const d = await r.json();
    const url = d.assets?.find((a: { name: string }) => a.name.endsWith(Capacitor.getPlatform() === 'ios' ? '.ipa' : '.apk'))?.browser_download_url;
    return typeof url === 'string' && url.startsWith(`https://github.com/${REPO}/releases/download/`) && maisNova(d.tag_name, pacote.version)
      ? { versao: d.tag_name.replace(/^v/, ''), url } : null;
  } catch { return null; }
}
