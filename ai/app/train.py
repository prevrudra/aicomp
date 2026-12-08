"""Step 3. Train the emulator on storms simulated by the Java engine.

Model type is chosen by cross-validation on the training storms; accuracy is then measured once on held-out storms.
"""
import json
from pathlib import Path
import joblib
import numpy as np
from sklearn.compose import TransformedTargetRegressor
from sklearn.ensemble import ExtraTreesRegressor
from sklearn.gaussian_process import GaussianProcessRegressor
from sklearn.gaussian_process.kernels import RBF, ConstantKernel, WhiteKernel
from sklearn.model_selection import KFold, cross_val_predict
from sklearn.neural_network import MLPRegressor
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from app.emulator import MODEL_FILE, Emulator, features

CSV = MODEL_FILE.parent / "training.csv"
FLOOD = 0.15


def candidates():
    kernel = ConstantKernel(1.0) * RBF(np.full(7, 3.0), (0.1, 1e3)) + WhiteKernel(1e-3)
    scaled = lambda m: make_pipeline(StandardScaler(), TransformedTargetRegressor(m, transformer=StandardScaler()))
    return {
        "gaussian process": scaled(GaussianProcessRegressor(kernel, random_state=0)),
        "neural network": scaled(MLPRegressor(hidden_layer_sizes=(64, 64), alpha=0.3, learning_rate_init=3e-3, max_iter=4000, random_state=0)),
        "extra trees": ExtraTreesRegressor(400, random_state=0, n_jobs=-1),
    }


def score(true, pred):
    wet_t, wet_p = true >= FLOOD, pred >= FLOOD
    hit = (wet_t & wet_p).sum()
    return {"mean_error_cm": round(float(np.abs(true - pred).mean() * 100), 2),
            "error_95_cm": round(float(np.percentile(np.abs(true - pred), 95) * 100), 1),
            "flood_calls_correct_pct": round(float((wet_t == wet_p).mean() * 100), 1),
            "floods_caught_pct": round(float(hit / wet_t.sum() * 100), 1),
            "false_alarm_pct": round(float((wet_p & ~wet_t).sum() / max(wet_p.sum(), 1) * 100), 1)}


def main():
    ids = CSV.read_text().splitlines()[0].split(",")[4:]
    data = np.loadtxt(CSV, delimiter=",", skiprows=1)
    order = np.random.default_rng(1).permutation(len(data))
    test, train = data[order[: len(data) // 5]], data[order[len(data) // 5:]]
    x, y = features(train[:, :4]), train[:, 4:]
    cv = {}
    for name, model in candidates().items():
        pred = np.maximum(cross_val_predict(model, x, np.sqrt(y), cv=KFold(5, shuffle=True, random_state=0)), 0) ** 2
        cv[name] = score(y, pred)
        print(name, cv[name])
    best = min(cv, key=lambda k: cv[k]["mean_error_cm"])
    model = candidates()[best].fit(x, np.sqrt(y))
    em = Emulator(model, ids, {})
    em.metrics = {"model": best, "trained_on": len(train), "tested_on": len(test),
                  "cross_validation_mean_error_cm": {k: v["mean_error_cm"] for k, v in cv.items()},
                  **score(test[:, 4:], em.predict(test[:, :4]))}
    joblib.dump(em, MODEL_FILE, compress=3)
    (MODEL_FILE.parent / "metrics.json").write_text(json.dumps(em.metrics, indent=1))
    print(json.dumps(em.metrics, indent=1))


if __name__ == "__main__":
    main()
