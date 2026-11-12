"""Generate original, click-free alarm loops for web, Android and iOS."""
from pathlib import Path
import subprocess
import numpy as np
from scipy.io.wavfile import write

ROOT = Path(__file__).resolve().parent.parent
RATE = 22050
for level in ['high', 'medium', 'low']:
    for index in range(5):
        duration = 6
        t = np.arange(RATE * duration) / RATE
        y = np.zeros_like(t)
        if level == 'high':
            period = [0.32, 0.55, 0.42, 0.65, 0.24][index]
            frequency = [880, 660, 1046, 740, 990][index]
            phase = t % period
            freq = frequency + (220 * np.sin(2*np.pi*t/period) if index == 1 else 150*(phase > period/2))
            envelope = np.clip(phase/0.015, 0, 1)*np.clip((period*0.7-phase)/0.025, 0, 1)
            y = (np.sin(2*np.pi*np.cumsum(freq)/RATE)+0.18*np.sin(4*np.pi*np.cumsum(freq)/RATE))*envelope*0.62
        else:
            notes = ([659, 784, 880, 523, 698] if level == 'medium' else [262, 294, 330, 349, 392])
            interval = 0.65 if level == 'medium' else 1.5
            for n, onset in enumerate(np.arange(0, duration-0.5, interval)):
                x = np.maximum(0, t-onset)
                f = notes[index] * [1, 1.25, 1.5, 1.125][n % 4]
                envelope = (t>=onset)*(1-np.exp(-x/(0.008 if level=='medium' else 0.07)))*np.exp(-x/(0.35 if level=='medium' else 1.0))
                y += (np.sin(2*np.pi*f*x)+0.25*np.sin(2*np.pi*f*2*x))*envelope*(0.62 if level=='medium' else 0.30)
        y *= np.minimum(t/0.02, 1)*np.minimum((duration-t)/0.12, 1)
        y = np.clip(y, -0.95, 0.95)
        name = f'priority_{level}_{index+1}'
        web = ROOT / 'src/assets/priority-sounds' / f'{name}.wav'
        android = ROOT / 'android/app/src/main/res/raw' / f'{name}.wav'
        ios = ROOT / 'ios/App/App' / f'{name}.caf'
        web.parent.mkdir(parents=True, exist_ok=True)
        write(web, RATE, (y*32767).astype(np.int16))
        android.write_bytes(web.read_bytes())
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(web), '-c:a', 'pcm_s16le', str(ios)], check=True)