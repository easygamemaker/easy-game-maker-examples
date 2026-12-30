# Formula Z - 3D: plano de implantação e custos

Plano de 30/12/2026. Decisões do dono recebidas no mesmo dia (seção 15). **Etapas 0, 1 e 2 prontas; a pausa A espera a sua aprovação.** O teto de gastos foi aprovado em 30/12/2026.

## 1. Resumo

Corrida de monopostos em 3D realista, no EGM (Easy Game Maker). O jogador escolhe a equipe, larga contra 11 carros, administra pneus e combustível, para nos boxes e termina no pódio.

| Ponto | Proposta |
|---|---|
| Aparência | A do vídeo `f1.mp4`: carro detalhado, fim de tarde, faíscas, colinas e borrão de velocidade |
| Carro | Modelado por programa no Blender, em peças separadas |
| Escolha de equipe | Mesmo desenho dos cartazes do Street Basketball |
| Boxes | Troca de pneus e abastecimento com 16 mecânicos animados |
| Conteúdo | 3 circuitos, corrida rápida, campeonato e contra o relógio |
| Custo previsto no fal.ai | US$ 27,47 com a promoção do HappyWan, US$ 34,47 sem ela |
| **Teto pedido no fal.ai** | **US$ 40** |
| Som | Até 32 mil créditos do plano ElevenLabs que você já usa |
| Nome para publicar | **Não pode ser "F1"** (seção 12) |

## 2. O vídeo de referência

Vídeo vertical de 29,5 segundos, com 883 quadros. Vi folhas com 6 quadros por segundo do começo ao fim e quadros ampliados de cada etapa.

### Fala e textos

As legendas entram palavra por palavra, no ritmo da narração. O texto abaixo vem delas. Não conferi o áudio com um transcritor, porque isso exigiria baixar um pacote.

| Tempo | Texto na tela | Tradução |
|---|---|---|
| 0,0 a 2,5 s | You asked Claude for F1, and it gave you this. | Você pediu F1 ao Claude e ele te deu isto. |
| 2,5 a 6,0 s | Don't type "make it realistic." Ask for these six things instead. | Não escreva "deixe realista". Peça estas seis coisas. |
| 6,0 a 9,5 s | 1/6 Procedural modeling builds a whole race car, down to the suspension arms. | A modelagem por programa monta o carro inteiro, até os braços da suspensão. |
| 9,5 a 12,7 s | 2/6 PBR materials add the paint, the carbon fiber, and the rubber. | Os materiais PBR (Physically Based Rendering), que imitam superfícies reais, trazem a pintura, a fibra de carbono e a borracha. |
| 12,7 a 15,8 s | 3/6 Chase camera sits right behind the wing, so you feel every shift. | A câmera de perseguição fica logo atrás da asa, e você sente cada marcha. |
| 15,8 a 19,3 s | But it still looks slow. 4/6 Particle systems throw sparks off the floor. | Mas ainda parece lento. As partículas soltam faíscas do assoalho. |
| 19,3 a 22,2 s | 5/6 Terrain displacement turns flat ground into miles of hills. | O relevo transforma o chão plano em quilômetros de colinas. |
| 22,2 a 24,9 s | 6/6 Motion blur makes two hundred feel like two hundred. | O borrão faz duzentos parecer duzentos. |
| 24,9 a 27,4 s | Same track, same car, six prompts later. | Mesma pista, mesmo carro, seis pedidos depois. |
| 27,4 a 29,5 s | Comment F1 and I'll send you all six. | Comente F1 e eu mando os seis. |

Outros textos: velocímetro em milhas por hora, carro número 57 e patrocinadores inventados (OFF DUTY, SKYCAB, BAGEL & CO., GUS TIRES, FINAL GP). Não vou copiar nenhum deles.

### O que muda em cada etapa

| Etapa | O que aparece | O que melhora | O que ainda falta |
|---|---|---|---|
| Início | Carro, árvores e rodas são caixas; pista azulada; luz chapada | Nada | Tudo |
| 1. Modelagem | Peças brancas voam e se encaixam: bico, laterais, arco de proteção, asas, suspensão, rodas | A silhueta vira um carro de verdade | Cor e textura |
| 2. Materiais | Uma linha de luz varre o carro e deixa tinta amarela com verniz, xadrez, carbono e pneu fosco. O cenário também já é outro: asfalto, árvores com folhas, céu com nuvens | O carro deixa de ser plástico | Sensação de velocidade |
| 3. Câmera | Baixa e colada na asa, de 169 a 206 milhas por hora. A roda traseira ocupa quase um quarto da largura | O jogador se sente dentro da corrida | O mundo parece parado |
| 4. Partículas | Câmera gira em torno do carro e revela faíscas longas, com clarão laranja refletido no asfalto | Peso e atrito com o chão | Horizonte vazio |
| 5. Relevo | Câmera sobe e mostra colinas, árvores nas encostas, faixas na grama e névoa ao longe | Profundidade | Cenário ainda nítido demais |
| 6. Borrão | Árvores e muros se esticam nas bordas; o carro continua nítido | Velocidade | Nada relevante |
| Final | Vista de frente, comparação com a versão de caixas, pórtico e confete | | |

### O que o vídeo não conta

- **A luz faz metade do trabalho.** Sol baixo e quente, céu azul forte, sombras longas e asfalto que reflete aparecem sem nenhum pedido correspondente.
- **É uma reta só, filmada.** Não há curvas, adversários disputando nem comando do jogador. Cada quadro pôde levar o tempo que quis para ficar pronto. O nosso tem cerca de 16 milésimos de segundo.

## 3. O que reaproveito dos outros trabalhos

O "vídeo com avião 3D" é o estudo do caça no cânion nevado, em `estudos/cenas-3d-realistas`. Se você se referia a outro, me avise.

| Origem | Técnica | Uso aqui |
|---|---|---|
| Estudo do caça | Céu como fonte única de luz e reflexo | Verniz do carro refletindo o mesmo céu do cenário |
| Estudo do caça | Relevo em blocos com menos detalhe ao longe | Colinas em volta da pista |
| Estudo do caça | Borrão com máscara, que mantém o avião nítido | Carro nítido, mundo borrado |
| Operação Alvorada | Níveis de 0 a 5 na mesma cena | Tecla que mostra o jogo nascendo das caixas, como no vídeo |
| Operação Alvorada | Molas para coice e balanço | Suspensão, câmera e tranco de marcha |
| Operação Alvorada | Modo leve para computador sem placa de vídeo | Passar no testador do Play |
| Street Basketball | Cartazes, tela de confronto e campeonato salvo | Equipes, tela de largada e temporada |
| Street Basketball | Corpos com esqueleto e trava de contato | Mão do mecânico presa à pistola e à roda |
| Jogos anteriores | Programa que guarda cada resultado e para no teto | Controle do gasto |

