# Simulador

App Android offline, feito do zero: circuito analógico ao vivo e Arduino Uno compilado no próprio aparelho.

![Tela do app](docs/tela.png)

![Osciloscópio com a carga de um RC](docs/osciloscopio.png)

## Versões

- **0.2** (23/12/2026): osciloscópio de 4 canais com gatilho e cursores, voltímetro e amperímetro em média ou RMS, wattímetro, ondas triangular e dente de serra, fase e ciclo de trabalho no gerador, curva I×V de resistor, diodo e LED, e aviso de versão nova. Ainda não testada num Android real.
- **0.1** (23/12/2026): Arduino Uno, circuito básico ao vivo e projetos no aparelho. Ainda não testada num Android real.

Para publicar uma versão, aumente `versionCode` e `versionName` em `android/app/build.gradle` e `version` em `package.json`, acrescente a linha dela aqui em cima e envie para o `main`. O GitHub testa, compila, assina e põe o APK em [Releases](https://github.com/Augusto528/simulador-circuitos/releases).

## Desenvolver

    npm install
    npm test          # contas analíticas, Uno, projetos
    npm run dev       # abre no navegador
    npm run apk       # precisa de JDK 21, Android SDK 36 e a chave de assinatura

| Arquivo | O que faz |
|---|---|
| `src/mna.ts` | motor analógico: MNA no tempo, trapezoidal, Newton nos diodos |
| `src/pecas.ts` | catálogo: para criar uma peça, acrescente uma entrada aqui |
| `src/uno.ts`, `src/compilador.ts` | CPU (avr8js) e compilador (avr-gcc em WebAssembly) |
| `src/simulacao.ts` | junta desenho, circuito e Uno |
| `src/registro.ts`, `src/osciloscopio.ts` | memória e medidas do osciloscópio; tela dele |
| `src/curva.ts`, `src/telaCurva.ts` | curva I×V |
| `src/versao.ts` | pergunta ao GitHub se há versão nova; sem internet, segue calado |
| `src/esquema.ts` | desenho por toque |
| `src/projeto.ts`, `src/guardar.ts` | formato do arquivo, validação, gravação |

A chave de assinatura (`debug.keystore`, em `~/.android/`) não fica no repositório; está nos arquivos do projeto, em `simulador/chaves/`, e no segredo `CHAVE_ASSINATURA` do GitHub. Assine sempre com ela: com outra, o Android exige desinstalar, e os projetos do app se perdem.

Bibliotecas: avr8js e CodeMirror (MIT), Capacitor (MIT), avr-gcc-wasm (GPL, com núcleo Arduino LGPL).
