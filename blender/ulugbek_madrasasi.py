"""
Ulug'bek madrasasi, Registon, Samarqand (XV asr ko'rinishi) - Blender sinov sahnasi.

ISHLATISH
  1) Blender ichida: Scripting -> Open -> shu fayl -> Run Script.
     Sahna quriladi. Ctrl+F12 bosilsa, kadrlar render qilinadi.
  2) Terminaldan:
     blender -b -P ulugbek_madrasasi.py -- --mode stills    # 4 ta tekshiruv kadri
     blender -b -P ulugbek_madrasasi.py -- --mode preview   # tez, yarim o'lcham
     blender -b -P ulugbek_madrasasi.py -- --mode final     # 1920x1080
  Render to'xtab qolsa, xuddi shu buyruq qolgan joyidan davom etadi.
  DIQQAT: skript ochiq fayldagi hamma obyektni o'chiradi, yangi faylda ishlating.
  Sahnani o'zgartirgandan keyin --fresh qo'shing (eski kadrlar o'chiriladi).

O'LCHAMLAR (metr)
  Manbali:  asos 56 x 81, peshtoq balandligi 34.7, minoralar 33, hovli 30 x 40,
            yon devorlar 17-18.
  Zaif manba: peshtoq eni 22.
  Taxminiy: ark oralig'i va balandligi, minora yo'g'onligi, hujra o'lchamlari.
  Badiiy:   atrofdagi uylar, daraxtlar, odamlar, naqsh rasmlari. Haqiqiy
            kitobalar o'rniga geometrik naqsh qo'yilgan.
"""
import argparse
import glob
import math
import os
import random
import sys
import time

import bpy
import numpy as np
from mathutils import Vector

# ------------------------------------------------------------------ sozlamalar
FPS = 24
SECONDS = 10
FRAMES = FPS * SECONDS

WIDTH, DEPTH = 56.0, 81.0          # madrasa asosi
PORTAL_W, PORTAL_H = 22.0, 34.7    # peshtoq
WING_H = 17.4                      # yon devorlar
MINARET_H = 33.0
COURT_W, COURT_D = 30.0, 40.0      # hovli
RANGE_H = 11.0                     # ikki qavatli hujralar

SUN_ELEVATION, SUN_AZIMUTH = 24.0, -42.0   # daraja; manfiy = chap tomondan
SEED = 1420

QUALITY = {
    "stills":  dict(scale=50, samples=48, blur=False),
    "preview": dict(scale=50, samples=16, blur=True),
    "final":   dict(scale=100, samples=64, blur=True),
}

rng = random.Random(SEED)


# ------------------------------------------------------------------ naqshlar
BRICK = (0.77, 0.66, 0.51)
COBALT = (0.07, 0.16, 0.46)
TURQ = (0.10, 0.55, 0.60)
WHITE = (0.90, 0.88, 0.80)
OCHRE = (0.80, 0.56, 0.20)


def save_image(name, rgb, glaze):
    h, w = glaze.shape
    px = np.ones((h, w, 4), dtype=np.float32)
    px[..., :3] = np.clip(rgb, 0, 1)
    px[..., 3] = glaze
    img = bpy.data.images.new(name, w, h, alpha=True)
    img.alpha_mode = "CHANNEL_PACKED"
    img.pixels.foreach_set(px.ravel())
    img.update()
    img.pack()
    return img


def paint(rgb, glaze, mask, color, g=1.0):
    rgb[mask] = color
    glaze[mask] = g


