import { M3_SHAPES } from './config.js';
import { prefersReducedMotion, hapticTap, spawnM3Particles } from './motion.js';
import { triggerGridShockwave } from './shockwave.js';

const STAMP_ICONS = ['🦄', '⚡', '🎮', '⭐', '🔥', '👾', '💜', '✨'];
const IGNORE_SELECTOR = 'a, button, input, textarea, select, iframe, #fab-container, #bottom-pill, #m3-context-menu, #m3-bottom-sheet, #qr-modal-card, #cinema-modal-card, .video-stage';

let layerEl = null;
let stamps = [];
let rafId = null;
let lastFrameTime = 0;

let pointerX = -9999;
let pointerY = -9999;
let pointerActive = false;

export const getStampCount = () => stamps.length;

function ensureLayer() {
    if (layerEl && document.contains(layerEl)) return layerEl;
    layerEl = document.createElement('div');
    layerEl.id = 'm3-stamp-layer';
    layerEl.className = 'fixed inset-0 overflow-hidden pointer-events-none z-0';
    document.body.prepend(layerEl);
    return layerEl;
}

function applyStampTransform(s) {
    s.el.style.transform = `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${s.rot.toFixed(1)}deg)`;
}

function stepPhysics(now) {
    if (!stamps.length || prefersReducedMotion()) {
        rafId = null;
        lastFrameTime = 0;
        return;
    }

    const dt = Math.min(0.032, Math.max(0.004, (now - (lastFrameTime || now)) / 1000));
    lastFrameTime = now;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const repelRadius = 135;

    for (const s of stamps) {
        // Repel away from cursor or dragged finger
        if (pointerActive) {
            const dx = s.x - pointerX;
            const dy = s.y - pointerY;
            const dist = Math.hypot(dx, dy);

            if (dist > 0.1 && dist < repelRadius) {
                const force = (1 - dist / repelRadius) * 980;
                s.vx += (dx / dist) * force * dt;
                s.vy += (dy / dist) * force * dt;
                s.vrot += ((dx > 0 ? 1 : -1) * (1 - dist / repelRadius) * 260) * dt;
            }
        }

        // Gentle organic float back toward baseline drift
        s.vx += (s.driftX - s.vx) * (1 - Math.exp(-2.4 * dt));
        s.vy += (s.driftY - s.vy) * (1 - Math.exp(-2.4 * dt));
        s.vrot *= Math.exp(-2.8 * dt);

        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.vrot * dt;

        // Soft bounce off viewport edges
        const pad = s.size * 0.5;
        if (s.x < pad) { s.x = pad; s.vx = Math.abs(s.vx) * 0.75; s.driftX = Math.abs(s.driftX); }
        else if (s.x > w - pad) { s.x = w - pad; s.vx = -Math.abs(s.vx) * 0.75; s.driftX = -Math.abs(s.driftX); }

        if (s.y < pad) { s.y = pad; s.vy = Math.abs(s.vy) * 0.75; s.driftY = Math.abs(s.driftY); }
        else if (s.y > h - pad) { s.y = h - pad; s.vy = -Math.abs(s.vy) * 0.75; s.driftY = -Math.abs(s.driftY); }

        applyStampTransform(s);
    }

    rafId = requestAnimationFrame(stepPhysics);
}

function wakePhysics() {
    if (!rafId && stamps.length && !prefersReducedMotion()) {
        lastFrameTime = performance.now();
        rafId = requestAnimationFrame(stepPhysics);
    }
}

export function clearStamps() {
    if (!stamps.length) return 0;
    const count = stamps.length;
    hapticTap('medium');

    const toRemove = stamps;
    stamps = [];
    cancelAnimationFrame(rafId);
    rafId = null;
    lastFrameTime = 0;

    toRemove.forEach((s, idx) => {
        if (!prefersReducedMotion() && typeof s.el.animate === 'function') {
            const cur = s.el.style.transform;
            s.el.animate(
                [
                    { opacity: s.el.style.opacity || 0.28, transform: `${cur} scale(1)` },
                    { opacity: 0, transform: `${cur} scale(0) rotate(25deg)` }
                ],
                { duration: 280, delay: Math.min(idx * 18, 180), easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'forwards' }
            );
            setTimeout(() => s.el.remove(), 320 + Math.min(idx * 18, 180));
        } else {
            s.el.remove();
        }
    });

    return count;
}

