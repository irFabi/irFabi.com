import { CONFIG, I18N, YT_CACHE_KEY, YT_CACHE_TTL } from './config.js';
import { prefersReducedMotion, hapticTap } from './motion.js';

let ytApiPromise = null;
let activeController = null;
let cinemaOpen = false;
let cinemaCurrentUrl = '';
let syncingYouTube = false;

export const isCinemaOpen = () => cinemaOpen;
export const getCinemaUrl = () => cinemaCurrentUrl;
export const isSyncingYouTube = () => syncingYouTube;

export function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const total = Math.floor(seconds);
    const hrs = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    return hrs > 0
        ? `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
        : `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatPublishedDate(isoString, lang = 'de') {
    if (!isoString) return '';
    try {
        const d = new Date(isoString);
        if (Number.isNaN(d.getTime())) return '';
        return d.toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
        return '';
    }
}

function buildYouTubeUrlWithTime(baseUrl, seconds) {
    const sec = Math.floor(seconds || 0);
    if (sec <= 1) return baseUrl;
    return `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}t=${sec}s`;
}

async function fetchTextWithTimeout(url, ms = 5500) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
        const res = await fetch(url, { signal: ctrl.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.text();
    } finally {
        clearTimeout(timer);
    }
}

async function resolveChannelId(handle) {
    if (CONFIG.spotlight.channelId) return CONFIG.spotlight.channelId;
    const channelUrl = `https://www.youtube.com/@${encodeURIComponent(handle)}`;
    const proxies = [
        `https://api.allorigins.win/raw?url=${encodeURIComponent(channelUrl)}`,
        `https://corsproxy.io/?${encodeURIComponent(channelUrl)}`
    ];
    for (const proxy of proxies) {
        try {
            const html = await fetchTextWithTimeout(proxy, 5500);
            const match = html.match(/"channelId":"(UC[\w-]{22})"/) ||
                          html.match(/"externalId":"(UC[\w-]{22})"/) ||
                          html.match(/channel\/(UC[\w-]{22})/);
            if (match?.[1]) return match[1];
        } catch {}
    }
    return '';
}

async function fetchLatestFromRss(channelId) {
    const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
    try {
        const data = JSON.parse(await fetchTextWithTimeout(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feedUrl)}`, 5000));
        if (data?.status === 'ok' && data.items?.length) {
            const item = data.items[0];
            const idMatch = (item.link || '').match(/[?&]v=([\w-]{11})/) || (item.guid || '').match(/yt:video:([\w-]{11})/);
            if (idMatch?.[1]) {
                return {
                    videoId: idMatch[1],
                    title: item.title || '',
                    publishedAt: item.pubDate || '',
                    url: `https://www.youtube.com/watch?v=${idMatch[1]}`
                };
            }
        }
    } catch {}

    const xmlProxies = [
        `https://api.allorigins.win/raw?url=${encodeURIComponent(feedUrl)}`,
        `https://corsproxy.io/?${encodeURIComponent(feedUrl)}`
    ];
    for (const proxy of xmlProxies) {
        try {
            const doc = new DOMParser().parseFromString(await fetchTextWithTimeout(proxy, 5500), 'application/xml');
            const entry = doc.querySelector('entry');
            const vid = (entry?.getElementsByTagName('yt:videoId')[0] || entry?.querySelector('videoId'))?.textContent?.trim();
            if (vid && /^[\w-]{11}$/.test(vid)) {
                return {
                    videoId: vid,
                    title: entry.querySelector('title')?.textContent?.trim() || '',
                    publishedAt: entry.querySelector('published')?.textContent?.trim() || '',
                    url: `https://www.youtube.com/watch?v=${vid}`
                };
            }
        } catch {}
    }
    return null;
}

function setSyncVisualState(syncing, getLang) {
    syncingYouTube = syncing;
    const bar = document.getElementById('spotlight-sync-bar');
    const kicker = document.getElementById('spotlight-kicker-text');
    if (bar) bar.classList.toggle('opacity-0', !syncing);
    if (kicker) {
        const t = I18N[getLang()];
        kicker.textContent = syncing ? t.spotlightSyncing : t.spotlightKicker;
    }
}

