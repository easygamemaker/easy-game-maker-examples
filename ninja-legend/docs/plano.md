# Secret of the Last Ninja: plano de implantação

Status: aprovado em 26/12/2026, com três acréscimos: recurso de iluminação na EGM, vídeo de introdução e nome definitivo.

A pasta continua se chamando `ninja-legend`.

## 1. A ideia

Um jogo 2D de ninja em salas curtas. Cada sala pode ser vencida de dois jeitos:

- **Pela sombra**, como em *Mark of the Ninja*: ler luz e som, distrair, subir pelo duto, eliminar sem ser visto.
- **Pela lâmina**, como em *Katana ZERO*: um golpe mata, um golpe também mata você, o tempo desacelera e o reinício é imediato.

O que dá identidade ao jogo é a passagem de um modo para o outro. Ser visto não encerra a sala: a furtividade vira combate, com menos pontos.

História, personagens, cenários, nomes e músicas serão originais. Os dois jogos servem só de referência de mecânica e ritmo.

## 2. O que os vídeos mostram

### Mark of the Ninja (20 min, fase 1)

| Observado | Como entra no nosso jogo |
|---|---|
| Personagem vira silhueta no escuro e ganha cor na luz | Mesmo princípio: a cor informa se você está visível |
| Cones de luz de lâmpadas e lanternas dos guardas | Lâmpadas fixas e lanternas móveis, com cone visível |
| Som desenhado como círculo que se expande | Todo ruído tem raio visível, e quem está dentro investiga |
| Dardo quebra lâmpada; bombinha distrai | Dois itens: dardo e bombinha |
| Mira com trajetória e tempo parado | Mirar desacelera o tempo |
| Dutos, vasos e portas como esconderijo; escalada em parede e gancho | Duto, esconderijo, parede e pontos de gancho |
| Guarda com "?" (investiga) e "!" (alarme), e contagem "DETECTED" regressiva | Mesmos três estados, com contagem de 10 s |
| Pontos: não visto +200, distração +150, morte silenciosa +400, alarme -800 | Tabela própria com a mesma lógica |
| Esconder corpo, pergaminhos, selos e tela final de notas | Corpo escondido, 1 pergaminho por fase, nota final |

### Katana ZERO (10 min, prólogo e fábrica)

| Observado | Como entra no nosso jogo |
|---|---|
| Um golpe mata qualquer inimigo comum, e o jogador também | Igual |
| Câmera lenta: cenário escurece, jogador fica ciano, inimigo vermelho, bateria no topo | Foco: mesma leitura, com cores próprias |
| Bala rebatida com a espada | Igual, com janela de acerto curta |
| Rolamento, pulo na parede, ataque que impulsiona o corpo, descida em escada | Igual |
| Porta chutada derruba quem está atrás | Igual |
| Lasers, ventilador e interruptores | Laser, ventilador e interruptor |
| Morte rebobina a sala; vitória passa a gravação em preto e branco | Rebobinar na morte e gravação ao vencer |
| Barra de tempo da sala, seta "GO", título da fase, "STAGE CLEAR" | Seta e letreiros; sem limite de tempo, só bônus |
| Conversa com respostas que têm prazo | Fica fora desta versão |

## 3. Proposta de jogo

**Cenário:** uma metrópole chuvosa inspirada no bairro da Liberdade, em São Paulo, num futuro próximo. Lanternas vermelhas, letreiros, telhados, metrô e feira noturna.

**Protagonista:** Akemi, última aprendiz de um clã que guardava o bairro. O clã foi vendido por dentro, e ela sobe a hierarquia de quem o comprou, numa única noite.

**Conteúdo:**

| Fase | Lugar | Ensina | Salas |
|---|---|---|---|
| 1 | Telhados na chuva | Mover, parede, sombra, morte silenciosa | 4 |
| 2 | Feira noturna | Ruído, itens, esconderijo | 4 |
| 3 | Estação de metrô | Atiradores, rebater bala, foco | 4 |
| 4 | Torre corporativa | Laser, duto, tudo misturado | 4 |
| 5 | Cobertura | Chefe em três etapas | 1 |

**Inimigos:** vigia com lanterna, brigão, atirador, guarda com escudo (só cai por trás ou por cima) e o chefe.

### Controles

