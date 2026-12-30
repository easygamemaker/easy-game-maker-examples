"""Monoposto do Formula Z - 3D, feito por programa. Uso: blender -b -P arte/carro.py -- <saida.glb> [vistas]
Coordenadas do jogo: +X esquerda, +Y cima, +Z frente. Sai em dois níveis de detalhe (perto, longe), já com sombra de contato no vértice.
Atributos: UV0 = pintura da equipe (projeção em metros), UV1 = (rugosidade, metal), COR = tinta da peça x sombra."""
import bpy, sys, math
import numpy as np
from mathutils import Vector

ARGS = sys.argv[sys.argv.index('--') + 1:]
R = 1.0  # resolução: 1 perto, 0.42 longe
M = {  # nome: (cor linear, rugosidade, metal, faixa da pintura)
    'pintura': ((1, 1, 1), 0.3, 0.0), 'capacete': ((1, 1, 1), 0.22, 0.0), 'detalhe': ((1, 1, 1), 0.32, 0.0),
    'carbono': ((0.022, 0.024, 0.028), 0.42, 0.0), 'preto': ((0.006, 0.006, 0.007), 0.75, 0.0), 'metal': ((0.42, 0.42, 0.44), 0.32, 1.0),
    'visor': ((0.012, 0.014, 0.02), 0.08, 0.0), 'macacao': ((0.55, 0.55, 0.56), 0.85, 0.0), 'espelho': ((0.5, 0.55, 0.6), 0.05, 1.0), 'escape': ((0.2, 0.13, 0.09), 0.35, 1.0)}
def n(x, m=3): return max(m, int(round(x * R)))
def mat(nome):
    m = bpy.data.materials.get(nome) or bpy.data.materials.new(nome)
    c = M.get(nome, ((0.05, 0.05, 0.05), 0.8, 0))[0]; m.diffuse_color = (*c, 1); m.use_nodes = True
    return m
def peca(nome, vs, fs, material, angulo=38):
    me = bpy.data.meshes.new(nome); me.from_pydata([(x, -z, y) for x, y, z in vs], [], fs); me.validate()
    o = bpy.data.objects.new(nome, me); bpy.context.collection.objects.link(o)
    for m in ([material] if isinstance(material, str) else material): me.materials.append(mat(m))
    ativar(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angulo)); return o
