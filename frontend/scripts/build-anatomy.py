"""Build the offline Écorché training atlas. Requires numpy, scipy and fast-simplification 0.2.0.
Pass the path to the original ecorche.glb identified in public/anatomy/NOTICE.txt.
"""
import hashlib
import json
import re
import struct
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter, maximum_filter
from atlas_surface import fit_surface

SOURCE = '9744d3dffced835961104447d23a781ad469588289ce322d84d000e0d498326c'
GROUPS = {
    'deltsFront': 'clavicular part of .*deltoid', 'deltsSide': 'acromial part of .*deltoid',
    'deltsRear': 'spinal part of .*deltoid', 'traps': 'trapezius',
    'pecs': 'pectoralis major', 'biceps': 'biceps brachii', 'triceps': 'triceps brachii',
    'forearms': 'carpi |brachioradialis|pronator|extensor digitorum$|flexor digitorum (superficialis|profundus)|supinator|flexor pollicis longus|abductor pollicis longus|extensor pollicis (brevis|longus)|palmaris longus|extensor digiti minimi',
    'abs': 'rectus abdominis', 'obliques': 'external oblique|internal oblique',
    'serratus': 'serratus anterior', 'lats': 'latissimus dorsi',
    'upperBack': 'infraspinatus|teres major|teres minor|rhomboid',
    'spinal': 'longissimus thoracis|spinalis thoracis|iliocostalis (lumborum|thoracis)',
    'glutes': 'gluteus maximus', 'gluteMed': 'gluteus medius',
    'adductors': 'adductor (longus|brevis|magnus)|gracilis|pectineus',
    'quads': 'rectus femoris|vastus', 'hamstrings': 'biceps femoris|semimembranosus|semitendinosus',
    'tibialis': 'tibialis anterior', 'calves': 'gastrocnemius|soleus',
}
REGIONS = ['head','neck','shoulder','arm','elbow','wrist','hand','chest','core','back',
           'pelvic','hip','thigh','knee','calf','ankle']


def regions(positions):
    x, y, z = positions.T
    x = abs(x)
    # Coarse region boundaries in centimetres, separate from the named muscle meshes.
    arm = (x > 17.5 + np.maximum(0, 131-y)*.26) & (y > 67) & (y < 142)
    choices = [y>158, (y>151)&(x<10), (y>137)&(x>15)&(y<154),
               arm&(y>122), arm&(y>115), arm&(y>97.5), arm&(y>91), arm,
               y<15, y<45, y<53, y<85, (y<104)&(x>9), y<103,
               (y>129)&(z>0), z<0]
    names = ['head','neck','shoulder','arm','elbow','arm','wrist','hand',
             'ankle','calf','knee','thigh','hip','pelvic','chest','back']
    return np.select(choices, [REGIONS.index(i) for i in names], REGIONS.index('core'))


def shape(p):
    # Bend at the shoulder only. An x-dependent offset through the forearm
    # stretches the two sides of the same bone by different amounts.
    def ease(t):
        u = np.clip(t, 0, 1)
        return u*u*(3-2*u)

    x,y,_ = p.T
    blend = ease((y-111)/16)
    arm = ease((abs(x)-16.5+3*blend)/(1+3*blend))
    angle = np.deg2rad(8)*arm*ease((y-69)/3)*ease((144-y)/12)
    u, v = abs(x)-17, y-138
    p[:,0] = np.sign(x)*(17 + u*np.cos(angle) - v*np.sin(angle))
    p[:,1] = 138 + v*np.cos(angle) + u*np.sin(angle)
    return p*1.056


def head_surface(points):
    # Fit a smooth neutral silhouette to the source instead of exposing the eye sockets.
    center, size = np.array([0,169.6,2.3]), np.array([8,11.5,10.0])
    q = (np.concatenate(points)-center)/size
    radii = np.linalg.norm(q,axis=1).clip(min=1e-6)
    height, width = 65, 128
    i = np.rint((.5 + np.arcsin(q[:,1]/radii)/np.pi)*(height-1)).astype(int)
    j = np.rint(np.arctan2(q[:,0],q[:,2])*width/(2*np.pi)).astype(int)%width
    skin = np.full((height,width), .78)
    np.maximum.at(skin, (i,j), radii)
    mode = ('nearest','wrap')
    skin = gaussian_filter(maximum_filter(skin, size=(5,5), mode=mode), (2,2.6), mode=mode)+.027
    skin[[0,-1]] = skin[[0,-1]].mean(axis=1,keepdims=True)
    yaw, pitch = np.meshgrid(np.arange(width)*2*np.pi/width,np.linspace(-np.pi/2,np.pi/2,height))
    direction = np.stack([np.sin(yaw)*np.cos(pitch),np.sin(pitch),np.cos(yaw)*np.cos(pitch)],axis=-1)
    v = (direction*skin[:,:,None]*size+center).reshape(-1,3)
    a = np.arange((height-1)*width,dtype='i4').reshape(-1,width)
    b = np.roll(a,-1,axis=1)
    t = np.stack([a,b,a+width,b,b+width,a+width],axis=-1).reshape(-1,3)
    return v,t


