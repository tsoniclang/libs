@inline(.always)
def unit(text: String, offset: UInt32) -> UInt32:
    var data = text.as_bytes()
    if Int(offset) == len(data):
        return 128
    var byte = data.unsafe_ptr()[unsafe_offset=Int(offset)]
    if byte < 128:
        return UInt32(byte)
    if byte < 224:
        return 130
    if byte < 240:
        return 131
    return 136


def part(text: String, start: UInt32, end: UInt32) -> String:
    return String(StringSpan(unsafe_from_utf8=text.as_bytes()[Int(start):Int(end)]))
