# Build Notes

- Upstream Gamescope: https://github.com/ValveSoftware/gamescope
- Upstream CuNNy: https://github.com/funnyplanter/CuNNy
- Base commit is recorded in `UPSTREAM_COMMIT.txt`; apply `gamescope-cunny.patch` before building with `meson` and `ninja`.
- Copy the compiled gamescope binary to `bin/gamescope-cunny` alongside `bin/cunny-run` and `bin/cunny_resolve.py`, and ensure `bin/gamescope-cunny` and `bin/cunny-run` are executable (`chmod +x`).
