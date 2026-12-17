# Build Notes

- Upstream Gamescope: https://github.com/ValveSoftware/gamescope
- Upstream CuNNy: https://github.com/funnyplanter/CuNNy
- Base commit recorded in UPSTREAM_COMMIT.txt; apply gamescope-cunny.patch before building with meson/ninja.
- Copy the compiled gamescope binary to `bin/gamescope-cunny` and place `cunny-run` alongside it in `bin/cunny-run` with `chmod +x`.
