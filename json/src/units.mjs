export function unit(text, offset) {
    if (offset === text.length) return 128;
    const code = text.charCodeAt(offset);
    if (code < 128) return code;
    return code >= 0xd800 && code <= 0xdbff ? 134 : 129;
}

export function part(text, start, end) {
    return text.slice(start, end);
}
