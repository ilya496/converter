"""Makes the files in src/models/ for "Remove background". Only needed to change the model.

    uv venv && uv pip install onnx onnxruntime onnxslim onnxconverter-common numpy
    python scripts/cutout-model.py model.onnx

model.onnx is https://huggingface.co/studioludens/birefnet-lite-512 (onnx/model.onnx), an export of
BiRefNet lite by Peng Zheng and others, https://github.com/ZhengPeng7/BiRefNet, MIT license.

What it does, and why:
1. Simplifies the graph. Most of its 17,000 steps only calculate shapes that never change.
2. Replaces each hand-made "deformable convolution" by one GridSample. The result is the same, and it is 12 times as fast on a graphics card.
   The sampled points then go through a plain matrix product. The export laid them out as a large picture first, which is 8% slower.
3. Stores the weights with 6 bits instead of 32, in groups of 64 with their own range: 38 MB instead of 190. About 1 in 1,500 pixels comes out different.
4. Writes one graph with 16-bit numbers for graphics cards and one with 32-bit numbers for processors. Both use the same weights, see src/lib/workers/weights.ts.
"""
import collections, hashlib, os, sys
import numpy as np, onnx, onnxslim, onnxruntime as ort
from onnx import helper, numpy_helper as nh, TensorProto as T
from onnxconverter_common import float16

GROUP, BITS, SMALL = 64, 6, 2048
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'models')


def dedupe(m):
    seen, swap, keep = {}, {}, []
    for t in m.graph.initializer:
        k = (t.data_type, tuple(t.dims), hashlib.sha1(nh.to_array(t).tobytes()).digest())
        if k in seen: swap[t.name] = seen[k]
        else: seen[k] = t.name; keep.append(t)
    for n in m.graph.node:
        for i, x in enumerate(n.input): n.input[i] = swap.get(x, x)
    del m.graph.initializer[:]
    m.graph.initializer.extend(keep)


def prune(m, nodes):
    """Leaves out everything whose result nobody uses."""
    while True:
        need = {i for n in nodes for i in n.input} | {o.name for o in m.graph.output}
        kept = [n for n in nodes if any(o in need for o in n.output)]
        if len(kept) == len(nodes): break
        nodes = kept
    del m.graph.node[:]
    m.graph.node.extend(nodes)
    used = {i for n in nodes for i in n.input}
    keep = [t for t in m.graph.initializer if t.name in used]
    del m.graph.initializer[:]
    m.graph.initializer.extend(keep)


def grid_sample(m):
    g = m.graph
    shape = {v.name: [d.dim_value for d in v.type.tensor_type.shape.dim] for v in g.value_info}
    made = {o: n for n in g.node for o in n.output}
    scopes = collections.defaultdict(list)
    for n in g.node: scopes[n.name.rsplit('/', 1)[0]].append(n)
    new, gone = collections.defaultdict(list), set()
    for s, ns in scopes.items():
        if sum(n.op_type == 'GatherND' for n in ns) != 4: continue
        x = made[f'{s}/offset_conv/Conv_output_0'].input[0]
        floor = next(n for n in ns if n.op_type == 'Floor')
        out = next(n for n in ns if n.op_type == 'Sum').output[0]
        places = floor.input[0]  # [1, 1, points, y and x, height, width], in pixels of the padded input
        (_, _, k, _, h, w), (_, _, ih, iw) = shape[places], shape[x]
        padded = shape[next(n for n in ns if n.op_type == 'GatherND').input[0]]
        ph, pw = (padded[2] - ih) // 2, (padded[3] - iw) // 2
        sy, sx = 2 / (ih - 1), 2 / (iw - 1)

        def const(name, a):
            g.initializer.append(nh.from_array(a, f'{s}/{name}'))
            return f'{s}/{name}'
        def add(op, inputs, output, **attrs): new[floor.name].append(helper.make_node(op, inputs, [output], name=f'{s}/gs_{len(new[floor.name])}', **attrs))
        add('Reshape', [places, const('s1', np.array([k, 2, h * w]))], f'{s}/g1')
        add('Transpose', [f'{s}/g1'], f'{s}/g2', perm=[0, 2, 1])
        add('Reshape', [f'{s}/g2', const('s2', np.array([1, k * h, w, 2]))], f'{s}/g3')
        add('MatMul', [f'{s}/g3', const('m', np.array([[0, sy], [sx, 0]], np.float32))], f'{s}/g4')
        add('Add', [f'{s}/g4', const('o', np.array([-pw * sx - 1, -ph * sy - 1], np.float32))], f'{s}/g5')
        add('GridSample', [x, f'{s}/g5'], f'{s}/g6', align_corners=1, mode='bilinear', padding_mode='zeros')
        add('Reshape', [f'{s}/g6', const('s3', np.array(shape[out]))], out)
        gone.add(out)
    assert len(gone) == 20, len(gone)
    nodes = []
    for n in g.node:
        nodes += new.get(n.name, [])
        if not (n.op_type == 'Sum' and n.output[0] in gone): nodes.append(n)
    prune(m, nodes)


