"""The AI model: learns the physics engine's answers so thousands of storms can be judged in milliseconds."""
from pathlib import Path
import numpy as np

MODEL_FILE = Path(__file__).parents[1] / "model" / "emulator.joblib"


def features(x: np.ndarray) -> np.ndarray:
    """Columns in: rain mm, hours, drain blockage 0-1, wet soil 0/1. Adds peak and excess rain intensity."""
    rain, hours, block, wet = x.T
    mean = rain / hours
    return np.column_stack([np.sqrt(rain), np.log(hours), block, wet, np.sqrt(mean), np.sqrt(rain * (1 + wet)),
                            np.sqrt(np.maximum(2 * mean - 12 * (1 - block), 0))])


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
