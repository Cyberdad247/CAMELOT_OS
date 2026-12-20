"""HuggingFace Wan2.1 image-to-video clips for Christmas 26 animated v2.

Route: public HF Space ysharma/wan2-1-fast (Wan2.1 I2V, CausVid-distilled),
anonymous gradio_client queue (no HF token on this host). Per storyboard
shot: keyframe (keyframes-v2) -> ~3s landscape motion clip (clips-v2).
Resumable: existing clips are skipped. Sequential only (host/queue law).
"""
import json
import shutil
import sys
import time
from pathlib import Path

from gradio_client import Client, handle_file

ROOT = Path(__file__).resolve().parent.parent
BOARD_DIR = ROOT / ".camelot/tmp/ovr-nb/christmas26/storyboards"
KF_DIR = ROOT / ".camelot/tmp/ovr-nb/christmas26/keyframes-v2"
CLIP_DIR = ROOT / ".camelot/tmp/ovr-nb/christmas26/clips-v2"
SPACE = "ysharma/wan2-1-fast"
NEG = ("static, frozen, blurred details, subtitles, low quality, worst quality, watermark, text, signature, "
       "deformed faces, extra fingers, morphing, flicker")

MOTION = {
    "LIP_SYNC": "sing to camera, mouths shaping the lyric, expressive joyful faces, gentle sway to the beat",
    "DANCE_CARRIED": "full ensemble dancing on the beat, choreography hitting downbeats, snow falling",
    "REVIEW": "performing the song with natural sway and gestures, singing faces, snow falling",
}


def motion_prompt(shot: dict, title: str) -> str:
    act = MOTION.get(shot.get("lip_mode", "REVIEW"), MOTION["REVIEW"])
    return (f'The performers {act} in this exact scene ("{title}", {shot["section"]} section). '
            "Warm stage light, falling snow, slow cinematic camera drift, smooth Disney Pixar 3D animation.")


def main() -> int:
    only = [int(x) for x in sys.argv[1].split(",")] if len(sys.argv) > 1 else None
    CLIP_DIR.mkdir(parents=True, exist_ok=True)
    client = Client(SPACE)
    done = skipped = failed = 0
    for bf in sorted(BOARD_DIR.glob("*.storyboard.json")):
        board = json.loads(bf.read_text(encoding="utf-8-sig"))
        n = board["track"]
        if only and n not in only:
            continue
        slug = board["slug"]
        for shot in board["shots"]:
            kf = KF_DIR / f"{n:02d}-{slug}-s{shot['shot']:02d}-{shot['section']}.jpg"
            out = CLIP_DIR / f"{n:02d}-{slug}-s{shot['shot']:02d}-{shot['section']}.mp4"
            if out.exists() and out.stat().st_size > 50000:
                skipped += 1
                continue
            if not kf.exists():
                print(f"[HF-SKIP] t{n:02d} s{shot['shot']:02d}: no keyframe")
                failed += 1
                continue
            t0 = time.time()
            try:
                result = client.predict(
                    handle_file(str(kf)), motion_prompt(shot, board["title"]),
                    512, 896, NEG, 3.0, 1.0, 4, 42, False, api_name="/generate-video")
                vid = result[0].get("video") if isinstance(result, (list, tuple)) else None
                if not vid or not Path(vid).exists():
                    raise RuntimeError(f"no video path in result: {str(result)[:160]}")
                shutil.copyfile(vid, out)
                done += 1
                print(f"[HF] t{n:02d} s{shot['shot']:02d} {shot['section']} "
                      f"{out.stat().st_size//1024}KB {time.time()-t0:.1f}s", flush=True)
            except Exception as e:
                failed += 1
                print(f"[HF-FAIL] t{n:02d} s{shot['shot']:02d}: {type(e).__name__} {str(e)[:180]}", flush=True)
    print(f"HF_CLIPS_DONE generated={done} skipped={skipped} failed={failed}")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
