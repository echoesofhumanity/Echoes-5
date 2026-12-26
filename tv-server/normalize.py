"""Private playout derivatives. Run in a network-isolated, resource-limited worker.
Never authorizes publication; originals remain immutable.
"""
import math
import os
import re
import subprocess
import tempfile
from pathlib import Path

from media_probe import inspect_asset


def normalize_asset(source_root, derivative_root, asset_id, max_input_bytes,
                    max_output_bytes, timeout=1800, ffmpeg='/usr/bin/ffmpeg',
                    ffprobe='/usr/bin/ffprobe'):
    if not re.fullmatch(r'[a-f0-9]{32}', asset_id or ''):
        raise ValueError('invalid_asset_id')
    if max_output_bytes < 65536 or not 0 < timeout <= 21600:
        raise ValueError('invalid_limits')
    source = Path(source_root).resolve()
    target = Path(derivative_root).resolve()
    if source == target or source in target.parents or target in source.parents:
        raise ValueError('separate_storage_required')
    target.mkdir(mode=0o700, parents=True, exist_ok=True)
    if target.stat().st_mode & 0o077:
        raise ValueError('storage_not_private')
    final = target / (asset_id + '.mp4')
    if final.exists():
        raise FileExistsError('derivative_exists')
    info = inspect_asset(source, asset_id, max_input_bytes, ffprobe)
    duration = info['duration_ms'] / 1000
    seconds = str(duration)
    with tempfile.TemporaryDirectory(dir=target) as temp:
        output = Path(temp) / (asset_id + '.asset')
        cmd = [ffmpeg, '-nostdin', '-hide_banner', '-v', 'error', '-xerror',
               '-filter_threads', '1', '-threads', '2', '-err_detect', 'explode',
               '-protocol_whitelist', 'file', '-format_whitelist',
               'mov,matroska,webm,mp3,wav,ogg,flac,aac', '-i', str(source / (asset_id + '.asset'))]
        if not info['video']:
            cmd += ['-f', 'lavfi', '-i', 'color=c=0x081522:s=1280x720:r=25']
        if not info['audio']:
            cmd += ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo']
        cmd += ['-map', '0:V:0' if info['video'] else '1:v:0',
                '-map', '0:a:0' if info['audio'] else '1:a:0',
                '-map_metadata', '-1', '-map_chapters', '-1', '-sn', '-dn',
                '-vf', 'scale=1280:720:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=25',
                '-af', 'apad', '-t', seconds, '-c:v', 'libx264', '-threads', '2',
                '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-b:v', '1500k',
                '-maxrate', '2000k', '-bufsize', '4000k', '-g', '50', '-keyint_min', '50',
                '-sc_threshold', '0', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000',
                '-ac', '2', '-movflags', '+faststart', '-fs', str(max_output_bytes),
                '-f', 'mp4', '-n', str(output)]
        subprocess.run(cmd, check=True, timeout=timeout, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        result = inspect_asset(temp, asset_id, max_output_bytes, ffprobe)
        if (not result['house_format_candidate'] or output.stat().st_size >= max_output_bytes
                or abs(result['duration_ms'] - info['duration_ms']) > 150):
            raise ValueError('derivative_validation_failed')
        subprocess.run([ffmpeg, '-nostdin', '-v', 'error', '-xerror', '-threads', '2',
                        '-protocol_whitelist', 'file', '-f', 'mov', '-i', str(output),
                        '-map', '0:v:0', '-map', '0:a:0', '-f', 'null', '-'],
                       check=True, timeout=timeout, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        os.chmod(output, 0o600)
        with output.open('rb') as f:
            os.fsync(f.fileno())
        os.link(output, final)  # atomic, never overwrites an existing derivative
        fd = os.open(target, os.O_DIRECTORY)
        try:
            os.fsync(fd)
        finally:
            os.close(fd)
    return {'asset_id': asset_id, 'duration_ms': result['duration_ms'],
            'size': final.stat().st_size, 'technical_ready': True, 'publishable': False}
