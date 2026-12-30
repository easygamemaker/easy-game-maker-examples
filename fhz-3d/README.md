# FHZ 3D: Fruits Hate Zombies

Jogo 2D de estilingue com aparência de filme de animação 3D, feito com o Easy Game Maker (EGM). É a nova versão do `fhz`, com a mesma jogabilidade e com imagens, movimentos e sons novos.

## Fases

| Lugar | Fases |
|---|---|
| Itália, Rio de Janeiro, França, Nova York, Favela do Rio, São Francisco | 3 em cada, de estilingue |
| Fábrica | A fase final: a laranja salta de um avião e precisa pousar no botão do antídoto |

O filme de abertura aparece uma vez, no primeiro toque em jogar. Há outro antes da fase final e um último depois da vitória. Todos podem ser pulados.

## Controles

| Ação | Toque ou mouse | Teclado |
|---|---|---|
| Atirar | Arrastar a fruta para trás e soltar | |
| Usar o poder da fruta | Tocar durante o voo | |
| Guiar a queda | A laranja segue o dedo ou o mouse | Setas |
| Abrir a folha | Um toque rápido | `Espaço` |
| Pular um filme | Botão Pular | `Esc` ou `Enter` |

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
| `src/sim/` | Regras puras: voo, colisão, desgaste dos zumbis, queda final |
| `src/data/` | Fases, frutas, zumbis e medidas dos quadros |
| `src/scenes/` | Telas: início, mapa, carregamento, fase, filme, queda, fim |
| `src/view/` | Personagens, botões, textos, tocador dos filmes |
| `src/audio/Sounds.ts` | Efeitos e músicas |
| `tools/prompts*.mjs` | Textos enviados ao fal.ai |
| `tools/generate.mjs`, `tools/motion.mjs`, `tools/audio.mjs` | Geração (paga) de imagens, movimentos e sons |
| `tools/build-art.mjs`, `tools/build-store.mjs` | Preparo das imagens do jogo e da página dele |
| `tools/check-portal.mjs` | Joga a versão pronta só com toques, numa página como a do Play, e mede a fluidez |
| `docs/plano.md` | Plano, decisões e custos |

A geração lê as chaves das variáveis `FAL_KEY` e `ELEVENLABS_API_KEY`, guarda cada resultado e para no teto de gasto.
