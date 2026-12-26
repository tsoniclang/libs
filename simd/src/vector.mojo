from tsonic_runtime.number import numeric_type


def _width(n: Int) -> Int:
    var width = 1
    while width < 16 and width * 2 <= n:
        width *= 2
    return width


def _operation[D: DType, width: SIMDLength, //, op: StaticString](
    left: SIMD[D, width], right: SIMD[D, width]
) -> SIMD[D, width]:
    comptime if op == "plus":
        return left + right
    elif op == "minus":
        return left - right
    else:
        return left * right


struct Packed[T: TrivialRegisterPassable, N: Int](ImplicitlyCopyable):
    var _data: Array[Self.T, Self.N]

    def __init__(out self, values: Array[Self.T, Self.N], kind: UInt8):
        self._data = values.copy()

    def __init__(out self, *, copy: Self):
        self._data = copy._data.copy()

    def lanes(self) -> Array[Self.T, Self.N]:
        return self._data.copy()

    @inline(.always)
    def _pair[op: StaticString](self, other: Self) -> Array[Self.T, Self.N]:
        comptime dtype = numeric_type[Self.T]()
        comptime S = Scalar[dtype]
        comptime width = _width(Self.N)
        var result = self._data.copy()
        var a = Pointer(to=self._data).unsafe_bitcast[S]()
        var b = Pointer(to=other._data).unsafe_bitcast[S]()
        var c = Pointer(to=result).unsafe_bitcast[S]()
        for i in range(0, Self.N - width + 1, width):
            var x = a.unsafe_load[width=width](i)
            var y = b.unsafe_load[width=width](i)
            c.unsafe_store[width=width](i, _operation[op](x, y))
        for i in range(Self.N - Self.N % width, Self.N):
            c[unsafe_offset=i] = _operation[op](a[unsafe_offset=i], b[unsafe_offset=i])
        return result^

    def plus(self, other: Self) -> Array[Self.T, Self.N]:
        return self._pair["plus"](other)

    def minus(self, other: Self) -> Array[Self.T, Self.N]:
        return self._pair["minus"](other)

    def times(self, other: Self) -> Array[Self.T, Self.N]:
        return self._pair["times"](other)


def typedLane[T: TrivialRegisterPassable, U: TrivialRegisterPassable, //](value: T, destination: U) -> U:
    comptime if T == U:
        return rebind[U](value)
    else:
        return destination
