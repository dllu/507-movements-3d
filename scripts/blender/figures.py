# Blender models for the figures in movements 12, 14-22, 420 (hauling
# hand), 376 (horse) and 377 (walker). Pass 82: the walker's trouser legs
# and the horse's legs are single continuous limbs, bent at the knee in the
# factories. Each part is built from overlapping
# primitives, unioned by a voxel remesh, smoothed, cut (the hand's rope
# channel) and decimated to a few thousand triangles, then written as one
# JSON file per part. Pack them with
#   node scripts/generate-figure-meshes.mjs <out-dir>
# Run inside Blender, either through the blender-mcp bridge (execute this
# file's text with FIGURE_OUT set) or headless:
#   blender --background --python scripts/blender/figures.py -- <out-dir>
# Units: the hand is in grip units (1 cm of hand = 0.031); the horse and
# walker are in their factories' own frames.
import sys
import bpy, bmesh, json, math
from mathutils import Vector, Matrix

def clear():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        if m.users == 0: bpy.data.meshes.remove(m)

def _align(p0, p1):
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    L = d.length
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    return L, Matrix.Translation((p0 + p1) / 2) @ q.to_matrix().to_4x4()

class Builder:
    def __init__(self):
        self.bm = bmesh.new()
    def sphere(self, c, r, scale=(1, 1, 1), rot=None, seg=24):
        m = Matrix.Translation(Vector(c))
        if rot is not None: m = m @ rot
        m = m @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1))
        bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=seg // 2, radius=r, matrix=m)
    def capsule(self, p0, p1, r0, r1=None, seg=20):
        r1 = r0 if r1 is None else r1
        L, m = _align(p0, p1)
        if L > 1e-6:
            bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=seg,
                                  radius1=r0, radius2=r1, depth=L, matrix=m)
        self.sphere(p0, r0, seg=seg)
        self.sphere(p1, r1, seg=seg)
    def chain(self, pts, radii, seg=20):
        for i in range(len(pts) - 1):
            self.capsule(pts[i], pts[i + 1], radii[i], radii[i + 1], seg)
    def box(self, c, size, rot=None):
        m = Matrix.Translation(Vector(c))
        if rot is not None: m = m @ rot
        m = m @ Matrix.Diagonal((size[0], size[1], size[2], 1))
        bmesh.ops.create_cube(self.bm, size=1.0, matrix=m)
    def cylinder(self, p0, p1, r, seg=32):
        L, m = _align(p0, p1)
        bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=seg,
                              radius1=r, radius2=r, depth=L, matrix=m)
    def lathe(self, profile, axis_rot=None, seg=48, center=(0,0,0), scale=(1,1,1)):
        # profile: list of (radius, height) along +Z, closed at ends with radius 0
        verts = []
        rings = []
        for (r, h) in profile:
            ring = []
            for k in range(seg):
                a = 2 * math.pi * k / seg
                ring.append(self.bm.verts.new((r * math.cos(a), r * math.sin(a), h)))
            rings.append(ring)
        for i in range(len(rings) - 1):
            for k in range(seg):
                a, b = rings[i][k], rings[i][(k + 1) % seg]
                c, d = rings[i + 1][(k + 1) % seg], rings[i + 1][k]
                self.bm.faces.new((a, b, c, d))
        self.bm.faces.new(list(reversed(rings[0])))
        self.bm.faces.new(rings[-1])
        m = Matrix.Translation(Vector(center))
        if axis_rot is not None: m = m @ axis_rot
        m = m @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1))
        allv = [v for ring in rings for v in ring]
        bmesh.ops.transform(self.bm, matrix=m, verts=allv)
    def obj(self, name):
        me = bpy.data.meshes.new(name)
        self.bm.normal_update()
        self.bm.to_mesh(me)
        self.bm.free()
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        return o

