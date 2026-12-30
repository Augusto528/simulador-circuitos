# Simulador

App offline para Android, iPad e iPhone, feito do zero: circuito analógico ao vivo e placas programadas no próprio aparelho (Arduino Uno, Nano e Mega, ATtiny85, Raspberry Pi Pico e 8086).

![Tela inicial](docs/inicio.png)

![Tela do app](docs/tela.png)

![Osciloscópio com a carga de um RC](docs/osciloscopio.png)

## Versões

- **5.1** (30/12/2026): correção. No Arduino, um sketch com `Serial` não mostra mais o aviso falso de que o pino 1 (TX) está sem fio.
- **5.0** (30/12/2026): recursos novos. No desenho: refazer, selecionar e duplicar várias peças, busca nos componentes, pontos que correm no fio com a corrente e protoboard em que as peças se espetam. Na análise: varredura de um valor com gráfico, reta de carga e sorteio de tolerâncias. Peças: NeoPixel em fita e em anel, motores de passo com ULN2003 e A4988, MPU6050, GPS e amp-op com pinos de alimentação. Serial1 a Serial3 do Mega saem nos pinos. O tradutor para ESP32 aceita `hw_timer_t`, `ESP.getFreeHeap()`, `Adafruit_NeoPixel`, `Stepper` e a `Wire` direta. Kit 8086 completo, com 8255 nos modos 1 e 2, 8259, 8253 e 8251. Avisos de tensão fora da faixa no pino. Sinais em CSV, circuito em PNG e cópia de segurança de tudo. Aparência revista.
- **4.2** (30/12/2026): correções. O wattímetro acerta o fator de potência logo depois de editar um medidor; texto enviado antes do `Serial.begin` não trava mais a serial; o aviso de LED sem resistor volta a cada Rodar; o tradutor para ESP32 respeita o `for` cuja variável uma função muda por referência e aceita `while (!Serial)`, `B1010` e `reserve()`; os campos aceitam `-4k7` e `1e+3`.
- **4.1** (25/12/2026): versão para iPad e iPhone (iOS 16.4 ou mais novo), com as mesmas funções do Android, menos gravar na placa pela USB, que o iOS não permite. No lugar, o app exporta o programa pronto (.hex ou .py) para gravar num computador. Como instalar: [docs/instalar-ios.md](docs/instalar-ios.md).
- **4.0** (24/12/2026): revisão completa do app. Circuitos com indutor, capacitor e fonte rodam até 1,7 vez mais rápido; curto-circuito tem aviso claro. O tradutor para ESP32 aceita struct, classe, referência e ponteiro para variável. A Matemática acha mais integrais e o encontro de superfícies com u e v. Salvar, rodar e parar seguidos não se atrapalham mais, sketch com Wi-Fi gasta menos memória no ESP32, e o APK sai em modo final, com a mesma assinatura.
- **3.5** (24/12/2026): Estudos completos: 28 lições e 128 exercícios nas nove obrigatórias que só tinham ementa (Laboratório de Química, Engenharia Ambiental, Metodologia, os três Projetos Extensionistas, Higiene e Segurança, Gestão Empresarial, Aspectos Legais). As 53 disciplinas têm lições e os quatro níveis.
- **3.4** (24/12/2026): https e MQTT simulados no ESP32, S3 e C3, em Python e nos sketches (PubSubClient, WiFiClientSecure e HTTPClient com https), com a janela MQTT para ver as mensagens e publicar. O https simulado não cifra nem confere certificado.
- **3.3** (24/12/2026): Matemática com integral por fórmula, limites dos dois lados e no infinito, curva de encontro de duas superfícies no 3D e Meus gráficos, para guardar quantos quiser.
- **3.2** (24/12/2026): gráfico 3D na área Matemática: superfícies z = f(x, y), equações no espaço, superfícies e curvas com parâmetro, pontos e vetores, girando com o dedo, com derivadas parciais, pontos críticos, plano tangente, integral dupla e produtos de vetores. Quinze lições de Cálculo, Álgebra Linear e Estatística abrem o gráfico do assunto.
- **3.1** (24/12/2026): área Matemática na tela inicial, com gráfico 2D: funções, equações, regiões, curvas polares e com parâmetro, pontos e vetores, controles deslizantes, derivada, raízes, máximos e mínimos, encontros, integral, área e tabela, com exemplos por matéria. No circuito, o traço feito com o dedo no modo reto vira um fio que segue o desenho pela grade.
- **3.0** (24/12/2026): Wi-Fi simulado no ESP32, S3 e C3: a placa entra na rede, pede páginas a um servidor de testes e serve a página dela, que abre dentro do app, em Página da placa. Peças novas: matriz de LEDs MAX7219 e conversor MCP3008, por SPI no Arduino, no Pico e no ESP32, e sensor de toque do ESP32. O tradutor de sketches ganhou `WiFi.h`, `WebServer.h`, `HTTPClient.h`, `SPI.h`, funções sem nome e textos `R"(...)"`. Três exemplos novos.
- **2.10** (24/12/2026): Estudos com 59 lições novas nas 19 disciplinas que só tinham ementa (cálculos, álgebra linear, estatística, métodos numéricos, programação, físicas, química, desenho, introdução à engenharia, economia), 7 lições extras em cinco disciplinas e 284 exercícios, todos com conferência; ementas das obrigatórias que faltavam.
- **2.9** (24/12/2026): código do Arduino nas placas ESP32 e no Pico: o app traduz o sketch para MicroPython ao rodar ou gravar, mostra o Python e aponta a linha do que não tem tradução.
- **2.8** (24/12/2026): toque num fio e veja tensão, corrente, sentido, potência e resistência num cartão no canto; tema próprio com amostra ao vivo, exportar e importar; sete circuitos sorteados na tela inicial; exemplos Semáforo, Theremin de luz e Luz de poste automática.
- **2.7** (24/12/2026): no celular, ferramentas da Análise numa linha que rola, cabeçalho mais baixo e aba Análise; alças para redimensionar circuito, código, sinais e serial; rótulos dos fasores sem sobreposição.
- **2.6** (24/12/2026): Estudos com 500 exercícios novos, em quatro níveis por disciplina: Iniciante, Mediano, Difícil e Desafio. Vários trazem um segundo caminho de solução, e alguns abrem direto no simulador ou numa calculadora.
- **2.5** (24/12/2026): Configurações no lugar do botão de tema: dez temas (com Dracula, Monokai, One Dark, Nord, Solarized e GitHub), letras do app e do código, tamanhos, grade e fios à mão livre. As letras novas têm licença SIL OFL 1.1.
- **2.4** (24/12/2026): Fios coloridos: toque num fio para escolher a cor ou colorir todos. Nos projetos com placa, o terra fica preto, a alimentação vermelha e cada ligação ganha uma cor. As cores do Wokwi vêm junto. Na importação, o código é reconhecido pela extensão (.ino, .cpp ou .py), com qualquer nome e também em subpastas.
- **2.3** (24/12/2026): Uma faixa embaixo do cabeçalho diz o que está acontecendo: parado, compilando, rodando ou com erro. Se o código muda com a simulação rodando, aparece o botão Rodar o novo. A faixa mostra os pinos que o programa aciona e avisa quando o pino está sem fio. O osciloscópio com base de tempo curta ficou até umas quatro vezes mais rápido em circuitos sem capacitor nem indutor. O termômetro do ATtiny85 mede a faixa inteira do LM35, até 150 °C.
- **2.2** (24/12/2026): ESP32-S3 e ESP32-C3 com MicroPython no simulador, inclusive nos projetos do Wokwi. Gravar na placa também para ESP32, S3 e C3: instala o MicroPython pelo carregador de fábrica do chip e envia o programa, que passa a rodar ao ligar; no Raspberry Pi Pico que já tenha MicroPython, envia o programa. Testado contra a ROM original dos três chips no emulador; falta a prova com placa real.
- **2.1** (24/12/2026): Gravar na placa: compila e envia o programa pela USB do aparelho para um Arduino Uno, Nano (com o bootloader novo ou o antigo) ou Mega de verdade, confere o que foi gravado e mostra a serial da placa. Testado contra os bootloaders originais do Arduino num emulador; falta a prova com placa real.
- **2.0** (24/12/2026): ESP32 (DevKitC V4) com o MicroPython 1.29 oficial, num emulador que roda dentro do app: pinos, resistores internos, interrupções, ADC, DAC, PWM e I2C ligados ao circuito. Três exemplos novos, e as placas ESP32 do Wokwi são convertidas. Os módulos I2C ganharam os resistores de pull-up que já trazem de fábrica. Fora: C++ no ESP32, Wi-Fi, SPI e sensor de toque.
- **1.9** (24/12/2026): Abrir arquivo aceita sketches `.ino`, programas `.py` do Pico e projetos do Wokwi (`diagram.json`, sozinho ou com o `sketch.ino`, ou o `.zip` baixado de lá). As peças que o app tem são convertidas, a protoboard vira ligação direta, os fios são traçados de novo e uma lista diz o que ficou de fora. Nova chave de 3 pinos.
- **1.8** (24/12/2026): Arduino Mega 2560 (54 pinos digitais, 16 analógicos, seis timers, seis interrupções, 256 KB) e ATtiny85 (8 MHz, PWM, analógico, tom, EEPROM e I2C nos pinos), os dois compilados sem internet. Um exemplo de cada.
- **1.7** (24/12/2026): Raspberry Pi Pico com MicroPython 1.26, sem internet: pinos em 3,3 V com aviso de tensão e corrente demais, conversor analógico, PWM, I2C, DHT22, OLED, arquivos .py em abas, erro com a linha e linha de comando do Python quando o programa acaba. Três exemplos.
- **1.6** (24/12/2026): visual novo. Tela inicial com um osciloscópio vivo (mexa no resistor e abra o circuito), exemplos em três grupos, trilha do curso por período com o progresso, calculadoras por área, miniaturas das lições com o resultado de verdade, tema claro e escuro refeitos e ícone novo.
- **1.5** (24/12/2026): eletromagnetismo, comunicações e Laboratório de Controle: quinze calculadoras (linhas de campo, método numérico, bobinas, circuito magnético, ondas planas, refração, carta de Smith, reflexões em cabos, guias, fibra, rádio, AM e FM, modulação digital, códigos de linha, tráfego); gerador com ondas AM e FM; 34 lições e 85 exercícios de seis disciplinas.
- **1.4** (24/12/2026): instalações e eficiência energética: dez calculadoras (condutores e disjuntor pela NBR 5410, curto-circuito, luminotécnica, fator de potência, partida de motores, relés, hastes de aterramento, proteção contra raios, conta de energia e viabilidade); 17 lições e 48 exercícios de Instalações Prediais, Instalações Industriais e Eficiência Energética.
- **1.3** (24/12/2026): máquinas elétricas e sistemas de potência: motor de indução e máquina síncrona trifásicos no tempo, com partida, torque e velocidade; calculadoras de fluxo de potência CA e CC, curtos-circuitos, linhas de transmissão, curva do motor, máquina síncrona e componentes simétricas; 18 lições e 45 exercícios de Máquinas Elétricas, Geração, Transmissão e Distribuição, e Análise de Sistemas de Potência I.
- **1.2** (23/12/2026): eletrônica de potência: transformador ideal, real e com tap, indutores acoplados, SCR e TRIAC, com disparo pela porta ou por ângulo; wattímetro também mostra potência aparente e fator de potência; 23 lições e 55 exercícios de Conversão de Energia, Eletrônica de Potência I e Eletrônica Básica II; cinco disciplinas do 8º e 9º períodos em Estudos; o aviso de versão nova também aparece ao voltar para o app, não só ao abri-lo, e o osciloscópio não congela quando o sinal para de mudar.
- **1.1** (23/12/2026): controle: malha fechada com P, PI, PID ou C(s) digitado, lugar das raízes, Nyquist, margens, Routh, erros em regime, Ziegler-Nichols, controle digital com programa para o Uno e realimentação de estados; somador, ganho e bloco H(s) na bancada; 13 lições de Sistemas Dinâmicos e Sistemas Realimentados.
- **1.0** (23/12/2026): componentes em JSON: o app monta o pedido para colar num chat (Gemini, GPT, Claude), confere a resposta, roda o circuito de teste que vem junto e guarda a peça; tudo sem internet e sem executar código de fora.
- **0.9** (23/12/2026): sinais: função de transferência do circuito ou digitada, com polos, zeros, resposta ao degrau e ao impulso; espectro e distorção harmônica no osciloscópio; projeto de filtros Butterworth, Chebyshev e FIR, que vira rede LC ou programa para o Uno; 14 lições de Sinais e Sistemas e de Filtros.
- **0.8** (23/12/2026): área de Estudos: 34 lições em seis disciplinas do PPC (Práticas de Laboratório, Circuitos I e II, Circuitos Lógicos, Sistemas Embarcados I, Eletrônica Básica I), com teoria curta, prática que abre no simulador e 73 exercícios corrigidos na hora; ementas das outras disciplinas de Elétrica.
- **0.7** (23/12/2026): lógica digital: portas, flip-flops D, JK e T, 74161/74163, 74595, 74138, 74151, 74283 e 4511; analisador lógico de 8 pontas; tabela-verdade, mapa de Karnaugh e forma mínima, do circuito ou de uma expressão; três exemplos novos.
- **0.6** (23/12/2026): módulos do Arduino (LCD, LCD e OLED por I2C, servo, encoder, ultrassom, DHT11/DHT22, teclado), bibliotecas LiquidCrystal, Keypad, EEPROM e attachInterrupt, abas .h e .cpp, depuração com pontos de parada, passo por linha e variáveis; entradas do Arduino lidas no tempo certo depois de um pino mudar.
- **0.5** (23/12/2026): microprocessador 8086 com 8255: montador no estilo MASM, TASM e emu8086 ou NASM, passo a passo, pontos de parada, registradores, flags, pilha e memória; interrupções NMI e INTR; três exemplos novos.
- **0.4** (23/12/2026): transistores NPN, PNP e MOSFET, amp-op (LM741, LM358, TL072 e ideal), relé e motor DC; ponto de operação, pequenos sinais e curvas de saída dos transistores; quatro exemplos novos; o LM35 passa a depender da alimentação.
- **0.3** (23/12/2026): tela inicial com circuito em branco, Arduino Uno e Nano, exemplos e projetos; visual novo com letras maiores, tema claro e escuro e disposição para tablet em pé; análise com fasores, Bode, Thévenin e Norton, equações de nós e malhas; fontes trifásica e de corrente, zener, LED RGB, display de 7 segmentos, LDR, NTC, LM35 e buzzer.
- **0.2** (23/12/2026): osciloscópio de 4 canais com gatilho e cursores, voltímetro e amperímetro em média ou RMS, wattímetro, ondas triangular e dente de serra, fase e ciclo de trabalho no gerador, curva I×V de resistor, diodo e LED, e aviso de versão nova. Aberta num tablet Android.
- **0.1** (23/12/2026): Arduino Uno, circuito básico ao vivo e projetos no aparelho. Ainda não testada num Android real.

