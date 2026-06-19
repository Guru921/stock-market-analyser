"""Local AI analyst with deterministic risk alerts and optional Yahoo news context."""
import json
import requests
from flask import Blueprint, jsonify, request
from database import get_connection

ai_bp = Blueprint("ai", __name__)


def _settings(conn):
    values = {r["key"]: r["value"] for r in conn.execute(
        "SELECT key,value FROM settings WHERE key LIKE 'ai_%'"
    ).fetchall()}
    return {"provider": values.get("ai_provider", "ollama"),
            "base_url": values.get("ai_base_url", "http://127.0.0.1:11434").rstrip("/"),
            "model": values.get("ai_model", "llama3.2")}


def _portfolio_context(conn):
    rows = [dict(r) for r in conn.execute("""
        SELECT h.ticker,h.exchange,h.quantity,h.avg_buy_price,COALESCE(h.sector,'Unclassified') sector,
               COALESCE(h.asset_type,'STOCK') asset_type,COALESCE(pc.current_price,h.avg_buy_price) current_price
        FROM holdings h LEFT JOIN price_cache pc ON pc.ticker=h.ticker WHERE h.quantity>0
    """).fetchall()]
    total = sum(float(r["quantity"]) * float(r["current_price"]) for r in rows)
    for r in rows:
        value = float(r["quantity"]) * float(r["current_price"])
        r["value"] = round(value, 2)
        r["weight_pct"] = round(value / total * 100, 2) if total else 0
    return rows, total


def _risk_alerts(rows):
    alerts = []
    for row in sorted(rows, key=lambda x: x["weight_pct"], reverse=True):
        if row["weight_pct"] >= 25:
            alerts.append({"severity": "high", "message": f'{row["ticker"]} is {row["weight_pct"]:.1f}% of the portfolio.'})
    sectors = {}
    for row in rows:
        sectors[row["sector"]] = sectors.get(row["sector"], 0) + row["weight_pct"]
    for sector, weight in sorted(sectors.items(), key=lambda x: x[1], reverse=True):
        if sector != "Unclassified" and weight >= 40:
            alerts.append({"severity": "medium", "message": f'{sector} exposure is {weight:.1f}%.'})
    if len(rows) < 5 and rows:
        alerts.append({"severity": "medium", "message": "Fewer than five positions creates high concentration risk."})
    if not rows:
        alerts.append({"severity": "info", "message": "Add holdings before running portfolio analysis."})
    return alerts


def _news(tickers):
    items = []
    for ticker in tickers[:8]:
        try:
            r = requests.get("https://query1.finance.yahoo.com/v1/finance/search",
                             params={"q": ticker, "quotesCount": 0, "newsCount": 2}, timeout=6,
                             headers={"User-Agent": "Mozilla/5.0"})
            for item in (r.json().get("news") or []):
                items.append({"ticker": ticker, "title": item.get("title"), "publisher": item.get("publisher"),
                              "link": item.get("link")})
        except Exception:
            continue
    return items


def _call_model(cfg, prompt):
    if cfg["provider"] == "lmstudio":
        r = requests.post(f'{cfg["base_url"]}/v1/chat/completions', json={"model": cfg["model"],
            "messages": [{"role": "system", "content": "You are a cautious portfolio risk analyst. Never give buy/sell instructions."},
                         {"role": "user", "content": prompt}], "temperature": 0.2}, timeout=120)
        r.raise_for_status()
        return r.json()["choices"][0]["message"]["content"]
    r = requests.post(f'{cfg["base_url"]}/api/chat', json={"model": cfg["model"], "stream": False,
        "messages": [{"role": "system", "content": "You are a cautious portfolio risk analyst. Never give buy/sell instructions."},
                     {"role": "user", "content": prompt}]}, timeout=120)
    r.raise_for_status()
    return r.json()["message"]["content"]


@ai_bp.get("/api/ai/status")
def status():
    conn = get_connection(); cfg = _settings(conn); conn.close()
    models = []
    try:
        endpoint = "/api/tags" if cfg["provider"] == "ollama" else "/v1/models"
        response = requests.get(cfg["base_url"] + endpoint, timeout=2)
        response.raise_for_status()
        payload = response.json()
        if cfg["provider"] == "ollama":
            models = [m.get("name") or m.get("model") for m in payload.get("models", [])]
        else:
            models = [m.get("id") for m in payload.get("data", [])]
        ok = cfg["model"] in models
    except Exception:
        ok = False
    return jsonify({**cfg, "available": ok, "models": [m for m in models if m]})


@ai_bp.put("/api/ai/settings")
def save_settings():
    data = request.get_json(force=True)
    provider = data.get("provider", "ollama").lower()
    if provider not in ("ollama", "lmstudio"):
        return jsonify({"error": "provider must be ollama or lmstudio"}), 400
    defaults = {"ollama": "http://127.0.0.1:11434", "lmstudio": "http://127.0.0.1:1234"}
    values = {"ai_provider": provider, "ai_base_url": data.get("base_url") or defaults[provider],
              "ai_model": data.get("model") or "llama3.2"}
    conn = get_connection()
    for key, value in values.items():
        conn.execute("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", (key, value))
    conn.commit(); conn.close()
    return jsonify({"status": "saved"})


@ai_bp.post("/api/ai/analyze")
def analyze():
    data = request.get_json(silent=True) or {}
    conn = get_connection(); cfg = _settings(conn); rows, total = _portfolio_context(conn); conn.close()
    alerts = _risk_alerts(rows)
    news = _news([r["ticker"] for r in rows]) if data.get("include_news", True) else []
    prompt = ("Summarize portfolio composition, notable risks, and questions to investigate. Separate facts from inference. "
              "Do not repeat, calculate, round, or invent any numeric values; the application displays verified numbers separately. "
              "Use concise headings. This is analysis, not investment advice.\nPortfolio:\n" +
              json.dumps({"total_value": total, "positions": rows, "rule_alerts": alerts, "news_headlines": news}, ensure_ascii=False))
    try:
        summary = _call_model(cfg, prompt)
        model_used = cfg["model"]
    except Exception as exc:
        summary = "Local model unavailable. Deterministic concentration alerts are still shown below. Start Ollama or LM Studio and verify the configured model."
        model_used = None
    return jsonify({"summary": summary, "alerts": alerts, "news": news, "model": model_used,
                    "disclaimer": "Informational analysis only; not investment or tax advice."})
