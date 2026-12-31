# Super Star Football: plano de implantação e custos

Plano de 30/12/2026, aprovado em 31/12/2026 com os tetos de US$ 70 no fal.ai e 40 mil créditos no ElevenLabs.

**Situação em 31/12/2026:** etapas 0 a 3 prontas, com US$ 20,60 gastos no fal.ai. A visão e a mira próprias de falta e pênalti também estão no jogo. A etapa 4 está pronta: um narrador só (220 falas, sem comentarista, por decisão do dono), torcida, chuva, apito e bola gravados no ElevenLabs, replay do gol, abraço dos companheiros e cartão na mão do árbitro. Restavam 9,5 mil créditos, com renovação em 05/01/2027. **A versão 1.0.0 foi enviada ao Play em 31/12/2026, a pedido do dono, e espera a revisão.** A versão 1.1.0 acrescenta a abertura em vídeo do HappyWan (um quadro e duas tentativas, US$ 2,15), com o botão Começar a jogar. Da etapa 5 faltam os modos extras, o trailer e o vídeo da taça.

A voz do narrador fica em `VOZ`, no arquivo `tools/som/gravar.mjs`. Para trocá-la, mude a letra e rode `node tools/som/gravar.mjs falas`.

## 1. Resumo

Futebol 11 contra 11 em 3D realista, no EGM (Easy Game Maker), com câmera de transmissão, narração em português, faltas, cartões, impedimento e pênaltis.

| Ponto | Proposta |
|---|---|
| Referência | Vídeo 2, em jogo e apresentação; vídeo 1, em estádio, torcida e trailer |
| Conteúdo | 8 clubes inventados, 1 estádio (dia, noite e chuva), 4 modos |
| Movimentos | Captura de jogadores reais, de bibliotecas com licença conferida |
| Custo previsto no fal.ai | US$ 55,05 com o desconto do HappyWan, US$ 67,05 sem ele |
| **Teto pedido no fal.ai** | **US$ 70, liberado por etapa** |
| Som | Até 40 mil créditos do ElevenLabs |
| Primeiro gasto | Só depois de você aprovar os movimentos e jogar a versão de volumes simples |

## 2. O que aprendi com os vídeos

Transcrevi os dois por inteiro, vi uma folha com um quadro a cada 4 segundos e abri os lances principais com 2 a 2,5 quadros por segundo.

- Falas completas, em inglês: [vídeo 1](transcricao-video-1.txt) e [vídeo 2](transcricao-video-2.txt). A transcrição é automática e erra alguns nomes.
- Quadros dos lances: pasta [lances](lances/).

### Vídeo 2, a referência principal

| Tempo | O que acontece | O que levo para o nosso jogo |
|---|---|---|
| 00:22 a 00:33 | Primeira versão: o autor reclama que a bola corre longe do pé, que o jogador parece um robô e que a rede é fraca | A bola precisa tocar o pé em cada passada |
| 01:10 a 01:15 | O corpo melhora, mas a bola ainda flutua à frente | Contato do pé vem antes do acabamento visual |
| 01:30 a 01:47 | Ele usa vídeos de treino no lugar da captura de movimento | Temos captura de verdade, com licença |
| 02:00 a 02:23 | Goleiro fácil demais. Depois do ajuste, defende 12 de 12 chutes alcançáveis e sofre gol em metade de 30 ataques | Copio o método: medir o goleiro com um robô |
| 02:33 a 03:19 | Carrinho, entrada com os dois pés, simulação de falta e árbitro com cartões | Tudo entra |
| 03:10 e 05:29 | Falta marcada sem toque; depois, só com contato | Falta só com contato entre os corpos |
| 03:38 a 03:50 | O drible que derruba o marcador passa a depender dos atributos | Atributos decidem, não a sorte pura |
| 04:03 a 04:16 | 11 contra 11. Expulsão deixa o time com 10 | Expulsão vale até o fim |
| 04:17 a 04:50 | Passe pesado: é preciso segurar o botão por tempo demais | Toque curto já entrega um passe ao pé |
| 06:09 a 07:20 | Narrador e comentarista que citam a sequência de passes, o placar e o cartão | Narração com memória da partida |
| 08:02 a 08:17 | Simulação de falta na área, pênalti e gol | Lance completo que o jogo precisa reproduzir |
| 08:54 | Nota final do autor: 72 de 100, com gráficos a melhorar | Nossa folga está na imagem |