def process(o, voxel, smooth=0.5, smooth_iter=6, cutters=(), target_tris=3000, adaptivity=0.0):
    r = o.modifiers.new('remesh', 'REMESH')
    r.mode = 'VOXEL'; r.voxel_size = voxel; r.adaptivity = adaptivity
    if smooth_iter:
        s = o.modifiers.new('smooth', 'LAPLACIANSMOOTH')
        s.lambda_factor = smooth; s.iterations = smooth_iter
        s.use_volume_preserve = True
    for c in cutters:
        b = o.modifiers.new('bool', 'BOOLEAN')
        b.operation = 'DIFFERENCE'; b.object = c; b.solver = 'EXACT'
        c.hide_set(True); c.hide_render = True
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    tris = sum(len(p.vertices) - 2 for p in me.polygons)
    o2 = bpy.data.objects.new(o.name + '_p', me)
    bpy.context.scene.collection.objects.link(o2)
    if tris > target_tris:
        d = o2.modifiers.new('dec', 'DECIMATE')
        d.ratio = target_tris / tris
        d.use_collapse_triangulate = True
        dg = bpy.context.evaluated_depsgraph_get()
        me2 = bpy.data.meshes.new_from_object(o2.evaluated_get(dg))
        o2.modifiers.clear()
        o2.data = me2
    return o2

def export(o, path, extra=None):
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6)
    bm.verts.index_update()
    verts = [[round(c, 5) for c in v.co] for v in bm.verts]
    tris = [[v.index for v in f.verts] for f in bm.faces]
    nonmanifold = sum(1 for e in bm.edges if len(e.link_faces) != 2)
    bm.free()
    data = {'positions': verts, 'triangles': tris}
    if extra: data.update(extra)
    with open(path, 'w') as f: json.dump(data, f)
    return {'verts': len(verts), 'tris': len(tris), 'nonmanifold': nonmanifold}

def export_grouped(o, path, extra=None):
    # Triangles ordered by material index; 'groupStarts' gives the first
    # triangle-index offset (in indices) of each material after the first.
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6)
    bm.verts.index_update()
    verts = [[round(c, 5) for c in v.co] for v in bm.verts]
    faces = sorted(bm.faces, key=lambda f: f.material_index)
    tris = [[v.index for v in f.verts] for f in faces]
    mats = [f.material_index for f in faces]
    starts = [3 * mats.index(m) for m in sorted(set(mats))[1:]]
    nonmanifold = sum(1 for e in bm.edges if len(e.link_faces) != 2)
    bm.free()
    data = {'positions': verts, 'triangles': tris, 'groupStarts': starts}
    if extra: data.update(extra)
    with open(path, 'w') as f: json.dump(data, f)
    return {'verts': len(verts), 'tris': len(tris), 'nonmanifold': nonmanifold, 'groupStarts': starts}

def union_with(o, other):
    b = o.modifiers.new('union', 'BOOLEAN')
    b.operation = 'UNION'; b.object = other; b.solver = 'EXACT'
    other.hide_set(True); other.hide_render = True
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear(); o.data = me
    return o

def with_material(o, index, count=2):
    for k in range(count):
        o.data.materials.append(bpy.data.materials.get('fig%d' % k) or bpy.data.materials.new('fig%d' % k))
    for poly in o.data.polygons: poly.material_index = index
    return o


