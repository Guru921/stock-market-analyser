# Stock Market Analyser — Complete Product Blueprint
**Version:** 0.1 (Pre-Development Draft)
**Status:** Awaiting approval before development begins
**Date:** May 2026

---

## 1. Core Identity

### What It Is
A **local-first, privacy-first stock portfolio tracker** for Indian retail investors. Your financial data lives in a SQLite database on your own machine and never touches a server. Market prices are fetched on-demand from public APIs — not your account, not your holdings.

### The One-Line Pitch
> "Track your NSE/BSE portfolio, calculate real P&L, and never share your broker credentials with anyone."

### What Makes It Different
| Dimension | Everyone Else | This Tool |
|---|---|---|
| Data location | Cloud / broker servers | SQLite on your disk |
| Auth required | Broker login | None |
| Setup time | 2-5 min (sign-up) or hours (Docker) | < 2 min (run exe) |
| Price model | Free with data harvesting or monthly sub | ₹1,500 one-time |
| India tax support | None or partial | LTCG/STCG from day 1 |

---

## 2. Target Users

### Primary: Indian Retail Investor
- Invests in 5-30 NSE/BSE stocks, some MFs
- Has accounts across 2+ brokers (Zerodha + Groww is common)
- Frustrated with switching between apps to see consolidated P&L
- Not technical — cannot run Docker or self-host anything

### Secondary: Privacy-Focused Long-Term Investor
- Read about fintech data breaches
- Refused to link broker accounts to third-party apps
- Currently uses Excel/Google Sheets — wants something better
- Will pay for the right tool

### Tertiary: FIRE-Pursuing Investor
- Tracks net worth obsessively
- Wants XIRR, asset allocation, withdrawal simulation
- Technical enough to appreciate a local SQLite database

---

## 3. Architecture

### Technology Stack

```
┌─────────────────────────────────────────────┐
│                  UI Layer                    │
│  React (with Vite) — single-page app        │
│  Tailwind CSS for styling                    │
│  Recharts for portfolio charts               │
└─────────────────────┬───────────────────────┘
                      │
┌─────────────────────▼───────────────────────┐
│                 App Layer                    │
│  Tauri (Rust backend + WebView)             │
│  OR: Electron (simpler, larger binary)      │
│  OR: V1 = Local HTML + Flask (fastest ship) │
└─────────────────────┬───────────────────────┘
                      │
┌─────────────────────▼───────────────────────┐
│               Data Layer                     │
│  SQLite database (local file)               │
│  better-sqlite3 (Node) or rusqlite (Rust)   │
└─────────────────────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────┐
│             Price Fetch Layer                │
│  Yahoo Finance API (no key, NSE/BSE tickers)│
│  Alpha Vantage (fallback, free tier)        │
│  Fetch on-demand — NEVER auto-sync          │
└─────────────────────────────────────────────┘
```

### Architecture Decision: V1 Approach
**Chosen: Python (Flask) backend + React frontend + SQLite**

Rationale:
- Flask: 10 lines to a working API server running locally
- React: Fast UI development, good charting libraries
- SQLite: Zero configuration, ships as a single file
- Tauri/Electron: Phase 2 — wrap the working web app later
- Ship in 7 days, not 30

### Privacy Architecture
```
User's Machine
├── app.db (SQLite — all holdings, transactions, notes)
│   ├── Never uploaded
│   ├── Never synced
│   └── Belongs to user
│
└── Price Fetch (on user click only)
    ├── GET https://query1.finance.yahoo.com/v8/finance/chart/{ticker}.NS
    ├── No personal data in request
    ├── Price data cached in memory only (not stored in DB)
    └── User controls when to refresh
```

---

## 4. Database Schema

### SQLite Tables

```sql
-- All holdings across brokers
CREATE TABLE holdings (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    ticker      TEXT NOT NULL,           -- e.g., "RELIANCE", "HDFCBANK"
    exchange    TEXT DEFAULT 'NSE',      -- NSE | BSE
    broker      TEXT,                    -- e.g., "Zerodha", "Groww", "Manual"
    quantity    REAL NOT NULL,
    avg_buy_price REAL NOT NULL,         -- Cost of acquisition (weighted avg)
    notes       TEXT,                    -- User notes ("Bought for long term")
    tags        TEXT,                    -- JSON array: ["bluechip", "core"]
    created_at  TEXT DEFAULT (datetime('now')),
    updated_at  TEXT DEFAULT (datetime('now'))
);

-- Individual transactions (source of truth for LTCG/STCG)
CREATE TABLE transactions (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    holding_id      INTEGER REFERENCES holdings(id),
    ticker          TEXT NOT NULL,
    type            TEXT NOT NULL,      -- BUY | SELL | BONUS | SPLIT | DIVIDEND
    quantity        REAL NOT NULL,
    price           REAL NOT NULL,      -- Per unit price
    brokerage       REAL DEFAULT 0,
    stt             REAL DEFAULT 0,     -- Securities Transaction Tax
    other_charges   REAL DEFAULT 0,     -- SEBI charges, stamp duty, GST on brokerage
    total_cost      REAL,               -- Computed: (qty * price) + all charges
    date            TEXT NOT NULL,      -- ISO 8601 date
    notes           TEXT,
    created_at      TEXT DEFAULT (datetime('now'))
);
```

