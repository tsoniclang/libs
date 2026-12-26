using System;
using System.Runtime.InteropServices;

public static unsafe class index
{
    // The generic ABI can include descriptors. Their null state owns no claim.
    private static (nint, uint) Reserve<T>(uint count) where T : unmanaged
    {
        if (count == 0) return (0, 0);
        nuint width = (nuint)sizeof(T);
        if (count > nuint.MaxValue / width) throw new OutOfMemoryException();
        return ((nint)NativeMemory.AllocZeroed(count, width), count);
    }

    public static (nint, uint) listMemory<T>(uint count, byte kind) where T : unmanaged
    {
        try { return Reserve<T>(count); }
        catch (OutOfMemoryException) { throw new InvalidOperationException("Cannot allocate the list"); }
    }

    public static (nint, uint) arrayMemory<T>(uint count, byte kind, uint extent) where T : unmanaged
    {
        if (count != extent) throw new InvalidOperationException("Inconsistent array extent");
        try { return Reserve<T>(count); }
        catch (OutOfMemoryException error)
        {
            Environment.FailFast("Tsonic storage exhausted", error);
            throw;
        }
    }
}
