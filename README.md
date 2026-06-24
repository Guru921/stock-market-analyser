# Stock Market Analyser

Local-first stock portfolio tracker for Indian NSE/BSE portfolios. No cloud. No login. No broker account needed.

**One-time download. Your data stays on your machine.**

Licensed under the MIT License for public/open-source use.

---

## Current Features

- Add stocks, ETFs, and mutual funds with cost basis, asset type, sector, broker, and notes
- Record `BUY`, `SELL`, and `DIVIDEND` transactions
- Manual price refresh through Yahoo Finance-style NSE/BSE symbols
- Offline SQLite database with cached price data
- Dashboard for current value, invested amount, unrealised P&L, dividend income, and leading sector
- Portfolio allocation chart and market pulse view
- Transaction history and stock detail panels
- Indicative LTCG/STCG tax report
- CSV, JSON, and locally generated PDF exports
- Zerodha tradebook CSV preview/import
- Watchlist with manual refresh
- Local AI analyst through Ollama or LM Studio, with deterministic risk alerts and offline fallback
- Ticker autocomplete for common NSE/BSE symbols
- Windows launcher plus macOS/Linux shell launcher

---

## Current Limitations

- Market-data support is focused on Indian NSE/BSE tickers. Global markets, multi-currency support, and FX conversion are not complete yet.
- Tax calculations are indicative and simplified. They are not a substitute for a CA/tax professional.
- Realized P&L still needs stronger FIFO lot-level accounting before tax-filing use.
- Mutual-fund NAV support is basic; dedicated AMFI NAV ingestion is still a roadmap item.
- AI summaries depend on a local Ollama or LM Studio model if you want full local analysis.

---

## Public Release / Privacy Notes

- This repository does **not** include your local portfolio database, broker CSV files, virtual environments, or build output.
- `portfolio.db`, `csv/*.csv`, `.env`, `node_modules`, Python virtual environments, and generated frontend builds are ignored by git.
- No telemetry or analytics are built into the app.
- The app makes external calls only when you manually refresh market prices or request online/news-backed analysis.
- This is a self-hosted analysis tool, not financial advice.

---

## Setup

**Requirements:** Python 3.11+ and Node.js 18+

### Windows

```powershell
git clone https://github.com/Guru921/stock-market-analyser.git
cd stock-market-analyser
.\run.ps1
```

You can also double-click `run.bat`.

### macOS / Linux

```bash
git clone https://github.com/Guru921/stock-market-analyser.git
cd stock-market-analyser
chmod +x run.sh
./run.sh
```

The launchers will:

1. Create a Python virtual environment and install backend dependencies
2. Install React/Vite/Tailwind dependencies on first run
3. Start the Flask backend on `http://localhost:5000`
4. Start the React frontend on `http://localhost:5173`

On macOS/Linux, open `http://localhost:5173` manually after the script starts.

---

## Manual Setup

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

```text
stock-market-analyser/
├── backend/
│   ├── app.py               — Flask application entry point
│   ├── database.py          — SQLite schema, migrations, and connection helpers
│   ├── requirements.txt     — Backend Python dependencies
│   ├── data/
│   │   └── tickers.json     — NSE/BSE ticker autocomplete list
│   ├── routes/              — API routes for holdings, prices, imports, exports, AI, analytics
│   └── app_services/        — Price fetching, P&L, tax, XIRR, and import helpers
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── components/      — Dashboard, holdings, import/export, AI analyst, watchlist
│   │   ├── hooks/           — Holdings and price hooks
│   │   └── utils/           — Formatting helpers
│   ├── package.json
│   └── vite.config.js
├── portfolio.db             — Local user data, auto-created and ignored by git
├── run.bat                  — Windows launcher
├── run.ps1                  — Windows PowerShell launcher
├── run.sh                   — macOS/Linux launcher
└── README.md
```

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Backend health/version check |
| GET | `/api/holdings` | Holdings, portfolio totals, dividend income, and sector allocation |
| POST | `/api/holdings/transaction` | Add `BUY`, `SELL`, or `DIVIDEND` transaction |
| DELETE | `/api/holdings/all` | Delete all holdings and transactions |
| DELETE | `/api/holdings/:id` | Delete one holding and its transactions |
| GET | `/api/transactions` | All transactions |
| GET | `/api/transactions/:ticker` | Transaction history for one ticker |
| DELETE | `/api/transactions/:id` | Delete one transaction |
| POST | `/api/prices/refresh` | Refresh all holding/watchlist prices |
| GET | `/api/prices/:ticker` | Fetch one ticker price |
| GET | `/api/prices/cache` | View cached prices |
| GET | `/api/tickers/search?q=` | Ticker autocomplete |
| GET | `/api/export/csv` | Download CSV |
| GET | `/api/export/json` | Download JSON |
| GET | `/api/export/pdf` | Download local PDF portfolio report |
| POST | `/api/import/zerodha/preview` | Preview Zerodha tradebook CSV import |
| POST | `/api/import/zerodha/commit` | Import Zerodha tradebook CSV |
| GET | `/api/watchlist` | List watchlist items |
| POST | `/api/watchlist` | Add watchlist item |
| DELETE | `/api/watchlist/:id` | Delete watchlist item |
| POST | `/api/watchlist/refresh` | Refresh watchlist prices |
| GET | `/api/market/indices` | Fetch market index snapshot |
| GET | `/api/analytics/portfolio/history` | Portfolio history |
| GET | `/api/analytics/portfolio/xirr` | Portfolio XIRR |
| GET | `/api/analytics/stock/:ticker/xirr` | Stock-level XIRR |
| GET | `/api/analytics/stock/:ticker/history` | Stock-level history |
| GET | `/api/analytics/stock/:ticker/detail` | Stock detail analytics |
| GET | `/api/analytics/tax/report` | Indicative tax report |
| GET | `/api/ai/status` | Local AI provider status |
| PUT | `/api/ai/settings` | Save AI provider settings |
| POST | `/api/ai/analyze` | Generate local AI portfolio analysis |

---

## Tax Calculation Note

Tax estimates shown in the app are **indicative only**. The current implementation is useful for portfolio review, but it should not be used as a final tax filing statement without verification.

- **LTCG**: estimated for long-term gains using current app logic
- **STCG**: estimated for short-term gains using current app logic
- FIFO lot-level realized gain reporting is still a required improvement

**Not tax advice.** Consult a CA for actual filing.

---

## Roadmap

- [ ] FIFO lot matching and stronger realized P&L accounting
- [ ] Dedicated AMFI NAV support for mutual funds
- [ ] Global market support with exchange-aware symbols and multi-currency/FX handling
- [ ] Manual price override and richer price-source health checks
- [ ] Full JSON restore/import and backup workflow
- [ ] Broker importers beyond Zerodha
- [ ] Packaged desktop installer / executable
- [ ] Better code-splitting for smaller frontend production bundles

---

## License

MIT — free to use, modify, and distribute.