function applySpotlightVideoData(videoData, getLang, isAboutOpen) {
    if (!videoData?.videoId) return;
    const changed = CONFIG.spotlight.videoId !== videoData.videoId || CONFIG.spotlight.videoTitle !== videoData.title;
    CONFIG.spotlight.videoId = videoData.videoId;
    CONFIG.spotlight.url = videoData.url || `https://www.youtube.com/watch?v=${videoData.videoId}`;
    if (videoData.title) CONFIG.spotlight.videoTitle = videoData.title;
    if (videoData.publishedAt) CONFIG.spotlight.publishedAt = videoData.publishedAt;

    if (changed && !activeController && !isAboutOpen()) {
        const thumbEl = document.querySelector('#spotlight-card .video-thumb-img');
        const titleEl = document.querySelector('#spotlight-card .spotlight-headline');
        const dateEl = document.getElementById('spotlight-pub-date');
        const ctaEl = document.querySelector('#spotlight-card .spotlight-cta-link');
        const ytBtn = document.querySelector('#spotlight-card .vp-yt-btn');

        if (thumbEl) {
            const maxUrl = `https://i.ytimg.com/vi/${CONFIG.spotlight.videoId}/maxresdefault.jpg`;
            const hqUrl = `https://i.ytimg.com/vi/${CONFIG.spotlight.videoId}/hqdefault.jpg`;
            thumbEl.onload = () => {
                if (thumbEl.naturalWidth <= 120) { thumbEl.src = hqUrl; return; }
                if (!prefersReducedMotion()) {
                    thumbEl.animate?.([{ opacity: 0.4, transform: 'translateX(-12px) scale(1.03)' }, { opacity: 1, transform: 'translateX(0) scale(1)' }], { duration: 480, easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)' });
                }
            };
            thumbEl.onerror = () => { thumbEl.onerror = null; thumbEl.src = hqUrl; };
            thumbEl.src = maxUrl;
        }
        if (titleEl && CONFIG.spotlight.videoTitle) {
            titleEl.textContent = CONFIG.spotlight.videoTitle;
            if (!prefersReducedMotion()) {
                titleEl.animate?.([{ opacity: 0, transform: 'translateX(-14px)' }, { opacity: 1, transform: 'translateX(0)' }], { duration: 420, easing: 'cubic-bezier(0.34, 1.48, 0.64, 1)' });
            }
        }
        if (dateEl) {
            const formatted = formatPublishedDate(CONFIG.spotlight.publishedAt, getLang());
            dateEl.textContent = formatted;
            dateEl.classList.toggle('hidden', !formatted);
        }
        if (ctaEl) ctaEl.href = CONFIG.spotlight.url;
        if (ytBtn) ytBtn.href = CONFIG.spotlight.url;
    }
}

export async function syncLatestYouTubeVideo(getLang, isAboutOpen, onVideoReady) {
    try {
        const cached = JSON.parse(localStorage.getItem(YT_CACHE_KEY) || 'null');
        if (cached?.videoId) {
            if (cached.channelId && !CONFIG.spotlight.channelId) CONFIG.spotlight.channelId = cached.channelId;
            applySpotlightVideoData(cached, getLang, isAboutOpen);
            onVideoReady?.(cached.videoId);
            if (Date.now() - (cached.ts || 0) < YT_CACHE_TTL) return;
        }
    } catch {}

    setSyncVisualState(true, getLang);
    try {
        const channelId = await resolveChannelId(CONFIG.spotlight.channelHandle);
        if (channelId) {
            CONFIG.spotlight.channelId = channelId;
            const latest = await fetchLatestFromRss(channelId);
            if (latest?.videoId) {
                applySpotlightVideoData(latest, getLang, isAboutOpen);
                onVideoReady?.(latest.videoId);
                try { localStorage.setItem(YT_CACHE_KEY, JSON.stringify({ ...latest, channelId, ts: Date.now() })); } catch {}
                setSyncVisualState(false, getLang);
                return;
            }
        }
    } catch {}

    try {
        const res = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${CONFIG.spotlight.videoId}`)}`);
        if (res.ok) {
            const data = await res.json();
            if (data?.title) applySpotlightVideoData({ videoId: CONFIG.spotlight.videoId, title: data.title, url: CONFIG.spotlight.url }, getLang, isAboutOpen);
        }
    } catch {}

    onVideoReady?.(CONFIG.spotlight.videoId);
    setSyncVisualState(false, getLang);
}

