"""Run against a temporary owner database and installed Chrome."""

import os
import subprocess
import sys
import tempfile
from pathlib import Path
from threading import Thread

from waitress import create_server

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app import create_app, local_password

with tempfile.TemporaryDirectory() as folder:
    path = Path(folder)
    origin = "http://127.0.0.1:5217"
    app = create_app(path, origin, local_password(path), local=True)
    server = create_server(app, host="127.0.0.1", port=5217)
    Thread(target=server.run, daemon=True).start()
    try:
        subprocess.run(
            ["node", "tests/browser.mjs"], env=dict(os.environ, DATA_DIR=folder), check=True
        )
    finally:
        server.close()