### Architecture Note: Transactions as Source of Truth

The app never directly stores "you own 10 shares of RELIANCE." Instead it stores **every buy and sell event**, then *calculates* current holdings from that history.

```
Transactions Table  →  Holdings are calculated from this
────────────────────────────────────────────────────────
BUY  RELIANCE  5 shares @ ₹2,200  on 2023-01-10
BUY  RELIANCE  5 shares @ ₹2,600  on 2024-03-15
────────────────────────────────────────────────────────
Result: 10 shares, avg cost = ₹2,400
```

If only the aggregated holding were stored, the purchase dates would be lost — and **without dates, LTCG/STCG is impossible to calculate.**

| Feature | Why it needs transaction history |
|---|---|
| Avg buy price | Weighted average across multiple buys |
| LTCG/STCG classification | Needs the exact purchase date of each lot |
| P&L on partial sells | FIFO: which shares did you sell — oldest first? |
| Dividend income | Separate cash flow entry per dividend received |
| Bonus/split handling | Quantity changes without cost change |
| Tax report for ITR | CA needs full ledger, not just current holdings |

**Practical example — selling 3 shares of RELIANCE:**
- Without history → app cannot determine which lot (2023 or 2024)
- With history → FIFO applies: 3 shares from the 2023 lot → LTCG (held > 12 months)

Without transaction history the LTCG/STCG engine is broken by design. The `transactions` table is therefore **V1 infrastructure**, not a V2 feature. The user-facing UI to *browse and filter* that history is V2 (see Section 5.7).

```sql
-- Portfolio snapshots (for net worth over time chart)
CREATE TABLE snapshots (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    snapshot_date   TEXT NOT NULL,
    total_invested  REAL,
    total_current   REAL,               -- Fetched at snapshot time
    total_pnl       REAL,
    created_at      TEXT DEFAULT (datetime('now'))
);

-- Price cache (session-only, but stored for last-refresh display)
CREATE TABLE price_cache (
    ticker          TEXT PRIMARY KEY,
    exchange        TEXT,
    current_price   REAL,
    change_pct      REAL,
    last_fetched    TEXT               -- datetime
);

-- App settings
CREATE TABLE settings (
    key     TEXT PRIMARY KEY,
    value   TEXT
);
```

---

## 5. Feature Specification

### Core Engine (Invisible but Critical)
These are not UI features — they are the logic that powers everything else. All are V1 requirements.

- **Transaction ledger as source of truth** — every holding is calculated from buy/sell events, never stored directly (see Section 4 architecture note)
- **FIFO lot matching** — when you sell, oldest shares are sold first; required for correct LTCG/STCG classification per lot
- **Weighted average cost calculation** — avg buy price recalculates every time a BUY is added
- **Holding period tracker** — tracks the exact date of each purchase lot for tax classification

---

### V1 Features — Must Ship

#### 5.1 Add Transaction
What the user does: clicks Add → fills a form → holding updates automatically.

**Fields:**
- Ticker symbol (with NSE/BSE autocomplete from bundled list)
- Exchange (NSE / BSE)
- Transaction type (BUY / SELL / DIVIDEND / BONUS / SPLIT)
- Broker name (Zerodha, Groww, Angel, Manual — free text)
- Quantity
- Price per share
- Date of transaction
- Brokerage charged (₹)
- STT charged (₹) — optional
- Notes (free text)

**Validation:**
- Date cannot be future
- Quantity and price must be positive
- SELL quantity cannot exceed current holding

---

#### 5.2 Portfolio Dashboard
The first screen. One glance gives the full picture.

**Summary cards at top:**
- Total portfolio current value
- Total amount invested (cost basis)
- Unrealised P&L in ₹
- Unrealised P&L in %
- Today's change in ₹ (after price refresh)

