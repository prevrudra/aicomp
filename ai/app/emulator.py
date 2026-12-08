"""The AI model: learns the physics engine's answers so thousands of storms can be judged in milliseconds."""
import hashlib
from pathlib import Path
import joblib
import numpy as np

MODEL_FILE = Path(__file__).parents[1] / "model" / "emulator.joblib"


def features(x: np.ndarray) -> np.ndarray:
    """Columns in: rain mm, hours, drain blockage 0-1, wet soil 0/1. Adds peak and excess rain intensity."""
    rain, hours, block, wet = x.T
    mean = rain / hours
    return np.column_stack([np.sqrt(rain), np.log(hours), block, wet, np.sqrt(mean), np.sqrt(rain * (1 + wet)),
                            np.sqrt(np.maximum(2 * mean - 12 * (1 - block), 0))])


def checksum(file: Path) -> str:
    return hashlib.sha256(file.read_bytes()).hexdigest()


def load(file: Path = MODEL_FILE) -> "Emulator":
    """Opening a joblib file runs code stored in it, so only open the exact file that training wrote."""
    if checksum(file) != file.with_suffix(".sha256").read_text().strip():
        raise RuntimeError(f"{file.name} is not the trained model. Restore it from git or run retrain.sh")
    return joblib.load(file)


def save(emulator: "Emulator", file: Path = MODEL_FILE) -> None:
    joblib.dump(emulator, file, compress=3)
    file.with_suffix(".sha256").write_text(checksum(file) + "\n")


class Emulator:
    """Wraps a regressor trained on square-root depth, which keeps shallow water accurate."""

    def __init__(self, model, ids: list[str], metrics: dict):
        self.model, self.ids, self.metrics = model, ids, metrics

    def predict(self, x: np.ndarray) -> np.ndarray:
        """Depth in metres, one row per storm, one column per locality."""
        dry = x[:, 0] < 1
        depth = np.maximum(self.model.predict(features(np.maximum(x, [1, 1, 0, 0]))), 0) ** 2
        depth[dry] = 0
        return depth