### A tela das duplas, aplicada às equipes

O que faz aquela tela funcionar: fundo de uma cor só por dupla, pessoas reais olhando para a câmera, luz lateral quente e o cartaz não escolhido escurecido. Aqui:

```text
+-------------+-------------+-------------+-------------+
|  AMARELO    |  VINHO      |  AZUL       |  VERDE      |
|  2 pilotos  |  2 pilotos  |  2 pilotos  |  2 pilotos  |
|  bico do    |  bico do    |  bico do    |  bico do    |
|  carro      |  carro      |  carro      |  carro      |
|  Nome       |  Nome       |  Nome       |  Nome       |
|  Velocidade |             |             |             |
|  Curva      |             |             |             |
|  Pneus      |             |             |             |
|  Boxes      |             |             |             |
+-------------+-------------+-------------+-------------+
   Piloto [A] [B]     Circuito     Dificuldade    [Correr]
```

Cada cartaz terá três camadas: cor, carro e pilotos. **O carro sai do nosso modelo no Blender**, e só os pilotos vêm da IA. Assim o carro escolhido é igual ao da corrida, e as camadas se movem de leve quando o cartaz é selecionado. Depois da escolha, o carro real se monta peça por peça na garagem enquanto a pista carrega.

## 4. Caminhos para fazer o carro

| Caminho | A favor | Contra |
|---|---|---|
| **A. Blender por programa (recomendado)** | É o método do vídeo. Peças separadas, chanfros, sombras de contato gravadas na textura, cartazes com o mesmo carro. Sem custo no fal.ai | Exige reinstalar o Blender |
| B. Modelagem em TypeScript | Nada a instalar | Chanfros e sombras de contato feitos à mão; não gera os cartazes |
| C. Imagem para modelo 3D no fal.ai | Rápido, US$ 0,60 por carro | Tudo vem fundido numa peça: a roda não gira nem sai no box, e os letreiros costumam vir borrados |

**Situação do Blender:** versão 4.5.18 reinstalada em 30/12/2026, com o comando `blender` respondendo.

**Disco:** a limpeza do cache de construção do Docker levou o espaço livre de 8,9 para 35 GB. Nenhuma imagem, contêiner ou volume foi apagado.

## 5. Do Blender para o navegador

| Pedido do vídeo | No Blender, uma vez | No jogo, a cada quadro |
|---|---|---|
| 1. Modelagem | Script em Python gera cerca de 25 peças, em três níveis de detalhe | Carro do jogador completo; os distantes usam as versões leves |
| 2. Materiais PBR | Sombra de contato, carbono e desgaste gravados em textura | Verniz só no carro do jogador e nos cartazes; pintura e números desenhados por código, uma por equipe |
| 3. Câmera | Nada | 5 m atrás, 1,4 m de altura, atraso nas curvas e 2 graus a mais de abertura em cada marcha |
| 4. Faíscas | Nada | Cerca de 500 por segundo, em riscos curtos que quicam na pista. Só quando o assoalho toca o chão |
| 5. Relevo | Árvores em três versões | Colinas por soma de ondas, planas a até 26 m da pista, com faixas de corte na grama |
| 6. Borrão | Nada | Oito leituras na direção do movimento e disco de roda borrado acima de certa rotação |

Três ajustes em relação ao vídeo:

- **Borrão mais fraco que 0,45 nas curvas**, porque o jogador precisa ler a freada. Dá para desligar.
- **Reflexo do asfalto simplificado**: brilho do céu e clarão das faíscas, sem reflexo completo da cena.
- **Texturas em arquivos ao lado do modelo**, em WebP, o formato que comprovadamente funciona no Play.

## 6. Jogabilidade

### Corrida

- 12 carros, em 6 equipes inventadas de 2 pilotos. Quatro equipes podem ser escolhidas; as outras duas só competem.
- Cinco luzes na largada. Queimar a largada custa 5 segundos.
- 3, 5 ou 10 voltas. A de 5 é a padrão e é calibrada para exigir uma parada.
- Quatro rodas fora da pista: aviso, e punição a partir do terceiro.
- Batida gasta a asa dianteira e tira aderência. O box troca a asa.

| Modo | Conteúdo |
|---|---|
| Corrida rápida | Equipe, circuito, voltas e dificuldade |
| Campeonato | Três etapas, com pontos e progresso salvo |
| Contra o relógio | Sozinho, contra o fantasma da sua melhor volta |

### Circuitos

| Circuito | Luz | Caráter |
|---|---|---|
| Serra | Fim de tarde, como no vídeo | Colinas, retas longas |
| Litoral | Meio-dia, com mar | Curvas médias, vento |
| Cidade | Noite, com refletores | Muros próximos, curvas lentas |

Os três são traçados originais, com 4 a 5 km. A Serra vem primeiro; os outros só começam depois da sua aprovação.

### Física do carro

Modelo próprio, em passo fixo de 120 vezes por segundo, separado do desenho e testável:

- motor com 8 marchas e curva de torque, arrasto e pressão aerodinâmica que cresce com o quadrado da velocidade;
- aderência limitada por eixo: quem freia forte tem menos para virar;
- peso que se transfere na freada e na curva, visível na suspensão;
- zebra, grama e brita com aderências diferentes;
- vácuo atrás de outro carro e bateria de impulso;
- ajudas graduais: freio, tração, linha ideal e marcha automática.

### Pneus e combustível

| Composto | Aderência | Duração |
|---|---|---|
| Macio | Maior | Curta |
| Médio | Média | Média |
| Duro | Menor | Longa |

O desgaste depende de quanto o pneu escorrega e freia. Pneu gasto alonga a freada e aparece liso na imagem. Combustível pesa: tanque cheio deixa o carro mais lento, e tanque vazio encerra a corrida.

### Boxes

