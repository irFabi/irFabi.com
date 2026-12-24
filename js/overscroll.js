import { prefersReducedMotion } from './motion.js';

export function initOverscrollGlow() {
    if (prefersReducedMotion()) return;

    const canvas = document.createElement('canvas');
    canvas.id = 'm3-overscroll-glow';
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9000;';
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    let topPull = 0, topTarget = 0;
    let bottomPull = 0, bottomTarget = 0;
    let focalX = width / 2;
    let targetFocalX = width / 2;
    let rafId = null;
    let lastTime = 0;
    let decayTimer = null;

    let touchStartY = 0;
    let isTouching = false;

    const isAtTop = () => window.scrollY <= 1;
    const isAtBottom = () => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;

    const drawEdge = (edge, intensity) => {
        if (intensity < 0.005) return;

        const color = getComputedStyle(document.documentElement).getPropertyValue('--md-primary').trim() || '#d0bcff';
        const maxDepth = Math.min(96, height * 0.14);
        const depth = maxDepth * intensity;
        const clampedX = Math.max(width * 0.2, Math.min(width * 0.8, focalX));

        ctx.save();
        const isTop = edge === 'top';
        const grad = isTop
            ? ctx.createLinearGradient(0, 0, 0, depth)
            : ctx.createLinearGradient(0, height, 0, height - depth);

        grad.addColorStop(0, color);
        grad.addColorStop(1, 'transparent');

        ctx.globalAlpha = Math.min(0.42, intensity * 0.45);
        ctx.fillStyle = grad;
        ctx.beginPath();

        if (isTop) {
            ctx.moveTo(0, 0);
            ctx.lineTo(width, 0);
            ctx.lineTo(width, depth * 0.18);
            ctx.quadraticCurveTo(clampedX, depth * 1.45, 0, depth * 0.18);
        } else {
            ctx.moveTo(0, height);
            ctx.lineTo(width, height);
            ctx.lineTo(width, height - depth * 0.18);
            ctx.quadraticCurveTo(clampedX, height - depth * 1.45, 0, height - depth * 0.18);
        }

        ctx.closePath();
        ctx.fill();
        ctx.restore();
    };

    const step = (now) => {
        const dt = Math.min(0.032, Math.max(0.004, (now - (lastTime || now)) / 1000));
        lastTime = now;

        const alpha = 1 - Math.exp(-14 * dt);
        topPull += (topTarget - topPull) * alpha;
        bottomPull += (bottomTarget - bottomPull) * alpha;
        focalX += (targetFocalX - focalX) * alpha;

        if (!isTouching) {
            topTarget *= Math.exp(-9 * dt);
            bottomTarget *= Math.exp(-9 * dt);
        }

        ctx.clearRect(0, 0, width, height);
        drawEdge('top', topPull);
        drawEdge('bottom', bottomPull);

        const idle = topPull < 0.004 && bottomPull < 0.004 && topTarget < 0.004 && bottomTarget < 0.004;
        if (idle) {
            topPull = bottomPull = topTarget = bottomTarget = 0;
            ctx.clearRect(0, 0, width, height);
            rafId = null;
            lastTime = 0;
            return;
        }

        rafId = requestAnimationFrame(step);
    };

    const wake = () => {
        if (!rafId) {
            lastTime = performance.now();
            rafId = requestAnimationFrame(step);
        }
    };

    // Desktop mouse wheel / trackpad overscroll
    window.addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaY) < 2) return;
        targetFocalX = e.clientX || width / 2;

        if (e.deltaY < 0 && isAtTop()) {
            topTarget = Math.min(1, topTarget + Math.min(0.32, Math.abs(e.deltaY) / 260));
            wake();
        } else if (e.deltaY > 0 && isAtBottom()) {
            bottomTarget = Math.min(1, bottomTarget + Math.min(0.32, Math.abs(e.deltaY) / 260));
            wake();
        }

        clearTimeout(decayTimer);
        decayTimer = setTimeout(() => {
            topTarget = 0;
            bottomTarget = 0;
        }, 120);
    }, { passive: true });

    // Mobile touch drag overscroll
    window.addEventListener('touchstart', (e) => {
        if (!e.touches?.length) return;
        isTouching = true;
        touchStartY = e.touches[0].clientY;
        targetFocalX = e.touches[0].clientX;
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
        if (!isTouching || !e.touches?.length) return;
        const dy = e.touches[0].clientY - touchStartY;
        targetFocalX = e.touches[0].clientX;

        if (dy > 6 && isAtTop()) {
            topTarget = Math.min(1, dy / 180);
            wake();
        } else if (dy < -6 && isAtBottom()) {
            bottomTarget = Math.min(1, Math.abs(dy) / 180);
            wake();
        }
    }, { passive: true });

    const releaseTouch = () => {
        isTouching = false;
        topTarget = 0;
        bottomTarget = 0;
        wake();
    };
    window.addEventListener('touchend', releaseTouch, { passive: true });
    window.addEventListener('touchcancel', releaseTouch, { passive: true });
}