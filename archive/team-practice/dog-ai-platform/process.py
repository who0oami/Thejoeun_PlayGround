from pathlib import Path
import sys
from PIL import Image

OUTPUT_DIR = Path(sys.argv[1])
mesh_path = OUTPUT_DIR / "0/mesh.glb"
image = Image.open("assets/input.png").convert("RGB")
import numpy as np
import trimesh

loaded = trimesh.load(mesh_path, force="scene")

if isinstance(loaded, trimesh.Scene):
    geometries = [g for g in loaded.geometry.values() if isinstance(g, trimesh.Trimesh)]
else:
    geometries = [loaded]

if not geometries:
    raise ValueError("GLB 파일 안에서 표시할 mesh를 찾지 못했습니다.")

combined_mesh = trimesh.util.concatenate(geometries)
vertices = combined_mesh.vertices.astype(np.float32)
faces = combined_mesh.faces.astype(np.uint32)

# 가운데 정렬 + 바닥 맞춤. 발을 바닥에 붙이려고 해둠.
vertices[:, 0] -= vertices[:, 0].mean()
vertices[:, 1] -= vertices[:, 1].mean()
vertices[:, 2] -= vertices[:, 2].min()

scale = np.max(np.linalg.norm(vertices, axis=1))
if scale > 0:
    vertices = vertices / scale

print("vertices:", vertices.shape)
print("faces:", faces.shape)


combined_mesh.vertices = vertices
combined_mesh.fix_normals()
combined_mesh.export("output/norm.glb")
m = trimesh.load("output/norm.glb", force="mesh")
# Convert notebook Z-up coordinates to the viewer's Y-up convention.
m.apply_transform(np.array([[0, -1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0], [0, 0, 0, 1]]))
m.export("output/retriever.glb")
import pandas as pd

COLOR_INFO = {
    "블랙": {"rgb": np.array([28, 28, 28]), "hex": "#1c1c1c"},
    "화이트": {"rgb": np.array([238, 235, 226]), "hex": "#eeece2"},
    "브라운": {"rgb": np.array([132, 82, 45]), "hex": "#84522d"},
    "그레이": {"rgb": np.array([130, 130, 130]), "hex": "#828282"},
}


def resize_for_analysis(pil_image, max_side=900):
    image_copy = pil_image.copy()
    image_copy.thumbnail((max_side, max_side))
    return image_copy


