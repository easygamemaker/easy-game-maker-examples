# Operação Alvorada

Jogo de tiro em primeira pessoa, em um morro fictício do Rio de Janeiro ao amanhecer. É o exemplo da técnica de realismo em seis níveis no motor 3D do Easy Game Maker (EGM).

## Controles

| Ação | Tecla |
|---|---|
| Andar | `W` `A` `S` `D` |
| Correr, agachar | `Shift`, `C` |
| Atirar, mirar | botão esquerdo, botão direito (ou `F`) |
| Recarregar | `R` |
| Trocar o nível de realismo | `0` a `5` |

Os níveis mudam só a imagem: as regras são as mesmas em todos. Os botijões azuis explodem.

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
| `src/logica.ts` | Regras puras: arma, inimigos, setores, botijões |
| `src/niveis.ts` | O que cada nível liga |
| `src/arma.ts` | Movimento da arma: mira, coice, cápsulas |
| `src/fogo.ts`, `src/efeitos.ts` | Explosões, faíscas, fumaça, marcas |
| `src/morro.ts`, `src/materiais.ts` | Cenário e materiais |
| `tools/pedidos.mjs` | Todos os textos enviados ao fal.ai |
| `tools/gerar.mjs`, `tools/empacotar.mjs` | Geração (paga) e preparo dos arquivos |
| `tools/jogar.mjs`, `tools/conferir.mjs` | Robô que joga a partida e conferência de pausa e controles |
| `tools/portal.mjs` | Abre o jogo pronto como o Play faz, com e sem placa de vídeo |
| `tools/comparar.mjs` | Compara o ritmo do jogo sozinho e dentro de uma página como a do Play |
| `tools/provar.mjs` | Roda o testador automático do Play sobre o jogo pronto |
| `tools/loja.mjs` | Capa, ícone e capturas da página do jogo |
| `tools/filmar.mjs`, `tools/fotografar.mjs` | Filme e fotos para comparar |

`tools/gerar.mjs` gasta créditos: ele lê a chave da variável `FAL_KEY`, guarda cada resultado e para no teto de gasto.