**Holdings table below:**
- Ticker, Exchange, Broker
- Quantity held
- Average buy price
- Current price (fetched on demand)
- Current value
- Unrealised P&L (₹)
- Unrealised P&L (%)
- Day change %
- Holding period (e.g. 2y 3m)
- Tax type badge — LTCG or STCG
- Sortable by any column
- Search/filter by ticker name

```
┌────────────────────────────────────────────────────┐
│  Total Portfolio Value       ₹12,45,320            │
│  Total Invested              ₹10,00,000            │
│  Unrealised P&L              ₹2,45,320 (+24.53%)  │
│  Today's Change              ₹3,200 (+0.26%)       │
└────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│ Holdings Table                                          │
├────────┬──────┬────────┬──────────┬────────┬──────────┤
│ Stock  │ Qty  │ Avg CP │ Curr P   │ P&L    │ P&L %    │
├────────┼──────┼────────┼──────────┼────────┼──────────┤
│ RELI   │  10  │ 2,400  │  2,850   │+4,500  │ +18.75%  │
│ HDFC   │   5  │ 1,600  │  1,720   │  +600  │  +7.50%  │
└────────┴──────┴────────┴──────────┴────────┴──────────┘
```

---

#### 5.3 Live Price Fetch (Manual Only)
- User clicks "Refresh Prices" button — never auto-refreshes
- Fetches from Yahoo Finance public API (no key needed)
- NSE format: `RELIANCE.NS` / BSE format: `500325.BO`
- Shows last fetched time
- If fetch fails — shows last cached price with timestamp
- 300ms delay between requests to avoid rate limiting
- No personal data sent in the request — only ticker symbol

---

#### 5.4 P&L Calculation Engine
Calculated per holding and for the total portfolio:

| Metric | Formula |
|---|---|
| Total Invested | SUM(qty × price + brokerage) across all BUY transactions |
| Current Value | qty × current price |
| Unrealised P&L | current value − total invested |
| Unrealised P&L % | (P&L ÷ total invested) × 100 |
| Day Change | qty × (current price − previous close) |

---

#### 5.5 LTCG / STCG Tax Classification
- Each holding's purchase date is compared to today
- Held **≥ 12 months** → LTCG (green badge)
- Held **< 12 months** → STCG (orange badge)
- LTCG tax rate: 12.5% on gains above ₹1,25,000/year (Budget 2024)
- STCG tax rate: 20% flat
- Estimated tax shown per holding
- LTCG exemption tracker: shows how much of your ₹1.25L is used

---

#### 5.6 Transaction History View
Full ledger of every transaction ever entered.

**Note:** The `transactions` table is V1 infrastructure (the P&L engine reads from it directly — see Section 4). This feature is the user-facing UI on top of that data.

- Sortable by date, ticker, type
- Filter by: ticker / broker / transaction type / date range
- Shows: date, ticker, type, qty, price, brokerage, total cost, notes
- Delete individual transactions
- Editing a transaction recalculates all holdings instantly

---

#### 5.7 Export
- **Export CSV** — all holdings with current price, P&L, tax type
- **Export JSON** — full data dump including transactions (for backup)
- One-click download, no server involved

**CSV format:**
```
Ticker,Exchange,Broker,Quantity,Avg Buy Price,Current Price,Current Value,Unrealised P&L,P&L%,Tax Type,Notes
RELIANCE,NSE,Zerodha,10,2400,2850,28500,4500,18.75%,LTCG,Long-term core holding
```

---

#### 5.8 Settings
- Show local database file path ("Your data is stored at: ~/portfolio.db")
- Light / dark mode toggle
- Clear all data option (with confirmation)
- App version info
- Disclaimer: "Personal tracking tool, not investment advice"

---

### V2 Features — Post Launch

#### 5.9 Tax Report (PDF Export)
- LTCG/STCG breakdown by financial year (Apr–Mar)
- Realised gains from SELL transactions
- ₹1.25L exemption consumed vs remaining
- Estimated tax liability total
- Exportable as PDF for CA or ITR filing

#### 5.10 Portfolio Charts
- Portfolio value over time (area chart using saved snapshots)
- Asset allocation pie chart (by stock / by sector)
- Broker-wise breakdown
- Holding period distribution bar chart

#### 5.11 Corporate Actions
- **Bonus shares** — e.g. 1:1 bonus doubles quantity, halves cost basis
- **Stock splits** — e.g. 10:1 split multiplies quantity, divides price
- **Rights issue** — new shares at discounted price
- All handled as special transaction types that auto-adjust holdings

#### 5.12 Mutual Fund NAV Support
- Fetch NAV from AMFI India public API (free, updated daily)
- Add MF units like stocks — scheme name, units, avg NAV
- Separate table from equity holdings

