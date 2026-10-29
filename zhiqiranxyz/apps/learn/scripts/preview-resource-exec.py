# Trusted launcher only. Input document is never interpreted as code/arguments.
import os, resource, sys
resource.setrlimit(resource.RLIMIT_CPU, (20, 20))
resource.setrlimit(resource.RLIMIT_FSIZE, (64 * 1024 * 1024, 64 * 1024 * 1024))
resource.setrlimit(resource.RLIMIT_NOFILE, (128, 128))
os.execve(sys.argv[1], sys.argv[1:], dict(os.environ))