| Ação | Teclado e mouse | Xbox | PlayStation | Toque |
|---|---|---|---|---|
| Andar, abaixar | A, D, S | Direcional esquerdo | Direcional esquerdo | Direcional na tela |
| Pular, subir a parede | Espaço | A | ✕ | Pular |
| Cortar na direção da mira | Clique esquerdo | X | □ | Cortar |
| Rolar | Shift | B | ○ | Rolar |
| Foco (câmera lenta) | F | RB | R1 | Foco |
| Mirar e lançar item | Clique direito | LT | L2 | Lançar, arrastando para mirar |
| Trocar item | Q | LB | L1 | Trocar |
| Usar (esconder, porta, gancho, corpo) | E | Y | △ | Usar |

Os comandos só aparecem quando o jogador pede: na tela "Controles" do início e da pausa, ou durante o jogo com H (teclado) ou View/Create (controle). Eles seguem o último aparelho usado e trocam na hora. No toque, os botões ficam na tela porque são o próprio controle. Pausa: Esc ou P, Start no controle e um botão no toque. O foco não usa Ctrl, porque Ctrl com outra letra aciona atalhos do navegador. As teclas e os botões podem ser trocados em Controles, Mudar comandos.

Extensões que capturam letras, como o Vimium, tiram teclas do jogo (D, S, F, J, K, P e H). É preciso desligá-las no endereço do jogo; setas, Espaço, Shift, Esc e mouse continuam funcionando.

### Telas e itens (27/12/2026)

- Tela de início com Jogar ou Continuar, Salas, Controles e Opções (música, efeitos, tremor e tela cheia). O progresso fica salvo no navegador.
- Pausa e resultado, com selo de nota, estilo, tempo, guardas, alarmes e pergaminho.
- Dardo e bombinha aparecem em imagem: no painel com a quantidade, na mão, na trajetória da mira, no voo e no impacto. A mira da bombinha mostra até onde o barulho chega.
- A fumaça da corrida saiu.
- Fase 1 com quatro salas: O primeiro salto, Apague a luz, O poço e O portão do clã. Um roteiro automático vence cada uma nos dois estilos (`tests/rooms.test.ts`).

### Fases 2 a 4 (27/12/2026)

| Fase | Salas |
|---|---|
| 2, Feira noturna | Barulho na feira, Luz de papel, Atrás do biombo, O portão vermelho |
| 3, Estação de metrô | Plataforma três, O vagão parado, Escadaria, Central de controle |
| 4, Torre corporativa | Recepção, Por dentro das paredes, Poço do elevador, Sala dos servidores |

- Cada lugar tem cenário, paredes, objetos, cor de luz, som ambiente e duas músicas (calma e de alarme). Os sons de um lugar só são carregados quando o jogador chega nele.
- "Salas", no menu, virou uma lista de fases, e cada fase abre as suas quatro salas. O nome da fase e da sala aparece por alguns segundos na entrada.
- As 16 salas são vencidas por roteiro nos dois estilos: nas regras (`tests/rooms.test.ts`) e no jogo aberto no navegador (`tools/routes.mjs`), com o mesmo resultado nos dois lugares.
- Gasto acumulado: US$ 7,41 em imagens e movimento, e cerca de 6.800 créditos de áudio.

### Chefe, final e opções (27/12/2026)

- **Mestre Genzo** tem três vidas. Só perde uma se for cortado pelas costas sem saber, ou aberto depois de um ataque. O bote pode ser aparado, e as lâminas podem ser rebatidas.
- A folga para aparar o bote vai de 150 a 300 ms a média distância. De perto, cortar no fim da preparação dele também vale.
- O final tem três quadros com texto, a soma do jogo e a volta ao início.
- Opções novas: clarões, mudar comandos no teclado e no controle, e apagar progresso.
- O duelo é vencido por roteiro pela sombra e pela lâmina, e foi jogado também em uma aba do Chrome.
- Gasto acumulado até a etapa 6: US$ 12,56 em imagens e movimento, e cerca de 9.200 créditos de áudio.

### Golpe final em silhueta (pronto em 27/12/2026)

Referência: vídeo enviado em 27/12/2026, de 1:14 a 1:16. No quadro do contato a tela corta para branco, sem transição. Os corpos ficam pretos, em câmera lenta, com respingos pretos, por 1,25 s. Depois a cor volta em um plano fechado e baixo da vítima, e só então o plano abre na queda.

O primeiro protótipo travava no guarda: o corpo só andava a cada 6 quadros e tinha dois desenhos para a queda toda. O segundo (`art-src/qa/golpe-final/`) usa quadros tirados de vídeo e uma câmera contínua:

