declare module '*.svg' {
  const src: string;
  export default src;
}

declare module '*.png' {
  const src: string;
  export default src;
}

declare module '*.json' {
  const content: Record<string, unknown>;
  export default content;
}

declare module 'protobufjs/dist/minimal/protobuf.js' {
  import type * as ProtobufMinimal from 'protobufjs/minimal';
  const protobuf: typeof ProtobufMinimal;
  export default protobuf;
}
