import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('webextension-polyfill', () => ({
  default: {
    storage: {
      local: { get: vi.fn().mockResolvedValue({}), set: vi.fn().mockResolvedValue(undefined) },
      onChanged: { addListener: vi.fn() },
    },
    runtime: {
      getURL: (p: string) => p,
      getManifest: () => ({ version: '0.28.1' }),
      onMessage: { addListener: vi.fn() },
      sendMessage: vi.fn(),
    },
    management: { getSelf: vi.fn().mockResolvedValue({ version: '0.28.1' }) },
    downloads: { download: vi.fn() },
    notifications: { create: vi.fn() },
  },
}));

import { getUserColorOption, NicoLiveComment } from '../main/comment';
import { CommentTab } from '../main/components/CommentTab';
import { Comment } from '../main/datastruct';
import { NicoLiveRequest } from '../main/request';
import { UserManage } from '../main/usermanage';

describe('UserManage color selection and CommentTab reflection', () => {
  beforeEach(() => {
    NicoLiveComment.commentlog = [];
    NicoLiveComment.displayedComments = [];
    NicoLiveComment.colormap = {};
    NicoLiveComment.namemap = {};
    NicoLiveComment.reflectionmap = {};
    NicoLiveRequest.counter = {};
  });

  it('allows setting color for a kotehan-only user and notifies comment listeners', () => {
    const userId = 'a:utBRX3ka-lZ';
    NicoLiveComment.setKotehan(userId, 'aaa');
    expect(NicoLiveComment.reflectionmap[userId]).toBeUndefined();
    expect(NicoLiveComment.getUserColor(userId)).toBe('');

    const commentListener = vi.fn();
    const unsub = NicoLiveComment.subscribe(commentListener);

    UserManage.changeReflectionColor(userId, 'red');

    expect(NicoLiveComment.reflectionmap[userId]).toEqual({
      user_id: userId,
      name: '',
      type: 0,
      color: 'red',
    });
    expect(NicoLiveComment.namemap[userId]?.color).toBe('red');
    expect(NicoLiveComment.getUserColor(userId)).toBe('red');
    expect(commentListener).toHaveBeenCalledTimes(1);

    // コテハン名を変更しても色が保持される
    NicoLiveComment.setKotehan(userId, 'bbb');
    expect(NicoLiveComment.getUserColor(userId)).toBe('red');
    expect(NicoLiveComment.namemap[userId]?.color).toBe('red');

    // 自動（空文字）に戻すとクリアされる
    UserManage.changeReflectionColor(userId, '');
    expect(NicoLiveComment.getUserColor(userId)).toBe('');
    expect(NicoLiveComment.namemap[userId]?.color).toBeUndefined();

    unsub();
  });

  it('applies user color in CommentTab while keeping caster comment styling', () => {
    const userId = 'a:utBRX3ka-lZ';
    NicoLiveComment.setKotehan(userId, 'aaa');
    UserManage.changeReflectionColor(userId, 'cyan');

    const userComment = new Comment();
    userComment.no = 1;
    userComment.user_id = userId;
    userComment.text = 'こんにちは';
    userComment.text_notag = 'こんにちは';
    userComment.date = 1700000000;
    userComment.premium = 1;
    NicoLiveComment.addComment(userComment);

    const casterComment = new Comment();
    casterComment.no = 2;
    casterComment.user_id = userId;
    casterComment.text = '運営コメント';
    casterComment.text_notag = '運営コメント';
    casterComment.date = 1700000001;
    casterComment.premium = 3;
    NicoLiveComment.addComment(casterComment);

    const html = renderToStaticMarkup(
      React.createElement(CommentTab, {
        active: true,
        onOpenContextMenu: vi.fn(),
        onShowThumbnail: vi.fn(),
        onHideThumbnail: vi.fn(),
      })
    );

    const cyanOpt = getUserColorOption('cyan');
    expect(html).toContain(`background-color:${cyanOpt.commentBg}`);
    expect(html).toContain(`border-left:3px solid ${cyanOpt.accent}`);
    expect(html).toContain('class="color_caster"');
  });

  it('removes user completely from UserManage when removeUser is called', () => {
    const userId = '12345';
    NicoLiveRequest.counter[userId] = 3;
    NicoLiveComment.setKotehan(userId, 'テスト太郎');
    UserManage.changeReflectionColor(userId, 'red');
    NicoLiveComment.addReflection(userId, '★テスト', 1, 'red');

    expect(UserManage.collectUser()).toContain(userId);

    const listener = vi.fn();
    const unsub = UserManage.subscribe(listener);

    UserManage.removeUser(userId);

    expect(NicoLiveRequest.counter[userId]).toBeUndefined();
    expect(NicoLiveComment.reflectionmap[userId]).toBeUndefined();
    expect(NicoLiveComment.namemap[userId]).toBeUndefined();
    expect(UserManage.collectUser()).not.toContain(userId);
    expect(listener).toHaveBeenCalled();

    unsub();
  });
});