#### 5.13 Watchlist
- Track stocks not yet bought
- Add target price and notes ("watching for dip to ₹2,200")
- Shows current price vs your target

#### 5.14 Dividend Tracker
- Log dividends received per stock
- Separate from capital gains
- Annual dividend income total
- Yield calculation per holding

#### 5.15 XIRR Calculator
- Extended Internal Rate of Return — accounts for timing of each cash flow
- More accurate than simple P&L% for long-term investors
- Calculated per holding and for total portfolio

#### 5.16 Sovereign Gold Bonds (SGB)
- Manual price entry (no public API covers SGBs)
- Tracks units, issue price, maturity date
- Shows current gold price for reference

#### 5.17 Multi-Broker Consolidated View
- Filter portfolio by broker
- See how much is in Zerodha vs Groww vs Angel
- Broker-wise P&L breakdown

#### 5.18 Portfolio Snapshots
- Save a snapshot of total portfolio value on any day
- Powers the "portfolio value over time" chart
- Auto-snapshot on every price refresh (optional)

---

## 6. UI/UX Design Principles

### Design Philosophy
- **Zerodha Kite console** aesthetic — clean, data-dense, dark-mode-capable
- **No onboarding wizard** — first screen is the empty dashboard with "Add Your First Stock" CTA
- **Keyboard-friendly** — Tab through form fields, Enter to submit, Escape to close modal
- **Mobile-responsive** — works in browser on phone (Tauri version is desktop-only in V1)

### Color System
```
Background:   #0D0F14  (dark) / #F5F6FA (light)
Surface:       #16181F  (dark) / #FFFFFF (light)
Primary:       #2196F3  (blue — fetch/action buttons)
Success:       #4CAF50  (green — gains)
Error:         #F44336  (red — losses)
Warning:       #FF9800  (orange — STCG flag)
Text Primary:  #E8EAED  (dark) / #1A1A2E (light)
```

### Key UX Decisions
1. **Prices are never auto-refreshed.** User must click "Refresh Prices." Prevents accidental API hammering and reinforces privacy-first philosophy.
2. **No account required.** App opens directly to dashboard. No sign-up, no email.
3. **Ticker autocomplete from offline list.** NSE/BSE ticker list bundled in app — no API call for stock discovery.
4. **Clear data ownership.** Settings screen shows: "Your data is stored at: C:\Users\name\stock-analyser\portfolio.db" with a button to open folder.

---

## 7. Technical Implementation Plan

### V1 Stack (Confirmed)
```
Frontend:    React 18 + Vite + Tailwind CSS + Recharts
Backend:     Python 3.11 + Flask + Flask-CORS
Database:    SQLite 3 (via Python sqlite3 stdlib)
Price API:   Yahoo Finance (yfinance library as abstraction)
Packaging:   PyInstaller (creates .exe for Windows, app for macOS)
```

### File Structure
```
stock-market-analyser/
├── backend/
│   ├── app.py                 # Flask app entry point
│   ├── database.py            # SQLite connection + migrations
│   ├── models/
│   │   ├── holding.py
│   │   └── transaction.py
│   ├── routes/
│   │   ├── holdings.py        # CRUD routes
│   │   ├── prices.py          # Yahoo Finance fetch
│   │   └── export.py          # CSV/JSON export
│   ├── services/
│   │   ├── pnl.py             # P&L calculation engine
│   │   ├── tax.py             # LTCG/STCG calculation
│   │   └── price_fetcher.py   # Yahoo Finance adapter
│   └── data/
│       └── tickers.json       # Bundled NSE/BSE ticker list
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── components/
│   │   │   ├── Dashboard.jsx
│   │   │   ├── HoldingsTable.jsx
│   │   │   ├── AddStockModal.jsx
│   │   │   ├── PriceRefreshButton.jsx
│   │   │   └── ExportButton.jsx
│   │   ├── hooks/
│   │   │   ├── useHoldings.js
│   │   │   └── usePrices.js
│   │   └── utils/
│   │       └── formatters.js
│   └── package.json
│
├── portfolio.db               # Created on first run (user's data)
├── requirements.txt
├── run.bat                    # Windows: start backend + open browser
├── run.sh                     # macOS/Linux: same
└── README.md
```

