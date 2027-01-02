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
      getManifest: () => ({ version: '0.29.0' }),
      onMessage: { addListener: vi.fn() },
      sendMessage: vi.fn(),
    },
    management: { getSelf: vi.fn().mockResolvedValue({ version: '0.29.0' }) },
    downloads: { download: vi.fn() },
  },
}));

import { NicoLiveComment } from '../main/comment';
import { CommentTab } from '../main/components/CommentTab';
import {
  getListenerColorHex,
  LISTENER_PREMIUM_COLORS,
  LISTENER_STANDARD_COLORS,
  parseListenerCommand,
  updateListenerCommand,
} from '../main/components/ListenerCommandPicker';

describe('ListenerCommandPicker helpers', () => {
  it('parses default, standard, premium, and custom hex commands', () => {
    expect(parseListenerCommand('')).toEqual({
      color: 'white',
      size: 'medium',
      position: 'naka',
    });
    expect(parseListenerCommand('cyan big ue')).toEqual({
      color: 'cyan',
      size: 'big',
      position: 'ue',
    });
    expect(parseListenerCommand('white2 small shita')).toEqual({
      color: 'white2',
      size: 'small',
      position: 'shita',
    });
    expect(parseListenerCommand('#ff6600 big')).toEqual({
      color: '#ff6600',
      size: 'big',
      position: 'naka',
    });
  });

  it('updates color, size, and position while omitting defaults and preserving extra tokens', () => {
    expect(updateListenerCommand('', { color: 'cyan' })).toBe('cyan');
    expect(updateListenerCommand('cyan', { size: 'big', position: 'ue' })).toBe('cyan big ue');
    expect(updateListenerCommand('cyan big ue', { color: 'white' })).toBe('big ue');
    expect(updateListenerCommand('cyan big ue', { size: 'medium', position: 'naka' })).toBe(
      'cyan'
    );
    expect(updateListenerCommand('cyan 184', { color: 'white2', position: 'shita' })).toBe(
      'white2 shita 184'
    );
  });

  it('resolves hex colors for standard, premium, and custom hex values', () => {
    expect(LISTENER_STANDARD_COLORS).toHaveLength(10);
    expect(LISTENER_PREMIUM_COLORS).toHaveLength(10);
    expect(getListenerColorHex('white')).toBe('#ffffff');
    expect(getListenerColorHex('white2')).toBe('#cccc99');
    expect(getListenerColorHex('#123456')).toBe('#123456');
    expect(getListenerColorHex('unknown')).toBe('#ffffff');
  });
});

describe('CommentTab command input switching', () => {
  beforeEach(() => {
    NicoLiveComment.displayedComments = [];
    NicoLiveComment.commentType = 0;
  });

  it('renders text input for caster mode and GUI picker trigger for listener mode', () => {
    const casterHtml = renderToStaticMarkup(
      React.createElement(CommentTab, {
        active: true,
        onOpenContextMenu: vi.fn(),
        onShowThumbnail: vi.fn(),
        onHideThumbnail: vi.fn(),
      })
    );
    expect(casterHtml).toContain('id="comment-command"');
    expect(casterHtml).not.toContain('id="comment-command-picker-btn"');

    NicoLiveComment.commentType = 1;
    const listenerHtml = renderToStaticMarkup(
      React.createElement(CommentTab, {
        active: true,
        onOpenContextMenu: vi.fn(),
        onShowThumbnail: vi.fn(),
        onHideThumbnail: vi.fn(),
      })
    );
    expect(listenerHtml).toContain('id="comment-command-picker-btn"');
    expect(listenerHtml).not.toContain('id="comment-command"');
  });
});