**Como é a imagem:** câmera alta e lateral, que acompanha a bola. O jogador ocupa cerca de 7% da altura da tela, com nome e seta sobre quem você controla. Há placar no alto à esquerda, radar embaixo à direita e barra de força. Depois de gol, falta ou cartão, corta para uma câmera baixa, com o fundo desfocado.

**O que ainda parece falso nele:** a comemoração tem os braços duros, os rostos são parados e a torcida quase não se mexe de longe.

### Vídeo 1, o passo a passo

| Tempo | O que acontece | O que levo para o nosso jogo |
|---|---|---|
| 00:13 a 00:42 | Estádio em blocos cinza, só para acertar medidas | Começo igual |
| 01:22 a 02:04 | Kit de peças repetidas; a primeira versão sai esticada e manchada | Testar um trecho antes de repetir |
| 03:14 a 03:18 | Grama de perto e rede que se mexe no gol | Rede simulada, como fizemos no basquete |
| 04:16 a 04:33 | Chute duro, carrinho estranho, goleiro que voa como uma prancha | A biblioteca dele só tinha **um** gesto de futebol. É a falha que o nosso plano ataca primeiro |
| 04:40 | O mesmo torcedor copiado 30 mil vezes | Torcida variada |
| 05:01 a 05:24 | Passe longo não acha ninguém e não se sabe onde a bola cai | Mira assistida e anel no ponto de queda |
| 05:44 a 05:55 | Apito com som de outro esporte | Você escolhe os sons numa página de escuta |
| 07:08 a 07:19 | Gol em impedimento validado, porque a regra não existia | Impedimento entra desde a versão simples |
| 07:25 a 07:59 | Disputa de pênaltis até 11 a 10 | Modo próprio |
| 08:03 a 08:21 | Noite, chuva e gramado brilhando | Entram as três coisas |

## 3. O jogo

### Modos

| Modo | O que tem |
|---|---|
| Partida rápida | Clubes, tempo, clima e dificuldade à escolha |
| Copa Super Star | Quartas, semifinal e final, com progresso salvo e taça |
| Pênaltis | Cinco cobranças para cada lado e morte súbita; você bate e defende |
| Treino | Chute livre e um contra um |

Dois tempos de 3 minutos por padrão, com opção de 2, 4 ou 6. O relógio mostra 90 minutos.

### Regras

Lateral, escanteio, tiro de meta, falta, vantagem, pênalti, impedimento, cartões e expulsão. O árbitro só marca falta com contato e pode errar na simulação: se percebe, dá amarelo.

### Controles

| Ação | Teclado | Controle |
|---|---|---|
| Mover | `W` `A` `S` `D` ou setas | Analógico esquerdo |
| Passe curto; na defesa, trocar de jogador | `J` | A |
| Chute; na defesa, desarme em pé | `K` | B |
| Lançamento; na defesa, carrinho | `L` | X |
| Enfiada; na defesa, chamar o goleiro | `I` | Y |
| Correr | `Shift` | Gatilho direito |
| Drible (roleta, pedalada, finta de corpo) | `U` mais direção | Analógico direito |
| Entrada com os dois pés e simulação | `O` e `P` | Botões superiores |
| Câmera e pausa | `C` e `Esc` | Direcional e menu |

No celular: direcional à esquerda e quatro botões à direita, que mudam conforme ataque ou defesa.

### Câmeras

Transmissão (padrão), mais próxima, atrás do jogador e primeira pessoa. O replay do gol é baixo, atrás da rede.

### Fora desta versão

Partida pela internet, carreira, compra de jogadores, edição de clubes e segundo estádio.

## 4. Movimentos

É o item que mais pesa na sua avaliação. **HappyWan não substitui a captura:** ele entrega vídeo, não o esqueleto que o jogo precisa. Por isso ele fica com a abertura, o trailer e os gestos que faltarem.

