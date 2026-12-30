"""Prepara o mecânico: ossos dos dedos, dois níveis de detalhe e só quatro pesos por vértice.
Uso: blender -b --factory-startup -P arte/mecanico.py -- entrada.glb saida.glb"""
import bpy, sys, json
from mathutils import Vector
de, para = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=de)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); malha = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
for a in list(bpy.data.actions): bpy.data.actions.remove(a)
arm.data.pose_position = 'REST'; bpy.context.view_layer.update()
ORDEM = 'Hips Spine02 Spine01 Spine neck Head LeftShoulder LeftArm LeftForeArm LeftHand LeftDedos RightShoulder RightArm RightForeArm RightHand RightDedos LeftUpLeg LeftLeg LeftFoot LeftToeBase RightUpLeg RightLeg RightFoot RightToeBase'.split()
M = arm.matrix_world; onde = {b.name: M @ b.head_local for b in arm.data.bones}
bpy.ops.object.select_all(action='DESELECT'); malha.select_set(True); bpy.context.view_layer.objects.active = malha
mw = malha.matrix_world.copy(); malha.parent = None; malha.matrix_world = mw; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for m in list(malha.modifiers): malha.modifiers.remove(m)
nomes = {g.index: g.name for g in malha.vertex_groups}
# A mão vira dois ossos: a palma e os dedos, separados na altura das juntas.
for L in ('Left', 'Right'):
    mao, ante = onde[L + 'Hand'], onde[L + 'ForeArm']; eixo = (mao - ante).normalized(); g = malha.vertex_groups[L + 'Hand']; gd = malha.vertex_groups.new(name=L + 'Dedos')
    ids = [(v.index, w.weight) for v in malha.data.vertices for w in v.groups if nomes.get(w.group) == L + 'Hand']
    ao = {i: (malha.data.vertices[i].co - mao).dot(eixo) for i, _ in ids}; ponta = max(ao.values()); junta = ponta * 0.5
    onde[L + 'Dedos'] = mao + eixo * junta
    for i, w in ids:
        t = min(1, max(0, (ao[i] - junta * 0.86) / (junta * 0.3)));
        if t > 0: gd.add([i], w * t, 'REPLACE'); g.add([i], w * (1 - t), 'REPLACE')
    print('mao', L, 'comprimento', round(ponta, 3), 'dedos em', round(junta, 3))
saida = []
for nome, alvo in (('perto', 9000), ('longe', 1500)):
    o = malha.copy(); o.data = malha.data.copy(); o.name = nome; bpy.context.collection.objects.link(o); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    # Solda as costuras da textura antes de reduzir, para a malha não abrir.
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=0.0004); bpy.ops.object.mode_set(mode='OBJECT')
    n = sum(len(p.vertices) - 2 for p in o.data.polygons); d = o.modifiers.new('reduz', 'DECIMATE'); d.ratio = alvo / n; d.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='reduz')
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4); bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False); bpy.ops.object.shade_smooth()
    ns = {g.index: ORDEM.index(g.name) if g.name in ORDEM else -1 for g in o.vertex_groups}; m = o.data; m.calc_loop_triangles(); uv = m.uv_layers.active.data
    # Eixos do glTF: (x, z, -y).
    pos, nor, tex, os, pe, idx, visto = [], [], [], [], [], [], {}
    for t in m.loop_triangles:
        for l, vi in zip(t.loops, t.vertices):
            u = uv[l].uv; k = (vi, round(u.x, 5), round(u.y, 5))
            if k not in visto:
                visto[k] = len(visto); v = m.vertices[vi]; pos += [v.co.x, v.co.z, -v.co.y]; q = v.normal; nor += [q.x, q.z, -q.y]; tex += [u.x, 1 - u.y]
                w = sorted(((g.weight, ns[g.group]) for g in v.groups if ns[g.group] >= 0 and g.weight > 0), reverse=True)[:4] or [(1, 0)]; s = sum(a for a, _ in w); w += [(0, 0)] * (4 - len(w)); os += [b for _, b in w]; pe += [a / s for a, _ in w]
            idx.append(visto[k])
    saida.append({'nome': nome, 'pos': pos, 'nor': nor, 'uv': tex, 'ossos': os, 'pesos': pe, 'idx': idx}); print(nome, len(idx) // 3, 'triangulos', len(visto), 'vertices')
json.dump({'repouso': [[onde[n].x, onde[n].z, -onde[n].y] for n in ORDEM], 'niveis': saida}, open(para, 'w'))
