# Super Star Football

Futebol 11 contra 11 em 3D, feito com o Easy Game Maker (EGM). Clubes, jogadores, emblemas e patrocinadores são inventados. As seleções usam as bandeiras dos países.

## O jogo

| Parte | O que tem |
|---|---|
| Abertura | Vídeo de 5 segundos e o botão Começar a jogar, que leva à escolha do jogo |
| Times | 104, com nomes que podem ser trocados na tela Editar nomes |
| Campeonatos | Copa das Nações, Taça Continental e Liga Brasil, salvos no aparelho |
| Partida | Faltas, cartões, impedimento, escanteios, prorrogação e pênaltis |
| Níveis | Fácil, Normal, Difícil e Craque |
| Estádios | Arena Aurora, Monumental da Serra e Campo da Vila, com dia, noite ou chuva |
| Som | Um narrador em português, torcida e replay do gol |

## Controles

| Teclado | Controle | Com a bola | Sem a bola |
|---|---|---|---|
| `W A S D` ou setas | Analógico | Conduzir | Correr |
| `J` | A | Passe | Trocar de jogador |
| `K` | B | Chute | Bote |
| `L` | X | Lançamento ou cruzamento | Carrinho |
| `I` | Y | Bola enfiada | Goleiro sai do gol |
| `Shift` | RT | Arrancada | Arrancada |
| `U` | RB | Drible (na falta, troca o efeito) | |
| `O` | LB | | Tesoura |
| `P` | LT | Cavar a falta | |
| `C` | Select | Mudar a câmera | Mudar a câmera |
| `Esc` | Start | Pausa | Pausa |

No celular, os botões aparecem na tela.

## Rodar

Precisa do `easy-game-maker` 0.6.1 ou mais novo e do arquivo `public/mov/movimentos.bin`, que fica fora do Git por causa da licença dos movimentos. `npm run mocap` refaz o arquivo a partir dos pacotes originais.

```bash
npm install
npm run dev
```

`npm test` confere as regras e `npx egm publish --dry-run` monta o pacote do Play em `dist/web`, sem enviar.

## Organização

| Pasta | Papel |
|---|---|
| `src/jogo/` | Regras puras: bola, jogadores, juiz, faltas, disputa, festa do gol |
| `src/cena/` | O que se vê: corpos, estádio, câmera, replay, cartão |
| `src/som/` | Narrador, falas e sons |
| `src/telas/` | Menus, placar, campeonatos e nomes |
| `tools/arte/`, `tools/som/` | Geração paga de imagens, modelos e falas |
| `tools/provas/` | Provas no navegador, capturas e página da loja |
| `docs/plano.md` | Plano, decisões e custos |