def build_hand(OUT):
    clear()
    S = .031  # model units per cm

    # A smooth line of elliptical cross sections. Use the same anatomical
    # landmarks for the tight rope grip and for the more open rail grip.
    def sweep(b, rows, across=(1,0,0), steps=4, sides=20):
        controls = [Vector(row[:3]) for row in rows]
        radii = [Vector(row[3:]) for row in rows]
        def sample(p, i, t):
            a, b, c, d = p[max(0,i-1)], p[i], p[i+1], p[min(len(p)-1,i+2)]
            return b + .5*t*((c-a) + t*((2*a-5*b+4*c-d) + t*(-a+3*b-3*c+d)))
        sections = [(sample(controls,i,j/steps), sample(radii,i,j/steps))
                    for i in range(len(rows)-1) for j in range(steps)]
        sections.append((controls[-1], radii[-1]))
        rings = []
        for k,(centre, (rx, ry)) in enumerate(sections):
            axis = (sections[min(k+1,len(sections)-1)][0] - sections[max(0,k-1)][0]).normalized()
            v = axis.cross(Vector(across)).normalized()
            u = v.cross(axis)
            ring = []
            for j in range(sides):
                a = math.tau*j/sides
                ring.append(b.bm.verts.new(centre + u*(rx*math.cos(a)) + v*(ry*math.sin(a))))
            if rings:
                prev = rings[-1]
                for j in range(sides):
                    b.bm.faces.new((prev[j-1],prev[j],ring[j],ring[j-1]))
            rings.append(ring)
        b.bm.faces.new(list(reversed(rings[0])))
        b.bm.faces.new(rings[-1])

    def finish(data, fingers, extra):
        # Remove enclosed pockets from the remesh where thumb and palm
        # meet, then retain the single connected outer surface.
        import base64
        from mathutils.bvhtree import BVHTree
        bm = bmesh.new()
        bm.from_mesh(data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.0002)
        remaining = set(bm.verts)
        queue = [min(remaining, key=lambda v: v.co.x)]
        remaining.remove(queue[0])
        for v in queue:
            for e in v.link_edges:
                other = e.other_vert(v)
                if other in remaining:
                    queue.append(other)
                    remaining.remove(other)
        if remaining:
            bmesh.ops.delete(bm, geom=list(remaining), context='VERTS')
        bm.normal_update()
        # A small baked occlusion term gives the creases and knuckle
        # folds depth even with the viewer's optional screen AO disabled.
        tree = BVHTree.FromBMesh(bm)
        rays = []
        for j in range(48):
            r = math.sqrt((j+.5)/48)
            phi = j*2.39996323
            rays.append(Vector((r*math.cos(phi),r*math.sin(phi),math.sqrt(1-r*r))))
        tint = bytearray()
        for v in bm.verts:
            x,y,z = v.co
            origin = v.co + .014*v.normal
            q = Vector((0,0,1)).rotation_difference(v.normal)
            shade = 0
            for direction in rays:
                _,_,_,d = tree.ray_cast(origin, q @ direction, 2.5)
                if d is not None:
                    shade += 1 - d/2.5
            # Rounded nail beds, defined on the skin itself. They follow
            # the fingertips under mirroring, scaling and channel fitting.
            nail = None
            if z > 3.94+extra and y < .4:
                u = x-2.02
                v0 = y+.98-.15*extra
                nail = ((u-.48*v0)/.683)**2 + ((v0+.48*u)/.825)**2
            elif 1.85+extra < z < 2.98+extra and y > -1.9:
                for i,(cx,w,dl) in enumerate(fingers):
                    u = x - (cx+.14*y+(.041*i-.062)*z)
                    v0 = y - (.40+dl-.45*extra)
                    if abs(u) < w:
                        nail = (u/(.49*w))**2 + (v0/.66)**2
            coverage = max(0,min(1, (1.28-nail)*1.48)) if nail is not None else 0
            tint.extend((round(255*shade/len(rays)), round(255*coverage)))
        bm.to_mesh(data)
        bm.free()
        return base64.b64encode(tint).decode('ascii')

    def grip(rail):
        # +X up the rope, +Y toward the thumb base. The pulley engraving
        # shows the curled fingertips, the walker shows the opposite side.
        b = Builder()
        radius = 2.54 if rail else .91
        extra = radius - .91
        wrist = (-5.4,4,-.6) if rail else (-6.3,4.25,-.65)
        # Broad arch over the back, palm heel and thenar eminence.
        sweep(b, [
            (0,-1.95,-1.77-extra, 2.96,.49),
            (0,-1.28,-2.20-extra, 3.75,.82),
            (-.15,.30,-2.04-extra, 3.98,1.13),
            (-.5,1.8,-2.0-extra*.89, 3.94,1.58),
            (-1.10,2.98,-1.39-extra*.60, 3.61,1.68),
            (-2.22,3.94,-1.04-extra*.21, 3.08,1.85),
            (-4.27,3.95,-.69, 2.73,1.87),
            (*wrist, 2.34,1.79),
            (wrist[0]-.92,wrist[1],wrist[2], 1.75,1.48),
            (wrist[0]-1.35,wrist[1],wrist[2], .78,.94)
        ], across=(1,1,0))
        b.sphere((-3.17,2.41+.52*extra,-.51),1,scale=(2.44,1.72,1.98))
        b.sphere((-.64,3.02+.65*extra,.21),1,scale=(3.26,1.92,2.29),
                 rot=Matrix.Rotation(-.57,4,'Z'))
        # Step the metacarpal heads and shorten the little finger. Subtle
        # constrictions either side of the knuckles keep the pads distinct.
        fingers = [(2.94,1.02,.04),(.944,1.06,.19),(-1.014,1.00,.02),(-2.79,.885,-.38)]
        for i,(x,w,length) in enumerate(fingers):
            # On the rail the distal joints extend further before curling.
            # A small fan at the knuckles closes toward the fingertips.
            path = [
                (1.18, -1.99-extra, .46,.47),
                (.70, -2.04-extra, .85,.86),
                (-.62, -2.32-extra, 1.02,1.14),
                (-1.39, -2.34-extra, 1.05,1.21),
                (-1.91-.38*extra, -2.12-.92*extra, 1.00,1.10),
                (-2.26-.76*extra, -1.27-.71*extra, .976,1.00),
                (-2.70-extra, -.15-.25*extra, 1.002,.937),
                (-2.71-extra, .56+.12*extra, 1.013,1.04),
                (-2.31-.93*extra, 1.06+.55*extra, .927,.802),
                (-1.67-.71*extra, 1.39+.81*extra, .949,.895),
                (-1.03-.54*extra, 1.76+.96*extra, .956,.942),
                (-.68-.49*extra, 1.86+extra, .878,.812),
                (.06+length-.45*extra, 1.84+extra, .898,.834),
                (.65+length-.45*extra, 1.76+extra, .849,.786),
                (1.08+length-.45*extra, 1.53+extra, .695,.67),
                (1.34+length-.45*extra, 1.39+extra, .37,.39),
            ]
            sweep(b, [(x+.14*y+(.041*i-.062)*z, y, z, rx*w,ry*w) for y,z,rx,ry in path])
            # Arc of the extensor tendons on the back of the hand.
            sweep(b, [(x-.21,-1.55,-2.30-extra, .60*w,.67*w),
                      (x-.15,-1,-2.26-extra, .90*w,1.13*w),
                      (.99*x-.11,.28,-2.60-extra, .79*w,.79*w),
                      (.96*x-.47,1.85,-2.29-.86*extra, .61*w,.79*w),
                      (.87*x-1.07,2.87,-1.63-.65*extra,.43,.65),
                      (.75*x-1.69,3.42,-1.28-.32*extra,.22,.42)])
        # Opposed thumb crosses the index finger. The pad rests on its
        # middle phalanx, with the tip and thumbnail still legible.
        sweep(b, [
            (-2.96,3.96+.48*extra,.06, .80,.82),
            (-2.04,3.49+.68*extra,.36, 1.32,1.46),
            (-.63,3.27+.7*extra,1.1, 1.60,1.49),
            (1.23,3.22+.79*extra,1.83+.34*extra, 1.39,1.37),
            (2.46,2.77+.70*extra,2.48+.63*extra, 1.15,1.21),
            (3.02,1.87+.58*extra,3.13+.79*extra, 1.18,1.04),
            (2.88,.66+.36*extra,3.50+.95*extra, 1.08,.925),
            (2.57,.11+.28*extra,3.53+extra, 1.11,.99),
            (2.41,-.27+.19*extra,3.56+extra, 1.00,.889),
            (2.04,-.95+.15*extra,3.57+extra, 1.00,.885),
            (1.73,-1.49+.19*extra,3.49+extra, .827,.804),
            (1.57,-1.77+.18*extra,3.41+extra, .55,.55),
            (1.49,-1.90+.19*extra,3.36+extra, .24,.26),
        ], across=(1,1,0))
        if not rail:
            # The wrist and tapering forearm are part of the same skin.
            sweep(b, [
                (-4.1,4.13,-.70, 2.29,1.7), (-5.6,4.25,-.70, 2.43,1.81),
                (-6.3,4.25,-.65, 2.39,1.79), (-7.4,4.25,-.65, 2.37,1.78),
                (-9.1,4.25,-.65, 2.6,1.97), (-12,4.25,-.65, 3.03,2.32),
                (-15.5,4.25,-.65, 3.34,2.61), (-17,4.25,-.65, 3.35,2.69)
            ], across=(0,1,0))
        bmesh.ops.recalc_face_normals(b.bm, faces=b.bm.faces[:])
        name = 'rail-grip' if rail else 'hand-fist'
        o = b.obj(name)
        p = process(o, .080, smooth=.84, smooth_iter=12, target_tris=12800)
        bm = bmesh.new()
        bm.from_mesh(p.data)
        for _ in range(5):
            bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=.35,
                                  use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bm.to_mesh(p.data)
        bm.free()
        cb = Builder()
        cb.cylinder((-20,0,0),(12,0,0),radius,seg=64)
        channel = cb.obj('channel')
        cut = p.modifiers.new('bore','BOOLEAN')
        cut.operation = 'DIFFERENCE'
        cut.object = channel
        cut.solver = 'EXACT'
        dg = bpy.context.evaluated_depsgraph_get()
        data = bpy.data.meshes.new_from_object(p.evaluated_get(dg))
        p.modifiers.clear()
        p.data = data
        tint = finish(data, fingers, extra)
        data.transform(Matrix.Diagonal((S,S,-S if rail else S,1)))
        if rail: data.flip_normals()
        return export(p, OUT+name+'.json', {
            'channelRadius': radius*S, 'skinTint': tint,
            'wrist': [wrist[0]*S,wrist[1]*S,wrist[2]*(-S if rail else S)],
        })
    return {'rope': grip(False), 'rail': grip(True)}