### API Routes (Flask)
```
GET    /api/holdings           # All holdings with P&L
POST   /api/holdings           # Add new holding/transaction
PUT    /api/holdings/:id       # Update holding
DELETE /api/holdings/:id       # Delete holding

GET    /api/transactions       # Full transaction history
POST   /api/transactions       # Add transaction (BUY/SELL/etc)

GET    /api/prices             # Fetch current prices for all holdings
GET    /api/prices/:ticker     # Fetch price for one ticker

GET    /api/export/csv         # Download CSV
GET    /api/export/json        # Download JSON

GET    /api/settings           # App settings
PUT    /api/settings           # Update settings
```

---

## 8. Price Data Strategy

### Primary: Yahoo Finance (Free, No API Key)
```python
# NSE ticker format
ticker = "RELIANCE.NS"  # NSE
ticker = "500325.BO"    # BSE (using BSE code)

import yfinance as yf
stock = yf.Ticker(ticker)
info = stock.fast_info
price = info.last_price
change = info.last_volume  # use .history() for day change
```

**Coverage:**
- NSE stocks: Excellent (RELIANCE.NS, HDFCBANK.NS format)
- BSE stocks: Good (use numeric code + .BO)
- ETFs: Good (NIFTYBEES.NS etc.)
- SGBs: Poor (not available on Yahoo)
- Mutual funds: Poor (use NAV from AMFI instead)

### Fallback: AMFI NAV API (For Mutual Funds, Free)
```
https://www.amfiindia.com/spages/NAVAll.txt
```
Text file updated daily, contains NAV for all Indian mutual funds. Parse once per day.

### Fallback 2: NSE India Public API
```
https://www.nseindia.com/api/quote-equity?symbol=RELIANCE
```
Requires session headers (anti-bot), fragile. Use only if Yahoo fails.

---

## 9. Monetisation Plan

### V1: One-Time Payment
- **Price:** ₹1,499 (one-time, perpetual license)
- **Platform:** Gumroad or Payhip (India-friendly, supports UPI/cards)
- **What you get:** Desktop app download (.exe for Windows, .app for macOS)
- **No subscription. Ever.**

### Distribution Channels (Launch Week)
1. Reddit: r/IndiaInvestments, r/FIREIndia, r/IndianStockMarket
2. Twitter/X: #IndiaInvestments hashtag
3. IndiaInvestments Discord
4. ValueResearchOnline forums

### Validation Before Build (Day 1-2)
- Post landing page on Carrd.co / Framer
- "Coming soon — enter your email to get early access"
- Target: 50 email sign-ups in 48 hours = proceed to build
- Below 20 sign-ups = pivot

---

## 10. Risk Register

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Yahoo Finance rate limits | Medium | High | Cache prices, add delay between requests |
| Yahoo Finance API changes format | Medium | High | Abstract in price_fetcher.py, pin yfinance version |
| Indian ticker not found on Yahoo | Medium | Medium | Allow manual price entry as fallback |
| User loses portfolio.db file | Low | High | Export reminder in UI, warn on delete |
| Perfectionism delays launch | High | High | Hard cutoff: ship with V1 features only. No scope creep |
| NSE/BSE ticker data is stale | Medium | Low | Monthly ticker list update in app updates |
| SEBI classification of financial tool | Low | High | Clear disclaimer: "This is a personal tracking tool, not investment advice" |

---

## 11. Launch Checklist (Day 7)

- [ ] Dashboard shows portfolio summary
- [ ] Add stock modal works (manual entry)
- [ ] Price fetch works for NSE tickers
- [ ] P&L calculates correctly (tested with 5 known holdings)
- [ ] LTCG/STCG flags show correctly
- [ ] CSV export downloads correctly
- [ ] App starts with one click (run.bat / run.sh)
- [ ] Portfolio.db is created in user's home folder
- [ ] README has clear setup instructions (< 5 steps)
- [ ] Gumroad/Payhip payment link is live
- [ ] Reddit post is drafted and ready

---

## 12. Permanently Out of Scope

These will never be in this product — by design, not by deadline:
- Cloud sync or backup (privacy-first: your data stays on your machine)
- Broker API auto-import (Zerodha/Groww SmartAPI)
- Stock recommendations or buy/sell signals
- Options / F&O tracking
- Technical analysis charts
- Multi-user or family sharing
- Mobile app (V1 desktop only)
- Portfolio backtesting

---

## 13. Success Metrics

| Metric | Target (Day 30) |
|---|---|
| Email sign-ups (pre-launch) | 50+ |
| Paid customers | 25+ |
| Revenue | ₹37,500+ |
| GitHub stars (if OSS) | 100+ |
| Reddit upvotes on launch post | 200+ |
| Support tickets about data privacy | 0 |

---

**Status:** Ready for development upon approval.
**Next step:** Reply "approved" to begin scaffold generation.