1. O jogador pede a parada, e o engenheiro responde no rádio. Escolhe composto e litros.
2. Entra na via dos boxes, com limite de 80 km/h. O limitador é automático no nível fácil.
3. Freia sobre a marca. Parar torto atrasa a equipe.
4. Entram os 16 mecânicos: 3 por roda (pistola, roda velha, roda nova), 2 nos macacos, 1 no combustível e 1 no semáforo.
5. O carro sobe, as rodas saem e entram de verdade, a mangueira encaixa.
6. Luz verde: o jogador arranca. Sair antes causa punição.

| Parada | Duração no jogo | Referência |
|---|---|---|
| Só pneus | 2,2 a 3,5 s | As equipes reais ficam [perto de 2 s](https://www.formula1.com/en/latest/article/anatomy-of-a-pit-stop-how-do-f1-teams-service-their-cars-in-less-than-two.5p9LNdd8XJdvP4mRsXoGsB) |
| Pneus e combustível | 5 a 9 s | Limite histórico de [cerca de 12 litros por segundo](https://skysports.com/f1/news/3322581/pit-stop-q-a) |

**Um detalhe de realismo:** a categoria real [proibiu o abastecimento desde 2010](https://en.wikipedia.org/wiki/Pit_stop). Como você pediu, ele fica ligado, com opção de desligar para quem quiser a regra atual.

### Adversários

Seguem uma linha ideal calculada para cada circuito, com velocidade limitada pela aderência. Cada piloto tem ritmo, agressividade e chance de erro próprios. Eles ultrapassam, defendem e param nos boxes com a mesma física do jogador, sem velocidade falsa para alcançá-lo.

## 7. Controles

| Ação | Teclado | Controle | Celular |
|---|---|---|---|
| Virar | `A` `D` ou setas | Analógico | Arrastar à esquerda |
| Acelerar | `W` ou seta para cima | Gatilho direito | Automático, com opção manual |
| Frear | `S` ou seta para baixo | Gatilho esquerdo | Botão grande à direita |
| Impulso | `Espaço` | `A` | Botão |
| Marchas manuais | `E` e `Q` | Botões superiores | Não tem |
| Pedir box | `B` | `Y` | Botão |
| Câmera | `C` | `X` | Botão no canto |
| Pausar | `Esc` | Menu | Botão no canto |

No teclado, a direção é suavizada conforme a velocidade. Não uso a inclinação do celular, porque o Play pode bloquear o sensor.

## 8. Telas e sons

**Telas:** abertura em vídeo, modos, escolha de equipe, estratégia (pneu e combustível), garagem com o carro se montando, largada, corrida, painel de box, pausa, opções, resultado e pódio. O painel da corrida mostra posição, volta, tempos, velocidade, marcha, pneus por roda, combustível, impulso e mapa.

**Câmeras:** perseguição (padrão), cabine no alto do arco, bico e televisão. A última aparece na volta final e na repetição da chegada.

| Som | Como é feito |
|---|---|
| Motor | Gravações em 6 faixas de rotação, com e sem aceleração, misturadas conforme o giro |
| Carro | Marcha, vento, pneu cantando, zebra, brita, faísca, batida |
| Adversários | Motor simplificado, com mudança de tom na passagem |
| Boxes | Pistolas, macaco, mangueira, limitador |
| Rádio | Cerca de 120 falas curtas do engenheiro, em português, com legenda (seção 18) |
| Público e música | Torcida e 4 músicas; na corrida a música vem baixa e pode ser desligada |

O motor é o som mais arriscado: emendar as faixas sem degrau exige ajuste fino. Você aprova esse som na etapa 2.

## 9. O que falta no EGM 3D

A versão 0.6.1 já traz céu como luz, acabamento de filme, qualidade automática, carregamento de modelos, cópias em massa e sons gravados.

| Falta | Onde faço primeiro | Vale levar ao motor? |
|---|---|---|
| Borrão de movimento com máscara | Jogo, a partir do protótipo do caça | Sim, como opção do `createFilmLook` |
| Faíscas em risco que quicam | Jogo | Sim |
| Sombra do sol que acompanha o carro | Jogo | Sim |
| Tom do som que muda enquanto toca | Jogo: hoje o tom só é definido no início | Sim |
| Física de carro, pista por curva e linha ideal | Jogo | Só depois de um segundo jogo de corrida |

Nada disso trava o jogo. Uma versão 0.7.0 do motor seria uma entrega separada, com o seu OK.

## 10. Desempenho e testes

### Metas

| Situação | Meta |
|---|---|
| Intel UHD 630, dentro de um iframe como o do Play, em 1280 x 720 | 55 quadros por segundo ou mais, com 12 carros e box em uso |
| Trancos | Nenhum quadro acima de 50 milésimos na corrida |
| Computador sem placa de vídeo | Abre e joga no modo leve, dentro dos 30 s do testador do Play |
| Celular | 30 quadros por segundo ou mais; medido no seu aparelho |
| Até poder jogar | 15 MB baixados |
| Pacote completo | 60 MB; o Play aceita 200 MB |

Orçamento por quadro: até 400 mil triângulos e 150 comandos de desenho. Se faltar tempo na placa, corto nesta ordem: resolução, alcance das árvores, leituras do borrão, detalhe dos adversários.

Um teste gráfico por vez, com o Mac frio. Antes de medir, confiro o limite de velocidade do processador, porque calor já falsificou medições.

### Testes

- Regras escritas com testes antes do código e 80% de cobertura: física, voltas, desgaste, combustível, boxes, punições, pontos e adversários.
- Robô que corre os 3 circuitos, para nos boxes, vence, perde e fica sem combustível.
- Conferência de contato: mão a menos de 3 cm da peça, pé sem escorregar mais de 3 cm.
- Tiras de quadros da parada e fotos dos níveis de 0 a 6, sempre no mesmo instante.
- Moldura igual à do Play no Chrome, no Firefox e no Safari, mais o testador do próprio Play em marcha lenta.

## 11. Custos

Preços conferidos em 30/12/2026.

| Serviço | Preço | Fonte |
|---|---|---|
| Nano Banana Pro | US$ 0,15 por imagem até 2K | [fal.ai](https://fal.ai/models/fal-ai/nano-banana-pro) |
| PATINA (relevo e rugosidade) | US$ 0,01 mais US$ 0,01 por megapixel, por mapa | [fal.ai](https://fal.ai/models/fal-ai/patina) |
| Tripo H3.1 | US$ 0,40 com textura em alta, mais US$ 0,20 com geometria detalhada | [fal.ai](https://fal.ai/models/tripo3d/h3.1/multiview-to-3d) |
| Meshy | US$ 0,20 pelo esqueleto, mais US$ 0,12 por animação | [fal.ai](https://fal.ai/models/fal-ai/meshy/rigging/multi-animation) |
| HappyWan | US$ 0,10 por segundo em 720p e US$ 0,20 em 1080p; **metade até as 21:00 de 13/01/2027, horário de Brasília** | [fal.ai](https://fal.ai/models/alibaba/happy-wan/image-to-video) |
| SAM 3D Body (lê a pose numa imagem) | US$ 0,02 por imagem | [fal.ai](https://fal.ai/models/fal-ai/sam-3/3d-body) |
| ElevenLabs, efeitos | 40 créditos por segundo | [ElevenLabs](https://elevenlabs.io/pricing) |
| ElevenLabs, música | Cerca de 900 créditos por minuto | [ElevenLabs](https://elevenlabs.io/pricing) |
| ElevenLabs, voz | 1 crédito por letra | [ElevenLabs](https://elevenlabs.io/pricing) |

### fal.ai

| Item | Conta | Base (US$) | Retrabalho (US$) | Total (US$) |
|---|---|---:|---:|---:|
| Imagens | 49, mais 20 refeitas | 7,35 | 3,00 | 10,35 |
| Relevo de texturas | 16, mais 4 refeitas, a US$ 0,05 | 0,80 | 0,20 | 1,00 |
| Pessoas em 3D | Piloto e mecânico: modelo 0,60 cada, esqueleto 0,20 cada, 10 animações | 2,80 | 1,52 | 4,32 |
| Vídeos, preço cheio | Abertura e 4 pódios em 1080p, 4 gestos de box em 720p, 5 s cada, em duas tentativas | 7,00 | 7,00 | 14,00 |
| Poses dos mecânicos | 160 quadros, mais 80 refeitos | 3,20 | 1,60 | 4,80 |
| **Soma, preço cheio** | | **21,15** | **13,32** | **34,47** |
| **Soma, vídeos com desconto** | | **17,65** | **9,82** | **27,47** |

As 49 imagens: 4 estudos do carro, 2 pessoas, 10 texturas comuns, 6 texturas dos outros circuitos, 3 horizontes, 2 torcidas, 8 pilotos, 4 cartazes, 4 pódios e 6 artes (capa, ícone, logotipo, abertura e loja).

**Teto pedido: US$ 40.** Sobram US$ 5,53 no pior caso, e o programa recusa qualquer pedido que passe disso. Para comparar: o Street Basketball registrou US$ 12,96 e a Operação Alvorada, US$ 9,11.

### ElevenLabs

| Item | Conta | Créditos |
|---|---|---:|
| Efeitos | 40 sons de 5 s | 8.000 |
| Músicas | 4 de 1 minuto | 3.600 |
| Rádio | 60 falas de 60 letras (ampliado para 120 na seção 18) | 3.600 |
| Segunda tentativa de tudo | | 15.200 |
| **Total** | | **30.400** |

**Teto pedido: 32 mil créditos.** Confiro o saldo antes de começar. Pelo fal.ai, o mesmo áudio custaria cerca de US$ 6,32 e entraria no teto de US$ 40.

**Licença:** os [termos de música](https://elevenlabs.io/music-terms) liberam uso comercial a partir do plano Starter, mas tratam jogos à parte. Eles cobrem jogo independente com receita abaixo de US$ 500 mil por título e US$ 1 milhão por desenvolvedor.

### Sem custo

Blender, carro, pinturas, patrocinadores inventados, árvores, equipamentos de box, placas, relevo e efeitos.

## 12. Nome e marca

O guia oficial da categoria diz que suas marcas [não podem ser usadas para batizar nenhum jogo](https://www.formula1.com/en/toolbar/guidelines.html). A empresa também lista "Formula 1", "Formula One" e "Grand Prix" [entre as suas marcas](https://formula1.com/en/toolbar/legal-notices.html). Publicar como "F1 3D" traz risco real de remoção e de cobrança.

**Proposta:** manter `f1-3d` só como nome da pasta enquanto o jogo é feito, e usar outro nome no jogo, na página do Play e nas palavras-chave. Como o repositório é público, o ideal é trocar também a pasta antes de enviar o código.

| Sugestão | Tom |
|---|---|
| **Bandeirada** (recomendada) | Curto, brasileiro, fala da chegada |
| Volta Final | Dramático |
| Monoposto 3D | Descritivo |
| Pé Embaixo | Popular, divertido |

Não pesquisei registro de marca para esses nomes; faço isso com o que você escolher. Equipes, pilotos, pinturas e patrocinadores serão todos inventados, e o carro não vai imitar nenhum modelo real.

### Nome escolhido: Formula Z - 3D

Verificação de 30/12/2026. É uma triagem, não um parecer jurídico. **Risco de baixo a médio.**

- **Nenhum jogo de corrida, categoria ou marca de jogos** com esse nome foi encontrado.
- **Brasil:** a [busca pública do INPI](https://busca.inpi.gov.br/pePI) (Instituto Nacional da Propriedade Industrial) traz um só registro exato, de uma confecção, já extinto. "Fórmula Truck" e "Formula Indy" têm outros donos, então a palavra "Formula" não é exclusiva da F1.
- **O nome já existe em outros jogos:** um [simulador de farmácia no Steam](https://store.steampowered.com/app/5364440) e um [jogo de zumbis no itch.io](https://jasper18.itch.io/formula-z). Isso atrapalha a busca e a exclusividade.
- **Ponto de atenção:** a dona da F1 já [ganhou uma disputa contra "Team F1"](https://ipkitten.blogspot.com/2014/10/formula-one-literally-in-fast-track.html), também para jogos. O caso tratava de "F1", não de "Formula".
- **Não verificado:** marcas europeias e consulta ao vivo nos Estados Unidos.

Cuidados: nunca escrever "F1", "Formula 1" ou "Grand Prix" no título, no logo ou nas palavras-chave, não usar letras inclinadas parecidas com as da categoria e avisar na página que o jogo não tem ligação com ela.

## 13. Etapas e aprovações

| # | Entrega | Gasto acumulado, no máximo (US$) |
|---|---|---:|
| 0 | Blender funcionando, disco liberado, pasta de trabalho própria | 0 |
| 1 | Corrida jogável com caixas: física, voltas, adversários, pneus, combustível, box, teclado e toque, com testes | 0 |
| 2 | Uma reta e uma curva da Serra com o carro final, nos níveis de 0 a 6, e som do motor | 4 |
| | **Pausa A: você aprova carro, luz, velocidade e som** | |
| 3 | Uma parada completa nos boxes, com os 16 mecânicos | 18 |
| | **Pausa B: você aprova os movimentos** | |
| 4 | Serra completa, com os 12 carros e a escolha de equipe, tempo variável com chuva e rádio da equipe | 22 |
| | **Pausa C: você joga uma corrida inteira** | |
| 5 | Litoral, Cidade, campeonato, contra o relógio, vídeos e música | 35 |
| | **Pausa D: você aprova o conjunto** | |
| 6 | Desempenho, celular, testador do Play, página da loja | 35 |
| 7 | Envio de código e publicação, só com o seu pedido | 35 |

Os vídeos de abertura e pódio podem ser antecipados logo após a pausa A, para aproveitar o desconto.

**Movimento dos mecânicos (etapa 3):** é a parte que mais pode decepcionar. O caminho tem quatro passos:

1. Gerar um vídeo curto de cada gesto, como referência de ritmo e postura.
2. Ler a pose quadro a quadro.
3. Corrigir no Blender, com a mão presa à ferramenta e o pé preso ao chão.
4. Conferir em tiras de quadros.

O vídeo é referência; o contato certo vem da correção. Nunca usamos esse caminho até o fim, por isso ele tem pausa própria. Se a leitura de pose falhar, animo à mão no Blender a partir do mesmo vídeo.

**Pasta de trabalho:** recomendo um worktree próprio, `easy-game-maker-examples-f1`, no ramo `feat/f1-3d`, com o jogo em `f1-3d/`. A pasta atual está 6 commits atrás do repositório remoto e tem um arquivo seu alterado no `star-catch`. O plano fica aqui, onde você pediu.

## 14. Riscos

| Risco | O que faço |
|---|---|
| Uso do nome F1 | Outro nome na publicação (seção 12) |
| Mecânicos com movimento falso | Etapa própria, medida de contato e pausa B antes de seguir |
| 12 carros, 16 mecânicos e borrão na placa integrada | Três níveis de detalhe, um só desenho para todos os mecânicos e medição desde a etapa 2 |
| Carro difícil de dirigir no teclado ou no toque | Etapa 1 inteira com caixas, antes de gastar |
| Som de motor artificial | Aprovação na pausa A; se preciso, misturo com som sintetizado |
| Vídeos fora do prazo do desconto | O teto já conta o preço cheio |
| Disco quase cheio | Liberar espaço antes; arquivos brutos fora do Git |
| Blender lento neste Mac | Uso só para gerar arquivos; a imagem final é do navegador |
| Rosto de piloto parecido com pessoa real | Descrições inventadas, sem nome real, e conferência antes de usar |
| Enjoo com borrão e câmera | Opção de desligar os dois |

**Fora desta versão:** corrida entre jogadores pela internet, editor de pintura e carro de segurança.

## 15. Decisões suas

| # | Pergunta | Minha sugestão |
|---|---|---|
| 1 | Aprova os tetos de US$ 40 no fal.ai e 32 mil créditos no ElevenLabs? | Sim |
| 2 | Posso reinstalar o Blender (4.5.18, 340 MB)? | Sim, é o que mais aproxima do vídeo |
| 3 | Você consegue liberar espaço no disco? | 20 GB ou mais |
| 4 | Qual será o nome público? | Bandeirada |
| 5 | Três circuitos ou só um, mais caprichado? | Três, com a Serra aprovada antes |
| 6 | O jogo pende para simulação ou para diversão imediata? | Dirigir fácil com ajudas ligadas e realismo ao desligá-las |
| 7 | Posso usar um worktree próprio? | Sim |

### Respostas do dono (30/12/2026)

1. Pode reinstalar o Blender. Feito.
2. Espaço em disco: só pelo cache e pelas imagens sem uso do Docker. Feito, apenas com o cache.
3. Nome público: **Formula Z - 3D**.
4. Três circuitos.
5. Direção fácil com as ajudas ligadas e realista sem elas.
6. Trabalho na pasta `easy-game-maker-examples/f1-3d`.

## 16. O que a etapa 1 entregou

- Corrida jogável com volumes simples nos três circuitos (4,2, 4,3 e 4,1 km), com 12 carros.
- Largada com cinco luzes, voltas, punições, danos, pneus, combustível, impulso e classificação.
- Parada completa: pedido, via de 80 km/h, 16 mecânicos, troca, abastecimento e luz verde.
- Três níveis: Fácil, Médio e Realista. São 79 testes, com 98% de cobertura das regras, e uma revisão independente cujos oito achados foram corrigidos. Um jogador simulado, só com teclas e 0,15 s de reação, termina a volta em todos os circuitos e níveis. No fácil, sem nenhuma batida.
- Medição dentro de um iframe de 1280x720, na Serra, com desenho a 90% da resolução: 60 quadros por segundo na Intel UHD 630, com o pior quadro em 16,8 ms. Ainda sem os modelos definitivos, que vão pesar mais.
- Ainda não existem: campeonato na tela, contra o relógio, fantasma, borrão de movimento, faíscas e sons gravados. O motor atual é provisório.

Para jogar: `npm run dev` dentro da pasta do jogo.

## 17. O que a etapa 2 entregou (pausa A)

Amostra em vídeo, com som: `docs/amostras/etapa-2.mp4` (22 s, 60 quadros por segundo, fora do Git).

- **Carro:** modelado por programa no Blender, com asas, halo, suspensão, piloto e rodas separadas, em dois níveis de detalhe. Pinturas e patrocinadores inventados.
- **Serra:** asfalto, zebra, grama com tufos, árvores de copa cheia, placas, céu com nuvens e montanhas ao fundo, com luz de fim de tarde.
- **Velocidade:** borrão de movimento que deixa os carros nítidos (dá para desligar na pausa), rodas borradas, faíscas que quicam, clarão no asfalto, fumaça de pneu e poeira.
- **Som:** o motor é calculado explosão por explosão, em sete faixas de giro, e não gravado. As quatro gravações do ElevenLabs oscilavam de nota e não serviram. Pneu, vento, zebra, terra, marcha, raspada, batida e público são gravações do ElevenLabs.
- **Gasto:** US$ 0,70 no fal.ai e cerca de 1.904 créditos no ElevenLabs (estimativa do registro local).
- **Testes:** 89 passando, com 98% de cobertura das regras e do motor. O pacote tem 6 MB e foi conferido dentro de um iframe.

| Medição em iframe de 1280x720 | Média | Pior quadro | Triângulos |
|---|---:|---:|---:|
| Intel UHD 630, Serra, primeira medição (antes do som) | 60 | 16,8 ms | 738 mil |
| Intel UHD 630, Serra, medição final | 55 | 66,6 ms | 547 mil |
| Intel UHD 630, Litoral, medição final | 60 | 49,9 ms | 621 mil |
| AMD 5300M, Serra, medição final | 59 | 83,3 ms | 698 mil |
| Intel UHD 630, Serra, repetida com a máquina mais livre | 60 | 16,8 ms | 666 mil |

Nas medições finais o Mac estava muito carregado por outros programas (carga perto de 50). Numa medição seguinte, os quadros lentos não coincidiram com nenhum trabalho pesado do jogo. Repetida com a carga mais baixa, a Serra cumpriu a meta (última linha da tabela).

Pendências conhecidas:

- Triângulos acima da meta de 400 mil.
- Boxes, mecânicos e arquibancadas ainda são volumes simples (etapas 3 e 4).
- Litoral e Cidade só receberam o carro, o asfalto e a grama novos (etapa 5).
- A comparação lado a lado dos níveis de imagem de 0 a 6 não foi feita; o vídeo mostra só o resultado final.

## 18. Rádio da equipe e tempo variável (pedido em 30/12/2026)

O rádio e a chuva funcionam juntos: o céu muda, a pista muda, e o engenheiro avisa a tempo de decidir. Os dois entram na etapa 4, para você já julgar uma corrida completa na pausa C. Na etapa 3 entram só as falas da parada, para você aprovar a voz mais cedo.

### Tempo e pista

O jogo guarda dois valores: o tempo no céu e a água no asfalto, de 0 a 1. A água sobe com a chuva e desce devagar depois, mais rápido no trilho por onde os carros passam.

| Situação | Efeito na pista | Melhor pneu |
|---|---|---|
| Sol | Asfalto quente, o macio gasta mais | Médio ou duro |
| Nublado | Asfalto frio, o duro demora a aquecer | Macio ou médio |
| Garoa ou pista secando | Pouca água, zebra e grama escorregam | Intermediário (novo, faixa verde) |
| Chuva forte | Muita água, freada longa, poças | Chuva (novo, faixa azul) |

- Pneu liso no molhado perde muita aderência; pneu de chuva no seco esquenta e acaba em poucas voltas. Por isso, errar a hora da parada custa tempo.
- O tempo é sorteado antes da largada e fica fixo naquela corrida. A maioria das corridas é seca; em corridas de 3 voltas há no máximo uma mudança.
- Os adversários seguem o mesmo tempo e também decidem quando parar, uns mais cedo e outros mais tarde.
- Na imagem: céu que fecha, asfalto que escurece e reflete, borrifo atrás dos carros, gotas na câmera e luz traseira piscando. Tudo por cálculo, sem gasto.
- Opção no menu: tempo variável, sempre seco ou sempre com chuva.

### Quando o rádio fala

O engenheiro calcula com os números reais do carro (gasto do pneu, litros por volta, água na pista), então a orientação vale a pena ser seguida.

| Prioridade | Situação | Exemplo |
|---:|---|---|
| 1 | Perigo ou punição | "Asa quebrada. Para no box, para no box." |
| 2 | Chamada de parada | "Box nesta volta, box nesta volta. Pneu médio está pronto." |
| 3 | Aviso com antecedência | "Pneu cai na volta sete. Planeja o box para a volta seis." |
| 3 | Combustível | "Você tem gasolina para duas voltas." |
| 3 | Chuva chegando | "Chuva em uma volta. Vamos de intermediário." |
| 3 | Pista secando | "A pista está secando. Pensa no pneu liso." |
| 4 | Durante a parada | "Freia na marca." "Segura. Segura. Vai, vai, vai!" |
| 5 | Corrida | "Carro colado atrás." "Última volta." "Volta mais rápida!" |

Regras para não cansar:

- uma fala por vez, com 8 segundos de intervalo no mínimo, menos nas prioridades 1 e 2;
- a mais urgente corta a menos urgente, e fala que perdeu o sentido é descartada;
- a mesma situação tem de duas a três versões;
- a chamada de parada se repete uma vez se o jogador não responder, e depois o engenheiro respeita a decisão;
- na chamada aparece um botão: um toque em `B` aceita o pneu e os litros sugeridos;
- toda fala tem legenda, e as opções trazem rádio completo, só o essencial ou desligado.

O número da volta é gravado junto da frase ("box na volta seis"), e não colado de pedaços, para soar natural. O som passa por um filtro de rádio, com o estalo de abrir e fechar o canal, e o motor baixa um pouco enquanto ele fala.

### Custo

| Item no ElevenLabs | Créditos |
|---|---:|
| Já gasto até a etapa 2 | 1.904 |
| 120 falas de 55 letras | 6.600 |
| Sons de chuva, borrifo e trovão | 1.200 |
| Efeitos dos boxes e os que faltam | 3.000 |
| 4 músicas | 3.600 |
| **Soma, sem refazer nada** | **16.304** |
| **Refazendo uma vez tudo o que falta** | **30.704** |

Cabe no teto de 32 mil, e o fal.ai não muda. **Atenção:** a conta do ElevenLabs tinha 19.566 créditos livres em 30/12, antes da etapa 2, portanto cerca de 17.600 agora. Isso cobre a soma sem refazer, mas não a segunda tentativa de tudo. Se faltar, espero a renovação do mês ou pergunto a você antes.

### O que muda no trabalho

- Regras novas com testes: tempo, água, dois compostos, aderência por água, estratégia do engenheiro e dos adversários.
- O painel de box passa a ter 5 pneus, com o sugerido em destaque.
- Risco principal: equilibrar a chuva para que ela mude a corrida sem virar loteria. Um simulador de corridas completas mede quanto se ganha ao parar na hora certa.

## 19. O que a etapa 3 entregou (pausa B, aprovada em 30/12/2026)

Amostra em vídeo: `docs/amostras/etapa-3.mp4`. Mostra a parada como no jogo, com som, e depois de perto em câmera lenta, por dois lados.

- **Mecânicos:** 16 por equipe, com macacão e capacete modelados a partir de uma ficha gerada no fal.ai e pintados com as cores e o nome de cada equipe. Dois níveis de detalhe: 9.000 e 1.500 triângulos.
- **Movimentos:** calculados a cada quadro, sem captura nem vídeo comprado. Cada mecânico segue a ferramenta que tem na mão, dá passos de verdade e olha para o que faz.
- **Funções:** por roda, um solta e aperta, um tira e um põe; dois macacos, um na mangueira e um na placa. Quem aperta levanta a mão quando a porca está firme.
- **Garagens:** as seis equipes têm painéis, luzes, telas, armários, estantes de pneus, braço da mangueira e posto no muro. A câmera se acostuma com a sombra do prédio.
- **Câmera e tela:** volta em torno do carro durante o serviço, com cronômetro e a etapa em andamento.
- **Som:** pistolas, macaco, queda do carro, engate da mangueira, combustível e o corte do limitador na via.
- **Rádio:** nove falas curtas com filtro e legenda. Há duas vozes gravadas; a voz A está no jogo, e a voz B está em `docs/amostras/radio` para comparar.
- **Gasto da etapa:** US$ 0,95 no fal.ai (total de US$ 1,65) e cerca de 706 créditos no ElevenLabs (total de 2.610).
- **Testes:** 117 passando, com 98% de cobertura das regras e do motor. Os testes garantem que as mãos alcançam as ferramentas, que ninguém atravessa o colega e que o carro sai sem encostar na equipe nos três circuitos.
- **Pacote:** 6,8 MB, conferido dentro de um iframe.

| Fluidez da parada, Intel UHD 630, 1280x720 | Média parado | Pior quadro parado |
|---|---:|---:|
| Cidade | 60 | 20,0 ms |
| Serra, três medidas seguidas | 53 a 58 | 22,2 a 58,0 ms |

O Mac estava com carga entre 12 e 21 por causa de outros programas, e o jogo usa cerca de 3 ms de processador por quadro no box. A Serra precisa ser medida de novo com a máquina livre.

Pendências conhecidas:

- Cerca de 730 mil triângulos no pior momento da parada, ainda acima da meta de 400 mil.
- A troca da asa dianteira conta no tempo, mas ainda não tem animação própria.
- Arquibancadas e público seguem simples (etapa 4).
- Eu não escuto o resultado: a voz e o equilíbrio dos sons dependem da sua avaliação.

## 20. O que a etapa 4 entregou (pausa C, aprovada em 30/12/2026)

Amostra em vídeo: `docs/amostras/etapa-4-chuva.mp4`, os primeiros segundos de uma corrida na chuva, com som.

- **Escolha de equipe:** um cartaz por equipe, com os dois pilotos (inventados), as quatro notas e a escolha do piloto. A tela seguinte tem circuito, voltas, tempo, pneu, combustível da largada e tipo de direção.
- **Tempo variável:** sol, nuvens, chuva que chega, chuva que para e chuva a corrida toda. A pista molha e seca aos poucos, e o trilho dos carros seca primeiro.
- **Cinco pneus:** macio, médio, duro, intermediário e chuva. Liso na chuva forte perde de 20 a 50 segundos por volta.
- **Engenheiro no rádio:** 77 falas gravadas. Ele avisa a chuva com antecedência, chama para o box com pneu e litros já escolhidos, e o botão Box (tecla B) aceita. O rádio pode ficar completo, essencial ou desligado.
- **Adversários:** os 11 usam o mesmo cálculo do engenheiro para decidir quando parar, com pequenas diferenças entre eles, e ficam cautelosos no molhado.
- **Imagem da chuva:** asfalto escuro com poças e anéis de gotas, céu fechado, neblina, borrifo dos pneus, gotas na lente e luz traseira piscando.
- **Serra final:** arquibancadas em degraus, com cobertura e público que se mexe.
- **Boxes:** a troca do bico agora tem dois mecânicos próprios, que levam o velho e trazem o novo.
- **Chegada:** câmera de televisão na beira da pista. Antes, a corrida congelava na bandeirada.
- **Gasto da etapa:** US$ 0,75 no fal.ai (total de US$ 2,40, para um limite de US$ 22) e cerca de 3.000 créditos no ElevenLabs (total estimado de 5.600).
- **Testes:** 153 passando, com 98% de cobertura das regras. Uma corrida inteira de cinco voltas foi jogada no navegador por um jogador automático, da escolha da equipe ao resultado, sem erros (`tools/inteira.mjs`).
- **Pacote:** 8,6 MB, com 3 MB baixados para começar, conferido dentro de um iframe.

| Fluidez, Intel UHD 630, 1280x720 | Média | Observação |
|---|---:|---|
| Serra, sol | 60 | Nenhum quadro acima de 33 ms |
| Serra, chuva | 57 | 83 e 133 ms no primeiro quarto de segundo, com o carro parado na largada |
| Parada na chuva, carro parado | 56 | Pior quadro de 21,8 ms |
| Parada na chuva, andando | 59 | Pior quadro de 20,7 ms |

Pendências conhecidas:

- O pior momento da parada chega a 818 mil triângulos, ainda acima da meta de 400 mil, embora a fluidez esteja dentro da meta.
- No modo Fácil, um jogador automático que só acelera e aceita as chamadas venceu por 8,9 segundos. Pode estar fácil demais: depende da sua avaliação.
- A voz e o equilíbrio dos sons, agora com chuva e trovão, dependem dos seus ouvidos.
- Litoral e Cidade seguem com a paisagem simples (etapa 5).

## 21. O que a etapa 5 entregou (pausa D, aprovada em 30/12/2026)

Amostra em vídeo: `docs/amostras/etapa-5.mp4`, um trecho do Litoral e um da Cidade, com som e música.

- **Litoral:** ilha de areia com mar, barcos, guarda-sóis, coqueiros e uma vila.
- **Cidade:** noite com prédios de janelas acesas, torres de luz, cercas e asfalto que clareia sob cada torre.
- **Abertura:** vídeo com o carro na chuva enquanto o jogo carrega.
- **Três modos:** corrida rápida, campeonato e contra o relógio.
- **Campeonato:** três etapas (Serra, Litoral e Cidade), pontos de 25 a 1 para os dez primeiros e progresso salvo no aparelho. Recomeçar pede confirmação.
- **Contra o relógio:** volta sozinho contra o fantasma da melhor volta, com a diferença de tempo na tela. Sair da pista anula a volta. O recorde de cada circuito fica salvo.
- **Pódio:** quem chega entre os três primeiros vê a festa da sua equipe em vídeo, atrás do resultado.
- **Garagem:** o carro termina de ser montado (rodas e bico) ao entrar na tela da corrida.
- **Música:** quatro trilhas sem emenda (menu, corrida, noite e pódio), baixas durante a corrida, com botão para desligar.
- **Gasto da etapa:** US$ 6,20 no fal.ai (total de US$ 8,60, para um limite de US$ 35) e cerca de 3.600 créditos no ElevenLabs (total estimado de 9.200).
- **Testes:** 163 passando, com 98% de cobertura das regras. As telas novas foram percorridas no navegador, com o carro posto perto da bandeirada para chegar ao resultado de cada etapa.
- **Pacote:** 24 MB no total (limite de 60), com cerca de 5 MB baixados até a corrida começar, conferido dentro de um iframe.

| Fluidez, Intel UHD 630, 1280x720, sol | Média | Observação |
|---|---:|---|
| Serra | 58 | Um quadro de 67 ms na largada, com o carro parado |
| Litoral | 59 | Quadros de até 100 ms no primeiro meio segundo, com o carro parado |
| Cidade | 60 | Pior quadro de 50 ms, na largada |
| Parada na Serra, carro parado | 56 | Pior quadro de 75 ms |
| Parada na Serra, andando | 53 | Pior quadro de 91 ms |

Pendências conhecidas:

- A parada está abaixo da meta ao andar (55 quadros por segundo) e tem engasgos isolados de 75 a 91 ms, quase todos de processador. O Mac estava com outros programas abertos. Fica para a etapa 6.
- O pior momento da parada caiu de 873 mil para cerca de 740 mil triângulos, ainda acima da meta de 400 mil.
- A repetição da chegada ficou de fora: a câmera de televisão aparece ao vivo na bandeirada.
- No modo Fácil, a corrida pode estar fácil demais: depende da sua avaliação.
- A música e o equilíbrio dos sons dependem dos seus ouvidos.
- A fluidez da chuva nos dois circuitos novos e em celular de verdade ainda não foi medida (etapa 6).

## 22. O que a etapa 6 entregou (30/12/2026)

- **Teste da loja:** uma cópia do testador do Play rodou no pacote montado pelo `egm publish --dry-run` e aprovou, sem avisos de erro. Na primeira vez ele reprovou: a política de segurança do Play bloqueia texturas embutidas em modelos, e as equipes de box apareceriam sem pintura. As texturas agora são arquivos à parte (`tools/separar.mjs`).
- **Sem placa de vídeo:** o jogo fica pronto em cerca de 10 segundos. O desenho ficou mais leve, e a corrida anda no tempo certo mesmo com poucos quadros. Antes, ela ficava em câmera lenta.
- **Celular:** acelera sozinho, vira arrastando o lado esquerdo da tela, com botões de freio e impulso. O painel do box recolhe sozinho.
- **Voltar à pista:** botão que aparece depois de 2 segundos parado fora dela.
- **Largada:** os carros já prontos são reaproveitados e os efeitos são preparados antes, o que tirou o engasgo do primeiro segundo.
- **Página da loja:** `egm.publish.json`, capa, ícone, seis capturas e README. Versão 1.0.0. O texto diz que o jogo não tem ligação com nenhuma categoria, equipe ou piloto de verdade.
- **Gasto da etapa:** zero. Total de US$ 8,60 no fal.ai e cerca de 9.200 créditos no ElevenLabs.
- **Testes:** 163 passando, com 98% de cobertura das regras. Corridas inteiras com chuva nos três circuitos, sem erros.
- **Pacote:** 23,4 MB (limite de 60), com 4,1 MB baixados até correr.

| Fluidez, Intel UHD 630, 1280x720 | Média | Observação |
|---|---:|---|
| Largada na Serra, sol | 58 a 60 | Quadros de 50 ms na medição de 58, com o Mac ocupado |
| Largada na Cidade, chuva | 60 | Nenhum quadro acima de 45 ms |
| Largada no Litoral, chuva | 54 | Mac ocupado por outros programas |
| Parada, carro parado | 58 | Pior quadro de 19,6 ms |
| Parada, andando | 58 | Pior quadro de 34,7 ms |

Sobre os engasgos da etapa 5: a gravação do processador mostrou o jogo parado, à espera da vez, enquanto outros programas do Mac ocupavam os núcleos. Não eram do jogo.

Pendências conhecidas:

- **Celular de verdade:** só foi testado em emulação. A meta de 30 quadros por segundo precisa do seu aparelho.
- **Safari:** o motor dele (WebKit) abriu e correu sem erros, a 28 quadros por segundo no navegador de teste. Falta ver no Safari comum.
- **Firefox:** não testado. O Firefox de teste instalado não funciona com a versão atual da ferramenta, e baixar outro depende da sua autorização.
- **Sem placa de vídeo:** anda a cerca de 4 a 6 quadros por segundo neste Mac ocupado. Abre e corre, mas não é confortável.
- **Parada nos boxes:** o pior momento tem 714 mil triângulos, acima da meta de 400 mil, com a fluidez dentro da meta.
- **Som, música e dificuldade do modo Fácil:** dependem da sua avaliação.

## 23. Etapa 7: envio (30/12/2026)

Código no [PR 11](https://github.com/easygamemaker/easy-game-maker-examples/pull/11) do repositório de exemplos. A versão 1.0.0 passou na análise automática do Play e aguarda revisão.

## 24. Versão 1.0.1 (30/12/2026)

No Play, o mapa da pista cobria a tela inteira. O `egm build` injeta um ajuste que estica o primeiro canvas da página até o jogo 3D se apresentar, e o mapa já vinha no HTML (HyperText Markup Language). Agora ele é criado depois do jogo, e `tools/pacote.mjs` confere isso no pacote da loja, já dentro da corrida.
