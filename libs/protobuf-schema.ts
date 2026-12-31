import { protobuf } from './protobuf-init';
import './schema.js';

export interface ProtobufDecoder<T = unknown> {
  decodeDelimited(reader: protobuf.Reader | Uint8Array): T;
}

export interface NicoadLatestData {
  advertiser?: string;
  point?: number;
  message?: string;
}

export interface NicoadRankingData {
  advertiser?: string;
  rank?: number;
  message?: string;
  userRank?: number;
}

export interface NicoadV0Data {
  latest?: NicoadLatestData;
  ranking?: NicoadRankingData[];
  totalPoint?: number;
}

export interface NicoadV1Data {
  totalAdPoint?: number;
  message?: string;
}

export type NicoadData =
  | {
      versions?: 'v0';
      v0?: NicoadV0Data;
      v1?: never;
    }
  | {
      versions?: 'v1';
      v0?: never;
      v1?: NicoadV1Data;
    };

export type SimpleNotificationV2Type = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface SimpleNotificationV2Data {
  type?: SimpleNotificationV2Type;
  message?: string;
  showInTelop?: boolean;
  showInList?: boolean;
}

export interface SimpleNotificationData {
  ichiba?: string;
  quote?: string;
  emotion?: string;
  cruise?: string;
  programExtended?: string;
  rankingIn?: string;
  rankingUpdated?: string;
  visited?: string;
  supporterRegistered?: string;
  userLevelUp?: string;
  message?:
    | 'ichiba'
    | 'quote'
    | 'emotion'
    | 'cruise'
    | 'programExtended'
    | 'rankingIn'
    | 'rankingUpdated'
    | 'visited'
    | 'supporterRegistered'
    | 'userLevelUp';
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
    nicoad?: NicoadData;
    simpleNotification?: SimpleNotificationData;
    simpleNotificationV2?: SimpleNotificationV2Data;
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
