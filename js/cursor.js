import { prefersReducedMotion } from './motion.js';
import { loadPrefs, savePrefs } from './theme.js';

const HUG_SELECTOR = [
    'a',
    'button',
    '.theme-btn',
    '#custom-picker-wrap',
    '#profile-shape',
    '#fab-container.fab-collapsed',
    '.accordion-header',
    '.video-scrubber'
].join(', ');

let enabled = true;
let initialized = false;
let dotEl = null;
let ringEl = null;

export const isMorphCursorEnabled = () => enabled;

export function setMorphCursorEnabled(next, shouldSave = true) {
    enabled = Boolean(next);
    document.documentElement.classList.toggle('m3-cursor-active', enabled && initialized);
    if (dotEl) dotEl.style.display = enabled ? '' : 'none';
    if (ringEl) ringEl.style.display = enabled ? '' : 'none';
    if (shouldSave) savePrefs({ morphCursor: enabled });
}

export function toggleMorphCursor() {
    setMorphCursorEnabled(!enabled, true);
    return enabled;
}

export function initMorphCursor() {
    if (initialized || prefersReducedMotion()) return;

    // Desktop / fine-pointer devices only
    try {
        if (!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return;
    } catch {
        return;
    }

    const prefs = loadPrefs();
    enabled = typeof prefs.morphCursor === 'boolean' ? prefs.morphCursor : true;

    ringEl = document.createElement('div');
    ringEl.id = 'm3-cursor-ring';
    ringEl.className = 'm3-cursor-ring';

    dotEl = document.createElement('div');
    dotEl.id = 'm3-cursor-dot';
    dotEl.className = 'm3-cursor-dot';

    document.body.appendChild(ringEl);
    document.body.appendChild(dotEl);
    initialized = true;
    setMorphCursorEnabled(enabled, false);

    let mouseX = -100, mouseY = -100;
    let cx = -100, cy = -100;
    let cw = 28, ch = 28;
    let isVisible = false;
    let isDown = false;
    let hoveredEl = null;
    let rafId = null;
    let lastTime = 0;

    const wake = () => {
        if (!rafId && enabled) {
            lastTime = performance.now();
            rafId = requestAnimationFrame(step);
        }
    };

    const setVisibility = (show) => {
        if (isVisible === show) return;
        isVisible = show;
        ringEl.style.opacity = show ? '1' : '0';
        dotEl.style.opacity = show ? '1' : '0';
    };

    const step = (now) => {
        if (!enabled || !isVisible) {
            rafId = null;
            return;
        }

        const dt = Math.min(0.032, Math.max(0.004, (now - (lastTime || now)) / 1000));
        lastTime = now;

        // Smooth, frame-rate-independent tracking
        const posAlpha = 1 - Math.exp(-18 * dt);
        const sizeAlpha = 1 - Math.exp(-16 * dt);

        let tx = mouseX;
        let ty = mouseY;
        let tw = isDown ? 22 : 28;
        let th = isDown ? 22 : 28;

        if (hoveredEl && document.contains(hoveredEl)) {
            const rect = hoveredEl.getBoundingClientRect();
            const pad = isDown ? 2 : 5;
            tx = rect.left + rect.width / 2;
            ty = rect.top + rect.height / 2;
            tw = rect.width + pad * 2;
            th = rect.height + pad * 2;

            // Match the exact border-radius of the hovered element (including morphed avatar shapes)
            const br = getComputedStyle(hoveredEl).borderRadius;
            ringEl.style.borderRadius = br && br !== '0px' ? br : '16px';
        } else {
            hoveredEl = null;
            ringEl.classList.remove('is-hugging');
            ringEl.style.borderRadius = '9999px';
        }

        cx += (tx - cx) * posAlpha;
        cy += (ty - cy) * posAlpha;
        cw += (tw - cw) * sizeAlpha;
        ch += (th - ch) * sizeAlpha;

        ringEl.style.width = `${cw.toFixed(1)}px`;
        ringEl.style.height = `${ch.toFixed(1)}px`;
        ringEl.style.transform = `translate3d(${(cx - cw / 2).toFixed(1)}px, ${(cy - ch / 2).toFixed(1)}px, 0)`;

        const settled =
            !hoveredEl &&
            Math.abs(tx - cx) < 0.15 &&
            Math.abs(ty - cy) < 0.15 &&
            Math.abs(tw - cw) < 0.15 &&
            Math.abs(th - ch) < 0.15;

        if (settled) {
            rafId = null;
            return;
        }
        rafId = requestAnimationFrame(step);
    };

    document.addEventListener('pointermove', (e) => {
        if (!enabled || e.pointerType !== 'mouse') return;

        mouseX = e.clientX;
        mouseY = e.clientY;

        // Instant 1:1 center dot so clicking feels zero-latency
        dotEl.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%) scale(${isDown ? 0.75 : 1})`;

        if (!isVisible) {
            cx = mouseX;
            cy = mouseY;
            setVisibility(true);
        }

        // Hide cleanly when entering embedded iframes (YouTube player)
        if (e.target?.tagName === 'IFRAME') {
            setVisibility(false);
            hoveredEl = null;
            return;
        }

        const match = e.target?.closest?.(HUG_SELECTOR) || null;
        if (match !== hoveredEl) {
            hoveredEl = match;
            ringEl.classList.toggle('is-hugging', Boolean(hoveredEl));
            dotEl.classList.toggle('is-hugging', Boolean(hoveredEl));
        }

        wake();
    }, { passive: true });

    document.addEventListener('pointerdown', (e) => {
        if (!enabled || e.pointerType !== 'mouse') return;
        isDown = true;
        dotEl.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%) scale(0.75)`;
        wake();
    });

    document.addEventListener('pointerup', () => {
        if (!enabled) return;
        isDown = false;
        dotEl.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%) scale(1)`;
        wake();
    });

    document.addEventListener('pointerleave', () => {
        hoveredEl = null;
        setVisibility(false);
    });

    window.addEventListener('blur', () => {
        hoveredEl = null;
        setVisibility(false);
    });

    // Keep hugging glued to elements while scrolling
    window.addEventListener('scroll', () => {
        if (hoveredEl) wake();
    }, { passive: true });
}