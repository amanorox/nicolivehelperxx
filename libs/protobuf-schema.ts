import { protobuf } from './protobuf-init';
import './schema.js';

export interface ProtobufDecoder<T = unknown> {
  decodeDelimited(reader: protobuf.Reader | Uint8Array): T;
}

export interface ChunkedMessageData {
  meta?: {
    id?: string;
    at?: {
      seconds?: number | { toNumber(): number };
      nanos?: number;
    };
  };
  state?: {
    marquee?: {
      display?: {
        operatorComment?: {
          content?: string;
        };
      };
    };
  };
  message?: {
    chat?: {
      content?: string;
      name?: string;
      rawUserId?: number | string | { toString(): string };
      hashedUserId?: string;
      no?: number;
    };
  };
}

export interface ChunkedEntryData {
  backward?: {
    snapshot?: {
      uri: string;
    };
  } | null;
  previous?: {
    uri: string;
  } | null;
  segment?: {
    uri: string;
    from?: unknown;
  } | null;
  next?: {
    at: number | string;
  } | null;
}

interface NicoliveRoot {
  dwango: {
    nicolive: {
      chat: {
        service: {
          edge: {
            ChunkedMessage: ProtobufDecoder<ChunkedMessageData>;
            ChunkedEntry: ProtobufDecoder<ChunkedEntryData>;
          };
        };
      };
    };
  };
}

const root = protobuf.roots['default'] as unknown as NicoliveRoot;

export const ChunkedMessage = root.dwango.nicolive.chat.service.edge.ChunkedMessage;
export const ChunkedEntry = root.dwango.nicolive.chat.service.edge.ChunkedEntry;
export const ProtobufReader = protobuf.Reader;
export { protobuf };
