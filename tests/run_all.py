"""Runs the browser tests one after another (they share a port) and stops with an error if any of them fails.
  python3 tests/run_all.py          the page tests, about 13 minutes on a small machine
  python3 tests/run_all.py --3d     the 3D viewer tests as well, about 15 minutes more
  python3 tests/run_all.py cards    only the tests whose name contains "cards"
"""
import os, re, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__))
names = sorted(f[:-3] for f in os.listdir(HERE) if f.startswith("test_") and f.endswith(".py"))
want = [a for a in sys.argv[1:] if not a.startswith("-")]
if want: names = [n for n in names if any(w in n for w in want)]
elif "--3d" not in sys.argv: names = [n for n in names if "_3d_" not in n]
failed = []
for n in names:
    t = time.time(); r = subprocess.run([sys.executable, n + ".py"], cwd=HERE, capture_output=True, text=True); out = r.stdout + r.stderr
    bad = [l for l in out.splitlines() if re.match(r"BAD|PAGEERROR|CONSOLE|HTTP \d|Traceback|\w*Error\b", l)]
    ok = r.returncode == 0 and not bad and ("problems: none" in out)
    print(f"{'pass' if ok else 'FAIL'}  {n}  {time.time() - t:.0f} s", flush=True)
    if not ok: failed.append(n); print("\n".join("      " + l[:300] for l in (bad or out.splitlines()[-8:])), flush=True)
print("failed: " + ", ".join(failed) if failed else "all passed"); sys.exit(bool(failed))
