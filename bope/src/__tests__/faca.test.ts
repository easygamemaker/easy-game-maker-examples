import { describe, expect, it } from 'vitest';
import { ALCANCE_FACA, CADENCIA_FACA, MOMENTO_DO_CORTE, TEMPO_TROCA, alvoDaFaca, golpear, novaFaca, novaMao, novoPedido, ouvirTroca, passarFaca, passarMao, podeGolpear, podeUsar, trocar } from '../faca';
import { OLHO, PASSO, cortar, novoInimigo, type Caixa, type Inimigo } from '../logica';

const olho = { x: 0, y: OLHO, z: 0 };
const frente = { x: 0, y: 0, z: -1 };
const em = (x: number, z: number, y = 0, chefe = false): Inimigo => novoInimigo(Math.round(x * 100 + z), { x, y, z }, { x, y, z }, { chefe });

describe('faca', () => {
  it('derruba um comum com um golpe e o chefão com cerca de dezoito', () => {
    expect(cortar(em(0, -1)).estado).toBe('morto');
    let [chefe, golpes] = [em(0, -1, 0, true), 0];
    for (; chefe.estado !== 'morto' && golpes < 50; golpes++) chefe = cortar(chefe);
    expect(golpes).toBeGreaterThan(14);
    expect(golpes).toBeLessThan(22);
  });

  it('só alcança quem está perto, na frente e sem parede no meio', () => {
    expect(alvoDaFaca(olho, frente, [em(0, -1.6)], [])?.pos.z).toBe(-1.6);
    expect(alvoDaFaca(olho, frente, [em(0, -ALCANCE_FACA - 0.3)], [])).toBeNull();
    expect(alvoDaFaca(olho, frente, [em(0, 1.2)], [])).toBeNull();
    expect(alvoDaFaca(olho, frente, [em(1.5, -0.3)], [])).toBeNull();
    const parede: Caixa = { min: { x: -2, y: 0, z: -1 }, max: { x: 2, y: 3, z: -0.8 } };
    expect(alvoDaFaca(olho, frente, [em(0, -1.6)], [parede])).toBeNull();
    const mureta: Caixa = { min: { x: -2, y: 0, z: -1 }, max: { x: 2, y: 1.02, z: -0.8 } };
    expect(alvoDaFaca(olho, frente, [em(0, -1.6)], [mureta])).not.toBeNull();
  });

  it('não alcança outro andar, escolhe o mais perto e ignora quem já caiu', () => {
    expect(alvoDaFaca(olho, frente, [em(0, -1.2, 2.9)], [])).toBeNull();
    expect(alvoDaFaca(olho, frente, [em(0, -1.9), em(0.2, -1.1)], [])?.pos.z).toBe(-1.1);
    expect(alvoDaFaca(olho, frente, [cortar(em(0, -1))], [])).toBeNull();
  });

  it('olhar para baixo ou para cima não tira o alvo da frente', () => {
    expect(alvoDaFaca(olho, { x: 0, y: -0.7, z: -0.714 }, [em(0, -1.4)], [])).not.toBeNull();
  });

  it('corta uma vez por golpe, no meio do movimento, e alterna o lado', () => {
    let f = golpear(novaFaca());
    expect(podeGolpear(f)).toBe(false);
    const lado = f.lado;
    let [cortes, quando] = [0, 0];
    for (let t = PASSO; !podeGolpear(f) && t < 3; t += PASSO) {
      const p = passarFaca(f, PASSO);
      f = p.faca;
      if (p.cortou) [cortes, quando] = [cortes + 1, t];
    }
    expect(cortes).toBe(1);
    expect(quando).toBeCloseTo(MOMENTO_DO_CORTE, 1);
    expect(CADENCIA_FACA).toBeGreaterThan(0.4);
    expect(golpear(f).lado).toBe(-lado);
  });
});

describe('troca de arma', () => {
  it('guarda uma, saca a outra no meio do tempo e só então deixa usar', () => {
    let m = trocar(novaMao());
    expect(m.arma).toBe('fuzil');
    expect(podeUsar(m)).toBe(false);
    for (let t = 0; t < TEMPO_TROCA * 0.6; t += PASSO) m = passarMao(m, PASSO);
    expect(m.arma).toBe('faca');
    expect(podeUsar(m)).toBe(false);
    for (let t = 0; t < TEMPO_TROCA * 0.5; t += PASSO) m = passarMao(m, PASSO);
    expect(podeUsar(m)).toBe(true);
    expect(trocar(m)).not.toBe(m);
  });

  it('pedir a troca no meio do golpe espera o golpe acabar, e depois caduca', () => {
    let p = ouvirTroca(novoPedido(), true, false, true, PASSO);
    for (let t = 0; t < CADENCIA_FACA * 0.8; t += PASSO) p = ouvirTroca(p, false, false, true, PASSO);
    expect(p.falta).toBeGreaterThan(0);
    for (let t = 0; t < CADENCIA_FACA; t += PASSO) p = ouvirTroca(p, false, false, true, PASSO);
    expect(p.falta).toBe(0);
  });

  it('pedir a troca em qualquer quadro do golpe acaba em troca', () => {
    const quadros = Math.ceil(CADENCIA_FACA / PASSO);
    for (let quando = 0; quando < quadros; quando++) {
      let [f, p, trocou] = [golpear(novaFaca()), novoPedido(), false];
      for (let q = 0; q < quadros * 2 + 10 && !trocou; q++) {
        p = ouvirTroca(p, q === quando, false, true, PASSO);
        trocou = p.falta > 0 && podeGolpear(f);
        f = passarFaca(f, PASSO).faca;
      }
      expect(trocou, `quadro ${quando}`).toBe(true);
    }
  });

  it('a inércia da roda conta como um giro só, e um giro novo volta a valer', () => {
    let p = ouvirTroca(novoPedido(), false, true, true, PASSO);
    expect(p.falta).toBeGreaterThan(0);
    for (let t = 0; t < TEMPO_TROCA; t += PASSO) p = ouvirTroca(p, false, true, false, PASSO);
    p = ouvirTroca(p, false, true, true, PASSO);
    expect(p.falta).toBe(0);
    for (let t = 0; t < 0.3; t += PASSO) p = ouvirTroca(p, false, false, true, PASSO);
    expect(ouvirTroca(p, false, true, true, PASSO).falta).toBeGreaterThan(0);
  });

  it('a roda girando sem parar não embaralha a troca', () => {
    const m = passarMao(trocar(novaMao()), PASSO);
    expect(trocar(m)).toBe(m);
  });
});
