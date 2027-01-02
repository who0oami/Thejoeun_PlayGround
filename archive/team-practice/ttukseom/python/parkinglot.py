from datetime import date, datetime
from typing import Literal

from fastapi import APIRouter, HTTPException, Query, status
from pydantic import BaseModel

from db import connect
from jamsil import DEFAULT_DAY, replay
from live_forecast import collect, live_prediction
from parking_store import KST

router = APIRouter()


class ParkingLotCreateRequest(BaseModel):
    parkinglotname: str
    latitude: float
    longitude: float
    capacity: int


@router.get("")
def list_parkinglots():
    conn = connect()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT parkinglot, parkinglotname, latitude, longitude, capacity FROM parkinglot ORDER BY parkinglot"
            )
            rows = cursor.fetchall()

        return {"message": "Parking lots loaded.", "data": rows}
    finally:
        conn.close()


@router.get("/live")
def list_live_parkinglots():
    try:
        rows = collect()
    except (RuntimeError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))

    return {"message": "Live parking lots loaded.", "source": "live", "data": rows}


@router.get("/predict")
def predict_parking(
    hours: int = Query(ge=1, le=8),
    source: Literal["live", "demo"] = "live",
    day: date | None = None,
):
    """뚝섬 관측 기반 예측 또는 2026년 6월 잠실역 기록 시연 (오전 10시 기준)."""
    if source == "live" and day is not None:
        raise HTTPException(422, "시연 날짜는 잠실역 기록 시연에서만 선택할 수 있습니다.")
    try:
        if source == "demo":
            data = replay(hours, day or DEFAULT_DAY)
        else:
            data = live_prediction(hours, datetime.now(KST))
    except RuntimeError as exc:
        raise HTTPException(503, str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    except (OSError, KeyError) as exc:
        raise HTTPException(503, "예측 자료를 읽을 수 없습니다.") from exc
    return {"message": "Parking forecast loaded.", "data": data}


@router.post("")
def create_parkinglot(data: ParkingLotCreateRequest):
    conn = connect()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO parkinglot (parkinglotname, latitude, longitude, capacity)
                VALUES (%s, %s, %s, %s)
                """,
                (data.parkinglotname, data.latitude, data.longitude, data.capacity),
            )
            conn.commit()

            cursor.execute("SELECT LAST_INSERT_ID() AS parkinglot")
            inserted = cursor.fetchone()

        return {
            "message": "Parking lot created.",
            "data": {"parkinglot": inserted["parkinglot"], **data.dict()},
        }
    finally:
        conn.close()