| Momento | Duração | Imagem | Câmera |
|---|---|---|---|
| Contato | 1 quadro | Corte seco para branco, com um risco preto do golpe | Parte do enquadramento normal |
| Silhueta | 1,3 s | Os dois corpos em preto, respingos finos, câmera lenta | Zoom de entrada rápido, que desacelera e segue empurrando devagar |
| Volta | 0,35 s | Cores e luz da sala, ainda em câmera lenta | Continua do mesmo ponto, sem salto |
| Abertura | 1,0 s | A queda termina e o tempo volta ao normal | Zoom de saída em uma só curva, até o enquadramento normal |

- **Quando:** ao cair o último guarda de qualquer uma das 17 salas, incluindo o Mestre. Na versão 1.0.0 valia só para a última sala de cada fase, e nas outras parecia defeito.
- **Quem passa pela sombra** e deixa guardas vivos não vê o efeito, porque não houve último inimigo.
- **Som:** no corte a música e o ambiente quase somem e entra um golpe com tambor grave, mais alto que os outros efeitos. Um segundo impacto marca a volta das cores, e um terceiro, a queda do corpo.
- **Conforto:** a opção "Clarões" controla o branco. No mínimo, o fundo fica cinza em vez de branco. A opção "Tremor" controla a inclinação da câmera.
- **Regras:** nada muda em `src/sim`. A sala segue sozinha até os corpos pararem, e esse tempo é descontado da nota. Se uma bala ainda fosse matar a jogadora, o efeito não acontece e ela continua no controle.
- **Movimento:** cada inimigo tem a própria queda, quadro a quadro, feita com o Seedance 2.6 Flash: vigia, bruto, atirador, escudeiro e Mestre. A Akemi tem três golpes: de lado, subindo e caindo. Com bala rebatida, a cena mostra só a vítima.
- **Carga:** os desenhos (cerca de 6 MB) carregam em segundo plano: os da primeira fase já no menu, e os de cada sala uma sala antes. Se ainda não chegaram, fica o golpe final comum.
- **Onde está:** `src/view/blowPlan.ts` (tempos, câmera e trajetos, com testes), `src/view/LastBlow.ts` e `src/view/Falls.ts` (imagem), `tools/build-falls.mjs` (recorte).
- **Verificação:** `tools/finale.mjs` filma 16 casos (cada inimigo dos dois lados, subindo, caindo e bala rebatida). `tools/finale-rules.mjs` mede 60 quadros por segundo em 7 salas e confere pausa, recomeço e opções. `tools/routes.mjs` vence as 34 rotas e exige o efeito sempre que cai o último guarda.
- **Celular:** toque carrega folhas com metade do tamanho (`last-*-small.webp`), que ocupam um quarto da memória. Medido em celular emulado no Chrome. Falta conferir em um aparelho de verdade e no Safari.
- Gasto acumulado: US$ 18,60 em imagens e movimento (dois golpes a mais da Akemi, US$ 1,64, além do previsto, e US$ 0,30 da capa e do ícone da loja), e cerca de 9.260 créditos de áudio.

### Regras centrais

- **Visibilidade:** três pontos do corpo são testados contra as luzes. No escuro, o guarda só enxerga muito de perto.
- **Guarda:** patrulha, suspeita, alerta e busca. Corpo encontrado ou lâmpada quebrada gera suspeita.
- **Foco:** o mundo roda a cerca de 25% da velocidade, com bateria que recarrega.
- **Morte:** rebobina a sala em menos de um segundo e recomeça.
- **Nota da fase:** estilo (sombra ou lâmina), tempo, alarmes e pergaminho. Os dois estilos alcançam a nota máxima.

## 4. Direção de arte

**Tinta e neon:** personagens em silhueta escura, traço grosso, poucas cores de destaque e contorno iluminado. Fundos pintados em camadas, com chuva e letreiros.

Escolhi isso em vez de pixel art por dois motivos. O modelo de imagem não mantém uma grade real de pixels entre quadros. E a silhueta esconde as pequenas diferenças entre quadros gerados, que foram o maior problema do Street Brazil Fighter.

## 5. Como fica na EGM

O jogo usa só `easy-game-maker@^0.4.1`, sem outra biblioteca em tempo de execução.

