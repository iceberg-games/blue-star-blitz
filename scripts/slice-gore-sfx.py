# Slice Colin's gore SFX compilation into clips for public/sounds/gore/ (+ manifest.json).
# Source: /workspace/r6shooter-media/gore-sfx-source.wav (52 s, from a YouTube compilation). Segments come from
#   ffmpeg -i gore-sfx-source.wav -af silencedetect=noise=-38dB:d=0.18 -f null -
# and the labels shown on screen in gore-sfx-source.mp4. Each clip: mono, peak-normalized to -1 dBFS, 80 ms fade out.
import json, subprocess, re, sys
SRC = sys.argv[1] if len(sys.argv) > 1 else '/workspace/r6shooter-media/gore-sfx-source.wav'
SEGS = [(4.23,4.78,'dismemberment-1'),(5.60,6.01,'broken-face-1'),(6.87,8.90,'limb-explosion-1'),(9.47,10.68,'limb-explosion-2'),(11.35,12.34,'limb-explosion-3'),(13.09,13.93,'limb-explosion-4'),
  (23.47,24.60,'splash-1'),(24.99,25.63,'splash-3'),(25.82,27.35,'splash-4'),(27.62,28.19,'squish-drop'),(28.44,29.05,'rip'),(29.54,29.94,'squish-1'),(30.31,30.74,'squish-2'),
  (31.20,33.32,'parts-falling'),(33.70,35.23,'flowing'),(35.84,36.88,'splash'),(37.41,40.77,'splash-flowing-1'),(41.42,43.95,'splash-flowing-2'),(44.16,44.43,'sword-stab-1'),
  (44.70,44.96,'sword-stab-2'),(45.24,45.58,'sword-stab-3'),(45.88,46.27,'sword-stab-4'),(46.95,48.22,'sword-slash')]
for a, b, name in SEGS:
    a0 = max(0, a - 0.03); d = min(b - a0 + 0.1, 2.6)
    vd = subprocess.run(['ffmpeg', '-hide_banner', '-ss', str(a0), '-t', str(d), '-i', SRC, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    gain = -1.0 - float(re.search(r'max_volume: (-?[\d.]+) dB', vd).group(1))
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', str(a0), '-t', str(d), '-i', SRC, '-ac', '1', '-af', f'volume={gain}dB,afade=t=out:st={max(0, d - 0.08)}:d=0.08', '-c:a', 'libmp3lame', '-b:a', '128k', f'public/sounds/gore/{name}.mp3'], check=True)
print('sliced', len(SEGS), 'clips; edit public/sounds/gore/manifest.json "kinds" to choose which clips play for each gore event')
