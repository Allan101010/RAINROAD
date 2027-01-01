"""Rehace motos/archivos.json: la lista de archivos que el juego guarda para jugar sin internet."""
import hashlib, json, pathlib
D = pathlib.Path(__file__).resolve().parent.parent / "motos"
NO = {"archivos.json", "sw.js"}
L = {}
for f in sorted(D.rglob("*")):
    n = f.relative_to(D).as_posix()
    if f.is_file() and n not in NO:
        L["./" if n == "index.html" else n] = hashlib.sha256(f.read_bytes()).hexdigest()[:10]
(D / "archivos.json").write_text(json.dumps(L, indent=0) + "\n")
print(len(L), "archivos")
