import { CONFIG, I18N, M3_SHAPES, ALLOWED_THEMES, ALLOWED_LANGS, getLogoSvg } from './config.js';
import {
    prefersReducedMotion, hapticTap, copyTextSafe, showToast, createRipple,
    attachRippleListeners, attachFluidMagnetic, animateSlideStagger,
    runInitialEntrance, spawnM3Particles, triggerColorChangeCascade
} from './motion.js';
import {
    loadPrefs, savePrefs, updateChromeThemeColor, executeThemeTransition,
    setTheme, generateCustomTheme, toggleDarkMode, shareThemeUrl, applyUrlThemeOverrides
} from './theme.js';
import {
    isCinemaOpen, getCinemaUrl, isSyncingYouTube, formatPublishedDate,
    syncLatestYouTubeVideo, openCinemaModal, closeCinemaModal,
    destroyActiveSpotlightPlayer, startSpotlightPlayer
} from './player.js';
import { getTimeGreeting, initSeasonalVibes, extractColorFromVideo } from './vibes.js';
import { initMorphCursor, toggleMorphCursor, isMorphCursorEnabled } from './cursor.js';
import { initStampMode } from './stamps.js';
import { initContextMenu } from './contextmenu.js';
import { initRubberBandScroll } from './rubberband.js';
import { initCursorTrail, toggleCursorTrail } from './trail.js';
import { initOverscrollGlow } from './overscroll.js';
import { initMobileGestures, toggleWavyPull, isWavyPullEnabled } from './gestures.js';
import { initBottomSheet, isBottomSheetOpen } from './bottomsheet.js';
import { initProximityBorderGlow } from './borderglow.js';
import { initGridShockwave } from './shockwave.js';
import { attachAvatarSupernova } from './supernova.js';
import { initMiniPlayer } from './miniplayer.js';

let currentLang = 'de';
let currentShapeIndex = 0;
let isAboutPageOpen = false;
let isFabExpanded = false;
let isQrOpen = false;
let pageTransitionTimeout = null;
let collapseFabFn = null;
let dockObserver = null;
let dockItems = [];
let stickyHeaderObserver = null;
let isStickyHeaderVisible = false;
let bgShapeTimer = null;

const getLang = () => currentLang;
const isAboutOpen = () => isAboutPageOpen;

function getShareablePageUrl() {
    try {
        if (window.location.origin && window.location.origin !== 'null') {
            return window.location.origin + window.location.pathname;
        }
    } catch {}
    return 'https://youtube.com/@ir_Fabi';
}

function highlightVideoThemeButton(active) {
    const vBtn = document.getElementById('video-theme-btn');
    const customWrap = document.getElementById('custom-picker-wrap');
    if (vBtn) {
        vBtn.classList.toggle('ring-2', active);
        vBtn.classList.toggle('ring-md-primary', active);
    }
    if (active && customWrap) {
        customWrap.classList.remove('ring-2', 'ring-md-primary');
        customWrap.classList.add('border-2', 'border-md-outline');
    }
}

async function applyVideoTheme(videoId, event = null) {
    const hex = await extractColorFromVideo(videoId || CONFIG.spotlight.videoId);
    if (!hex) return;

    const apply = () => {
        const picker = document.getElementById('custom-color-picker');
        if (picker) picker.value = hex;
        generateCustomTheme(hex, false);
        highlightVideoThemeButton(true);
        savePrefs({ theme: 'video', customColor: hex });
    };

    if (event) executeThemeTransition(apply, event);
    else apply();
}

function updateFabLabels() {
    const t = I18N[currentLang];
    const isDark = document.documentElement.classList.contains('dark');
    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

    setTxt('fab-title', t.customization);
    setTxt('label-theme', t.theme);
    setTxt('label-color', t.colorTheme);
    setTxt('theme-text', isDark ? t.lightMode : t.darkMode);
    setTxt('lang-text', currentLang.toUpperCase());
    setTxt('about-back-label', t.back);
    setTxt('share-theme-label', t.shareTheme);
    setTxt('qr-modal-title', t.qrTitle);
    setTxt('qr-copy-text', t.qrCopy);
    setTxt('qr-share-text', t.qrShare);
    setTxt('cinema-hint-text', t.spotlightCinemaHint);
    setTxt('cinema-copy-label', t.spotlightCopyLink);
    setTxt('cinema-yt-label', t.spotlightCta);

    const themeIcon = document.getElementById('theme-icon');
    if (themeIcon) themeIcon.className = isDark ? 'ph-bold ph-sun' : 'ph-bold ph-moon';

    const cursorBtn = document.getElementById('cursor-toggle');
    if (cursorBtn) {
        const on = isMorphCursorEnabled();
        cursorBtn.classList.toggle('bg-md-primaryContainer', on);
        cursorBtn.classList.toggle('text-md-onPrimaryContainer', on);
        cursorBtn.classList.toggle('bg-md-surfaceContainer', !on);
        cursorBtn.classList.toggle('text-md-onSurface', !on);
    }

    const waveBtn = document.getElementById('wave-toggle');
    if (waveBtn) {
        const on = isWavyPullEnabled();
        waveBtn.classList.toggle('bg-md-primaryContainer', on);
        waveBtn.classList.toggle('text-md-onPrimaryContainer', on);
        waveBtn.classList.toggle('bg-md-surfaceContainer', !on);
        waveBtn.classList.toggle('text-md-onSurface', !on);
    }
}

function toggleLanguage(forceLang) {
    const isForced = typeof forceLang === 'string' && ALLOWED_LANGS.includes(forceLang);
    currentLang = isForced ? forceLang : (currentLang === 'de' ? 'en' : 'de');
    document.documentElement.lang = currentLang;
    updateFabLabels();
    renderHeader();
    renderAboutPage();
    setupAboutAccordions();
    renderBentoLinks();
    if (!isForced) {
        hapticTap('light');
        savePrefs({ lang: currentLang });
    }
}

function morphBackgroundShapes() {
    const shapes = document.querySelectorAll('.bg-morph-shape');
    shapes.forEach((el) => {
        const nextShape = M3_SHAPES[Math.floor(Math.random() * M3_SHAPES.length)];
        el.style.borderRadius = nextShape;
    });
}

function initBackgroundShapes() {
    if (document.getElementById('bg-shapes-layer')) return;

    const layer = document.createElement('div');
    layer.id = 'bg-shapes-layer';
    layer.className = 'bg-shapes-layer';
    layer.setAttribute('aria-hidden', 'true');

    [1, 2, 3].forEach((n, idx) => {
        const orb = document.createElement('div');
        orb.className = `bg-morph-shape bg-morph-shape--${n}`;
        orb.style.borderRadius = M3_SHAPES[(idx * 5 + 2) % M3_SHAPES.length];
        layer.appendChild(orb);
    });

    document.body.prepend(layer);

    if (!prefersReducedMotion()) {
        if (bgShapeTimer) clearInterval(bgShapeTimer);
        bgShapeTimer = setInterval(morphBackgroundShapes, 6500);
    }
}

function morphProfileShape(event) {
    if (event) createRipple(event);
    hapticTap('medium');
    let next;
    do { next = Math.floor(Math.random() * M3_SHAPES.length); } while (next === currentShapeIndex);
    currentShapeIndex = next;
    const shapeEl = document.getElementById('profile-shape');
    if (!shapeEl) return;
    shapeEl.style.borderRadius = M3_SHAPES[currentShapeIndex];
    morphBackgroundShapes();
    if (!prefersReducedMotion()) {
        shapeEl.animate?.(
            [{ transform: 'scale(1)' }, { transform: 'scale(0.84) rotate(-6deg)' }, { transform: 'scale(1.08) rotate(3deg)' }, { transform: 'scale(1) rotate(0deg)' }],
            { duration: 480, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }
        );
    }
    const rect = shapeEl.getBoundingClientRect();
    spawnM3Particles(rect.left + rect.width / 2, rect.top + rect.height / 2, 10, 48);
}

async function shareProfile() {
    hapticTap('medium');
    const t = I18N[currentLang];
    const url = getShareablePageUrl();
    try {
        if (navigator.share) {
            await navigator.share({ title: 'ir_Fabi | Links', text: t.bio, url });
            showToast(t.sharedToast, 'ph-share-network');
            return;
        }
    } catch (e) {
        if (e?.name === 'AbortError') return;
    }
    copyTextSafe(url);
    showToast(t.copiedToast, 'ph-copy');
}

