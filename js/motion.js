let toastTimeout = null;

export function prefersReducedMotion() {
    try {
        return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch {
        return false;
    }
}

export function hapticTap(level = 'light') {
    try {
        if (!navigator.vibrate) return;
        if (level === 'medium') navigator.vibrate(14);
        else if (level === 'heavy') navigator.vibrate([14, 18, 14]);
        else navigator.vibrate(5);
    } catch {}
}

export function copyTextSafe(text) {
    try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none;';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        if (ok) return;
    } catch {}
    try {
        navigator.clipboard?.writeText?.(text).catch(() => {});
    } catch {}
}

export function showToast(message, iconClass = 'ph-check-circle') {
    const toast = document.getElementById('m3-toast');
    const txt = document.getElementById('m3-toast-text');
    const icon = document.getElementById('m3-toast-icon');
    if (!toast || !txt || !icon) return;

    txt.textContent = message;
    icon.className = `ph-bold ${iconClass} text-md-primaryContainer text-lg`;
    clearTimeout(toastTimeout);

    toast.classList.remove('-translate-y-24', 'opacity-0', 'scale-90');
    toast.classList.add('translate-y-0', 'opacity-100', 'scale-100');

    if (!prefersReducedMotion() && typeof icon.animate === 'function') {
        icon.animate(
            [{ transform: 'scale(0.4) rotate(-25deg)' }, { transform: 'scale(1.22) rotate(8deg)' }, { transform: 'scale(1) rotate(0deg)' }],
            { duration: 420, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }
        );
    }

    toastTimeout = setTimeout(() => {
        toast.classList.add('-translate-y-24', 'opacity-0', 'scale-90');
        toast.classList.remove('translate-y-0', 'opacity-100', 'scale-100');
    }, 2200);
}

export function createRipple(event) {
    hapticTap('light');
    const btn = event?.currentTarget;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const d = Math.max(btn.clientWidth, btn.clientHeight);
    const r = d / 2;
    const cx = event.clientX !== undefined ? event.clientX : rect.left + r;
    const cy = event.clientY !== undefined ? event.clientY : rect.top + r;

    const circle = document.createElement('span');
    circle.className = 'ripple';
    circle.style.width = `${d}px`;
    circle.style.height = `${d}px`;
    circle.style.left = `${cx - rect.left - r}px`;
    circle.style.top = `${cy - rect.top - r}px`;
    circle.style.color = 'var(--md-primary)';

    btn.querySelector('.ripple')?.remove();
    btn.appendChild(circle);
    setTimeout(() => circle.remove(), 520);
}

export function attachRippleListeners(el) {
    if (!el) return;
    let isTouch = false;
    el.addEventListener('touchstart', (e) => {
        isTouch = true;
        if (e.touches?.length) {
            createRipple({ currentTarget: el, clientX: e.touches[0].clientX, clientY: e.touches[0].clientY });
        }
    }, { passive: true });
    el.addEventListener('mousedown', (e) => {
        if (!isTouch) createRipple(e);
        isTouch = false;
    });
}

export function attachFluidMagnetic(el, maxOffset = 4) {
    if (!el || prefersReducedMotion()) return;
    try {
        if (!window.matchMedia?.('(hover: hover)').matches) return;
    } catch {
        return;
    }

    const inner = el.querySelector('.magnetic-inner');
    let tx = 0, ty = 0, cx = 0, cy = 0, vx = 0, vy = 0;
    let isHovering = false;
    let rafId = null;
    let lastTime = 0;

    const applyPos = (x, y) => {
        if (x === 0 && y === 0) {
            el.style.translate = '';
            if (inner) inner.style.translate = '';
        } else {
            el.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
            if (inner) inner.style.translate = `${(x * 0.45).toFixed(2)}px ${(y * 0.45).toFixed(2)}px`;
        }
    };

    const step = (now) => {
        const dt = Math.min(0.032, Math.max(0.004, (now - (lastTime || now)) / 1000));
        lastTime = now;

        if (isHovering) {
            const alpha = 1 - Math.exp(-11 * dt);
            const prevX = cx, prevY = cy;
            cx += (tx - cx) * alpha;
            cy += (ty - cy) * alpha;
            vx = (cx - prevX) / dt;
            vy = (cy - prevY) / dt;
        } else {
            const ax = (tx - cx) * 170 - vx * 16;
            const ay = (ty - cy) * 170 - vy * 16;
            vx += ax * dt;
            vy += ay * dt;
            cx += vx * dt;
            cy += vy * dt;
        }

        if (!isHovering && Math.abs(cx) < 0.03 && Math.abs(cy) < 0.03 && Math.abs(vx) < 0.1 && Math.abs(vy) < 0.1) {
            cx = cy = vx = vy = 0;
            applyPos(0, 0);
            rafId = null;
            lastTime = 0;
            return;
        }

        applyPos(cx, cy);
        rafId = requestAnimationFrame(step);
    };

    const wake = () => {
        if (!rafId) {
            lastTime = performance.now();
            rafId = requestAnimationFrame(step);
        }
    };

    el.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        isHovering = true;
        const rect = el.getBoundingClientRect();
        const relX = Math.max(-0.5, Math.min(0.5, (e.clientX - rect.left) / rect.width - 0.5));
        const relY = Math.max(-0.5, Math.min(0.5, (e.clientY - rect.top) / rect.height - 0.5));
        tx = relX * maxOffset * 2;
        ty = relY * maxOffset * 2;
        wake();
    });

    el.addEventListener('pointerleave', () => {
        isHovering = false;
        tx = ty = 0;
        wake();
    });
}

