#!/usr/bin/env python3
"""Open a test page in headless Chrome and wait, in real time, until its #out element shows a RESULT line.

Uses the Chrome DevTools Protocol over a minimal stdlib WebSocket client (no virtual time, so audio
worklets and other off-main-thread work finish normally).

Usage: tests/cdp.py URL [timeout_seconds]   -> prints the #out text, exit code 0 on RESULT: PASS
(SHOT=file.png also saves a screenshot.)
"""
import base64, json, os, socket, struct, subprocess, sys, tempfile, time, urllib.request

CHROME = os.environ.get('CHROME', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')


class WS:
    def __init__(self, url):
        host, rest = url[len('ws://'):].split('/', 1)
        h, p = host.split(':')
        self.s = socket.create_connection((h, int(p)))
        key = base64.b64encode(os.urandom(16)).decode()
        self.s.sendall((f'GET /{rest} HTTP/1.1\r\nHost: {host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'
                        f'Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n').encode())
        buf = b''
        while b'\r\n\r\n' not in buf:
            buf += self.s.recv(4096)
        self.buf = buf.split(b'\r\n\r\n', 1)[1]
        self.id = 0

    def send(self, obj):
        data = json.dumps(obj).encode()
        mask = os.urandom(4)
        n = len(data)
        head = b'\x81' + (bytes([0x80 | n]) if n < 126 else bytes([0x80 | 126]) + struct.pack('>H', n) if n < 65536 else bytes([0x80 | 127]) + struct.pack('>Q', n))
        self.s.sendall(head + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))

    def _read(self, n):
        while len(self.buf) < n:
            chunk = self.s.recv(65536)
            if not chunk:
                raise EOFError
            self.buf += chunk
        out, self.buf = self.buf[:n], self.buf[n:]
        return out

    def recv(self):
        msg = b''
        while True:
            b1, b2 = self._read(2)
            n = b2 & 0x7f
            if n == 126: n = struct.unpack('>H', self._read(2))[0]
            elif n == 127: n = struct.unpack('>Q', self._read(8))[0]
            msg += self._read(n)
            if b1 & 0x80:
                return json.loads(msg)

    def call(self, method, **params):
        self.id += 1
        self.send({'id': self.id, 'method': method, 'params': params})
        while True:
            m = self.recv()
            if m.get('id') == self.id:
                return m.get('result', {})


def main():
    url = sys.argv[1]
    timeout = float(sys.argv[2]) if len(sys.argv) > 2 else 90
    port = 9300 + os.getpid() % 500
    profile = tempfile.mkdtemp(prefix='cg-chrome-')
    proc = subprocess.Popen([CHROME, '--headless=new', '--disable-gpu', f'--remote-debugging-port={port}', f'--user-data-dir={profile}',
                             '--autoplay-policy=no-user-gesture-required', '--window-size=1500,1000', 'about:blank'],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(100):
            try:
                tabs = json.load(urllib.request.urlopen(f'http://127.0.0.1:{port}/json'))
                page = next(t for t in tabs if t['type'] == 'page')
                break
            except Exception:
                time.sleep(0.1)
        ws = WS(page['webSocketDebuggerUrl'])
        ws.call('Page.navigate', url=url)
        text, end = '', time.time() + timeout
        while time.time() < end:
            time.sleep(0.5)
            r = ws.call('Runtime.evaluate', expression="(document.getElementById('out')||{}).textContent||''", returnByValue=True)
            text = r.get('result', {}).get('value', '') or ''
            if 'RESULT:' in text:
                break
        else:
            text += '\nRESULT: FAIL (timeout)'
        if os.environ.get('SHOT'):                       # optional screenshot of the page
            with open(os.environ['SHOT'], 'wb') as f:
                f.write(base64.b64decode(ws.call('Page.captureScreenshot', format='png')['data']))
        print(text)
        sys.exit(0 if 'RESULT: PASS' in text else 1)
    finally:
        proc.terminate()


if __name__ == '__main__':
    main()
