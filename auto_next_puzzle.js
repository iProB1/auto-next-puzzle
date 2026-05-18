// ==UserScript==
// @name         Chess.com Auto Next Puzzle
// @namespace    github.com/iprob1/auto-next-puzzle
// @version      1.0.0
// @description  auto next puzzle
// @author       prob1
// @match        https://www.chess.com/puzzles*
// @match        https://www.chess.com/daily*
// @grant        GM.getValue
// @grant        GM.setValue
// @run-at       document-end
// ==/UserScript==

(function () {
    'use strict';

    const PANEL_ID = 'cpe-panel';
    const POLL_INTERVAL = 300;

    const NEXT_BTN_SELECTORS = [
        '[data-cy="next-puzzle-button"]',
        'button[aria-label="Next Puzzle"]',
        '.primary-control-buttons-half',
    ];

    const DONE_SELECTORS = [
        '.cc-board-celebration-content',
        '.board-layout-celebration',
        '[data-cy="retry-puzzle-btn"]',
    ];

    const state = {
        autoNext: true,
        delayMs: 2500,
        countdownId: null,
        pollId: null,
        lastDone: false,
        counting: false,
    };

    async function load() {
        try {
            state.autoNext = (await GM.getValue('cpe_auto', 'true')) === 'true';
            state.delayMs  = parseInt(await GM.getValue('cpe_delay', '2500'), 10) || 2500;
        } catch (_) {}
    }

    async function save() {
        try {
            await GM.setValue('cpe_auto',  String(state.autoNext));
            await GM.setValue('cpe_delay', String(state.delayMs));
        } catch (_) {}
    }

    function getNextBtn() {
        for (const sel of NEXT_BTN_SELECTORS) {
            const el = document.querySelector(sel);
            if (el) return el;
        }
        return null;
    }

    function isDone() {
        for (const sel of DONE_SELECTORS) {
            if (document.querySelector(sel)) return true;
        }
        const nextBtn = getNextBtn();
        if (nextBtn && !nextBtn.disabled) return true;
        return false;
    }

    function cancelCountdown() {
        if (state.countdownId) {
            clearTimeout(state.countdownId);
            state.countdownId = null;
        }
        state.counting = false;
        updateBar(0, false);
    }

    function startCountdown() {
        if (state.counting) return;
        if (state.delayMs === 0) { clickNext(); return; }
        state.counting = true;

        const delay = state.delayMs;
        const step  = 100;
        let elapsed = 0;

        updateBar(100, true);

        function tick() {
            elapsed += step;
            const pct       = Math.max(0, 100 - (elapsed / delay) * 100);
            const remaining = ((delay - elapsed) / 1000).toFixed(1);
            updateBar(pct, true, remaining);

            if (elapsed >= delay) {
                state.counting = false;
                clickNext();
            } else {
                state.countdownId = setTimeout(tick, step);
            }
        }

        state.countdownId = setTimeout(tick, step);
    }

    function clickNext() {
        cancelCountdown();
        const btn = getNextBtn();
        if (btn) {
            btn.click();
        } else {
            setTimeout(() => { const b = getNextBtn(); if (b) b.click(); }, 600);
        }
    }

    function startPolling() {
        if (state.pollId) return;
        state.pollId = setInterval(() => {
            const done = isDone();
            if (done && !state.lastDone) {
                state.lastDone = true;
                if (state.autoNext && !state.counting) startCountdown();
            } else if (!done && state.lastDone) {
                state.lastDone = false;
                cancelCountdown();
            }
        }, POLL_INTERVAL);
    }

    function updateBar(pct, visible, remaining) {
        const wrap  = document.getElementById('cpe-bar-wrap');
        const bar   = document.getElementById('cpe-bar');
        const label = document.getElementById('cpe-bar-label');
        if (!wrap) return;
        wrap.style.display = visible ? '' : 'none';
        if (bar)   bar.style.width = pct + '%';
        if (label) label.textContent = remaining ? `Next in ${remaining}s` : '';
    }

    function buildPanel() {
        if (document.getElementById(PANEL_ID)) return;

        const style = document.createElement('style');
        style.textContent = `
            #cpe-panel {
                position: fixed;
                bottom: 24px;
                right: 24px;
                z-index: 99999;
                background: #1e1e2e;
                color: #cdd6f4;
                border: 1px solid #313244;
                border-radius: 12px;
                width: 210px;
                font-family: system-ui, sans-serif;
                font-size: 13px;
                box-shadow: 0 8px 32px rgba(0,0,0,0.6);
                overflow: hidden;
            }
            #cpe-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 9px 12px;
                background: #181825;
                cursor: move;
                font-weight: 600;
                font-size: 13px;
                border-bottom: 1px solid #313244;
            }
            #cpe-collapse {
                background: none;
                border: none;
                color: #6c7086;
                cursor: pointer;
                font-size: 17px;
                line-height: 1;
                padding: 0;
            }
            #cpe-collapse:hover { color: #cdd6f4; }
            #cpe-body {
                padding: 10px 12px;
                display: flex;
                flex-direction: column;
                gap: 9px;
            }
            .cpe-row {
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
            .cpe-row span {
                color: #cdd6f4;
            }
            .cpe-toggle {
                position: relative;
                width: 34px;
                height: 18px;
                flex-shrink: 0;
            }
            .cpe-toggle input {
                opacity: 0;
                width: 0; height: 0;
                position: absolute;
            }
            .cpe-slider {
                position: absolute;
                inset: 0;
                background: #313244;
                border-radius: 9px;
                cursor: pointer;
                transition: background 0.2s;
            }
            .cpe-slider::before {
                content: '';
                position: absolute;
                width: 12px; height: 12px;
                left: 3px; top: 3px;
                background: #cdd6f4;
                border-radius: 50%;
                transition: transform 0.2s;
            }
            .cpe-toggle input:checked + .cpe-slider {
                background: #89b4fa;
            }
            .cpe-toggle input:checked + .cpe-slider::before {
                transform: translateX(16px);
                background: #1e1e2e;
            }
            #cpe-delay-input {
                background: #313244;
                color: #cdd6f4;
                border: 1px solid #45475a;
                border-radius: 5px;
                padding: 3px 6px;
                font-size: 12px;
                outline: none;
                width: 60px;
                text-align: center;
            }
            #cpe-delay-input:focus {
                border-color: #89b4fa;
            }
            #cpe-bar-wrap {
                display: none;
                flex-direction: column;
                gap: 3px;
            }
            #cpe-bar-track {
                background: #313244;
                border-radius: 3px;
                height: 4px;
                overflow: hidden;
            }
            #cpe-bar {
                height: 100%;
                width: 100%;
                background: #89b4fa;
                border-radius: 3px;
                transition: width 0.1s linear;
            }
            #cpe-bar-label {
                font-size: 11px;
                color: #6c7086;
                text-align: right;
            }
            #cpe-next-btn {
                background: #313244;
                color: #cdd6f4;
                border: 1px solid #45475a;
                border-radius: 7px;
                padding: 6px;
                cursor: pointer;
                font-size: 12px;
                text-align: center;
                transition: background 0.15s;
                width: 100%;
            }
            #cpe-next-btn:hover {
                background: #89b4fa;
                color: #1e1e2e;
                border-color: #89b4fa;
            }
            #cpe-divider {
                border: none;
                border-top: 1px solid #313244;
                margin: 0;
            }
        `;
        document.head.appendChild(style);

        const panel = document.createElement('div');
        panel.id = PANEL_ID;
        panel.innerHTML = `
            <div id="cpe-header">
                <span>⏭ Auto Next Puzzle</span>
                <button id="cpe-collapse" title="Collapse">−</button>
            </div>
            <div id="cpe-body">
                <div class="cpe-row">
                    <span>Auto-next</span>
                    <label class="cpe-toggle">
                        <input type="checkbox" id="cpe-auto-chk">
                        <span class="cpe-slider"></span>
                    </label>
                </div>
                <div class="cpe-row">
                    <span>Delay (s)</span>
                    <input type="number" id="cpe-delay-input" min="0" max="10" step="0.1" value="2.5">
                </div>
                <div id="cpe-bar-wrap">
                    <div id="cpe-bar-track"><div id="cpe-bar"></div></div>
                    <span id="cpe-bar-label"></span>
                </div>
                <hr id="cpe-divider">
                <button id="cpe-next-btn">Next puzzle →</button>
            </div>
        `;
        document.body.appendChild(panel);

        const autoChk = document.getElementById('cpe-auto-chk');
        autoChk.checked = state.autoNext;
        autoChk.addEventListener('change', () => {
            state.autoNext = autoChk.checked;
            save();
            if (!state.autoNext) cancelCountdown();
            else if (state.lastDone) startCountdown();
        });

        const delayInput = document.getElementById('cpe-delay-input');
        delayInput.value = (state.delayMs / 1000).toFixed(1);
        delayInput.addEventListener('change', () => {
            const val = Math.min(10, Math.max(0, parseFloat(delayInput.value) || 0));
            delayInput.value = val.toFixed(1);
            state.delayMs = Math.round(val * 1000);
            save();
            if (state.counting) {
                cancelCountdown();
                if (state.delayMs === 0) clickNext();
                else startCountdown();
            }
        });

        document.getElementById('cpe-next-btn').addEventListener('click', () => {
            cancelCountdown();
            clickNext();
        });

        let collapsed = false;
        document.getElementById('cpe-collapse').addEventListener('click', () => {
            collapsed = !collapsed;
            document.getElementById('cpe-body').style.display = collapsed ? 'none' : 'flex';
            document.getElementById('cpe-collapse').textContent = collapsed ? '+' : '−';
        });

        makeDraggable(panel, document.getElementById('cpe-header'));
    }

    function makeDraggable(el, handle) {
        let ox, oy, ol, ot;
        handle.addEventListener('mousedown', e => {
            e.preventDefault();
            const r = el.getBoundingClientRect();
            ox = e.clientX; oy = e.clientY;
            ol = r.left;    ot = r.top;
            const onMove = e => {
                el.style.right  = 'auto';
                el.style.bottom = 'auto';
                el.style.left   = Math.max(0, ol + e.clientX - ox) + 'px';
                el.style.top    = Math.max(0, ot + e.clientY - oy) + 'px';
            };
            const onUp = () => {
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
            };
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
        });
    }

    async function init() {
        await load();
        buildPanel();
        startPolling();
    }

    init();

})();
