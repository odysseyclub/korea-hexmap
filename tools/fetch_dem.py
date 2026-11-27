# AWS terrain tiles (terrarium) z8 covering South Korea -> raw/dem/*.png
import math, os, urllib.request
Z=8
def tx(lon): return int((lon+180)/360*2**Z)
def ty(lat):
    r=math.radians(lat); return int((1-math.asinh(math.tan(r))/math.pi)/2*2**Z)
os.makedirs('raw/dem',exist_ok=True)
for x in range(tx(124.5),tx(131.9)+1):
    for y in range(ty(38.7),ty(33.0)+1):
        p=f'raw/dem/{x}_{y}.png'
        if not os.path.exists(p):
            urllib.request.urlretrieve(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png',p)
print(len(os.listdir('raw/dem')))
