import { prefersReducedMotion } from './motion.js';

export function triggerGridShockwave(originX, originY, strength = 1) {
    if (prefersReducedMotion()) return;

    const cards = Array.from(document.querySelectorAll('.bento-cascade')).filter((el) => el.offsetParent !== null);
    if (!cards.length) return;

    const maxRange = Math.max(window.innerWidth, window.innerHeight) * 0.95;

    cards.forEach((card) => {
        if (typeof card.animate !== 'function') return;

        const rect = card.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = cx - originX;
        const dy = cy - originY;
        const dist = Math.hypot(dx, dy);

        // Skip cards way outside the blast radius
        if (dist > maxRange) return;

        // If the impact is directly on this card, give it a subtle recoil dip instead of sliding sideways
        if (dist < 40) {
            card.animate(
                [
                    { transform: 'scale(1)' },
                    { transform: `scale(${(1 - 0.014 * strength).toFixed(4)})` },
                    { transform: 'scale(1)' }
                ],
                { duration: 380, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }
            );
            return;
        }

        const falloff = Math.pow(1 - dist / maxRange, 1.35);
        const push = Math.min(18, Math.max(2.5, 11 * strength * falloff));
        const nx = dx / dist;
        const ny = dy / dist;
        const delay = Math.min(180, Math.round(dist * 0.16));

        card.animate(
            [
                { transform: 'translate3d(0, 0, 0) scale(1)' },
                { transform: `translate3d(${(nx * push).toFixed(2)}px, ${(ny * push).toFixed(2)}px, 0) scale(${(1 + 0.008 * falloff * strength).toFixed(4)})` },
                { transform: 'translate3d(0, 0, 0) scale(1)' }
            ],
            {
                duration: 460,
                delay,
                easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)'
            }
        );
    });
}

export function initGridShockwave() {
    if (prefersReducedMotion()) return;

    // Automatically trigger a subtle shockwave when clicking social tiles or CTA pills
    document.addEventListener('click', (e) => {
        const hit = e.target?.closest?.('.bento-tile, .fluid-cta');
        if (!hit || e.target?.closest?.('.copy-handle-btn')) return;
        triggerGridShockwave(e.clientX, e.clientY, 0.72);
    });
}