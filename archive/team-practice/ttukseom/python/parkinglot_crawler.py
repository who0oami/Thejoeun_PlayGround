"""Collect the four Ttukseom lots from the Han River parking portal."""
from __future__ import annotations

import os
import re
from urllib.parse import urlparse

import requests
from lxml import etree, html

import config
from parking_store import LOT_NAMES, validate_snapshot

# Fixed map pins from the portal's directions links. Counts always come from the table.
_COORDINATES = {
    "뚝섬1주차장": (37.5276908, 127.0781632),
    "뚝섬2주차장": (37.5290757, 127.0735242),
    "뚝섬3주차장": (37.5306712, 127.0673524),
    "뚝섬4주차장": (37.5314716, 127.0644017),
}


def _count(text: str) -> int:
    if not re.fullmatch(r"(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)", text):
        raise ValueError("주차 대수를 읽을 수 없습니다.")
    return int(text.replace(",", ""))


def _parse(page: str) -> list[dict]:
    tables = html.fromstring(page).xpath('//*[@id="regionTab01"]/table')
    if len(tables) != 1:
        raise ValueError("주차 현황 표를 찾을 수 없습니다.")
    table = tables[0]
    labels = ["".join(th.text_content().split()) for th in table.xpath("./thead/tr/th")]
    if labels and (len(labels) < 5 or labels[3] != "주차가능대수" or not labels[4].startswith("주차구획수")):
        raise ValueError("주차 현황의 열 구성이 변경되었습니다.")
    items = []
    for row in table.xpath("./tbody/tr | ./tr[td]"):
        cells = [td.text_content().strip() for td in row.xpath("./td")]
        if len(cells) < 5 or cells[0] not in LOT_NAMES or not cells[1]:
            raise ValueError("주차장 정보를 읽을 수 없습니다.")
        name, address = cells[:2]
        available, capacity = _count(cells[3]), _count(cells[4])
        if not capacity or available > capacity:
            raise ValueError("주차 대수가 유효하지 않습니다.")
        occupied = capacity - available
        rate = occupied / capacity
        latitude, longitude = _COORDINATES[name]
        items.append({
            "parkinglotname": name,
            "address": address,
            "available": available,
            "capacity": capacity,
            "occupied": occupied,
            "occupancy_rate": rate,
            "latitude": latitude,
            "longitude": longitude,
            "status_label": "혼잡" if rate >= 0.8 else "보통" if rate >= 0.5 else "원활",
        })
    return validate_snapshot(items)


def crawl_live_parkinglots() -> list[dict]:
    source = os.getenv("PARKINGLOT_SOURCE_URL", config.PARKINGLOT_SOURCE_URL).strip()
    try:
        url = urlparse(source)
        if url.scheme != "https" or not url.hostname:
            raise RuntimeError("주차 현황 사이트의 HTTPS 주소를 확인해 주세요.")
        response = requests.get(source, timeout=(5, 15), verify=True, allow_redirects=False)
        if response.status_code != 200:
            raise RuntimeError("주차 현황 사이트에서 정상 응답을 받지 못했습니다.")
        # Some servers omit a charset and requests assumes a Latin-1 response.
        page = response.content.decode("utf-8-sig")
        return _parse(page)
    except requests.RequestException as exc:
        raise RuntimeError("주차 현황 사이트에 연결할 수 없습니다.") from exc
    except (etree.LxmlError, ValueError) as exc:
        raise RuntimeError("뚝섬 주차장 네 곳의 현황을 확인할 수 없습니다.") from exc
