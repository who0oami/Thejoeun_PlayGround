import moderngl as gl, numpy as np, trimesh, sys
from PIL import Image

m = trimesh.load("output/norm.glb", force="mesh")
print(
    m.bounds, len(m.vertices), m.visual.kind, m.visual.vertex_colors.mean(0), m.volume
)
ctx = gl.create_standalone_context(backend="egl")
f = ctx.simple_framebuffer((1200, 1200))
f.use()
ctx.enable(gl.DEPTH_TEST)
p = ctx.program(
    vertex_shader="""#version 330
in vec3 pos,col,n;uniform mat3 rot;uniform vec3 center;uniform float scale;out vec3 c;out vec3 norm;
void main(){vec3 v=rot*(pos-center);gl_Position=vec4(v.x*scale,v.y*scale,-v.z*.55,1);c=col;norm=rot*n;}""",
    fragment_shader="""#version 330
in vec3 c,norm;out vec4 outColor;
void main(){vec3 n=normalize(norm);float k=max(0.,dot(n,normalize(vec3(-.4,.75,.6))));outColor=vec4(c*(.86+.23*k)+.035*pow(1.-abs(n.z),3),1.);}""",
)
a = np.column_stack(
    [m.vertices, m.visual.vertex_colors[:, :3] / 255, m.vertex_normals]
).astype("f4")
vao = ctx.vertex_array(
    p,
    [(ctx.buffer(a), "3f 3f 3f", "pos", "col", "n")],
    ctx.buffer(m.faces.astype("i4")),
)
p["center"].value = tuple(m.bounds.mean(axis=0))
p["scale"].value = 1.66 / max(m.extents)


def draw(t):
    t = np.deg2rad(t)
    u = 0.11
    X = np.array([np.cos(t), np.sin(t), 0])
    Z = np.array([np.sin(t) * np.cos(u), -np.cos(t) * np.cos(u), np.sin(u)])
    Y = np.cross(Z, X)
    p["rot"].write(np.stack([X, Y, Z]).T.astype("f4").tobytes())
    f.clear(1, 0.967, 0.932)
    vao.render()
    return Image.frombytes("RGB", f.size, f.read()).transpose(
        Image.Transpose.FLIP_TOP_BOTTOM
    )


for i in range(144):
    im = draw(93 + i * 2.5).resize((720, 720), Image.Resampling.LANCZOS)
    im.save(f"{sys.argv[1]}/{i:03d}.png", compress_level=1)