function loadYouTubeIframeApi() {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (ytApiPromise) return ytApiPromise;

    ytApiPromise = new Promise((resolve, reject) => {
        let settled = false;
        const timeoutId = setTimeout(() => { if (!settled) { settled = true; reject(new Error('YT API timeout')); } }, 4500);
        const prevReady = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
            try { prevReady?.(); } catch {}
            if (!settled) { settled = true; clearTimeout(timeoutId); resolve(window.YT); }
        };
        const script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        script.async = true;
        script.onerror = () => { if (!settled) { settled = true; clearTimeout(timeoutId); reject(new Error('YT API failed')); } };
        document.head.appendChild(script);
    });
    return ytApiPromise;
}

export function openCinemaModal(link, startSeconds, lang) {
    const backdrop = document.getElementById('cinema-modal-backdrop');
    const card = document.getElementById('cinema-modal-card');
    const iframe = document.getElementById('cinema-iframe');
    const titleEl = document.getElementById('cinema-modal-title');
    const ytLink = document.getElementById('cinema-yt-link');
    if (!backdrop || !card || !iframe) return;

    hapticTap('medium');
    const sec = Math.max(0, Math.floor(startSeconds || 0));
    const fullUrl = buildYouTubeUrlWithTime(link.url, sec);
    cinemaCurrentUrl = fullUrl;

    if (titleEl) titleEl.textContent = link.videoTitle || I18N[lang].spotlightHeadline;
    if (ytLink) ytLink.href = fullUrl;

    const params = new URLSearchParams({ autoplay: '1', rel: '0', modestbranding: '1', playsinline: '1', start: String(sec) });
    iframe.src = `https://www.youtube.com/embed/${link.videoId}?${params.toString()}`;

    cinemaOpen = true;
    backdrop.classList.remove('hidden');
    backdrop.classList.add('flex');
    requestAnimationFrame(() => {
        backdrop.classList.remove('opacity-0');
        card.classList.remove('scale-95', 'translate-y-8');
        card.classList.add('scale-100', 'translate-y-0');
    });
}

export function closeCinemaModal() {
    if (!cinemaOpen) return;
    cinemaOpen = false;
    const backdrop = document.getElementById('cinema-modal-backdrop');
    const card = document.getElementById('cinema-modal-card');
    const iframe = document.getElementById('cinema-iframe');
    if (!backdrop || !card) return;

    backdrop.classList.add('opacity-0');
    card.classList.remove('scale-100', 'translate-y-0');
    card.classList.add('scale-95', 'translate-y-8');
    setTimeout(() => {
        backdrop.classList.add('hidden');
        backdrop.classList.remove('flex');
        iframe?.removeAttribute('src');
    }, 260);
}

export function destroyActiveSpotlightPlayer() {
    activeController?.destroy?.();
    activeController = null;
}

