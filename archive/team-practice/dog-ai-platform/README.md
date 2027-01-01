# OMG · 반려견 맞춤 커머스와 사진 기반 3D 프로필

**2026.05 · 9인 팀 · 유지현 [@who0oami](https://github.com/who0oami) · 앱 기획, 화면 흐름 설계, 3D 모델 생성과 색상 분석 구현**

“우리 강아지에게 맞는 간식은 뭘까?”라는 질문에서 시작했습니다. 저는 보호자가 반려견의 나이와 몸무게, 견종을 한 화면에서 확인하고, 궁금한 점을 챗봇에 물어본 뒤 상품의 가격과 옵션까지 살펴보는 흐름을 설계했습니다.

**[3D 모델 직접 돌려보기](https://who0oami.github.io/assets/omg/viewer.html?v=lab1)** · [6초 회전 영상](https://who0oami.github.io/assets/omg/retriever.mp4) · [GLB 다운로드](./assets/retriever.glb?raw=true) · [앱 화면과 팀 시연](https://who0oami.github.io/projects.html?v=lab1#omg)

## 제가 설계한 구매 흐름

| 1 · 반려견 프로필 | 2 · 챗봇 상담 | 3 · 상품 상세 |
| :---: | :---: | :---: |
| ![반려견 등록 정보](https://who0oami.github.io/assets/case-study/omg-profile.webp) | ![챗봇에 질문하는 화면](https://who0oami.github.io/assets/case-study/omg-chat.webp) | ![상품 옵션과 구매 화면](https://who0oami.github.io/assets/case-study/omg-product.webp) |
| 반려견 정보 확인 | 고민과 조건을 질문 | 옵션을 고르고 구매 |

위 화면은 팀 프로젝트의 시연 자료입니다. 제가 맡은 개발 범위는 [사진에서 3D 모델과 털 색상 비율을 얻는 실험](./dog-3d-color-extraction.ipynb)입니다. 견종 분류와 상품 추천은 팀의 다른 기능입니다.

## 프로필 사진 한 장으로 어디까지 볼 수 있을까

보호자가 이미 등록하는 사진을 활용하면 추가 촬영 없이 어떤 정보를 얻을 수 있을지 살펴봤습니다. 사진 속 색을 세는 일과 가려진 몸의 형태를 추정하는 일은 따로 처리했습니다.

```mermaid
flowchart TD
    A["반려견 사진 한 장"] --> B["rembg · 배경 제거"]
    B --> C["TripoSR · 보이지 않는 면까지 형태 추정"]
    B --> D["전경 픽셀의 밝기와 색상 분류"]
    C --> E["메시 추출과 좌표 보정"]
    E --> F["GLB 뷰어와 회전 영상"]
    D --> G["색상별 픽셀 수와 비율 CSV"]
```

아래는 팀 발표 이후 **2027년 1월에 CPU로 다시 실행한 래브라도 예시**입니다. 3D 출력은 프로필 표현 가능성을 검토한 결과이며, 상품 사이즈를 자동으로 정하는 기능은 구현 범위에 포함하지 않았습니다.

| 입력 사진 | TripoSR로 만든 모델 |
| :---: | :---: |
| <img src="./assets/input.png" width="302" alt="옆으로 서서 고개를 돌린 래브라도 리트리버"> | <img src="./assets/rotation.gif" width="238" alt="생성한 래브라도 메시를 360도 회전한 영상"> |

[입력 사진 원본](https://commons.wikimedia.org/wiki/File:Labrador_at_age_10_months.JPG) · Peckinpah, Public Domain. 전신이 보이는 영역을 잘라 사용했습니다. 오른쪽 GIF는 [저장소의 MP4](./assets/retriever.mp4)를 축소한 미리보기입니다.

## 사진을 바꾼 이유

처음에는 정면을 보고 앉은 코기 사진을 사용했습니다. 앞에서는 눈과 목걸이가 잘 보였지만, 모델을 돌리면 등 쪽이 어둡게 뭉쳤습니다. 다른 사진 네 장으로 모델을 만들고 각각 45도 간격으로 여덟 방향을 확인했습니다. 그중 몸통과 다리가 함께 보이고 반대편의 털 색도 구분되는 래브라도 결과를 골랐습니다.

사진에 없는 얼굴 반대편과 꼬리 모양은 모델이 추정합니다. 실제 체형이나 치수를 측정하는 용도로는 한계가 있습니다.

## 래브라도 실행 결과

| 항목 | 결과 |
| --- | --- |
| 입력 | PNG 900 × 721 px 한 장 |
| 메시 | 정점 12,930개 · 삼각형 25,856개 · 정점별 색상 포함 |
| 회전 영상 | MP4 · 720 × 720 px · 24 fps · 144프레임 · 6초 |
| 색상 분석 | 배경을 제외한 픽셀 255,346개 · [원본 수치 CSV](./assets/colors.csv) |

| 색상 | 픽셀 수 | 비율 |
| --- | ---: | ---: |
| 브라운 | 123,554 | 48.39% |
| 화이트 | 64,867 | 25.40% |
| 블랙 | 56,154 | 21.99% |
| 그레이 | 10,771 | 4.22% |

색상은 **입력 사진에서 분리한 전경**을 기준으로 계산했습니다. 밝기와 채도, RGB 채널 간 관계로 분류하고 경계가 모호한 픽셀은 가장 가까운 기준색에 배정합니다. 다리 아래 그림자도 어두운 색으로 집계되므로 이 비율은 사진 속 색 분포를 나타냅니다.

## 구현 과정

1. **배경 제거와 메시 추출** — rembg로 배경을 제거하고 사전 학습된 TripoSR로 입체 형태를 추정합니다. CPU에서는 [scikit-image 어댑터](./cpu_mc.py)로 Marching Cubes를 실행해 표면을 삼각형으로 변환합니다.
2. **회전 중심과 바닥 맞추기** — Kaggle에서 기본 뷰어가 빈 화면으로 표시되는 경우가 있어 Trimesh로 GLB의 정점과 면을 읽고 Plotly로 그렸습니다. [후처리 코드](./process.py)에서는 X·Y 좌표의 평균을 빼고 가장 낮은 Z 좌표를 0으로 맞춥니다. 웹 뷰어용 GLB를 내보낼 때는 Y축이 위를 향하도록 회전합니다.
3. **영상 생성** — [렌더링 코드](./render.py)에서 정점 색상과 표면 방향을 이용해 ModernGL로 메시를 그립니다. 프레임마다 시점을 2.5도씩 이동하고 FFmpeg로 영상을 만듭니다.

## CPU에서 같은 예시 실행하기

[실행 스크립트](./reproduce.sh)는 원본 노트북의 메시 보정과 색상 분석 코드를 래브라도 사진 한 장에 맞게 정리한 버전입니다. 원본의 메시 해상도 256을 128로 낮췄고, 회전 영상은 TripoSR의 기본 렌더러 대신 추출한 메시로 만들었습니다.

Linux · Python 3.12 · Git · FFmpeg(libx264) · EGL을 지원하는 Mesa 환경에서 아래 명령을 이 폴더에서 실행합니다. 처음 실행할 때는 [TripoSR 소스](https://github.com/VAST-AI-Research/TripoSR/tree/107cefdc244c39106fa830359024f6a2f1c78871)와 [모델 가중치](https://huggingface.co/stabilityai/TripoSR), DINO 설정, 배경 제거 모델을 내려받을 인터넷 연결이 필요합니다.

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install torch==2.6.0 torchvision==0.21.0 --index-url https://download.pytorch.org/whl/cpu
python -m pip install -r requirements-cpu.txt
bash reproduce.sh
```

결과는 `output/`에 저장합니다. `norm.glb`는 영상용 중간 메시이고, `retriever.glb`는 웹 뷰어용 모델입니다. `retriever.mp4`, `rotation.gif`, `colors.csv`도 함께 생성합니다. 저장소의 `assets/`는 덮어쓰지 않습니다.

동일한 입력으로 다시 실행해 GLB와 MP4의 SHA-256이 각각 포트폴리오 파일과 일치하는 것을 확인했습니다. 검증할 때는 미리 내려받은 원본 소스 경로(`TRIPOSR_SRC`), 가중치 폴더(`TRIPOSR_WEIGHTS`), DINO 설정 파일(`DINO_CONFIG`), U²-Net 폴더(`U2NET_HOME`)를 지정했습니다. 스크립트는 임시 복사본에만 CPU 호환 설정을 적용합니다.

<details>
<summary>원본 Kaggle 노트북 실행 방법</summary>

1. [노트북](./dog-3d-color-extraction.ipynb)을 Kaggle Notebook으로 가져오고 반려견 사진을 입력 데이터에 추가합니다. 패키지와 모델을 내려받을 수 있도록 인터넷을 켜고 GPU 사용을 권장합니다.
2. 설치 셀을 먼저 실행합니다. PyTorch 환경에서 TripoSR 저장소와 의존성을 설치합니다.
3. 이미지 선택 셀의 `IMAGE_PATH = None`을 실제 경로로 바꿉니다. 예를 들어 `IMAGE_PATH = "/kaggle/input/my-dog-image/dog.jpg"`처럼 지정합니다. 자동 탐색을 사용했다면 미리보기에서 선택된 사진을 확인합니다.
4. 변환, 메시 표시, 회전 영상, 색상 분석 셀을 차례로 실행합니다.

| 결과 | 확인 위치 |
| --- | --- |
| 3D 모델 | `output_image_color_3d/0/mesh.glb` |
| 회전 영상 | `output_image_color_3d/0/render.mp4` |
| 회전 GIF | 렌더링 프레임이 있을 때 `output_image_color_3d/0/rotation.gif` 생성 |
| 회전·확대 가능한 메시, 색상별 비율과 컬러칩 | 노트북 셀 출력 |

저장된 노트북에는 실행 출력이 없습니다. 단일 사진에서 보이지 않는 부분은 모델이 추정하므로 실제 체형이나 치수를 확인하는 용도로는 적합하지 않습니다.

</details>
