# FHZ 3D: plano de implantação e custos

Status: **aprovado em 29/12/2026**, com teto de US$ 80. Mudanças pedidas na aprovação: o estilingue foi redesenhado; Favela do Rio e São Francisco ficam só com a imagem de cenário por enquanto, porque terão uma dinâmica própria (zumbis vindo de vários lados), a combinar depois. A primeira versão tem 12 fases ativas.

FHZ (Fruits Hate Zombies) volta como jogo 2D com aparência de filme de animação 3D. A jogabilidade é a do original, e as imagens e os movimentos são todos novos.

## 1. O que aprendi com o original

Li o código, joguei a fase da Itália até a vitória e gravei a partida.

| Parte | Como é hoje | No FHZ 3D |
|---|---|---|
| Estilingue | Puxa até 80 pontos, solta, a fruta voa com física | Mesma força e mesmo peso, com linha de mira curta |
| Poder no ar | Um toque durante o voo; cada fruta tem o seu | Igual, com animação e som próprios |
| Zumbis | 6 tipos; gordo e forte aguentam 2 golpes; feridos correm | Igual |
| Último golpe | Faixa amarela com o rosto da fruta | Vira uma cena curta animada, uma por fruta |
| Fases | 4 ativas, com 2 a 4 zumbis; 2 prontas e desligadas | 4 lugares com 3 fases cada, 12 no total; mais 2 cenários prontos para depois |
| Zumbi chega ao estilingue | Nada acontece | Ele ataca o estilingue e você perde |
| Última fruta | O jogo pode dar derrota com zumbi ainda caindo | Espera tudo parar antes de decidir |
| Estrelas | Citadas, mas não existem | 1 a 3, por frutas que sobraram |
| Tela | 568 × 320 | 1280 × 720, com toque, mouse e controle |

As 12 fases reaproveitam a arte dos 4 lugares. Elas custam trabalho de ajuste, quase nada em imagem.

### Frutas

| Fruta | Poder |
|---|---|
| Melancia | Cospe três sementes em leque |
| Maçã | Mergulha para a frente |
| Laranja | Quica para cima e cai de novo |
| Abacaxi | Gira e avança reto |
| Coco | Desce como bomba |
| Melão | Freia e cai na vertical |
| Mamão | Tinha desenho e nunca foi usado; proponho que exploda em sementes no chão |

### Zumbis

Normal, velho, gordo, menino, mulher e forte. Mantêm roupa, cor e silhueta do original. No lugar de sangue, gosma colorida: combina com o estilo e evita recusa do gerador.

### Lugares

Itália, Rio, França, Nova York, Favela e São Francisco. Todos têm três fases de estilingue. Depois deles vem a fase final, a queda sobre a fábrica (seção 9).

## 2. Como cada movimento é feito

É o método do *Secret of the Last Ninja*, com o HappyWan no lugar do Seedance:

1. O Nano Banana Pro cria a folha do personagem a partir do desenho original.
2. O mesmo modelo cria a pose inicial de cada ação, em fundo de cor sólida.
3. O HappyWan anima a pose.
4. O programa separa os quadros, remove o fundo, acha o ciclo e mede o passo para o pé não escorregar.
5. Eu confiro quadro a quadro antes de entrar no jogo.

| Quem | Ações em vídeo | Segundos |
|---|---|---|
| 6 zumbis | andar 4, correr 4, apanhar e cair 3, derreter 4, atacar 3 | 108 |
| 7 frutas | parada 4, voo 3, poder 4, estouro 3 | 98 |
| 7 cenas de último golpe | 3 cada | 21 |
| **Total** | | **227** |

Se uma ação não ficar boa no HappyWan, uso o Seedance 2.6 Flash nela, dentro do mesmo teto.

## 3. Trailer

Cerca de 103 segundos, em 1080p. A segunda metade segue o vídeo antigo corte a corte.

**Ligação proposta entre as duas partes:** a vacina funciona. A ganância é que estraga: a empresa dilui a fórmula para vender mais doses, e o lote adulterado cria os zumbis. O resto da fórmula boa cai num pomar e acorda as frutas. Assim a história explica os dois lados e não vira mensagem contra vacinas.

| # | Tempo | Cena |
|---|---|---|
| 1 | 6 s | Televisão: apresentadora anuncia a vacina de dose única que cura tudo |
| 2 | 6 s | Hospital: paciente se levanta, a família se abraça |
| 3 | 5 s | Famílias felizes na rua, em vários países |
| 4 | 6 s | Diretoria: o preço sobe na tela, executivos riem |
| 5 | 5 s | Fila na farmácia, porta fechada, maleta para o rico |
| 6 | 6 s | Fábrica à noite: fórmula diluída, líquido verde; uma gota cai no pomar |
| 7 | 4 s | Olhos de um paciente mudam; chiado de televisão |
| 8 | 11 s | Estados Unidos, Brasil e França destruídos; explosão |
| 9 | 3 s | Mulher de blusa laranja grita |
| 10 | 5 s | Zumbi loira na rua, jornal no chão, rosto dela de perto |
| 11 | 3 s | Homem ruivo foge |
| 12 | 3 s | Zumbi forte, normal e velho nos escombros |
| 13 | 5 s | Beco: a mão gigante, a mulher encurralada |
| 14 | 5 s | Zumbi normal ataca e salta |
| 15 | 3 s | Silhuetas na perseguição e rosto em vermelho |
| 16 | 7 s | A laranja chega, soco em câmera lenta, o dente voa, ela encara o beco |
| 17 | 14 s | Jogo real gravado, com as três frases do original |
| 18 | 6 s | Logotipo e chamada |

