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


var NicoLiveRequest = {
    request: [],

    _queue: [],

    counter: {},    // リクエストカウンタ
    ngvideos: {},   // NG動画

    loadNGVideo: function(){
        let str = Config['ng-video-list'];
        let videos = str.match( /(sm|nm|ss)\d+/g );
        this.ngvideos = {};
        try{
            for( let i = 0, v; v = videos[i]; i++ ){
                this.ngvideos[v] = true;
            }
        }catch( x ){
            console.log( "No NG-video settings" );
        }
    },

    /**
     * リクエストの応答をする.
     * @param msg
     * @param vinfo{VideoInformation}
     */
    sendReply: function( msg, vinfo ){
        if( vinfo.comment_no > 0 && Config['request-send-reply'] ){
            let str = NicoLiveHelper.replaceMacros( Config[msg], vinfo );
            NicoLiveHelper.postCasterComment( str );
        }
        console.log( Config[msg] );
    },

    /**
     * 動画IDを指定してリクエストを検索する.
     * @param video_id
     * @returns {*}
     */
    findById: function( video_id ){
        for( let i = 0, v; v = this.request[i]; i++ ){
            if( v.video_id == video_id ) return v;
        }
        return null;
    },

    /**
     * リクエストをチェックする.
     * true を返すとリクエストに追加する。
     * @param vinfo{VideoInformation}
     */
    checkRequest: function( vinfo ){
        if( Config['request-no-ngvideo'] && this.ngvideos[vinfo.video_id] ){
            // NG動画
            console.log( `${vinfo.video_id}はNG動画` );
            return 4;
        }
        if( Config['request-no-duplicated'] && this.findById( vinfo.video_id ) ){
            // 重複したリクエストを受け付けない
            return 2;
        }
        if( Config['request-no-played'] ){
            // 再生済みを受け付けない
            let v = NicoLiveHistory.isExists( vinfo.video_id );
            let now = GetCurrentTime();
            if( v && (now - v.play_time) < Config['request-allow-n-min-elapsed'] * 60 ){
                vinfo.is_played = true;
                return 3;
            }
        }

        if( Config['max-request'] > 0 &&
            this.counter[vinfo.request_user_id] >= Config['max-request'] ){
            // リクエスト回数超過
            return 5;
        }

        if( vinfo.no_live_play ){
            // 生拒否
            return 1;
        }

        return 0;
    },

    /**
     * リクエスト登録のキューを処理する.
     * @returns {Promise<void>}
     * @private
     */
    _runQueue: async function(){
        let q = this._queue[0];

        try{
            let vinfo = await NicoLiveHelper.getVideoInfo( q.video_id );
            vinfo.video_id = q.video_id;
            vinfo.is_self_request = q.is_self_request;
            vinfo.comment_no = q.comment_no;
            vinfo.request_user_id = q.user_id;
            vinfo.is_self_request = q.is_self_request;
            vinfo.rights_code = q.code;

            if( !vinfo.no_live_play ){
                // コンテンツが存在しないか、権限がないため引用できませんでした。
                let flg = true;
                vinfo.no_live_play = flg ? 0 : 1;
            }
            let f = await NicoLiveHelper.isAvailableInNewLive( q.video_id );
            vinfo.no_live_play = vinfo.no_live_play || !f;

            this.counter[vinfo.request_user_id] = this.counter[vinfo.request_user_id] || 0;
            let code = this.checkRequest( vinfo );
            if( code == 0 || code == 1 ){
                // OKと引用不可はリストに追加する
                if( !vinfo.no_live_play ){
                    this.counter[vinfo.request_user_id]++;
                    vinfo.request_counter = this.counter[vinfo.request_user_id];
                }else{
                    vinfo.request_counter = 0;
                }

                this.request.push( vinfo );
                let elem = NicoLiveHelper.createVideoInfoElement( vinfo );
                $( '#request-table-body' ).append( elem );
                this.updateBadgeAndTime();
            }

            if( vinfo.no_live_play ){
                if( code != 4 ) code = 1; // 常に引用不可にする
            }

            switch( code ){
            case 0: // OK
                this.sendReply( 'request-accept', vinfo );
                break;
            case 1: // 引用不可
                this.sendReply( 'request-no-live-play', vinfo );
                break;
            case 2: // 重複リクエスト
                this.sendReply( 'request-duplicated', vinfo );
                break;
            case 3: // 再生済みリクエスト
                this.sendReply( 'request-played', vinfo );
                break;
            case 4: // NG動画
                this.sendReply( 'request-ngvideo', vinfo );
                break;
            case 5: // リクエスト超過
                this.sendReply( 'request-max-request', vinfo );
                break;
            default:
                NicoLiveHelper.showAlert( `不明なリクエストエラー:${code}` );
                break;
            }
            UserManage.createTable();

        }catch( e ){
            // 削除済み動画など
            console.log( e );
            this.sendReply( 'request-deleted', {
                video_id: q.video_id, comment_no: q.comment_no
            } );
        }

        this._queue.shift();
        if( this._queue.length > 0 ){
            this._runQueue();
        }

        this.saveRequests();
    },

    /**
     * リクエストの個数と総時間表示を更新する.
     */
    updateBadgeAndTime: function(){
        $( '#number-of-requests' ).text( VideoListHelper.countPlayable( this.request ) );

        let t = this.getRequestTime();
        $( '#total-request-time' ).text( t.min + '分' + t.sec + '秒' );

        let tr = document.querySelectorAll( '#request-table tr' );
        t = 0;
        for( let i = 0, row; row = tr[i]; i++ ){
            let item = this.request[i];

            let elem = row.querySelector( '.nico-index' );
            $( row ).attr( 'title', `#${(i + 1)}` );

            elem = row.querySelector( '.nico-comment_no' );
            if( item.comment_no ){
                $( elem ).text( `C#${item.comment_no}` );
            }else{
                $( elem ).text( '' );
            }

            if( item.request_user_id && item.request_user_id !== '0' ){
                row.querySelector( '.request-user' ).textContent = item.request_user_id;
                row.querySelector( '.request-counter' ).textContent = ` (${item.request_counter})`;
                row.querySelector( '.request-user' ).setAttribute( 'title', `ID:${item.request_user_id} の ${item.request_counter}回目のリクエストです` );
            }

            // 先頭から何分後にあるかの表示
            let timestr = GetTimeString( t );
            elem = row.querySelector( '.nico-timing' );
            $( elem ).text( `+${timestr}` );
            t += Config['videoinfo-interval'] + item.length_ms / 1000;

            let details = row.querySelector( '.nico-details' );
            details.setAttribute( 'id', `nico-details-${i}` );
            let btn = row.querySelector( '.btn-nico-details' );
            btn.setAttribute( 'data-target', `#nico-details-${i}` );
        }
    },


    /**
     * リクエストに直接追加する.
     * @param vinfo
     */
    addRequestDirect: function( vinfo ){
        vinfo = JSON.parse( JSON.stringify( vinfo ) );
        vinfo.is_played = false;

        this.request.push( vinfo );

        let elem = NicoLiveHelper.createVideoInfoElement( vinfo );
        $( '#request-table-body' ).append( elem );

        this.updateBadgeAndTime();
        this.saveRequests();
    },

    /**
     * リクエストの追加要求する.
     * @param video_id 動画ID
     * @param comment_no コメント番号
     * @param user_id リク主ID
     * @param is_self_request 自貼りフラグ
     * @param code JWID等コード
     */
    addRequest: function( video_id, comment_no, user_id, is_self_request, code ){
        let q = {
            'video_id': video_id,
            'comment_no': comment_no,
            'user_id': user_id,
            'is_self_request': is_self_request,
            'code': code
        };

        let n = this._queue.length;
        this._queue.push( q );
        if( n === 0 ){
            this._runQueue();
        }
    },


    /**
     * リクエストを追加する
     * @param video_id
     * @returns {Promise<void>}
     */
    addRequests: async function( video_id ){
        console.log( video_id );
        if( video_id.length < 3 ) return;
        let l = video_id.match( /(sm|nm|so|ss)\d+|\d{10}/g );

        for( let i = 0, id; id = l[i]; i++ ){
            // TODO テスト用にコメント番号を付けているので不要になったら削除
            let cno = 0;//parseInt( Math.random() * 1000 );
            this.addRequest( id, cno, "0", false );
        }

        $( '#input-request-video' ).val( '' );
    },

    loadRequests: async function(){
        if( !NicoLiveHelper.isCaster() ) return;
        try{
            this.request = await VideoListHelper.loadList( '#request-table-body', '#sel-request-set', 'request' );
            this.updateBadgeAndTime();
        }catch( e ){
            console.log( 'loading request have failed.' );
            console.log( e );
        }
    },

    /**
     * リクエストを保存する.
     * @returns {Promise<void>}
     */
    saveRequests: async function(){
        if( !NicoLiveHelper.isCaster() ) return;
        await VideoListHelper.saveList( '#sel-request-set', 'request', this.request, 'request' );
    },

    /**
     * リクエストをシャッフルする.
     */
    shuffleRequests: function(){
        VideoListHelper.shuffle( this.request, () => this.redrawRequests(), () => this.saveRequests() );
    },

    // コメ番順にソート.
    sortRequestByCommentNo: function(){
        // order:1だと昇順、order:-1だと降順.
        let order = 1;
        this.request.sort( function( a, b ){
            if( b.comment_no == undefined ) return -1;
            if( a.comment_no == undefined ) return 1;
            try{
                let a_cno = parseInt( ("" + a.comment_no).split( "," )[0] );
                let b_cno = parseInt( ("" + b.comment_no).split( "," )[0] );
                return (a_cno - b_cno) * order;
            }catch( x ){
                console.log( x );
                return 0;
            }
        } );

        this.redrawRequests();
        this.saveRequests();
    },

    /**
     * 重複リクエストを指定位置を起点に圧縮する.
     * @param idx
     */
    compactRequest: function( idx ){
        let newarray = [];
        let indexlist = {};
        let len = this.request.length;

        for( let i = idx; i < idx + len; i++ ){
            let n = i % len;
            let vinfo = this.request[n];
            if( indexlist["_" + vinfo.video_id] != undefined ){
                newarray[indexlist["_" + vinfo.video_id]].comment_no += ", " + vinfo.comment_no;
            }else{
                indexlist["_" + vinfo.video_id] = newarray.length;
                newarray.push( vinfo );
            }
        }
        this.request = newarray;
        this.saveRequests();
    },

    /**
     * リクエスト一覧表示を再作成する.
     */
    redrawRequests: function(){
        VideoListHelper.redraw( this.request, '#request-table-body', () => this.updateBadgeAndTime() );
    },


    moveUp: function( tr, index ){
        VideoListHelper.moveUp( this.request, tr, index, () => this.updateBadgeAndTime(), () => this.saveRequests() );
    },

    moveDown: function( tr, index ){
        VideoListHelper.moveDown( this.request, tr, index, () => this.updateBadgeAndTime(), () => this.saveRequests() );
    },

    moveTop: function( tr, index ){
        VideoListHelper.moveTop( this.request, tr, index, () => this.updateBadgeAndTime(), () => this.saveRequests() );
    },

    moveBottom: function( tr, index ){
        VideoListHelper.moveBottom( this.request, tr, index, () => this.updateBadgeAndTime(), () => this.saveRequests() );
    },

    removeRequest: function( tr, index ){
        return VideoListHelper.removeItem( this.request, tr, index, () => this.updateBadgeAndTime(), () => this.saveRequests() );
    },

    removeAllRequests: function(){
        this.request = [];
        VideoListHelper.clearAll( '#request-table-body', () => this.updateBadgeAndTime(), () => this.saveRequests() );
    },

    /**
     * リクエストを再生する.
     * @param index
     * @returns {Promise<boolean>} 成功したらtrue,失敗はfalse
     */
    playVideo: async function( index ){
        let video = this.request[index];
        console.log( `${video.video_id} ${video.title}` );
        try{
            let ret = await NicoLiveHelper.playVideo( video );
            let removeditem = this.request.splice( index, 1 );
            this.redrawRequests();
            this.saveRequests();
            return true;
        }catch( e ){
            if( e ){
                // 再生できない動画には生放送不可のマークを追加する
                let isPerm = false;
                let name = '';
                let mail = '';
                let text = `${video.video_id}: ${e.meta.errorMessage}`;
                NicoLiveHelper.postCasterComment( text, mail, name, isPerm );
                // TODO エラーコードで区別できないので、仕方なくテキスト内容で判断する
                if( VideoListHelper.isNoLivePlayError( e ) ){
                    video.no_live_play = 1;
                    this.redrawRequests();
                    this.saveRequests();
                }
            }
            return false;
        }
    },

    getRequestTime: function(){
        return VideoListHelper.getPlayableTime( this.request );
    },

    onButtonClicked: function( ev ){
        VideoListHelper.handleButtonClick( this, ev, 'removeRequest' );
    },

    /**
     * リク主をコメントリフレクション登録する
     * @param n
     * @returns {Promise<void>}
     */
    addCommentReflection: async function( n ){
        let vinfo = this.request[n];
        let user_id = vinfo.request_user_id;
        NicoLiveComment.addCommentReflection( user_id );
    },

    contextMenu: function( key, options ){
        let elem = options.$trigger[0];
        let n = elem.sectionRowIndex;

        switch( key ){
        case 'copy':
            CopyToClipboard( this.request[n].video_id );
            break;

        case 'copy_all':
            VideoListHelper.copyAllIds( this.request );
            break;

        case 'to_stock':
            NicoLiveStock.addStockDirect( this.request[n] );
            break;

        case 'compaction':
            this.compactRequest( n );
            this.redrawRequests();
            break;

        case 'profile':
            OpenLink( 'http://www.nicovideo.jp/user/' + this.request[n].user_id );
            break;

        case 'reflection':
            this.addCommentReflection( n );
            break;

        default:
            // マイリスト追加処理
            VideoListHelper.addVideoToMylist( this.request[n].video_id, key, options );
            break;
        }
        // console.log( options.$trigger );
    },

    changeSet: async function(){
        this.loadRequests();
    },

    initUI: function(){
        $( document ).on( 'click', '#request-table-body .nico-video-row button', ( ev ) => {
            this.onButtonClicked( ev );
        } );

        $( '#btn-shuffle-request' ).on( 'click', ( ev ) => {
            this.shuffleRequests();
        } );

        $( '#menu-remove-all-requests' ).on( 'click', ( ev ) => {
            this.removeAllRequests();
        } );

        $( '#menu-sort-by-comment-no' ).on( 'click', ( ev ) => {
            this.sortRequestByCommentNo();
        } );

        $( '#btn-add-request' ).on( 'click', ( ev ) => {
            let str = $( '#input-request-video' ).val();
            this.addRequests( str );
        } );

        $( '#input-request-video' ).on( 'keydown', ( ev ) => {
            if( ev.keyCode === 13 ){
                let str = $( '#input-request-video' ).val();
                this.addRequests( str );
            }
        } );

        let no = localStorage.getItem( 'request-setno' ) || 0;
        $( '#sel-request-set' ).val( no );
        $( '#sel-request-set' ).on( 'change', ( ev ) => {
            this.changeSet();
            localStorage.setItem( 'request-setno', $( '#sel-request-set' ).val() * 1 );
        } );

        //---------- request-table-body
        $.contextMenu( {
            selector: '#request-table-body .nico-video-row',
            build: function( $triggerElement, e ){
                let menuobj = {
                    zIndex: 10,
                    callback: function( key, options ){
                        NicoLiveRequest.contextMenu( key, options );
                    },
                    items: {
                        "copy": {name: "動画IDをコピー"},
                        "to_stock": {name: "ストックにコピー"},
                        "add_mylist": {
                            name: "マイリストに追加",
                            items: {}
                        },
                        "sep1": "---------",
                        "copy_all": {name: "すべての動画IDをコピー"},
                        "compaction": {name: "コンパクション"},
                        "sep2": "---------",
                        "profile": {name: "投稿者プロフィール"},
                        "sep3": "---------",
                        "reflection": {name: 'リク主をリフレクション登録'}
                    }
                };
                menuobj.items.add_mylist.items = VideoListHelper.buildMylistMenuItems();
                return menuobj;
            }
        } );

        // JWID検索
        $.contextMenu( {
            selector: '#request-table-body .rights-code',
            build: function( $triggerElement, e ){
                let menuobj = {
                    zIndex: 10,
                    callback: function( key, options ){
                        let elem = FindParentElement( options.$trigger[0], 'tr' );
                        let n = elem.sectionRowIndex;
                        let code = NicoLiveRequest.request[n].rights_code;
                        let jwid = {
                            'code': code,
                            'title': ''
                        };
                        (async () => {
                            await browser.storage.local.set( {'jwid': jwid} );
                            OpenLink( 'http://www2.jasrac.or.jp/eJwid/main.jsp?trxID=F00100' );
                        })();
                    },
                    items: {
                        "search_rights_code": {name: "J-WID検索"}
                    }
                };
                return menuobj;
            }
        } );

        VideoListHelper.bindDbDeleteMenu( '#request-table-body .nico-video-row .btn-remove', () => NicoLiveRequest.request );

    },

    init: async function(){
        this.initUI();
        this.loadRequests();
        this.loadNGVideo();
    }
};
