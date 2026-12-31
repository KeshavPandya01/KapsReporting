"""The Kaps Reporting desktop widget: a small window that tells you today's most important tech news when you ask.

    pythonw app.py          show the small widget (or open the card, if it is already running)
    pythonw app.py show     open the card
    pythonw app.py read     open the card and read it aloud
    pythonw app.py stop     stop reading

Only one copy runs. A second start passes its request to the first one over a named pipe, which web pages can't reach.
JARVIS uses the same pipe. The screen is built from src/widget with `npm run widget`.
"""

import ctypes
import os
import re
import sys
import threading
import webbrowser
from ctypes import wintypes
from multiprocessing.connection import Client, Listener
from pathlib import Path

PIPE = r"\\.\pipe\kaps-reporting-widget"
SITE = "https://keshavpandya01.github.io/KapsReporting/"
PAGE = Path(__file__).resolve().parent / "dist" / "index.html"
SMALL, CARD, GAP = (232, 56), (420, 716), 16
ASKS = ("show", "read", "stop")


def ask(what: str, pipe: str = PIPE) -> str | None:
    """Pass a request to the running widget. None means that no widget is running."""
    try:
        with Client(pipe, "AF_PIPE") as c:
            c.send_bytes(what.encode())
            return c.recv_bytes(100).decode() if c.poll(3) else ""
    except (OSError, EOFError):
        return None


def parse(raw: bytes) -> tuple[str, float]:
    """'read 2' means: read, but start in 2 seconds. Anything unknown is ignored."""
    word, _, wait = raw.decode("ascii", "ignore").partition(" ")
    return (word if word in ASKS else ""), min(10.0, float(wait)) if re.fullmatch(r"\d{1,2}(\.\d+)?", wait) else 0.0


def place(old: tuple[int, int, int, int], size: tuple[int, int], area: tuple[int, int, int, int]) -> tuple[int, int]:
    """Grow and shrink from the bottom right corner, and never leave the screen."""
    x, y, w, h = old
    left, top, right, bottom = area
    return max(left, min(x + w, right) - size[0]), max(top, min(y + h, bottom) - size[1])


class Voice:
    """The voice built into Windows. It works offline and sends nothing anywhere."""

    def __init__(self, on_story, silent: bool = False):
        import clr

        clr.AddReference("System.Speech, Version=4.0.0.0, Culture=neutral, PublicKeyToken=31bf3856ad364e35")
        from System.Speech.Synthesis import SpeechSynthesizer

        self.make, self.silent, self.on_story = SpeechSynthesizer, silent, on_story
        self.lock = threading.Lock()
        self.stopped = threading.Event()
        self.thread = None

    @property
    def talking(self) -> bool:
        return bool(self.thread and self.thread.is_alive() and not self.stopped.is_set())

    def read(self, lines: list[str], wait: float = 0) -> None:
        with self.lock:
            self._halt()
            self.stopped = threading.Event()
            self.thread = threading.Thread(target=self._run, args=(lines, wait, self.stopped), daemon=True)
            self.thread.start()

    def stop(self) -> None:
        with self.lock:
            self._halt()

    def _halt(self) -> None:
        self.stopped.set()
        if self.thread:
            self.thread.join(3)

    def _run(self, lines, wait, stopped) -> None:
        voice = self.make()
        try:
            if self.silent:
                voice.Volume = 0
            if not stopped.wait(wait):
                for n, line in enumerate(lines):
                    self.on_story(n)
                    said = voice.SpeakAsync(line)
                    while not said.IsCompleted and not stopped.wait(0.05):
                        pass
                    if stopped.wait(0.35):  # a short breath between stories
                        break
            voice.SpeakAsyncCancelAll()
        finally:
            voice.Dispose()
            self.on_story(-1)


class Shell:
    """Everything the screen may ask Windows to do. Names that start with _ are hidden from it."""

    def __init__(self, silent: bool):
        self._window = None
        self._ready = threading.Event()
        self._scale = 1.0
        self._voice = Voice(self._reading, silent)

    def _js(self, code: str) -> None:
        if self._ready.wait(20):
            self._window.evaluate_js(code)

    def _reading(self, n: int) -> None:
        try:
            self._js(f"window.widget?.reading({int(n)})")
        except Exception:  # the window closed while it was reading
            pass

    def _do(self, raw: bytes) -> str:
        """A request from a second start or from JARVIS."""
        what, wait = parse(raw)
        if what == "stop":
            was = self._voice.talking
            self._voice.stop()
            return "stopped" if was else "quiet"
        if what:
            threading.Thread(target=self._js, args=(f"window.widget?.show({'true' if what == 'read' else 'false'}, {wait})",), daemon=True).start()
            return "ok"
        return "unknown"

    def size(self, is_open: bool) -> None:
        put(handle(self._window), CARD if is_open else SMALL, bool(is_open), self._scale)

    def read(self, lines: list, wait: float = 0) -> None:
        self._voice.read([str(line)[:400] for line in lines[:6]], min(10.0, float(wait)))

    def stop(self) -> None:
        self._voice.stop()

    def story(self, story_id: str) -> None:
        if re.fullmatch(r"[\w-]{1,120}", str(story_id)):  # only ever opens our own site
            webbrowser.open(f"{SITE}#{story_id}")

    def quit(self) -> None:
        self._voice.stop()
        self._window.destroy()


