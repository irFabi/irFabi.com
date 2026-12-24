import { prefersReducedMotion } from './motion.js';

export function initProximityBorderGlow() {
    if (prefersReducedMotion()) return;

    try {
        if (!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return;
    } catch {
        return;
    }

    const MAX_DIST = 260;
    let mouseX = -9999;
    let mouseY = -9999;
    let isInside = false;
    let rafId = null;

    const update = () => {
        rafId = null;
        const targets = document.querySelectorAll('.m3-card, .m3-tile');

        targets.forEach((el) => {
            if (!isInside || el.offsetParent === null) {
                el.style.setProperty('--glow-alpha', '0');
                return;
            }

            const rect = el.getBoundingClientRect();
            const relX = mouseX - rect.left;
            const relY = mouseY - rect.top;

            // Shortest distance from pointer to the card's bounding box
            const dx = Math.max(rect.left - mouseX, 0, mouseX - rect.right);
            const dy = Math.max(rect.top - mouseY, 0, mouseY - rect.bottom);
            const dist = Math.hypot(dx, dy);

            if (dist > MAX_DIST) {
                el.style.setProperty('--glow-alpha', '0');
                return;
            }

            const alpha = Math.max(0, 1 - dist / MAX_DIST);
            el.style.setProperty('--glow-x', `${relX.toFixed(1)}px`);
            el.style.setProperty('--glow-y', `${relY.toFixed(1)}px`);
            el.style.setProperty('--glow-alpha', alpha.toFixed(3));
        });
    };

    const schedule = () => {
        if (!rafId) rafId = requestAnimationFrame(update);
    };

    document.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        mouseX = e.clientX;
        mouseY = e.clientY;
        isInside = true;
        schedule();
    }, { passive: true });

    document.addEventListener('pointerleave', () => {
        isInside = false;
        schedule();
    });

    window.addEventListener('scroll', () => {
        if (isInside) schedule();
    }, { passive: true });
}