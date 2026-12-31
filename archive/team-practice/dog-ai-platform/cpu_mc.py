from skimage.measure import marching_cubes as mc
import torch


def marching_cubes(a, v):
    p, f, _, _ = mc(a.numpy(), v)
    return torch.from_numpy(p[:, ::-1].copy()), torch.from_numpy(f.copy()).long()
