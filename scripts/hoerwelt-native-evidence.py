"""Collect resolved Android coordinates, Metro module evidence and OSV results."""
from pathlib import Path
import json
import re
import sys
import urllib.request

out, build = map(Path, sys.argv[1:])
report = (out / "gradle-dependencies.txt").read_text()
graph = {}
active = None
for line in report.splitlines():
    heading = re.match(r"^(debugRuntimeClasspath|releaseRuntimeClasspath)\s+-", line)
    if heading:
        active = heading[1]
        graph[active] = set()
    elif active and not line.strip():
        active = None
    elif active:
        module = re.search(r"[+\\]--- ([\w.\-]+):([\w.\-]+)(?::([^ \t]+))?(?: -> ([^ \t]+))?", line)
        if module:
            group, name, declared, resolved = module.groups()
            version = resolved or declared
            if version and re.fullmatch(r"[a-zA-Z0-9._+\-]+", version):
                graph[active].add((group, name, version))

if not all(graph.get(k) for k in ("releaseRuntimeClasspath", "debugRuntimeClasspath")):
    raise RuntimeError("Gradle runtime graphs unavailable")

def save(name, value):
    (out / name).write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n")

save("maven-coordinates.json", {key: sorted(items) for key, items in graph.items()})
sources = set()

def collect_sources(mapping):
    sources.update(mapping.get("sources", []))
    for section in mapping.get("sections", []):
        collect_sources(section.get("map", {}))

maps = sorted(build.glob("generated/sourcemaps/**/*.map"))
for path in maps:
    if "release" in path.parts:
        collect_sources(json.loads(path.read_text()))
save("metro-release-sources.json", {"status": "available" if sources else "not_generated", "sources": sorted(sources)})

coordinates = sorted(set.union(*graph.values()))
queries = [{"package": {"ecosystem": "Maven", "name": f"{group}:{name}"}, "version": version}
           for group, name, version in coordinates]
request = urllib.request.Request("https://api.osv.dev/v1/querybatch", data=json.dumps({"queries": queries}).encode(),
                                 headers={"Content-Type": "application/json"})
try:
    with urllib.request.urlopen(request, timeout=30) as response:
        results = json.load(response)["results"]
    if len(results) != len(queries):
        raise ValueError("Incomplete OSV response")
    save("maven-osv.json", {"status": "available", "results": list(zip(queries, results))})
    print(f"Maven OSV: {len(queries)} coordinates; {sum(bool(result.get('vulns')) for result in results)} with advisories")
except (OSError, ValueError, KeyError) as error:
    save("maven-osv.json", {"status": "unavailable", "error": type(error).__name__, "queries": queries})
    print("::warning::Maven advisory service unavailable. Release assessment remains open.")
