#!/usr/bin/env python3
"""Diktor, musiqa va effektlarni aralashtiradi: audio.py <events.json> <chiqish.wav>

Dvigatel mikseri ovozni standart holda 0.25 s kechiktiradi. Bizda sahna va subtitr vaqtlari
ovozning o'zidan olingan, shuning uchun siljish 0. Uzun svyortkalar FFT bilan hisoblanadi.
"""
import json, os, sys
from pathlib import Path
import numpy as np
from scipy.signal import fftconvolve

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(Path(os.environ["TV"]) / "core/audio"))
import mix_master  # noqa: E402

direct = np.convolve
np.convolve = lambda a, v, mode="full": fftconvolve(a, v, mode) if min(len(a), len(v)) > 256 else direct(a, v, mode)
print(json.dumps(mix_master.build_master_mix(
    duration=json.loads((HERE / "vaqt.json").read_text())["duration"], out_wav=sys.argv[2],
    bgm_style="docu_drone", events=json.loads(Path(sys.argv[1]).read_text()),
    voice_path=str(HERE / "out/ovoz.wav"), voice_offset=0.0)))