| Ordem | Fonte | O que cobre | Licença | Custo |
|---|---|---|---|---:|
| 1 | [Pacote 05 de Anderson Rohr](https://andersonrohr.gumroad.com/l/mocap_pack5): 21 capturas, 60 quadros por segundo | Condução, chute colocado e forte, pênalti, lateral, 3 defesas de goleiro, marcação, comemorações, cartões | Uso comercial livre; proíbe redistribuir o pacote | 0 |
| 2 | [Mixamo](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html), da Adobe | Carrinho, cabeceio, domínio no peito, tropeço, bicicleta e cerca de 20 gestos de goleiro | Livre em jogos comerciais; [proíbe distribuir os arquivos originais](https://community.adobe.com/questions-696/mixamo-faq-licensing-royalties-ownership-eula-and-tos-589400) | 0 |
| 3 | [CMU](https://mocap.cs.cmu.edu/faqs.php) (Carnegie Mellon University) | Seis chutes e muitas corridas | Pode copiar, modificar e redistribuir | 0 |
| 4 | Biblioteca do Meshy | Comemorações e torcida | Serviço pago do fal.ai | US$ 1,20 |
| 5 | Vídeo do HappyWan com a pose lida quadro a quadro pelo [SAM 3D Body](https://fal.ai/models/fal-ai/sam-3/3d-body) | Só o que faltar, até 4 gestos | Serviço pago do fal.ai | US$ 3,40 cada |
| 6 | [AA Soccer Player](https://assetstore.unity.com/packages/3d/animations/aa-soccer-player-animations-package-237656), da Unity: 135 capturas | Condução em todas as direções, viradas, domínios, desarmes | Licença padrão da loja; a Unity [permite usar em outros motores](https://support.unity.com/hc/en-us/articles/34387186019988-Can-I-use-assets-from-the-Asset-Store-with-other-engines) | US$ 67,99, fora do teto |

A compra do item 6 é opcional e seria sua. Só a proponho se a condução de bola não passar no teste com as fontes grátis. Pela lista de gestos, é a melhor opção para condução. A licença também proíbe deixar os arquivos originais ao alcance de quem joga; o jogo leva só dados convertidos.

**Repositório público:** os arquivos originais nunca entram no Git. Os termos não dizem com clareza se dados já convertidos podem ficar num repositório aberto. Por cautela, o Git leva só os movimentos da CMU, e os demais vão apenas no pacote do jogo. Quem clonar o código joga com menos gestos.

**Um movimento só passa se cumprir tudo isto:**

- pé de apoio escorrega menos de 3 cm;
- no toque, a bola fica a menos de 3 cm da chuteira;
- luva do goleiro a menos de 5 cm da bola na defesa;
- resposta ao comando em até 0,1 s;
- nenhuma passagem entre gestos com salto visível;
- folha de quadros comparada com a captura original.

## 5. Imagem

| Item | Como faço |
|---|---|
| Estádio | Kit de peças feito por programa no Blender, já instalado: arquibancada, escada, banco de vidro, camarote, túnel, refletor e placas. Um trecho é aprovado antes de repetir |
| Gramado | Faixas de corte por código e tufos só perto da câmera |
| Jogadores | 19 corpos inventados: 16 de linha, 2 goleiros e 1 árbitro. Ficha no Nano Banana Pro, modelo no Tripo, esqueleto no Meshy |
| Uniformes | Camisa, calção e meião em cores de marcação, trocadas por código. Oito clubes sem gerar corpos novos |
| Pele e tecido | O tratamento que tirou o aspecto de borracha no Street Basketball |
| Torcida | Pessoas em cartões com duas poses, nas cores dos clubes; levanta no gol |
| Clima | Sol, noite com refletores, chuva com gramado molhado |

**Limite dos 16 corpos:** numa partida há 20 jogadores de linha, então pelo menos quatro corpos se repetem, com pele, cabelo e número diferentes. Os destaques de cada clube nunca se repetem na mesma partida.

## 6. Arquitetura

Pasta `super-star`, dentro de `easy-game-maker-examples` (mudou em 31/12/2026). Usa o motor 0.6.1 do npm. Não prevejo mudança no motor; se surgir, eu paro e proponho à parte.

| Parte | Papel | Origem |
|---|---|---|
| `src/jogo/` | Regras puras a 60 passos por segundo: bola, jogadores, posse, faltas, impedimento, relógio | Nova, com a bola de um protótipo que já existe |
| `src/ia/` | Formação, marcação, apoio, goleiro, árbitro e dificuldade | Nova |
| `src/anim/` | Mistura de capturas, trava dos pés, contato com a bola | Street Basketball |
| `src/cena/` | Estádio, gramado, rede, torcida, clima, câmeras | Rede e torcida do Street Basketball, adaptadas |
| `src/som/` | Narração com memória, torcida, efeitos | Nova |
| `src/telas/` | Menus, escolha de clube, copa, placar, radar | Nova |
| `tools/` | Geração com teto, conversão de capturas, robôs de teste | Street Basketball e Formula Z |

**Achado:** a branch local `football-3d/phase-0`, de outubro, já tem bola com arrasto, efeito e quique, além de jogador, trajetória e testes. Aproveito a física e refaço a parte visual, que é de volumes simples.

**Passe:** o jogo escolhe o companheiro pela direção e pela força, antecipa a corrida e manda o receptor ao encontro da bola.

**Goleiro:** decide pelo tempo de reação e pelo alcance reais. Um robô repete cem chutes por dificuldade para calibrar.

## 7. Desempenho

O Play roda o jogo num iframe, na placa integrada (Intel UHD 630 neste Mac). É lá que eu meço, com o Mac frio.

| Item | Orçamento |
|---|---|
| Meta | 60 quadros por segundo em 1280x720; 30 no celular |
| Total por quadro | Até 400 mil triângulos e 150 comandos de desenho |
| 22 jogadores e árbitro | Três níveis de detalhe: 12 mil, 4 mil e 1.200 triângulos. Na câmera de transmissão, cerca de 92 mil no total |
| Sombras | Versão de 1.200 triângulos; cerca de 28 mil |
| Torcida | Dois triângulos por pessoa, até 12 mil pessoas visíveis, sem custo de processador por pessoa |
| Esqueletos | Trava dos pés só nos 6 mais perto da bola; os distantes atualizam em metade dos quadros |
| Pacote | Até 80 MB; o Play aceita 200 MB |

**Base para acreditar nisso:** o Formula Z fez 60 quadros por segundo nessa placa com 666 mil triângulos. **O que ainda não sei:** nenhum jogo nosso animou 23 corpos de jogadores ao mesmo tempo. A etapa 0 mede isso primeiro.

Se faltar fôlego, corto nesta ordem: resolução, tufos de grama, sombra da torcida, detalhe dos distantes. A biblioteca pronta `three-vat` não serve hoje: exige three 0.186, e o nosso motor aceita só até a 0.185.

## 8. Etapas e pausas

Cada pausa espera o seu sim.

| Etapa | Entrega | Gasto máximo (US$) | Acumulado (US$) |
|---|---|---:|---:|
| 0. Provas | 23 corpos medidos no iframe; condução, chute, carrinho e defesa num corpo que já temos | 0 | 0 |
| **Pausa A** | Você vê os movimentos em câmera lenta. Aqui se decide a compra opcional | | |
| 1. Jogo com volumes simples | 11 contra 11 completo: regras, impedimento, goleiro, teclado, controle e toque | 0 | 0 |
| **Pausa B** | **Você joga.** Passe e chute precisam estar bons antes da arte | | |
| 2. Amostra visual | Um trecho do estádio, 2 jogadores, 1 goleiro, rede, gramado e gestos que faltarem | 27,45 | 27,45 |
| **Pausa C** | Você aprova a aparência | | |
| 3. Elenco e estádio | 19 corpos, 8 clubes, estádio inteiro, torcida, dia, noite e chuva | 17,70 | 45,15 |
| 4. Som e narração | Página de escuta para você escolher vozes e sons; árbitro, replay e comemorações | 0 | 45,15 |
| **Pausa D** | Você joga uma partida completa | | |
| 5. Modos e vídeos | Copa, pênaltis, treino, telas e abertura. A lista de planos do trailer de 30 s é aprovada antes de gerar | 21,90 | 67,05 |
| **Pausa E** | Você aprova modos e vídeos | | |
| 6. Acabamento | Desempenho, celular, testador do Play, página da loja | 0 | 67,05 |

Regras e física nascem com testes, com meta de 80% de cobertura. Commit, envio, mesclagem e publicação só quando você pedir.

## 9. Custos

Preços conferidos em 30/12/2026.

| Serviço | Preço |
|---|---|
| [Nano Banana Pro](https://fal.ai/models/fal-ai/nano-banana-pro) (o "3" é do nome técnico, Gemini 3 Pro Image) | US$ 0,15 por imagem até 2K |
| [HappyWan](https://fal.ai/models/alibaba/happy-wan/image-to-video) | US$ 0,20 por segundo em 1080p; **metade até as 21:00 de 13/01/2027, horário de Brasília** |
| [Tripo H3.1](https://fal.ai/models/tripo3d/h3.1/multiview-to-3d) | US$ 0,40 por modelo com textura em alta |
| [Meshy](https://fal.ai/models/fal-ai/meshy/rigging/multi-animation) | US$ 0,20 por esqueleto e US$ 0,12 por animação |
| [SAM 3D Body](https://fal.ai/models/fal-ai/sam-3/3d-body) | US$ 0,02 por quadro |
| [ElevenLabs](https://elevenlabs.io/pricing) | 1 crédito por letra, 40 por segundo de efeito, cerca de 900 por minuto de música |

### fal.ai, a preço cheio

| Item | Conta | Base (US$) | Retrabalho (US$) | Total (US$) |
|---|---|---:|---:|---:|
| Imagens | 58, mais 23 refeitas | 8,70 | 3,45 | 12,15 |
| Relevo de texturas | 5, mais 1, a US$ 0,05 | 0,25 | 0,05 | 0,30 |
| Corpos 3D | 19, mais 6 refeitos, a US$ 0,60 | 11,40 | 3,60 | 15,00 |
| Animações do Meshy | 10 | 1,20 | 0 | 1,20 |
| Vídeos | Trailer 30 s, abertura 10 s, taça 5 s, em duas tentativas | 9,00 | 9,00 | 18,00 |
| Gestos que faltarem | 4, mais 2 refeitos: vídeo de 5 s e 120 quadros lidos | 13,60 | 6,80 | 20,40 |
| **Soma, preço cheio** | | **44,15** | **22,90** | **67,05** |
| **Soma, com o desconto do HappyWan** | | **37,65** | **17,40** | **55,05** |

As 58 imagens: 19 fichas de corpos, 8 escudos, 8 cartazes de clube, 5 texturas, 5 artes de loja, 4 folhas de torcida, 4 quadros do trailer, 3 estudos do estádio e 2 horizontes.

**Teto: US$ 70.** O programa recusa qualquer pedido que passe dele ou do limite da etapa. Se as capturas grátis bastarem, os US$ 20,40 dos gestos não são gastos.

### ElevenLabs

| Item | Créditos |
|---|---:|
| 240 falas de narrador e comentarista, cerca de 55 letras cada | 13.200 |
| Falas refeitas | 4.000 |
| Teste de 6 vozes | 1.200 |
| Nomes de 88 jogadores, em duas entonações | 1.400 |
| 20 efeitos, 3 opções de 3 s | 7.200 |
| Torcida, 4 ambientes de 20 s | 3.200 |
| Música, 3 minutos em duas tentativas | 5.400 |
| **Total** | **35.600** |

**Teto: 40 mil créditos.** O saldo precisa ser conferido antes: em 30/12 a conta tinha cerca de 17,6 mil livres, e o Formula Z ainda usou parte deles. Pode ser preciso esperar a renovação do plano.

## 10. Riscos

| Risco | O que faço |
|---|---|
| Condução de bola sem captura suficiente | Etapa 0 mostra isso sem gastar; a saída é o pacote de US$ 67,99 |
| 23 corpos pesarem na placa integrada | Medir antes de qualquer arte; níveis de detalhe |
| Goleiro artificial, a falha mais visível do vídeo 1 | Capturas de goleiro de duas fontes e ajuste das mãos até a bola |
| Inteligência dos times confusa | Pausa B existe para você jogar antes da arte; partidas entre robôs medem posse, chutes e gols |
| Desconto do HappyWan acabar antes da etapa 5 | O teto já cobre o preço cheio |
| Marcas reais em chuteiras e camisas geradas | Zoom em cada ficha antes de pagar o modelo 3D |
| Recusa dos filtros dos serviços | Mudo a ideia do pedido, sem contornar o filtro |
| Testador do Play sem placa de vídeo | Modo leve desde a etapa 1 |
| Som | Não escuto o resultado: vozes e efeitos dependem do seu ouvido |

**Nome:** numa busca simples não achei jogo com o nome exato. Há parecidos, como "Soccer Star Super Football", com mais de 10 milhões de instalações, e a série antiga "International Superstar Soccer". Não consultei registros de marca; vale fazer isso antes de publicar.

**Originalidade:** clubes, escudos, atletas, patrocinadores e estádio são inventados. Os nomes que aparecem nos vídeos também não serão usados.

## 11. O que preciso de você

1. **Aprovar o plano e os tetos**: US$ 70 no fal.ai e 40 mil créditos no ElevenLabs.
2. **Baixar o [Pacote 05, Soccer](https://andersonrohr.gumroad.com/l/mocap_pack5)**, grátis, e deixar em `Downloads`. O site pode pedir um e-mail.
3. **Entrar no Mixamo com a sua conta Adobe** quando eu mandar a lista exata de gestos, logo no começo da etapa 0. O download exige a sua conta.

A compra do pacote da Unity não precisa ser decidida agora.
