"""Generate per-section keyframes for Christmas 26 animated-concert v2.

Route: Bifrost law — CLIProxyAPI (127.0.0.1:8080, OpenAI-compat) model
gemini-nano-banana-3 via chat completions; image payload arrives in
message.images[0].image_url.url (data URI). Key read in-process from
repo .env (CLIPROXY_API_KEY); never printed. Resumable: existing
non-empty keyframes are skipped.
"""
import base64
import json
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BOARD_DIR = ROOT / ".camelot/tmp/ovr-nb/christmas26/storyboards"
OUT_DIR = ROOT / ".camelot/tmp/ovr-nb/christmas26/keyframes-v2"
BASE = "http://127.0.0.1:8080/v1/chat/completions"
MODEL = "gemini-nano-banana-3"


def load_key() -> str:
    env = {}
    for line in (ROOT / ".env").read_text(encoding="utf-8-sig", errors="replace").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            env[k.strip()] = v.strip().strip('"').strip("'")
    return env.get("CLIPROXY_API_KEY", "")


def gen_image(key: str, prompt: str) -> bytes:
    payload = {"model": MODEL, "messages": [{"role": "user", "content": prompt}]}
    req = urllib.request.Request(
        BASE, data=json.dumps(payload).encode(),
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=300) as r:
        resp = json.loads(r.read().decode("utf-8", "replace"))
    msg = (resp.get("choices") or [{}])[0].get("message") or {}
    for img in msg.get("images") or []:
        url = ((img.get("image_url") or {}).get("url") or "")
        if url.startswith("data:") and ";base64," in url:
            return base64.b64decode(url.split(";base64,", 1)[1])
    raise RuntimeError(f"no image in response; content={str(msg.get('content'))[:200]!r}")


def main() -> int:
    only = [int(x) for x in sys.argv[1].split(",")] if len(sys.argv) > 1 else None
    key = load_key()
    if not key:
        print("BLOCKED: CLIPROXY_API_KEY not found in .env")
        return 2
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    boards = sorted(BOARD_DIR.glob("*.storyboard.json"))
    done = skipped = failed = 0
    for bf in boards:
        board = json.loads(bf.read_text(encoding="utf-8-sig"))
        n = board["track"]
        if only and n not in only:
            continue
        slug = board["slug"]
        for shot in board["shots"]:
            out = OUT_DIR / f"{n:02d}-{slug}-s{shot['shot']:02d}-{shot['section']}.jpg"
            if out.exists() and out.stat().st_size > 10000:
                skipped += 1
                continue
            prompt = (
                "Create ONE cinematic animation keyframe image (16:9). "
                f"{shot['prompt']} Static poster-quality frame, expressive faces, "
                "complete composition, no text, no watermark, no logo."
            )
            t0 = time.time()
            try:
                raw = gen_image(key, prompt)
                out.write_bytes(raw)
                done += 1
                print(f"[KF] t{n:02d} s{shot['shot']:02d} {shot['section']} "
                      f"{len(raw)//1024}KB {time.time()-t0:.1f}s")
            except Exception as e:  # keep rollout going; report at end
                failed += 1
                print(f"[KF-FAIL] t{n:02d} s{shot['shot']:02d}: {type(e).__name__} {str(e)[:160]}")
    print(f"KEYFRAMES_DONE generated={done} skipped={skipped} failed={failed}")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