Para publicar uma versão, aumente `versionCode` e `versionName` em `android/app/build.gradle` e `version` em `package.json`, acrescente a linha dela aqui em cima e envie para o `main`. O GitHub testa, compila, assina e põe o APK e o .ipa em [Releases](https://github.com/Augusto528/simulador-circuitos/releases).

## Desenvolver

    npm install
    npm test          # contas analíticas, Uno, projetos
    npm run dev       # abre no navegador
    npm run apk       # precisa de JDK 21, Android SDK 36 e a chave de assinatura
    npm run ios       # precisa de um Mac com Xcode 26

| Arquivo | O que faz |
|---|---|
| `src/mna.ts` | motor analógico: MNA no tempo, trapezoidal, Newton nos semicondutores |
| `src/ativos.ts` | transistores e amp-op: corrente e derivadas para o Newton |
| `src/pecas.ts` | catálogo: para criar uma peça, acrescente uma entrada aqui |
| `src/uno.ts`, `src/compilador.ts` | CPU (avr8js) e compilador (avr-gcc em WebAssembly) |
| `src/pico.ts`, `src/romPico.ts`, `public/pico/` | Raspberry Pi Pico (rp2040js), a memória de partida escrita aqui e o firmware MicroPython 1.26.1, compilado sem mudanças de github.com/micropython/micropython (`make BOARD=RPI_PICO`) |
| `src/cpu8086.ts`, `src/montador.ts` | processador 8086 e montador; referências do QEMU e do NASM em `teste/ref/` |
| `src/gravador.ts`, `src/gravadorEsp.ts`, `src/usb.ts`, `src/telaUsb.ts` | gravação da placa real pela USB; o plugin nativo é `PortaUsb.java`, e os testes usam os bootloaders do [ArduinoCore-avr](https://github.com/arduino/ArduinoCore-avr) (GPL) guardados em `teste/ref/` |
| `src/wifi.ts`, `src/telaPagina.ts` | O que está do outro lado do Wi-Fi do ESP32 e o navegador que abre a página da placa |
| `src/mqtt.ts`, `src/telaMqtt.ts` | Servidor de MQTT simulado e a janela que mostra as mensagens e publica |
| `src/esp32.ts`, `esp32/` | ESP32, S3 e C3: ligação com o circuito e o módulo em Rust que gera os `.wasm` de `public/esp32/` (`bash esp32/gerar.sh`) |
| `ios/`, `.github/workflows/ios.yml` | projeto do iPad e iPhone e os testes dele (`ios/App/Testes`), que rodam no GitHub; a versão vem de `android/app/build.gradle` |
| `src/kit8086.ts`, `src/perifericos8086.ts`, `src/tela8086.ts` | 8086 com INT do DOS e da BIOS; 8255, 8259, 8253 e 8251; painel da CPU |
| `src/protoboard.ts` | as ligações de dentro da protoboard e os pinos espetados viram fios antes da conta |
| `src/varredura.ts`, `src/telaVarredura.ts` | varredura de um valor, reta de carga e sorteio de tolerâncias |
| `src/medidaFio.ts` | corrente de cada fio, para a medida e para os pontos que correm |
| `src/copia.ts`, `src/imagem.ts` | cópia de segurança; circuito em PNG |
| `src/modulos.ts` | parte digital dos módulos: LCD, OLED, servo, encoder, ultrassom, DHT, NeoPixel, motores de passo, MPU6050, GPS |
| `src/logica.ts`, `src/booleana.ts`, `src/tabela.ts` | portas e integrados; expressão, mintermos e simplificação; tabela-verdade do circuito |
| `src/depurar.ts` | linhas e variáveis do sketch, lidas do .elf |
| `bibliotecas/` | bibliotecas de Arduino que o compilador não traz |
| `src/simulacao.ts` | junta desenho, circuito e placa |
| `src/registro.ts`, `src/osciloscopio.ts` | memória e medidas do osciloscópio; tela dele |
| `src/curva.ts`, `src/telaCurva.ts` | curva I×V |
| `src/analise.ts`, `src/bode.ts`, `src/telaAnalise.ts` | fasores, Bode, Thévenin, equações; tela deles |
| `src/inicio.ts`, `src/vitrine.ts`, `src/exemplos.ts`, `src/tema.ts` | tela inicial e o osciloscópio dela, circuitos prontos, tema e disposição |
| `src/calculo.ts`, `src/plano.ts`, `src/espaco.ts`, `src/primitiva.ts`, `src/limite.ts`, `src/telaMatematica.ts`, `src/licoesGrafico.ts` | área Matemática: leitor de fórmulas e contas, integral por fórmula, limites, gráfico 2D, gráfico 3D, tela, gráficos das lições |
| `src/componente.ts`, `src/expressao.ts`, `src/pedido.ts`, `src/testeComponente.ts`, `src/telaComponente.ts` | componentes em JSON: conferência, contas, pedido para o chat, circuito de teste, janela |
| `src/licoesPotencia.ts`, `src/licoesEletronica2.ts` | lições de Conversão de Energia, Eletrônica de Potência I e Eletrônica Básica II |
| `src/maquina.ts` | máquinas de indução e síncrona, no tempo e em regime |
| `src/rede.ts` | Ybarra, Zbarra, fluxo de potência CA e CC, faltas |
| `src/ferramentas.ts`, `src/ferramentasEnergia.ts`, `src/telaFerramenta.ts` | calculadoras: para criar uma, acrescente uma entrada; a tela é a mesma |
| `src/ferramentasInstalacoes.ts`, `src/licoesInstalacoes.ts` | calculadoras e lições de instalações e eficiência; tabelas da NBR 5410 |
| `src/ferramentasOndas.ts`, `src/ferramentasSinal.ts`, `src/licoesOndas.ts` | calculadoras e lições de eletromagnetismo, comunicações e Laboratório de Controle |
| `src/licoesEnergia.ts` | lições de Máquinas, GTD e Sistemas de Potência |
| `src/controle.ts`, `src/telaControle.ts`, `src/licoesControle.ts` | malha fechada, lugar das raízes, Nyquist, PID, estados; tela Controle; lições |
| `src/polinomio.ts`, `src/filtros.ts`, `src/espectro.ts`, `src/telaSinais.ts` | polos, zeros e resposta no tempo; projeto de filtros; FFT e harmônicas; telas H(s) e Filtros |
| `src/licoes.ts`, `src/licoesSinais.ts`, `src/ementas.ts`, `src/corrigir.ts`, `src/telaEstudos.ts` | lições (para criar uma, acrescente uma entrada e a conferência em `teste/licoes.test.ts`), ementas do PPC, correção, tela |
| `src/versao.ts` | pergunta ao GitHub se há versão nova; sem internet, segue calado |
| `src/esquema.ts` | desenho por toque |
| `src/importar.ts`, `src/wokwi.ts` | arquivos de fora (`.ino`, `.py`, `.zip`); conversão do diagram.json do Wokwi: para aceitar mais uma peça, acrescente uma entrada em `TROCAS` |
| `src/licoesExatas.ts`, `src/licoesCiencias.ts`, `src/licoesGerais.ts` | lições das disciplinas básicas, gerais e complementos; conferência em `teste/basico.ts` e `teste/gerais.ts` |
| `src/licoesNiveis*.ts`, `src/licoesTreino.ts` | exercícios por nível; os novos entram no fim da lista do nível, com a conferência em `NIVEL` ou `NIVEL2`, em `teste/licoes.test.ts` |
| `src/projeto.ts`, `src/guardar.ts` | formato do arquivo, validação, gravação |

A chave de assinatura (`debug.keystore`, em `~/.android/`) não fica no repositório; está nos arquivos do projeto, em `simulador/chaves/`, e no segredo `CHAVE_ASSINATURA` do GitHub. Assine sempre com ela: com outra, o Android exige desinstalar, e os projetos do app se perdem.

Bibliotecas: avr8js, rp2040js e CodeMirror (MIT), MicroPython (MIT), esp32sim (MIT; as licenças dos firmwares estão em `public/pico/LICENCAS.txt` e `public/esp32/LICENCAS.txt`), fonte Saira (OFL), fonte Atkinson Hyperlegible (OFL), Capacitor (MIT), usb-serial-for-android (MIT), avr-gcc-wasm (GPL, com núcleo Arduino LGPL).
