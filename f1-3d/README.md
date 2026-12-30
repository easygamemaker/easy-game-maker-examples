# Formula Z - 3D

Corrida de monopostos em 3D com pit stop, feita com o Easy Game Maker (EGM). Equipes, pilotos, patrocinadores e circuitos são inventados, sem ligação com nenhuma categoria, equipe ou piloto de verdade.

## O jogo

| Parte | O que tem |
|---|---|
| Circuitos | Serra (fim de tarde), Litoral (meio-dia) e Cidade (noite) |
| Equipes | Seis, com dois pilotos cada: Solaris, Rubra, Maralto, Verdeluz, Grafite e Alvor |
| Modos | Corrida rápida, campeonato com pontos e contra o relógio, com o fantasma da melhor volta |
| Níveis | Fácil (ajudas ligadas), Médio e Realista (sem ajudas) |
| Tempo | Sol, chuva ou variável: o tempo vira no meio da prova e pede outro pneu |
| Box | Troca de pneus, reabastecimento e bico novo, com a equipe em 3D e as ordens pelo rádio |

## Controles

| Ação | Teclado | Celular | Controle |
|---|---|---|---|
| Acelerar | `W` ou seta para cima | Sozinho | Gatilho direito |
| Frear | `S` ou seta para baixo | Botão Freio | Gatilho esquerdo |
| Virar | `A` e `D` ou setas | Arrastar o lado esquerdo da tela | Direcional |
| Impulso | `Espaço` | Botão Impulso | Botão de baixo |
| Marchas (Realista) | `E` sobe, `Q` desce | Automáticas | Botões de ombro |
| Pausa | `Esc` | Botão Pausa | |

Os menus usam mouse ou toque.

## Rodar

Precisa do `easy-game-maker` 0.6.1 ou mais novo.

```bash
npm install
npm run dev
```

`npm test` confere as regras e `npm run build:web` gera a versão para a web.

Na barra de endereço, `?direto` pula os menus, `?robo` faz o carro correr sozinho, `?cena=chuva` escolhe o tempo, `?circuito=cidade` escolhe a pista e `?leve` liga o modo usado em computadores sem placa de vídeo.

## Organização

| Arquivo | Papel |
|---|---|
| `src/regras/` | Regras puras: carro, pneus, pista, tempo, estratégia, box, campeonato, falas do rádio |
| `src/cena/` | O que se vê: carros, circuitos, equipes de box, clima, efeitos |
| `src/som.ts`, `src/som/` | Motor, efeitos, rádio e músicas |
| `src/tela.ts`, `src/tela.css` | Menus e painel |
| `src/main.ts` | Junta tudo e conduz a corrida |
| `tools/gerar.mjs`, `tools/pedidos.mjs` | Geração (paga) de imagens, modelos e vídeos |
| `tools/loja.mjs` | Capa, ícone e capturas da página do jogo |
| `tools/separar.mjs` | Tira as texturas de dentro do modelo do mecânico, exigência do Play |
| `tools/inteira.mjs`, `tools/navegadores.mjs`, `tools/celular.mjs` | Corrida inteira com o robô, teste em outros navegadores e no celular |
| `docs/plano.md` | Plano, decisões, medidas e custos |

A geração lê as chaves das variáveis `FAL_KEY` e `ELEVENLABS_API_KEY`, guarda cada resultado e para no teto de gasto.
