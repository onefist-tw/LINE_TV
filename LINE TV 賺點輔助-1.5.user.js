// ==UserScript==
// @name         LINE TV 賺點輔助
// @namespace    http://tampermonkey.net/
// @version      1.5
// @description  防暫停 + 常駐播放條 + 防全畫面干擾
// @match        https://www.linetv.tw/*
// @grant        none
// @run-at       document-start
// ==/UserScript==

(function () {
    'use strict';

    // ========== 1. 攔截 Page Visibility API ==========
    // 讓 LINE TV 永遠以為此頁是可見的，防止切換 tab 時暫停
    Object.defineProperty(document, 'visibilityState', {
        get: () => 'visible'
    });
    Object.defineProperty(document, 'hidden', {
        get: () => false
    });
    document.addEventListener('visibilitychange', e => {
        e.stopImmediatePropagation();
    }, true);

    // ========== 2. 防止全畫面事件影響其他視窗 ==========
    document.addEventListener('fullscreenchange', e => {
        e.stopImmediatePropagation();
    }, true);
    document.addEventListener('webkitfullscreenchange', e => {
        e.stopImmediatePropagation();
    }, true);

    // ========== 3. 等 Video.js 播放器載入後處理 ==========
    function setupPlayer() {
        // Video.js 播放器實例掛在 window.videojs 或元素上
        const trySetup = setInterval(() => {
            // 找所有 video-js 元素
            const players = document.querySelectorAll('.video-js');
            if (players.length === 0) return;

            players.forEach(playerEl => {
                // 取得 Video.js 實例
                const vjsPlayer = playerEl && playerEl.player;
                if (!vjsPlayer) return;

                // --- 3a. 常駐播放條 ---
                // 設定 inactivityTimeout 為 0 = 永不隱藏
                vjsPlayer.options({ inactivityTimeout: 0 });
                vjsPlayer.userActive(true);

                // 強制讓控制列保持顯示
                const controlBar = playerEl.querySelector('.vjs-control-bar');
                if (controlBar) {
                    controlBar.style.opacity = '1';
                    controlBar.style.visibility = 'visible';
                    controlBar.style.display = 'flex';
                }

                // 監聽 userinactive 事件，強制重新激活
                vjsPlayer.on('userinactive', () => {
                    vjsPlayer.userActive(true);
                });

                // --- 3b. 防止播放器自動暫停 ---
                vjsPlayer.on('pause', () => {
                    // 小延遲後自動恢復（避免正常操作也被干擾）
                    setTimeout(() => {
                        if (vjsPlayer.paused() && !vjsPlayer.ended()) {
                            vjsPlayer.play();
                        }
                    }, 800);
                });

                // 標記已處理
                playerEl.dataset.ltv_patched = '1';
                console.log('[LINE TV 輔助] 播放器已設定完成');
            });
        }, 1500);

        // 30秒後停止偵測（頁面應已載入完畢）
        setTimeout(() => clearInterval(trySetup), 30000);
    }

    // DOM 載入後開始
    window.addEventListener('load', setupPlayer);

    // ========== 4. 防右鍵鎖（順便解除） ==========
    document.addEventListener('contextmenu', e => e.stopImmediatePropagation(), true);

    // ========== 5. 降低系統負擔：節流計時器 ==========
    // 讓每個分頁降低不必要的動畫/重繪
    if ('requestAnimationFrame' in window) {
        const _raf = window.requestAnimationFrame.bind(window);
        let lastTime = 0;
        window.requestAnimationFrame = (cb) => {
            const now = performance.now();
            // 限制每頁最多 10fps（賺點不需要高幀率）
            if (now - lastTime < 100) {
                return setTimeout(() => cb(now), 100 - (now - lastTime));
            }
            lastTime = now;
            return _raf(cb);
        };
    }

})();