import numpy as np
from fastapi.testclient import TestClient
from app.main import app


def storm(**k):
    return {"rainMm": 100, "durationHours": 3, "drainBlockage": 0.5, "soilWet": False} | k


def depths(*storms):
    with TestClient(app) as c:
        r = c.post("/predict", json={"storms": list(storms)})
        assert r.status_code == 200
        return np.array(r.json()["depthM"])


def test_no_rain_means_no_flood():
    assert depths(storm(rainMm=0)).max() == 0


def test_more_rain_is_deeper_almost_everywhere():
    d = depths(*[storm(rainMm=mm) for mm in range(20, 201, 20)])
    assert (np.diff(d, axis=0) > -0.02).all()
    assert (d[-1] > d[0]).mean() > 0.9


def test_out_of_range_storm_is_rejected():
    with TestClient(app) as c:
        assert c.post("/predict", json={"storms": [storm(durationHours=0.1)]}).status_code == 422
        assert c.post("/predict", json={"storms": []}).status_code == 422
