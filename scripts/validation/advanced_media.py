"""Independent, measured media experiments using explicitly provisioned runtimes."""

import argparse
import hashlib
import json
import subprocess
import sys
import wave
from pathlib import Path
from time import monotonic

import numpy as np
from PIL import Image, ImageDraw


def digest(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def mae(image, reference):
    return float(np.abs(np.asarray(image, dtype="float32") - np.asarray(reference, dtype="float32")).mean())


def motion(x):
    image = Image.new("RGB", (256, 144), "#253041")
    draw = ImageDraw.Draw(image)
    for line in range(16, 144, 16):
        draw.line((0, line, 255, line), fill="#344155")
    draw.rounded_rectangle((x, 48, x + 47, 95), radius=8, fill="#f2b252")
    draw.ellipse((x + 14, 62, x + 33, 81), fill="#282028")
    return image


def rife(binary, weights, output):
    left, right, middle = motion(79), motion(95), motion(87)
    for name, image in (("first", left), ("last", right), ("reference", middle)):
        image.save(output / f"{name}.png")
    target = output / "interpolated.png"
    subprocess.run([str(binary), "-0", str(output / "first.png"), "-1", str(output / "last.png"),
                    "-o", str(target), "-m", str(weights), "-j", "1:1:1"], check=True, timeout=120)
    frame = Image.open(target).convert("RGB")
    assert frame.size == middle.size
    baseline = Image.blend(left, right, .5)
    return {"model": weights.name, "resolution": frame.size,
            "maeAgainstMiddle": mae(frame, middle), "blendMae": mae(baseline, middle),
            "referenceMaeAgainstFirst": mae(left, middle)}


def product():
    size = (384, 384)
    alpha = Image.new("L", size)
    mask = ImageDraw.Draw(alpha)
    mask.ellipse((182, 143, 292, 254), fill=255)
    mask.ellipse((204, 165, 269, 231), fill=0)
    mask.rounded_rectangle((88, 116, 239, 274), radius=26, fill=255)
    foreground = Image.new("RGB", size, "#cd5848")
    art = ImageDraw.Draw(foreground)
    art.ellipse((88, 116, 239, 162), fill="#a23c31")
    art.ellipse((97, 120, 230, 152), fill="#3b2722")
    art.text((139, 198), "AURORA", fill="#fff1d2")
    background = Image.new("RGB", size, "#aabccd")
    ImageDraw.Draw(background).ellipse((69, 257, 302, 288), fill="#8396a5")
    return Image.composite(foreground, background, alpha), alpha


def upscale(binary, weights, output):
    reference, _ = product()
    reference.save(output / "reference.png")
    source = output / "low-resolution.png"
    small = reference.resize((96, 96), Image.Resampling.LANCZOS)
    small.save(source)
    target = output / "upscaled.png"
    subprocess.run([str(binary), "-i", str(source), "-o", str(target), "-m", str(weights),
                    "-n", "realesrgan-x4plus", "-s", "4", "-j", "1:1:1", "-t", "64"],
                   check=True, timeout=120)
    result = Image.open(target).convert("RGB")
    assert result.size == reference.size
    baseline = small.resize(reference.size, Image.Resampling.BICUBIC)
    baseline.save(output / "bicubic.png")
    return {"model": "realesrgan-x4plus", "input": small.size, "output": result.size,
            "maeAgainstReference": mae(result, reference), "bicubicMae": mae(baseline, reference)}


def matte(weights, output):
    import onnxruntime as ort
    from rembg.sessions.birefnet_general_lite import BiRefNetSessionGeneralLite

    source, reference = product()
    source.save(output / "source.png")
    reference.save(output / "reference.png")

    class LocalBiRefNet(BiRefNetSessionGeneralLite):
        @classmethod
        def download_models(cls, *args, **kwargs):
            return str(weights)

    settings = ort.SessionOptions()
    settings.intra_op_num_threads = 2
    settings.inter_op_num_threads = 1
    session = LocalBiRefNet("birefnet-general-lite", settings, providers=["CPUExecutionProvider"])
    mask = session.predict(source)[0]
    mask.save(output / "alpha.png")
    result = source.copy()
    result.putalpha(mask)
    result.save(output / "cutout.png")
    expected, observed = np.asarray(reference) > 127, np.asarray(mask) > 127
    assert 0 < observed.sum() < observed.size
    return {"model": "birefnet-general-lite", "resolution": result.size,
            "iou": float(np.logical_and(expected, observed).sum() / np.logical_or(expected, observed).sum()),
            "absoluteAlphaError": mae(reference, mask) / 255, "modelSha256": digest(weights)}


def write_pcm(path, samples):
    with wave.open(str(path), "wb") as target:
        target.setparams((samples.shape[1], 2, 44100, 0, "NONE", "not compressed"))
        target.writeframes(np.rint(samples.clip(-.99, .99) * 32767).astype("<i2").tobytes())


def read_pcm(path):
    with wave.open(str(path), "rb") as source:
        samples = np.frombuffer(source.readframes(source.getnframes()), dtype="<i2")
        return samples.reshape(-1, source.getnchannels()).astype("float32") / 32768


def si_sdr(reference, estimate):
    r, e = reference.reshape(-1), estimate.reshape(-1)
    target = r * (np.dot(r, e) / np.dot(r, r))
    error = e - target
    return float(10 * np.log10((np.dot(target, target) + 1e-12) / (np.dot(error, error) + 1e-12)))


def demucs(weights, output, voice_file):
    checkpoint = weights / "955717e8-8726e21a.th"
    model_hash = digest(checkpoint)
    if model_hash != "8726e21a993978c7ba086d3872e7608d7d5bfca646ca4aca459ffda844faa8b4":
        raise ValueError("O SHA-256 do modelo diverge do identificador oficial.")
    voice_path = output / "voice-reference.wav"
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(voice_file), "-ar", "44100", "-ac", "2",
                    "-af", "apad,atrim=end=6", str(voice_path)], check=True, timeout=30)
    voice = read_pcm(voice_path)
    t = np.arange(len(voice)) / 44100
    rhythm = np.exp(-4 * (t % .5)) * np.minimum(1, (t % .5) * 110)
    chords = sum(np.sin(2 * np.pi * frequency * t) for frequency in (130.81, 196, 261.63, 329.63))
    music = .06 * np.column_stack((chords * rhythm, chords * rhythm))
    mixture = output / "mixture.wav"
    write_pcm(output / "music-reference.wav", music)
    write_pcm(mixture, voice + music)
    subprocess.run([sys.executable, "-m", "demucs", "--repo", str(weights), "--two-stems", "vocals", "--shifts", "0",
                    "--segment", "5", "--clip-mode", "clamp", "-d", "cpu", "-j", "1", "-n", "htdemucs",
                    "-o", str(output), str(mixture)], check=True, timeout=240, cwd=output)
    recovered = output / "htdemucs" / "mixture"
    vocals, accompaniment = (read_pcm(recovered / name) for name in ("vocals.wav", "no_vocals.wav"))
    assert vocals.shape == accompaniment.shape == voice.shape
    original = read_pcm(mixture)
    return {"model": "htdemucs", "modelSha256": model_hash, "duration": len(voice) / 44100,
            "voiceSiSdr": si_sdr(voice, vocals), "mixtureVoiceSiSdr": si_sdr(voice, original),
            "musicSiSdr": si_sdr(music, accompaniment), "mixtureMusicSiSdr": si_sdr(music, original),
            "reconstructionMeanAbsError": float(np.abs(original - vocals - accompaniment).mean())}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("operation", choices=["rife", "upscale", "matte", "demucs"])
    cli.add_argument("output", type=Path)
    cli.add_argument("--binary", type=Path)
    cli.add_argument("--weights", type=Path, required=True)
    cli.add_argument("--voice", type=Path)
    args = cli.parse_args()
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    start = monotonic()
    weights = args.weights.resolve(strict=True)
    if args.operation == "matte":
        result = matte(weights, output)
    elif args.operation == "demucs":
        if not args.voice:
            cli.error("--voice é obrigatório para demucs")
        result = demucs(weights, output, args.voice.resolve(strict=True))
    else:
        if not args.binary:
            cli.error("--binary é obrigatório para rife e upscale")
        binary = args.binary.resolve(strict=True)
        result = {"binarySha256": digest(binary), **dict(rife=rife, upscale=upscale)[args.operation](binary, weights, output)}
    report = {**result, "seconds": round(monotonic() - start, 3), "fixture": "synthetic", "externalCostUsd": 0}
    (output / "report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report))


if __name__ == "__main__":
    main()