user32 = ctypes.WinDLL("user32")
user32.GetWindowLongPtrW.restype, user32.GetWindowLongPtrW.argtypes = ctypes.c_ssize_t, [wintypes.HWND, ctypes.c_int]
user32.SetWindowLongPtrW.argtypes = [wintypes.HWND, ctypes.c_int, ctypes.c_ssize_t]
user32.SetWindowPos.argtypes = [wintypes.HWND, wintypes.HWND, *[ctypes.c_int] * 4, wintypes.UINT]
user32.GetWindowRect.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.RECT)]


def handle(window) -> int:
    return window.native.Handle.ToInt64()


def work_area() -> tuple[int, int, int, int]:
    """The main screen without the taskbar."""
    r = wintypes.RECT()
    user32.SystemParametersInfoW(0x30, 0, ctypes.byref(r), 0)
    return r.left, r.top, r.right, r.bottom


def put(hwnd: int, size: tuple[int, int], on_top: bool, scale: float, corner: bool = False) -> None:
    """Size, position and layer in one step, so nothing flickers. It is above other windows only while you are using it."""
    left, top, right, bottom = work_area()
    w, h = min(round(size[0] * scale), right - left), min(round(size[1] * scale), bottom - top)
    if corner:
        gap = round(GAP * scale)
        x, y = right - gap - w, bottom - gap - h
    else:
        r = wintypes.RECT()
        user32.GetWindowRect(hwnd, ctypes.byref(r))
        x, y = place((r.left, r.top, r.right - r.left, r.bottom - r.top), (w, h), (left, top, right, bottom))
    user32.SetWindowPos(hwnd, -1 if on_top else -2, x, y, w, h, 0x10)  # doesn't take the keyboard from what you are typing in


def dress(window, scale: float) -> None:
    """Round corners, no button on the taskbar, and a place in the bottom right corner."""
    hwnd, corner = handle(window), ctypes.c_int(2)
    ctypes.windll.dwmapi.DwmSetWindowAttribute(wintypes.HWND(hwnd), 33, ctypes.byref(corner), 4)
    user32.SetWindowLongPtrW(hwnd, -20, (user32.GetWindowLongPtrW(hwnd, -20) | 0x80) & ~0x40000)
    put(hwnd, SMALL, False, scale, corner=True)


def serve(shell: Shell, listener: Listener) -> None:
    while True:
        try:
            with listener.accept() as c:
                if c.poll(2):
                    c.send_bytes(shell._do(c.recv_bytes(100)).encode())
        except (OSError, EOFError):
            continue


def main() -> None:
    args = [a for a in sys.argv[1:] if a in ASKS]
    if ask(args[0] if args else "show") is not None or args == ["stop"]:
        return
    if not PAGE.exists():
        ctypes.windll.user32.MessageBoxW(None, "Run 'npm run widget' in the project folder first.", "Kaps Reporting", 0x40)
        return
    try:
        listener = Listener(PIPE, "AF_PIPE")
    except OSError:  # another copy started at the same moment
        return

    import webview

    shell = Shell(silent="--silent" in sys.argv)
    _, _, right, bottom = work_area()
    window = webview.create_window("Kaps Reporting", str(PAGE), js_api=shell, x=right - SMALL[0] - GAP, y=bottom - SMALL[1] - GAP, width=SMALL[0], height=SMALL[1],
                                   min_size=(120, 40), frameless=True, easy_drag=False, resizable=False, background_color="#14161b")
    shell._window = window

    def ready() -> None:
        shell._scale = float(window.evaluate_js("devicePixelRatio") or 1)  # display scaling and Windows' text size together
        dress(window, shell._scale)
        shell._ready.set()
        if args:
            shell._do(args[0].encode())

    window.events.loaded += ready
    threading.Thread(target=serve, args=(shell, listener), daemon=True).start()
    webview.start(private_mode=True, debug="--debug" in sys.argv)
    os._exit(0)  # the pipe thread is still waiting


if __name__ == "__main__":
    main()
