"""Makes the files in src/models/ for "Upscale image". Only needed to change the models.

    uv venv && uv pip install torch onnx onnxruntime onnxslim onnxconverter-common numpy
    python scripts/upscale-model.py folder-with-the-two-pth-files

Both networks are Real-ESRGAN by Xintao Wang and others, https://github.com/xinntao/Real-ESRGAN, BSD 3-Clause license:
realesr-general-x4v3.pth (small and fast) and RealESRGAN_x4plus.pth (14 times as large, finer detail), from its release page.

What it does, and why:
1. Writes both networks as graphs that take a picture of any size and give back one that is 4 times as wide and high.
2. Enlarging by repeating pixels becomes "repeat the channels, then rearrange them". The result is the same, and it works with 16-bit numbers.
3. Adds a last step that keeps the colors of the original: the networks like to make dark tones darker. It compares the result, made
   small again, with the original, and takes out the difference, smoothed over about 13 pixels so that JPG blocks do not come back.
4. The small network draws light and dark rims around hard edges, which shows in logos and drawings. So 60% of what goes beyond the colors
   found within 2 pixels of the original is taken back. With all of it, thin letters look uneven. The large network does not need this.
5. Stores the weights with 8 bits instead of 32, in groups of 64 with their own range: 1.3 and 17.7 MB. The difference cannot be seen (45 dB or better).
6. Writes one graph with 16-bit numbers for graphics cards and one with 32-bit numbers for processors, see src/lib/workers/weights.ts.
"""
import os, sys, tempfile, warnings
import numpy as np, onnx, onnxslim, onnxruntime as ort, torch
from onnx import helper, numpy_helper as nh, TensorProto as T
from onnxconverter_common import float16
from torch import nn
from torch.nn import functional as F

warnings.filterwarnings('ignore')
GROUP, SMALL = 64, 2048
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'models')


def repeat(x, k):
    """Every pixel becomes k by k pixels."""
    return F.pixel_shuffle(x.repeat_interleave(k * k, 1), k)


class Small(nn.Module):
    def __init__(self):
        super().__init__()
        parts = [nn.Conv2d(3, 64, 3, 1, 1), nn.PReLU(64)]
        for _ in range(32): parts += [nn.Conv2d(64, 64, 3, 1, 1), nn.PReLU(64)]
        self.body = nn.ModuleList([*parts, nn.Conv2d(64, 48, 3, 1, 1)])

    def forward(self, x):
        y = x
        for part in self.body: y = part(y)
        return F.pixel_shuffle(y + x.repeat_interleave(16, 1), 4)


class Dense(nn.Module):
    def __init__(self):
        super().__init__()
        for i in range(5): setattr(self, f'conv{i + 1}', nn.Conv2d(64 + i * 32, 32 if i < 4 else 64, 3, 1, 1))

    def forward(self, x):
        seen = [x]
        for i in range(4): seen.append(F.leaky_relu(getattr(self, f'conv{i + 1}')(torch.cat(seen, 1)), 0.2))
        return self.conv5(torch.cat(seen, 1)) * 0.2 + x


class Block(nn.Module):
    def __init__(self):
        super().__init__()
        self.rdb1, self.rdb2, self.rdb3 = Dense(), Dense(), Dense()

    def forward(self, x): return self.rdb3(self.rdb2(self.rdb1(x))) * 0.2 + x


class Large(nn.Module):
    def __init__(self):
        super().__init__()
        self.conv_first, self.conv_last = nn.Conv2d(3, 64, 3, 1, 1), nn.Conv2d(64, 3, 3, 1, 1)
        self.body = nn.Sequential(*[Block() for _ in range(23)])
        for name in ('conv_body', 'conv_up1', 'conv_up2', 'conv_hr'): setattr(self, name, nn.Conv2d(64, 64, 3, 1, 1))

    def forward(self, x):
        y = self.conv_first(x)
        y = y + self.conv_body(self.body(y))
        y = F.leaky_relu(self.conv_up1(repeat(y, 2)), 0.2)
        y = F.leaky_relu(self.conv_up2(repeat(y, 2)), 0.2)
        return self.conv_last(F.leaky_relu(self.conv_hr(y), 0.2))