| Necessidade | Recurso da EGM |
|---|---|
| Simulação estável a 60 passos por segundo | `app.fixedUpdate` |
| Foco | `app.timeScale` |
| Impacto do golpe | `HitStop`, `Camera.shake`, `Camera.flash` |
| Animações | `TextureAtlas` e `AnimatedSprite` |
| Inimigos | `StateMachine` |
| Chuva, faíscas, fumaça | `ParticleEmitter` |
| Teclado, controle e toque | `InputManager`, `GamepadManager` e eventos de ponteiro do canvas |
| Mira do mouse | `InputManager` |
| Música, efeitos, abafar no foco | `app.audio` |
| Progresso e opções | `SaveManager` |

### Pontos em que a engine não ajuda, e a saída

1. **Luz.** O efeito de tela próprio foi testado e a luz atravessava pilares e plataformas. A EGM 0.4.0 passa a ter `app.lighting`, com sombras reais.
2. **Interface.** O que é desenhado depois da camada iluminada mantém as cores, então a interface não escurece.
3. **Movimento preciso.** A física de corpos rígidos não serve para este tipo de controle. O jogo terá colisão própria por retângulos e rampas.
4. **Texto.** `Text` não quebra linha nem tem contorno. O jogo terá um componente pequeno para isso.

### Gravação e rebobinar

A simulação será determinística: mesmas entradas, mesmo resultado. Assim a gravação da sala guarda só os comandos. O rebobinar usa posições salvas dos últimos segundos.

### Estrutura

```text
ninja-legend/
  src/sim/      regras puras, sem desenho: movimento, luz, som, inimigos, combate, gravação
  src/view/     sprites, luz, partículas, câmera
  src/scenes/   título, fases, jogo, pausa, resultado, final
  src/data/     salas, inimigos, valores de ajuste
  src/ui/       interface, textos, avisos
  tools/        geração e tratamento de assets
  tests/        testes das regras
```

`src/sim` não importa a engine, então as regras podem ser testadas sem navegador.

## 6. Assets

As ferramentas do Street Brazil Fighter já têm cache, registro de gastos e trava de orçamento. Serão copiadas e adaptadas.

### Imagens: `fal-ai/nano-banana-pro`

É o Gemini 3 Pro Image, o "nano banana pro 3" do pedido. Custa US$ 0,15 por imagem em 1K ou 2K e US$ 0,30 em 4K (preço conferido em 26/12/2026).

| Grupo | Imagens |
|---|---|
| Akemi: referência e animações | 10 |
| Quatro inimigos | 16 |
| Chefe | 5 |
| Cenários: céu, fundo, meio e peças | 20 |
| Título, mapa, retratos, ícones, final | 10 |
| **Subtotal** | **61** |
| Refações (cerca de 60%) | 37 |
| **Total estimado** | **98, cerca de US$ 14,70** |

**Teto proposto: US$ 20.** A ferramenta recusa chamadas acima disso.

Cada personagem começa por uma folha de referência, e todas as poses são geradas a partir dela com `/edit`. O fundo sai em cor sólida e é removido localmente. Textos da interface são desenhados pelo jogo, não pela imagem.

### Áudio: ElevenLabs

O consumo por segundo abaixo é o observado no jogo anterior.

| Grupo | Créditos |
|---|---|
| 6 músicas instrumentais de 90 s (12,5 por segundo) | 6.750 |
| 45 efeitos, com duas versões cada (10 por segundo) | 1.100 |
| 4 ambientes em laço de 20 s | 800 |
| **Subtotal** | **8.650** |

**Teto proposto: 15 mil créditos**, já contando refações. Cada fase terá uma versão calma e uma tensa da música, com troca suave ao ser detectado. Os diálogos ficam só em texto.

As chaves são lidas do ambiente, nunca impressas nem gravadas.

### Vídeo de introdução: HappyWan no fal.ai

Cerca de 45 segundos em 1080p, na proporção 16:9, com a arte de referência aprovada como entrada (`alibaba/happy-wan/reference-to-video`). O jogador pode pular o vídeo.

| Plano | Tempo | Câmera | O que acontece |
|---|---|---|---|
| 1 | 7 s | Voo lento de cima, entrando na chuva | O bairro à noite, lanternas acesas |
| 2 | 8 s | Aproximação lenta, foco raso | O velho mestre acende a última lanterna do clã; Akemi observa |
| 3 | 7 s | Lateral, acompanhando os passos | Homens de capa entram; uma mão conhecida abre o portão por dentro |
| 4 | 8 s | Giro de 180 graus | A lanterna cai e se apaga; o símbolo do clã queima |
| 5 | 8 s | De baixo para cima | Akemi amarra o cachecol vermelho no telhado e olha a torre |
| 6 | 7 s | Queda junto com ela | Ela salta, a tela escurece e entra o título |

