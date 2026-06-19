import os
import sys
from flask import Flask
from flask_cors import CORS

# Make sure we can import sibling modules when run from any cwd
sys.path.insert(0, os.path.dirname(__file__))

from database import init_db
from routes.holdings import holdings_bp
from routes.prices import prices_bp
from routes.export import export_bp
from routes.tickers import tickers_bp
from routes.analytics import analytics_bp
from routes.market import market_bp
from routes.watchlist import watchlist_bp
from routes.imports import imports_bp
from routes.ai import ai_bp


def create_app():
    app = Flask(__name__)
    CORS(app, resources={r"/api/*": {"origins": "*"}})

    app.register_blueprint(holdings_bp)
    app.register_blueprint(prices_bp)
    app.register_blueprint(export_bp)
    app.register_blueprint(tickers_bp)
    app.register_blueprint(analytics_bp)
    app.register_blueprint(market_bp)
    app.register_blueprint(watchlist_bp)
    app.register_blueprint(imports_bp)
    app.register_blueprint(ai_bp)

    @app.get("/api/health")
    def health():
        return {"status": "ok", "version": "1.1.0"}

    return app


if __name__ == "__main__":
    init_db()
    app = create_app()
    port = int(os.environ.get("PORT", 5000))
    print(f"  Stock Market Analyser backend running on http://localhost:{port}")
    app.run(host="127.0.0.1", port=port, debug=False)
