# Tsonic libraries

Most packages work on JavaScript and Mojo. Raw pointers require Mojo.
Use Node 26 from 26.13.1 for JavaScript and Mojo 1.3.0 for native builds.
Follow the [installation guide](https://github.com/tsoniclang/tsonic/blob/main/docs/handbook/start/install.md)
for Linux x64 with glibc or macOS 13.5 and later on Apple silicon.
The GPU package requires Linux x64.

- [@tsonic/json](json/README.md) reads and writes JSON using the caller’s types.
- [@tsonic/memory](memory/README.md) provides lists and arrays to fill before use.
- [@tsonic/pointers](pointers/README.md) provides raw addresses and custom allocators on Mojo.
- [@tsonic/simd](simd/README.md) provides vectors and masks with fixed lane counts.
- [@tsonic/gpu](gpu/README.md) provides device queues, buffers and parallel algorithms.
