"""Mixes the soundtrack from SoundVault source files (kept outside the project) into public/audio.

usage: python tools/build_audio.py <folder with <asset id>.wav or .mp3 files>
Cue times are seconds of the show and follow public/js/show/script.js.
"""
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

RATE = 44100
SRC, OUT = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / 'public' / 'audio'
OUT.mkdir(parents=True, exist_ok=True)
BEAT, DROP = 60 / 108.75, 2.4


def bar(n, beat=0.0):
    return DROP + (n * 4 + beat) * BEAT


def load(name):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(next(SRC.glob(f'{name}.*'))), '-ac', '2', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return name, np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)


NAMES = ['207', '318dry', '20', '319', '272', '241', '239', '240', '26', '177', '168', '94', '213', '211', '212', '214', '174', '175', '218', '220', '268', '285', '287', '182', '231', '232', '65', '185']
with ThreadPoolExecutor(8) as pool:
    CLIPS = dict(pool.map(load, NAMES))


class Mix:
    def __init__(self, seconds):
        self.data = np.zeros((int(seconds * RATE), 2))

    def put(self, name, at, db, peak=None, start=0.0, length=None, fade=(0.003, 0.05), pan=0.0, rate=1.0):
        """Lays a clip so that its moment `peak` (seconds in the source) falls on `at`; without it, its beginning does."""
        peak = start if peak is None else peak
        clip = CLIPS[name][int(start * RATE):None if length is None else int((start + length) * RATE)]
        if rate != 1.0:
            x = np.arange(0, len(clip) - 1, rate)
            clip = np.stack([np.interp(x, np.arange(len(clip)), clip[:, c]) for c in (0, 1)], 1)
        clip = clip.copy()
        a, b = (max(1, min(len(clip), int(f * RATE))) for f in fade)
        clip[:a] *= np.sin(np.linspace(0, np.pi / 2, a))[:, None] ** 2
        clip[-b:] *= np.cos(np.linspace(0, np.pi / 2, b))[:, None] ** 2
        clip *= 10 ** (db / 20) * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * np.sqrt(2)
        to = int((at - (peak - start) / rate) * RATE)
        if to < 0:
            clip, to = clip[-to:], 0
        n = min(len(clip), len(self.data) - to)
        self.data[to:to + n] += clip[:n]