Preço conferido em 26/12/2026: US$ 0,20 por segundo em 1080p, com 50% de desconto até 14/01/2027. São cerca de US$ 4,50 por versão completa. **Teto proposto: US$ 10**, separado do teto das imagens.

### Movimento: Seedance 2.6

As poses desenhadas uma a uma não formavam um ciclo de caminhada: as pernas não se alternavam. Três clipes do Seedance 2.6 Flash (US$ 0,82 cada, 26/12/2026) resolveram isso para os quatro guardas, a corrida e o passo agachado. `tools/motion.mjs` gera os clipes, e `tools/build-art.mjs` encontra o ciclo e mede a passada no pé de apoio, para o pé não escorregar. Faíscas, fogo, fumaça e luz da lâmina continuam feitos pelo próprio jogo.

## 7. Etapas

| # | Entrega | Pronto quando |
|---|---|---|
| 1 | Prova da luz e do movimento, com formas simples | 12 luzes na tela a 60 quadros por segundo nesta máquina; correr, pular, parede e rolar funcionando |
| 2 | Regras: visão, som, guarda, combate, foco, gravação | Testes passando e uma sala de teste vencível pelos dois estilos |
| 3 | Arte de referência: Akemi, vigia e um cenário | **Pausa: você aprova o visual antes da geração em massa** |
| 4 | Fase 1 completa, com arte, som e interface | Jogável do título ao resultado |
| 5 | Fases 2 a 4 (**pronta em 27/12/2026**) | Cada sala vencida por um roteiro automático |
| 6 | Chefe, final, opções e remapeamento (**pronta em 27/12/2026**) | Jogo completo do início ao fim |
| 6b | Golpe final em silhueta (pronta em 27/12/2026) | Efeito visto nas 5 fases, a 60 quadros por segundo |
| 7 | Acabamento e verificação | Critérios da seção 8 atendidos |

A pausa da etapa 3 custa até US$ 2. Ela evita gastar o resto numa direção de que você não goste.

## 8. Verificação

- Testes escritos antes das regras, com pelo menos 80% de cobertura em `src/sim`.
- Toda sala vencida por um roteiro gravado, nos dois estilos.
- Teste em navegador real: carregamento, erros no console, troca de cenas, controle e pausa.
- Pacote gerado com `egm build desktop` e verificado sob a política de segurança do portal Play.
- Conferência visual das animações quadro a quadro.
- Meta de pacote: até 40 MB.

### Modo leve

O teste automático do Play abre o jogo sem placa de vídeo, com o processador desenhando tudo, e recusou a primeira versão por demora. `src/view/quality.ts` reconhece esse caso pelo nome do driver e passa para 360p, 30 quadros por segundo e sem o brilho. Vale também para o jogador com o navegador sem aceleração gráfica. Com placa de vídeo nada muda.

### Página da loja

- As imagens ficam em `store/` e são citadas em `egm.publish.json`: ícone, capa e seis telas tiradas do jogo de verdade.
- `tools/store.mjs shots` joga as salas e guarda as telas candidatas; `tools/store.mjs final` monta `store/` com as escolhidas em `tools/store.json`.
- `tools/portal.mjs` abre o pacote como o Play abre (outra origem, quadro isolado e a mesma política de segurança) e mede os quadros por segundo no computador e no celular emulado.
- Publicar: `npx egm publish --dry-run` confere tudo sem enviar nada, e `npx egm publish` envia.

## 9. Fora desta versão

- Placar online.
- Vozes e diálogos com escolha.
- Commit, push e publicação no Play, que só acontecem quando você pedir.

## 10. Alternativas consideradas

| Caminho | Vantagem | Desvantagem |
|---|---|---|
| Só furtividade | Inteligência dos guardas mais profunda | Ritmo lento; perde metade do pedido |
| Só ação | Mais simples e mais rápido de fazer | A luz vira enfeite |
| **Os dois na mesma sala (escolhido)** | Identidade própria; cada sala rende duas partidas | Exige equilibrar as salas para os dois estilos |