def flatten(m):
    """A k x k window that moves in steps of k over laid-out points is a 1 x 1 convolution over 64 * k * k channels."""
    g = m.graph
    made = {o: n for n in g.node for o in n.output}
    init = {t.name: t for t in g.initializer}
    uses = collections.Counter(i for n in g.node for i in n.input)
    new, gone = {}, set()
    for n in g.node:
        if n.op_type != 'Conv': continue
        a = {x.name: list(x.ints) for x in n.attribute}
        k = a.get('kernel_shape', [1])
        if k[0] < 3 or a.get('strides') != k: continue
        chain, x = [], n.input[0]
        for op in ('Reshape', 'Transpose', 'Reshape'):
            before = made.get(x)
            if before is None or before.op_type != op: break
            chain.append(before)
            x = before.input[0]
        if len(chain) < 3: continue
        w = init[n.input[1]]
        assert uses[w.name] == 1
        channels = w.dims[1] * k[0] * k[1]
        size = nh.to_array(init[chain[-1].input[1]])[-2:]
        w.CopyFrom(nh.from_array(nh.to_array(w).reshape(-1, channels, 1, 1), w.name))
        g.initializer.append(nh.from_array(np.array([1, channels, *size]), f'{n.name}/flat'))
        new[n.name] = [helper.make_node('Reshape', [x, f'{n.name}/flat'], [f'{n.name}/points'], name=f'{n.name}/reshape'),
                       helper.make_node('Conv', [f'{n.name}/points', *n.input[1:]], list(n.output), name=n.name, kernel_shape=[1, 1])]
        gone |= {c.name for c in chain}
    assert len(new) == 10, len(new)
    prune(m, [y for n in g.node if n.name not in gone for y in new.get(n.name, [n])])


def fold(m):
    """Works out everything that does not depend on the picture, such as the masks for shifted windows."""
    fixed = {t.name for t in m.graph.initializer}
    todo = []
    for n in m.graph.node:
        if all(i in fixed or not i for i in n.input): fixed.update(n.output); todo.append(n)
    wanted = {i for n in m.graph.node if n not in todo for i in n.input} & {o for n in todo for o in n.output}
    if not wanted: return
    part = helper.make_model(helper.make_graph(todo, 'fixed', [], [helper.make_empty_tensor_value_info(w) for w in wanted], [t for t in m.graph.initializer]), opset_imports=m.opset_import, ir_version=m.ir_version)
    values = ort.InferenceSession(part.SerializeToString(), providers=['CPUExecutionProvider']).run(list(wanted), {})
    m.graph.initializer.extend(nh.from_array(v, w) for w, v in zip(wanted, values))
    names = {n.name for n in todo}
    prune(m, [n for n in m.graph.node if n.name not in names])


def is_mask(a): return len(np.unique(a[:1] if a.ndim > 2 else a)) <= 2 and len(np.unique(a)) <= 2


def pack(a):
    """Groups of 64 numbers: lowest and highest as 16-bit numbers, then 48 bytes with 6 bits each."""
    g = np.pad(a.reshape(-1).astype(np.float32), (0, -a.size % GROUP), mode='edge').reshape(-1, GROUP)
    lo, hi = g.min(1).astype(np.float16), g.max(1).astype(np.float16)
    l, h = lo.astype(np.float32)[:, None], hi.astype(np.float32)[:, None]
    step = np.where(h > l, (h - l) / (2 ** BITS - 1), 1)
    q = np.clip(np.round((g - l) / step), 0, 2 ** BITS - 1).astype(np.uint32).reshape(-1, 4)
    q = q[:, 0] | q[:, 1] << 6 | q[:, 2] << 12 | q[:, 3] << 18
    bits = np.stack([q & 255, q >> 8 & 255, q >> 16 & 255], 1).astype(np.uint8).reshape(-1, 48)
    return np.concatenate([np.stack([lo, hi], 1).view(np.uint8).reshape(-1, 4), bits], 1).tobytes()


def outside(m, places, size):
    """Points the large weights to a second file, in which they take `size` bytes each."""
    for t in m.graph.initializer:
        if t.name not in places: continue
        n = int(np.prod(t.dims))
        t.ClearField('raw_data'); t.ClearField('float_data'); t.ClearField('int32_data')
        t.data_location = T.EXTERNAL
        del t.external_data[:]
        for k, v in (('location', 'weights'), ('offset', places[t.name] * size), ('length', n * size)):
            e = t.external_data.add(); e.key, e.value = k, str(v)


m = onnxslim.slim(onnx.load(sys.argv[1]), size_threshold=4096)
dedupe(m); grid_sample(m); flatten(m); fold(m); dedupe(m)
del m.graph.value_info[:]
m = onnx.shape_inference.infer_shapes(m)
onnx.checker.check_model(m)

places, parts, at = {}, [], 0
for t in m.graph.initializer:
    if t.data_type != T.FLOAT: continue
    a = nh.to_array(t)
    if a.size < SMALL or is_mask(a): continue
    places[t.name] = at
    parts.append(pack(a))
    at += len(parts[-1]) // 52 * GROUP
half = float16.convert_float_to_float16(m, keep_io_types=True, disable_shape_infer=False)
os.makedirs(OUT, exist_ok=True)
for name, x, size in (('birefnet-32', m, 4), ('birefnet-16', half, 2)):
    c = onnx.ModelProto(); c.CopyFrom(x)
    outside(c, places, size)
    del c.graph.value_info[:]
    open(f'{OUT}/{name}.onnx', 'wb').write(c.SerializeToString())
    print(name, len(c.graph.node), 'steps', round(os.path.getsize(f'{OUT}/{name}.onnx') / 1e6, 2), 'MB')
data = b''.join(parts)
cut = len(data) // 52 // 2 * 52
for i, d in enumerate((data[:cut], data[cut:])): open(f'{OUT}/birefnet-{i + 1}.weights', 'wb').write(d)
print('weights', round(len(data) / 1e6, 1), 'MB for', at, 'numbers')
if len(sys.argv) > 2: onnx.save(m, sys.argv[2] + '-32.onnx'); onnx.save(half, sys.argv[2] + '-16.onnx')
