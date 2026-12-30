// Abre o app num iPad ou iPhone simulado e usa como uma pessoa usaria: as partes que dependem do iOS, não as contas.
import XCTest

final class Testes: XCTestCase {
    let app = XCUIApplication()
    var web: XCUIElement { app.webViews.firstMatch }

    override func setUp() {
        continueAfterFailure = false
        app.launch()
        XCTAssert(botao("Circuito em branco").waitForExistence(timeout: 90), "a tela inicial não abriu")
    }
    override func tearDown() { foto("fim") }

    func foto(_ nome: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = "\(UIDevice.current.userInterfaceIdiom == .pad ? "ipad" : "iphone")-\(name.split(separator: " ").last!.dropLast())-\(nome)"
        a.lifetime = .keepAlways
        add(a)
    }
    func botao(_ comeco: String) -> XCUIElement { web.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", comeco)).firstMatch }
    func texto(_ parte: String, _ segundos: Double = 60) {
        let e = web.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@ OR value CONTAINS %@", parte, parte)).firstMatch
        XCTAssert(e.waitForExistence(timeout: segundos), "não apareceu: \(parte)")
    }
    func tocar(_ comeco: String) {
        let b = botao(comeco)
        XCTAssert(b.waitForExistence(timeout: 20), "sem o botão \(comeco)")
        b.tap()
    }
    /** Aba ou botão de ligar e desligar: o iOS não trata estes como botões comuns. */
    func aba(_ nome: String) {
        let e = web.descendants(matching: .any).matching(NSPredicate(format: "label == %@", nome)).firstMatch
        XCTAssert(e.waitForExistence(timeout: 20), "sem a aba \(nome)")
        e.tap()
    }
    /** No celular, uma área por vez; no iPad o código já está na tela. */
    func verCodigo() { if UIDevice.current.userInterfaceIdiom == .phone { aba("Código") } }
    /** Abre um exemplo, roda e espera a placa ligar. No celular a faixa diz só "Rodando" e os pinos. */
    func rodar(_ exemplo: String, _ sinal: String = "Rodando") {
        tocar(exemplo)
        tocar("Rodar")
        texto(sinal, 180)
        sleep(6)
        let ritmo = web.descendants(matching: .any).matching(NSPredicate(format: "label MATCHES %@", "[0-9]+ s(, a .*)?")).firstMatch
        print("RITMO \(exemplo): \(ritmo.exists ? ritmo.label : "?")")
        foto(String(exemplo.prefix { $0 != ":" }))
        tocar("Parar")
        tocar("Início")
    }

    func testArduino() {
        rodar("Potenciômetro na serial")
        rodar("Barra de LEDs no Mega")
        rodar("Termômetro com ATtiny85")
        rodar("Trena ultrassônica")
    }
    func testPico() { rodar("Pico: temperatura no OLED") }
    func testEsp32() { rodar("ESP32: página web"); rodar("ESP32: sketch do Arduino") }
    func testEsp32S3() { rodar("ESP32-S3: pisca LED") }
    func testEsp32C3() { rodar("ESP32-C3: pisca LED") }
    func test8086() { rodar("8086: contador no display") }
    func testCircuito() { rodar("Filtro RLC", "Circuito ligado") }

    /** O projeto fica no aparelho depois de fechar o app, e volta com o código escrito nele. */
    func testGuardarEEscrever() {
        tocar("Arduino Uno")
        verCodigo()
        let editor = web.textViews.firstMatch
        XCTAssert(editor.waitForExistence(timeout: 20), "sem o editor")
        editor.tap()
        sleep(2)
        editor.typeText("int guardado;")
        foto("teclado")
        texto("Salvo neste aparelho", 20)
        app.terminate()
        app.launch()
        tocar("Projeto Uno 1")
        verCodigo()
        texto("guardado", 20)
    }
    func testExportar() {
        tocar("Semáforo")
        verCodigo()
        tocar("Exportar para gravar")
        let folha = app.otherElements["ActivityListView"]
        XCTAssert(folha.waitForExistence(timeout: 120), "a folha de compartilhar não abriu")
        foto("hex")
    }
    func testMatematica() {
        aba("Matemática")
        aba("Espaço 3D")
        sleep(3)
        foto("3d")
        aba("Estudos")
        sleep(1)
        foto("estudos")
        aba("Bancada") // o app reabre na última parte, e os outros testes partem da Bancada
    }
    func testAbrirArquivo() {
        tocar("Abrir arquivo")
        sleep(3)
        foto("menu")
        XCTAssertEqual(app.state, .runningForeground)
    }
}
