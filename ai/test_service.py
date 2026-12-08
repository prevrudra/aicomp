import shutil
import numpy as np
import pytest
from fastapi.testclient import TestClient
from app.emulator import MODEL_FILE, load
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


def test_blocked_drains_are_never_much_shallower():
    d = depths(storm(drainBlockage=0), storm(drainBlockage=0.9))
    assert (d[1] - d[0] > -0.02).all()
    assert d[1].sum() > d[0].sum()


def test_a_changed_model_file_is_not_opened(tmp_path):
    copy = tmp_path / MODEL_FILE.name
    shutil.copy(MODEL_FILE, copy)
    shutil.copy(MODEL_FILE.with_suffix(".sha256"), tmp_path)
    assert len(load(copy).ids) == 23
    copy.write_bytes(copy.read_bytes() + b"x")
    with pytest.raises(RuntimeError, match="not the trained model"):
        load(copy)
