"""HTTP service around the emulator. Run with: uv run uvicorn app.main:app --port 8010"""
from contextlib import asynccontextmanager
import joblib
import numpy as np
from fastapi import FastAPI
from pydantic import BaseModel, Field
from app.emulator import MODEL_FILE


class Storm(BaseModel):
    rainMm: float = Field(ge=0, le=400)
    durationHours: float = Field(ge=1, le=12)
    drainBlockage: float = Field(ge=0, le=1)
    soilWet: bool = False


class Request(BaseModel):
    storms: list[Storm] = Field(min_length=1, max_length=2000)


class Prediction(BaseModel):
    ids: list[str]
    depthM: list[list[float]]


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.emulator = joblib.load(MODEL_FILE)
    yield


app = FastAPI(title="Monsoon Shield AI", lifespan=lifespan)


@app.get("/health")
def health():
    return {"status": "ok", "metrics": app.state.emulator.metrics}


@app.post("/predict")
def predict(req: Request) -> Prediction:
    em = app.state.emulator
    x = np.array([[s.rainMm, s.durationHours, s.drainBlockage, s.soilWet] for s in req.storms], float)
    return Prediction(ids=em.ids, depthM=np.round(em.predict(x), 4).tolist())