def build_walker(OUT):
    res = {}
    clear()
    import math
    F = 1.2
    # --- jacket: a loose smock seen from behind, inside the old lathe envelope
    prof = [(0.192,-0.24),(0.212,-0.19),(0.206,-0.06),(0.198,0.12),(0.212,0.31),(0.216,0.47),(0.29,0.545),(0.302,0.595),(0.27,0.645),(0.19,0.685),(0.11,0.71),(0.0,0.715)]
    b = Builder()
    b.lathe([(r*0.97, y) for r, y in prof[:-1]] , axis_rot=Matrix.Rotation(-math.pi/2, 4, 'X'), seg=40, scale=(0.78, 1, 1))
    # shoulders and upper back
    for s in (-1, 1):
        b.sphere((0.0, 0.575, s*0.235), 0.1, scale=(0.95, 0.85, 1.0))
    b.sphere((0.02, 0.44, 0), 0.15, scale=(1.0, 1.1, 1.35))
    o = b.obj('jacket')
    p = process(o, 0.008, smooth=0.8, smooth_iter=10, target_tris=2400)
    res['jacket'] = export(p, OUT + 'man-jacket.json')
    # --- head with ears and neck (skin); the face looks away, toward the drum
    b = Builder()
    b.sphere((0, 0.96, 0), 1.0, scale=(0.162, 0.192, 0.152))
    b.sphere((-0.05, 0.9, 0), 1.0, scale=(0.13, 0.12, 0.125))           # jaw
    b.capsule((-0.16, 0.95, 0), (-0.175, 0.9, 0), 0.028, 0.03)           # nose
    for s in (-1, 1):
        b.sphere((0.0, 0.94, s*0.152), 1.0, scale=(0.045, 0.06, 0.022))  # ears
    b.capsule((0.0, 0.66, 0), (0.0, 0.84, 0), 0.075, 0.07)               # neck
    o = b.obj('head')
    p = process(o, 0.006, smooth=0.7, smooth_iter=8, target_tris=1600)
    res['head'] = export(p, OUT + 'man-head.json')
    # --- close round cap with a band, covering the back of the head to the ears
    b = Builder()
    b.sphere((0.012, 0.975, 0), 1.0, scale=(0.178, 0.2, 0.168))
    b.capsule((0.012, 0.93, 0), (0.012, 0.95, 0), 0.0, 0.0)
    o = b.obj('capdome')
    cb = Builder()
    # cut away everything below a plane rising from the nape to the brow
    cb.box((0.0, 0.62, 0), (1.0, 0.6, 1.0), rot=Matrix.Rotation(math.radians(-24), 4, 'Z'))
    cb.sphere((0, 0.96, 0), 1.0, scale=(0.158, 0.188, 0.148))
    cut = cb.obj('capcut')
    p = process(o, 0.005, smooth=0.5, smooth_iter=4, cutters=[cut], target_tris=1400)
    res['cap'] = export(p, OUT + 'man-cap.json')
    # --- arms: sleeves from the shoulder out to a wide elbow and up to the wrist
    for side, name in ((1, 'man-arm-left'), (-1, 'man-arm-right')):
        b = Builder()
        S0 = (0.0, 0.57, side*0.26); E = (0.02, 0.73, side*0.6); Wr = (-0.19, 1.02, side*0.51)
        b.chain([S0, E, Wr], [0.092, 0.074, 0.062])
        b.sphere(S0, 0.1)
        b.capsule((-0.155, 0.975, side*0.525), (-0.185, 1.01, side*0.515), 0.068, 0.068)  # sleeve cuff
        o = b.obj(name)
        p = process(o, 0.007, smooth=0.7, smooth_iter=8, target_tris=1400)
        res[name] = export(p, OUT + name+'.json')
    # --- one continuous trouser leg, modelled straight down -y from the hip
    # pivot (y = 0) through the knee (y = -0.74) to the ankle (y = -1.44);
    # the factory bends it at the knee (src/simulation/figure-meshes.js).
    # Front (kneecap, shin) toward -x, calf and seat of the knee toward +x.
    b = Builder()
    b.chain([(0, 0, 0), (0, -0.36, 0), (0, -0.66, 0), (0, -0.74, 0), (0.008, -0.95, 0),
             (0, -1.24, 0), (0, -1.40, 0), (0, -1.44, 0)],
            [0.094, 0.09, 0.08, 0.077, 0.074, 0.064, 0.062, 0.06], seg=24)
    b.sphere((-0.03, -0.74, 0), 1.0, scale=(0.05, 0.06, 0.055))        # kneecap
    b.sphere((0.02, -0.93, 0), 1.0, scale=(0.06, 0.13, 0.062))         # calf
    p = process(b.obj('leg'), 0.007, smooth=0.6, smooth_iter=8, target_tris=3600)
    res['leg'] = export(p, OUT + 'man-leg.json')
    # --- laced shoe (pass 83), in the foot frame: flat sole at y = -0.05
    # with the 0.28 x 0.11 footprint, toe toward -x, the ankle at
    # (0.035, 0.05). A rounded toe box, the vamp rising over the instep and
    # the heel counter and quarters closing round the ankle, where the
    # trouser cuff comes down over them.
    b = Builder()
    # upper lofted from overlapping sections: (x, top height, half-width)
    upper = [(-0.128, -0.022, 0.030), (-0.105, -0.008, 0.043), (-0.075, 0.008, 0.050),
             (-0.04, 0.022, 0.052), (-0.01, 0.038, 0.050), (0.02, 0.058, 0.048),
             (0.045, 0.072, 0.047), (0.07, 0.07, 0.046), (0.095, 0.058, 0.045),
             (0.115, 0.045, 0.042), (0.128, 0.028, 0.036)]
    for i in range(len(upper) - 1):
        for k in range(6):
            f = k / 6
            x, top, w = [upper[i][j] * (1 - f) + upper[i + 1][j] * f for j in range(3)]
            b.sphere((x, (top - 0.05) / 2, 0), 1.0, scale=(0.018, (top + 0.05) / 2, w))
    b.sphere((upper[-1][0], (upper[-1][1] - 0.05) / 2, 0), 1.0, scale=(0.018, (upper[-1][1] + 0.05) / 2, upper[-1][2]))
    b.box((0.0, -0.044, 0), (0.25, 0.012, 0.104))                         # welt and sole
    for x in (-0.125, 0.125):
        b.cylinder((x, -0.05, 0), (x, -0.038, 0), 0.052 if x > 0 else 0.046)
    p = process(b.obj('shoe'), 0.004, smooth=0.8, smooth_iter=10, target_tris=1100)
    res['shoe'] = export(p, OUT + 'man-shoe.json')
    return res

