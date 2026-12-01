#!/usr/bin/env python3
"""Regenerate the example projects from examples/make.html (needs the static server on port 8765)."""
import json, os, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__))
r = subprocess.run([sys.executable, os.path.join(here, '..', 'tests', 'cdp.py'), 'http://127.0.0.1:8765/examples/make.html', '30'], capture_output=True, text=True)
if r.returncode:
    sys.exit(r.stdout)
files = json.loads(r.stdout.split('\nRESULT:')[0])
for name, project in files.items():
    project['view'] = None
    with open(os.path.join(here, name), 'w') as f:
        json.dump(project, f, indent=1)
    print('wrote', name, len(project['cubes']), 'cubes')
with open(os.path.join(here, 'index.json'), 'w') as f:
    json.dump([{'name': p['name'], 'file': n} for n, p in files.items()], f, indent=1)
