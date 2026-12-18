"""A quiet music bed made by code: no samples, no licence, no credit line. Deterministic.
Usage: python music.py OUT.wav SECONDS
Four slow chords (D, Bm, G, A) as soft sine pads with a low root note."""
import sys
import wave
import numpy as np

RATE = 48000
CHORDS = [(73.42, (1, 1.25, 1.5)), (61.74, (1, 1.2, 1.5)), (98.0, (1, 1.25, 1.5)), (110.0, (1, 1.25, 1.5))]
SPAN = 8.0


def make(seconds):
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    out = np.zeros((2, n))
    for k in range(int(seconds // SPAN) + 2):
        root, ratios = CHORDS[k % 4]
        a, b = int(k * SPAN * RATE), min(n, int((k * SPAN + SPAN + 3) * RATE))
        if a >= n:
            break
        tt = t[a:b] - k * SPAN
        env = np.minimum(1, tt / 3) * np.minimum(1, np.maximum(0, SPAN + 3 - tt) / 3)
        pad = sum(amp * np.sin(2 * np.pi * root * r * mult * tt) for r in ratios for mult, amp in ((2, 1.0), (4, .3)))
        low = np.sin(2 * np.pi * root * tt)
        sig = (pad * .12 + low * .3) * env
        out[0, a:b] += sig
        out[1, a:b] += np.roll(sig, 41)
    out *= np.minimum(1, t / 2) * np.minimum(1, (seconds - t) / 3)
    out /= max(1e-6, np.abs(out).max())
    return (out * .5 * 32767).astype('<i2')


if __name__ == '__main__':
    data = make(float(sys.argv[2]))
    with wave.open(sys.argv[1], 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(RATE)
        w.writeframes(data.T.copy().tobytes())
    print('wrote', sys.argv[1])