def enlarge(a): return F.interpolate(a, scale_factor=4.0, mode='bilinear', align_corners=False)


class TrueColors(nn.Module):
    """Takes and gives numbers from 0 to 255, so that nothing is left to do but round them."""
    def __init__(self, net, calm):
        super().__init__()
        self.net, self.calm = net, calm

    def forward(self, x):
        x = x / 255
        y = self.net(x)
        if self.calm:
            low, high = enlarge(-F.max_pool2d(-x, 5, 1, 2)), enlarge(F.max_pool2d(x, 5, 1, 2))
            def settle(y): return y + (torch.minimum(torch.maximum(y, low), high) - y) * self.calm
            y = settle(y)
        off = x - F.avg_pool2d(y, 4)
        for _ in range(2): off = F.avg_pool2d(off, 7, 1, 3, count_include_pad=False)
        y = y + enlarge(off)
        if self.calm: y = settle(y)
        return y.clamp(0, 1) * 255


def pack(a):
    """Groups of 64 numbers: lowest and highest as 16-bit numbers, then one byte each."""
    g = np.pad(a.reshape(-1).astype(np.float32), (0, -a.size % GROUP), mode='edge').reshape(-1, GROUP)
    lo, hi = g.min(1).astype(np.float16), g.max(1).astype(np.float16)
    l, h = lo.astype(np.float32)[:, None], hi.astype(np.float32)[:, None]
    q = np.clip(np.round((g - l) / np.where(h > l, (h - l) / 255, 1)), 0, 255).astype(np.uint8)
    return np.concatenate([np.stack([lo, hi], 1).view(np.uint8).reshape(-1, 4), q], 1).tobytes()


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


for name, net, calm, file in (('upscale-fast', Small(), 0.6, 'realesr-general-x4v3.pth'), ('upscale-fine', Large(), 0, 'RealESRGAN_x4plus.pth')):
    saved = torch.load(os.path.join(sys.argv[1], file), map_location='cpu', weights_only=True)
    net.load_state_dict(saved.get('params_ema', saved.get('params', saved)))
    with tempfile.TemporaryDirectory() as tmp:
        torch.onnx.export(TrueColors(net, calm).eval(), (torch.rand(1, 3, 64, 64),), f'{tmp}/a.onnx', opset_version=17, input_names=['x'], output_names=['y'],
                          dynamic_axes={'x': {2: 'h', 3: 'w'}, 'y': {2: 'H', 3: 'W'}}, dynamo=False)
        m = onnxslim.slim(onnx.load(f'{tmp}/a.onnx'))
    places, parts, at = {}, [], 0
    for t in m.graph.initializer:
        a = nh.to_array(t)
        if t.data_type != T.FLOAT or a.size < SMALL: continue
        places[t.name] = at
        parts.append(pack(a))
        at += len(parts[-1]) // (GROUP + 4) * GROUP
    del m.graph.value_info[:]
    half = float16.convert_float_to_float16(m, keep_io_types=True)
    for bits, x in ((32, m), (16, half)):
        c = onnx.ModelProto(); c.CopyFrom(x)
        outside(c, places, bits // 8)
        del c.graph.value_info[:]
        open(f'{OUT}/{name}-{bits}.onnx', 'wb').write(c.SerializeToString())
    open(f'{OUT}/{name}.weights', 'wb').write(b''.join(parts))
    print(name, len(m.graph.node), 'steps, graph', round(os.path.getsize(f'{OUT}/{name}-32.onnx') / 1e3), 'KB, weights', round(sum(map(len, parts)) / 1e6, 2), 'MB for', at, 'numbers')
    if len(sys.argv) > 2: onnx.save(m, f'{sys.argv[2]}/{name}-32.onnx'); onnx.save(half, f'{sys.argv[2]}/{name}-16.onnx')
