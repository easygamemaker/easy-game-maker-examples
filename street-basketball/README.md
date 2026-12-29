# Street Basketball

Basquete de rua, dois contra dois, em três quadras fictícias do Rio de Janeiro. É o exemplo de movimento realista no motor 3D do Easy Game Maker (EGM): os gestos vêm de captura de movimento e são corrigidos em tempo real, para o pé não deslizar e a mão alcançar a bola.

## Modos

| Modo | Como funciona |
|---|---|
| Campeonato | Três jogos (Morro, Orla e Viaduto), contra duplas cada vez mais fortes. O progresso fica guardado no navegador |
| Treino | Dupla, quadra e dificuldade à escolha, com ou sem adversários e relógio |

A partida dura 2 minutos, com 15 segundos de posse. Empate leva a uma prorrogação de 30 segundos. Não há faltas.

## Controles

| Ação | Tecla |
|---|---|
| Correr | `W` `A` `S` `D` ou setas |
| Arremessar (segure e solte no alto do salto); na defesa, toco | `J` |
| Passar; na defesa, trocar de atleta | `K` |
| Drible de efeito; na defesa, roubar | `L` |
| Arrancar; com `J` perto do aro, enterrada; com `L`, empurrão | `Shift` |
| Mudar a câmera, pausar | `C`, `Esc` |

No celular, o lado esquerdo da tela é o direcional e os botões ficam à direita. Controle também funciona.

## Rodar

Precisa do `easy-game-maker` 0.6.1 ou mais novo.

```bash
npm install
npm run dev
```

`npm test` confere as regras e `npm run build:web` gera a versão para a web.

## Organização

| Arquivo | Papel |
|---|---|
| `src/jogo/partida.ts`, `src/jogo/gestos.ts` | Regras puras a 60 passos por segundo e tempo de cada gesto |
| `src/jogo/ia.ts` | Decisões dos adversários e do parceiro |
| `src/jogo/campeonato.ts`, `src/jogo/equipes.ts` | Chave, progresso, atletas e duplas |
| `src/anim/` | Mistura das capturas, trava dos pés, mão na bola e enterrada |
| `src/cena/` | Quadras, câmera, rede, torcida e materiais (`atleta.ts` cuida da pele e do tecido) |
| `src/roteiro.ts`, `src/telas.ts`, `src/tela.ts` | Ordem das telas, folhas e placar |
| `tools/pedidos.mjs` | Todos os textos enviados ao fal.ai |
| `tools/gerar.mjs`, `tools/empacotar.mjs` | Geração (paga) e preparo dos arquivos |
| `tools/movimentos/` | Transforma as capturas originais em `public/mov/movimentos.bin` |
| `tools/campeonato.mjs`, `tools/jogar.mjs`, `tools/trocar.mjs` | Percorrem as telas, os comandos e a troca de quadras |
| `tools/medir.mjs`, `tools/tira.mjs` | Medem o movimento e montam tiras de quadros |
| `tools/pele.mjs` | Separa pele de tecido e tira o brilho pintado nas texturas dos atletas |
| `tools/perto.mjs` | Fotos de perto dos atletas em jogo |
| `tools/portal.mjs` | Abre o jogo pronto como o Play faz, em vários navegadores |
| `tools/capturas.mjs`, `tools/loja.mjs` | Fotos de lances e arte da página do jogo |

`tools/gerar.mjs` gasta créditos: ele lê a chave da variável `FAL_KEY`, guarda cada resultado e para no teto de gasto.

## Créditos

- Parte dos movimentos vem do CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), criado com apoio da NSF (National Science Foundation), projeto EIA-0196217.
- Outra parte vem do Mocap Pack 09 Basketball, de Anderson Rohr. O pacote proíbe redistribuir os arquivos originais, por isso eles não estão aqui: só o resultado já adaptado aos atletas do jogo.
- Imagens, modelos, vídeos, sons e música foram gerados com modelos do fal.ai. Atletas, duplas e lugares são fictícios.
- As letras Anton e Barlow Condensed usam a licença SIL Open Font License.
