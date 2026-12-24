import { prefersReducedMotion } from './motion.js';
import { loadPrefs, savePrefs } from './theme.js';

let enabled = true;
let initialized = false;
let canvas = null;
let ctx = null;
let points = [];
let rafId = null;
let lastTime = 0;

export const isCursorTrailEnabled = () => enabled;

export function setCursorTrailEnabled(next, shouldSave = true) {
    enabled = Boolean(next);
    if (!enabled) {
        points = [];
        if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    if (shouldSave) savePrefs({ cursorTrail: enabled });
}

export function toggleCursorTrail() {
    setCursorTrailEnabled(!enabled, true);
    return enabled;
}

export function initCursorTrail() {
    if (initialized || prefersReducedMotion()) return;

    // Desktop / fine-pointer devices only
    try {
        if (!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return;
    } catch {
        return;
    }

    const prefs = loadPrefs();
    enabled = typeof prefs.cursorTrail === 'boolean' ? prefs.cursorTrail : true;

    canvas = document.createElement('canvas');
    canvas.id = 'm3-cursor-trail';
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:99990;';
    document.body.appendChild(canvas);

    ctx = canvas.getContext('2d');
    initialized = true;

    const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(window.innerWidth * dpr);
        canvas.height = Math.floor(window.innerHeight * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const LIFETIME = 0.28; // seconds before ink fades out

    const draw = (now) => {
        const dt = Math.min(0.04, Math.max(0.004, (now - (lastTime || now)) / 1000));
        lastTime = now;

        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

        if (!enabled) {
            points = [];
            rafId = null;
            return;
        }

        // Age & prune expired points
        for (let i = points.length - 1; i >= 0; i--) {
            points[i].age += dt;
            if (points[i].age >= LIFETIME) points.splice(i, 1);
        }

        if (points.length < 2) {
            if (points.length === 0) {
                rafId = null;
                lastTime = 0;
                return;
            }
            rafId = requestAnimationFrame(draw);
            return;
        }

        const color = getComputedStyle(document.documentElement).getPropertyValue('--md-primary').trim() || '#d0bcff';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Draw smooth tapered quadratic ribbon
        for (let i = 1; i < points.length; i++) {
            const p0 = points[i - 1];
            const p1 = points[i];
            const life = Math.max(0, 1 - p1.age / LIFETIME);

            // Midpoints for silky curves
            const midX = (p0.x + p1.x) / 2;
            const midY = (p0.y + p1.y) / 2;

            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.quadraticCurveTo(p0.x, p0.y, midX, midY);
            ctx.strokeStyle = color;
            ctx.globalAlpha = life * 0.42;
            ctx.lineWidth = Math.max(0.8, life * 6.5);
            ctx.stroke();
        }

        ctx.globalAlpha = 1;
        rafId = requestAnimationFrame(draw);
    };

    const wake = () => {
        if (!rafId) {
            lastTime = performance.now();
            rafId = requestAnimationFrame(draw);
        }
    };

    document.addEventListener('pointermove', (e) => {
        if (!enabled || e.pointerType !== 'mouse') return;
        if (e.target?.tagName === 'IFRAME') return;

        const prev = points[points.length - 1];
        if (prev) {
            const dx = e.clientX - prev.x;
            const dy = e.clientY - prev.y;
            if (dx * dx + dy * dy < 9) return; // Skip tiny sub-3px jitter
        }

        points.push({ x: e.clientX, y: e.clientY, age: 0 });
        if (points.length > 26) points.shift();
        wake();
    }, { passive: true });

    document.addEventListener('pointerleave', () => {
        points = [];
    });
}