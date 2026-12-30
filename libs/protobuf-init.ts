import protobuf from 'protobufjs/dist/minimal/protobuf.js';

// libs/schema.js (pbjs-generated IIFE) expects global `protobuf` to exist at evaluation time.
// Use the pre-built minimal browser bundle so `long` (which attempts WebAssembly instantiation
// and violates MV3's default `script-src 'self'` CSP) and `@protobufjs/codegen` (`Function`)
// are not pulled into the extension bundle.
(globalThis as unknown as { protobuf: typeof protobuf }).protobuf = protobuf;

export { protobuf };
