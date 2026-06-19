# Competitive Research: Portfolio Tracker Market
**Project:** Stock Market Analyser (Local-First, Privacy-First)
**Date:** May 2026
**Scope:** Indian retail investor market — NSE/BSE focused tools + global alternatives

---

## 1. Indian Broker-Native Apps

### 1.1 Zerodha Kite
**Type:** Broker-native trading + portfolio app
**URL:** kite.zerodha.com

**Features:**
- Real-time portfolio view (holdings + P&L)
- Advanced charting (TradingView-based)
- Order management (market, limit, SL, SL-M)
- F&O trading and option chain
- GTT (Good Till Triggered) orders
- Console (separate dashboard for P&L, tax P&L, reports)
- Kite Connect API (paid, developer access)

**Strengths:**
- Seamless for existing Zerodha users
- Real-time data from NSE/BSE
- Console provides FIFO/LIFO P&L breakdown
- Well-designed mobile + web app

**Critical Weaknesses (user-reported):**
- Requires full broker login — portfolio data lives on Zerodha's servers
- Only tracks stocks held in Zerodha Demat — cannot consolidate multi-broker holdings
- No "what-if" analysis or portfolio simulation
- No personal notes or tags per holding
- Console P&L is FIFO only — can't model LTCG vs STCG scenarios
- No export to spreadsheet in real-time
- Cannot track physical gold, unlisted shares, or SGBs

**Privacy Model:** Full broker account access required. Data stored on Zerodha servers.

---