function createStamp(x, y) {
    const layer = ensureLayer();
    const isEmoji = Math.random() < 0.42;
    const size = isEmoji ? 34 + Math.random() * 20 : 38 + Math.random() * 34;
    const rot = Math.round(Math.random() * 44 - 22);

    const el = document.createElement('div');
    el.className = 'm3-bg-stamp';
    el.style.left = '0px';
    el.style.top = '0px';

    if (isEmoji) {
        el.textContent = STAMP_ICONS[Math.floor(Math.random() * STAMP_ICONS.length)];
        el.style.fontSize = `${size}px`;
        el.style.opacity = '0.35';
    } else {
        el.style.width = `${size}px`;
        el.style.height = `${size}px`;
        el.style.borderRadius = M3_SHAPES[Math.floor(Math.random() * M3_SHAPES.length)];
        el.style.backgroundColor = Math.random() < 0.5 ? 'var(--md-primary-container)' : 'var(--md-primary)';
        el.style.opacity = '0.24';
    }

    const driftAngle = Math.random() * Math.PI * 2;
    const driftSpeed = 6 + Math.random() * 10;

    const stamp = {
        el,
        x,
        y,
        size,
        rot,
        vx: (Math.random() - 0.5) * 40,
        vy: (Math.random() - 0.5) * 40,
        vrot: (Math.random() - 0.5) * 35,
        driftX: Math.cos(driftAngle) * driftSpeed,
        driftY: Math.sin(driftAngle) * driftSpeed
    };

    applyStampTransform(stamp);
    layer.appendChild(el);
    stamps.push(stamp);

    if (stamps.length > 40) {
        const oldest = stamps.shift();
        oldest?.el?.remove();
    }

    if (!prefersReducedMotion() && typeof el.animate === 'function') {
        el.animate(
            [
                { opacity: 0, scale: '0.2' },
                { opacity: el.style.opacity, scale: '1.16' },
                { opacity: el.style.opacity, scale: '1' }
            ],
            { duration: 420, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }
        );
    }

    hapticTap('light');
    spawnM3Particles(x, y, 6, 30);
    triggerGridShockwave(x, y, 0.65);
    wakePhysics();
}

export function initStampMode() {
    // Desktop: Shift + Click
    document.addEventListener('click', (e) => {
        if (!e.shiftKey || e.target?.closest?.(IGNORE_SELECTOR)) return;
        e.preventDefault();
        createStamp(e.clientX, e.clientY);
    });

    // Desktop pointer repulsion
    document.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        pointerX = e.clientX;
        pointerY = e.clientY;
        pointerActive = true;
    }, { passive: true });

    document.addEventListener('pointerleave', () => {
        pointerActive = false;
    });

    // Mobile: Touch drag repulsion + Double-Tap to stamp
    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;

    document.addEventListener('touchmove', (e) => {
        if (!e.touches.length) return;
        pointerX = e.touches[0].clientX;
        pointerY = e.touches[0].clientY;
        pointerActive = true;
    }, { passive: true });

    document.addEventListener('touchend', (e) => {
        pointerActive = false;
        if (e.changedTouches.length !== 1 || e.target?.closest?.(IGNORE_SELECTOR)) return;

        const touch = e.changedTouches[0];
        const now = performance.now();
        const dist = Math.hypot(touch.clientX - lastTapX, touch.clientY - lastTapY);

        if (now - lastTapTime < 320 && dist < 38) {
            e.preventDefault();
            createStamp(touch.clientX, touch.clientY);
            lastTapTime = 0;
        } else {
            lastTapTime = now;
            lastTapX = touch.clientX;
            lastTapY = touch.clientY;
        }
    }, { passive: false });

    document.addEventListener('touchcancel', () => {
        pointerActive = false;
    }, { passive: true });
}