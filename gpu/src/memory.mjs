export function firstQueue() { return null; }

export function unavailable() { throw new Error("No GPU on the JavaScript target"); }
export { unavailable as countOf, unavailable as upload, unavailable as download };
