namespace tsonic.json;

using System;

public static class units
{
    public static uint unit(string text, uint offset)
    {
        if (offset == text.Length) return 128;
        char code = text[(int)offset];
        if (code < 128) return code;
        return char.IsHighSurrogate(code) && offset + 1 < text.Length &&
            char.IsLowSurrogate(text[(int)offset + 1]) ? 134u : 129u;
    }

    public static string part(string text, uint start, uint end) =>
        text.Substring((int)start, (int)(end - start));

    public static uint plainEnd(string text, uint offset)
    {
        ReadOnlySpan<char> tail = text.AsSpan((int)offset);
        for (int i = 0; i < tail.Length; i++)
            if (tail[i] is < ' ' or > '\x7f' or '"' or '\\') return offset + (uint)i;
        return (uint)text.Length;
    }
}
