"""raw/ -> data/*.json. Run: uv run --with shapely,pyproj,numpy,pillow python tools/build.py"""
import csv, glob, json, math, re, collections
import numpy as np
from PIL import Image
from pyproj import Transformer
from shapely.geometry import shape, Point
from shapely.ops import transform, unary_union
import shapely

W = 10.0                       # hex: center-to-center distance, km
H = W * math.sqrt(3) / 2       # row spacing (pointy-top)
T = Transformer.from_crs(4326, 5179, always_xy=True)
tk = lambda x, y: (x / 1000, y / 1000)
log = []
LBL = {'11':'서울','21':'부산','22':'대구','23':'인천','24':'광주','25':'대전','26':'울산','29':'세종','31':'경기','32':'강원','33':'충북','34':'충남','35':'전북','36':'전남','37':'경북','38':'경남','39':'제주'}

# ---- 1. boundaries (2018 KOSTAT via southkorea-maps), projected to EPSG:5179 km
feats = json.load(open('raw/skorea-municipalities-2018-geo.json'))['features']
PROV = {'11':'서울특별시','21':'부산광역시','22':'대구광역시','23':'인천광역시','24':'전남광주통합특별시','25':'대전광역시','26':'울산광역시','29':'세종특별자치시','31':'경기도','32':'강원','33':'충청북도','34':'충청남도','35':'전북','36':'전남광주통합특별시','37':'경상북도','38':'경상남도','39':'제주특별자치도'}
sg = []
for f in feats:
    code = f['properties']['code']
    if code == '37430':        # 울릉군(독도 포함): 본토에서 130km, 지도 폭을 늘려서 제외
        log.append('울릉군 제외(지도 폭)'); continue
    g = shape(f['geometry'])
    g = transform(lambda x, y, z=None: tk(*T.transform(x, y)), g).simplify(0.2)
    sg.append(dict(code=code, name=f['properties']['name'], prov=PROV[code[:2]], geom=g))
print('sigungu', len(sg))

# ---- 2. population (MOIS, cp949)
def num(s): return float(s.replace(',', '').strip() or 0)
def rd(pat): return list(csv.reader(open(glob.glob(pat)[0], encoding='cp949')))
pop, age = {}, {}
M = {'강원특별자치도':'강원','전북특별자치도':'전북','전라북도':'전북'}
def key(label):
    m = re.match(r'(\S+)\s+(.*?)\s*\((\d+)\)', label)
    if not m: return None
    p, n = m.group(1), m.group(2).replace(' ', '')
    return (M.get(p, p), n)
for r in rd('raw/202607*세대*')[1:]:
    k = key(r[0]); 
    if k and k[1]: pop[k] = num(r[1])
hdr = rd('raw/202607*연령별*')
for r in hdr[1:]:
    k = key(r[0])
    if k and k[1]: age[k] = (num(r[5]), sum(num(x) for x in r[9:14]))   # 20대, 60세+ (cols 5=20~29, 9..12=60~69..100+)
assert '20~29' in hdr[0][5] and '60~69' in hdr[0][9] and '100' in hdr[0][13], hdr[0][3:13]
# 2026-07 인천 개편(제물포·영종·서해·검단): 2018 경계와 1:1이 안 맞아 묶어서 면적비례 배분
GROUPS = [(['중구','동구'], ['제물포구','영종구']), (['서구'], ['서해구','검단구'])]
miss = []
for s in sg:
    k = (s['prov'], s['name'])
    if s['name'] == '군위군': k = ('대구광역시', '군위군')   # 2023 편입, 2018 경계는 경북
    if (s['prov'], s['name']) == ('인천광역시', '남구'): k = ('인천광역시', '미추홀구')
    if s['prov'] == '세종특별자치시': k = ('세종특별자치시', '')
    p = pop.get(k) if k[1] else pop.get(('세종특별자치시', ''), None)
    if k[0] == '세종특별자치시':
        r = [x for x in rd('raw/202607*세대*') if x[0].startswith('세종')][0]; p = num(r[1])
        a = [x for x in hdr if x[0].startswith('세종')][0]; age[k] = (num(a[5]), sum(num(x) for x in a[9:14]))
    s['pop'], s['y20'], s['o60'] = p, *(age.get(k, (None, None)))
    if p is None: miss.append(k)

# ---- 3. 1km sample grid -> sigungu, elevation, hex
xs0 = min(s['geom'].bounds[0] for s in sg); xs1 = max(s['geom'].bounds[2] for s in sg)
ys0 = min(s['geom'].bounds[1] for s in sg); ys1 = max(s['geom'].bounds[3] for s in sg)
gx, gy = np.meshgrid(np.arange(xs0, xs1, 1.0) + .5, np.arange(ys0, ys1, 1.0) + .5)
gx, gy = gx.ravel(), gy.ravel()
sid = np.full(len(gx), -1)
for i, s in enumerate(sg):
    b = s['geom'].bounds
    m = (gx >= b[0]) & (gx <= b[2]) & (gy >= b[1]) & (gy <= b[3]) & (sid < 0)
    idx = np.where(m)[0]
    sid[idx[shapely.contains_xy(s['geom'], gx[idx], gy[idx])]] = i