def build_horse(OUT):
    res = {}
    clear()
    def path(b, pts, radii, zs=0.7, n=6):
        for i in range(len(pts) - 1):
            for k in range(n + 1):
                t = k / n
                p = [pts[i][j] * (1 - t) + pts[i + 1][j] * t for j in range(3)]
                r = radii[i] * (1 - t) + radii[i + 1] * t
                b.sphere(p, r, scale=(1, 1, zs), seg=20)
    def polish(o, iterations):
        # Soften remeshing ripples left along the silhouettes of the
        # pricked ears and the individual locks after decimation.
        bm = bmesh.new()
        bm.from_mesh(o.data)
        for _ in range(iterations):
            bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=.38,
                                  use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bm.to_mesh(o.data)
        bm.free()
        return o

    # In the local frame of the inclined barrel, with the horse facing
    # left. The poll, eye, nose and croup follow the visible parts of 376.
    # The lattice hides much of the chest and the underside of the neck.
    b = Builder()
    b.sphere((-0.06, 0.0, 0), 1, scale=(0.57, 0.31, 0.238))
    b.sphere((0.21, 0.038, 0), 1, scale=(0.391, 0.236, 0.201))
    b.sphere((-0.427, 0.037, 0), 1, scale=(0.26, 0.309, 0.216))
    b.sphere((0.444, 0.062, 0), 1, scale=(0.287, 0.263, 0.247))
    b.sphere((-0.297, 0.233, 0), 1, scale=(0.242, 0.121, 0.171))
    for s in (-1, 1):
        # Broad scapula to elbow and croup to stifle. The animation
        # carries each side of these muscles with its own forearm or gaskin.
        b.sphere((-0.438, 0.01, s*.134), 1, scale=(.173,.277,.114),
                 rot=Matrix.Rotation(-.38,4,'Z'))
        b.sphere((.438, -.024, s*.117), 1, scale=(.204,.263,.137))
        path(b, [(-.548,-.029,s*.13),(-.455,-.238,s*.171)], [.139,.112], zs=.84)
        path(b, [(.453,.017,s*.117),(.29,-.247,s*.17)], [.166,.117], zs=.82)
    # Throat, arched crest, jowl, bridge of nose and lower lip.
    path(b, [(-.47,.147,0),(-.66,.316,0),(-.786,.471,0),(-.934,.556,0)],
         [.228,.181,.149,.105], zs=.76)
    path(b, [(-.44,.306,0),(-.607,.45,0),(-.734,.554,0),(-.858,.61,0),(-.964,.604,0)],
         [.083,.08,.078,.064,.047])
    path(b, [(-.959,.547,0),(-1.036,.471,0),(-1.122,.321,0),(-1.164,.222,0)],
         [.106,.099,.076,.072], zs=.79)
    b.sphere((-.953,.454,0), 1, scale=(.121,.126,.103))
    b.sphere((-1.159,.220,0), 1, scale=(.084,.073,.079))
    b.sphere((-1.128,.184,0), 1, scale=(.067,.049,.062))
    for s in (-1,1):
        # The ears have a broad concha tapering to a pricked tip.
        b.chain([(-.94+.032*s,.60,s*.05),(-.96+.041*s,.693,s*.073),
                 (-.981+.052*s,.737,s*.09),(-1.008+.056*s,.778,s*.097)],
                [.033,.037,.024,.011])
        b.sphere((-1.046,.496,s*.067),1,scale=(.051,.027,.023),
                 rot=Matrix.Rotation(-.48,4,'Z'))
        b.sphere((-1.176,.235,s*.06),1,scale=(.037,.036,.025))
    p = with_material(process(b.obj('horse'), .008, smooth=.93, smooth_iter=22, target_tris=13500), 0)
    # A continuous mane with swept, overlapping locks. The crest is
    # substantially covered by the lattice in the opening view.
    hair = Builder()
    crest = [(-.964,.607,0),(-.876,.643,0),(-.78,.61,0),(-.68,.542,0),
             (-.56,.447,0),(-.435,.354,0),(-.294,.316,0)]
    def crest_at(t):
        a = t * (len(crest)-1)
        i = min(int(a),len(crest)-2)
        return Vector(crest[i]).lerp(Vector(crest[i+1]),a-i)
    path(hair, crest, [.052,.063,.067,.066,.062,.056,.048], zs=.85, n=4)
    for i in range(16):
        t = i / 16
        base = crest_at(t)
        tip = crest_at(min(1,t+.116))
        wave = math.sin(2.36*i)
        length = .106 + .029*wave + .053*math.sin(t*math.pi)
        hair.chain([base, base+Vector((.035,.043,.047)),
                    tip+Vector((.021,.012,.091)), tip+Vector((.05,-length*.52,.125)),
                    tip+Vector((.068+.019*wave,-length,.128))],
                   [.041,.046,.039,.027,.005])
    for s in (-1,1):
        hair.chain([(-.956,.608,0),(-1.012,.627,s*.019),
                    (-1.074,.598,s*.031),(-1.104,.55,s*.035),
                    (-1.119,.506+s*.018,s*.043)], [.04,.042,.029,.019,.004])
    mane = with_material(process(hair.obj('mane'),.005,smooth=.85,smooth_iter=16,target_tris=4600),1)
    res['body'] = export_grouped(union_with(polish(p, 3), polish(mane, 4)), OUT + 'horse-body.json')
    # legs: each is one continuous limb hanging from the shoulder/hip pivot
    # (y = 0) through the knee or hock (the factory's bend pivot, y = -0.43),
    # cannon, fetlock and sloping pastern to the hoof, whose sole lies at
    # y = -0.86 with the toe forward (-x). The hoof is joined on exactly and
    # carries the second material. The factory bends each leg at the knee and fetlock.
    def hoof():
        hb = Builder(); bm = hb.bm
        rings = [(-0.86, -0.073, 0.066, 0.052), (-0.775, -0.030, 0.042, 0.038)]
        vs = []
        for (y, cx, rx, rz) in rings:
            vs.append([bm.verts.new((cx + rx * math.cos(2 * math.pi * k / 32), y, rz * math.sin(2 * math.pi * k / 32))) for k in range(32)])
        for k in range(32):
            bm.faces.new((vs[0][k], vs[0][(k + 1) % 32], vs[1][(k + 1) % 32], vs[1][k]))
        bm.faces.new(list(reversed(vs[0]))); bm.faces.new(vs[1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        return with_material(hb.obj('hoof'), 1)
    def lower_leg(b, hind):
        # knee or hock, cannon, fetlock with its ergot, pastern
        path(b, [(0.0, -0.44, 0), (0.002, -0.58, 0), (0.004, -0.70, 0)], [0.042 if hind else 0.040, 0.037, 0.039], zs=0.78, n=8)
        b.sphere((0.008, -0.735, 0), 1, scale=(0.05, 0.046, 0.04))          # fetlock
        b.sphere((0.04, -0.75, 0), 0.016)                                   # ergot
        path(b, [(0.006, -0.745, 0), (-0.014, -0.765, 0), (-0.03, -0.782, 0)], [0.036, 0.034, 0.036], zs=0.9, n=6)
    # foreleg: forearm with its muscle to the front, flat knee
    b = Builder()
    path(b, [(0.0, 0.03, 0), (-0.008, -0.16, 0), (0.0, -0.33, 0), (0.0, -0.41, 0)], [0.085, 0.07, 0.05, 0.045], zs=0.78, n=8)
    b.sphere((-0.02, -0.12, 0), 1, scale=(0.08, 0.14, 0.064))               # forearm muscle
    b.sphere((0.0, -0.43, 0), 1, scale=(0.05, 0.055, 0.042))                # knee (carpus)
    lower_leg(b, False)
    p = with_material(process(b.obj('foreleg'), 0.007, smooth=0.6, smooth_iter=8, target_tris=3200), 0)
    res['fore'] = export_grouped(union_with(p, hoof()), OUT + 'horse-foreleg.json')
    # hind leg: gaskin with its muscle to the rear, hock with its point
    b = Builder()
    path(b, [(0.0, 0.03, 0), (0.02, -0.16, 0), (0.004, -0.33, 0), (0.0, -0.41, 0)], [0.092, 0.074, 0.052, 0.046], zs=0.78, n=8)
    b.sphere((0.03, -0.11, 0), 1, scale=(0.088, 0.14, 0.066))               # gaskin muscle
    b.sphere((0.0, -0.43, 0), 1, scale=(0.052, 0.058, 0.044))               # hock
    path(b, [(0.012, -0.30, 0), (0.042, -0.40, 0), (0.05, -0.425, 0)], [0.022, 0.024, 0.026], zs=0.8, n=6)   # tendon to the point of the hock
    lower_leg(b, True)
    p = with_material(process(b.obj('hindleg'), 0.007, smooth=0.6, smooth_iter=8, target_tris=3200), 0)
    res['hind'] = export_grouped(union_with(p, hoof()), OUT + 'horse-hindleg.json')
    # The tail streams behind the croup in the engraved S. Vary strand
    # length across the brush so there is no cut-off cylindrical tip.
    b = Builder()
    # The brush curls away from the moving treads. Sample a smooth
    # double bend along its length, with finer ends to the locks.
    for i in range(8):
        a = i*math.pi/4
        x,z = math.cos(a),math.sin(a)
        strand, widths = [], []
        for j in range(22):
            t = j / 21
            spread = math.sin(math.pi * t)
            width = .032*spread + .029*t
            strand.append((.457*t + .047*math.sin(3.38*math.pi*t) + width*x,
                           -.578*t + .045*math.sin(math.pi*1.9*t) + t**4*(.048*x+.023*z),
                           (.019*spread+.031*t)*z))
            widths.append(.041+.004*spread-.036*t**2)
        b.chain(strand, widths, seg=12)
    p = process(b.obj('tail'), .005, smooth=.82, smooth_iter=13, target_tris=2750)
    res['tail'] = export(polish(p, 3), OUT + 'horse-tail.json')
    return res

def build_all(out):
    out = out.rstrip('/') + '/'
    report = {'hand': build_hand(out)}
    report['walker'] = build_walker(out)
    report['horse'] = build_horse(out)
    return report

if __name__ == '__main__' and '--' in sys.argv:
    print(build_all(sys.argv[sys.argv.index('--') + 1]))
elif 'FIGURE_OUT' in globals():
    result = {'parts': str(build_all(FIGURE_OUT))}
