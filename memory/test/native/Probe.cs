using System;
using System.Diagnostics;
using System.Runtime.InteropServices;

static unsafe class Probe
{
    const uint expected = 16 * 1024 * 1024;
    static uint Provider()
    {
        var (data, length) = index.listMemory<byte>(expected, 1);
        NativeMemory.Free((void*)data);
        return length;
    }

    static uint Direct()
    {
        void* data = NativeMemory.AllocZeroed(expected, 1);
        NativeMemory.Free(data);
        return expected;
    }

    static void Main()
    {
        if (index.listMemory<byte>(0, 1) != (0, 0) || index.arrayMemory<int>(0, 0, 0) != (0, 0))
            throw new Exception();
        var (data, count) = index.listMemory<nint>(32, 0);
        try
        {
            if (count != 32) throw new Exception();
            foreach (nint slot in new ReadOnlySpan<nint>((void*)data, 32))
                if (slot != 0) throw new Exception("Descriptor was not empty");
        }
        finally { NativeMemory.Free((void*)data); }
        var (fixedData, length) = index.arrayMemory<Half>(3, 2, 3);
        try
        {
            var items = new Span<Half>((void*)fixedData, (int)length);
            items.Fill((Half)7);
            if (items[2] != (Half)7) throw new Exception();
        }
        finally { NativeMemory.Free((void*)fixedData); }
        try { index.arrayMemory<int>(1, 0, 2); throw new Exception(); }
        catch (InvalidOperationException) { }
        Measure(16);
    }

    static long Time(Func<uint> operation, int repeats)
    {
        uint total = 0;
        long start = Stopwatch.GetTimestamp();
        for (int i = 0; i < repeats; ++i) total += operation();
        long ticks = Stopwatch.GetTimestamp() - start;
        if (total != expected * (uint)repeats) throw new Exception("Wrong result");
        return ticks;
    }

    static void Measure(int repeats)
    {
        long a = long.MaxValue, b = long.MaxValue;
        Time(Provider, repeats);
        Time(Direct, repeats);
        Console.WriteLine($"Repeats {repeats}");
        for (int i = 0; i < 15; ++i)
        {
            long first = Time(i % 2 == 0 ? Provider : Direct, repeats);
            long second = Time(i % 2 == 0 ? Direct : Provider, repeats);
            var (x, y) = i % 2 == 0 ? (first, second) : (second, first);
            Console.WriteLine($"{x} {y}");
            a = Math.Min(a, x);
            b = Math.Min(b, y);
        }
        Console.WriteLine($"Ratio {(double)a / b:F3}");
    }
}
