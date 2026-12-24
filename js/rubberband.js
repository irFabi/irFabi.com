import { prefersReducedMotion } from './motion.js';

export function initRubberBandScroll() {
    if (prefersReducedMotion()) return;

    let lastScrollY = window.scrollY;
    let lastEventTime = performance.now();
    let targetVelocity = 0;

    // Spring state
    let current = 0;
    let velocity = 0;
    let rafId = null;
    let lastFrameTime = 0;
    let scrollTimeout = null;

    const getCards = () => Array.from(document.querySelectorAll('.bento-cascade')).filter((el) => el.offsetParent !== null);

    const applyPhysics = (val) => {
        const cards = getCards();
        const isZero = Math.abs(val) < 0.01;

        cards.forEach((card, idx) => {
            if (isZero) {
                card.style.translate = '';
                card.style.scale = '';
                return;
            }
            // Slight stagger per card so the grid feels elastic instead of rigid
            const lag = 1 + idx * 0.14;
            const yShift = -(val * 0.45 * lag);
            const stretchY = 1 + Math.min(0.022, Math.abs(val) * 0.00085);
            const squashX = 1 - Math.min(0.008, Math.abs(val) * 0.0003);

            card.style.translate = `0px ${yShift.toFixed(2)}px`;
            card.style.scale = `${squashX.toFixed(4)} ${stretchY.toFixed(4)}`;
        });
    };

    const step = (now) => {
        const dt = Math.min(0.032, Math.max(0.004, (now - (lastFrameTime || now)) / 1000));
        lastFrameTime = now;

        // Damped spring pulling `current` toward `targetVelocity` (which decays to 0)
        const stiffness = 150;
        const damping = 14;
        const force = (targetVelocity - current) * stiffness - velocity * damping;

        velocity += force * dt;
        current += velocity * dt;

        // Decay target velocity smoothly when scrolling slows
        targetVelocity *= Math.exp(-12 * dt);

        const settled = Math.abs(current) < 0.02 && Math.abs(velocity) < 0.05 && Math.abs(targetVelocity) < 0.02;
        if (settled) {
            current = 0;
            velocity = 0;
            targetVelocity = 0;
            applyPhysics(0);
            rafId = null;
            lastFrameTime = 0;
            return;
        }

        applyPhysics(current);
        rafId = requestAnimationFrame(step);
    };

    const wake = () => {
        if (!rafId) {
            lastFrameTime = performance.now();
            rafId = requestAnimationFrame(step);
        }
    };

    window.addEventListener('scroll', () => {
        const now = performance.now();
        const dy = window.scrollY - lastScrollY;
        const dt = Math.max(8, now - lastEventTime);

        lastScrollY = window.scrollY;
        lastEventTime = now;

        // Normalized pixels-per-frame velocity, clamped so fast wheel flicks stay tasteful
        const rawVel = (dy / dt) * 16;
        targetVelocity = Math.max(-26, Math.min(26, rawVel));

        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => {
            targetVelocity = 0;
        }, 50);

        wake();
    }, { passive: true });
}