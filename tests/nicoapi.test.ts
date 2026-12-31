import { beforeEach, describe, expect, it, vi } from 'vitest';

const { httpFetch } = vi.hoisted(() => ({
  httpFetch: vi.fn(),
}));

vi.mock('../libs/utils', () => ({
  HttpFetch: httpFetch,
}));

import { NicoApi } from '../libs/nicoapi';

describe('NicoApi mylist item ID', () => {
  beforeEach(() => {
    httpFetch.mockReset();
  });

  it('extracts the item ID from the watch page server-response', async () => {
    httpFetch.mockResolvedValue(
      new Response(
        '<html><head><meta name="server-response" content="{&quot;data&quot;:{&quot;response&quot;:{&quot;$watchV4&quot;:{&quot;data&quot;:{&quot;comment&quot;:{&quot;threads&quot;:[{&quot;id&quot;:1293017133}]}}}}}}"></head></html>',
        { status: 200 }
      )
    );

    await expect(NicoApi.getVideoItemId('sm9')).resolves.toBe('1293017133');
    expect(httpFetch).toHaveBeenCalledWith(
      'GET',
      'https://www.nicovideo.jp/watch/sm9',
      { headers: {}, body: undefined }
    );
  });

  it('returns null when server-response does not contain an ID', async () => {
    httpFetch.mockResolvedValue(
      new Response(
        '<html><head><meta name="server-response" content="{&quot;data&quot;:{&quot;response&quot;:{}}}"></head></html>',
        { status: 200 }
      )
    );

    await expect(NicoApi.getVideoItemId('sm9')).resolves.toBeNull();
  });

  it('uses the extracted item ID in the mylist API URL', async () => {
    httpFetch.mockResolvedValue(new Response('{"status":"ok"}', { status: 200 }));

    await NicoApi.addMylist('1234567890', 42);

    expect(httpFetch).toHaveBeenCalledWith(
      'POST',
      'https://nvapi.nicovideo.jp/v1/users/me/mylists/42/items?itemId=1234567890',
      expect.objectContaining({
        headers: expect.objectContaining({
          'X-Request-With': 'https://www.nicovideo.jp',
        }),
        body: '',
      })
    );
  });
});
