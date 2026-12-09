"""Offline technical inspection of quarantined media; not editorial approval.
Run as a restricted worker with no network, CPU/memory limits and private storage.
"""
import json
import math
import re
import subprocess
from fractions import Fraction
from pathlib import Path


def inspect_asset(root, asset_id, max_bytes, probe_binary='/usr/bin/ffprobe'):
    if not isinstance(asset_id, str) or not re.fullmatch(r'[a-f0-9]{32}', asset_id):
        raise ValueError('invalid_asset_id')
    path = Path(root).resolve() / (asset_id + '.asset')
    if path.is_symlink() or not path.is_file() or not 0 < path.stat().st_size <= max_bytes:
        raise ValueError('invalid_asset_file')
    command = [probe_binary, '-v', 'error', '-protocol_whitelist', 'file',
               '-format_whitelist', 'mov,matroska,webm,mp3,wav,ogg,flac,aac',
               '-max_streams', '16', '-max_alloc', '67108864',
               '-probesize', '10000000', '-analyzeduration', '10000000',
               '-show_entries', 'format=format_name,duration:stream=codec_type,codec_name,width,height,pix_fmt,avg_frame_rate,sample_rate,channels:stream_disposition=attached_pic',
               '-of', 'json', '-i', str(path)]
    try:
        result = subprocess.run(command, capture_output=True, timeout=30, check=True)
        data = json.loads(result.stdout)
        duration = float(data['format']['duration'])
        if not math.isfinite(duration) or not 0 < duration <= 21600:
            raise ValueError('invalid_duration')
        streams = data['streams']
        video = [s for s in streams if s.get('codec_type') == 'video' and not s.get('disposition', {}).get('attached_pic')]
        audio = [s for s in streams if s.get('codec_type') == 'audio']
        if not video and not audio:
            raise ValueError('no_media')
        for s in video:
            if not 0 < int(s['width']) <= 3840 or not 0 < int(s['height']) <= 2160:
                raise ValueError('unsupported_dimensions')
            rate = Fraction(s['avg_frame_rate'])
            if not 0 < rate <= 120:
                raise ValueError('unsupported_frame_rate')
        for s in audio:
            if not 0 < int(s['channels']) <= 8 or not 8000 <= int(s['sample_rate']) <= 192000:
                raise ValueError('unsupported_audio')
        # Metadata compatibility only: full decoding and normalization still required.
        candidate = (len(video) == len(audio) == 1 and
                     video[0].get('codec_name') == 'h264' and
                     video[0].get('pix_fmt') == 'yuv420p' and
                     video[0].get('width') == 1280 and video[0].get('height') == 720 and
                     Fraction(video[0]['avg_frame_rate']) == 25 and
                     audio[0].get('codec_name') == 'aac' and
                     int(audio[0]['sample_rate']) == 48000 and int(audio[0]['channels']) == 2)
        return {'asset_id': asset_id, 'duration_ms': round(duration * 1000),
                'format': data['format']['format_name'], 'video': video, 'audio': audio,
                'house_format_candidate': candidate, 'requires_full_decode': True,
                'publishable': False}
    except (subprocess.SubprocessError, OSError, ValueError, KeyError, TypeError, ZeroDivisionError) as exc:
        raise ValueError('technical_inspection_failed') from exc
