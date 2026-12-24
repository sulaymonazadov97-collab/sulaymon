#!/usr/bin/env python3
"""Har bir sahnani alohida ovozlashtiradi, orasiga nafas qo'shib bitta WAV va vaqt.json yasaydi.

  ovoz.py [--offline] [--voice uz|uz-female] [--rate +0%]
--offline: ovozsiz qoralama, vaqtlar taxminiy.
"""
import argparse, json, os, subprocess, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(Path(os.environ["TV"]) / "core/audio"))
from tts_align import generate_voiceover, probe_duration, write_srt  # noqa: E402

# Proksi ortidagi muhit: edge-tts wss ulanishi uchun proksi va CA to'plamini standart
# o'zgaruvchilardan oladi. TLS tekshiruvi yoqilganicha qoladi.
if os.environ.get("HTTPS_PROXY"):
    os.environ.setdefault("WSS_PROXY", os.environ["HTTPS_PROXY"])
if os.environ.get("SSL_CERT_FILE"):
    import edge_tts.communicate
    edge_tts.communicate.SSL_CTX.load_verify_locations(os.environ["SSL_CERT_FILE"])

LEAD, GAP, TAIL = 0.35, 0.5, 2.4

ap = argparse.ArgumentParser()
ap.add_argument("--offline", action="store_true")
ap.add_argument("--voice", default="uz")
ap.add_argument("--rate", default="+0%")
a = ap.parse_args()

script = json.loads((HERE / "ssenariy.json").read_text("utf-8"))
out = HERE / "out"
out.mkdir(exist_ok=True)
tmp = Path(tempfile.mkdtemp())
t, scenes, words, inputs = LEAD, [], [], []
for k, sc in enumerate(script["scenes"]):
    text, tokens = sc["text"], sc["text"].split()
    wav = tmp / f"{k}.wav"
    if a.offline:
        dur = len(tokens) / 2.15
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i",
                        f"anullsrc=r=48000:cl=stereo:d={dur:.3f}", str(wav)], check=True)
        got = []
    else:
        raw = tmp / f"{k}-raw.wav"
        got = generate_voiceover(text, str(raw), lang=a.voice, rate=a.rate)["words"]
        # Ovoz oxiridagi jimlikni kesamiz.
        end = (got[-1]["end"] + 0.12) if got else probe_duration(str(raw))
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(raw), "-t", f"{end:.3f}", str(wav)], check=True)
        dur = probe_duration(str(wav))
    if len(got) != len(tokens):
        if got:
            print(f"diqqat: {sc['id']} sahnasida so'z vaqtlari harf uzunligi bo'yicha taxmin qilindi", file=sys.stderr)
        total, c, got = sum(len(w) + 2 for w in tokens), 0, []
        for w in tokens:
            n = len(w) + 2
            got.append({"start": dur * c / total, "end": dur * (c + n) / total})
            c += n
    for w, g in zip(tokens, got):
        words.append({"k": k, "text": w, "start": round(t + g["start"], 3), "end": round(t + g["end"], 3)})
    start = 0 if k == 0 else scenes[-1]["end"]
    scenes.append({"id": sc["id"], "act": sc["act"], "start": round(start, 3), "end": round(t + dur + GAP * 0.6, 3)})
    inputs.append((wav, t))
    t += dur + GAP
voice_end = t - GAP
duration = round(voice_end + TAIL, 2)
scenes[-1]["end"] = duration

cmd = ["ffmpeg", "-v", "error", "-y"]
for wav, _ in inputs:
    cmd += ["-i", str(wav)]
f = "".join(f"[{i}]adelay={int(s * 1000)}:all=1[a{i}];" for i, (_, s) in enumerate(inputs))
f += "".join(f"[a{i}]" for i in range(len(inputs))) + f"amix={len(inputs)}:normalize=0[o]"
subprocess.run(cmd + ["-filter_complex", f, "-map", "[o]", "-ar", "48000", "-ac", "2", str(out / "ovoz.wav")], check=True)

# Ekrandagi subtitr: qisqa bo'laklar, tinish belgisida uziladi.
cues, buf = [], []
def flush():
    if buf:
        cues.append({"start": buf[0]["start"], "end": buf[-1]["end"], "text": " ".join(w["text"] for w in buf), "words": buf[:]})
        buf.clear()
for i, w in enumerate(words):
    if buf and (buf[-1]["k"] != w["k"] or len(" ".join(x["text"] for x in buf) + " " + w["text"]) > 23):
        flush()
    buf.append(w)
    if w["text"][-1] in ".!?:" or (w["text"][-1] == "," and len(buf) > 1):
        flush()
flush()
for c, n in zip(cues, cues[1:] + [None]):
    c["end"] = round(min(c["end"] + 0.5, n["start"] if n else duration), 3)
json.dump({"offline": a.offline, "duration": duration, "scenes": scenes, "cues": cues, "words": words},
          open(HERE / "vaqt.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
write_srt(cues, str(out / "subtitr.srt"))
print(json.dumps({"duration": duration, "scenes": [(s["id"], s["start"], s["end"]) for s in scenes]}, ensure_ascii=False))