function openQrModal() {
    hapticTap('medium');
    const backdrop = document.getElementById('qr-modal-backdrop');
    const card = document.getElementById('qr-modal-card');
    const box = document.getElementById('qr-code-box');
    const img = document.getElementById('qr-code-img');
    const urlLabel = document.getElementById('qr-url-label');
    if (!backdrop || !card) return;

    const targetUrl = getShareablePageUrl();
    if (urlLabel) urlLabel.textContent = targetUrl;
    if (img) {
        img.src = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=12&data=${encodeURIComponent(targetUrl)}`;
        img.onerror = () => { img.src = 'https://placehold.co/240x240/ffffff/1c1b1f?text=QR+Code'; };
    }

    isQrOpen = true;
    backdrop.classList.remove('hidden');
    backdrop.classList.add('flex');
    requestAnimationFrame(() => {
        backdrop.classList.remove('opacity-0');
        card.classList.remove('scale-95', 'translate-y-8');
        card.classList.add('scale-100', 'translate-y-0');
        if (box && !prefersReducedMotion()) {
            box.animate?.([{ opacity: 0, transform: 'translateY(10px) scale(0.9)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }], { duration: 420, delay: 70, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)', fill: 'backwards' });
        }
    });
}

function closeQrModal() {
    if (!isQrOpen) return;
    isQrOpen = false;
    const backdrop = document.getElementById('qr-modal-backdrop');
    const card = document.getElementById('qr-modal-card');
    if (!backdrop || !card) return;
    backdrop.classList.add('opacity-0');
    card.classList.remove('scale-100', 'translate-y-0');
    card.classList.add('scale-95', 'translate-y-8');
    setTimeout(() => {
        backdrop.classList.add('hidden');
        backdrop.classList.remove('flex');
    }, 260);
}

function triggerWobbleWave(el) {
    if (!el) return;
    el.classList.remove('wobble-wave-active');
    void el.offsetWidth;
    el.classList.add('wobble-wave-active');
}

function renderAnnouncementPill() {
    const header = document.getElementById('profile-header');
    if (!header || !header.parentElement) return;

    let slot = document.getElementById('announcement-slot');
    if (!slot) {
        slot = document.createElement('div');
        slot.id = 'announcement-slot';
        header.parentElement.insertBefore(slot, header);
    }

    const ann = CONFIG.announcement;
    const expiryMs = ann?.expiresAt ? new Date(ann.expiresAt).getTime() : 0;
    const isExpired = !expiryMs || Number.isNaN(expiryMs) || Date.now() >= expiryMs;
    let isDismissed = false;
    try {
        isDismissed = localStorage.getItem(`ir_fabi_ann_${ann?.id || 'default'}`) === '1';
    } catch {}

    if (!ann?.enabled || isExpired || isDismissed) {
        slot.innerHTML = '';
        slot.className = 'hidden';
        return;
    }

    const badge = ann.badge?.[currentLang] || ann.badge?.de || 'INFO';
    const text = ann.text?.[currentLang] || ann.text?.de || '';
    const cta = ann.cta?.[currentLang] || ann.cta?.de || '';

    slot.className = 'mb-4 flex justify-center';
    slot.innerHTML = `
        <div class="announcement-pill w-full rounded-full px-3.5 py-2 flex items-center justify-between gap-3 shadow-m3-1">
            <div class="flex items-center gap-2.5 min-w-0">
                <span class="shrink-0 px-2 py-0.5 rounded-full bg-md-primary text-md-onPrimary text-[10px] font-bold uppercase tracking-wider">${badge}</span>
                <span class="text-xs sm:text-sm font-medium text-md-onSurface truncate">${text}</span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
                ${ann.url ? `
                    <a href="${ann.url}" target="_blank" rel="noopener" class="press-btn px-2.5 py-1 rounded-full bg-md-primary/15 hover:bg-md-primary hover:text-md-onPrimary text-md-primary text-[11px] font-bold flex items-center gap-1 transition-colors">
                        <span>${cta}</span>
                        <i class="ph-bold ph-arrow-up-right text-xs"></i>
                    </a>
                ` : ''}
                <button id="announcement-dismiss-btn" type="button" aria-label="Dismiss" class="press-btn w-6 h-6 rounded-full hover:bg-white/10 text-md-onSurfaceVariant flex items-center justify-center transition-colors">
                    <i class="ph-bold ph-x text-xs"></i>
                </button>
            </div>
        </div>
    `;

    document.getElementById('announcement-dismiss-btn')?.addEventListener('click', () => {
        hapticTap('light');
        try { localStorage.setItem(`ir_fabi_ann_${ann.id || 'default'}`, '1'); } catch {}
        slot.innerHTML = '';
        slot.className = 'hidden';
    });
}

function renderStickyHeaderPill() {
    let pill = document.getElementById('sticky-header-pill');
    if (!pill) {
        pill = document.createElement('nav');
        pill.id = 'sticky-header-pill';
        pill.className = 'sticky-header-pill';
        pill.setAttribute('aria-label', 'Quick navigation');
        document.body.appendChild(pill);
    }

    const t = I18N[currentLang];
    const isTwitchLive = CONFIG.twitch.isLive;

    pill.innerHTML = `
        <button id="sticky-top-btn" type="button" class="press-btn flex items-center gap-2 pl-0.5 pr-2 py-0.5 rounded-full hover:bg-white/10 transition-colors" title="Nach oben">
            <span class="relative w-7 h-7 rounded-full overflow-hidden ring-2 ${isTwitchLive ? 'ring-red-500' : 'ring-md-primary/60'} shrink-0">
                <img src="${CONFIG.profile.avatarUrl}" alt="${CONFIG.profile.name}" class="w-full h-full object-cover">
            </span>
            <span class="font-display text-sm tracking-wide text-md-onSurface hidden sm:inline">${CONFIG.profile.name}</span>
        </button>
        <div class="relative grid grid-cols-2 p-0.5 rounded-full bg-md-surfaceContainerHigh/80 border border-md-outlineVariant w-[164px]">
            <div class="absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-full bg-md-primary transition-transform duration-350 ease-bouncy" style="transform: translateX(${isAboutPageOpen ? '100%' : '0%'});"></div>
            <button id="sticky-links-btn" type="button" class="press-btn relative z-10 py-1 text-[11px] font-bold ${!isAboutPageOpen ? 'text-md-onPrimary' : 'text-md-onSurfaceVariant'} transition-colors">${t.linksTab}</button>
            <button id="sticky-about-btn" type="button" class="press-btn relative z-10 py-1 text-[11px] font-bold ${isAboutPageOpen ? 'text-md-onPrimary' : 'text-md-onSurfaceVariant'} transition-colors">${t.aboutTab}</button>
        </div>
    `;

    pill.classList.toggle('is-visible', isStickyHeaderVisible);

    document.getElementById('sticky-top-btn')?.addEventListener('click', () => {
        hapticTap('light');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    document.getElementById('sticky-links-btn')?.addEventListener('click', () => setPage('links'));
    document.getElementById('sticky-about-btn')?.addEventListener('click', () => setPage('about'));
}

function setupStickyHeaderObserver() {
    const header = document.getElementById('profile-header');
    if (!header || !('IntersectionObserver' in window)) return;

    stickyHeaderObserver?.disconnect();
    stickyHeaderObserver = new IntersectionObserver(
        ([entry]) => {
            isStickyHeaderVisible = !entry.isIntersecting;
            const pill = document.getElementById('sticky-header-pill');
            pill?.classList.toggle('is-visible', isStickyHeaderVisible);
        },
        { threshold: 0.05 }
    );
    stickyHeaderObserver.observe(header);
}

function renderHeader() {
    const headerContainer = document.getElementById('profile-header');
    if (!headerContainer) return;
    const ytUrl = CONFIG.socials[0].url;
    const isTwitchLive = CONFIG.twitch.isLive;
    const t = I18N[currentLang];

    const wobblyNameHtml = CONFIG.profile.name
        .split('')
        .map((ch, idx) => `<span class="wobble-char" style="--char-index:${idx}">${ch}</span>`)
        .join('');

    headerContainer.innerHTML = `
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div class="flex flex-col sm:flex-row items-center sm:items-center gap-5 text-center sm:text-left">
                <div class="relative group cursor-pointer shrink-0 touch-manipulation">
                    <div id="profile-shape" class="avatar-breath ripple-surface w-20 h-20 sm:w-24 sm:h-24 bg-md-primaryContainer text-md-onPrimaryContainer flex items-center justify-center overflow-hidden shadow-m3-1 ring-4 ${isTwitchLive ? 'ring-red-500' : 'ring-md-primaryContainer'} transition-all duration-500 ease-bouncy group-hover:scale-108 relative z-10" style="border-radius: ${M3_SHAPES[currentShapeIndex]};">
                        <img id="profile-avatar-img" src="${CONFIG.profile.avatarUrl}" alt="${CONFIG.profile.name}" class="w-full h-full object-cover pointer-events-none">
                        <i class="ph-fill ph-user text-4xl absolute -z-10 pointer-events-none"></i>
                    </div>
                </div>
                <div class="flex flex-col gap-1">
                    <span class="text-xs sm:text-sm font-medium text-md-primary tracking-wide">${getTimeGreeting(currentLang)}</span>
                    <a id="profile-title-link" href="${ytUrl}" target="_blank" rel="noopener" class="w-max mx-auto sm:mx-0 hover:text-md-primary transition-colors touch-manipulation">
                        <h1 id="profile-title-heading" class="text-4xl sm:text-5xl font-display font-normal tracking-wide text-md-onSurface leading-none hover:text-md-primary transition-colors">${wobblyNameHtml}</h1>
                    </a>
                    <p class="text-md-onSurfaceVariant text-sm sm:text-[15px] mt-1.5 max-w-[480px] leading-relaxed">${t.bio}</p>
                </div>
            </div>

            <div class="flex flex-wrap sm:flex-nowrap items-center justify-center md:justify-end gap-2.5 shrink-0">
                <div class="relative grid grid-cols-2 p-1 rounded-full bg-md-surfaceContainerHigh border border-md-outlineVariant w-[216px]">
                    <div id="seg-pill-indicator" class="absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-md-primary transition-transform duration-400 ease-bouncy" style="transform: translateX(${isAboutPageOpen ? '100%' : '0%'});"></div>
                    <button id="nav-links-btn" type="button" class="press-btn relative z-10 py-2 text-xs font-bold ${!isAboutPageOpen ? 'text-md-onPrimary' : 'text-md-onSurfaceVariant'} transition-colors">${t.linksTab}</button>
                    <button id="nav-about-btn" type="button" class="press-btn relative z-10 py-2 text-xs font-bold ${isAboutPageOpen ? 'text-md-onPrimary' : 'text-md-onSurfaceVariant'} transition-colors">${t.aboutTab}</button>
                </div>
                <div class="flex items-center gap-1.5">
                    <button id="hdr-share-btn" type="button" title="${t.share}" class="hdr-icon-btn press-btn w-10 h-10 rounded-full flex items-center justify-center bg-md-surfaceContainerHigh border border-md-outlineVariant text-md-onSurfaceVariant hover:text-md-onPrimaryContainer hover:bg-md-primaryContainer transition-colors" aria-label="${t.share}">
                        <i class="magnetic-inner ph-bold ph-share-network text-base"></i>
                    </button>
                    <button id="hdr-qr-btn" type="button" title="${t.qrTitle}" class="hdr-icon-btn press-btn w-10 h-10 rounded-full flex items-center justify-center bg-md-surfaceContainerHigh border border-md-outlineVariant text-md-onSurfaceVariant hover:text-md-onPrimaryContainer hover:bg-md-primaryContainer transition-colors" aria-label="${t.qrTitle}">
                        <i class="magnetic-inner ph-bold ph-qr-code text-base"></i>
                    </button>
                </div>
            </div>
        </div>
    `;

    document.getElementById('profile-avatar-img')?.addEventListener('error', (e) => { e.target.style.display = 'none'; });

    const shapeEl = document.getElementById('profile-shape');
    if (shapeEl) {
        shapeEl.addEventListener('click', morphProfileShape);
        attachAvatarSupernova(shapeEl, {
            onSupernova: () => morphProfileShape()
        });
    }

    const titleLink = document.getElementById('profile-title-link');
    const titleHeading = document.getElementById('profile-title-heading');
    if (titleLink && titleHeading) {
        titleLink.addEventListener('mouseenter', () => triggerWobbleWave(titleHeading));
        titleLink.addEventListener('touchstart', () => triggerWobbleWave(titleHeading), { passive: true });
        titleLink.addEventListener('click', () => triggerWobbleWave(titleHeading));
    }

    const shareBtn = document.getElementById('hdr-share-btn');
    if (shareBtn) { shareBtn.addEventListener('click', shareProfile); attachFluidMagnetic(shareBtn, 3); }

    const qrBtn = document.getElementById('hdr-qr-btn');
    if (qrBtn) { qrBtn.addEventListener('click', openQrModal); attachFluidMagnetic(qrBtn, 3); }

    document.getElementById('nav-links-btn')?.addEventListener('click', () => setPage('links'));
    document.getElementById('nav-about-btn')?.addEventListener('click', () => setPage('about'));

    renderAnnouncementPill();
    renderStickyHeaderPill();
}

function setPage(targetPage) {
    const wantAbout = targetPage === 'about';
    if (wantAbout === isAboutPageOpen) return;
    if (wantAbout) destroyActiveSpotlightPlayer();

    hapticTap('medium');
    const linksContainer = document.getElementById('links-container');
    const aboutContainer = document.getElementById('about-container');
    if (!linksContainer || !aboutContainer) return;

    if (pageTransitionTimeout) clearTimeout(pageTransitionTimeout);
    isAboutPageOpen = wantAbout;
    renderHeader();
    renderBottomPill();

    const outgoing = wantAbout ? linksContainer : aboutContainer;
    const incoming = wantAbout ? aboutContainer : linksContainer;

    outgoing.style.willChange = 'opacity, transform';
    outgoing.style.transition = 'opacity 160ms ease-out, transform 180ms cubic-bezier(0.2, 0, 0, 1)';
    outgoing.style.opacity = '0';
    outgoing.style.transform = wantAbout ? 'translateX(-28px)' : 'translateX(28px)';

    pageTransitionTimeout = setTimeout(() => {
        outgoing.classList.add('hidden');
        outgoing.classList.remove(wantAbout ? 'grid' : 'flex');
        outgoing.style.cssText = '';

        incoming.classList.remove('hidden');
        incoming.classList.add(wantAbout ? 'flex' : 'grid');
        incoming.style.willChange = 'opacity, transform';
        incoming.style.opacity = '0';
        incoming.style.transform = wantAbout ? 'translateX(28px)' : 'translateX(-28px)';

        requestAnimationFrame(() => requestAnimationFrame(() => {
            incoming.style.transition = 'opacity 280ms ease-out, transform 420ms cubic-bezier(0.34, 1.38, 0.64, 1)';
            incoming.style.opacity = '1';
            incoming.style.transform = 'translateX(0)';

            if (wantAbout) {
                animateSlideStagger(document.querySelectorAll('#about-dynamic-content > *'), { baseDelay: 40, step: 50, duration: 460, x: 18, y: 0 });
            } else {
                animateSlideStagger(document.querySelectorAll('#links-container .bento-cascade'), { baseDelay: 30, step: 55, duration: 480, x: -18, y: 0 });
                renderBottomPill();
            }

            pageTransitionTimeout = setTimeout(() => {
                incoming.style.willChange = '';
                incoming.style.transition = '';
                pageTransitionTimeout = null;
            }, 440);
        }));
    }, 160);
}

function renderAboutPage() {
    const container = document.getElementById('about-dynamic-content');
    if (!container) return;
    const data = I18N[currentLang].about;

    container.innerHTML = `
        <h2 class="text-3xl lg:text-4xl font-display font-normal tracking-wide text-md-onSurface">${data.title}</h2>
        <div class="text-md-onSurfaceVariant text-base lg:text-[17px] leading-relaxed flex flex-col gap-4 mt-1">
            ${data.description.map((p) => `<p>${p}</p>`).join('')}
        </div>
        <div class="m3-tile w-full rounded-[20px] overflow-hidden mt-2 mb-2">
            <div class="accordion-header group ripple-surface flex items-center justify-between p-4 lg:p-5 cursor-pointer hover:bg-md-surfaceContainerHighest transition-colors select-none">
                <span class="text-lg font-display font-normal tracking-wide text-md-primary">${data.deeper.title}</span>
                <div class="w-8 h-8 flex items-center justify-center rounded-full bg-md-surfaceContainer text-md-onSurfaceVariant group-hover:bg-md-primaryContainer group-hover:text-md-onPrimaryContainer transition-colors">
                    <i class="accordion-icon ph-bold ph-caret-down text-lg transition-transform duration-300 ease-bouncy"></i>
                </div>
            </div>
            <div class="expand-wrapper">
                <div class="expand-inner px-4 lg:px-5 pt-1 pb-4 lg:pb-5 text-base text-md-onSurfaceVariant">
                    ${data.deeper.content.map((p) => `<p>${p}</p>`).join('')}
                </div>
            </div>
        </div>
    `;
}

function setupAboutAccordions() {
    document.querySelectorAll('#about-dynamic-content .accordion-header').forEach((header) => {
        const wrapper = header.nextElementSibling;
        const icon = header.querySelector('.accordion-icon');
        if (!wrapper) return;
        header.addEventListener('click', (e) => {
            hapticTap('medium');
            createRipple(e);
            const isOpen = wrapper.classList.contains('expanded');
            const inner = wrapper.querySelector('.expand-inner');
            if (!inner) return;
            if (isOpen) {
                wrapper.style.height = `${wrapper.scrollHeight}px`;
                void wrapper.offsetHeight;
                wrapper.style.height = '0px';
                wrapper.classList.remove('expanded');
                if (icon) icon.style.transform = 'rotate(0deg)';
            } else {
                wrapper.classList.add('expanded');
                wrapper.style.height = `${inner.scrollHeight}px`;
                if (icon) icon.style.transform = 'rotate(180deg)';
                setTimeout(() => { if (wrapper.classList.contains('expanded')) wrapper.style.height = 'auto'; }, 420);
            }
        });
    });
}

function setupMobileDock() {
    const pill = document.getElementById('bottom-pill');
    if (!pill) return;

    dockObserver?.disconnect();
    dockObserver = null;
    pill.innerHTML = '';
    dockItems = [];

    const targets = document.querySelectorAll('#links-container [data-dock-id]');
    if (!targets.length) return;

    targets.forEach((el) => {
        const id = el.getAttribute('data-dock-id');
        const label = el.getAttribute('data-dock-label') || id;
        dockItems.push({ id, element: el, isVisible: true });

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = `dock-btn-${id}`;
        btn.title = label;
        btn.setAttribute('aria-label', label);
        btn.className = 'dock-icon-btn overflow-hidden min-w-0 p-0 flex items-center justify-center shrink-0 rounded-full bg-md-secondaryContainer hover:bg-md-primaryContainer w-0 h-10 opacity-0 scale-50 mx-0 pointer-events-none touch-manipulation';
        btn.innerHTML = `<div class="w-5 h-5 shrink-0 flex items-center justify-center">${getLogoSvg(id, 'w-5 h-5')}</div>`;

        btn.addEventListener('click', () => {
            hapticTap('medium');
            if (isAboutPageOpen) setPage('links');
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.classList.add('ring-2', 'ring-md-primary');
            if (!prefersReducedMotion()) {
                el.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.035)' }, { transform: 'scale(0.99)' }, { transform: 'scale(1)' }], { duration: 480, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });
            }
            setTimeout(() => el.classList.remove('ring-2', 'ring-md-primary'), 800);
        });

        pill.appendChild(btn);
    });

    if ('IntersectionObserver' in window) {
        dockObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                const found = dockItems.find((x) => x.id === entry.target.getAttribute('data-dock-id'));
                if (found) found.isVisible = entry.isIntersecting;
            });
            renderBottomPill();
        }, { threshold: 0.12 });
        dockItems.forEach((item) => dockObserver.observe(item.element));
    }
}

function renderBottomPill() {
    const pill = document.getElementById('bottom-pill');
    if (!pill) return;
    let hiddenCount = 0;

    dockItems.forEach((item) => {
        const btn = document.getElementById(`dock-btn-${item.id}`);
        if (!btn) return;
        if (!item.isVisible) {
            hiddenCount++;
            btn.style.width = '40px';
            btn.style.margin = '0 3px';
            btn.style.opacity = '1';
            btn.style.transform = 'scale(1)';
            btn.style.pointerEvents = 'auto';
        } else {
            btn.style.width = '0px';
            btn.style.margin = '0px';
            btn.style.opacity = '0';
            btn.style.transform = 'scale(0.45)';
            btn.style.pointerEvents = 'none';
        }
    });

    const show = hiddenCount > 0 && !isAboutPageOpen;
    pill.classList.toggle('translate-y-0', show);
    pill.classList.toggle('opacity-100', show);
    pill.classList.toggle('scale-100', show);
    pill.classList.toggle('translate-y-24', !show);
    pill.classList.toggle('opacity-0', !show);
    pill.classList.toggle('scale-90', !show);
}

function renderBentoLinks() {
    destroyActiveSpotlightPlayer();
    const container = document.getElementById('links-container');
    if (!container) return;

    const t = I18N[currentLang];
    const spot = CONFIG.spotlight;
    const tw = CONFIG.twitch;
    const dc = CONFIG.discord;
    const isLive = Boolean(tw.isLive);
    const thumbUrl = `https://i.ytimg.com/vi/${spot.videoId}/maxresdefault.jpg`;
    const fallbackThumbUrl = `https://i.ytimg.com/vi/${spot.videoId}/hqdefault.jpg`;
    const headline = spot.videoTitle || t.spotlightHeadline;
    const pubDateText = formatPublishedDate(spot.publishedAt, currentLang);
    const syncing = isSyncingYouTube();

    const spotlightCardHtml = `
        <article id="spotlight-card" data-slide-dir="${isLive ? 'right' : 'left'}" data-dock-id="spotlight" data-dock-label="Spotlight" data-sheet-title="${headline}" data-sheet-url="${spot.url}" class="${isLive ? '' : 'lg:col-span-7'} m3-card m3-card-interactive bento-cascade ${syncing ? 'is-syncing' : ''} rounded-[28px] p-5 sm:p-6 shadow-m3-1 flex flex-col gap-4 relative overflow-hidden">
            <div id="spotlight-sync-bar" class="absolute top-0 left-0 right-0 h-[3px] overflow-hidden transition-opacity duration-300 ${syncing ? 'opacity-100' : 'opacity-0'}">
                <div class="m3-sync-bar w-1/2 h-full bg-md-primary rounded-full"></div>
            </div>

            <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] font-bold uppercase tracking-widest text-md-onSurfaceVariant flex items-center gap-2">
                    <span class="w-2 h-2 rounded-full bg-md-primary ${syncing ? 'animate-ping' : ''}"></span>
                    <span id="spotlight-kicker-text">${syncing ? t.spotlightSyncing : t.spotlightKicker}</span>
                </span>
                <div class="flex items-center gap-1.5">
                    <span id="spotlight-pub-date" class="${pubDateText ? '' : 'hidden'} text-[10px] font-medium text-md-onSurfaceVariant bg-md-surfaceContainerHigh px-2.5 py-1 rounded-full">${pubDateText}</span>
                    <span class="text-[10px] font-bold uppercase tracking-wider bg-md-primaryContainer text-md-onPrimaryContainer px-2.5 py-1 rounded-full">${t.spotlightBadge}</span>
                </div>
            </div>

            <div id="spotlight-stage-slot" class="relative w-full aspect-video rounded-2xl bg-md-surfaceContainerHigh/60">
                <div class="video-stage relative w-full aspect-video rounded-2xl overflow-hidden bg-black border border-md-outlineVariant select-none group/video">
                    <div class="yt-player-mount absolute inset-0 w-full h-full pointer-events-none"></div>
                    <div class="spotlight-thumb-skeleton m3-skeleton absolute inset-0 z-[7] rounded-2xl"></div>
                    <img src="${thumbUrl}" onload="if(this.naturalWidth<=120){this.src='${fallbackThumbUrl}';}" onerror="this.onerror=null;this.src='${fallbackThumbUrl}';" alt="${headline}" class="video-thumb-img absolute inset-0 w-full h-full object-cover transition-all duration-700 ease-bouncy group-hover/video:scale-[1.04] pointer-events-none z-[2]">

                    <button type="button" class="video-cover-play group absolute inset-0 z-[6] flex items-center justify-center bg-black/25 hover:bg-black/35 transition-colors cursor-pointer" aria-label="${t.spotlightPlay}">
                        <span class="play-ring-pulse relative ${isLive ? 'w-12 h-12' : 'w-16 h-16'} rounded-full bg-md-primary text-md-onPrimary shadow-m3-3 flex items-center justify-center transition-all duration-350 ease-extraBouncy group-hover:scale-115 group-active:scale-90">
                            <i class="ph-fill ph-play ${isLive ? 'text-xl' : 'text-2xl'} ml-0.5"></i>
                        </span>
                    </button>

                    <button type="button" class="video-tap-layer hidden absolute inset-0 z-[5] w-full h-full bg-transparent cursor-pointer focus:outline-none" aria-label="${t.spotlightPlay}"></button>
                    <div class="video-center-feedback absolute inset-0 z-[8] flex items-center justify-center pointer-events-none"></div>

                    <div class="video-top-hud hidden absolute top-0 left-0 right-0 z-[10] flex items-center justify-between gap-2 p-2.5 bg-gradient-to-b from-black/75 to-transparent pointer-events-none">
                        <span class="video-status-badge flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-black/75 text-white">
                            <span class="video-status-dot w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                            <span class="video-status-text">${t.spotlightPlayingBadge}</span>
                        </span>
                    </div>

                    <div class="video-hud hidden absolute bottom-0 left-0 right-0 z-[12] px-3 pt-6 pb-2.5 bg-gradient-to-t from-black/85 via-black/55 to-transparent flex flex-col gap-1.5">
                        <div class="relative w-full h-4 flex items-center">
                            <div class="w-full h-1 rounded-full bg-white/25 overflow-hidden relative">
                                <div class="vp-buffer-fill absolute inset-y-0 left-0 bg-white/35 rounded-full transition-all duration-300" style="width: 0%;"></div>
                                <div class="vp-progress-fill absolute inset-y-0 left-0 bg-md-primary rounded-full" style="width: 0%;"></div>
                            </div>
                            <input type="range" min="0" max="100" step="0.1" value="0" aria-label="Seek" class="video-scrubber absolute inset-0 w-full m-0">
                        </div>
                        <div class="flex items-center justify-between gap-1.5 text-white">
                            <div class="flex items-center gap-1">
                                <button type="button" class="vp-play-btn press-btn w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors" title="${t.spotlightPause}"><i class="vp-play-icon ph-fill ph-pause text-sm"></i></button>
                                <button type="button" class="vp-mute-btn press-btn w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors" title="${t.spotlightMute}"><i class="vp-mute-icon ph-bold ph-speaker-high text-sm"></i></button>
                                <span class="vp-time-label text-[10px] font-medium tabular-nums text-white/90 ml-1">0:00 / 0:00</span>
                            </div>
                            <div class="flex items-center gap-1">
                                <button type="button" class="vp-cinema-btn press-btn w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors" title="${t.spotlightCinema}"><i class="ph-bold ph-arrows-out text-sm"></i></button>
                                <a href="${spot.url}" target="_blank" rel="noopener" class="vp-yt-btn press-btn w-7 h-7 rounded-full bg-white/15 hover:bg-red-500 flex items-center justify-center transition-colors" title="${t.spotlightOpenHint}"><i class="ph-bold ph-arrow-up-right text-sm"></i></a>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="flex flex-col ${isLive ? '' : 'sm:flex-row sm:items-end'} justify-between gap-3 pt-0.5">
                <div class="flex flex-col gap-1 min-w-0">
                    <h2 class="spotlight-headline text-md-onSurface font-bold ${isLive ? 'text-sm sm:text-base' : 'text-base sm:text-lg'} leading-snug line-clamp-2">${headline}</h2>
                    <div class="spotlight-title-skeleton flex-col gap-1.5 py-1">
                        <div class="m3-skeleton h-4 w-4/5 rounded-full"></div>
                        <div class="m3-skeleton h-3.5 w-1/2 rounded-full"></div>
                    </div>
                    ${isLive ? '' : `<p class="text-xs sm:text-sm text-md-onSurfaceVariant">${t.spotlightDesc}</p>`}
                </div>
                <div class="flex items-center gap-2 shrink-0">
                    <button type="button" id="spotlight-theater-btn" class="fluid-cta m3-morph-pill px-3.5 py-2 bg-md-secondaryContainer text-md-onSecondaryContainer hover:opacity-90 text-xs font-bold flex items-center gap-1.5">
                        <i class="magnetic-inner ph-bold ph-arrows-out text-sm"></i>
                        <span>${t.spotlightCinema}</span>
                    </button>
                    <a href="${spot.url}" target="_blank" rel="noopener" class="spotlight-cta-link fluid-cta m3-morph-pill px-4 py-2 bg-md-primary text-md-onPrimary hover:opacity-90 text-xs font-bold flex items-center gap-1.5">
                        <i class="magnetic-inner ph-bold ph-youtube-logo text-sm"></i>
                        <span>YouTube</span>
                    </a>
                </div>
            </div>
        </article>
    `;

    const twitchPreviewUrl = `https://static-cdn.jtvnw.net/previews-ttv/live_user_${encodeURIComponent(tw.handle.toLowerCase())}-640x360.jpg?t=${Math.floor(Date.now() / 60000)}`;

    const twitchHeroHtml = `
        <article data-slide-dir="left" data-dock-id="twitch" data-dock-label="Twitch" data-sheet-title="Twitch" data-sheet-url="${tw.url}" data-sheet-handle="@${tw.handle}" class="lg:col-span-7 m3-card m3-card-interactive twitch-live-hero bento-cascade rounded-[28px] p-5 sm:p-6 shadow-m3-1 flex flex-col justify-between gap-4 relative overflow-hidden">
            <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] font-bold uppercase tracking-widest text-red-400 flex items-center gap-2">
                    <span class="w-2 h-2 rounded-full bg-red-500 animate-ping"></span>
                    <span>${t.twitchKicker}</span>
                </span>
                <div class="flex items-center gap-1.5">
                    ${tw.uptime ? `<span class="text-[10px] font-medium text-md-onSurfaceVariant bg-md-surfaceContainerHigh px-2.5 py-1 rounded-full">${tw.uptime}</span>` : ''}
                    <span class="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider bg-red-500/20 text-red-400 px-2.5 py-1 rounded-full border border-red-500/40">
                        <span class="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"></span>${t.nowStreaming}
                    </span>
                </div>
            </div>

            <a href="${tw.url}" target="_blank" rel="noopener" class="group/live relative w-full aspect-video rounded-2xl overflow-hidden bg-gradient-to-br from-purple-950/80 via-md-surfaceContainerHigh to-red-950/60 border border-red-500/25 flex items-center justify-center">
                <img src="${twitchPreviewUrl}" alt="${tw.streamTitle || 'Live on Twitch'}" onerror="this.style.display='none';" class="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-bouncy group-hover/live:scale-[1.04]">
                <div class="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent"></div>
                <span class="relative z-10 w-16 h-16 rounded-full bg-red-500 text-white shadow-m3-3 flex items-center justify-center transition-transform duration-350 ease-extraBouncy group-hover/live:scale-115">
                    <i class="ph-fill ph-play text-2xl ml-0.5"></i>
                </span>
                <div class="absolute bottom-3 left-3 right-3 z-10 flex items-center justify-between gap-2">
                    <span class="px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-md text-white text-[11px] font-bold flex items-center gap-1.5">
                        <i class="ph-fill ph-game-controller text-md-primary"></i>
                        <span class="truncate">${tw.streamGame || 'Just Chatting'}</span>
                    </span>
                    <span class="px-2.5 py-1 rounded-full bg-red-500 text-white text-[10px] font-bold uppercase tracking-wider">LIVE</span>
                </div>
            </a>

            <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-0.5">
                <div class="flex items-start gap-3 min-w-0">
                    <div class="card-badge-icon w-11 h-11 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-center shrink-0">${getLogoSvg('twitch', 'w-5 h-5')}</div>
                    <div class="flex flex-col gap-0.5 min-w-0">
                        <h2 class="text-md-onSurface font-bold text-base sm:text-lg leading-snug line-clamp-2">${tw.streamTitle || 'Live on Twitch!'}</h2>
                        <span class="text-xs text-md-onSurfaceVariant">twitch.tv/${tw.handle}</span>
                    </div>
                </div>
                <a href="${tw.url}" target="_blank" rel="noopener" class="fluid-cta m3-morph-pill w-full sm:w-max shrink-0 px-5 py-2.5 bg-red-500 text-white hover:opacity-90 text-xs sm:text-sm font-bold flex items-center justify-center gap-2">
                    <span class="slide-arrow-wrap">
                        <i class="slide-arrow-primary ph-bold ph-video-camera text-base"></i>
                        <i class="slide-arrow-secondary ph-bold ph-arrow-up-right text-base"></i>
                    </span>
                    <span>${t.watchLive}</span>
                </a>
            </div>
        </article>
    `;

    const twitchCompactHtml = `
        <article data-slide-dir="right" data-dock-id="twitch" data-dock-label="Twitch" data-sheet-title="Twitch" data-sheet-url="${tw.url}" data-sheet-handle="@${tw.handle}" class="m3-card m3-card-interactive bento-cascade rounded-[28px] p-5 sm:p-6 shadow-m3-1 flex-1 flex flex-col justify-between gap-4">
            <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] font-bold uppercase tracking-widest text-md-onSurfaceVariant">${t.twitchKicker}</span>
                <span class="text-[10px] font-bold uppercase tracking-wider bg-md-surfaceContainerHigh text-md-onSurfaceVariant px-2.5 py-1 rounded-full">${t.twitchOfflineBadge}</span>
            </div>
            <div class="flex items-start gap-3.5">
                <div class="card-badge-icon w-12 h-12 rounded-2xl bg-md-secondaryContainer flex items-center justify-center shrink-0">${getLogoSvg('twitch', 'w-6 h-6')}</div>
                <div class="flex flex-col gap-1 min-w-0">
                    <h2 class="font-display text-2xl tracking-wide text-md-onSurface leading-none">ir_fabi</h2>
                    <p class="text-xs sm:text-sm text-md-onSurfaceVariant leading-relaxed mt-1">${t.twitchOfflineDesc}</p>
                </div>
            </div>
            <div class="flex items-center gap-2 pt-1">
                <a href="${tw.url}" target="_blank" rel="noopener" class="fluid-cta m3-morph-pill w-full sm:w-max px-5 py-2.5 bg-md-primary text-md-onPrimary hover:opacity-90 text-xs sm:text-sm font-bold flex items-center justify-center gap-2">
                    <span class="slide-arrow-wrap">
                        <i class="slide-arrow-primary ph-bold ph-arrow-up-right text-base"></i>
                        <i class="slide-arrow-secondary ph-bold ph-arrow-up-right text-base"></i>
                    </span>
                    <span>${t.twitchCta}</span>
                </a>
            </div>
        </article>
    `;

    const discordCardHtml = `
        <article data-slide-dir="right" data-dock-id="discord" data-dock-label="Discord" data-sheet-title="${dc.name}" data-sheet-url="${dc.url}" data-sheet-handle="Discord" class="m3-card m3-card-interactive bento-cascade rounded-[28px] p-5 sm:p-6 shadow-m3-1 flex-1 flex flex-col justify-between gap-4">
            <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] font-bold uppercase tracking-widest text-md-onSurfaceVariant">${t.discordKicker}</span>
                <span class="text-[10px] font-bold uppercase tracking-wider bg-md-secondaryContainer text-md-onSecondaryContainer px-2.5 py-1 rounded-full">DISCORD</span>
            </div>
            <div class="flex items-start gap-3.5">
                <div class="card-badge-icon w-12 h-12 rounded-2xl bg-md-secondaryContainer flex items-center justify-center shrink-0">${getLogoSvg('discord', 'w-6 h-6')}</div>
                <div class="flex flex-col gap-1 min-w-0">
                    <h2 class="font-display text-2xl tracking-wide text-md-onSurface leading-none">${dc.name}</h2>
                    <p class="text-xs sm:text-sm text-md-onSurfaceVariant leading-relaxed mt-1">${t.discordDesc}</p>
                </div>
            </div>
            <div class="flex items-center gap-2 pt-1">
                <a href="${dc.url}" target="_blank" rel="noopener" class="fluid-cta m3-morph-pill w-full sm:w-max px-5 py-2.5 bg-md-primaryContainer text-md-onPrimaryContainer hover:opacity-90 text-xs sm:text-sm font-bold flex items-center justify-center gap-2">
                    <span class="slide-arrow-wrap">
                        <i class="slide-arrow-primary ph-bold ph-chats-circle text-base"></i>
                        <i class="slide-arrow-secondary ph-bold ph-arrow-up-right text-base"></i>
                    </span>
                    <span>${t.discordCta}</span>
                </a>
            </div>
        </article>
    `;

    const topRowHtml = isLive
        ? `
            ${twitchHeroHtml}
            <div class="lg:col-span-5 flex flex-col gap-4 lg:gap-5">
                ${spotlightCardHtml}
                ${discordCardHtml}
            </div>
        `
        : `
            ${spotlightCardHtml}
            <div class="lg:col-span-5 flex flex-col gap-4 lg:gap-5">
                ${twitchCompactHtml}
                ${discordCardHtml}
            </div>
        `;

    container.innerHTML = `
        ${topRowHtml}
        <section data-slide-dir="up" class="lg:col-span-12 m3-card bento-cascade rounded-[28px] p-5 sm:p-6 lg:p-7 shadow-m3-1 flex flex-col gap-4">
            <div class="flex flex-col gap-1">
                <span class="text-[11px] font-bold uppercase tracking-widest text-md-onSurfaceVariant">${t.socialsKicker}</span>
                <h2 class="font-display text-2xl sm:text-3xl tracking-wide text-md-onSurface leading-tight">${t.socialsTitle}</h2>
                <p class="text-xs sm:text-sm text-md-onSurfaceVariant">${t.socialsSub}</p>
            </div>
            <div class="socials-focus-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                ${CONFIG.socials.map((s) => `
                    <div data-dock-id="${s.id}" data-dock-label="${s.name}" data-sheet-title="${s.name}" data-sheet-url="${s.url}" data-sheet-handle="${s.subtitle}" class="bento-tile group ripple-surface m3-tile relative rounded-[20px] p-3 sm:p-3.5 flex items-center gap-2.5 hover:bg-md-surfaceContainerHighest touch-manipulation select-none">
                        <a href="${s.url}" target="_blank" rel="noopener" aria-label="${s.name}" class="absolute inset-0 z-10 rounded-[inherit]"></a>
                        <div class="magnetic-inner pointer-events-none w-10 h-10 rounded-[14px] bg-md-secondaryContainer text-md-onSecondaryContainer group-hover:bg-md-primaryContainer group-hover:text-md-onPrimaryContainer flex items-center justify-center shrink-0 transition-all duration-350 ease-extraBouncy group-hover:scale-110 group-hover:rotate-[-4deg] group-hover:rounded-[18px]">
                            ${getLogoSvg(s.id, 'w-5 h-5')}
                        </div>
                        <div class="tile-text-slide pointer-events-none flex flex-col min-w-0 flex-1 overflow-hidden">
                            <span class="font-display text-[15px] sm:text-base tracking-wide leading-tight text-md-onSurface group-hover:text-md-primary transition-colors whitespace-nowrap">${s.name}</span>
                            <span class="text-xs text-md-onSurfaceVariant leading-tight mt-0.5 truncate">${s.subtitle}</span>
                        </div>
                        <div class="flex items-center shrink-0 relative z-20">
                            <button type="button" data-copy-handle="${s.subtitle}" title="${currentLang === 'de' ? 'Handle kopieren' : 'Copy handle'}" aria-label="${s.subtitle}" class="copy-handle-btn press-btn h-7 rounded-full bg-md-surfaceContainer text-md-onSurfaceVariant hover:bg-md-primary hover:text-md-onPrimary flex items-center justify-center shrink-0">
                                <i class="ph-bold ph-copy text-xs"></i>
                            </button>
                            <div class="pointer-events-none w-7 h-7 rounded-full bg-md-surfaceContainer text-md-onSurfaceVariant group-hover:bg-md-primaryContainer group-hover:text-md-onPrimaryContainer flex items-center justify-center shrink-0 transition-colors">
                                <span class="slide-arrow-wrap">
                                    <i class="slide-arrow-primary ph-bold ph-arrow-up-right text-xs"></i>
                                    <i class="slide-arrow-secondary ph-bold ph-arrow-up-right text-xs"></i>
                                </span>
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>
        </section>
    `;

    container.querySelectorAll('.bento-tile').forEach((tile) => {
        attachRippleListeners(tile);
        attachFluidMagnetic(tile, 4.5);
    });
    container.querySelectorAll('.fluid-cta').forEach((cta) => attachFluidMagnetic(cta, 3.5));

    container.querySelectorAll('.copy-handle-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const handle = btn.getAttribute('data-copy-handle');
            if (!handle) return;

            copyTextSafe(handle);
            hapticTap('medium');
            showToast(
                currentLang === 'de' ? `${handle} kopiert!` : `Copied ${handle}!`,
                'ph-copy'
            );

            const icon = btn.querySelector('i');
            btn.classList.add('is-copied', 'bg-md-primary', 'text-md-onPrimary');
            if (icon) icon.className = 'ph-bold ph-check text-xs';

            setTimeout(() => {
                btn.classList.remove('is-copied', 'bg-md-primary', 'text-md-onPrimary');
                if (icon) icon.className = 'ph-bold ph-copy text-xs';
            }, 1400);
        });
    });

    const spotlightCard = document.getElementById('spotlight-card');
    spotlightCard?.querySelector('.video-cover-play')?.addEventListener('click', () => {
        hapticTap('medium');
        startSpotlightPlayer(spotlightCard, spot, getLang);
    });

    document.getElementById('spotlight-theater-btn')?.addEventListener('click', () => {
        destroyActiveSpotlightPlayer();
        openCinemaModal(spot, 0, currentLang);
    });

    setupMobileDock();
    initMiniPlayer();
}

function setupDraggableFAB() {
    const fab = document.getElementById('fab-container');
    const iconView = document.getElementById('fab-icon-view');
    const panelView = document.getElementById('fab-panel-view');
    const closeBtn = document.getElementById('close-fab-btn');
    if (!fab || !iconView || !panelView || !closeBtn) return;

    let isDragging = false, startX = 0, startY = 0, initLeft = 0, initTop = 0;
    let lastTouchTime = 0;
    const DRAG_THRESHOLD = 14;

    const prefs = loadPrefs();
    if (prefs.fabPos && typeof prefs.fabPos === 'object') {
        fab.style.left = prefs.fabPos.left || 'auto';
        fab.style.right = prefs.fabPos.right || 'auto';
        fab.style.top = prefs.fabPos.top || 'auto';
        fab.style.bottom = prefs.fabPos.bottom || 'auto';
    }

    const expandFAB = () => {
        if (isFabExpanded) return;
        isFabExpanded = true;
        hapticTap('medium');
        fab.classList.remove('fab-collapsed');
        fab.classList.add('fab-expanded');
        iconView.style.opacity = '0';

        if (window.innerWidth < 640) {
            fab.style.left = '12px';
            fab.style.right = '12px';
            fab.style.width = 'auto';
            fab.style.top = 'auto';
            fab.style.bottom = '16px';
        }

        setTimeout(() => {
            if (!isFabExpanded) return;
            panelView.style.opacity = '1';
            panelView.style.pointerEvents = 'auto';
            animateSlideStagger(panelView.querySelectorAll('.fab-stagger'), { step: 40, duration: 380, x: 16, y: 0 });
        }, 80);
    };

    const collapseFAB = (e) => {
        e?.stopPropagation?.();
        if (!isFabExpanded) return;
        isFabExpanded = false;
        fab.classList.remove('fab-expanded');
        fab.classList.add('fab-collapsed');
        panelView.style.opacity = '0';
        panelView.style.pointerEvents = 'none';

        if (window.innerWidth < 640) {
            const saved = loadPrefs().fabPos;
            fab.style.width = '';
            fab.style.left = saved?.left || 'auto';
            fab.style.right = saved?.right || '20px';
            fab.style.top = saved?.top || 'auto';
            fab.style.bottom = saved?.bottom || '20px';
        }

        setTimeout(() => { if (!isFabExpanded) iconView.style.opacity = '1'; }, 120);
    };

    collapseFabFn = collapseFAB;

    const onDragMove = (e) => {
        if (isFabExpanded) return;
        const cx = e.type === 'touchmove' ? e.touches[0].clientX : e.clientX;
        const cy = e.type === 'touchmove' ? e.touches[0].clientY : e.clientY;
        const dx = cx - startX, dy = cy - startY;
        if (Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD) {
            isDragging = true;
            if (e.cancelable) e.preventDefault();
        }
        if (isDragging) {
            fab.style.transition = 'none';
            fab.style.left = `${initLeft + dx}px`;
            fab.style.top = `${initTop + dy}px`;
            fab.style.right = 'auto';
            fab.style.bottom = 'auto';
        }
    };

    const onDragEnd = (e) => {
        document.removeEventListener('mousemove', onDragMove);
        document.removeEventListener('touchmove', onDragMove);
        document.removeEventListener('mouseup', onDragEnd);
        document.removeEventListener('touchend', onDragEnd);
        document.body.style.userSelect = '';

        if (e.type === 'touchend') {
            lastTouchTime = Date.now();
            if (e.cancelable) e.preventDefault();
        }

        if (!isDragging && !isFabExpanded) {
            expandFAB();
        } else if (isDragging) {
            fab.style.transition = '';
            const rect = fab.getBoundingClientRect();
            const pos = { left: 'auto', right: 'auto', top: 'auto', bottom: 'auto' };
            if (rect.left + rect.width / 2 > window.innerWidth / 2) pos.right = `${Math.max(16, Math.round(window.innerWidth - rect.right))}px`;
            else pos.left = `${Math.max(16, Math.round(rect.left))}px`;
            if (rect.top + rect.height / 2 > window.innerHeight / 2) pos.bottom = `${Math.max(16, Math.round(window.innerHeight - rect.bottom))}px`;
            else pos.top = `${Math.max(16, Math.round(rect.top))}px`;

            Object.assign(fab.style, pos);
            savePrefs({ fabPos: pos });
            hapticTap('heavy');
        }
        isDragging = false;
    };

    const onDragStart = (e) => {
        if (e.type === 'mousedown' && Date.now() - lastTouchTime < 500) return;
        if (isFabExpanded || e.target?.closest?.('#fab-panel-view')) return;

        if (e.type === 'touchstart') lastTouchTime = Date.now();
        document.body.style.userSelect = 'none';
        const rect = fab.getBoundingClientRect();
        initLeft = rect.left;
        initTop = rect.top;
        startX = e.type === 'touchstart' ? e.touches[0].clientX : e.clientX;
        startY = e.type === 'touchstart' ? e.touches[0].clientY : e.clientY;
        isDragging = false;

        document.addEventListener('mousemove', onDragMove);
        document.addEventListener('touchmove', onDragMove, { passive: false });
        document.addEventListener('mouseup', onDragEnd);
        document.addEventListener('touchend', onDragEnd, { passive: false });
    };

    fab.addEventListener('mousedown', onDragStart);
    fab.addEventListener('touchstart', onDragStart, { passive: true });
    closeBtn.addEventListener('click', collapseFAB);

    const onOutside = (e) => {
        if (e.type === 'mousedown' && Date.now() - lastTouchTime < 500) return;
        if (isFabExpanded && !fab.contains(e.target)) collapseFAB(e);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside, { passive: true });
}

async function checkTwitchLiveStatus() {
    try {
        if (new URLSearchParams(window.location.search).get('live') === '1') {
            CONFIG.twitch.isLive = true;
            CONFIG.twitch.streamTitle = 'LIVE TEST: Mario Odyssey Chaos & Chatting!';
            CONFIG.twitch.streamGame = 'Super Mario Odyssey';
            CONFIG.twitch.uptime = '1h 24m';
            renderHeader();
            renderBentoLinks();
            return;
        }
    } catch {}

    try {
        const res = await fetch('https://decapi.me/twitch/uptime/ir_fabi');
        if (!res.ok) return;
        const rawText = (await res.text()).trim();
        const text = rawText.toLowerCase();
        if (text && !text.includes('offline') && !text.includes('not found') && !text.includes('error')) {
            const [title, game] = await Promise.all([
                fetch('https://decapi.me/twitch/title/ir_fabi').then((r) => r.ok ? r.text() : '').catch(() => ''),
                fetch('https://decapi.me/twitch/game/ir_fabi').then((r) => r.ok ? r.text() : '').catch(() => '')
            ]);
            CONFIG.twitch.isLive = true;
            CONFIG.twitch.streamTitle = title || 'Live on Twitch!';
            CONFIG.twitch.streamGame = game || 'Just Chatting';
            CONFIG.twitch.uptime = rawText;
            renderHeader();
            renderBentoLinks();
        }
    } catch {}
}

function setupStaticControls() {
    document.getElementById('about-back-btn')?.addEventListener('click', () => setPage('links'));
    document.getElementById('dark-mode-toggle')?.addEventListener('click', (e) => {
        executeThemeTransition(() => toggleDarkMode(undefined, updateFabLabels), e);
    });
    document.getElementById('lang-toggle')?.addEventListener('click', () => toggleLanguage());
    document.getElementById('cursor-toggle')?.addEventListener('click', () => {
        hapticTap('light');
        toggleMorphCursor();
        updateFabLabels();
    });
    document.getElementById('wave-toggle')?.addEventListener('click', () => {
        hapticTap('light');
        const on = toggleWavyPull();
        updateFabLabels();
        showToast(
            currentLang === 'de'
                ? `Pull-Welle ${on ? 'aktiviert' : 'deaktiviert'}`
                : `Pull wave ${on ? 'enabled' : 'disabled'}`,
            'ph-waves'
        );
    });

    document.querySelectorAll('.theme-btn[data-target]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            executeThemeTransition(() => {
                highlightVideoThemeButton(false);
                setTheme(btn.dataset.target, true);
            }, e);
        });
    });

    document.getElementById('video-theme-btn')?.addEventListener('click', (e) => {
        applyVideoTheme(CONFIG.spotlight.videoId, e);
    });

    const customPicker = document.getElementById('custom-color-picker');
    if (customPicker) {
        let colorRaf = null;
        let pendingColor = null;

        const stopFabBubble = (e) => e.stopPropagation();
        customPicker.addEventListener('touchstart', stopFabBubble, { passive: true });
        customPicker.addEventListener('mousedown', stopFabBubble);

        customPicker.addEventListener('input', () => {
            pendingColor = customPicker.value;
            if (colorRaf) return;
            colorRaf = requestAnimationFrame(() => {
                colorRaf = null;
                if (!pendingColor) return;
                highlightVideoThemeButton(false);
                generateCustomTheme(pendingColor, false);
            });
        });

        customPicker.addEventListener('change', () => {
            if (colorRaf) {
                cancelAnimationFrame(colorRaf);
                colorRaf = null;
            }
            highlightVideoThemeButton(false);
            generateCustomTheme(customPicker.value, true);
            const rect = customPicker.getBoundingClientRect();
            triggerColorChangeCascade({
                clientX: rect.left + rect.width / 2,
                clientY: rect.top + rect.height / 2
            });
        });
    }

    document.getElementById('share-theme-btn')?.addEventListener('click', () => shareThemeUrl(currentLang));
    document.getElementById('qr-close-btn')?.addEventListener('click', closeQrModal);
    document.getElementById('qr-modal-backdrop')?.addEventListener('click', (e) => {
        if (e.target.id === 'qr-modal-backdrop') closeQrModal();
    });
    document.getElementById('qr-copy-btn')?.addEventListener('click', () => {
        copyTextSafe(getShareablePageUrl());
        hapticTap('light');
        showToast(I18N[currentLang].copiedToast, 'ph-copy');
    });
    document.getElementById('qr-share-btn')?.addEventListener('click', shareProfile);

    document.getElementById('cinema-close-btn')?.addEventListener('click', closeCinemaModal);
    document.getElementById('cinema-modal-backdrop')?.addEventListener('click', (e) => {
        if (e.target.id === 'cinema-modal-backdrop') closeCinemaModal();
    });
    document.getElementById('cinema-copy-btn')?.addEventListener('click', () => {
        const url = getCinemaUrl();
        if (url) {
            copyTextSafe(url);
            hapticTap('light');
            showToast(I18N[currentLang].copiedToast, 'ph-copy');
        }
    });

    document.addEventListener('keydown', (e) => {
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName)) return;
        if (e.metaKey || e.ctrlKey || e.altKey) return;

        const key = e.key.toLowerCase();
        if (key === 'escape') {
            if (isCinemaOpen()) closeCinemaModal();
            else if (isQrOpen) closeQrModal();
            else if (isFabExpanded) collapseFabFn?.();
            else if (isAboutPageOpen) setPage('links');
        } else if (key === 't' && !isCinemaOpen()) {
            executeThemeTransition(() => toggleDarkMode(undefined, updateFabLabels), { clientX: window.innerWidth / 2, clientY: window.innerHeight / 2 });
        } else if (key === 'l' && !isCinemaOpen()) {
            toggleLanguage();
        } else if (key === 'a' && !isCinemaOpen() && !isQrOpen) {
            setPage(isAboutPageOpen ? 'links' : 'about');
        } else if (key === 'q' && !isCinemaOpen()) {
            isQrOpen ? closeQrModal() : openQrModal();
        }
    });
}

function applySavedPreferences() {
    const prefs = loadPrefs();
    if (typeof prefs.dark === 'boolean') {
        toggleDarkMode(prefs.dark, updateFabLabels);
    } else {
        toggleDarkMode(true, updateFabLabels);
    }

    if (ALLOWED_LANGS.includes(prefs.lang)) {
        currentLang = prefs.lang;
        document.documentElement.lang = currentLang;
    }

    if (prefs.theme === 'video' && /^#[0-9a-fA-F]{6}$/.test(prefs.customColor || '')) {
        const picker = document.getElementById('custom-color-picker');
        if (picker) picker.value = prefs.customColor;
        generateCustomTheme(prefs.customColor, false);
        highlightVideoThemeButton(true);
    } else if (prefs.theme === 'custom' && /^#[0-9a-fA-F]{6}$/.test(prefs.customColor || '')) {
        const picker = document.getElementById('custom-color-picker');
        if (picker) picker.value = prefs.customColor;
        generateCustomTheme(prefs.customColor, false);
    } else if (ALLOWED_THEMES.includes(prefs.theme) && prefs.theme !== 'custom') {
        setTheme(prefs.theme, false);
    } else {
        setTheme('lavender', false);
    }

    applyUrlThemeOverrides(updateFabLabels);
    updateFabLabels();
    updateChromeThemeColor();
}

function initApp() {
    applySavedPreferences();
    initBackgroundShapes();
    setupStaticControls();
    renderHeader();
    setupStickyHeaderObserver();
    renderAboutPage();
    setupAboutAccordions();
    renderBentoLinks();
    setupDraggableFAB();
    initMorphCursor();
    initMobileGestures({
        isAboutOpen,
        isModalOpen: () => isCinemaOpen() || isQrOpen || isFabExpanded || isBottomSheetOpen(),
        onSwitchPage: (target) => setPage(target),
        onShuffleTheme: (nextTheme, ev) => {
            executeThemeTransition(() => {
                highlightVideoThemeButton(false);
                setTheme(nextTheme, true);
            }, ev);
        }
    });
    initBottomSheet({ getLang });
    updateFabLabels();
    runInitialEntrance();
    initSeasonalVibes();
    initRubberBandScroll();
    initProximityBorderGlow();
    initGridShockwave();
    initOverscrollGlow();
    initCursorTrail();
    initStampMode();
    initContextMenu({
        getLang,
        onToggleDark: (ev) => executeThemeTransition(() => toggleDarkMode(undefined, updateFabLabels), ev),
        onRandomTheme: (nextTheme, ev) => executeThemeTransition(() => {
            highlightVideoThemeButton(false);
            setTheme(nextTheme, true);
        }, ev),
        onToggleTrail: () => {
            const on = toggleCursorTrail();
            showToast(
                currentLang === 'de'
                    ? `Ink Trail ${on ? 'aktiviert' : 'deaktiviert'}`
                    : `Ink Trail ${on ? 'enabled' : 'disabled'}`,
                'ph-scribble-loop'
            );
        },
        onCopyLink: () => {
            copyTextSafe(getShareablePageUrl());
            hapticTap('light');
            showToast(I18N[currentLang].copiedToast, 'ph-copy');
        },
        onOpenQr: () => openQrModal(),
        onClearStamps: () => showToast(currentLang === 'de' ? 'Stempel gelöscht!' : 'Stamps cleared!', 'ph-eraser')
    });
    syncLatestYouTubeVideo(getLang, isAboutOpen, (videoId) => {
        const prefs = loadPrefs();
        if (prefs.theme === 'video') {
            applyVideoTheme(videoId);
        }
    });
    checkTwitchLiveStatus();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}