export function animateSlideStagger(elements, { step = 55, baseDelay = 0, duration = 540, x = 0, y = 18 } = {}) {
    if (prefersReducedMotion() || !elements?.length) return;
    elements.forEach((el, idx) => {
        el.animate?.(
            [
                { opacity: 0, transform: `translate3d(${x}px, ${y}px, 0) scale(0.97)` },
                { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' }
            ],
            {
                duration,
                delay: baseDelay + idx * step,
                easing: 'cubic-bezier(0.34, 1.42, 0.64, 1)',
                fill: 'backwards'
            }
        );
    });
}

export function runInitialEntrance() {
    if (prefersReducedMotion()) return;
    document.querySelectorAll('.bento-cascade').forEach((card, idx) => {
        if (card.offsetParent === null || typeof card.animate !== 'function') return;
        const dir = card.getAttribute('data-slide-dir') || 'up';
        const fromMap = {
            down: 'translate3d(0, -22px, 0) scale(0.98)',
            left: 'translate3d(-28px, 8px, 0) scale(0.97)',
            right: 'translate3d(28px, 8px, 0) scale(0.97)',
            up: 'translate3d(0, 26px, 0) scale(0.97)'
        };
        card.animate(
            [{ opacity: 0, transform: fromMap[dir] || fromMap.up }, { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' }],
            { duration: 580, delay: idx * 65, easing: 'cubic-bezier(0.34, 1.38, 0.64, 1)', fill: 'backwards' }
        );
    });
    animateSlideStagger(document.querySelectorAll('.bento-tile'), { baseDelay: 240, step: 55, duration: 480, x: -18, y: 0 });
}

export function spawnM3Particles(cx, cy, count = 8, spread = 44) {
    if (prefersReducedMotion()) return;
    const radii = ['50%', '2px', '50% 0 50% 50%'];
    for (let i = 0; i < count; i++) {
        const p = document.createElement('span');
        p.className = 'm3-particle';
        const angle = (Math.PI * 2 * i) / count + (Math.random() * 0.35 - 0.175);
        const dist = spread + Math.random() * 28;
        p.style.left = `${cx}px`;
        p.style.top = `${cy}px`;
        p.style.borderRadius = radii[i % radii.length];
        p.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
        p.style.setProperty('--ty', `${Math.sin(angle) * dist}px`);
        p.style.setProperty('--rot', `${Math.round(Math.random() * 180 - 90)}deg`);
        document.body.appendChild(p);
        setTimeout(() => p.remove(), 600);
    }
}

export function triggerColorChangeCascade(event) {
    if (prefersReducedMotion()) return;
    const x = event?.clientX ?? window.innerWidth / 2;
    const y = event?.clientY ?? window.innerHeight / 2;
    spawnM3Particles(x, y, 8, 38);

    document.querySelectorAll('.bento-cascade').forEach((card, idx) => {
        if (card.offsetParent === null || typeof card.animate !== 'function') return;
        const nudge = idx % 2 === 0 ? 6 : -6;
        card.animate(
            [
                { transform: 'translate3d(0, 0, 0) scale(1)' },
                { transform: `translate3d(${nudge}px, -2px, 0) scale(1.015)` },
                { transform: 'translate3d(0, 0, 0) scale(1)' }
            ],
            { duration: 460, delay: idx * 45, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }
        );
    });
}