As cenas 17 e 18 não gastam geração de vídeo: sobram 83 segundos gerados. A data de 2014 e os selos de loja saem. A música será nova.

## 4. Custos

Preços conferidos em 29/12/2026 nas páginas do fal.ai. O HappyWan está com **50% de desconto até 14/01/2027**.

### Imagens: Nano Banana Pro, US$ 0,15 cada

| Grupo | Imagens |
|---|---|
| Zumbis | 36 |
| Frutas | 35 |
| Lugares, em camadas | 24 |
| Estilingue, objetos e efeitos | 8 |
| Menu, logotipo e botões | 10 |
| Trailer: quadros iniciais e elenco | 53 |
| Loja: capa e ícone | 6 |
| Subtotal | 172 |
| **Com 30% de refação** | **224, US$ 33,60** |

### Vídeo: HappyWan

| Grupo | Segundos com refação | Com desconto | Preço cheio |
|---|---|---|---|
| Movimentos, em 720p | 363 (60% a mais) | US$ 18,15 | US$ 36,30 |
| Trailer, em 1080p | 183 (2,2 vezes) | US$ 18,30 | US$ 36,60 |

### Total

| | Com desconto | Preço cheio |
|---|---|---|
| Imagens e vídeo | **US$ 70,05** | US$ 106,50 |

**Teto aprovado: US$ 80.** O programa recusa qualquer chamada acima dele. Para caber, todo vídeo precisa ser gerado até 13/01/2027.

**Áudio, no ElevenLabs:** cerca de 12 mil créditos do seu plano (6 músicas, sons, vozes e trailer), com teto de 15 mil. Confiro o saldo antes de começar.

## 5. Etapas

| # | Entrega | Gasto acumulado previsto |
|---|---|---|
| 1 | Regras do jogo com formas simples e testes | US$ 0 |
| 2 | Amostra: zumbi normal andando, laranja, Itália e 10 s de trailer | até US$ 6 |
| | **Pausa: você aprova o visual e o movimento** | |
| 3 | Itália completa, do menu ao resultado | US$ 20 |
| 4 | Todos os zumbis, frutas e lugares; 18 fases mais a fase final | US$ 48 |
| 5 | Trailer | US$ 69 |
| | **Pausa: você aprova o trailer** | |
| 6 | Acabamento, capa e testes em computador e celular | US$ 70 |
| 7 | Envio ao Play com `egm publish`, só com seu pedido | US$ 70 |

## 6. Verificação

- Testes escritos antes das regras, com 80% de cobertura ou mais.
- Um robô vence as 12 fases e confirma que também dá para perder.
- Meta de 60 quadros por segundo, inclusive na placa integrada.
- Cada fase carrega só os próprios personagens, com folhas menores no celular. A memória será medida em aparelho simulado e, se você puder, no seu.
- Meta de pacote: 60 MB com o trailer. Confiro o limite do Play na etapa 1.

## 7. Riscos

- **Aparência constante:** o modelo pode mudar detalhes entre clipes. Por isso toda pose sai da mesma folha, e há verba de refação.
- **Recusa do gerador:** hospital, criança e ataque podem ser barrados. A saída é mostrar a cena de forma mais leve.
- **Marca:** o estilo será descrito como "filme de animação 3D". O nome Pixar não aparece no jogo nem na loja.
- **Direitos:** os arquivos trazem o crédito de Gabriel Diaz na arte original. Vale confirmar que você pode refazer os personagens, e proponho manter o crédito.

## 8. Decisões suas

| Pergunta | Minha sugestão |
|---|---|
| Nome: entendi "FHZ #D" como "FHZ 3D" | FHZ 3D, com "Fruits Hate Zombies" no logotipo |
| Idioma do trailer | Vozes em inglês, como o original, com legenda em português |
| A ligação da história (seção 3) | Usar a fórmula adulterada |
| Lugares e fases | Seis lugares, 18 fases e a fase final |

## 9. Fase final e filmes dentro do jogo

- **Abertura:** o trailer até 1:20, em versão leve (8 MB), aparece uma única vez, depois do primeiro toque em jogar. O botão "Pular" fecha o filme a qualquer momento.
- **Filme do antídoto (32 s):** abre a fase final. A cientista mostra o antídoto em São Francisco, as frutas pegam o avião, a laranja avista o botão e salta, e o chefe dos zumbis manda atirar o canhão.
- **A queda:** vista de cima, inspirada no ritmo do vídeo de paraquedismo enviado (de 06:45 a 07:50). A laranja passa por anéis, desvia dos zumbis do canhão, abre a folha com um toque e pousa no botão. São três vidas.
- **Fim:** pousar no botão mostra o filme final (23 s) e os créditos. Perder mostra "Você fracassou!", o motivo e "Tentar novamente".
- Os filmes são montados por `tools/film-cut.mjs`; as regras da queda estão em `src/sim/dive.ts`.
