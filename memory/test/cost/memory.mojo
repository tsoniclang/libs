from std.time import perf_counter_ns


def fill(values: MutSpan[UInt8, _], seed: UInt32) -> UInt32:
    for i in range(len(values)):
        values[i] = UInt8((UInt32(i) + seed) % 256)
    var total = UInt32(0)
    for i in range(len(values)):
        total += UInt32(values[i])
    return total


def bench(name: String) raises -> Tuple[Int, UInt32]:
    var total = UInt32(0)
    var start = perf_counter_ns()
    if name == "unfilled":
        for seed in range(512):
            var data = List[UInt8](unsafe_uninit_length=4096)
            total += fill(Span(data), UInt32(seed))
    elif name == "fixed":
        for seed in range(512):
            var data = Array[UInt8, 4096](uninitialized=True)
            total += fill(Span(data), UInt32(seed))
    else:
        raise Error("Unknown storage case")
    return (Int(perf_counter_ns() - start), total)
