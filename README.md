# Tsonic libraries

Most packages work on JavaScript and Mojo. Raw pointers require Mojo.
Use Node 26 from 26.13.1 for JavaScript, or Mojo 1.3.0 on Linux x64
with glibc 2.38 or later for native executables.

- [@tsonic/json](json/README.md) reads and writes JSON using the caller’s types.
- [@tsonic/memory](memory/README.md) provides lists and arrays to fill before use.
- [@tsonic/pointers](pointers/README.md) provides raw addresses and custom allocators on Mojo.
- [@tsonic/simd](simd/README.md) provides vectors and masks with fixed lane counts.
- [@tsonic/gpu](gpu/README.md) provides device queues, buffers and parallel algorithms.
