"""Subset the self-hosted fonts to the characters the page uses (python3 scripts/subset-fonts.py).

Source: the @fontsource-variable latin files in node_modules. Output: src/fonts/*.woff2, which
src/fonts.css embeds. Kept: printable ASCII, Latin-1 (U+00A0-00FF) and the punctuation, arrows
and math signs found in src/ (the list below; re-run after adding a new symbol to the page).
The weight axis is kept but limited to 400-800 (the weights the CSS uses), and every OpenType
feature (tabular and lining figures included) is kept.
"""
import pathlib
import subprocess
import sys
import types

# WOFF2 needs Brotli. Without the Python module, use the one built into Node (which the
# project needs anyway) through a tiny stand-in with the same three names fontTools uses.
try:
    import brotli  # noqa: F401
except ImportError:
    def _node(op, data, mode=None):
        params = '' if mode is None else ',{params:{[z.constants.BROTLI_PARAM_MODE]:%d,[z.constants.BROTLI_PARAM_QUALITY]:11}}' % mode
        js = "const z=require('zlib');const c=[];process.stdin.on('data',d=>c.push(d)).on('end',()=>process.stdout.write(z.%s(Buffer.concat(c)%s)))" % (op, params)
        return subprocess.run(['node', '-e', js], input=data, capture_output=True, check=True).stdout

    shim = types.ModuleType('brotli')
    shim.MODE_GENERIC, shim.MODE_TEXT, shim.MODE_FONT = 0, 1, 2
    shim.decompress = lambda data: _node('brotliDecompressSync', data)
    shim.compress = lambda data, mode=0, **_: _node('brotliCompressSync', data, mode)
    sys.modules['brotli'] = shim

from fontTools import subset
from fontTools.varLib import instancer

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = {
    'fraunces-normal.woff2': 'node_modules/@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2',
    'fraunces-italic.woff2': 'node_modules/@fontsource-variable/fraunces/files/fraunces-latin-wght-italic.woff2',
    'inter-normal.woff2': 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
}
UNICODES = 'U+0020-007E,U+00A0-00FF,U+2009,U+200A,U+2013,U+2014,U+2018,U+2019,U+201C,U+201D,U+2026,U+2190-2193,U+2212,U+2248,U+2264,U+2265'

for out, src in SRC.items():
    opts = subset.Options()
    opts.flavor = 'woff2'
    opts.layout_features = ['*']
    opts.name_IDs = ['*']
    opts.notdef_outline = True
    font = subset.load_font(str(ROOT / src), opts)
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=subset.parse_unicodes(UNICODES))
    sub.subset(font)
    font = instancer.instantiateVariableFont(font, {'wght': (400, 800)})
    dest = ROOT / 'src' / 'fonts' / out
    subset.save_font(font, str(dest), opts)
    print(f'{out}: {(ROOT / src).stat().st_size:,} -> {dest.stat().st_size:,} bytes')
