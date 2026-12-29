/*
 * Lightweight UI controller replacing Bootstrap JS (tabs, dropdowns, submenus, collapse).
 */
(function(){
    'use strict';

    function closeAllDropdowns( exceptMenu ){
        document.querySelectorAll( '.dropdown-menu.open' ).forEach( function( menu ){
            if( menu === exceptMenu ) return;
            menu.classList.remove( 'open', 'dropdown-menu-right' );
            let container = menu.closest( '.btn-group, .ui-dropdown' );
            if( container ){
                let toggle = container.querySelector( '[data-toggle="dropdown"]' );
                if( toggle ) toggle.setAttribute( 'aria-expanded', 'false' );
            }
        } );
    }

    function showTab( targetSelector ){
        if( !targetSelector ) return;
        let trigger = document.querySelector( `[data-toggle="tab"][href="${targetSelector}"]` );
        if( !trigger ) return;

        let tabList = trigger.closest( '[role="tablist"]' );
        if( tabList ){
            tabList.querySelectorAll( '[data-toggle="tab"]' ).forEach( function( link ){
                link.classList.remove( 'active' );
                link.setAttribute( 'aria-selected', 'false' );
            } );
        }
        trigger.classList.add( 'active' );
        trigger.setAttribute( 'aria-selected', 'true' );

        let targetPane = document.querySelector( targetSelector );
        if( targetPane ){
            let container = targetPane.parentElement;
            if( container ){
                Array.from( container.children ).forEach( function( child ){
                    if( child.classList.contains( 'tab-pane' ) ){
                        child.classList.remove( 'active' );
                    }
                } );
            }
            targetPane.classList.add( 'active' );
        }
    }

    document.addEventListener( 'click', function( ev ){
        // 1. Tab switching
        let tabTrigger = ev.target.closest( '[data-toggle="tab"]' );
        if( tabTrigger ){
            ev.preventDefault();
            let target = tabTrigger.getAttribute( 'href' ) || tabTrigger.getAttribute( 'data-target' );
            showTab( target );
            return;
        }

        // 2. Collapse toggling (e.g. video details drawer)
        let collapseTrigger = ev.target.closest( '[data-toggle="collapse"]' );
        if( collapseTrigger ){
            ev.preventDefault();
            let selector = collapseTrigger.getAttribute( 'data-target' ) || collapseTrigger.getAttribute( 'href' );
            if( selector ){
                let target = document.querySelector( selector );
                if( target ){
                    let isShown = target.classList.toggle( 'show' );
                    collapseTrigger.setAttribute( 'aria-expanded', isShown ? 'true' : 'false' );
                }
            }
            return;
        }

        // 3. Dropdown toggle button
        let dropdownTrigger = ev.target.closest( '[data-toggle="dropdown"]' );
        if( dropdownTrigger ){
            ev.preventDefault();
            ev.stopPropagation();
            let container = dropdownTrigger.closest( '.btn-group, .ui-dropdown' );
            if( !container ) return;
            let menu = Array.from( container.children ).find( function( el ){
                return el.classList.contains( 'dropdown-menu' );
            } );
            if( !menu ) return;

            let willOpen = !menu.classList.contains( 'open' );
            closeAllDropdowns( willOpen ? menu : null );
            if( willOpen ){
                menu.classList.remove( 'dropdown-menu-right' );
                menu.classList.add( 'open' );
                dropdownTrigger.setAttribute( 'aria-expanded', 'true' );
                let rect = menu.getBoundingClientRect();
                if( rect.right > window.innerWidth - 8 ){
                    menu.classList.add( 'dropdown-menu-right' );
                }
            }else{
                menu.classList.remove( 'open', 'dropdown-menu-right' );
                dropdownTrigger.setAttribute( 'aria-expanded', 'false' );
            }
            return;
        }

        // 4. Inside dropdown menu
        let insideMenu = ev.target.closest( '.dropdown-menu' );
        if( insideMenu ){
            // Keep open when toggling checkbox/label or clicking submenu parent trigger
            if( ev.target.closest( 'input[type="checkbox"], label, .dropdown-submenu > a' ) ){
                if( ev.target.closest( '.dropdown-submenu > a' ) ){
                    ev.preventDefault();
                }
                return;
            }
            let item = ev.target.closest( '.dropdown-item' );
            if( item ){
                let href = item.getAttribute( 'href' );
                if( href && href.startsWith( '#' ) ){
                    ev.preventDefault();
                }
                closeAllDropdowns();
                return;
            }
            return;
        }

        // 5. Outside click closes all dropdowns
        closeAllDropdowns();
    } );

    document.addEventListener( 'keydown', function( ev ){
        if( ev.key === 'Escape' ){
            closeAllDropdowns();
        }
    } );

    window.UI = {
        showTab: showTab,
        closeAllDropdowns: closeAllDropdowns
    };
})();
