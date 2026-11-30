"""Writes two tiny LeRobot-style datasets (v2.1 and v3.0 layouts) used by tests/lerobot.test.mjs.
Run: python3 tests/fixtures/make_lerobot_fixtures.py   (needs pyarrow, numpy)"""
import json, math, shutil
from pathlib import Path
import numpy as np
import pyarrow as pa
import pyarrow.parquet as pq

here = Path(__file__).parent
NAMES = ["shoulder_pan.pos", "shoulder_lift.pos", "elbow_flex.pos", "wrist_flex.pos", "wrist_roll.pos", "gripper.pos"]
FPS = 30
LENGTHS = [20, 14]
TASKS = ["Pick the cube and put it in the bin", "Open the drawer"]

def episode(ei, n):
    t = np.arange(n) / FPS
    state = np.stack([20 * np.sin(2 * math.pi * (0.3 + 0.1 * k) * t + ei) for k in range(6)], axis=1).astype(np.float32)
    action = np.roll(state, -1, axis=0)
    return t.astype(np.float32), state, action

def rows(ei, n, start, task_index):
    t, s, a = episode(ei, n)
    return {
        "observation.state": [list(map(float, r)) for r in s], "action": [list(map(float, r)) for r in a],
        "timestamp": t.tolist(), "frame_index": list(range(n)), "episode_index": [ei] * n,
        "index": list(range(start, start + n)), "task_index": [task_index] * n,
    }

def info(version, extra):
    feats = {"observation.state": {"dtype": "float32", "shape": [6], "names": NAMES},
             "action": {"dtype": "float32", "shape": [6], "names": NAMES},
             "observation.images.front": {"dtype": "video", "shape": [480, 640, 3], "names": ["height", "width", "channels"]}}
    return {"codebase_version": version, "robot_type": "so101_follower", "fps": FPS, "features": feats,
            "total_episodes": len(LENGTHS), "total_frames": sum(LENGTHS), **extra}

# ---- v2.1: one parquet per episode, snappy, jsonl metadata ----
d = here / "lerobot_v21"
shutil.rmtree(d, ignore_errors=True)
(d / "meta").mkdir(parents=True); (d / "data/chunk-000").mkdir(parents=True)
json.dump(info("v2.1", {"data_path": "data/chunk-{episode_chunk:03d}/episode_{episode_index:06d}.parquet", "chunks_size": 1000}), open(d / "meta/info.json", "w"))
(d / "meta/tasks.jsonl").write_text("".join(json.dumps({"task_index": i, "task": t}) + "\n" for i, t in enumerate(TASKS)))
(d / "meta/episodes.jsonl").write_text("".join(json.dumps({"episode_index": i, "tasks": [TASKS[i]], "length": n}) + "\n" for i, n in enumerate(LENGTHS)))
start = 0
for ei, n in enumerate(LENGTHS):
    pq.write_table(pa.table(rows(ei, n, start, ei)), d / f"data/chunk-000/episode_{ei:06d}.parquet", compression="snappy")
    start += n

# ---- v3.0: episodes concatenated into one data file, zstd, parquet metadata ----
d = here / "lerobot_v30"
shutil.rmtree(d, ignore_errors=True)
(d / "meta/episodes/chunk-000").mkdir(parents=True); (d / "data/chunk-000").mkdir(parents=True)
json.dump(info("v3.0", {"data_path": "data/chunk-{chunk_index:03d}/file-{file_index:03d}.parquet", "chunks_size": 1000}), open(d / "meta/info.json", "w"))
pq.write_table(pa.table({"task_index": list(range(len(TASKS))), "task": TASKS}), d / "meta/tasks.parquet", compression="zstd")
allrows, start = None, 0
meta = {"episode_index": [], "data/chunk_index": [], "data/file_index": [], "dataset_from_index": [], "dataset_to_index": [], "tasks": [], "length": []}
for ei, n in enumerate(LENGTHS):
    r = rows(ei, n, start, ei)
    allrows = r if allrows is None else {k: allrows[k] + r[k] for k in r}
    for k, v in [("episode_index", ei), ("data/chunk_index", 0), ("data/file_index", 0), ("dataset_from_index", start), ("dataset_to_index", start + n), ("tasks", [TASKS[ei]]), ("length", n)]:
        meta[k].append(v)
    start += n
pq.write_table(pa.table(allrows), d / "data/chunk-000/file-000.parquet", compression="zstd")
pq.write_table(pa.table(meta), d / "meta/episodes/chunk-000/file-000.parquet", compression="zstd")
print("wrote", [str(p.relative_to(here)) for p in sorted(here.rglob("*")) if p.is_file()])