### 1.2 Groww
**Type:** Broker + investment platform
**URL:** groww.in
**Users:** 1.4 crore active customers (India's largest stock broker by active NSE users as of June 2025)

**Features:**
- Stocks, MFs, US Stocks, ETFs, IPOs, Bonds, F&O
- Portfolio overview with returns
- SIP management
- Option chain + scalper mode
- Intraday + delivery

**Strengths:**
- Extremely clean, beginner-friendly UI
- All instruments in one app
- Free account opening

**Critical Weaknesses:**
- Same privacy problem as Zerodha — broker login required
- Portfolio locked to Groww holdings only
- Limited fundamental analysis
- No consolidated view for multi-broker portfolios
- Users report poor customer support for complex issues

**Privacy Model:** Cloud-stored. Requires Demat account with Groww.

---

### 1.3 ET Money
**Type:** Investment + financial tracking app
**URL:** etmoney.com

**Features:**
- Mutual fund investments
- Smart Deposit, credit cards, loans
- Portfolio health check
- Insurance management
- Tax filing assistance

**Strengths:**
- All-in-one financial app
- Tax P&L reports
- Net Worth tracking

**Critical Weaknesses:**
- Requires SMS read access or bank statement upload to track stocks
- Privacy concerns widely reported on Reddit — reads SMS/bank data
- Stock portfolio tracking is secondary to MF focus
- Shut down direct stock trading in 2022

**Privacy Model:** Cloud-based. Requests SMS access and bank data permissions.

---

## 2. Indian Research & Tracking Platforms

### 2.1 Tickertape (by Smallcase)
**Type:** Portfolio tracker + research tool
**URL:** tickertape.in
**Downloads:** 65L+, App rating 4.2

**Features:**
- 1-tap portfolio import (via Smallcase/broker link)
- XIRR calculation and comparison
- 1-year price forecast (analyst consensus)
- Diversification score
- Red flag identification
- Alerts on investments
- Stock screener (India + US)
- MF screener
- Market Mood Index (MMI)
- US stocks and ETFs

**Strengths:**
- Best-in-class research tools
- Portfolio import is genuinely fast
- India-specific (NSE/BSE) + US markets
- Free tier is generous

**Critical Weaknesses:**
- Requires linking broker account for auto-import
- Manual entry is cumbersome for large portfolios
- Data lives on Tickertape/Smallcase servers
- Premium features paywalled
- No offline mode
- XIRR only — no custom P&L models

**Privacy Model:** Cloud-based. Broker linking required for auto-import.

---

### 2.2 Tijori Finance
**Type:** Research + portfolio tracker (premium)
**URL:** tijorifinance.com

**Features:**
- Portfolio tracking with timeline
- Ideas dashboard (promoter buying, whale activity, mergers, capex)
- Stock screener with advanced filters
- WhatsApp real-time alerts (via Tijori Alerts)
- Concall schedule tracker
- Market monitor (sector-level performance)
- Macro indicators

**Strengths:**
- Best research depth for serious investors
- Promoter + institutional activity tracking is unique
- Timeline feature shows all corporate events per stock

**Critical Weaknesses:**
- Not designed for casual users
- Expensive — premium pricing
- Cloud-based, portfolio data on servers
- No tax reporting

**Privacy Model:** Cloud-based. Portfolio synced to Tijori servers.

---

### 2.3 Ticker by Finology
**Type:** Stock analysis and screener (not a portfolio tracker)
**URL:** ticker.finology.in

**Features:**
- Fundamental analysis (financial statements, ratios)
- Peer comparison (up to 3 companies)
- Investment bundles (curated stock baskets)
- Sector analysis
- Super investor tracking
- IPO calendar

**Strengths:**
- Free forever for core features
- Best fundamental data for Indian stocks
- No broker login needed for research

**Critical Weaknesses:**
- NOT a portfolio tracker — no P&L, no holdings view
- No transaction management
- No returns calculation

**Privacy Model:** Research only — no personal portfolio data stored.

---

## 3. Global Alternatives

### 3.1 Ghostfolio (Open Source)
**Type:** Open-source, self-hosted wealth management
**URL:** ghostfol.io | github.com/ghostfolio/ghostfolio
**GitHub:** 8.5k stars, 1.2k forks, 691 releases, 284 contributors

**Features:**
- Create/update/delete transactions
- Multi-account management
- Portfolio performance: ROAI for Today, WTD, MTD, YTD, 1Y, 5Y, Max
- Various charts (performance, allocation)
- Static analysis — identifies concentration risk
- Import/export transactions (JSON)
- Dark mode, Zen mode
- Progressive Web App (mobile-first)
- Public API
- Docker self-hosting
- Anonymous sign-up (no email required for self-hosted)
- Multi-currency

**Tech Stack:**
- Frontend: Angular + Angular Material
- Backend: NestJS + PostgreSQL + Prisma + Redis
- Deployment: Docker Compose

**Pricing:**
- Self-hosted: Free (AGPL-3.0)
- Ghostfolio Premium (cloud): Subscription

**Strengths:**
- Best privacy model of any existing tool
- Open source — auditable code
- Multi-currency support
- Public API for automation
- Active community

**Critical Weaknesses for Indian Users:**
- Requires Docker + PostgreSQL + Redis — too complex for retail investors
- No NSE/BSE specific support out of the box
- No Indian tax (LTCG/STCG) calculations
- No SGB, unlisted shares, or smallcase support
- Yahoo Finance data source has gaps for Indian tickers (BSE symbols differ)
- Setup takes hours, not minutes
- No STT, SEBI charges breakdown

---

### 3.2 Sharesight
**Type:** Cloud portfolio tracker (commercial)
**URL:** sharesight.com
**Users:** 500,000+

**Features:**
- Track stocks, ETFs, funds in 60+ markets (includes NSE/BSE via Zerodha integration)
- 700,000+ instruments
- Dividend tracking and DRP handling
- Tax reporting (CGT)
- Performance reporting (TWRR)
- 200+ broker integrations (Zerodha supported)
- Diversification report
- Multi-portfolio (up to 10 in premium)
- Share access with accountant
- SOC 2 + GDPR compliant

**Pricing:**
- Free: 1 portfolio, 10 holdings
- Starter: $7/mo (30 holdings)
- Standard: $18/mo (unlimited)
- Premium: $23.25/mo (10 portfolios)

**Strengths:**
- Most mature portfolio tracker globally
- Zerodha broker integration
- Dividend tracking is best-in-class
- SOC 2 certified (security audited)
- Tax reporting built-in

**Critical Weaknesses:**
- Subscription-based (expensive in INR — ~$7-23/mo)
- Cloud-based — your financial data on Sharesight servers
- UI is cluttered, not India-specific
- LTCG/STCG Indian tax rules not specifically modelled
- Overkill for simple Indian retail investors
- USD pricing — INR conversion adds friction

---

### 3.3 Portfolio Performance (Open Source Desktop App)
**Type:** Open-source desktop application
**URL:** portfolio-performance.info
**Stars:** Very active German open-source community

**Features:**
- Fully local — no cloud, no accounts
- Multi-broker support
- TTWROR and IRR calculations
- Dividend tracking
- Tax-lot tracking (FIFO, LIFO, average)
- Charts (performance, allocation)
- Import CSV/PDF from many European brokers
- Offline first

**Strengths:**
- The gold standard for local-first investing
- No subscription, no cloud
- Extremely powerful for serious investors

**Critical Weaknesses:**
- Java desktop app — outdated UX
- No Indian market support (no NSE/BSE price feeds)
- Steep learning curve (hours to set up)
- No mobile app
- Import from Indian brokers requires manual mapping

---

## 4. User Feedback Analysis

### Reddit r/IndiaInvestments — Recurring Pain Points

Based on community patterns observed across threads on portfolio tracking:

**Privacy Complaints:**
1. "I don't want to give any app my broker credentials"
2. "ET Money reads my SMS — not comfortable with that"
3. "Zerodha Console is good but all my data is on their servers"
4. "I tried linking Smallcase to Tickertape but don't trust what they do with the data"

**Feature Requests (most upvoted patterns):**
1. Multi-broker consolidation without API access
2. True LTCG/STCG breakdown with tax estimation (Indian rules: 1L LTCG exemption, 20% STCG)
3. STT (Securities Transaction Tax) tracking per trade
4. Cost of acquisition with corporate actions (bonus shares, splits, rights)
5. Offline or local-first — "just a spreadsheet but smarter"
6. Notes/tags per stock holding ("why I bought this, target price")
7. Manual entry — "I want to track family portfolios without giving broker access"
8. SGB (Sovereign Gold Bond) tracking as separate instrument class
9. Portfolio snapshots — track net worth over time without cloud

**FIRE India community specific requests:**
1. XIRR calculation accurate to date (not just IRR)
2. Withdrawal simulation — "how long will my corpus last"
3. Asset allocation drift alerts
4. Rebalancing calculator

---

## 5. Competitive Gap Matrix

| Feature | Zerodha | Groww | Tickertape | Ghostfolio | Sharesight | **Our Tool** |
|---|---|---|---|---|---|---|
| Local-only (no cloud) | ✗ | ✗ | ✗ | Partial* | ✗ | ✅ |
| No broker login needed | ✗ | ✗ | Partial | ✅ | ✅ | ✅ |
| NSE/BSE stock support | ✅ | ✅ | ✅ | Limited | ✅ | ✅ |
| Manual entry | ✗ | ✗ | ✗ | ✅ | ✅ | ✅ |
| Real-time price fetch | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ (on-demand) |
| LTCG/STCG (Indian tax) | Partial | ✗ | ✗ | ✗ | ✗ | ✅ (v2) |
| Zero setup | ✅ | ✅ | ✅ | ✗ (Docker) | ✅ | ✅ |
| One-time payment | ✗ | Free | Freemium | Free | ✗ (sub) | ✅ |
| Export CSV/JSON | ✗ | ✗ | ✗ | ✅ | ✅ | ✅ |
| Notes per holding | ✗ | ✗ | ✗ | Partial | ✗ | ✅ |
| Multi-broker view | ✗ | ✗ | Linked only | ✅ | ✅ | ✅ |

*Ghostfolio self-hosted requires Docker + PostgreSQL + Redis — not local-only for the average user

---

## 6. Market Size Signals

- NSE active clients (April 2026): ~4 crore registered investors
- Groww alone: 1.4 crore active customers
- Zerodha active clients: ~75 lakh (NSE data)
- India retail investor growth: 25-30% YoY since 2020
- FIRE India community: ~300K Reddit members, growing rapidly

**Price Benchmark:**
- Sharesight Standard: $18/mo = ~₹1,500/mo (too expensive for Indian users)
- Tickertape Premium: ₹149-299/mo
- One-time tool at ₹1,500 = 5-10x cheaper than monthly subscriptions over 1 year
- Willingness to pay signals: Multiple r/IndiaInvestments threads confirm users would pay ₹500-2,000 for a one-time privacy-first local tool

---

## 7. Key Conclusions

1. **The gap is real.** No existing tool is simultaneously local-first + zero-setup + Indian-market-native + one-time-payment.

2. **Ghostfolio is the closest competitor** but fails on setup complexity (Docker required), Indian market support, and Indian tax calculations.

3. **Broker apps solve trading, not tracking.** Zerodha/Groww are excellent for execution, poor for analysis across brokers.

4. **Privacy anxiety is growing.** Post-2022 (multiple fintech data breach incidents in India), users are increasingly reluctant to share broker credentials with third-party apps.

5. **The ideal product:** Takes 5 minutes to start, stores nothing in the cloud, fetches prices on-demand, handles Indian tax implications, and costs less than one month of Sharesight.
