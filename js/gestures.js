import { ALLOWED_THEMES } from './config.js';
import { prefersReducedMotion, hapticTap } from './motion.js';
import { loadPrefs, savePrefs } from './theme.js';

let wavyPullEnabled = true;

export const isWavyPullEnabled = () => wavyPullEnabled;

export function setWavyPullEnabled(next, shouldSave = true) {
    wavyPullEnabled = Boolean(next);
    if (shouldSave) savePrefs({ wavyPull: wavyPullEnabled });
}

export function toggleWavyPull() {
    setWavyPullEnabled(!wavyPullEnabled, true);
    return wavyPullEnabled;
}

export function initMobileGestures({ isAboutOpen, isModalOpen, onSwitchPage, onShuffleTheme }) {
    const prefs = loadPrefs();
    wavyPullEnabled = typeof prefs.wavyPull === 'boolean' ? prefs.wavyPull : true;

    // 1. Create Pull-to-Shuffle Pill & Optional Wavy SVG Header
    const waveWrap = document.createElement('div');
    waveWrap.id = 'm3-pull-wave';
    waveWrap.className = 'fixed top-0 left-0 right-0 pointer-events-none z-[9050] overflow-hidden';
    waveWrap.style.height = '0px';
    waveWrap.innerHTML = `
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" class="w-full h-full block">
            <path id="m3-pull-wave-path" d="M0,0 L100,0 L100,0 Q50,0 0,0 Z" fill="var(--md-primary-container)" fill-opacity="0.72"></path>
            <path id="m3-pull-wave-crest" d="M0,0 Q50,0 100,0" fill="none" stroke="var(--md-primary)" stroke-width="1.2" stroke-opacity="0.65"></path>
        </svg>
    `;
    document.body.appendChild(waveWrap);

    const pullPill = document.createElement('div');
    pullPill.id = 'm3-pull-pill';
    pullPill.className = 'm3-floating fixed top-0 left-1/2 z-[9100] w-11 h-11 rounded-full shadow-m3-3 flex items-center justify-center pointer-events-none text-md-onSurface';
    pullPill.style.transform = 'translate(-50%, -64px) scale(0.75)';
    pullPill.style.opacity = '0';
    pullPill.innerHTML = `<i id="m3-pull-icon" class="ph-bold ph-palette text-xl transition-transform duration-200"></i>`;
    document.body.appendChild(pullPill);

    const wavePath = document.getElementById('m3-pull-wave-path');
    const waveCrest = document.getElementById('m3-pull-wave-crest');
    const pullIcon = document.getElementById('m3-pull-icon');

    const PULL_THRESHOLD = 86;
    const SWIPE_THRESHOLD = 72;

    let mode = null; // 'pull' | 'swipe' | null
    let startX = 0, startY = 0, lastX = 0;
    let startTime = 0;
    let pullDist = 0;
    let armed = false;
    let activePageEl = null;

    const shouldIgnoreStart = (target) => {
        if (isModalOpen?.()) return true;
        return Boolean(target?.closest?.(
            '#fab-container, #bottom-pill, #m3-bottom-sheet, #m3-context-menu, .video-scrubber, input, textarea, select, iframe'
        ));
    };

    const updateWaveVisual = (progress, touchX) => {
        if (!wavyPullEnabled || prefersReducedMotion()) {
            waveWrap.style.height = '0px';
            return;
        }
        const h = Math.round(progress * 74);
        waveWrap.style.transition = 'none';
        waveWrap.style.height = `${h}px`;

        const fx = Math.max(18, Math.min(82, (touchX / window.innerWidth) * 100));
        const phase = performance.now() * 0.008;
        const ripple = Math.sin(phase) * (4.5 * progress);
        const ripple2 = Math.cos(phase * 1.2) * (3.5 * progress);

        const base = 14;
        const peak = 28 + progress * 10;
        const dCrest = `M 0,${base + ripple} Q ${fx * 0.5},${peak - ripple2} ${fx},${peak + ripple} T 100,${base - ripple}`;
        const dFill = `M 0,0 L 100,0 L 100,${base - ripple} Q ${fx + (100 - fx) * 0.5},${peak + ripple2} ${fx},${peak + ripple} Q ${fx * 0.5},${peak - ripple2} 0,${base + ripple} Z`;

        if (wavePath) wavePath.setAttribute('d', dFill);
        if (waveCrest) waveCrest.setAttribute('d', dCrest);
    };

    const resetPullVisual = () => {
        pullPill.style.transition = 'transform 380ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 220ms ease, background-color 200ms ease';
        pullPill.style.transform = 'translate(-50%, -64px) scale(0.75)';
        pullPill.style.opacity = '0';
        pullPill.classList.remove('bg-md-primary', 'text-md-onPrimary');

        waveWrap.style.transition = 'height 340ms cubic-bezier(0.34, 1.4, 0.64, 1)';
        waveWrap.style.height = '0px';
    };

    document.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1 || shouldIgnoreStart(e.target)) {
            mode = null;
            return;
        }
        startX = lastX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        startTime = performance.now();
        pullDist = 0;
        armed = false;
        mode = null;
        activePageEl = document.getElementById(isAboutOpen() ? 'about-container' : 'links-container');
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
        if (e.touches.length !== 1 || startTime === 0) return;

        const cx = e.touches[0].clientX;
        const cy = e.touches[0].clientY;
        const dx = cx - startX;
        const dy = cy - startY;
        lastX = cx;

        // Lock gesture axis
        if (!mode) {
            if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
            if (dy > 10 && dy > Math.abs(dx) * 1.3 && window.scrollY <= 1) {
                mode = 'pull';
            } else if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.35) {
                mode = 'swipe';
            } else {
                startTime = 0; // Normal vertical scroll
                return;
            }
        }

        if (mode === 'pull') {
            if (dy <= 0) {
                pullDist = 0;
                resetPullVisual();
                return;
            }
            // Rubber-band resistance
            pullDist = Math.min(130, dy * 0.55);
            const progress = Math.min(1, pullDist / PULL_THRESHOLD);
            const isNowArmed = pullDist >= PULL_THRESHOLD;

            if (isNowArmed !== armed) {
                armed = isNowArmed;
                hapticTap(armed ? 'medium' : 'light');
                pullPill.classList.toggle('bg-md-primary', armed);
                pullPill.classList.toggle('text-md-onPrimary', armed);
                if (pullIcon) {
                    pullIcon.className = `ph-bold ${armed ? 'ph-shuffle' : 'ph-palette'} text-xl transition-transform duration-200`;
                }
            }

            pullPill.style.transition = 'none';
            pullPill.style.opacity = `${Math.min(1, progress * 1.35)}`;
            pullPill.style.transform = `translate(-50%, ${(pullDist - 24).toFixed(1)}px) scale(${(0.78 + progress * 0.28).toFixed(3)})`;
            if (pullIcon) pullIcon.style.transform = `rotate(${Math.round(progress * 220)}deg)`;

            updateWaveVisual(progress, cx);
        } else if (mode === 'swipe' && activePageEl && !prefersReducedMotion()) {
            const about = isAboutOpen();
            const validDir = (!about && dx < 0) || (about && dx > 0);
            const factor = validDir ? 0.34 : 0.1;
            const offset = Math.max(-90, Math.min(90, dx * factor));
            activePageEl.style.transition = 'none';
            activePageEl.style.transform = `translate3d(${offset.toFixed(1)}px, 0, 0)`;
        }
    }, { passive: true });

    const finishGesture = () => {
        if (mode === 'pull') {
            if (armed) {
                const presets = ALLOWED_THEMES.filter((t) => t !== 'custom');
                const current = document.documentElement.getAttribute('data-theme');
                const pool = presets.filter((t) => t !== current);
                const next = pool[Math.floor(Math.random() * pool.length)];
                onShuffleTheme?.(next, { clientX: lastX || window.innerWidth / 2, clientY: 56 });
            }
            resetPullVisual();
        } else if (mode === 'swipe') {
            const dx = lastX - startX;
            const elapsed = Math.max(1, performance.now() - startTime);
            const velocity = Math.abs(dx) / elapsed;
            const about = isAboutOpen();
            const triggered = Math.abs(dx) >= SWIPE_THRESHOLD || (Math.abs(dx) > 42 && velocity > 0.45);

            if (activePageEl) {
                activePageEl.style.transition = 'transform 320ms cubic-bezier(0.34, 1.4, 0.64, 1)';
                activePageEl.style.transform = '';
                setTimeout(() => {
                    if (activePageEl) activePageEl.style.transition = '';
                }, 330);
            }

            if (triggered && !about && dx < 0) onSwitchPage?.('about');
            else if (triggered && about && dx > 0) onSwitchPage?.('links');
        }

        mode = null;
        startTime = 0;
        pullDist = 0;
        armed = false;
    };

    document.addEventListener('touchend', finishGesture, { passive: true });
    document.addEventListener('touchcancel', finishGesture, { passive: true });
}