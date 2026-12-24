import { M3_SHAPES } from './config.js';
import { prefersReducedMotion, hapticTap, spawnM3Particles } from './motion.js';
import { triggerGridShockwave } from './shockwave.js';

const HOLD_DELAY = 150;     // ms before charging begins (keeps normal taps instant)
const CHARGE_TIME = 1050;   // ms to reach 100% supernova

function fireSupernova(cx, cy, power) {
    const count = Math.round(14 + power * 24);
    const spread = 56 + power * 95;
    spawnM3Particles(cx, cy, count, spread);

    if (!prefersReducedMotion() && power > 0.45) {
        const extra = Math.round(8 + power * 14);
        for (let i = 0; i < extra; i++) {
            const piece = document.createElement('span');
            piece.className = 'm3-particle';
            const size = Math.round(9 + Math.random() * 10);
            const angle = Math.random() * Math.PI * 2;
            const dist = 70 + Math.random() * (130 * power);

            piece.style.left = `${cx}px`;
            piece.style.top = `${cy}px`;
            piece.style.width = `${size}px`;
            piece.style.height = `${size}px`;
            piece.style.borderRadius = M3_SHAPES[Math.floor(Math.random() * M3_SHAPES.length)];
            piece.style.backgroundColor = i % 2 === 0 ? 'var(--md-primary)' : 'var(--md-primary-container)';
            piece.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
            piece.style.setProperty('--ty', `${Math.sin(angle) * dist}px`);
            piece.style.setProperty('--rot', `${Math.round(Math.random() * 360 - 180)}deg`);

            document.body.appendChild(piece);
            setTimeout(() => piece.remove(), 620);
        }
    }

    if (!prefersReducedMotion()) {
        const ring = document.createElement('div');
        ring.className = 'supernova-ring';
        ring.style.left = `${cx}px`;
        ring.style.top = `${cy}px`;
        document.body.appendChild(ring);
        setTimeout(() => ring.remove(), 650);
    }

    hapticTap('heavy');
    triggerGridShockwave(cx, cy, 0.9 + power * 1.15);
}

export function attachAvatarSupernova(shapeEl, { onSupernova } = {}) {
    if (!shapeEl) return;

    const wrapper = shapeEl.parentElement;
    if (!wrapper) return;

    // Inject shape-matching conic-gradient charge ring
    wrapper.querySelector('.supernova-charge-ring')?.remove();
    const ringEl = document.createElement('div');
    ringEl.className = 'supernova-charge-ring';
    ringEl.setAttribute('aria-hidden', 'true');
    wrapper.appendChild(ringEl);

    const syncRingShape = () => {
        ringEl.style.borderRadius = shapeEl.style.borderRadius || getComputedStyle(shapeEl).borderRadius;
    };
    syncRingShape();

    let holdTimer = null;
    let rafId = null;
    let chargeStart = 0;
    let charge = 0;
    let isCharging = false;
    let suppressNextClick = false;
    let lastPulseBucket = -1;

    const resetVisual = () => {
        cancelAnimationFrame(rafId);
        clearTimeout(holdTimer);
        rafId = null;
        holdTimer = null;
        isCharging = false;
        charge = 0;
        lastPulseBucket = -1;

        ringEl.classList.remove('is-visible');
        ringEl.style.setProperty('--charge-deg', '0deg');
        shapeEl.style.transform = '';
    };

    const tick = (now) => {
        if (!isCharging) return;

        charge = Math.min(1, (now - chargeStart) / CHARGE_TIME);
        ringEl.style.setProperty('--charge-deg', `${(charge * 360).toFixed(1)}deg`);

        if (!prefersReducedMotion()) {
            const shake = charge * 3.8;
            const sx = (Math.random() - 0.5) * 2 * shake;
            const sy = (Math.random() - 0.5) * 2 * shake;
            const sc = 1 - charge * 0.08;
            shapeEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;
        }

        const bucket = Math.floor(charge * 5);
        if (bucket > lastPulseBucket && bucket > 0) {
            lastPulseBucket = bucket;
            hapticTap(charge >= 1 ? 'heavy' : 'light');
        }

        if (charge >= 1 && now - chargeStart >= CHARGE_TIME + 160) {
            releaseCharge();
            return;
        }

        rafId = requestAnimationFrame(tick);
    };

    const releaseCharge = () => {
        const finalCharge = charge;
        const wasCharging = isCharging;
        resetVisual();

        if (wasCharging && finalCharge >= 0.22) {
            suppressNextClick = true;
            const rect = shapeEl.getBoundingClientRect();
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;

            fireSupernova(cx, cy, finalCharge);
            onSupernova?.(finalCharge);
            syncRingShape();

            if (!prefersReducedMotion() && typeof shapeEl.animate === 'function') {
                shapeEl.animate(
                    [
                        { transform: 'scale(0.82)' },
                        { transform: 'scale(1.18) rotate(8deg)' },
                        { transform: 'scale(0.96) rotate(-3deg)' },
                        { transform: 'scale(1) rotate(0deg)' }
                    ],
                    { duration: 520, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }
                );
            }
        }
    };

    shapeEl.addEventListener('pointerdown', (e) => {
        if (e.button && e.button !== 0) return;
        suppressNextClick = false;
        syncRingShape();
        clearTimeout(holdTimer);

        holdTimer = setTimeout(() => {
            isCharging = true;
            chargeStart = performance.now();
            charge = 0;
            syncRingShape();
            ringEl.classList.add('is-visible');
            hapticTap('light');
            rafId = requestAnimationFrame(tick);
        }, HOLD_DELAY);
    });

    shapeEl.addEventListener('pointerup', releaseCharge);
    shapeEl.addEventListener('pointerleave', () => {
        if (isCharging) releaseCharge();
        else resetVisual();
    });
    shapeEl.addEventListener('pointercancel', resetVisual);

    shapeEl.addEventListener('contextmenu', (e) => {
        if (isCharging || suppressNextClick) e.preventDefault();
    });

    shapeEl.addEventListener('click', (e) => {
        if (suppressNextClick) {
            suppressNextClick = false;
            e.preventDefault();
            e.stopImmediatePropagation();
        }
    }, true);
}