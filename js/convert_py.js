// The script shipped inside every LeRobot export zip: rebuilds the JSON episodes as a real LeRobotDataset.
export const CONVERT_PY = `"""Rebuild a Robot Learning Lab export as a LeRobotDataset (v3 API: create / add_frame / save_episode / finalize)."""
import argparse, json
from pathlib import Path

import numpy as np
from lerobot.datasets.lerobot_dataset import LeRobotDataset

ap = argparse.ArgumentParser()
ap.add_argument("--repo-id", required=True)
ap.add_argument("--root", default=None, help="where to write the dataset (default: LeRobot cache)")
ap.add_argument("--push", action="store_true", help="push to the Hugging Face Hub when done")
args = ap.parse_args()

here = Path(__file__).parent
info = json.loads((here / "meta/info.json").read_text())
features = {k: {**v, "shape": tuple(v["shape"])} for k, v in info["features"].items()}
has_images = "observation.images.front" in features

ds = LeRobotDataset.create(repo_id=args.repo_id, fps=info["fps"], features=features, root=args.root,
                           robot_type=info["robot_type"], use_videos=has_images)

for line in (here / "meta/episodes.jsonl").read_text().splitlines():
    ep = json.loads(line)
    name = f"episode_{ep['episode_index']:06d}"
    rows = json.loads((here / f"data/{name}.json").read_text())
    for r in rows:
        frame = {
            "observation.state": np.asarray(r["observation.state"], dtype=np.float32),
            "action": np.asarray(r["action"], dtype=np.float32),
            "task": r["task"],
        }
        if has_images:
            from PIL import Image
            img = Image.open(here / f"images/{name}/frame_{r['frame_index']:06d}.jpg").convert("RGB")
            frame["observation.images.front"] = np.asarray(img)
        ds.add_frame(frame)
    ds.save_episode()
    print(f"saved {name}: {len(rows)} frames - {ep['task']}")

ds.finalize()  # required in v3 before reading or pushing
if args.push:
    ds.push_to_hub()
print("done:", ds.root)
`;
