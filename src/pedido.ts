// Texto que a pessoa cola num chat de fora para receber um componente em JSON.
import { INTERNAS } from './componente.ts';
import { ACS712, LM75 } from './componentesProntos.ts';
import { FUNCOES_ACEITAS } from './expressao.ts';
import { TIPOS } from './pecas.ts';

/** Peças úteis num circuito de teste, além das internas. */
const DE_TESTE = ['terra', 'gerador', 'relogio', 'nivel', 'botao', 'chave', 'pot', 'uno'];
const peca = (t: string) => { const k = TIPOS[t]; return `- ${t} (${k.nome}): pinos ${k.pinos.map((p) => p.n).join(' ')}${k.campos.length ? `; valores ${k.campos.map((c) => (c.opcoes ? `${c.id}=${c.opcoes.map(([o]) => o).join('|')}` : `${c.id}${c.unid ? ` em ${c.unid}` : ''}`)).join(', ')}` : ''}`; };

export const pedido = (descricao: string) => `Crie um componente eletrônico em JSON para o meu simulador de circuitos.

O componente: ${descricao.trim() || '(descreva aqui a peça, com o código dela)'}

Siga a folha de dados do fabricante. Se não tiver certeza de um pino ou de um valor, diga isso fora do JSON e não invente. Responda com um único bloco de código JSON completo, sem comentários dentro.

# Formato
Só existem estas chaves. Qualquer outra é recusada.
- "formato": "simulador-componente" e "versao": 1 (obrigatórios).
- "nome" (até 40 letras), "sigla" (até 4 letras, como "U"), "descricao" (até 300).
- "largura" e "altura" do corpo, em múltiplos de 40 (opcionais: o app calcula pelos pinos). "cor" do corpo. "corpo": false tira o retângulo.
- "pinos": lista de {"nome", "lado"}, com lado esquerda, direita, cima ou baixo. A ordem na lista é a ordem no desenho. Nome com até 10 letras, números, _, +, - ou ', sem espaço e sem repetir. Os pinos ficam a 40 um do outro.
- "campos": o que a pessoa ajusta: {"id", "rotulo", "unidade", "padrao", "min", "max", "barra": true} ou {"id", "rotulo", "opcoes": ["a", "b"], "padrao": "a"}.
- "referencia": pino que vale 0 V nas contas. Sem ela, é o pino GND, se existir; senão, o terra do circuito.
- "interno": peças ligadas por dentro: {"peca", "liga": {pino da peça: nó}, "valores": {}}. Nó é um pino do componente ou um nome novo, que vira um ponto interno. Só o valor "r" do resistor pode mudar com o circuito rodando.
- "memoria": variáveis com o valor inicial, como {"conta": 0}, ou listas, como {"ram": {"tamanho": 256}}.
- "regras": lista feita em ordem a cada passo da simulação: {"quando": conta, "faz": {"variavel": conta}}. Com "a_cada": segundos, roda nesse intervalo. Uma regra já enxerga o que a anterior mudou. "faz" só muda o que está em "memoria". "quando" vale enquanto a conta for verdadeira; para agir uma vez só, use sobe(PINO) ou desce(PINO).
- "faz": {"acorda": instante} pede um passo exatamente naquele instante (em t absoluto). Use para pulsos de duração certa.
- "saidas": pinos que o componente aciona: {"pino", "tensao": conta em volts, "resistencia": ohms, "ligada": conta}. No lugar de "tensao" pode ser "nivel" (0 ou 1, que vira 0 V ou 5 V). Com "ligada" em 0 o pino fica solto: serve para coletor aberto e terceiro estado.
- "i2c": {"endereco": conta (7 bits, em decimal), "aoEscrever": regras, "aoLer": conta que devolve o byte}. Nelas existem "byte" (o que chegou) e "indice" (0 no primeiro byte depois do endereço). Precisa dos pinos SDA e SCL.
- "desenho": formas sobre o corpo, com (0, 0) no centro e y para baixo: retangulo (x, y do canto, largura, altura, raio), circulo (x, y, raio), linha e poligono (pontos: [[x, y], ...]), texto (x, y, texto, tamanho). Todas aceitam cor, borda, espessura, visivel e opacidade. Cor é #rrggbb, "nenhuma" ou preto, branco, cinza, vermelho, verde, azul, amarelo, laranja, roxo, marrom, prata. Posições, tamanhos, visivel e opacidade aceitam contas. O texto aceita {conta} ou {conta:casas}. O app já escreve o nome dos pinos na borda.
- "teste": circuito que prova o funcionamento (veja abaixo). Sempre inclua, com valores calculados da folha de dados.

# Contas
Texto com números sem prefixo nem unidade (4700 ou 4.7e3, nunca 4k7), + - * / % **, comparações, && || !, & | << >>, cond ? a : b, nomes de campos e de memória, lista[i], t (tempo em segundos), dt, pi.
Funções: ${FUNCOES_ACEITAS.join(', ')}.
V(PINO) é a tensão; alto(PINO) é 1 a partir de 3 V e volta a 0 abaixo de 1,5 V. Não existe laço, texto fora das opções dos campos, nem outra função.

# Teste
"teste": {"valores": campos do componente, "pecas": [{"id", "peca", "valores"}], "fios": [["F1.+", "X.VCC"], ...], "mede": [...], "muda": [...], "codigo": sketch do Arduino, se houver uno}.
X é o próprio componente. "mede" compara: {"em": segundos, "pino": "X.OUT", "valor": volts, "tolerancia": volts} ou {"em", "serial": texto que o sketch deve ter escrito}. "muda" troca um campo durante o teste: {"em", "peca", "campo", "valor"}. As peças nivel, botao e chave começam em 0; ligue com "muda" no campo "on" (0 ou 1). Tempos de até 5 s; prefira menos de 0,5 s. Ligue sempre uma peça "terra" ou um uno. As tensões medidas são em relação ao terra. O uno fornece 5V e 3V3.

# Peças que existem
Em "interno" e em "teste":
${INTERNAS.map(peca).join('\n')}
Só em "teste":
${DE_TESTE.map(peca).join('\n')}

# Exemplo analógico
${JSON.stringify(ACS712)}

# Exemplo digital com I2C
${JSON.stringify(LM75)}
`;
export const pedidoDeConserto = (erros: string[]) => `O simulador recusou o componente. Problemas:\n${erros.map((e) => `- ${e}`).join('\n')}\n\nCorrija todos e mande o JSON inteiro de novo, num único bloco de código. Se um valor do teste não bateu, confira na folha de dados qual está errado, o componente ou o valor esperado.`;
