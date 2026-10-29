"""Trusted supervisor. No DB/cloud environment or inherited service descriptors.
Native children retain sandbox policy; aggregate RSS/process monitor is a local
fail-closed control, not a kernel cgroup/container memory guarantee.
"""
import os, resource, sys, subprocess, time, signal, json
limits = {'seconds': 25, 'rssMiB': 768, 'processes': 12}
args = sys.argv[1:]
if args[:1] == ['--limits']:
    limits.update(json.loads(args[1])); args = args[2:]
if set(limits) != {'seconds', 'rssMiB', 'processes'} or not 0.1 <= limits['seconds'] <= 25 or not 16 <= limits['rssMiB'] <= 768 or not 1 <= limits['processes'] <= 12:
    raise SystemExit('CONVERTER_INVALID_LIMIT')
if len(args) < 4 or args[:2] != ['/usr/bin/sandbox-exec', '-f']:
    raise SystemExit('CONVERTER_REQUIRES_SANDBOX')
def restrict():
    resource.setrlimit(resource.RLIMIT_CPU, (20, 20))
    resource.setrlimit(resource.RLIMIT_FSIZE, (64 * 1024 * 1024, 64 * 1024 * 1024))
    resource.setrlimit(resource.RLIMIT_NOFILE, (128, 128))
child = subprocess.Popen(args, env=dict(os.environ), close_fds=True, start_new_session=True, preexec_fn=restrict)
cleaned = False
def cleanup(*_):
    global cleaned
    if cleaned: return
    try: os.killpg(child.pid, signal.SIGKILL)
    except ProcessLookupError: pass
    cleaned = True
for sig in [signal.SIGTERM, signal.SIGINT]:
    signal.signal(sig, lambda *_: (cleanup(), sys.exit(125)))
started = time.monotonic()
try:
    while child.poll() is None:
        # Numbers only: never inspect service command lines or environments.
        result = subprocess.run(['/bin/ps', '-axo', 'pgid=,rss='], capture_output=True, text=True, timeout=2, check=True, env={'PATH':'/usr/bin:/bin'})
        members = [int(row.split()[1]) for row in result.stdout.splitlines() if len(row.split()) == 2 and int(row.split()[0]) == child.pid]
        reason = 'CONVERTER_DEADLINE' if time.monotonic()-started > limits['seconds'] else 'CONVERTER_RSS_LIMIT' if sum(members) > limits['rssMiB']*1024 else 'CONVERTER_PROCESS_LIMIT' if len(members) > limits['processes'] else None
        if reason:
            print(reason, file=sys.stderr); cleanup(); child.wait(); sys.exit(124)
        time.sleep(.05)
    sys.exit(child.returncode if child.returncode >= 0 else 128-child.returncode)
finally:
    cleanup()
