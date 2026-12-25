# Instalar no iPad ou iPhone

Precisa de iOS ou iPadOS 16.4 ou mais novo, um cabo e um computador com Windows ou Mac.

O iPad não instala o `.ipa` só com um toque, como o Android faz com o APK: cada app precisa ser assinado com uma conta Apple. Com uma conta grátis, a Apple impõe dois limites:

- **o app vence em 7 dias** e precisa ser assinado de novo. Os projetos continuam no aparelho;
- cabem no máximo 3 apps instalados assim em cada aparelho.

Com a conta paga de desenvolvedor da Apple (cobrada por ano), a assinatura dura um ano.

## Primeira vez, pelo Windows

1. Instale o iTunes e o iCloud pelos instaladores do site da Apple, não pela Microsoft Store.
2. Instale o [Sideloadly](https://sideloadly.io).
3. Baixe o `simulador-….ipa` em [Releases](https://github.com/Augusto528/simulador-circuitos/releases).
4. Ligue o iPad ao computador pelo cabo e toque em **Confiar** no iPad.
5. No Sideloadly, arraste o `.ipa` para a janela, escreva o e-mail da sua conta Apple e clique em **Start**. A senha vai para um programa de terceiros; se preferir, crie uma conta Apple só para isso.
6. No iPad, em Ajustes, Geral, VPN e Gerenciamento de Dispositivo, toque na sua conta e em **Confiar**.
7. Em Ajustes, Privacidade e Segurança, ligue o **Modo de Desenvolvedor**. O iPad reinicia.

## A cada 7 dias e a cada versão nova

Repita os passos 3 a 5 **com a mesma conta Apple e sem apagar o app**: ele é trocado por cima e os projetos ficam. Apagar o app apaga os projetos.

O AltStore Classic (https://altstore.io) é outra opção: ele renova o app sozinho enquanto o computador estiver ligado na mesma rede Wi-Fi com o AltServer aberto.

## Seus projetos

Ficam no app Arquivos, em No Meu iPad, Simulador, `projetos`. Dá para copiar de lá mesmo com o app vencido. Para passar um projeto do Android para o iPad, ou o contrário, use **Exportar** num e **Abrir arquivo** no outro.

## O que muda em relação ao Android

O iOS não deixa apps conversarem com placas pela USB. No lugar de gravar na placa, a aba Código tem **Exportar para gravar no computador**, que entrega o `.hex` (Arduino e ATtiny85) ou os `.py` (Pico e ESP32). Outra saída é exportar o projeto e gravar pelo app do Android.
