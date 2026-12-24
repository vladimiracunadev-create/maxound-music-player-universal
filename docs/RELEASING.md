# Versionado y publicación

## Política de versiones

Maxound sigue [Versionado Semántico 2.0.0](https://semver.org/lang/es/): `MAYOR.MENOR.PARCHE`.

- **PARCHE** (0.1.**x**): correcciones sin cambios de comportamiento ni de datos.
- **MENOR** (0.**x**.0): funciones nuevas. Mientras la versión mayor sea 0, también puede incluir cambios incompatibles, siempre documentados.
- **MAYOR** (**1**.0.0): formatos de datos e interfaces estables.

Los esquemas de datos (IndexedDB `maxound-library-v1` versión 2, SQLite) tienen numeración propia e independiente de la versión del producto. Sus migraciones son siempre aditivas.

## Dónde vive la versión

La versión del producto debe coincidir en **todos** estos archivos:

| Archivo | Campo |
|---|---|
| `VERSION` | contenido completo |
| `package.json` | `version` |
| `Cargo.toml` de `rust/core`, `rust/native`, `rust/wasm` | `version` |
| `src-tauri/Cargo.toml` | `version` |
| `src-tauri/tauri.conf.json` | `version` |
| `www/sections.js` | `APP_VERSION` y `RELEASE_DATE` |
| `www/sw.js` | nombre de la caché `CACHE` |
| `CITATION.cff` | `version` y `date-released` |

`pnpm check` falla si alguno de ellos no coincide con `VERSION`.

## Pasos para publicar

1. Asegúrate de que `main` está en verde (`verify.yml`).
2. Actualiza la versión en todos los archivos de la tabla.
3. Mueve las entradas de **Sin publicar** del `CHANGELOG.md` a una sección nueva `## [x.y.z] — AAAA-MM-DD` y actualiza los enlaces de comparación al final.
4. Actualiza `docs/VALIDATION.md` con los resultados reales de esta versión.
5. Regenera los *lockfiles* de Rust si cambiaron las versiones de los crates: `cargo check --workspace` y `cargo check --manifest-path src-tauri/Cargo.toml`.
6. Ejecuta `pnpm check && pnpm test && pnpm rust:test`.
7. Commit `chore(release): vx.y.z`, etiqueta anotada y *push*:

   ```bash
   git tag -a vx.y.z -m "Maxound x.y.z"
   git push origin main --tags
   ```

8. Crea la *release* en GitHub con las notas del CHANGELOG:

   ```bash
   gh release create vx.y.z --title "Maxound x.y.z" --notes-file <(sed -n '/## \[x.y.z\]/,/## \[/p' CHANGELOG.md | sed '$d')
   ```

9. Opcional: lanza `desktop-build.yml` y adjunta los paquetes a la *release*.
10. La edición web se publica sola en GitHub Pages con cada *push* a `main` (`pages.yml`).