print('grid', len(gx), 'land', (sid >= 0).sum())
# DEM mosaic (terrarium z8)
Z = 8; tiles = {}
for p in glob.glob('raw/dem/*.png'):
    a, b = map(int, p.split('/')[-1][:-4].split('_')); tiles[(a, b)] = np.asarray(Image.open(p).convert('RGB')).astype(float)
x0 = min(a for a, b in tiles); y0 = min(b for a, b in tiles)
mos = np.full(((max(b for a, b in tiles) - y0 + 1) * 256, (max(a for a, b in tiles) - x0 + 1) * 256), np.nan)
for (a, b), t in tiles.items(): mos[(b-y0)*256:(b-y0+1)*256, (a-x0)*256:(a-x0+1)*256] = t[..., 0]*256 + t[..., 1] + t[..., 2]/256 - 32768
inv = Transformer.from_crs(5179, 4326, always_xy=True)
lon, lat = inv.transform(gx * 1000, gy * 1000)
px = ((lon + 180) / 360 * 2**Z - x0) * 256
py = ((1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * 2**Z - y0) * 256
elev = mos[np.clip(py.astype(int), 0, mos.shape[0]-1), np.clip(px.astype(int), 0, mos.shape[1]-1)]
def hexof(x, y):               # nearest pointy-top hex center (row-offset coords)
    r0 = np.round(y / H).astype(int); best = None
    for dr in (-1, 0, 1):
        r = r0 + dr; c = np.round((x - (r % 2) * W / 2) / W).astype(int)
        d = (c * W + (r % 2) * W / 2 - x) ** 2 + (r * H - y) ** 2
        if best is None: best = [d, c, r]
        else:
            m = d < best[0]; best[0] = np.where(m, d, best[0]); best[1] = np.where(m, c, best[1]); best[2] = np.where(m, r, best[2])
    return best[1], best[2]
hc, hr = hexof(gx, gy)

sgn = np.bincount(sid[sid >= 0], minlength=len(sg))
for mem, new in GROUPS:
    ids = [i for i, s in enumerate(sg) if s['prov'] == '인천광역시' and s['name'] in mem]
    tp = sum(pop[('인천광역시', n)] for n in new); ty = sum(age[('인천광역시', n)][0] for n in new); to = sum(age[('인천광역시', n)][1] for n in new)
    la = sum(sgn[i] for i in ids)
    for i in ids: sg[i]['pop'], sg[i]['y20'], sg[i]['o60'] = tp*sgn[i]/la, ty*sgn[i]/la, to*sgn[i]/la
miss = [(s['prov'], s['name']) for s in sg if s['pop'] is None]
log.append(f'인구 미매칭 {len(miss)}: {miss}')
print('pop miss after groups', miss)
# ---- 4. OSM points
def pts(f):
    out = []
    for e in json.load(open(f'raw/{f}.json'))['elements']:
        c = e if 'lat' in e else e.get('center')
        if c: x, y = T.transform(c['lon'], c['lat']); out.append((x/1000, y/1000, e['tags']))
    return out
def sg_of(x, y):
    p = Point(x, y)
    for i, s in enumerate(sg):
        if s['geom'].contains(p): return i
    return -1
univ = {}
for x, y, t in pts('univ'):
    n = t.get('name', '')
    m = re.match(r'(.*?대학교|.*?대학|.*?과학기술원|.*?(?:KAIST|POSTECH|UNIST|DGIST|GIST))', n)
    if not m: continue
    root = m.group(1).replace(' ', '')
    univ.setdefault(root, (x, y))
stn = {}
for x, y, t in pts('stn'):
    n = t.get('name');  
    if n: stn.setdefault((n, round(x/2), round(y/2)), (x, y, n))
def mw(s):
    m = re.match(r'\s*([\d.,]+)\s*(GW|MW|kW|W)?', s or '', re.I)
    if not m: return None
    try: v = float(m.group(1).replace(',', ''))
    except ValueError: return None
    return v * {'gw':1000,'mw':1,'kw':.001,'w':1e-6}.get((m.group(2) or 'mw').lower(), 1)
THERM = ('coal', 'gas', 'oil', 'diesel', 'nuclear')
pw = []
for x, y, t in pts('pow'):
    src = t.get('plant:source', ''); v = mw(t.get('plant:output:electricity'))
    pw.append((x, y, v, any(k in src for k in THERM), t.get('name')))
print('univ', len(univ), 'stn', len(stn), 'power', len(pw), 'power w/ MW', sum(1 for p in pw if p[2] is not None))

# ---- 5. aggregate to hexes
Hx = collections.defaultdict(lambda: dict(n=0, land=0, pop=0., y20=0., o60=0., el=[], univ=[], stn=[], pw=0, mw=0., mwt=0., sgc=collections.Counter(), pwn=[]))
for i in range(len(gx)):
    h = Hx[(hc[i], hr[i])]; h['n'] += 1
    if sid[i] >= 0:
        s = sg[sid[i]]; h['land'] += 1; h['el'].append(max(elev[i], 0)); h['sgc'][sid[i]] += 1
        if s['pop'] is not None:
            f = 1 / sgn[sid[i]]; h['pop'] += s['pop'] * f; h['y20'] += s['y20'] * f; h['o60'] += s['o60'] * f
def hx_of(x, y): a, b = hexof(np.array([x]), np.array([y])); return Hx[(int(a[0]), int(b[0]))]
for n, (x, y) in univ.items(): hx_of(x, y)['univ'].append(n)
for x, y, n in stn.values(): hx_of(x, y)['stn'].append(n)
for x, y, v, th, n in pw:
    h = hx_of(x, y); h['pw'] += 1
    if v: h['mw'] += v; h['mwt'] += v if th else 0
    if v and v >= 100 and n: h['pwn'].append((v, n))
hexes = []
for (c, r), h in sorted(Hx.items(), key=lambda kv: (kv[0][1], kv[0][0])):
    if h['land'] < 0.2 * 100: continue          # 육지 20% 미만 칸은 바다로 간주
    top = h['sgc'].most_common(1)[0][0]
    hexes.append(dict(c=int(c), r=int(r), x=round(c*W + (r % 2)*W/2, 2), y=round(r*H, 2), sg=sg[top]['name'], sp=LBL[sg[top]['code'][:2]],
        land=h['land'], pop=round(h['pop']), dens=round(h['pop']/h['land']), y20=round(100*h['y20']/h['pop'], 1) if h['pop'] else None,
        o60=round(100*h['o60']/h['pop'], 1) if h['pop'] else None, elm=round(float(np.mean(h['el']))), elx=round(float(np.max(h['el']))),
        univ=len(h['univ']), univn=sorted(h['univ'])[:10], stn=len(h['stn']), stnn=sorted(h['stn'])[:6], pw=h['pw'], mw=round(h['mw']), mwt=round(h['mwt']),
        pwn=[n for v, n in sorted(h['pwn'], reverse=True)[:3]]))
print('hexes', len(hexes))
# dropped-hex points (coast) are lost: log
lost = sum(len(h['univ']) for k, h in Hx.items() if h['land'] < 20)
log.append(f'육지 20% 미만 칸에 걸린 대학 {lost}곳은 집계에서 빠짐(해안·섬)')
json.dump(dict(W=W, H=round(H, 3), hexes=hexes), open('data/hexes.json', 'w'), ensure_ascii=False, separators=(',', ':'))

# ---- 6. sigungu table (explorer) + province outlines
rows = []
_ = {'11':'서울','21':'부산','22':'대구','23':'인천','24':'광주','25':'대전','26':'울산','29':'세종','31':'경기','32':'강원','33':'충북','34':'충남','35':'전북','36':'전남','37':'경북','38':'경남','39':'제주'}
SG = collections.defaultdict(lambda: dict(univ=0, stn=0, mw=0.))
for n, (x, y) in univ.items(): i = sg_of(x, y); SG[i]['univ'] += i >= 0
for x, y, n in stn.values(): i = sg_of(x, y); SG[i]['stn'] += i >= 0
for x, y, v, th, n in pw:
    i = sg_of(x, y)
    if i >= 0 and v: SG[i]['mw'] += v
for i, s in enumerate(sg):
    land = int(sgn[i]); m = sid == i
    c = s['geom'].representative_point()
    rows.append({'이름': s['name'], '광역': LBL[s['code'][:2]], '면적km2': land,
        '인구': s['pop'], '밀도': round(s['pop']/land) if s['pop'] and land else None, '20대비율': round(100*s['y20']/s['pop'], 1) if s['pop'] else None,
        '60세이상비율': round(100*s['o60']/s['pop'], 1) if s['pop'] else None, '평균고도m': round(float(np.mean(np.maximum(elev[m], 0)))) if land else None,
        '대학수': SG[i]['univ'], '역수': SG[i]['stn'], '발전MW': round(SG[i]['mw']), 'x': round(c.x, 1), 'y': round(c.y, 1)})
byp = collections.defaultdict(list)
for s in sg: byp[s['code'][:2]].append(s['geom'])
outl = {k: unary_union(v).simplify(1.0) for k, v in byp.items()}
def path(g):
    out = []
    for p in (g.geoms if hasattr(g, 'geoms') else [g]):
        if p.area < 40: continue   # 작은 섬 윤곽 생략(소음)
        out.append('M' + 'L'.join(f'{x:.1f},{-y:.1f}' for x, y in p.exterior.coords) + 'Z')
    return ''.join(out)
json.dump(dict(rows=rows, outline={k: path(g) for k, g in outl.items()}), open('data/sigungu.json', 'w'), ensure_ascii=False, separators=(',', ':'))
open('raw/build.log', 'w').write('\n'.join(log))
print('\n'.join(log))
