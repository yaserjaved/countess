"""Countess API.

POST /count    count every photo in a session (Claude), write lines and outlines
POST /invoice  read the session's invoice photo into lines and match them to the count
POST /sales/import    import a till export (CSV)
POST /sales/simulate  generate six months of SIMULATED sales (till-export CSV shape) for the demo
GET  /health
"""

import os

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from .db import bearer_token, current_user_id, service_client, user_client
from .sales import import_sales_csv, simulate_sales_csv
from .schemas import (
    CountSummary,
    InvoiceSummary,
    SalesImport,
    SalesSummary,
    SessionRequest,
)
from .sessions import count_session, read_session_invoice

load_dotenv()

app = FastAPI(title="Countess API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    # countess.vercel.app plus its preview URLs (countess-<hash>-<team>.vercel.app).
    allow_origin_regex=os.getenv("CORS_ORIGIN_REGEX", r"https://countess(-[a-z0-9-]+)?\.vercel\.app"),
    allow_methods=["*"],
    allow_headers=["*"],
)


class Health(BaseModel):
    status: str


@app.get("/health")
def health() -> Health:
    return Health(status="ok")


# Plain `def` endpoints run in a worker thread and finish even if the phone drops the connection;
# the app then reads the session's status from the database.
@app.post("/count")
def count(body: SessionRequest, user_id: str = Depends(current_user_id)) -> CountSummary:
    return count_session(body.session_id, user_id)


@app.post("/invoice")
def invoice(body: SessionRequest, user_id: str = Depends(current_user_id)) -> InvoiceSummary:
    return read_session_invoice(body.session_id, user_id)


@app.post("/sales/import")
def sales_import(body: SalesImport, user_id: str = Depends(current_user_id)) -> SalesSummary:
    try:
        result = import_sales_csv(service_client(), user_id, body.csv, source="import")
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err
    return SalesSummary(**result, simulated=False, csv=None)


@app.post("/sales/simulate")
def sales_simulate(user_id: str = Depends(current_user_id), token: str = Depends(bearer_token)) -> SalesSummary:
    db = service_client()
    try:
        text = simulate_sales_csv(db, user_client(token), user_id)
        result = import_sales_csv(db, user_id, text, source="simulated")
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err
    return SalesSummary(**result, simulated=True, csv=text)
