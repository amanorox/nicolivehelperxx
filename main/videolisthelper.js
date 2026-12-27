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

/**
 * リクエスト・ストック間で共通の動画リスト操作・UI・ストレージヘルパー.
 */
var VideoListHelper = {
    /**
     * 再生可能な動画の件数を数える.
     * @param {Array} list
     * @returns {number}
     */
    countPlayable: function( list ){
        let n = 0;
        list.forEach( function( item ){
            if( !item.is_played && !item.no_live_play ) n++;
        } );
        return n;
    },

    /**
     * 再生可能な動画の合計時間（分・秒）を計算する.
     * @param {Array} list
     * @returns {{min: number, sec: number}}
     */
    getPlayableTime: function( list ){
        let length = 0;
        list.forEach( ( item ) => {
            if( !item.no_live_play && !item.is_played ){
                length += item.length_ms;
            }
        } );
        length = parseInt( length / 1000 );
        return {min: parseInt( length / 60 ), sec: length % 60};
    },

    /**
     * 一覧テーブルを再描画する.
     * @param {Array} list
     * @param {string} tbodySelector
     * @param {Function} updateFn
     */
    redraw: function( list, tbodySelector, updateFn ){
        let tbody = $( tbodySelector );
        tbody.empty();
        for( let vinfo of list ){
            let elem = NicoLiveHelper.createVideoInfoElement( vinfo );
            tbody.append( elem );
        }
        updateFn();
    },

    /**
     * リストをシャッフルして再描画・保存する.
     * @param {Array} list
     * @param {Function} redrawFn
     * @param {Function} saveFn
     */
    shuffle: function( list, redrawFn, saveFn ){
        ShuffleArray( list );
        redrawFn();
        saveFn();
    },

    /**
     * 指定行を1つ上に移動する.
     */
    moveUp: function( list, tr, index, updateFn, saveFn ){
        if( index <= 0 || index >= list.length ) return;
        SwapArrayElements( list, index, index - 1 );

        let parent = tr.parentNode;
        let prev = tr.previousElementSibling;
        parent.insertBefore( tr, prev );

        updateFn();
        saveFn();
    },

    /**
     * 指定行を1つ下に移動する.
     */
    moveDown: function( list, tr, index, updateFn, saveFn ){
        if( index < 0 || index >= list.length - 1 ) return;
        SwapArrayElements( list, index, index + 1 );

        let parent = tr.parentNode;
        if( index === list.length - 2 ){
            parent.appendChild( tr );
        }else{
            let next = tr.nextElementSibling.nextElementSibling;
            parent.insertBefore( tr, next );
        }

        updateFn();
        saveFn();
    },

    /**
     * 指定行を先頭に移動する.
     */
    moveTop: function( list, tr, index, updateFn, saveFn ){
        if( index <= 0 || index >= list.length ) return;
        let t = list.splice( index, 1 );
        if( t.length > 0 ){
            list.unshift( t[0] );
        }

        let parent = tr.parentNode;
        parent.insertBefore( tr, parent.firstChild );

        updateFn();
        saveFn();
    },

    /**
     * 指定行を末尾に移動する.
     */
    moveBottom: function( list, tr, index, updateFn, saveFn ){
        if( index < 0 || index >= list.length - 1 ) return;
        let t = list.splice( index, 1 );
        if( t.length > 0 ){
            list.push( t[0] );
        }

        let parent = tr.parentNode;
        parent.appendChild( tr );

        updateFn();
        saveFn();
    },

    /**
     * 指定行を削除する.
     * @returns {*} 削除された要素
     */
    removeItem: function( list, tr, index, updateFn, saveFn ){
        let removeditem = list.splice( index, 1 );
        RemoveElement( tr );
        updateFn();
        saveFn();
        return removeditem[0];
    },

    /**
     * テーブル表示を空にし、更新・保存を行う.
     */
    clearAll: function( tbodySelector, updateFn, saveFn ){
        $( tbodySelector ).empty();
        updateFn();
        saveFn();
    },

    /**
     * 行内のアクションボタンクリックを処理する.
     * @param {Object} target NicoLiveRequest または NicoLiveStock
     * @param {Event} ev
     * @param {string} removeMethodName
     */
    handleButtonClick: function( target, ev, removeMethodName ){
        let btn = ev.target.closest ? ev.target.closest( '[function]' ) : ev.target;
        let action = btn ? btn.getAttribute( 'function' ) : null;
        let tr = FindParentElement( ev.target, 'tr' );
        let index = tr.sectionRowIndex;

        switch( action ){
        case 'play':
            target.playVideo( index );
            break;

        case 'move_up':
            target.moveUp( tr, index );
            break;
        case 'move_down':
            target.moveDown( tr, index );
            break;

        case 'move_top':
            target.moveTop( tr, index );
            break;
        case 'move_bottom':
            target.moveBottom( tr, index );
            break;

        case 'remove':
            target[removeMethodName]( tr, index );
            break;

        default:
            break;
        }
    },

    /**
     * 引用再生不可エラーかどうかを判定する.
     * @param {*} err
     * @returns {boolean}
     */
    isNoLivePlayError: function( err ){
        return Boolean( err && err.meta && err.meta.errorMessage && err.meta.errorMessage.match( /引用再生できない動画/ ) );
    },

    /**
     * リスト内の全動画IDをスペース区切りでクリップボードへコピーする.
     * @param {Array} list
     */
    copyAllIds: function( list ){
        let str = list.map( ( item ) => item.video_id ).join( ' ' );
        if( str ) str += ' ';
        CopyToClipboard( str );
    },

    /**
     * コンテキストメニュー用のマイリスト項目を生成する.
     * @returns {Object}
     */
    buildMylistMenuItems: function(){
        let items = {};
        try{
            items['0_default'] = {name: 'あとで見る'};
            for( let i = 0, item; item = NicoLiveMylist.mylists.mylistgroup[i]; i++ ){
                let k = `${i + 1}_${item.id}`;
                let v = item.name;
                items[k] = {name: v};
            }
        }catch( x ){
        }
        return items;
    },

    /**
     * コンテキストメニューからマイリストへ動画を追加する.
     * @param {string} video_id
     * @param {string} key
     * @param {Object} options
     */
    addVideoToMylist: function( video_id, key, options ){
        let mylist_id = key.match( /^\d+_(.*)/ )[1];
        // coxxx lvxxx xxx から登録
        let additional_msg = `${NicoLiveHelper.getCommunityId()} ${NicoLiveHelper.getLiveId()} ${NicoLiveHelper.getLiveTitle()} から登録`;
        if( options.metaKey || options.ctrlKey ){
            additional_msg = window.prompt( 'マイリストコメントを入力してください', additional_msg );
            additional_msg = additional_msg || '';
        }
        NicoLiveMylist.addMylist( mylist_id, video_id, additional_msg );
    },

    /**
     * 削除ボタン上の「動画DBから削除」コンテキストメニューを登録する.
     * @param {string} selector
     * @param {Function} getListFn
     */
    bindDbDeleteMenu: function( selector, getListFn ){
        $.contextMenu( {
            selector: selector,
            build: function( $triggerElement, e ){
                return {
                    zIndex: 10,
                    callback: function( key, options ){
                        let elem = FindParentElement( options.$trigger[0], 'tr' );
                        let n = elem.sectionRowIndex;
                        DB.delete( getListFn()[n].video_id );
                    },
                    items: {
                        "del_db": {name: "動画DBから削除"}
                    }
                };
            }
        } );
    },

    /**
     * storage.local からリストを読み込み、テーブルを描画する.
     * @param {string} tbodySelector
     * @param {string} setSelector
     * @param {string} storagePrefix
     * @returns {Promise<Array>}
     */
    loadList: async function( tbodySelector, setSelector, storagePrefix ){
        let table = $( tbodySelector );
        table.empty();

        let set_no = $( setSelector ).val() * 1;
        let key = `${storagePrefix}${set_no || ''}`;

        let result = await browser.storage.local.get( key );
        console.log( result );

        let list = [];
        if( result[key] ){
            for( let vinfo of result[key] ){
                list.push( vinfo );
                let elem = NicoLiveHelper.createVideoInfoElement( vinfo );
                table.append( elem );
            }
        }
        return list;
    },

    /**
     * リストを storage.local へ保存する.
     * @param {string} setSelector
     * @param {string} storagePrefix
     * @param {Array} list
     * @param {string} logLabel
     * @returns {Promise<void>}
     */
    saveList: async function( setSelector, storagePrefix, list, logLabel ){
        try{
            let set_no = $( setSelector ).val() * 1;
            let key = `${storagePrefix}${set_no || ''}`;
            let obj = {};
            obj[key] = list;
            await browser.storage.local.set( obj );
            console.log( `${logLabel} saved.` );
        }catch( e ){
        }
    }
};
