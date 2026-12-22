"""Deploys the Countess FastAPI app to Modal.

Dev:  uv run python -m modal serve modal_app.py   (temporary URL, hot reload)
Prod: uv run python -m modal deploy modal_app.py  (permanent URL)
"""

import modal

image = (
    modal.Image.debian_slim(python_version="3.12")
    .uv_sync()  # installs backend/pyproject.toml + uv.lock
    .add_local_python_source("app")
)

app = modal.App("countess", image=image)


# Stay warm for 5 minutes after a request: a delivery check sends several requests in a row.
# Run next to the database (Supabase, AWS eu-west-1): the count makes dozens of round trips to it.
@app.function(
    secrets=[modal.Secret.from_name("countess")], timeout=300, scaledown_window=300, region="eu-west"
)
@modal.concurrent(max_inputs=20)
@modal.asgi_app()
def api():
    from app.main import app as fastapi_app

    return fastapi_app
