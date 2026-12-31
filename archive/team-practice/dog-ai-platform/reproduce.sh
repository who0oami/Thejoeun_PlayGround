#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
export OMP_NUM_THREADS=5 OPENBLAS_NUM_THREADS=1 MPLBACKEND=Agg
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
if [[ -n "${TRIPOSR_SRC:-}" ]]; then
  cp -R "$TRIPOSR_SRC" "$work/TripoSR"
else
  git clone --quiet https://github.com/VAST-AI-Research/TripoSR.git "$work/TripoSR"
  git -C "$work/TripoSR" checkout --quiet 107cefdc244c39106fa830359024f6a2f1c78871
fi
cp cpu_mc.py "$work/TripoSR/torchmcubes.py"
python - "$work/TripoSR" <<'PY'
import os,sys
from pathlib import Path
root = Path(sys.argv[1]) / 'tsr'
p = root / 'system.py'
s = p.read_text().replace('torch.load(weight_path, map_location="cpu")','torch.load(weight_path, map_location="cpu", mmap=True)')
p.write_text(s.replace('model.load_state_dict(ckpt)', 'model.load_state_dict(ckpt, assign=True)'))
if os.getenv('DINO_CONFIG'):
    p = root / 'models/tokenizers/image.py'
    cfg = str(Path(os.environ['DINO_CONFIG']).resolve(strict=True))
    p.write_text(p.read_text().replace('from huggingface_hub import hf_hub_download',f'def hf_hub_download(**kwargs): return {cfg!r}'))
PY
python "$work/TripoSR/run.py" assets/input.png --device cpu --output-dir "$work/results" \
  --pretrained-model-name-or-path "${TRIPOSR_WEIGHTS:-stabilityai/TripoSR}" \
  --foreground-ratio 0.85 --mc-resolution 128 --chunk-size 4096 --model-save-format glb
mkdir -p output
python process.py "$work/results"
python render.py "$work"
ffmpeg -loglevel error -y -framerate 24 -i "$work/%03d.png" -c:v libx264 -pix_fmt yuv420p -crf 18 -movflags +faststart output/retriever.mp4
ffmpeg -loglevel error -y -i output/retriever.mp4 -filter_complex "fps=10,scale=238:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none" -loop 0 output/rotation.gif
