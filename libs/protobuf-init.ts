import * as protobuf from 'protobufjs';

// libs/schema.js (pbjs-generated IIFE) expects global `protobuf` to exist at evaluation time.
(globalThis as unknown as { protobuf: typeof protobuf }).protobuf = protobuf;

export { protobuf };
