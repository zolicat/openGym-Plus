"""Offline surface fitting for the training atlas. All dimensions are in cm."""
import fast_simplification as fs
import numpy as np
from scipy import ndimage as nd
from scipy.sparse import csr_matrix
from scipy.spatial import cKDTree

RESOLUTION = 3.5
ORIGIN = np.array((-46, -4, -22))


def rasterize(parts, names):
    # Rasterize the labelled source triangles. Subdivide by longest edge so
    # small bones and large muscle sheets get the same spatial resolution.
    grid = np.zeros(tuple(np.ceil(np.array([92, 190, 54])*RESOLUTION).astype(int)), 'u1')
    weights = {}
    for v, faces, muscle in parts:
        t = ((v-ORIGIN)*RESOLUTION)[faces]
        edges = t-np.roll(t, 1, axis=1)
        steps = np.ceil(np.linalg.norm(edges,axis=2).max(axis=1)).astype(int).clip(min=1)
        for k in np.unique(steps):
            if k not in weights:
                i,j = np.tril_indices(k+1)
                weights[k] = np.stack([k-i,i-j,j],axis=1)/k
            points = (weights[k] @ t[steps==k]).reshape(-1,3)
            grid[tuple(np.rint(points).astype('i4').T)] = names.index(muscle)+1
    return grid


def surface_nets(field, iso):
    # Each boundary cell contributes a single vertex at the mean of its
    # edge crossings. Join the four cells around each crossing exactly once.
    inside = field > iso
    corners = np.array([[(k>>i)&1 for i in range(3)] for k in range(8)])
    base = inside[:-1,:-1,:-1]
    edge = np.zeros_like(base)
    for offset in corners[1:]:
        edge |= base != inside[tuple(slice(i,i+n) for i,n in zip(offset,base.shape))]
    cells = np.argwhere(edge)
    index = np.full(base.shape,-1,'i4')
    index[tuple(cells.T)] = np.arange(len(cells))
    values = np.stack([field[tuple((cells+d).T)] for d in corners],axis=1)
    sums = np.zeros_like(cells,dtype=float)
    count = np.zeros(len(cells),int)
    faces = []
    axes = np.eye(3,dtype=int)
    for axis in range(3):
        bit = 1 << axis
        for i in range(8):
            if i & bit:
                continue
            a,b = values[:,i],values[:,i+bit]
            hit = (a>iso)!=(b>iso)
            count[hit] += 1
            sums[hit] += corners[i]
            sums[hit,axis] += (iso-a[hit])/(b[hit]-a[hit])
            if i == 0:
                p = cells[hit]
                u,v = axes[(axis+1)%3],axes[(axis+2)%3]
                quad = np.stack([index[tuple(q.T)] for q in (p,p-u,p-u-v,p-v)],axis=1)
                reverse = a[hit] <= iso
                quad[reverse] = quad[reverse,::-1]
                faces.append(quad[:,[0,1,2,0,2,3]].reshape(-1,3))
    points = (cells+sums/count[:,None])/RESOLUTION+ORIGIN
    return points,np.concatenate(faces)


def fit_surface(parts):
    names = sorted(set(m for _,_,m in parts))
    grid = rasterize(parts,names)
    # Bridge gaps at joints and around the ribcage. Keep finger spacing by
    # using a smaller closing radius on the hands.
    x,y,_ = [np.arange(n)/RESOLUTION+o for n,o in zip(grid.shape,ORIGIN)]
    hands = (abs(x[:,None])>25)&(y>69)&(y<94)
    skin = nd.binary_closing(grid>0,iterations=4)
    skin[hands] = nd.binary_closing(grid>0,iterations=1)[hands]
    # Support the hollow beneath the collarbones and the lower back.
    torso = (abs(x[:,None])<14)&(y>95)&(y<158)
    filled = nd.binary_closing(skin,iterations=9)
    skin[torso] = filled[torso]
    solid = nd.binary_fill_holes(skin)
    field = nd.gaussian_filter(solid.astype('f4'),1.10)
    field *= (1+.82*hands*np.clip((94-y)/5,0,1))[:,:,None]
    v,t = surface_nets(field, .37)
    v,t = fs.simplify(v,t,target_count=154000)
    edges = t.ravel(),np.roll(t,-1,axis=1).ravel()
    neighbors = csr_matrix((np.ones(t.size),edges),shape=(len(v),len(v)))
    neighbors = neighbors + neighbors.T
    neighbors = neighbors.multiply(1/np.maximum(neighbors.sum(axis=1),1)).tocsr()
    for _ in range(3):
        v += .4*(neighbors@v-v)

    # Recover surface muscle labels, then smooth local votes before splitting
    # the skin. Normals are shared across labels to avoid visible seams.
    samples = np.argwhere(grid)
    _, nearest = cKDTree(samples).query((v-ORIGIN)*RESOLUTION)
    ids = grid[tuple(samples[nearest].T)]-1
    votes = np.eye(len(names))[ids]
    for _ in range(4):
        votes = .35*votes+.65*(neighbors@votes)
    # Thin serratus slips would otherwise disappear into the larger adjacent
    # obliques when projecting the muscle layers onto a continuous shell.
    serratus = votes[:,names.index('serratus')]
    serratus[:] = 4.5*(serratus+neighbors@serratus)
    muscles = np.array(names)[votes[t].sum(axis=1).argmax(axis=1)]
    x,y,z = v[t].mean(axis=1).T
    muscles[(muscles=='lats')&(abs(x)<4.0)&(y>127)&(z<0)] = 'traps'
    forearm = (abs(x)>19)&(y>97.5)&(y<118.5)
    muscles[forearm] = 'forearms'
    muscles[(muscles=='forearms') & (y<=97.5)] = ''

    # Relax shared group edges along their neighbours to soften jagged borders.
    labels = np.unique(muscles,return_inverse=True)[1]
    low, high = np.full(len(v),len(names)),np.zeros(len(v),int)
    np.minimum.at(low, t.ravel(), np.repeat(labels,3))
    np.maximum.at(high, t.ravel(), np.repeat(labels,3))
    border = (low!=high).astype(float)
    weight = neighbors@border
    movable = (border>0)&(weight>=.25)
    for _ in range(2):
        mean = (neighbors@(v*border[:,None])) / np.maximum(weight,.25)[:,None]
        v[movable] += .36*(mean-v)[movable]

    normal = np.zeros_like(v)
    a,b,c = v[t].transpose(1,0,2)
    face = np.cross(b-a,c-a)
    for i in range(3):
        np.add.at(normal,t[:,i],face)
    normal += .7*(neighbors@normal)
    normal /= np.linalg.norm(normal,axis=1,keepdims=True).clip(min=1e-9)
    cavity = ((neighbors@v-v)*normal).sum(axis=1)
    level = np.clip(.81-2.65*cavity-.18*border-.08*(neighbors@border),.42,.94)
    level = .7*level+.3*(neighbors@level)
    return v,t,normal,level,muscles

