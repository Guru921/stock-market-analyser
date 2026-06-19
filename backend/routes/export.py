import csv
import io
import json
from datetime import date
from flask import Blueprint, jsonify, Response
from database import get_connection
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle

export_bp = Blueprint("export", __name__)


@export_bp.get("/api/export/csv")
def export_csv():
    conn = get_connection()
    rows = conn.execute("""
        SELECT h.ticker, h.exchange, h.broker, h.quantity, h.avg_buy_price,
               pc.current_price,
               (h.quantity * pc.current_price) as current_value,
               (h.quantity * h.avg_buy_price) as invested_value,
               ((h.quantity * pc.current_price) - (h.quantity * h.avg_buy_price)) as pnl,
               pc.change_pct
        FROM holdings h
        LEFT JOIN price_cache pc ON h.ticker = pc.ticker
        WHERE h.quantity > 0
        ORDER BY h.ticker
    """).fetchall()
    conn.close()

    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=[
        "ticker", "exchange", "broker", "quantity", "avg_buy_price",
        "current_price", "current_value", "invested_value", "pnl", "change_pct"
    ])
    writer.writeheader()
    for row in rows:
        writer.writerow(dict(row))

    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=portfolio.csv"},
    )


@export_bp.get("/api/export/json")
def export_json():
    conn = get_connection()
    holdings = conn.execute("SELECT * FROM holdings WHERE quantity > 0 ORDER BY ticker").fetchall()
    transactions = conn.execute("SELECT * FROM transactions ORDER BY date DESC").fetchall()
    conn.close()

    payload = {
        "holdings": [dict(r) for r in holdings],
        "transactions": [dict(r) for r in transactions],
    }

    return Response(
        json.dumps(payload, indent=2),
        mimetype="application/json",
        headers={"Content-Disposition": "attachment; filename=portfolio.json"},
    )


@export_bp.get("/api/export/pdf")
def export_pdf():
    """Generate a portfolio-review PDF locally; cached prices are clearly disclosed."""
    conn = get_connection()
    holdings = conn.execute("""
        SELECT h.ticker, h.exchange, h.quantity, h.avg_buy_price,
               COALESCE(pc.current_price, h.avg_buy_price) AS current_price,
               COALESCE(h.asset_type, 'STOCK') AS asset_type,
               COALESCE(h.sector, 'Unclassified') AS sector
        FROM holdings h LEFT JOIN price_cache pc ON h.ticker=pc.ticker
        WHERE h.quantity > 0 ORDER BY h.ticker
    """).fetchall()
    conn.close()
    invested = sum(float(r["quantity"]) * float(r["avg_buy_price"]) for r in holdings)
    current = sum(float(r["quantity"]) * float(r["current_price"]) for r in holdings)
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=landscape(A4), rightMargin=12*mm, leftMargin=12*mm,
                            topMargin=12*mm, bottomMargin=12*mm)
    styles = getSampleStyleSheet()
    story = [Paragraph("Stock Market Analyser - Portfolio Report", styles["Title"]),
             Paragraph(f"Generated locally on {date.today().isoformat()}", styles["Normal"]), Spacer(1, 5*mm)]
    summary = Table([["Invested", "Current value", "Unrealised P&L", "Positions"],
                     [f"INR {invested:,.2f}", f"INR {current:,.2f}", f"INR {current-invested:,.2f}", str(len(holdings))]],
                    colWidths=[60*mm]*4)
    summary.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),colors.HexColor("#222831")),
                                 ("TEXTCOLOR",(0,0),(-1,0),colors.white), ("GRID",(0,0),(-1,-1),0.4,colors.grey),
                                 ("ALIGN",(1,0),(-1,-1),"RIGHT"), ("PADDING",(0,0),(-1,-1),7)]))
    rows = [["Ticker","Type","Sector","Qty","Avg cost","Price","Value","P&L"]]
    for r in holdings:
        value = float(r["quantity"]) * float(r["current_price"])
        cost = float(r["quantity"]) * float(r["avg_buy_price"])
        rows.append([r["ticker"], r["asset_type"], r["sector"], f'{r["quantity"]:,.3f}',
                     f'{r["avg_buy_price"]:,.2f}', f'{r["current_price"]:,.2f}', f'{value:,.2f}', f'{value-cost:,.2f}'])
    table = Table(rows, repeatRows=1, colWidths=[27*mm,24*mm,42*mm,24*mm,30*mm,30*mm,34*mm,34*mm])
    table.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),colors.HexColor("#222831")),
                               ("TEXTCOLOR",(0,0),(-1,0),colors.white), ("GRID",(0,0),(-1,-1),0.3,colors.lightgrey),
                               ("ALIGN",(3,1),(-1,-1),"RIGHT"), ("FONTSIZE",(0,0),(-1,-1),8)]))
    story += [summary, Spacer(1, 5*mm), Paragraph("Holdings", styles["Heading2"]), table, Spacer(1, 5*mm),
              Paragraph("Personal review only. Prices may be cached. Verify tax figures with a qualified professional.", styles["Italic"])]
    doc.build(story)
    return Response(buf.getvalue(), mimetype="application/pdf", headers={
        "Content-Disposition": f"attachment; filename=portfolio-report-{date.today().isoformat()}.pdf"
    })