def get_center_pixels(pil_image, crop_ratio=0.78):
    # rembg가 Kaggle 패키지 충돌로 안 될 때 쓰는 대체 방식.
    # 강아지가 보통 사진 중앙에 있다고 보고 중앙 영역만 잘라서 배경 영향을 줄임.
    width, height = pil_image.size
    crop_w = int(width * crop_ratio)
    crop_h = int(height * crop_ratio)
    left = max((width - crop_w) // 2, 0)
    top = max((height - crop_h) // 2, 0)
    cropped = pil_image.crop((left, top, left + crop_w, top + crop_h)).convert("RGBA")
    arr = np.array(cropped)
    return arr[:, :, :3].reshape(-1, 3), cropped


def find_triposr_processed_image(output_dir):
    # TripoSR가 3D 만들 때 저장해둔 처리 이미지가 있으면 그걸 색상 분석에 재사용함.
    # 파일명은 실행 환경/버전에 따라 달라질 수 있어서 출력 폴더 안의 이미지 파일을 넓게 확인합니다.
    search_dir = Path(output_dir) / "0"
    if not search_dir.exists():
        return None

    image_files = []
    for ext in ("*.png", "*.jpg", "*.jpeg", "*.webp"):
        image_files.extend(search_dir.glob(ext))

    if not image_files:
        return None

    preferred_words = ["rgba", "remove", "foreground", "processed", "input", "image"]
    scored = []
    for file_path in image_files:
        name = file_path.name.lower()
        if name.startswith("render") or "rotation" in name:
            continue
        score = 0
        for idx, word in enumerate(preferred_words):
            if word in name:
                score += 20 - idx

        try:
            candidate = Image.open(file_path).convert("RGBA")
            alpha = np.array(candidate)[:, :, 3]
            transparent_ratio = float((alpha < 250).mean())
            if transparent_ratio > 0.01:
                score += 100
            scored.append((score, file_path))
        except Exception:
            pass

    if not scored:
        return None

    scored.sort(key=lambda item: item[0], reverse=True)
    best_score, best_path = scored[0]
    if best_score <= 0:
        return None

    return best_path


def remove_solid_background_by_edge(rgba_image, tolerance=34):
    # TripoSR 처리 이미지가 회색 배경으로 저장되는 경우가 있음.
    # 이미지 테두리는 대부분 배경이라고 보고, 테두리 대표색과 가까운 픽셀을 분석에서 제외함.
    arr = np.array(rgba_image.convert("RGBA"))
    rgb = arr[:, :, :3].astype(np.float32)
    alpha = arr[:, :, 3]

    edge_pixels = np.concatenate(
        [
            rgb[0, :, :],
            rgb[-1, :, :],
            rgb[:, 0, :],
            rgb[:, -1, :],
        ],
        axis=0,
    )
    edge_color = np.median(edge_pixels, axis=0)
    color_distance = np.linalg.norm(rgb - edge_color, axis=2)

    foreground_mask = (alpha > 20) & (color_distance > tolerance)
    pixels = arr[:, :, :3][foreground_mask]

    preview = arr.copy()
    preview[~foreground_mask, 3] = 0
    return pixels, Image.fromarray(preview, mode="RGBA"), edge_color


def get_pixels_from_rgba(pil_image):
    rgba = resize_for_analysis(pil_image.convert("RGBA"))
    arr = np.array(rgba)
    alpha = arr[:, :, 3]
    mask = alpha > 20
    pixels = arr[:, :, :3][mask]

    # alpha가 거의 전부 불투명하면 배경이 회색/단색으로 채워졌을 가능성이 높음.
    # 이 경우 테두리 색을 배경으로 보고 한 번 더 제외함.
    opaque_ratio = float((alpha > 250).mean())
    if opaque_ratio > 0.98:
        bg_removed_pixels, bg_removed_preview, edge_color = (
            remove_solid_background_by_edge(rgba)
        )
        if len(bg_removed_pixels) > 500:
            print(
                "단색 배경을 제외하고 색상을 계산합니다. 배경 추정 RGB:",
                np.round(edge_color).astype(int).tolist(),
            )
            return bg_removed_pixels, bg_removed_preview

    if len(pixels) > 500:
        return pixels, rgba
    return None, rgba


def get_foreground_pixels(pil_image):
    # 3D 변환에서 이미 만들어진 처리 이미지가 있으면 먼저 그걸 사용함.
    processed_image_path = find_triposr_processed_image(OUTPUT_DIR)
    if processed_image_path is not None:
        try:
            processed_image = Image.open(processed_image_path).convert("RGBA")
            pixels, preview = get_pixels_from_rgba(processed_image)
            if pixels is not None:
                print("TripoSR 처리 이미지로 색상을 계산합니다:", processed_image_path)
                return pixels, preview
        except Exception as exc:
            print(
                "TripoSR 처리 이미지를 읽지 못해서 다른 방식으로 진행합니다:",
                type(exc).__name__,
                exc,
            )

    # 저장된 처리 이미지가 없으면 rembg를 시도하고, 실패하면 중앙 영역 기준으로 색상을 계산합니다.
    small_image = resize_for_analysis(pil_image)
    try:
        from rembg import remove

        rgba = remove(small_image).convert("RGBA")
        arr = np.array(rgba)
        alpha = arr[:, :, 3]
        mask = alpha > 20
        pixels = arr[:, :, :3][mask]
        if len(pixels) > 500:
            return pixels, rgba
    except Exception as exc:
        print(
            "배경 제거 실패. 중앙 영역 기준으로 색상을 계산합니다:",
            type(exc).__name__,
            exc,
        )

    return get_center_pixels(small_image)


def assign_color_labels(pixels):
    pixels = pixels.astype(np.float32)
    r, g, b = pixels[:, 0], pixels[:, 1], pixels[:, 2]
    brightness = pixels.mean(axis=1)
    saturation = pixels.max(axis=1) - pixels.min(axis=1)

    labels = np.full(len(pixels), "", dtype=object)

    black_mask = brightness < 70
    white_mask = (brightness > 190) & (saturation < 65)
    gray_mask = (saturation < 38) & (brightness >= 70) & (brightness <= 190)
    brown_mask = (
        (r > 65)
        & (r > g * 1.05)
        & (g > b * 1.05)
        & (brightness >= 45)
        & (brightness <= 205)
    )

    labels[black_mask] = "블랙"
    labels[white_mask & (labels == "")] = "화이트"
    labels[brown_mask & (labels == "")] = "브라운"
    labels[gray_mask & (labels == "")] = "그레이"

    # 조건에 딱 안 들어간 픽셀은 네 색상 대표값 중 가장 가까운 쪽으로 배정함.
    unknown_mask = labels == ""
    if unknown_mask.any():
        unknown_pixels = pixels[unknown_mask]
        names = list(COLOR_INFO.keys())
        prototypes = np.stack([COLOR_INFO[name]["rgb"] for name in names]).astype(
            np.float32
        )
        distances = ((unknown_pixels[:, None, :] - prototypes[None, :, :]) ** 2).sum(
            axis=2
        )
        nearest = distances.argmin(axis=1)
        labels[unknown_mask] = np.array(names, dtype=object)[nearest]

    return labels


foreground_pixels, foreground_preview = get_foreground_pixels(image)
labels = assign_color_labels(foreground_pixels)

total = len(labels)
summary_rows = []
for color_name in COLOR_INFO:
    count = int((labels == color_name).sum())
    summary_rows.append(
        {
            "컬러": color_name,
            "픽셀수": count,
            "비중": count / total if total else 0,
        }
    )

color_rank_df = (
    pd.DataFrame(summary_rows)
    .sort_values("비중", ascending=False)
    .reset_index(drop=True)
)
color_rank_df.insert(0, "순위", range(1, len(color_rank_df) + 1))
color_rank_df["비중(%)"] = (color_rank_df["비중"] * 100).round(2)

main_color = color_rank_df.loc[0, "컬러"]

print("대표 컬러:", main_color)

print(color_rank_df)
color_rank_df.to_csv("output/colors.csv", index=False)