def build(path):
    raw = path.read_bytes()
    if hashlib.sha256(raw).hexdigest() != SOURCE:
        raise ValueError('Use the exact Écorché GLB revision documented in NOTICE.txt')
    size = struct.unpack_from('<I',raw,12)[0]
    scene = json.loads(raw[20:20+size])
    def array(i, dtype, stride):
        acc = scene['accessors'][i]
        start = 28+size+scene['bufferViews'][acc['bufferView']]['byteOffset']
        return np.frombuffer(raw, dtype, acc['count']*stride, start).reshape(-1,stride)

    surfaces = []
    mapping = {}
    head = []
    for node in [*scene['nodes'], None]:
        if node is None:
            name, muscle = 'head shell',''
            v,t = head_surface(head)
        else:
            if 'mesh' not in node:
                continue
            name = node['name'].lower()
            muscle = next((k for k,pat in GROUPS.items() if re.search(pat,name)), '')
            # Keep the lumbar fascia as a smooth support for the underlying erectors.
            if 'thoracolumbar fascia' in name:
                muscle = 'spinal'
            prim = scene['meshes'][node['mesh']]['primitives'][0]
            attrs = prim['attributes']
            v = shape(array(attrs['POSITION'],'<i2',4)[:,:3].astype('f8') / 100)
            t = array(prim['indices'],'<u2',1).reshape(-1,3).astype('i4')
            assert t.max() < len(v)
            if v[:,1].max()>158 and name!='external ear':
                head.append(v[v[:,1]>158])
        if muscle and 'thoracolumbar fascia' not in name:
            mapping[node['name']] = muscle
        centroids = v[t].mean(axis=1)
        x,y,z = centroids.T
        keep = (y<158) | (name in ('external ear','head shell'))
        if muscle == 'obliques':
            keep &= ~((abs(x)<5.85-.006*(y-117)**2)&(z>7)&(y>98)&(y<133))
        if muscle == 'lats':
            lumbar = (abs(x)<5.8-.011*(y-106)**2)&(z<0)&(y<121)
            surfaces.append((v,t[keep & lumbar],'spinal'))
            keep &= ~lumbar
        if keep.any():
            surfaces.append((v, t[keep], muscle))

    v,t,n,level,muscles = fit_surface(surfaces)
    data = np.empty((len(v),10),'u1')
    data[:,:6].view('<i2')[:] = np.rint(v*100)
    data[:,6:9].view('i1')[:] = np.rint(n*127)
    data[:,9] = np.rint(level*255)
    labels = regions(v[t].mean(axis=1))
    # Recheck after smoothing. Finger tendons are not selectable forearm surfaces.
    muscles[(muscles=='forearms') & np.isin(labels, [REGIONS.index('wrist'),REGIONS.index('hand')])] = ''
    groups = {}
    for rid in np.unique(labels):
        region = REGIONS[rid]
        for muscle in np.unique(muscles[labels==rid]):
            ids,idx = np.unique(t[(labels==rid)&(muscles==muscle)].ravel(),return_inverse=True)
            groups[muscle,region] = (data[ids],idx)

    metadata, body = [], bytearray()
    for (muscle,region),(verts,indices) in sorted(groups.items()):
        assert len(verts) < 65536
        metadata.append([muscle,region,len(verts),len(indices)])
        body.extend(verts.tobytes())
        body.extend(indices.astype('<u2').tobytes())
    target = Path(__file__).resolve().parents[1]/'public'/'anatomy'
    header = json.dumps(metadata,separators=(',',':')).encode()
    header += b' '*(len(header)%2)
    output = Path(__file__).resolve().parents[1]/'src'/'wellness'/'atlas.bin'
    output.write_bytes(struct.pack('<I', len(header))+header+body)
    (target/'groups.json').write_text(json.dumps(mapping,indent=2,sort_keys=True)+'\n')
    print(len(metadata),'draws',sum(m[3] for m in metadata)//3,'triangles',len(body),'bytes')

if __name__=='__main__':
    build(Path(sys.argv[1]))