def write(name, data, lufs, kbps):
    """Brings the mix to a loudness, holds the peaks under -1 dB and encodes it."""
    raw = data.astype(np.float32).tobytes()
    pcm = ['ffmpeg', '-hide_banner', '-nostats', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-']
    log = subprocess.run([*pcm, '-af', 'ebur128', '-f', 'null', '-'], input=raw, capture_output=True).stderr.decode('utf-8', 'replace')
    now = float(log.rsplit('I:', 1)[1].split('LUFS')[0])
    lufs = now if lufs is None else lufs
    chain = f'volume={lufs - now:.2f}dB,alimiter=limit=0.78:attack=4:release=90:level=false'
    subprocess.run([*pcm, '-v', 'error', '-af', chain, '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', str(OUT / name)], input=raw, check=True)
    print(f'{name}: {len(data) / RATE:.2f}s, {now:.1f} -> {lufs} LUFS, {(OUT / name).stat().st_size // 1024} KB')


def show():
    m = Mix(65.5)
    wake, fly, spiral, rise, roof, heaven, gate, reveal = (bar(n) for n in (2, 3, 4, 6, 9, 11, 12.5, 14))
    near, bow, fire, words, back, card = (bar(n) for n in (16, 18, 20, 22, 24, 25))
    # score: its bar 5 lands on the coin
    m.put('207', DROP, -1.5, peak=9.118, start=9.095, fade=(0.012, 1.2))
    # the coin: a glint, a held breath, the drop
    m.put('26', 0.45, -17)
    m.put('185', DROP - 0.04, -8, peak=5.40, start=3.0, length=2.5, fade=(0.7, 0.06))
    m.put('241', DROP - 0.03, 4, peak=0.52, start=0.47)
    m.put('268', DROP, -5, peak=0.05)
    m.put('213', DROP, -7, fade=(0.003, 3.0))
    m.put('174', DROP, -7)
    m.put('239', DROP + 0.25, -9, start=0.3, length=5.2, fade=(0.3, 2.2))
    # light, dragons
    m.put('177', bar(1), -13, peak=0.35, length=4.5, fade=(0.05, 2.0))
    m.put('175', bar(1), -8)
    m.put('174', wake, -9)
    m.put('287', wake + 0.35, -12, peak=0.35, rate=0.84, fade=(0.05, 0.8), pan=-0.35)
    m.put('268', fly, -10, peak=0.05)
    m.put('285', fly + 0.5, -10, peak=1.01, rate=0.8, fade=(0.05, 0.6), pan=0.4)
    m.put('218', spiral, -9)
    m.put('239', fly + 0.6, -15, start=30, length=12.2, fade=(2.0, 1.4))
    m.put('174', rise, -9)
    m.put('65', roof, -10, peak=6.68, start=0.2, length=6.6, fade=(2.0, 0.12))
    # the roof opens, the score hushes
    m.put('268', roof, -5, peak=0.05)
    m.put('212', roof, -10, peak=1.40, start=1.25, fade=(0.004, 4))
    m.put('287', roof + 1.9, -17, peak=1.11, rate=0.72, fade=(0.2, 1.2), pan=0.5)
    m.put('94', heaven, -14, start=14.5, length=9.5, fade=(1.0, 3.0))
    m.put('168', heaven + 0.4, -13, start=1.5, length=8.0, fade=(1.0, 2.5))
    m.put('285', gate + 0.7, -21, peak=1.01, rate=0.7, fade=(0.2, 1.0), pan=-0.5)
    m.put('185', reveal - 0.03, -8, peak=5.40, start=0.6, length=4.86, fade=(1.5, 0.05))
    # the God of Wealth
    m.put('213', reveal, -5, fade=(0.003, 3.0))
    m.put('268', reveal, -3, peak=0.05)
    m.put('220', reveal, -9)
    m.put('174', reveal, -7)
    m.put('177', reveal + 0.1, -14, length=6, fade=(0.1, 3))
    m.put('218', near, -10)
    m.put('26', near + 0.3, -19)
    m.put('168', near + 0.6, -17, start=3.0, length=5.0, fade=(0.8, 1.8))
    m.put('214', bow, -10)
    m.put('240', bow + 1.0, -12, fade=(0.1, 0.8), pan=-0.3)
    m.put('239', bow + 0.9, -9, start=60, length=5.2, fade=(1.2, 1.8))
    # fireworks: the big ones exactly on their picture
    for n, beat, x, db in [(18, 2, -.4, -17), (19, 0, .4, -16), (19, 2, -.6, -17), (20, 0, -.45, -10), (20, 1, .6, -13), (20, 2, .45, -11), (20, 3, -.7, -13), (21, 0, 0, -9), (21, 1, -.3, -13), (21, 2, .7, -12), (21, 3, -.6, -12)]:
        m.put('182' if db > -12 else '232', bar(n, beat), db, peak=0.12 if db > -12 else 0.07, length=1.9, fade=(0.003, 0.5), pan=x, rate=1 - 0.05 * ((n * 4 + beat) % 3))
    m.put('231', fire - 0.05, -17, peak=0.67, length=1.2, pan=0.3)
    # one stroke for every golden character
    for i in range(4):
        m.put('174', words + i * BEAT, -5.5, peak=0.02, rate=1 + 0.03 * i, pan=(i - 1.5) * 0.25)
        m.put('175', words + i * BEAT, -9, pan=(i - 1.5) * 0.25)
    m.put('213', words + 3 * BEAT, -8, fade=(0.003, 3.0))
    m.put('182', bar(23), -12, peak=0.12, length=1.9, fade=(0.003, 0.5))
    m.put('232', bar(23, 2), -14, peak=0.07, pan=0.4)
    # home
    m.put('268', back, -9, peak=0.05)
    m.put('168', back + 0.3, -13, start=2.0, length=7.0, fade=(0.5, 3.0))
    m.put('26', card, -13)
    m.put('211', bar(26, 2), -9, fade=(0.003, 2.0))
    write('show.mp3', m.data, -13.5, 192)


def temple():
    """The yard and the hall at night: a zither over crickets, as a seamless loop. The page loops from PAD to PAD + LOOP."""
    pad, loop, cross = 0.25, 60.0, 4.5
    long = Mix(loop + cross)
    long.put('318dry', 0, 0, length=loop + cross, fade=(0.003, 0.003))
    for i in range(3):
        long.put('20', i * 26.0, -13, start=0.5, length=30, fade=(4, 4))
    ramp = np.linspace(0, np.pi / 2, int(cross * RATE))[:, None]
    body = long.data[:int(loop * RATE)].copy()
    body[:len(ramp)] = body[:len(ramp)] * np.sin(ramp) + long.data[int(loop * RATE):][:len(ramp)] * np.cos(ramp)
    n = int(pad * RATE)
    write('temple.mp3', np.concatenate([body[-n:], body, body[:n]]), -21, 112)


def touches():
    """Short sounds in one file; public/js/audio.js knows where each one starts."""
    m = Mix(14)
    slots = [(0, 0.32), (1, 0.32), (2, 0.32), (3, 0.6), (5, 0.6), (9, 0.6), (12, 0.45), (14, 0)]  # start, peak level
    for i, at in enumerate((1.28, 2.48, 3.90)):  # footsteps
        m.put('319', i + 0.02, 0, peak=at, start=at - 0.02, length=0.55, fade=(0.004, 0.25))
    m.put('241', 3.03, 0, peak=0.52, start=0.49, length=1.6, fade=(0.003, 0.5))  # a coin
    m.put('214', 5.0, 0, length=3.9, fade=(0.003, 1.5))  # a small gong
    m.put('272', 9.0, 0, start=0.45, length=1.7, fade=(0.02, 0.5))  # the gate
    m.put('26', 12.0, 0)
    for (a, level), (b, _) in zip(slots, slots[1:]):
        part = m.data[int(a * RATE):int(b * RATE)]
        part *= level / np.abs(part).max()
    write('touches.mp3', m.data, None, 112)


for job in (show, temple, touches):
    job()
