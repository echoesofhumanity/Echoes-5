"""Pilot scheduled RTSP publisher. Requires a separate MediaMTX instance.
Does not provide seamless switching or prove that viewers received the stream.
"""
import re
import subprocess
import time
from pathlib import Path


class Playout:
    def __init__(self, scheduler, port, fallback_id=None, ffmpeg='/usr/bin/ffmpeg'):
        if type(port) is not int or not 1024 <= port <= 65535:
            raise ValueError('invalid_port')
        self.scheduler = scheduler
        self.destination = f'rtsp://127.0.0.1:{port}/echoes-tv-auto'
        self.fallback_id = fallback_id
        self.ffmpeg = ffmpeg

    def command(self, decision, now_ms):
        asset = decision.get('asset_id', '')
        if decision.get('source') not in ('scheduled', 'fallback') or not re.fullmatch(r'[a-f0-9]{32}', asset):
            raise ValueError('invalid_source')
        path = self.scheduler.root / (asset + '.mp4')
        if path.is_symlink() or not path.is_file() or not path.stat().st_size:
            raise ValueError('missing_derivative')
        offset = decision['offset_ms']
        duration = decision['until_ms'] - now_ms
        if type(offset) is not int or offset < 0 or not 0 < duration <= 21600000:
            raise ValueError('invalid_interval')
        cmd = [self.ffmpeg, '-nostdin', '-v', 'error', '-re']
        if decision['source'] == 'fallback':
            cmd += ['-stream_loop', '-1']
        # Accurate seek requires encoding; the pilot must be benchmarked on its host.
        cmd += ['-ss', f'{offset / 1000:.3f}', '-protocol_whitelist', 'file',
                '-f', 'mov', '-i', str(path), '-t', f'{duration / 1000:.3f}',
                '-map', '0:v:0', '-map', '0:a:0', '-c:v', 'libx264',
                '-preset', 'ultrafast', '-threads', '2', '-pix_fmt', 'yuv420p',
                '-b:v', '1500k', '-maxrate', '2000k', '-bufsize', '4000k',
                '-g', '50', '-c:a', 'aac', '-ar', '48000', '-ac', '2', '-b:a', '128k',
                '-f', 'rtsp', '-rtsp_transport', 'tcp', self.destination]
        return cmd

    @staticmethod
    def now():
        return time.time_ns() // 1000000

    @staticmethod
    def stop(process):
        if process.poll() is None:
            process.terminate()
            try:
                process.wait(timeout=2)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()

    def run_once(self):
        now = self.now()
        decision = getattr(self.scheduler, 'begin', self.scheduler.resolve)(now, self.fallback_id)
        if decision['source'] == 'offline':
            time.sleep(1)
            return 'offline'
        process = subprocess.Popen(self.command(decision, now), stdin=subprocess.DEVNULL,
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            deadline = time.monotonic() + (decision['until_ms'] - now) / 1000 + 3
            while process.poll() is None:
                time.sleep(0.5)
                current = self.scheduler.resolve(self.now(), self.fallback_id)
                if (current['source'], current.get('asset_id'), current.get('slot_id')) != (decision['source'], decision.get('asset_id'), decision.get('slot_id')):
                    return 'source_changed'
                if time.monotonic() >= deadline:
                    return 'deadline'
            return 'process_completed' if process.returncode == 0 else 'process_failed'
        finally:
            self.stop(process)

    def run(self):
        while True:
            try:
                result = self.run_once()
            except (OSError, ValueError):
                result = 'process_failed'
            if result == 'process_failed':
                time.sleep(2)
