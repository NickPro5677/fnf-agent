# legacy/ — FNF-Agent 3.0 (motor Python)

Aquí está, sin borrar, la versión 3.0: motor en Python que dibuja PNG, visor web,
bot en Node y MCP por socket UNIX. Sigue funcionando en Termux:

```sh
cd legacy
pkg install python python-pillow nodejs
bash start_all.sh        # visor en http://127.0.0.1:8787
bash check.sh --quick    # pruebas del motor 3.0
```

Cambios hechos en 4.0 para poder publicar el repo sin problemas legales:

- Se quitaron los charts oficiales (`bopeebo`, `tutorial`). Ahora usa las canciones
  originales `primer-paso` y `luz-de-neon` (CC0), copiadas de `web/canciones/`.
- Los tests calculan los números de notas desde el chart en vez de tenerlos fijos.

La línea actual del proyecto es un **motor de ritmo en Rust** (`motor/`) más un cliente de referencia web y agentes; ver [README.md](../README.md) y [docs/vision.md](../docs/vision.md). Este árbol `legacy/` es solo histórico.

Las ventanas de juicio del cliente v4 se alinean con este motor Python y con `fnf-motor`. Los números de notas que aparecen en `docs/` de legacy son de charts antiguos.