def ativar(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def cortar(o, faca):
    ativar(o); m = o.modifiers.new('c', 'BOOLEAN'); m.object = faca; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'
    try: m.material_mode = 'TRANSFER'
    except Exception: pass
    bpy.ops.object.modifier_apply(modifier='c'); bpy.data.objects.remove(faca, do_unlink=True); ativar(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
def pchip(xs, ys, x):
    xs, ys = np.array(xs, float), np.array(ys, float); h = np.diff(xs); d = np.diff(ys) / h; g = np.zeros(len(xs))
    for i in range(1, len(xs) - 1):
        if d[i - 1] * d[i] > 0: a, b = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]; g[i] = (a + b) / (a / d[i - 1] + b / d[i])
    g[0], g[-1] = d[0], d[-1]; i = int(np.clip(np.searchsorted(xs, x) - 1, 0, len(h) - 1)); t = (x - xs[i]) / h[i]
    return (1 + 2 * t) * (1 - t) ** 2 * ys[i] + t * (1 - t) ** 2 * h[i] * g[i] + t * t * (3 - 2 * t) * ys[i + 1] + t * t * (t - 1) * h[i] * g[i + 1]
def anel(z, base, topo, wb, wt, e, lados, cx=0.0, cx2=None):
    """Seção: superelipse mais larga embaixo (wb) ou em cima (wt); cx2 desloca o topo de lado."""
    r = []; h = (topo - base) / 2; cx2 = cx if cx2 is None else cx2
    for i in range(lados):
        a = 2 * math.pi * (i + 0.5) / lados; c, s = math.cos(a), math.sin(a)
        y = math.copysign(abs(s) ** (2 / e), s); k = (y + 1) / 2; k = k * k * (3 - 2 * k)
        r.append((cx + (cx2 - cx) * k + math.copysign(abs(c) ** (2 / e), c) * (wb + (wt - wb) * k), base + h * (y + 1), z))
    return r
def casco(nome, secoes, material, lados=28, passos=30, lado=0, boca=0, fundo=0, esp=False):
    """Liga seções (z, base, topo, meia largura embaixo, em cima, expoente[, centro, centro do topo]). boca/fundo: metros que a tomada de ar entra."""
    s = sorted(secoes); zs = [q[0] for q in s]; cols = list(zip(*s)); L = n(lados, 8); L += L % 2; P = n(passos, 4)
    # Mais estações onde as seções são próximas.
    ts = np.linspace(0, len(zs) - 1, P + 1); pts = [float(np.interp(t, range(len(zs)), zs)) for t in ts]
    aneis = []
    for z in pts:
        v = [pchip(zs, c, z) for c in cols[1:]]; cx, cx2 = (v[5], v[6]) if len(v) > 5 else (0, 0); aneis.append(anel(z, *v[:5], L, cx, cx2))
    def dentro(a, dz, k): 
        c = np.mean(a, axis=0); return [tuple(c + (np.array(p) - c) * k + np.array([0, 0, dz])) for p in a]
    escuro = []
    if boca: aneis += [dentro(aneis[-1], -0.012, 0.9), dentro(aneis[-1], -boca, 0.8)]; escuro.append(len(aneis) - 2)
    if fundo: aneis = [dentro(aneis[0], fundo, 0.8), dentro(aneis[0], 0.012, 0.9)] + aneis; escuro.append(0)
    vs = [p for a in aneis for p in a]; fs, cor = [], []
    for j in range(len(aneis) - 1):
        for i in range(L): fs.append((j * L + i, j * L + (i + 1) % L, (j + 1) * L + (i + 1) % L, (j + 1) * L + i)); cor.append(1 if (boca and j == len(aneis) - 2) or (fundo and j == 0) else 0)
    fs.append(tuple(range(L))); cor.append(1 if fundo else 0); fs.append(tuple((len(aneis) - 1) * L + i for i in range(L))); cor.append(1 if boca else 0)
    saida = []
    for m in ([1, -1] if esp else [1]):
        o = peca(nome, [(x * m, y, z) for x, y, z in vs], fs, [material, 'preto'])
        for p, c in zip(o.data.polygons, cor): p.material_index = c
        saida.append(o)
    return saida[0] if not esp else saida
def perfil(corda, esp, arco, m):
    """Perfil de asa com o nariz em 0 e a ponta em -corda (para trás)."""
    t = [0.5 - 0.5 * math.cos(math.pi * i / m) for i in range(m + 1)]
    e = lambda x: 5 * esp * (0.2969 * math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4) + 0.02 * esp * x
    c = lambda x: -arco * 4 * x * (1 - x)
    return [(-x * corda, (c(x) + e(x)) * corda) for x in t] + [(-x * corda, (c(x) - e(x)) * corda) for x in reversed(t[1:-1] if False else t[:-1])][:-1]
def asa(nome, f, material, vao=20, m=9):
    """f(s) de 0 a 1 devolve (x, y, z, corda, inclinação, espessura, arco)."""
    V, m = n(vao, 2), n(m, 4); vs, fs = [], []; L = 0
    for j in range(V + 1):
        x, y, z, c, a, e, k = f(j / V); p = perfil(c, e, k, m); L = len(p)
        for dz, dy in p: vs.append((x, y + dy * math.cos(a) - dz * math.sin(a), z + dz * math.cos(a) + dy * math.sin(a)))
    for j in range(V):
        for i in range(L): fs.append((j * L + i, j * L + (i + 1) % L, (j + 1) * L + (i + 1) % L, (j + 1) * L + i))
    fs += [tuple(range(L)), tuple(V * L + i for i in range(L))]
    return peca(nome, vs, fs, material, 50)
def suave(pts, voltas):
    """Arredonda um contorno fechado cortando os cantos."""
    for _ in range(voltas):
        q = []
        for i, a in enumerate(pts): b = pts[(i + 1) % len(pts)]; q += [tuple(0.8 * u + 0.2 * v for u, v in zip(a, b)), tuple(0.2 * u + 0.8 * v for u, v in zip(a, b))]
        pts = q
    return pts
def chapa(nome, contorno, esp, onde, material, voltas=2):
    """Chapa fina: contorno em 2D, `onde(a, b, t)` leva para o espaço, t de -0.5 a 0.5 na espessura."""
    c = suave(contorno, voltas if R > 0.6 else max(0, voltas - 1)); L = len(c); vs = [onde(a, b, t * esp) for t in (-0.5, 0.5) for a, b in c]
    fs = [tuple(range(L)), tuple(range(L, 2 * L))] + [(i, (i + 1) % L, L + (i + 1) % L, L + i) for i in range(L)]
    return peca(nome, vs, fs, material, 30)
def tubo(nome, pts, raio, material, passos=24, lados=10, achata=1.0, suaviza=True):
    """Cano por pontos; raio pode ser lista. achata < 1 deixa o cano em forma de lâmina, deitado."""
    p = np.array(pts, float); r = np.array(raio if hasattr(raio, '__len__') else [raio] * len(p), float); P = n(passos, 2) if suaviza else len(p) - 1; L = n(lados, 5); vs, fs = [], []
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; g = lambda t: np.array([pchip(d, p[:, k], t) for k in range(3)]) if len(p) > 2 else p[0] + (p[1] - p[0]) * t / d[-1]
    for j in range(P + 1):
        t = d[-1] * j / P; c = g(t); u = g(min(d[-1], t + 0.004)) - g(max(0, t - 0.004)); u /= np.linalg.norm(u)
        cima = np.array([0, 1, 0]) if abs(u[1]) < 0.9 else np.array([0, 0, 1]); a = np.cross(cima, u); a /= np.linalg.norm(a); b = np.cross(u, a); q = float(np.interp(t, d, r))
        for i in range(L): w = 2 * math.pi * i / L; vs.append(tuple(c + a * math.cos(w) * q + b * math.sin(w) * q * achata))
    for j in range(P):
        for i in range(L): fs.append((j * L + i, j * L + (i + 1) % L, (j + 1) * L + (i + 1) % L, (j + 1) * L + i))
    fs += [tuple(range(L)), tuple(P * L + i for i in range(L))]; return peca(nome, vs, fs, material, 60)
def esfera(nome, c, r, material, lados=26):
    L, H = n(lados, 8), n(lados * 0.6, 5); vs = [(c[0] + r[0] * math.sin(math.pi * j / H) * math.cos(2 * math.pi * i / L), c[1] + r[1] * math.cos(math.pi * j / H), c[2] + r[2] * math.sin(math.pi * j / H) * math.sin(2 * math.pi * i / L)) for j in range(1, H) for i in range(L)]
    a, b = len(vs), len(vs) + 1; vs += [(c[0], c[1] + r[1], c[2]), (c[0], c[1] - r[1], c[2])]; fs = [(j * L + i, j * L + (i + 1) % L, (j + 1) * L + (i + 1) % L, (j + 1) * L + i) for j in range(H - 2) for i in range(L)]
    fs += [(a, (i + 1) % L, i) for i in range(L)] + [(b, (H - 2) * L + i, (H - 2) * L + (i + 1) % L) for i in range(L)]; return peca(nome, vs, fs, material, 60)
def par(f): return [f(1), f(-1)]

def chassi():
    # Bico e habitáculo numa peça só, com a abertura do piloto cortada.
    c = casco('casco', [(2.7, 0.17, 0.235, 0.075, 0.06, 2.6), (2.62, 0.155, 0.262, 0.105, 0.085, 2.8), (2.2, 0.17, 0.36, 0.13, 0.105, 3), (1.75, 0.18, 0.47, 0.165, 0.13, 3.4), (1.25, 0.15, 0.565, 0.225, 0.17, 3.8), (0.8, 0.11, 0.615, 0.285, 0.215, 4), (0.45, 0.1, 0.655, 0.32, 0.255, 4), (0.0, 0.1, 0.69, 0.33, 0.27, 4), (-0.35, 0.1, 0.72, 0.33, 0.25, 3.6), (-0.62, 0.1, 0.7, 0.29, 0.19, 3), (-1.0, 0.12, 0.6, 0.2, 0.1, 2.6)], 'pintura', 32, 44)
    faca = casco('faca', [(0.5, 0.5, 0.95, 0.1, 0.12, 2.4), (0.36, 0.42, 0.95, 0.17, 0.19, 3), (0.0, 0.36, 0.95, 0.205, 0.215, 3.4), (-0.3, 0.36, 0.95, 0.19, 0.2, 3), (-0.42, 0.5, 0.95, 0.15, 0.16, 2.6)], 'preto', 28, 12)
    cortar(c, faca)
    # Tomada de ar no alto e cobertura do motor até a caixa de marchas.
    casco('capo', [(-0.36, 0.71, 0.985, 0.13, 0.085, 2.6), (-0.42, 0.62, 1.0, 0.17, 0.095, 2.7), (-0.6, 0.3, 0.99, 0.25, 0.085, 2.6), (-1.0, 0.16, 0.9, 0.25, 0.06, 2.5), (-1.45, 0.17, 0.72, 0.175, 0.045, 2.5), (-1.85, 0.2, 0.54, 0.105, 0.04, 2.6), (-2.05, 0.24, 0.45, 0.07, 0.04, 2.8)], 'pintura', 30, 34, boca=0.16)
    chapa('barbatana', [(-0.95, 0.86), (-1.05, 0.945), (-1.9, 0.86), (-1.94, 0.5), (-1.5, 0.62)], 0.012, lambda a, b, t: (t, b, a), 'pintura')
    # Laterais: boca larga, corte por baixo e descida até o assoalho.
    casco('lateral', [(0.5, 0.3, 0.55, 0.15, 0.19, 3.2, 0.5, 0.515), (0.44, 0.27, 0.57, 0.17, 0.215, 3.4, 0.5, 0.52), (0.2, 0.2, 0.58, 0.18, 0.235, 3.4, 0.5, 0.525), (-0.3, 0.13, 0.55, 0.2, 0.22, 3.2, 0.49, 0.5), (-0.8, 0.1, 0.45, 0.2, 0.18, 2.8, 0.42, 0.43), (-1.25, 0.1, 0.32, 0.15, 0.12, 2.4, 0.32, 0.32), (-1.62, 0.12, 0.23, 0.08, 0.06, 2.2, 0.22, 0.22)], 'pintura', 28, 34, boca=0.2, esp=True)
    # Assoalho com a borda recortada, cercas da frente e difusor.
    meio = [(0.78, 0.0), (0.86, 0.3), (0.62, 0.62), (0.3, 0.74), (-0.5, 0.78), (-1.05, 0.74), (-1.22, 0.56), (-1.75, 0.5)]
    chapa('assoalho', meio + [(z, -x) for z, x in reversed(meio[1:])], 0.03, lambda a, b, t: (b, 0.065 + t + 0.035 * max(0, a - 0.35), a), 'carbono')
    chapa('prancha', [(0.9, 0.15), (0.9, -0.15), (-1.7, -0.15), (-1.7, 0.15)], 0.03, lambda a, b, t: (b, 0.038 + t, a), 'preto', 0)
    for s in (1, -1):
        chapa('borda', [(0.25, 0.07), (0.3, 0.15), (-0.45, 0.17), (-1.0, 0.13), (-1.02, 0.07)], 0.008, lambda a, b, t: (s * (0.755 + 0.25 * (b - 0.07)) + t, b, a), 'carbono')
        for i in range(4): chapa('cerca', [(0.86 - i * 0.05, 0.06), (0.8 - i * 0.05, 0.24 - i * 0.012), (0.42, 0.2), (0.3, 0.07)], 0.007, lambda a, b, t, i=i: (s * (0.36 + i * 0.105 + 0.16 * (0.86 - a)) + t, b, a), 'carbono', 1)
        for i in range(4): chapa('aleta', [(-1.62, 0.07), (-1.72, 0.2), (-2.12, 0.3), (-2.15, 0.09)], 0.007, lambda a, b, t, i=i: (s * (0.1 + i * 0.135) + t, b, a), 'carbono', 1)
    asa('difusor', lambda s: (-0.52 + 1.04 * s, 0.075, -1.6, 0.56, 0.4, 0.03, 0.02), 'carbono', 6, 5)
    # Asa traseira com o painel do nome, placas laterais, pescoço e asa baixa.
    curva = lambda s: 1 - abs(2 * s - 1) ** 6
    asa('traseira1', lambda s: (-0.485 + 0.97 * s, 0.80 + 0.035 * (1 - curva(s)), -1.94, 0.27, 0.16, 0.075, 0.07), 'carbono', 16)
    asa('traseira2', lambda s: (-0.485 + 0.97 * s, 0.845, -2.165, 0.21, 1.06, 0.06, 0.05), 'pintura', 16)
    asa('baixa', lambda s: (-0.47 + 0.94 * s, 0.4 + 0.05 * abs(2 * s - 1) ** 2, -1.98, 0.17, 0.35, 0.08, 0.06), 'carbono', 10)
    for s in (1, -1):
        chapa('placa', [(-1.88, 0.84), (-1.95, 0.98), (-2.28, 1.045), (-2.36, 1.0), (-2.33, 0.7), (-2.12, 0.5), (-2.05, 0.12), (-1.93, 0.12), (-1.95, 0.55)], 0.014, lambda a, b, t: (s * (0.492 - 0.05 * max(0, 0.62 - b)) + t, b, a), 'detalhe', 3)
        tubo('pescoco', [(s * 0.075, 0.42, -1.98), (s * 0.075, 0.66, -1.88), (s * 0.075, 0.87, -1.93), (s * 0.075, 0.845, -2.03)], [0.035, 0.03, 0.028, 0.02], 'carbono', 12, 8, 0.4)
    casco('atuador', [(-1.98, 0.86, 0.9, 0.018, 0.016, 2.5), (-2.1, 0.87, 0.95, 0.022, 0.02, 2.5), (-2.24, 0.95, 0.99, 0.016, 0.014, 2.5)], 'carbono', 10, 6)
    # Traseira: estrutura de choque, escape e canos.
    casco('choque', [(-1.75, 0.21, 0.43, 0.1, 0.08, 3), (-2.1, 0.27, 0.42, 0.065, 0.055, 3), (-2.42, 0.31, 0.4, 0.045, 0.04, 3)], 'carbono', 16, 10)
    casco('escape', [(-1.8, 0.46, 0.56, 0.05, 0.05, 2), (-2.12, 0.49, 0.6, 0.055, 0.055, 2)], 'escape', 18, 6, fundo=0.12)
    # Halo: arco em volta do piloto e pilar central.
    tubo('halo', [(0.255, 0.72, -0.46), (0.275, 0.83, -0.2), (0.265, 0.885, 0.08), (0.16, 0.895, 0.33), (0, 0.895, 0.4), (-0.16, 0.895, 0.33), (-0.265, 0.885, 0.08), (-0.275, 0.83, -0.2), (-0.255, 0.72, -0.46)], [0.04, 0.032, 0.028, 0.03, 0.034, 0.03, 0.028, 0.032, 0.04], 'detalhe', 40, 12)
    tubo('pilar', [(0, 0.885, 0.41), (0, 0.79, 0.52), (0, 0.6, 0.66)], [0.024, 0.02, 0.045], 'detalhe', 10, 10)
    # Encosto, volante e para-brisa baixo.
    tubo('encosto', [(0.17, 0.68, 0.12), (0.2, 0.7, -0.1), (0.17, 0.74, -0.3), (0, 0.76, -0.36), (-0.17, 0.74, -0.3), (-0.2, 0.7, -0.1), (-0.17, 0.68, 0.12)], [0.03, 0.045, 0.055, 0.06, 0.055, 0.045, 0.03], 'preto', 22, 10)
    chapa('volante', [(0.12, 0.035), (0.13, -0.05), (0.05, -0.075), (-0.05, -0.075), (-0.13, -0.05), (-0.12, 0.035), (0, 0.055)], 0.03, lambda a, b, t: (a, 0.6 + b, 0.33 + t + b * 0.35), 'preto')
    # Retrovisores, antena, câmera e tubos de medição.
    for s in (1, -1):
        casco('retrovisor', [(0.63, 0.64, 0.7, 0.07, 0.06, 2.4, s * 0.5, s * 0.5), (0.58, 0.62, 0.715, 0.095, 0.09, 3, s * 0.5, s * 0.5), (0.52, 0.62, 0.715, 0.1, 0.095, 3.4, s * 0.5, s * 0.5)], 'pintura', 16, 8)
        chapa('vidro', [(0.085, 0.036), (0.085, -0.036), (-0.085, -0.036), (-0.085, 0.036)], 0.006, lambda a, b, t: (s * 0.5 + a, 0.668 + b, 0.516 + t), 'espelho', 1)
        tubo('haste', [(s * 0.22, 0.6, 0.5), (s * 0.42, 0.645, 0.57)], 0.016, 'carbono', 1, 6, 0.4, False); tubo('haste2', [(s * 0.5, 0.56, 0.42), (s * 0.5, 0.63, 0.56)], 0.012, 'carbono', 1, 6, 1, False)
    casco('camera', [(-0.47, 1.02, 1.045, 0.09, 0.09, 4), (-0.5, 1.012, 1.053, 0.1, 0.1, 5), (-0.555, 1.014, 1.05, 0.1, 0.1, 5), (-0.575, 1.024, 1.04, 0.09, 0.09, 4)], 'detalhe', 14, 3); tubo('mastro', [(0, 0.97, -0.56), (0, 1.03, -0.56)], 0.022, 'carbono', 1, 8, 1, False)
    tubo('antena', [(0, 0.52, 1.52), (0, 0.72, 1.5)], [0.006, 0.003], 'preto', 1, 5, 1, False)
    # Suspensão em lâminas. A dianteira vai até o cubo; a direção gira só a roda.
    for s in (1, -1):
        f, t = s * 0.66, s * 0.6
        for a, b, r in [((s * 0.12, 0.4, 2.02), (f, 0.47, 1.76), 0.026), ((s * 0.15, 0.47, 1.42), (f, 0.47, 1.74), 0.026), ((s * 0.13, 0.215, 1.98), (f, 0.23, 1.77), 0.026), ((s * 0.17, 0.2, 1.4), (f, 0.23, 1.73), 0.026), ((s * 0.17, 0.5, 1.58), (f, 0.26, 1.75), 0.02), ((s * 0.13, 0.3, 1.86), (f, 0.33, 1.87), 0.016),
                        ((s * 0.17, 0.44, -1.2), (t, 0.49, -1.58), 0.026), ((s * 0.09, 0.44, -1.86), (t, 0.49, -1.62), 0.026), ((s * 0.17, 0.24, -1.18), (t, 0.25, -1.57), 0.028), ((s * 0.09, 0.24, -1.88), (t, 0.25, -1.63), 0.028), ((s * 0.13, 0.3, -1.5), (t, 0.46, -1.56), 0.018)]:
            tubo('braco', [a, b], r, 'carbono', 1, 8, 0.34, False)
        tubo('semieixo', [(s * 0.1, 0.35, -1.6), (t, 0.36, -1.6)], 0.022, 'metal', 1, 8, 1, False)
        casco('duto', [(-1.32, 0.24, 0.5, 0.03, 0.03, 3, s * 0.56, s * 0.56), (-1.42, 0.2, 0.54, 0.035, 0.035, 3, s * 0.57, s * 0.57), (-1.78, 0.2, 0.52, 0.03, 0.03, 3, s * 0.57, s * 0.57)], 'carbono', 12, 6, boca=0.04)
        casco('dutof', [(2.0, 0.24, 0.46, 0.025, 0.025, 3, s * 0.64, s * 0.64), (1.92, 0.2, 0.52, 0.03, 0.03, 3, s * 0.645, s * 0.645), (1.6, 0.22, 0.5, 0.025, 0.025, 3, s * 0.645, s * 0.645)], 'carbono', 12, 6, boca=0.04)
    # Piloto.
    c = esfera('capacete', (0, 0.745, -0.1), (0.125, 0.14, 0.155), 'capacete', 30)
    casco('visor', [(0.062, 0.735, 0.79, 0.045, 0.04, 2.6), (0.04, 0.715, 0.8, 0.09, 0.085, 2.6), (-0.07, 0.712, 0.802, 0.131, 0.126, 3)], 'visor', 20, 10); tubo('gola', [(0, 0.6, -0.12), (0, 0.65, -0.11)], [0.13, 0.11], 'preto', 1, 16, 1, False)
    casco('ombros', [(0.16, 0.4, 0.5, 0.13, 0.1, 2.4), (0, 0.38, 0.6, 0.19, 0.14, 2.4), (-0.25, 0.38, 0.62, 0.19, 0.14, 2.4)], 'macacao', 16, 6)
    for s in (1, -1): tubo('braco', [(s * 0.15, 0.53, 0.02), (s * 0.165, 0.51, 0.18), (s * 0.115, 0.6, 0.32)], [0.05, 0.042, 0.036], 'macacao', 8, 9); esfera('luva', (s * 0.115, 0.605, 0.33), (0.035, 0.045, 0.04), 'preto', 10)
def dianteira():
    def plano(k):
        def f(s, a=-1, b=1):
            u = a + (b - a) * s; m = abs(u); g = m * m * (3 - 2 * m)
            return (0.935 * u, 0.085 + 0.045 * (1 - m) ** 2 + k * (0.024 + 0.034 * g) + (0.012 if m > 0.93 else 0) * k, 2.86 - 0.34 * m ** 1.7 - k * (0.112 - 0.012 * m) - (0.02 if k == 0 else 0), (0.17 if k == 0 else 0.125) - 0.015 * m, 0.03 + k * (0.12 + 0.1 * g), 0.075, 0.05)
        return f
    asa('asa0', plano(0), 'carbono', 34, 8)
    for k in (1, 2, 3):
        for a, b in ((0.1, 1), (-1, -0.1)): asa(f'asa{k}', lambda s, k=k, a=a, b=b: plano(k)(s, a, b), 'pintura' if k > 1 else 'carbono', 16, 8)
    for s in (1, -1):
        chapa('ponta', [(2.62, 0.045), (2.6, 0.12), (2.35, 0.27), (2.1, 0.285), (2.05, 0.05)], 0.012, lambda a, b, t: (s * (0.935 + 0.12 * max(0, 2.4 - a) * (0.5 + b)) + t, b, a), 'pintura', 3)
        chapa('pe', [(2.58, 0.05), (2.55, 0.06), (2.08, 0.06), (2.05, 0.05)], 0.05, lambda a, b, t: (s * (0.955 + 0.06 * max(0, 2.4 - a)) + t, b - 0.005, a), 'carbono', 1)
def girar(nome, perfil_, material, L):
    """Peça de torno em volta do eixo X."""
    L = n(L, 14); P = len(perfil_); vs = [(x, r * math.sin(2 * math.pi * i / L), r * math.cos(2 * math.pi * i / L)) for x, r in perfil_ for i in range(L)]
    return peca(nome, vs, [(j * L + i, j * L + (i + 1) % L, (j + 1) * L + (i + 1) % L, (j + 1) * L + i) for j in range(P - 1) for i in range(L)], material, 40)
def pneu():
    """Largura de -0.5 a 0.5, para o jogo esticar por eixo."""
    girar('pneu', [(-0.4, 0.232), (-0.47, 0.245), (-0.5, 0.275), (-0.5, 0.3), (-0.485, 0.33), (-0.43, 0.352), (-0.3, 0.359), (0, 0.361), (0.3, 0.359), (0.43, 0.352), (0.485, 0.33), (0.5, 0.3), (0.5, 0.275), (0.47, 0.245), (0.4, 0.232)] if R > 0.6 else [(-0.46, 0.235), (-0.5, 0.29), (-0.43, 0.352), (0.43, 0.352), (0.5, 0.29), (0.46, 0.235)], 'preto', 48)
def aro():
    girar('cano', [(-0.45, 0.235), (-0.47, 0.228), (-0.4, 0.215), (0.4, 0.215), (0.47, 0.228), (0.45, 0.235)], 'carbono', 40)
    for s in (1, -1):
        for i in range(10 if R > 0.6 else 7):
            a = 2 * math.pi * i / (10 if R > 0.6 else 7)
            for d in ((-0.1, 0.1) if R > 0.6 else (0,)):
                g = lambda r, w: (r * math.sin(a + w), r * math.cos(a + w)); p, q = g(0.05, d * 0.6), g(0.219, d)
                tubo('raio', [(s * 0.33, *p), (s * 0.43, *q)], [0.011, 0.008], 'metal', 1, 5, 1, False)
        girar('cubo', [(s * 0.2, 0.062), (s * 0.34, 0.06), (s * 0.37, 0.045), (s * 0.4, 0.03), (s * 0.4, 0.001)], 'metal', 20); girar('tambor', [(s * 0.16, 0.205), (s * 0.2, 0.19), (s * 0.2, 0.001)], 'preto', 28)

# Regiões da pintura, em fração da textura: 1 m = 0.19. Devem bater com src/cena/pintura.ts.
E_ = 0.19; Z0 = -2.42
def projetar(p, nrm, nome):
    x, y, z = p.x, p.z, -p.y; nx, ny, nz = nrm.x, nrm.z, -nrm.y
    if nome == 'capacete': return (0.9 + 0.045 * math.atan2(x, z + 0.1) / math.pi, 0.9 + (y - 0.745) * 0.22)
    if nome == 'detalhe': return (0.985, 0.985)
    if nome != 'pintura': return (0.985, 0.955)
    if abs(nz) > 0.8 or (abs(nz) > 0.55 and nz < 0 and y > 0.8): return ((0.02 + (0.95 - x) * E_) if nz < 0 else (0.42 + (x + 0.95) * E_), 0.8 + y * E_ * 0.95)
    if ny > 0.62 or ny < -0.75: return ((z - Z0) * E_, 0.42 + (x + 1) * E_ * 0.98)
    return ((z - Z0) * E_, y * E_ + (0 if x > 0 else 0.21))
def fechar(nome, sombra=True):
    """Junta tudo, grava a sombra de contato e escreve os atributos que o jogo lê."""
    os = [o for o in bpy.context.collection.objects if o.type == 'MESH' and not o.get('pronto')]
    bpy.ops.object.select_all(action='DESELECT')
    for o in os: o.select_set(True)
    bpy.context.view_layer.objects.active = os[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = nome; o.data.name = nome
    ativar(o); t = o.modifiers.new('t', 'TRIANGULATE'); t.keep_custom_normals = True; bpy.ops.object.modifier_apply(modifier='t'); me = o.data
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    uv, pbr = me.uv_layers.new(name='UVMap'), me.uv_layers.new(name='PBR'); cor = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER'); me.color_attributes.active_color = cor
    if sombra:
        for p in list(bpy.data.objects): p.hide_render = p is not o
        bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, 0 if nome.startswith('c') or nome.startswith('d') else -0.36)); chao = bpy.context.object; ativar(o)
        c = bpy.context.scene; c.render.engine = 'CYCLES'; c.cycles.samples = 48; c.cycles.device = 'CPU'; c.render.bake.target = 'VERTEX_COLORS'
        c.world = c.world or bpy.data.worlds.new('w'); c.world.light_settings.distance = 0.6; bpy.ops.object.bake(type='AO'); bpy.data.objects.remove(chao, do_unlink=True)
    ao = np.ones(len(me.loops) * 4); cor, uv, pbr = me.color_attributes['Col'], me.uv_layers['UVMap'], me.uv_layers['PBR']
    if sombra: cor.data.foreach_get('color', ao)
    ao = ao.reshape(-1, 4)[:, 0]; nomes = [m.name for m in me.materials]
    for f in me.polygons:
        nm = nomes[f.material_index]; c, r, mt = M[nm]
        for l in f.loop_indices:
            v = me.vertices[me.loops[l].vertex_index].co; uv.data[l].uv = projetar(v, f.normal, nm); pbr.data[l].uv = (r, 1 - mt)
            k = min(1.0, 0.18 + 0.95 * float(ao[l])); cor.data[l].color = (c[0] * k, c[1] * k, c[2] * k, 1)
    me.materials.clear(); me.materials.append(mat('carro')); o['pronto'] = 1; print('TRI', nome, len(me.polygons)); return o

for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
for nivel, R in (('perto', 1.0), ('longe', 0.42)):
    for nome, f in (('chassi', chassi), ('dianteira', dianteira), ('pneu', pneu), ('aro', aro)): f(); fechar(f'{nome}-{nivel}')
for o in bpy.data.objects: o.hide_render = False
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=ARGS[0], export_format='GLB', use_selection=True, export_yup=True, export_materials='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_normals=True, export_texcoords=True)
