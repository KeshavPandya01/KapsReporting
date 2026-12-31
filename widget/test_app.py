"""python -m unittest, from this folder"""
import threading
import time
import unittest
from multiprocessing.connection import Listener

import app


class Requests(unittest.TestCase):
    def test_only_known_words_are_accepted(self):
        self.assertEqual(app.parse(b"read 3"), ("read", 3.0))
        self.assertEqual(app.parse(b"show"), ("show", 0.0))
        for junk in (b"GET / HTTP/1.1", b"", b"\xff\xfe", b"read; calc", b"quit"):
            self.assertEqual(app.parse(junk)[0], "")
        self.assertEqual(app.parse(b"read 99")[1], 10.0)
        self.assertEqual(app.parse(b"read nan")[1], 0.0)

    def test_nobody_listening(self):
        self.assertIsNone(app.ask("show", r"\\.\pipe\kaps-test-nobody"))

    def test_a_running_widget_answers_and_survives_junk(self):
        class Fake:
            _do = staticmethod(lambda raw: app.parse(raw)[0] or "unknown")
        pipe = r"\\.\pipe\kaps-test-somebody"
        threading.Thread(target=app.serve, args=(Fake, Listener(pipe, "AF_PIPE")), daemon=True).start()
        self.assertEqual([app.ask(w, pipe) for w in ("show", "junk", "read 2")], ["show", "unknown", "read"])


class Place(unittest.TestCase):
    area = (0, 0, 1920, 1032)

    def test_grows_from_its_bottom_right_corner_and_returns(self):
        small = (1626, 949, 278, 67)
        x, y = app.place(small, (504, 859), self.area)
        self.assertEqual((x + 504, y + 859), (1904, 1016))
        self.assertEqual(app.place((x, y, 504, 859), (278, 67), self.area), (1626, 949))

    def test_never_leaves_the_screen(self):
        for x, y in ((0, 0), (-500, -500), (5000, 5000)):
            nx, ny = app.place((x, y, 278, 67), (504, 859), self.area)
            self.assertTrue(0 <= nx <= 1920 - 504 and 0 <= ny <= 1032 - 859)


class Speaking(unittest.TestCase):
    def test_reads_in_order_and_stops_at_once(self):
        seen = []
        v = app.Voice(seen.append, silent=True)
        v.read(["One.", "Two."])
        v.thread.join(15)
        self.assertEqual(seen, [0, 1, -1])
        seen.clear()
        v.read(["This is a long sentence that takes a good while to say aloud. " * 5])
        time.sleep(0.6)
        self.assertTrue(v.talking)
        t = time.time()
        v.stop()
        self.assertLess(time.time() - t, 1)
        self.assertEqual(seen, [0, -1])


if __name__ == "__main__":
    unittest.main()
