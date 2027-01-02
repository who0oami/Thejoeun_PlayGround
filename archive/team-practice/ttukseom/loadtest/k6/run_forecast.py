"""Run k6 against a fresh, loopback-only Flow API. Never touch a real observation DB."""
import json
import math
import os
import platform
import socket
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timedelta
from importlib.metadata import version
from pathlib import Path
from urllib.request import ProxyHandler, build_opener

HERE = Path(__file__).resolve().parent
API = HERE.parents[1] / "python"
sys.path.insert(0, str(API))


def prepare(work):
    from jamsil import replay
    from live_forecast import live_prediction, train_live
    from parking_store import KST, LOT_NAMES, record

    end = datetime.now(KST).replace(microsecond=0)
    # Isolated synthetic fixture for exercising the real DB, model and response path.
    for i in range(21 * 96):
        at = end - timedelta(minutes=15*i)
        record([{"parkinglotname": name, "capacity": cap,
                 "available": round(cap * (0.55 + 0.25 * math.cos(i * math.tau / 96 + j)))}
                for j, (name, cap) in enumerate(zip(LOT_NAMES, (64, 356, 123, 131)))], at)
    train_live()
    cases = {"demo": [], "live": []}
    for h in range(1, 9):
        cases["live"].append({"query": f"source=live&hours={h}", "expected": live_prediction(h, end)})
        for d in range(1, 31):
            day = datetime(2026, 6, d).date()
            cases["demo"].append({"query": f"source=demo&day={day}&hours={h}", "expected": replay(h, day)})
    for source, rows in cases.items():
        (work / f"{source}.json").write_text(json.dumps(rows, allow_nan=False), encoding="utf-8")
    return cases


def run_k6(source, level, port, work):
    args = ["k6", "run", "--quiet", "--no-usage-report",
            "-e", f"port={port}", "-e", f"source={source}", "-e", f"level={level}",
            "-e", f"cases={work / (source + '.json')}", str(HERE / "forecast.js")]
    result = subprocess.run(args, text=True, stdout=subprocess.PIPE, timeout=65)
    print(result.stdout.strip(), flush=True)
    rows = [json.loads(line.removeprefix("K6_RESULT ")) for line in result.stdout.splitlines()
            if line.startswith("K6_RESULT ")]
    if result.returncode not in (0, 99) or len(rows) != 1:
        raise RuntimeError(f"k6 {source} {level} stopped ({result.returncode})")
    row = rows[0]
    row["passed"] = (result.returncode == 0 and row["checked"] == row["requests"]
                     and row["requests"] >= row["cases"] and row["invalid"] == row["failures"] == 0
                     and row["p95_ms"] < row["p95"])
    return row


def run(work, sock, preflight):
    os.environ.update(FLOW_DB_PATH=str(work / "fixture.sqlite3"), PARKINGLOT_SOURCE_URL="disabled",
                      NO_PROXY="127.0.0.1", no_proxy="127.0.0.1")
    cases = prepare(work)
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
    command = [sys.executable, "-m", "uvicorn", "router:app", "--fd", str(sock.fileno()),
               "--workers", "1", "--no-access-log"]
    server = subprocess.Popen(command, cwd=API, pass_fds=(sock.fileno(),))
    opener = build_opener(ProxyHandler({}))
    url = f"http://127.0.0.1:{port}"
    try:
        for _ in range(100):
            if server.poll() is not None:
                raise RuntimeError("FastAPI exited during startup")
            try:
                with opener.open(url + "/health", timeout=1):
                    break
            except OSError:
                time.sleep(0.1)
        else:
            raise TimeoutError("FastAPI startup timed out")
        for rows in cases.values():
            for c in rows:
                with opener.open(url + "/parkinglot/predict?" + c["query"], timeout=3) as response:
                    if json.load(response)["data"] != c["expected"]:
                        raise ValueError(c["query"])
        print("Preflight passed: 240 demo and 8 four-lot fixture responses.", flush=True)
        if preflight:
            return []
        return [run_k6(source, level, port, work) for source in ("demo", "live")
                for level in ("medium", "high", "stress", "recovery")]
    finally:
        server.terminate()
        server.wait(timeout=10)


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--preflight", action="store_true", help="only check 248 HTTP responses")
    args = parser.parse_args()
    env = {key: version(key) for key in ("fastapi", "uvicorn", "scikit-learn")}
    env.update(python=platform.python_version(), platform=platform.platform(), cpus=os.cpu_count())
    if not args.preflight:
        env["k6"] = subprocess.check_output(["k6", "version"], text=True).strip()
    print("TEST_ENV " + json.dumps(env), flush=True)
    with tempfile.TemporaryDirectory() as directory, socket.socket() as s:
        results = run(Path(directory), s, args.preflight)
    if not all(r["passed"] for r in results):
        raise SystemExit("One or more phases failed")
