// Only the disposable FastAPI instance launched by run_forecast.py is a target.
import http from "k6/http";
import exec from "k6/execution";
import { check, sleep } from "k6";
import { SharedArray } from "k6/data";

const levels = {
  medium: { vus: 50, duration: "30s", p95: 500, failure: 0.01 },
  high: { vus: 150, duration: "30s", p95: 800, failure: 0.02 },
  stress: { vus: 300, duration: "30s", p95: 800, failure: 0.02 },
  recovery: { vus: 10, duration: "15s", p95: 500, failure: 0.01 },
};
const { source, level, port } = __ENV;
const plan = levels[level];
if (!plan || !["demo", "live"].includes(source) || !/^\d+$/.test(port)) {
  throw new Error("Run python loadtest/k6/run_forecast.py");
}
const cases = new SharedArray(source, () => JSON.parse(open(__ENV.cases)));
export const options = {
  scenarios: {
    forecast: {
      executor: "constant-vus", vus: plan.vus, duration: plan.duration, gracefulStop: "6s",
    },
  },
  maxRedirects: 0,
  summaryTrendStats: ["avg", "med", "p(95)", "p(99)", "max"],
  thresholds: {
    http_req_failed: ["rate<" + plan.failure],
    http_req_duration: ["p(95)<" + plan.p95],
    checks: ["rate==1"],
    iterations: ["count>=" + cases.length],
  },
};

function matches(response, expected) {
  if (response.status !== 200) return false;
  try {
    const data = response.json().data;
    return data.source === source && data.as_of === expected.as_of &&
      data.hours === expected.hours && data.lots.length === expected.lots.length &&
      data.lots.every((row, i) =>
        Object.entries(expected.lots[i]).every(([key, value]) => row[key] === value) &&
        (source === "demo" || !("actual_available" in row))
      );
  } catch (_) {
    return false;
  }
}

export default function () {
  const c = cases[exec.scenario.iterationInTest % cases.length];
  const result = http.get("http://127.0.0.1:" + port + "/parkinglot/predict?" + c.query,
    { timeout: "5s", tags: { name: "GET /parkinglot/predict", source, level } });
  check(result, { "200 and expected forecast for every lot": r => matches(r, c.expected) });
  sleep(0.2);
}

export function handleSummary(data) {
  const m = data.metrics;
  const timing = m.http_req_duration.values;
  const result = {
    source, level, ...plan, cases: cases.length,
    requests: m.http_reqs.values.count, rps: m.http_reqs.values.rate,
    failures: m.http_req_failed.values.passes, invalid: m.checks.values.fails,
    checked: m.checks.values.passes + m.checks.values.fails,
    p50_ms: timing.med, p95_ms: timing["p(95)"], p99_ms: timing["p(99)"],
    max_ms: timing.max,
  };
  return { stdout: "K6_RESULT " + JSON.stringify(result) + "\n" };
}
