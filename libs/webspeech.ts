/*
 Copyright (c) 2017-2026 amano <amano@miku39.jp>

 Permission is hereby granted, free of charge, to any person obtaining a copy
 of this software and associated documentation files (the "Software"), to deal
 in the Software without restriction, including without limitation the rights
 to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 copies of the Software, and to permit persons to whom the Software is
 furnished to do so, subject to the following conditions:

 The above copyright notice and this permission notice shall be included in
 all copies or substantial portions of the Software.

 THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 THE SOFTWARE.
 */

export const Talker = {
  _speed: 1.0,
  _volume: 1.0,
  _webvoices: [] as SpeechSynthesisVoice[],

  getVoices: function (): SpeechSynthesisVoice[] {
    if (typeof speechSynthesis === 'undefined') return [];
    const voices = speechSynthesis.getVoices();
    if (voices.length > 0) {
      this._webvoices = voices;
    }
    return this._webvoices;
  },

  speech: function (text: string, n: number | string): void {
    try {
      const voices = this.getVoices();
      const idx = Number(n) || 0;
      const synthes = new SpeechSynthesisUtterance(text);
      if (voices[idx]) {
        synthes.voice = voices[idx];
      }
      synthes.rate = this._speed;
      synthes.volume = this._volume;
      speechSynthesis.speak(synthes);
    } catch (e) {
      console.log(e);
    }
  },

  /**
   * しゃべる
   * @param text テキスト
   * @param n ボイスの選択(0,1,...)
   * @param vol 音量
   * @param spd 速度
   */
  speech2: function (text: string, n: number | string, vol: number, spd: number): void {
    try {
      const voices = this.getVoices();
      const idx = Number(n) || 0;
      const synthes = new SpeechSynthesisUtterance(text);
      if (voices[idx]) {
        synthes.voice = voices[idx];
      }
      synthes.rate = Number(spd);
      synthes.volume = Number(vol);
      speechSynthesis.speak(synthes);
    } catch (e) {
      console.log(e);
    }
  },

  setVolume: function (v: number): void {
    this._volume = v;
  },

  setSpeed: function (s: number): void {
    this._speed = s;
  },

  init: function (): void {
    if (typeof speechSynthesis === 'undefined') return;
    this._webvoices = speechSynthesis.getVoices();
    speechSynthesis.addEventListener?.('voiceschanged', () => {
      this._webvoices = speechSynthesis.getVoices();
    });
  },
};