def tex_bannai():
    """Sirlangan g'ishtdan terilgan romb to'r (banna'i uslubi)."""
    n, cell = 24, 40
    size = n * cell
    r = np.random.default_rng(SEED)
    j, i = np.mgrid[0:size, 0:size]
    ci, cj = i // cell, j // cell
    d = np.abs(ci - n // 2) + np.abs(cj - n // 2)
    rgb = np.empty((size, size, 3), np.float32)
    rgb[:] = BRICK
    glaze = np.zeros((size, size), np.float32)
    paint(rgb, glaze, (d == 12) | (d == 11), COBALT)
    paint(rgb, glaze, d == 7, TURQ)
    paint(rgb, glaze, d == 3, COBALT)
    paint(rgb, glaze, d <= 1, WHITE)
    tone = r.uniform(0.84, 1.12, (n, n)).astype(np.float32)
    rgb *= tone[cj, ci][..., None]
    fi, fj = i % cell, j % cell
    half = (fj < 2) | (np.abs(fj - cell // 2) < 1) | (fi < 2)
    paint(rgb, glaze, half, (0.60, 0.52, 0.41), 0.0)
    return save_image("bannai", rgb, glaze)


def star_cross(size, colors, a=0.36, line=0.028):
    """Sakkiz qirrali yulduz va xoch naqshi."""
    y, x = np.mgrid[0:size, 0:size] / size - 0.5
    rgb = np.empty((size, size, 3), np.float32)
    rgb[:] = colors[0]
    glaze = np.ones((size, size), np.float32)
    sq = np.maximum(np.abs(x), np.abs(y))
    di = (np.abs(x) + np.abs(y)) / math.sqrt(2)
    star = np.minimum(sq, di)
    paint(rgb, glaze, star < a, WHITE)
    paint(rgb, glaze, star < a - line, colors[1])
    paint(rgb, glaze, star < a * 0.62, WHITE)
    paint(rgb, glaze, star < a * 0.62 - line, colors[2])
    paint(rgb, glaze, star < a * 0.24, colors[3])
    # burchaklardagi kichik gullar
    cx, cy = 0.5 - np.abs(x), 0.5 - np.abs(y)
    r, t = np.hypot(cx, cy), np.arctan2(cy, cx)
    paint(rgb, glaze, r < 0.13 + 0.035 * np.cos(8 * t), WHITE)
    paint(rgb, glaze, r < 0.10 + 0.03 * np.cos(8 * t), colors[2])
    paint(rgb, glaze, r < 0.04, OCHRE)
    return rgb, glaze


def tex_stars():
    return save_image("stars", *star_cross(768, (COBALT, TURQ, COBALT, OCHRE)))


def tex_band():
    return save_image("band", *star_cross(
        512, ((0.05, 0.11, 0.34), COBALT, TURQ, WHITE), a=0.40, line=0.04))


def tex_sky_stars():
    """Peshtoq ravog'i ustidagi yulduzli osmon naqshi."""
    size = 1024
    y, x = np.mgrid[0:size, 0:size] / size
    rgb = np.empty((size, size, 3), np.float32)
    rgb[:] = (0.06, 0.13, 0.40)
    glaze = np.ones((size, size), np.float32)

    def star(cx, cy, r0, points, col, core):
        dx = (x - cx + 0.5) % 1 - 0.5
        dy = (y - cy + 0.5) % 1 - 0.5
        r, t = np.hypot(dx, dy), np.arctan2(dy, dx)
        saw = np.abs(((t * points / (2 * math.pi)) % 1) - 0.5) * 2
        edge = r0 * (0.52 + 0.48 * saw)
        paint(rgb, glaze, r < edge * 1.14, WHITE)
        paint(rgb, glaze, r < edge, col)
        paint(rgb, glaze, r < r0 * 0.40, WHITE)
        paint(rgb, glaze, r < r0 * 0.33, core)

    for a in (0.0, 0.5):
        star(a + 0.25, a + 0.25, 0.20, 10, TURQ, OCHRE)
        star(a + 0.25, a + 0.75, 0.115, 8, OCHRE, COBALT)
        for b in (0.0, 0.5):
            star(a, b, 0.075, 5, WHITE, TURQ)
            star(a + 0.25, b, 0.045, 6, TURQ, WHITE)
            star(a, b + 0.25, 0.045, 6, TURQ, WHITE)
    return save_image("sky_stars", rgb, glaze)


# ------------------------------------------------------------------ materiallar
MATS = {}


class Nodes:
    """Shader tugunlarini qisqa yozish uchun yordamchi."""

    def __init__(self, tree):
        self.t = tree

    def new(self, kind, **props):
        n = self.t.nodes.new("ShaderNode" + kind)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def link(self, a, b):
        if hasattr(a, "links"):
            self.t.links.new(a, b)
        else:
            b.default_value = a

    def math(self, op, a, b=0.0, clamp=False):
        n = self.new("Math", operation=op, use_clamp=clamp)
        self.link(a, n.inputs[0])
        self.link(b, n.inputs[1])
        return n.outputs[0]

    def mix(self, fac, a, b, mode="MIX"):
        n = self.new("MixRGB", blend_type=mode)
        for v, s in zip((fac, a, b), n.inputs):
            if isinstance(v, tuple) and len(v) == 3:
                v = (*v, 1.0)
            self.link(v, s)
        return n.outputs[0]

    def noise(self, vec, scale, detail=4.0):
        n = self.new("TexNoise")
        self.link(vec, n.inputs["Vector"])
        n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = detail
        return n.outputs[0]

    def ramp(self, v, lo, hi):
        n = self.new("MapRange")
        self.link(v, n.inputs[0])
        n.inputs[1].default_value = lo
        n.inputs[2].default_value = hi
        return n.outputs[0]


HAZE_COLOR = (0.88, 0.72, 0.56, 1.0)
HAZE_DISTANCE = 4200.0


def begin_material(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    MATS[name] = m
    return m, Nodes(m.node_tree)


def finish_material(n, color, rough, height=None, bump=0.0, dist=0.02):
    """Principled + masofaga qarab havo tumani."""
    bsdf = n.new("BsdfPrincipled")
    n.link(color if not isinstance(color, tuple) else (*color[:3], 1.0),
           bsdf.inputs["Base Color"])
    n.link(rough, bsdf.inputs["Roughness"])
    if height is not None:
        b = n.new("Bump")
        b.inputs["Strength"].default_value = bump
        b.inputs["Distance"].default_value = dist
        n.link(height, b.inputs["Height"])
        n.link(b.outputs[0], bsdf.inputs["Normal"])
    cam = n.new("CameraData")
    fac = n.math("SUBTRACT", 1.0, n.math(
        "EXPONENT", n.math("DIVIDE", cam.outputs["View Distance"], -HAZE_DISTANCE)))
    path = n.new("LightPath")
    fac = n.math("MULTIPLY", fac, path.outputs["Is Camera Ray"])
    em = n.new("Emission")
    em.inputs[0].default_value = HAZE_COLOR
    em.inputs[1].default_value = 0.70
    mix = n.new("MixShader")
    n.link(fac, mix.inputs[0])
    n.link(bsdf.outputs[0], mix.inputs[1])
    n.link(em.outputs[0], mix.inputs[2])
    out = n.new("OutputMaterial")
    n.link(mix.outputs[0], out.inputs[0])


def wall_material(name, img, size, cyl=0, wear=0.35):
    """Devor koshini. cyl > 0 bo'lsa, naqsh minora atrofida cyl marta o'raladi."""
    m, n = begin_material(name)
    co = n.new("TexCoord").outputs["Object"]
    sep = n.new("SeparateXYZ")
    n.link(co, sep.inputs[0])
    x, y, z = sep.outputs
    if cyl:
        u = n.math("MULTIPLY", n.math("ARCTAN2", y, x), cyl / (2 * math.pi))
    else:
        u = n.math("DIVIDE", n.math("ADD", x, y), size)
    comb = n.new("CombineXYZ")
    n.link(u, comb.inputs[0])
    n.link(n.math("DIVIDE", z, size), comb.inputs[1])
    tex = n.new("TexImage", image=img)
    n.link(comb.outputs[0], tex.inputs[0])

    # eskirish: tushib ketgan koshin, dog', yer yaqinidagi chang
    big = n.noise(co, 0.22, 6)
    fine = n.noise(co, 3.5, 5)
    lost = n.math("MULTIPLY", n.ramp(n.noise(co, 0.9, 8), 0.60, 0.66), wear)
    color = n.mix(lost, tex.outputs[0], (0.44, 0.29, 0.16))
    color = n.mix(0.55, color, n.mix(n.ramp(big, 0.3, 0.7), (0.62, 0.58, 0.54),
                                     (1.0, 1.0, 1.0)), "MULTIPLY")
    color = n.mix(0.25, color, n.mix(fine, (0.6, 0.6, 0.6), (1.2, 1.2, 1.2)),
                  "MULTIPLY")
    geo = n.new("NewGeometry")
    gz = n.new("SeparateXYZ")
    n.link(geo.outputs["Position"], gz.inputs[0])
    dust = n.math("MULTIPLY", n.ramp(gz.outputs[2], 3.5, 0.0), fine)
    color = n.mix(dust, color, (0.50, 0.37, 0.24))

    glaze = n.math("MULTIPLY", tex.outputs[1], n.math("SUBTRACT", 1.0, lost))
    rough = n.math("ADD", n.math("SUBTRACT", 0.92, n.math("MULTIPLY", glaze, 0.60)),
                   n.math("MULTIPLY", fine, 0.12), clamp=True)
    height = n.math("ADD", n.math("MULTIPLY", tex.outputs[1], 0.4), fine)
    finish_material(n, color, rough, height, 0.35)
    return m


def plain_material(name, c1, c2, scale=0.6, rough=0.9, bump=0.3, dist=0.03):
    m, n = begin_material(name)
    co = n.new("TexCoord").outputs["Object"]
    a, b = n.noise(co, scale, 6), n.noise(co, scale * 9, 5)
    color = n.mix(n.ramp(a, 0.32, 0.68), c1, c2)
    color = n.mix(0.35, color, n.mix(b, (0.55,) * 3, (1.25,) * 3), "MULTIPLY")
    finish_material(n, color, rough, b, bump, dist)
    return m


def paving_material():
    m, n = begin_material("paving")
    co = n.new("TexCoord").outputs["Object"]
    br = n.new("TexBrick")
    n.link(co, br.inputs["Vector"])
    br.offset = 0.5
    for k, v in {"Scale": 1.0, "Brick Width": 0.9, "Row Height": 0.9,
                 "Mortar Size": 0.025, "Mortar Smooth": 0.3}.items():
        br.inputs[k].default_value = v
    br.inputs["Color1"].default_value = (0.44, 0.32, 0.21, 1)
    br.inputs["Color2"].default_value = (0.34, 0.24, 0.155, 1)
    br.inputs["Mortar"].default_value = (0.19, 0.14, 0.09, 1)
    a, b = n.noise(co, 0.12, 7), n.noise(co, 2.5, 5)
    sand = n.math("MULTIPLY", n.ramp(a, 0.42, 0.68), 0.85)
    color = n.mix(sand, br.outputs[0], (0.46, 0.34, 0.22))
    color = n.mix(0.4, color, n.mix(b, (0.6,) * 3, (1.25,) * 3), "MULTIPLY")
    height = n.math("SUBTRACT", b, n.math("MULTIPLY", br.outputs[1], 1.2))
    finish_material(n, color, 0.88, height, 0.4, 0.03)


def make_materials():
    bannai, stars = tex_bannai(), tex_stars()
    band, sky = tex_band(), tex_sky_stars()
    wall_material("bannai", bannai, 3.5)
    wall_material("stars", stars, 1.6)
    wall_material("stars_small", stars, 0.9)
    wall_material("band", band, 1.2, wear=0.25)
    wall_material("sky_stars", sky, 5.6, wear=0.2)
    wall_material("minaret", bannai, 3.0, cyl=5)
    wall_material("minaret_band", band, 1.3, cyl=12, wear=0.2)
    plain_material("brick", (0.50, 0.35, 0.22), (0.40, 0.27, 0.165), 0.8)
    plain_material("turquoise", (0.02, 0.24, 0.28), (0.03, 0.33, 0.36), 1.5, 0.35, 0.15)
    plain_material("marble", (0.62, 0.56, 0.47), (0.48, 0.42, 0.34), 0.7, 0.55, 0.15)
    plain_material("roof", (0.42, 0.31, 0.21), (0.34, 0.245, 0.16), 0.15)
    plain_material("adobe", (0.45, 0.325, 0.215), (0.34, 0.235, 0.15), 0.05)
    plain_material("adobe2", (0.52, 0.40, 0.28), (0.42, 0.31, 0.21), 0.05)
    plain_material("adobe3", (0.36, 0.25, 0.16), (0.28, 0.19, 0.12), 0.05)
    plain_material("ground", (0.40, 0.30, 0.20), (0.30, 0.23, 0.145), 0.02)
    plain_material("hills", (0.27, 0.22, 0.17), (0.20, 0.17, 0.13), 0.002, bump=0.0)
    plain_material("wood", (0.13, 0.07, 0.035), (0.08, 0.042, 0.02), 1.4, 0.6)
    plain_material("dark", (0.025, 0.018, 0.012), (0.04, 0.028, 0.018), 1.0)
    plain_material("leaf", (0.06, 0.13, 0.03), (0.13, 0.19, 0.045), 0.7, 0.6, 0.0)
    plain_material("bark", (0.15, 0.10, 0.065), (0.09, 0.06, 0.04), 2.0)
    plain_material("bird", (0.75, 0.73, 0.70), (0.55, 0.53, 0.50), 2.0, 0.8, 0.0)
    plain_material("skin", (0.36, 0.20, 0.12), (0.30, 0.16, 0.10), 2.0, 0.6, 0.0)
    for k, c in enumerate([(0.55, 0.50, 0.42), (0.28, 0.06, 0.05), (0.05, 0.10, 0.20),
                           (0.10, 0.16, 0.08), (0.42, 0.27, 0.09)]):
        plain_material(f"robe{k}", c, tuple(v * 0.7 for v in c), 3.0, 0.9, 0.1)
    plain_material("turban", (0.66, 0.62, 0.54), (0.50, 0.46, 0.39), 6.0, 0.9, 0.2)
    paving_material()


# ------------------------------------------------------------------ geometriya
def add_mesh(name, verts, faces, mats, face_mats=None, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    for m in mats:
        me.materials.append(MATS[m])
    if face_mats is not None:
        me.polygons.foreach_set("material_index", face_mats)
    if smooth:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.validate()
    me.update()
    return me


def add_object(name, mesh, loc=(0, 0, 0), rot=0.0, scale=1.0):
    ob = bpy.data.objects.new(name, mesh)
    ob.location = loc
    ob.rotation_euler = (0, 0, rot)
    ob.scale = (scale,) * 3
    bpy.context.scene.collection.objects.link(ob)
    return ob


def prism_mesh(name, pts, y0, y1, front, side=None, inner=None, n_outer=None, top="roof"):
    """(x, z) ko'pburchakni y0..y1 bo'ylab cho'zadi.

    Birinchi n_outer qirra tashqi yuz, qolganlari ark ichki yuzi (inner).
    """
    n = len(pts)
    n_outer = n if n_outer is None else n_outer
    verts = [(x, y0, z) for x, z in pts] + [(x, y1, z) for x, z in pts]
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    ids = [0, 1]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, n + i, n + j, j))
        flat = abs(pts[i][1] - pts[j][1]) < 1e-6 and i < n_outer
        ids.append(3 if flat else (1 if i < n_outer else 2))
    me = add_mesh(name, verts, faces,
                  [front, side or front, inner or side or front, top], ids)
    return me


def prism(name, *a, loc=(0, 0, 0), rot=0.0, **k):
    return add_object(name, prism_mesh(name, *a, **k), loc, rot)


def box(name, x0, x1, y0, y1, z0, z1, mat, top="roof"):
    return prism(name, [(x0, z0), (x0, z1), (x1, z1), (x1, z0)], y0, y1, mat, top=top)


def arch(a, spring, cx=0.0, z0=0.0, steps=14):
    """Temuriylar uslubidagi o'tkir ark: chap pastdan o'ng pastgacha."""
    r = 0.5 * a
    end = math.radians(55)
    right = [(a - r + r * math.cos(end * i / steps), r * math.sin(end * i / steps))
             for i in range(steps + 1)]
    p0 = right[-1]
    ctrl = (p0[0] - math.sin(end) * 0.35 * a, p0[1] + math.cos(end) * 0.35 * a)
    apex = (0.0, 0.88 * a)
    for i in range(1, steps + 1):
        t = i / steps
        right.append(tuple((1 - t) ** 2 * p0[k] + 2 * t * (1 - t) * ctrl[k]
                           + t * t * apex[k] for k in (0, 1)))
    right = [(a, z0 - spring)] + right
    left = [(-x, z) for x, z in right[:-1]]
    pts = left + right[::-1]
    return [(cx + x, spring + z) for x, z in pts]


def arched_wall(x0, x1, z0, z1, a, spring, cx=None):
    """Ark o'yilgan devor konturi (tashqi 3 qirra + ark)."""
    cx = (x0 + x1) / 2 if cx is None else cx
    pts = arch(a, spring, cx, z0)
    return [(x0, z0), (x0, z1), (x1, z1), (x1, z0)] + pts[::-1]


def u_band(name, half, top, thick, y0, y1, mat, cx=0.0):
    """Peshtoqni o'rab turuvchi teskari U shaklidagi hoshiya."""
    i, t = half - thick, top - thick
    pts = [(-half, 0), (-half, top), (half, top), (half, 0), (i, 0), (i, t), (-i, t), (-i, 0)]
    prism(name, [(cx + x, z) for x, z in pts], y0, y1, mat, top=mat)


def arch_trim(name, a, spring, thick, y0, y1, mat, cx=0.0):
    inner, outer = arch(a, spring, cx), arch(a + thick, spring, cx)
    prism(name, outer + inner[::-1], y0, y1, mat, top=mat)


def lathe_mesh(name, rings, mats, seg=48, smooth=True):
    """rings: [(radius, z, material_index)], material shu halqadan yuqoriga."""
    verts, faces, ids = [], [], []
    for r, z, _ in rings:
        verts += [(r * math.cos(2 * math.pi * k / seg),
                   r * math.sin(2 * math.pi * k / seg), z) for k in range(seg)]
    for i in range(len(rings) - 1):
        for k in range(seg):
            q = (k + 1) % seg
            faces.append((i * seg + k, i * seg + q, (i + 1) * seg + q, (i + 1) * seg + k))
            ids.append(rings[i][2])
    faces.append(tuple(range((len(rings) - 1) * seg, len(rings) * seg)))
    ids.append(rings[-1][2])
    return add_mesh(name, verts, faces, mats, ids, smooth)


# ------------------------------------------------------------------ madrasa
def build_portal():
    front, back, niche = -3.0, 9.0, 5.0
    hw = PORTAL_W / 2
    a, spring = 8.0, 18.6
    pts = arched_wall(-hw, hw, 0, PORTAL_H, a, spring)
    prism("Peshtoq", pts, front, niche, "sky_stars", "bannai", "stars", n_outer=3)
    box("Peshtoq_orqa", -hw, hw, niche + 1.2, back, 0, PORTAL_H, "bannai")

    # hoshiyalar: har biri oldingisidan biroz ichkarida
    y = front
    u_band("Hoshiya_1", hw, PORTAL_H, 0.35, y - 0.50, y + 0.1, "turquoise")
    u_band("Hoshiya_2", hw - 0.35, PORTAL_H - 0.35, 1.10, y - 0.34, y + 0.1, "band")
    u_band("Hoshiya_3", hw - 1.45, PORTAL_H - 1.45, 0.22, y - 0.42, y + 0.1, "turquoise")
    u_band("Hoshiya_4", hw - 1.67, PORTAL_H - 1.67, 0.95, y - 0.22, y + 0.1, "stars_small")
    arch_trim("Ark_arqoni", a, spring, 0.32, y - 0.30, y + 0.1, "turquoise")
    box("Peshtoq_karniz", -hw - 0.3, hw + 0.3, y - 0.7, back + 0.2,
        PORTAL_H, PORTAL_H + 0.7, "brick")

    # ravoq ichidagi orqa devor: eshik, derazalar
    prism("Ravoq_devori", arched_wall(-a, a, 0, spring + a, 2.5, 5.6),
          niche, niche + 1.2, "bannai", "bannai", "stars_small", n_outer=3)
    box("Eshik_oldi", -2.6, 2.6, niche + 1.0, niche + 1.19, 0, 8, "wood")
    for k in range(-2, 3):
        box("Eshik_taxta", k * 0.95 - 0.06, k * 0.95 + 0.06, niche + 0.93, niche + 1.0,
            0, 8, "dark")
    u_band("Eshik_hoshiya", 3.9, 9.6, 0.75, niche - 0.22, niche + 0.05, "band")
    arch_trim("Eshik_arqon", 2.5, 5.6, 0.22, niche - 0.15, niche + 0.05, "turquoise")
    prism("Deraza", arch(1.9, 14.6, 0, 11.4), niche - 0.02, niche + 0.05, "dark")
    arch_trim_window(1.9, 14.6, 11.4, 0.3, niche)
    for s in (-1, 1):
        prism("Ravoq_panel", arch(1.35, 6.2, s * 5.9, 1.8), niche - 0.06, niche + 0.05,
              "stars_small")
        prism("Ravoq_panel_yuqori", arch(1.35, 14.6, s * 5.0, 11.4),
              niche - 0.06, niche + 0.05, "stars")
        # ravoqning yon devorlaridagi marmar izora
        box("Izora", s * a - 0.12, s * a + 0.12, front - 0.1, niche, 0, 1.7, "marble", "marble")
    box("Izora_orqa_1", -a, -3.95, niche - 0.12, niche, 0, 1.7, "marble", "marble")
    box("Izora_orqa_2", 3.95, a, niche - 0.12, niche, 0, 1.7, "marble", "marble")
    # tosh supa va zinalar
    for k in range(3):
        box("Zina", -hw - 1.5 + 0.0, hw + 1.5, front - 2.6 + k * 0.45, niche + 1.0,
            -0.02, 0.17 * (k + 1), "marble", "marble")


def arch_trim_window(a, spring, z0, thick, y):
    inner, outer = arch(a, spring, 0, z0), arch(a + thick, spring, 0, z0)
    prism("Deraza_hoshiya", outer + inner[::-1], y - 0.18, y + 0.05, "turquoise",
          top="turquoise")
    for k in range(-3, 4):          # panjara
        box("Panjara", k * 0.5 - 0.05, k * 0.5 + 0.05, y - 0.1, y - 0.03,
            z0, spring + (0.9 - abs(k) * 0.12) * a * 0.85, "marble", "marble")
    for k in range(1, 8):
        box("Panjara", -a, a, y - 0.1, y - 0.03, z0 + k * 0.5 - 0.05, z0 + k * 0.5 + 0.05,
            "marble", "marble")


def build_wings():
    hw, end = PORTAL_W / 2, WIDTH / 2 - 1.0
    for s in (-1, 1):
        x0, x1 = sorted((s * hw, s * end))
        cx = (x0 + x1) / 2
        prism("Qanot", arched_wall(x0, x1, 0, WING_H, 4.6, 8.8, cx), 0, 1.4,
              "bannai", "bannai", "stars", n_outer=3)
        box("Qanot_orqa", x0, x1, 1.4, 4.0, 0, WING_H, "bannai")
        box("Qanot_ich", cx - 4.6, cx + 4.6, 1.25, 1.42, 0, 13.2, "stars", "stars")
        prism("Qanot_eshik", arch(1.5, 3.2, cx), 1.10, 1.3, "dark")
        arch_trim("Qanot_eshik_h", 1.5, 3.2, 0.3, 1.02, 1.3, "turquoise", cx)
        arch_trim("Qanot_arqon", 4.6, 8.8, 0.26, -0.2, 0.05, "turquoise", cx)
        u_band("Qanot_hoshiya", 6.1, 14.6, 0.7, -0.16, 0.05, "band", cx)
        box("Qanot_friz", x0, x1, -0.14, 0.05, 15.3, 16.6, "stars", "brick")
        box("Qanot_karniz", x0, x1, -0.3, 4.1, WING_H, WING_H + 0.4, "brick")
        box("Qanot_izora", x0, cx - 4.9, -0.12, 0.05, 0, 1.5, "marble", "marble")
        box("Qanot_izora", cx + 4.9, x1, -0.12, 0.05, 0, 1.5, "marble", "marble")


def build_courtyard():
    sx = (WIDTH - COURT_W) / 2
    sy = (DEPTH - COURT_D) / 2
    hx, hc = WIDTH / 2, COURT_W / 2
    wall = 1.0                          # hujra oldidagi ravoqli qatlam
    hp = PORTAL_W / 2                   # peshtoq ravog'i ichiga kirmasin
    box("Bino_old", -hp, hp, 9.0, sy - wall, 0, RANGE_H, "bannai")
    box("Bino_old_chap", -hx + 1, -hp, 4.0, sy - wall, 0, RANGE_H, "bannai")
    box("Bino_old_ong", hp, hx - 1, 4.0, sy - wall, 0, RANGE_H, "bannai")
    box("Bino_orqa", -hx + 1, hx - 1, DEPTH - sy + wall, DEPTH, 0, RANGE_H, "bannai")
    box("Bino_chap", -hx + 1, -hc - wall, sy - wall, DEPTH - sy + wall, 0, RANGE_H, "bannai")
    box("Bino_ong", hc + wall, hx - 1, sy - wall, DEPTH - sy + wall, 0, RANGE_H, "bannai")

    w, h = 5.0, RANGE_H / 2
    bay = prism_mesh("Hujra", arched_wall(-w / 2, w / 2, 0, h, 1.75, 2.7),
                     0, wall, "bannai", "brick", "stars_small", n_outer=3)
    door = prism_mesh("Hujra_eshik", arch(1.7, 2.7), wall - 0.12, wall - 0.05, "dark")
    iwan = prism_mesh("Ayvon", arched_wall(-w, w, 0, 16.5, 3.6, 9.2),
                      -0.6, 1.0, "stars", "bannai", "stars_small", n_outer=3)
    iwan_in = prism_mesh("Ayvon_ich", arch(3.6, 9.2), 0.80, 0.95, "dark")
    cy = DEPTH / 2
    # (markaz, burilish, uzunlik): lokal -Y hovliga qaraydi
    sides = [((0, DEPTH - sy), 0.0, COURT_W), ((0, sy), math.pi, COURT_W),
             ((-hc, cy), math.pi / 2, COURT_D), ((hc, cy), -math.pi / 2, COURT_D)]
    for (px, py), rot, length in sides:
        c, s = math.cos(rot), math.sin(rot)
        count = int(round(length / w))
        for k in range(count):
            off = (k - (count - 1) / 2) * w
            if abs(off) < w * 0.75:
                continue
            for floor in (0, 1):
                loc = (px + c * off, py + s * off, floor * h)
                add_object("Hujra", bay, loc, rot)
                add_object("Hujra_eshik", door, loc, rot)
        add_object("Ayvon", iwan, (px, py, 0), rot)
        add_object("Ayvon_ich", iwan_in, (px, py, 0), rot)


def build_minarets():
    H = MINARET_H
    mats = ["marble", "minaret_band", "minaret", "turquoise", "brick", "roof"]
    rings = [(3.0, 0, 0), (3.0, 1.6, 4), (2.75, 1.75, 1), (2.70, 3.05, 3), (2.78, 3.1, 3),
             (2.78, 3.3, 3), (2.62, 3.35, 2), (2.12, 24.4, 3), (2.22, 24.45, 3),
             (2.22, 24.65, 3), (2.10, 24.7, 1), (2.06, 27.3, 3), (2.16, 27.35, 3),
             (2.16, 27.55, 3), (2.05, 27.6, 4), (2.05, 28.2, 4), (2.25, 28.2, 4),
             (2.25, 29.1, 4), (2.55, 29.1, 4), (2.55, 30.0, 4), (2.85, 30.0, 4),
             (2.85, 30.9, 1), (2.95, 32.4, 3), (3.05, 32.4, 3), (3.05, H, 5)]
    body = lathe_mesh("Minora", rings, mats, 64, smooth=False)
    # muqarnas tokchalari
    niche = prism_mesh("Muqarnas", arch(0.17, 0.42), -0.13, 0.05, "turquoise",
                       top="turquoise")
    verts, faces, ids = [], [], []
    for z, r, n in ((28.25, 2.25, 28), (29.15, 2.55, 32), (30.05, 2.85, 36)):
        for k in range(n):
            t = 2 * math.pi * k / n
            c, s = math.cos(t), math.sin(t)
            base = len(verts)
            for v in niche.vertices:
                verts.append((c * v.co.x - s * v.co.y + s * r,
                              s * v.co.x + c * v.co.y - c * r, v.co.z + z))
            for p in niche.polygons:
                faces.append(tuple(base + i for i in p.vertices))
                ids.append(k % 2)
    ring = add_mesh("Muqarnas_halqa", verts, faces, ["turquoise", "marble"], ids)
    hx = WIDTH / 2
    for x, y in ((-hx, 1.2), (hx, 1.2), (-hx, DEPTH - 1), (hx, DEPTH - 1)):
        add_object("Minora", body, (x, y, 0))
        add_object("Muqarnas", ring, (x, y, 0))


# ------------------------------------------------------------------ atrof
def build_ground():
    s = 9000
    add_object("Yer", add_mesh("Yer", [(-s, -s, -.06), (s, -s, -.06), (s, s, -.06),
                                       (-s, s, -.06)], [(0, 1, 2, 3)], ["ground"]))
    add_object("Maydon", add_mesh("Maydon", [(-62, -112, 0), (62, -112, 0), (62, 6, 0),
                                             (-62, 6, 0)], [(0, 1, 2, 3)], ["paving"]))
    # uzoqdagi tog'lar
    r = np.random.default_rng(SEED)
    seg, rows = 360, 8
    phase = r.uniform(0, 2 * math.pi, 12)
    verts, faces = [], []
    for j in range(rows):
        f = j / (rows - 1)
        for i in range(seg):
            t = 2 * math.pi * i / seg
            ridge = sum(math.sin(t * k * 3 + phase[k - 1]) / k ** 0.8 for k in range(1, 13))
            h = max(0.0, 230 + 75 * ridge) * math.sin(math.pi * f)
            h *= 1 + 0.25 * math.sin(t * 90 + j * 2.1) * f
            rad = 4200 + 2600 * f
            verts.append((rad * math.cos(t), rad * math.sin(t), h - 5))
    for j in range(rows - 1):
        for i in range(seg):
            k = (i + 1) % seg
            faces.append((j * seg + i, j * seg + k, (j + 1) * seg + k, (j + 1) * seg + i))
    add_object("Toglar", add_mesh("Toglar", verts, faces, ["hills"], smooth=True))


def free_of_square(x, y, pad=0.0):
    square = -72 - pad < x < 72 + pad and -124 - pad < y < 12
    madrasa = -42 - pad < x < 42 + pad and 0 <= y < 96 + pad
    return not (square or madrasa)


def build_city():
    verts, faces, ids = [], [], []

    def block(cx, cy, w, d, z0, z1, rot, mat):
        c, s = math.cos(rot), math.sin(rot)
        b = len(verts)
        for z in (z0, z1):
            for x, y in ((-w, -d), (w, -d), (w, d), (-w, d)):
                verts.append((cx + c * x / 2 - s * y / 2, cy + s * x / 2 + c * y / 2, z))
        for f in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)):
            faces.append(tuple(b + i for i in f))
            ids.append(mat)

    step = 14.0
    n = int(760 / step)
    for gx in range(-n, n + 1):
        for gy in range(-n, n + 1):
            x = gx * step + rng.uniform(-2, 2)
            y = gy * step + rng.uniform(-2, 2) - 20
            dist = math.hypot(x, y)
            if not free_of_square(x, y, 5) or dist > 740 or rng.random() < 0.13 + dist / 1600:
                continue
            rot = rng.gauss(0, 0.10) + 0.25 * math.sin(x / 170) * math.cos(y / 140)
            w, d, h = rng.uniform(8, 13), rng.uniform(8, 13), rng.uniform(3, 6.2)
            tone = rng.choice((0, 0, 2, 3))
            block(x, y, w, d, 0, h, rot, tone)
            c, s = math.cos(rot), math.sin(rot)
            for ox, oy, ww, dd in ((0, d / 2 - .2, w, .4), (0, -d / 2 + .2, w, .4),
                                   (w / 2 - .2, 0, .4, d), (-w / 2 + .2, 0, .4, d)):
                block(x + c * ox - s * oy, y + s * ox + c * oy, ww, dd, h, h + .6, rot, tone)
            if rng.random() < 0.45:
                block(x + rng.uniform(-2, 2), y + rng.uniform(-2, 2), w * .45, d * .5,
                      h, h + rng.uniform(2.2, 3), rot, tone)
            for k in range(rng.randint(1, 3)):      # eshik va tuynuklar
                ox = rng.uniform(-w / 2 + 1, w / 2 - 1)
                z0 = 0 if k == 0 else rng.uniform(1.4, h - 1.2)
                size = (1.2, 2.1) if k == 0 else (0.7, 0.8)
                block(x + c * ox + s * d / 2, y + s * ox - c * d / 2, size[0], 0.12,
                      z0, z0 + size[1], rot, 1)
    add_object("Shahar", add_mesh("Shahar", verts, faces,
                                  ["adobe", "dark", "adobe2", "adobe3"], ids))

    dome = lathe_mesh("Gumbaz", [(4.4, 0, 0), (4.4, 4.5, 1), (4.0, 4.6, 1), (4.0, 6.6, 2)]
                      + [(4.25 * math.cos(t) ** 0.8, 6.8 + 5.2 * math.sin(t), 2)
                         for t in np.linspace(0, 1.5, 12)],
                      ["brick", "minaret_band", "turquoise"], 40)
    for x, y, s in ((-150, 170, 1.5), (190, 260, 2.1), (110, 150, 1.0), (-260, 60, 1.3)):
        add_object("Gumbaz", dome, (x, y, 0), scale=s)


def build_trees():
    r = np.random.default_rng(SEED + 1)
    kinds = []
    for v in range(3):
        verts, faces, ids = [], [], []
        height = (7.5, 9.5, 12.0)[v]
        spread = (3.3, 3.0, 1.7)[v]
        for k in range(6):
            t = 2 * math.pi * k / 6
            verts += [(0.24 * math.cos(t), 0.24 * math.sin(t), 0),
                      (0.09 * math.cos(t), 0.09 * math.sin(t), height * 0.8)]
        for k in range(6):
            q = (k + 1) % 6
            faces.append((2 * k, 2 * q, 2 * q + 1, 2 * k + 1))
            ids.append(1)
        puffs = [(r.normal(0, spread * 0.42), r.normal(0, spread * 0.42),
                  height * r.uniform(0.42, 0.95), spread * r.uniform(0.30, 0.52))
                 for _ in range(16)]
        for px, py, pz, pr in puffs:
            for _ in range(260):
                d = r.normal(size=3)
                d /= np.linalg.norm(d)
                c = np.array((px, py, pz)) + d * pr * r.uniform(0.65, 1.05)
                a = r.normal(size=3)
                a /= np.linalg.norm(a)
                b = np.cross(a, d)
                b /= np.linalg.norm(b) + 1e-9
                s = r.uniform(0.10, 0.19)
                i = len(verts)
                verts += [c - a * s, c + b * s * .6, c + a * s, c - b * s * .6]
                faces.append((i, i + 1, i + 2, i + 3))
                ids.append(0)
        kinds.append(add_mesh(f"Daraxt{v}", verts, faces, ["leaf", "bark"], ids))

    spots = [(s * 66, y) for s in (-1, 1) for y in range(-104, 0, 13)]
    spots += [(s * rng.uniform(40, 60), rng.uniform(14, 90)) for s in (-1, 1) for _ in range(9)]
    while len(spots) < 480:
        x, y = rng.uniform(-420, 420), rng.uniform(-260, 520)
        if free_of_square(x, y):
            spots.append((x, y))
    for x, y in spots:
        add_object("Daraxt", kinds[rng.randrange(3)],
                   (x + rng.uniform(-1.5, 1.5), y + rng.uniform(-1.5, 1.5), -0.1),
                   rng.uniform(0, 6.28), rng.uniform(0.75, 1.2))


# ------------------------------------------------------------------ harakat
def fcurves(id_block):
    act = id_block.animation_data.action
    if hasattr(act, "fcurves"):                 # Blender 4.x
        return list(act.fcurves)
    return [fc for layer in act.layers for strip in layer.strips
            for bag in strip.channelbags for fc in bag.fcurves]


def linear(id_block):
    for fc in fcurves(id_block):
        for k in fc.keyframe_points:
            k.interpolation = "LINEAR"


def build_people():
    def limb(x0, z0, x1, z1, r0, r1, y0=0.0, y1=0.0, seg=8):
        """Yeng yoki kaft: ikki halqa orasidagi quvurcha."""
        vs = [(x + r * math.cos(2 * math.pi * k / seg), y + r * math.sin(2 * math.pi * k / seg), z)
              for x, y, z, r in ((x0, y0, z0, r0), (x1, y1, z1, r1)) for k in range(seg)]
        fs = [(k, (k + 1) % seg, seg + (k + 1) % seg, seg + k) for k in range(seg)]
        return vs, fs + [tuple(range(seg, 2 * seg))]

    # uzun to'n, belbog', yelka, bosh, salla
    rings = [(.27, .06, 0), (.24, .45, 0), (.20, .90, 0), (.185, 1.0, 2), (.185, 1.07, 0),
             (.21, 1.25, 0), (.225, 1.38, 0), (.19, 1.45, 0), (.07, 1.49, 1), (.06, 1.53, 1),
             (.085, 1.57, 1), (.095, 1.64, 1), (.09, 1.69, 2), (.145, 1.70, 2), (.155, 1.75, 2),
             (.12, 1.81, 2), (.05, 1.85, 2)]
    kinds = []
    for k in range(5):
        base = lathe_mesh("Tana", rings, ["leaf"], 14)
        verts = [(v.co.x, v.co.y * (0.68 if v.co.z < 1.47 else 1.0), v.co.z) for v in base.vertices]
        faces = [tuple(p.vertices) for p in base.polygons]
        n = len(faces) - 1
        ids = [rings[i // 14][2] for i in range(n)] + [2]
        for s in (-1, 1):
            for part, mat in ((limb(s * .20, 1.40, s * .29, 1.08, .075, .075), 0),
                              (limb(s * .29, 1.10, s * .25, .84, .075, .085, 0, .10), 0),
                              (limb(s * .25, .86, s * .24, .76, .035, .025, .10, .12), 1),
                              (limb(s * .09, .10, s * .09, 0, .07, .08), 3)):
                b = len(verts)
                verts += part[0]
                faces += [tuple(b + i for i in f) for f in part[1]]
                ids += [mat] * len(part[1])
        bpy.data.meshes.remove(base)
        kinds.append(add_mesh(f"Odam{k}", verts, faces,
                              [f"robe{k}", "skin", "robe4" if k == 0 else "turban", "dark"],
                              ids, True))
    for _ in range(46):
        x, y = rng.uniform(-46, 46), rng.uniform(-92, -9)
        if y < -26 and abs(x) < 20:            # kamera yo'lagi bo'sh
            x = math.copysign(rng.uniform(20, 46), x)
        ob = add_object("Odam", kinds[rng.randrange(5)], (x, y, 0), rng.uniform(0, 6.28),
                        rng.uniform(0.92, 1.05))
        if rng.random() < 0.6:                 # sekin yurganlar, 1.1 m/s
            t = rng.uniform(0, 6.28)
            ob.rotation_euler.z = t
            ob.keyframe_insert("location", frame=1)
            ob.location.x -= math.sin(t) * 1.1 * SECONDS
            ob.location.y += math.cos(t) * 1.1 * SECONDS
            ob.keyframe_insert("location", frame=FRAMES)
            linear(ob)


def build_birds():
    """Boshida va oxirida kadrdan o'tadigan kaptarlar galasi."""
    v = [(0, .20, 0), (.05, 0, .02), (0, -.20, 0), (-.05, 0, .02),
         (.24, .06, .03), (.24, -.08, .03), (.46, -.06, .02),
         (-.24, .06, .03), (-.24, -.08, .03), (-.46, -.06, .02), (.07, -.30, 0), (-.07, -.30, 0)]
    f = [(0, 1, 2, 3), (1, 4, 5), (4, 6, 5), (3, 8, 7), (7, 8, 9), (2, 10, 11)]
    flocks = [(Vector((-52, -92, 31)), Vector((62, 40, -3)), 16, 6),
              (Vector((-34, -14, 22)), Vector((66, 8, 7)), 18, 5)]
    for start, move, count, spread in flocks:
        for _ in range(count):
            ob = add_object("Kaptar", add_mesh("Kaptar", v, f, ["bird"]))
            base = start + Vector([rng.gauss(0, spread * s) for s in (1, .7, .35)])
            ob.rotation_euler.z = math.atan2(-move.x, move.y)
            ob.shape_key_add(name="Basis")
            key = ob.shape_key_add(name="Qanot")
            key.slider_min = -1.0
            for i, p in enumerate(v):
                key.data[i].co.z = p[2] + abs(p[0]) * 1.1
            phase, rate = rng.uniform(0, 6.28), rng.uniform(1.25, 1.55)
            for fr in range(0, FRAMES + 2):
                key.value = math.sin(phase + fr * rate)
                key.keyframe_insert("value", frame=fr)
            ob.location = base
            ob.keyframe_insert("location", frame=1)
            ob.location = base + move * rng.uniform(0.92, 1.08)
            ob.keyframe_insert("location", frame=FRAMES)
            linear(ob)


def bezier(p, t):
    u = 1 - t
    return p[0] * u ** 3 + p[1] * 3 * u * u * t + p[2] * 3 * u * t * t + p[3] * t ** 3


CAM_PATH = [Vector(p) for p in ((-62, -122, 40), (-36, -98, 27), (-3, -84, 5), (0, -47, 2.6))]
AIM_PATH = [Vector(p) for p in ((6, 22, 9), (2, 10, 11), (0, 0, 13.5), (0, 0, 16.2))]


def build_camera():
    cam = bpy.data.cameras.new("Kamera")
    cam.lens = 24
    cam.clip_end = 12000
    ob = bpy.data.objects.new("Kamera", cam)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.scene.camera = ob
    # yo'lni teng tezlikka keltirish, boshi va oxiri yumshoq
    ts = np.linspace(0, 1, 2001)
    pts = [bezier(CAM_PATH, t) for t in ts]
    dist = np.concatenate([[0], np.cumsum([(b - a).length for a, b in zip(pts, pts[1:])])])
    ease = 0.14
    prev = None
    for fr in range(0, FRAMES + 2):
        u = min(max((fr - 1) / (FRAMES - 1), 0), 1)
        if u < ease:
            s = u * u / (2 * ease)
        elif u > 1 - ease:
            s = 1 - ease - (1 - u) ** 2 / (2 * ease)
        else:
            s = u - ease / 2
        s /= 1 - ease
        t = float(np.interp(s * dist[-1], dist, ts))
        pos, aim = bezier(CAM_PATH, t), bezier(AIM_PATH, t)
        rot = (aim - pos).to_track_quat("-Z", "Y").to_euler("XYZ", prev) if prev \
            else (aim - pos).to_track_quat("-Z", "Y").to_euler("XYZ")
        prev = rot
        ob.location, ob.rotation_euler = pos, rot
        ob.keyframe_insert("location", frame=fr)
        ob.keyframe_insert("rotation_euler", frame=fr)
    linear(ob)
    return ob


def check_camera(cam):
    """Har kadrda: kamera devorga yaqin emasmi va yo'lda to'siq yo'qmi."""
    sc = bpy.context.scene
    problems, nearest, prev = [], 1e9, None
    dirs = [Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
            for a in np.linspace(0, 2 * math.pi, 16, endpoint=False)
            for e in (-1.2, -0.5, 0.0, 0.5, 1.2)]
    for fr in range(1, FRAMES + 1):
        sc.frame_set(fr)
        dg = bpy.context.evaluated_depsgraph_get()
        pos = cam.matrix_world.translation.copy()
        for d in dirs:
            hit, loc, _, _, ob, _ = sc.ray_cast(dg, pos, d, distance=60)
            if hit and ob.name.split(".")[0] != "Kaptar":
                gap = (loc - pos).length
                nearest = min(nearest, gap)
                if gap < 1.0:
                    problems.append((fr, ob.name, round(gap, 2)))
        if prev is not None and (pos - prev).length > 1e-5:
            step = pos - prev
            hit, _, _, _, ob, _ = sc.ray_cast(dg, prev, step.normalized(), distance=step.length)
            if hit:
                problems.append((fr, ob.name, "kesib o'tdi"))
        prev = pos
    sc.frame_set(1)
    print(f"[kamera] eng yaqin sirtgacha {nearest:.2f} m, muammolar: {problems[:8] or 'yoq'}")
    return not problems


def build_light():
    sc = bpy.context.scene
    el, az = math.radians(SUN_ELEVATION), math.radians(SUN_AZIMUTH)
    # quyosh peshtoq oldida (-Y tomonda), az qadar chapga surilgan
    to_sun = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    sun = bpy.data.lights.new("Quyosh", "SUN")
    sun.energy = 6.0
    sun.angle = math.radians(0.6)
    sun.color = (1.0, 0.80, 0.58)
    ob = bpy.data.objects.new("Quyosh", sun)
    ob.rotation_euler = to_sun.to_track_quat("Z", "Y").to_euler()
    sc.collection.objects.link(ob)

    w = bpy.data.worlds.new("Osmon")
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes.clear()
    n = Nodes(w.node_tree)
    geo = n.new("TexCoord").outputs["Generated"]
    sep = n.new("SeparateXYZ")
    n.link(geo, sep.inputs[0])
    up = n.math("POWER", n.math("MAXIMUM", sep.outputs[2], 0.0), 0.55)
    color = n.mix(n.ramp(up, 0.05, 0.75), (0.90, 0.74, 0.58), (0.10, 0.25, 0.58))
    # yupqa patsimon bulutlar
    mp = n.new("Mapping")
    n.link(geo, mp.inputs[0])
    mp.inputs["Scale"].default_value = (1.6, 3.4, 9.0)
    cloud = n.math("MULTIPLY", n.ramp(n.noise(mp.outputs[0], 1.7, 9), 0.50, 0.78), 0.55)
    color = n.mix(cloud, color, (0.98, 0.88, 0.78))
    bg = n.new("Background")
    n.link(color, bg.inputs[0])
    bg.inputs[1].default_value = 0.85
    out = n.new("OutputWorld")
    n.link(bg.outputs[0], out.inputs[0])


# ------------------------------------------------------------------ render
def use_gpu():
    prefs = bpy.context.preferences.addons.get("cycles")
    if not prefs:
        return "CPU"
    prefs = prefs.preferences
    for kind in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
        except Exception:
            continue
        gpus = [d for d in prefs.devices if d.type == kind]
        if gpus:
            for d in prefs.devices:
                d.use = d.type == kind
            bpy.context.scene.cycles.device = "GPU"
            return f"{kind}: {gpus[0].name}"
    return "CPU"


def setup_render(mode, out_dir):
    sc, q = bpy.context.scene, QUALITY[mode]
    sc.render.engine = "CYCLES"
    c = sc.cycles
    c.samples = q["samples"]
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.03
    c.use_denoising = True
    c.denoiser = "OPENIMAGEDENOISE"
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 5, 3, 2
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 4.0
    sc.render.use_persistent_data = True
    sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
    sc.render.resolution_percentage = q["scale"]
    sc.render.fps = FPS
    sc.render.use_motion_blur = q["blur"]
    sc.render.motion_blur_shutter = 0.5
    sc.frame_start, sc.frame_end = 1, FRAMES
    sc.render.image_settings.file_format = "PNG"
    sc.render.use_overwrite = False            # to'xtasa, qolgan joyidan davom etadi
    sc.render.use_placeholder = False
    sc.render.filepath = os.path.join(out_dir, "kadr_")
    sc.view_settings.view_transform = "AgX"
    for look in ("AgX - Medium High Contrast", "Medium High Contrast"):
        try:
            sc.view_settings.look = look
            break
        except TypeError:
            pass
    sc.view_settings.exposure = 0.35


def encode(frames_dir, target):
    """PNG kadrlarni Blender'ning o'zida MP4 ga yig'adi."""
    files = sorted(os.path.basename(p) for p in glob.glob(os.path.join(frames_dir, "kadr_*.png")))
    if len(files) != FRAMES:
        print(f"[video] {len(files)}/{FRAMES} kadr bor, video yig'ilmadi")
        return
    size = bpy.data.images.load(os.path.join(frames_dir, files[0])).size[:]
    sc = bpy.data.scenes.new("Montaj")
    sc.sequence_editor_create()
    ed = sc.sequence_editor
    strips = ed.strips if hasattr(ed, "strips") else ed.sequences
    st = strips.new_image("Kadrlar", os.path.join(frames_dir, files[0]), 1, 1)
    for f in files[1:]:
        st.elements.append(f)
    st.frame_final_duration = len(files)
    r = sc.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = size[0], size[1], 100
    r.fps = FPS
    sc.frame_start, sc.frame_end = 1, len(files)
    sc.view_settings.view_transform = "Standard"
    if hasattr(r.image_settings, "media_type"):
        r.image_settings.media_type = "VIDEO"
    r.image_settings.file_format = "FFMPEG"
    r.ffmpeg.format = "MPEG4"
    r.ffmpeg.codec = "H264"
    r.ffmpeg.constant_rate_factor = "HIGH"
    r.filepath = target
    r.use_file_extension = False
    bpy.ops.render.render(animation=True, scene=sc.name)
    print(f"[video] tayyor: {target}")


def build_scene():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.lights, bpy.data.cameras,
                 bpy.data.images):
        for item in list(coll):
            if item.users == 0:
                coll.remove(item)
    MATS.clear()
    rng.seed(SEED)
    make_materials()
    build_ground()
    build_portal()
    build_wings()
    build_courtyard()
    build_minarets()
    build_city()
    build_trees()
    build_people()
    build_birds()
    build_light()
    return build_camera()


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", choices=["build", *QUALITY], default="build")
    ap.add_argument("--out", default=None, help="natija papkasi")
    ap.add_argument("--frames", default="1,90,165,240", help="stills uchun kadrlar")
    ap.add_argument("--fresh", action="store_true", help="eski kadrlarni o'chirish")
    a = ap.parse_args(argv)

    here = globals().get("__file__")
    here = os.path.dirname(os.path.abspath(here)) if here and os.path.exists(here) \
        else os.path.expanduser("~")
    mode = "final" if a.mode == "build" else a.mode
    root = os.path.abspath(a.out or os.path.join(here, "render"))
    out = os.path.join(root, mode)
    os.makedirs(out, exist_ok=True)

    t0 = time.time()
    cam = build_scene()
    setup_render(mode, out)
    ok = check_camera(cam)
    print(f"[sahna] {time.time() - t0:.0f} s da qurildi, qurilma: {use_gpu()}")
    if a.mode == "build":
        return
    if not ok:
        sys.exit("Kamera devorga tegyapti: CAM_PATH ni tuzating.")
    if a.fresh:
        for p in glob.glob(os.path.join(out, "kadr_*.png")):
            os.remove(p)

    sc = bpy.context.scene
    if mode == "stills":
        for fr in [int(v) for v in a.frames.split(",")]:
            t = time.time()
            sc.frame_set(fr)
            sc.render.filepath = os.path.join(out, f"kadr_{fr:04d}.png")
            bpy.ops.render.render(write_still=True)
            print(f"[kadr {fr}] {time.time() - t:.1f} s")
        return
    t = time.time()
    bpy.ops.render.render(animation=True)
    print(f"[render] {(time.time() - t) / 60:.1f} daqiqa")
    encode(out, os.path.join(root, f"ulugbek_madrasasi_{mode}.mp4"))


main()
