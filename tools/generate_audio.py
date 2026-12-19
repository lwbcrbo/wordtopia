#!/usr/bin/env python3
"""
Maakt alle opnames voor Wordtopia met Piper (open source, MIT).

- Engelse woorden en zinnen: en_GB-alba-medium (reserve: alan, cori)
- Lumo (Vlaams):              nl_BE-nathalie-medium

Gebruik (vanuit de map van de app):
    pip install piper-tts
    python3 tools/generate_audio.py            # alles
    python3 tools/generate_audio.py --en-voice en_GB-alan-medium   # andere Engelse stem

Vereist: node (om js/content.js te lezen) en ffmpeg (om mp3 te maken).
Na afloop: audio/index.json bijgewerkt en verhoog VERSION in sw.js.
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VOICES_DIR = ROOT / "tools" / "voices"


def load_content():
    code = "import('./js/content.js').then(m=>console.log(JSON.stringify({WORDS:m.WORDS,LUMO:m.LUMO})))"
    out = subprocess.check_output(["node", "--input-type=module", "-e", code], cwd=ROOT)
    return json.loads(out)


def ensure_voice(name):
    VOICES_DIR.mkdir(parents=True, exist_ok=True)
    onnx = VOICES_DIR / f"{name}.onnx"
    if not onnx.exists():
        subprocess.check_call([sys.executable, "-m", "piper.download_voices", "--download-dir", str(VOICES_DIR), name])
    return onnx


def synth(voice, text, out_mp3, length_scale):
    from piper import SynthesisConfig
    cfg = SynthesisConfig(length_scale=length_scale, normalize_audio=True)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        wav_path = tmp.name
    with wave.open(wav_path, "wb") as wf:
        voice.synthesize_wav(text, wf, syn_config=cfg)
    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    # korte stilte vooraan zodat het eerste klankje niet wegvalt op Android
    subprocess.check_call([
        "ffmpeg", "-y", "-loglevel", "error", "-i", wav_path,
        "-af", "adelay=120|120,loudnorm=I=-18:TP=-2",
        "-ac", "1", "-ar", "24000", "-b:a", "48k", str(out_mp3),
    ])
    os.unlink(wav_path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--en-voice", default="en_GB-alba-medium")
    ap.add_argument("--nl-voice", default="nl_BE-nathalie-medium")
    ap.add_argument("--word-speed", type=float, default=1.0, help="length_scale voor woorden (hoger = trager)")
    ap.add_argument("--sentence-speed", type=float, default=1.0)
    ap.add_argument("--only", nargs="*", help="enkel deze woord-id's")
    ap.add_argument("--out", default=str(ROOT / "audio"))
    args = ap.parse_args()

    from piper import PiperVoice
    content = load_content()
    out = Path(args.out)
    en = PiperVoice.load(str(ensure_voice(args.en_voice)))
    nl = PiperVoice.load(str(ensure_voice(args.nl_voice)))

    index = {"en": [], "sentence": [], "nl": [], "voices": {"en": args.en_voice, "nl": args.nl_voice}}
    for w in content["WORDS"]:
        if args.only and w["id"] not in args.only:
            continue
        synth(en, w["en"], out / "en" / f"{w['id']}.mp3", args.word_speed)
        synth(en, w["sentence"], out / "sentence" / f"{w['id']}.mp3", args.sentence_speed)
        print("✓", w["id"])
    for key, text in content["LUMO"].items():
        if args.only:
            break
        synth(nl, text, out / "nl" / f"{key}.mp3", 1.0)
        print("✓ lumo", key)

    for kind in ("en", "sentence", "nl"):
        index[kind] = sorted(p.stem for p in (out / kind).glob("*.mp3")) if (out / kind).exists() else []
    (out / "index.json").write_text(json.dumps(index, indent=1))
    print(f"\nKlaar: {len(index['en'])} woorden, {len(index['sentence'])} zinnen, {len(index['nl'])} Lumo-zinnen.")
    print("Vergeet niet VERSION in sw.js te verhogen.")


if __name__ == "__main__":
    main()
