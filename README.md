# Stock Market Analyser

Local-first Indian stock portfolio tracker. No cloud. No login. No broker account needed.

**One-time download. Your data never leaves your machine.**

Licensed under the MIT License for public/open-source use.

---

## Features (v1.1)

- Add stocks, ETFs, and mutual funds with cost basis, sector, broker, and notes
- Record BUY, SELL, and DIVIDEND cash flows
- Manual price refresh via Yahoo Finance (NSE + BSE)
- Dashboard: current value, invested, unrealised P&L, P&L %
- LTCG / STCG tax-type flags (< 12 months = STCG, ≥ 12 months = LTCG)
- Export portfolio to CSV, JSON, or a locally generated PDF report
- Local AI analyst via Ollama or LM Studio with deterministic risk alerts and offline fallback
- Allocation pie chart
- Ticker autocomplete (100+ NSE/BSE symbols)
- Fully offline — works without internet (except price refresh)

---

## Public Release Notes

- This repository does **not** include your local portfolio database, broker CSV files, virtual environments, or build output.
- `portfolio.db`, `csv/*.csv`, `.env`, `node_modules`, Python virtual environments, and generated frontend builds are ignored by git.
- Current market-data support is focused on Indian NSE/BSE tickers through Yahoo Finance-style symbols. Global markets are a roadmap item, not a completed feature yet.
- This is a self-hosted analysis tool, not financial advice.

---

## Setup — 4 Steps

**Requirements:** Python 3.11+ and Node.js 18+

### Windows
Double-click `run.bat`. It creates isolated dependencies, starts both local services, and opens the app.

### macOS / Linux
```bash
git clone <repo-url>
cd "Stock Market Analyser"
chmod +x run.sh
./run.sh
```

The script will:
1. Create a Python virtual environment and install Flask + yfinance
2. Install React/Vite/Tailwind via npm (first run only)
3. Start the Flask backend on `http://localhost:5000`
4. Open the React frontend at `http://localhost:5173`

> First run takes ~2 minutes (npm install). Subsequent starts take ~5 seconds.

---

## Manual Setup (if run.bat / run.sh fails)

```bash
# Terminal 1 — Backend
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate.bat
pip install -r requirements.txt
python app.py

# Terminal 2 — Frontend
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Architecture

```
Stock Market Analyser/
├── backend/
│   ├── app.py              — Flask application entry point
│   ├── database.py         — SQLite schema + connection
│   ├── requirements.txt    — Flask, Flask-CORS, yfinance
│   ├── data/
│   │   └── tickers.json    — NSE/BSE ticker autocomplete list
│   ├── routes/
│   │   ├── holdings.py     — CRUD for holdings + transactions
│   │   ├── prices.py       — Manual price refresh (Yahoo Finance)
│   │   ├── export.py       — CSV + JSON export
│   │   └── tickers.py      — Ticker search endpoint
│   └── services/
│       ├── price_fetcher.py — yfinance wrapper
│       ├── pnl.py           — P&L calculation
│       └── tax.py           — LTCG/STCG estimation
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── components/     — Dashboard, HoldingsTable, AddStockModal, etc.
│   │   ├── hooks/          — useHoldings, usePrices
│   │   └── utils/          — formatters (INR, %, dates)
│   ├── package.json
│   └── vite.config.js
├── portfolio.db            — Your data (auto-created, never synced)
├── run.bat                 — Windows one-click launcher
├── run.sh                  — macOS/Linux launcher
└── README.md
```

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/holdings` | All holdings with P&L |
| POST | `/api/holdings/transaction` | Add BUY or SELL |
| DELETE | `/api/holdings/:id` | Delete holding + transactions |
| GET | `/api/transactions/:ticker` | Transaction history |
| POST | `/api/prices/refresh` | Refresh all prices (manual) |
| GET | `/api/prices/:ticker` | Fetch one ticker price |
| GET | `/api/tickers/search?q=` | Ticker autocomplete |
| GET | `/api/export/csv` | Download CSV |
| GET | `/api/export/json` | Download JSON |
| GET | `/api/health` | Health check |

---

## Tax Calculation Note

Tax estimates shown in the app are **indicative only** — based on the first BUY date of each ticker:
- **LTCG** (≥ 12 months): 12.5% on gains above ₹1,25,000 annual exemption (post Budget 2024)
- **STCG** (< 12 months): 20% flat

**Not tax advice.** Consult a CA for actual filing.

---

## Privacy

- `portfolio.db` is created in your project folder
- No telemetry, no analytics, no external calls except Yahoo Finance during manual price refresh
- Yahoo Finance is used via the `yfinance` Python library (no API key required)

---

## Roadmap (v2)

- [ ] XIRR / CAGR calculation
- [ ] Dividend tracking
- [ ] Multiple portfolios (e.g., separate Zerodha / Groww portfolios)
- [ ] Import from broker statement (CSV)
- [ ] Historical P&L chart
- [ ] Screener-style filters
- [ ] PyInstaller `.exe` / `.app` for zero-setup distribution

---

## License

MIT — free to use, modify, and distribute.