export function startSpotlightPlayer(containerEl, link, getLang) {
    destroyActiveSpotlightPlayer();

    const stage = containerEl.querySelector('.video-stage');
    const mountEl = containerEl.querySelector('.yt-player-mount');
    const thumbEl = containerEl.querySelector('.video-thumb-img');
    const coverPlayBtn = containerEl.querySelector('.video-cover-play');
    const tapLayer = containerEl.querySelector('.video-tap-layer');
    const hudEl = containerEl.querySelector('.video-hud');
    const topHudEl = containerEl.querySelector('.video-top-hud');
    const statusDot = containerEl.querySelector('.video-status-dot');
    const statusText = containerEl.querySelector('.video-status-text');
    const centerIconWrap = containerEl.querySelector('.video-center-feedback');
    const playBtn = containerEl.querySelector('.vp-play-btn');
    const playIcon = containerEl.querySelector('.vp-play-icon');
    const muteBtn = containerEl.querySelector('.vp-mute-btn');
    const muteIcon = containerEl.querySelector('.vp-mute-icon');
    const cinemaBtn = containerEl.querySelector('.vp-cinema-btn');
    const ytJumpBtn = containerEl.querySelector('.vp-yt-btn');
    const ctaBtn = containerEl.querySelector('.spotlight-cta-link');
    const scrubber = containerEl.querySelector('.video-scrubber');
    const progressFill = containerEl.querySelector('.vp-progress-fill');
    const bufferFill = containerEl.querySelector('.vp-buffer-fill');
    const timeLabel = containerEl.querySelector('.vp-time-label');

    let player = null, isReady = false, isPlaying = false, isMuted = false;
    let isScrubbing = false, isDestroyed = false, fallbackActive = false;
    let progressInterval = null, hudHideTimer = null, lastKnownTime = 0;

    coverPlayBtn?.classList.add('hidden');
    tapLayer?.classList.remove('hidden');
    hudEl?.classList.remove('hidden');
    topHudEl?.classList.remove('hidden');

    const flashCenterIcon = (iconClass) => {
        if (!centerIconWrap) return;
        centerIconWrap.innerHTML = `<div class="center-feedback-pop w-12 h-12 rounded-full bg-black/75 text-white flex items-center justify-center shadow-m3-2"><i class="ph-fill ${iconClass} text-xl"></i></div>`;
    };

    const updateStatusUI = () => {
        const t = I18N[getLang()];
        if (playIcon) playIcon.className = `vp-play-icon ph-fill ${isPlaying ? 'ph-pause' : 'ph-play'} text-sm`;
        if (playBtn) playBtn.title = isPlaying ? t.spotlightPause : t.spotlightPlay;
        if (muteIcon) muteIcon.className = `vp-mute-icon ph-bold ${isMuted ? 'ph-speaker-slash' : 'ph-speaker-high'} text-sm`;
        if (muteBtn) muteBtn.title = isMuted ? t.spotlightUnmute : t.spotlightMute;
        if (statusText && statusDot) {
            statusText.textContent = isPlaying ? t.spotlightPlayingBadge : t.spotlightPreviewBadge;
            statusDot.className = `video-status-dot w-1.5 h-1.5 rounded-full ${isPlaying ? 'bg-emerald-400' : 'bg-red-500'} animate-pulse`;
        }
        if (!isPlaying) stage?.classList.remove('hud-hidden');
    };

    const bumpHud = () => {
        if (!stage || fallbackActive) return;
        stage.classList.remove('hud-hidden');
        clearTimeout(hudHideTimer);
        if (isPlaying) {
            hudHideTimer = setTimeout(() => { if (isPlaying && !isScrubbing) stage.classList.add('hud-hidden'); }, 2400);
        }
    };

    const syncProgress = () => {
        if (!player || !isReady || isScrubbing) return;
        try {
            const cur = Number(player.getCurrentTime()) || 0;
            const dur = Number(player.getDuration()) || 0;
            const loaded = Number(player.getVideoLoadedFraction()) || 0;
            lastKnownTime = cur;
            if (dur > 0) {
                const pct = Math.min(100, Math.max(0, (cur / dur) * 100));
                if (progressFill) progressFill.style.width = `${pct}%`;
                if (bufferFill) bufferFill.style.width = `${Math.min(100, loaded * 100)}%`;
                if (scrubber) scrubber.value = String(pct);
                if (timeLabel) timeLabel.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
            }
            const jumpUrl = buildYouTubeUrlWithTime(link.url, cur);
            if (ytJumpBtn) ytJumpBtn.href = jumpUrl;
            if (ctaBtn) ctaBtn.href = jumpUrl;
        } catch {}
    };

    const activateFallback = () => {
        if (isDestroyed || !mountEl) return;
        fallbackActive = true;
        thumbEl?.classList.add('opacity-0', 'pointer-events-none');
        tapLayer?.classList.add('hidden');
        hudEl?.classList.add('hidden');
        topHudEl?.classList.add('hidden');
        mountEl.innerHTML = `<iframe class="w-full h-full border-0" src="https://www.youtube.com/embed/${link.videoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1" title="${link.videoTitle || 'YouTube Video'}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    };

    const togglePlay = () => {
        if (!player || !isReady) return;
        hapticTap('light'); bumpHud();
        try {
            if (isPlaying) { player.pauseVideo(); flashCenterIcon('ph-pause'); }
            else { player.playVideo(); flashCenterIcon('ph-play'); }
        } catch {}
    };

    const toggleMute = () => {
        if (!player || !isReady) return;
        hapticTap('light'); bumpHud();
        try {
            if (isMuted) { player.unMute(); player.setVolume(100); isMuted = false; flashCenterIcon('ph-speaker-high'); }
            else { player.mute(); isMuted = true; flashCenterIcon('ph-speaker-slash'); }
            updateStatusUI();
        } catch {}
    };

    tapLayer?.addEventListener('click', togglePlay);
    playBtn?.addEventListener('click', (e) => { e.stopPropagation(); togglePlay(); });
    muteBtn?.addEventListener('click', (e) => { e.stopPropagation(); toggleMute(); });
    cinemaBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        let tNow = lastKnownTime;
        try { if (player && isReady) { tNow = Number(player.getCurrentTime()) || lastKnownTime; player.pauseVideo(); } } catch {}
        openCinemaModal(link, tNow, getLang());
    });

    scrubber?.addEventListener('pointerdown', () => { isScrubbing = true; clearTimeout(hudHideTimer); });
    scrubber?.addEventListener('input', () => {
        const pct = parseFloat(scrubber.value) || 0;
        if (progressFill) progressFill.style.width = `${pct}%`;
        if (player && isReady && timeLabel) {
            try { const dur = Number(player.getDuration()) || 0; if (dur > 0) timeLabel.textContent = `${formatTime((pct / 100) * dur)} / ${formatTime(dur)}`; } catch {}
        }
    });
    scrubber?.addEventListener('change', () => {
        isScrubbing = false;
        if (player && isReady) {
            try {
                const dur = Number(player.getDuration()) || 0;
                if (dur > 0) { player.seekTo(((parseFloat(scrubber.value) || 0) / 100) * dur, true); if (!isPlaying) player.playVideo(); }
            } catch {}
        }
        bumpHud();
    });

    stage?.addEventListener('mousemove', bumpHud, { passive: true });
    stage?.addEventListener('touchstart', bumpHud, { passive: true });
    stage?.addEventListener('mouseleave', () => {
        if (isPlaying && !isScrubbing) {
            clearTimeout(hudHideTimer);
            hudHideTimer = setTimeout(() => { if (isPlaying && !isScrubbing) stage.classList.add('hud-hidden'); }, 900);
        }
    });

    const mountId = `yt-spot-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    if (mountEl) mountEl.innerHTML = `<div id="${mountId}" class="w-full h-full"></div>`;

    loadYouTubeIframeApi().then((YT) => {
        if (isDestroyed || !document.getElementById(mountId)) return;
        const playerVars = { autoplay: 1, mute: 0, controls: 0, rel: 0, modestbranding: 1, playsinline: 1, iv_load_policy: 3, disablekb: 1, fs: 0, enablejsapi: 1 };
        if (window.location.origin && window.location.origin !== 'null' && window.location.protocol.startsWith('http')) {
            playerVars.origin = window.location.origin;
        }
        player = new YT.Player(mountId, {
            host: 'https://www.youtube.com',
            videoId: link.videoId,
            playerVars,
            events: {
                onReady: (ev) => {
                    if (isDestroyed) return;
                    isReady = true;
                    try { ev.target.getIframe?.()?.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin'); ev.target.playVideo(); } catch {}
                    updateStatusUI();
                    syncProgress();
                    progressInterval = setInterval(syncProgress, 250);
                },
                onStateChange: (ev) => {
                    if (isDestroyed) return;
                    if (ev.data === YT.PlayerState.PLAYING) { isPlaying = true; thumbEl?.classList.add('opacity-0'); updateStatusUI(); bumpHud(); }
                    else if (ev.data === YT.PlayerState.PAUSED || ev.data === YT.PlayerState.ENDED) { isPlaying = false; updateStatusUI(); }
                },
                onError: activateFallback
            }
        });
    }).catch(activateFallback);

    activeController = {
        destroy: () => {
            isDestroyed = true;
            clearInterval(progressInterval);
            clearTimeout(hudHideTimer);
            try { player?.destroy?.(); } catch {}
            player = null;
            if (mountEl) mountEl.innerHTML = '';
            thumbEl?.classList.remove('opacity-0', 'pointer-events-none');
            coverPlayBtn?.classList.remove('hidden');
            tapLayer?.classList.add('hidden');
            hudEl?.classList.add('hidden');
            topHudEl?.classList.add('hidden');
            stage?.classList.remove('hud-hidden');
        }
    };
}