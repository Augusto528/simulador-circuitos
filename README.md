# Simulador

App Android offline, feito do zero: circuito analógico ao vivo e Arduino Uno compilado no próprio aparelho.

![Tela do app](docs/tela.png)

## Versões

- **0.1** (23/12/2026): Arduino Uno, circuito básico ao vivo e projetos no aparelho. Ainda não testada num Android real.

Cada versão é um commit `Versão X.Y`. O APK fica nos arquivos do projeto, em `simulador/`.

## Desenvolver

    npm install
    npm test          # contas analíticas, Uno, projetos
    npm run dev       # abre no navegador
    npm run apk       # precisa de JDK 21, Android SDK 36, Gradle 8.14 e a chave de assinatura

| Arquivo | O que faz |
|---|---|
| `src/mna.ts` | motor analógico: MNA no tempo, trapezoidal, Newton nos diodos |
| `src/pecas.ts` | catálogo: para criar uma peça, acrescente uma entrada aqui |
| `src/uno.ts`, `src/compilador.ts` | CPU (avr8js) e compilador (avr-gcc em WebAssembly) |
| `src/simulacao.ts` | junta desenho, circuito e Uno |
| `src/esquema.ts` | desenho por toque |
| `src/projeto.ts`, `src/guardar.ts` | formato do arquivo, validação, gravação |

A chave de assinatura (`debug.keystore`, em `~/.android/`) não fica no repositório; está nos arquivos do projeto, em `simulador/chaves/`. Assine sempre com ela: com outra, o Android exige desinstalar, e os projetos do app se perdem.

A cada versão, aumente `versionCode` e `versionName` em `android/app/build.gradle`.

Bibliotecas: avr8js e CodeMirror (MIT), Capacitor (MIT), avr-gcc-wasm (GPL, com núcleo Arduino LGPL).
