import { CONFIG, I18N, YT_CACHE_KEY, YT_CACHE_TTL } from './config.js';
import { hapticTap } from './motion.js';

let cinemaOpen = false;
let cinemaUrl = '';
let syncingYouTube = false;

let ytApiPromise = null;
let activePlayer = null;
let activePlayerCard = null;
let activeProgressTimer = null;

export const isCinemaOpen = () => cinemaOpen;
export const getCinemaUrl = () => cinemaUrl;
export const isSyncingYouTube = () => syncingYouTube;

export function formatPublishedDate(dateStr, lang = 'de') {
    if (!dateStr) return '';
    try {
        const d = new Date(dateStr.replace(' ', 'T'));
        if (Number.isNaN(d.getTime())) return '';
        return new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : 'en-US', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        }).format(d);
    } catch {
        return '';
    }
}

function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? '0' : ''}${r}`;
}

function loadYouTubeIframeAPI() {
    if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
    if (ytApiPromise) return ytApiPromise;

    ytApiPromise = new Promise((resolve) => {
        const prev = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
            if (typeof prev === 'function') prev();
            resolve(window.YT);
        };
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.async = true;
        document.head.appendChild(tag);
    });

    return ytApiPromise;
}

function showCenterFeedback(card, iconClass) {
    const fb = card?.querySelector('.video-center-feedback');
    if (!fb) return;
    fb.innerHTML = `
        <div class="w-14 h-14 rounded-full bg-black/65 text-white flex items-center justify-center backdrop-blur-md">
            <i class="${iconClass} text-2xl"></i>
        </div>
    `;
    const badge = fb.firstElementChild;
    badge?.animate?.(
        [
            { opacity: 0.95, transform: 'scale(0.8)' },
            { opacity: 1, transform: 'scale(1.08)' },
            { opacity: 0, transform: 'scale(1.25)' }
        ],
        { duration: 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
    );
}

export function destroyActiveSpotlightPlayer() {
    if (activeProgressTimer) {
        clearInterval(activeProgressTimer);
        activeProgressTimer = null;
    }

    if (activePlayer) {
        try { activePlayer.destroy(); } catch {}
        activePlayer = null;
    }

    if (activePlayerCard) {
        const mount = activePlayerCard.querySelector('.yt-player-mount');
        const thumb = activePlayerCard.querySelector('.video-thumb-img');
        const coverPlay = activePlayerCard.querySelector('.video-cover-play');
        const tapLayer = activePlayerCard.querySelector('.video-tap-layer');
        const topHud = activePlayerCard.querySelector('.video-top-hud');
        const bottomHud = activePlayerCard.querySelector('.video-hud');

        if (mount) {
            mount.innerHTML = '';
            mount.classList.add('pointer-events-none');
        }
        thumb?.classList.remove('opacity-0');
        coverPlay?.classList.remove('hidden');
        tapLayer?.classList.add('hidden');
        topHud?.classList.add('hidden');
        bottomHud?.classList.add('hidden');
        activePlayerCard = null;
    }
}

export async function startSpotlightPlayer(card, spot, getLang = () => 'de') {
    if (!card || !spot?.videoId) return;
    destroyActiveSpotlightPlayer();
    activePlayerCard = card;

    const mount = card.querySelector('.yt-player-mount');
    const thumb = card.querySelector('.video-thumb-img');
    const coverPlay = card.querySelector('.video-cover-play');
    const tapLayer = card.querySelector('.video-tap-layer');
    const topHud = card.querySelector('.video-top-hud');
    const bottomHud = card.querySelector('.video-hud');
    const playBtn = card.querySelector('.vp-play-btn');
    const playIcon = card.querySelector('.vp-play-icon');
    const muteBtn = card.querySelector('.vp-mute-btn');
    const muteIcon = card.querySelector('.vp-mute-icon');
    const scrubber = card.querySelector('.video-scrubber');
    const progressFill = card.querySelector('.vp-progress-fill');
    const bufferFill = card.querySelector('.vp-buffer-fill');
    const timeLabel = card.querySelector('.vp-time-label');
    const cinemaBtn = card.querySelector('.vp-cinema-btn');
    const statusText = card.querySelector('.video-status-text');
    const statusDot = card.querySelector('.video-status-dot');

    if (!mount) return;

    coverPlay?.classList.add('hidden');
    thumb?.classList.add('opacity-0');
    tapLayer?.classList.remove('hidden');
    topHud?.classList.remove('hidden');
    bottomHud?.classList.remove('hidden');

    const playerEl = document.createElement('div');
    playerEl.className = 'w-full h-full';
    mount.innerHTML = '';
    mount.appendChild(playerEl);

    const YT = await loadYouTubeIframeAPI();
    if (activePlayerCard !== card) return;

    const updatePlayStateUI = (playing) => {
        const lang = getLang();
        const t = I18N[lang] || I18N.de;
        if (playIcon) playIcon.className = playing ? 'vp-play-icon ph-fill ph-pause text-sm' : 'vp-play-icon ph-fill ph-play text-sm';
        if (playBtn) playBtn.title = playing ? t.spotlightPause : t.spotlightPlay;
        if (statusText) statusText.textContent = playing ? t.spotlightPlayingBadge : t.spotlightPause;
        if (statusDot) {
            statusDot.classList.toggle('bg-emerald-400', playing);
            statusDot.classList.toggle('animate-pulse', playing);
            statusDot.classList.toggle('bg-amber-400', !playing);
        }
    };

    const togglePlay = () => {
        if (!activePlayer || typeof activePlayer.getPlayerState !== 'function') return;
        hapticTap('light');
        const state = activePlayer.getPlayerState();
        if (state === YT.PlayerState.PLAYING) {
            activePlayer.pauseVideo();
            showCenterFeedback(card, 'ph-fill ph-pause');
        } else {
            activePlayer.playVideo();
            showCenterFeedback(card, 'ph-fill ph-play');
        }
    };

    activePlayer = new YT.Player(playerEl, {
        videoId: spot.videoId,
        width: '100%',
        height: '100%',
        playerVars: {
            autoplay: 1,
            controls: 0,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            iv_load_policy: 3
        },
        events: {
            onReady: (ev) => {
                ev.target.playVideo();
                updatePlayStateUI(true);

                activeProgressTimer = setInterval(() => {
                    if (!activePlayer || typeof activePlayer.getDuration !== 'function') return;
                    const dur = activePlayer.getDuration() || 0;
                    const cur = activePlayer.getCurrentTime() || 0;
                    const pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;
                    const buf = (activePlayer.getVideoLoadedFraction?.() || 0) * 100;

                    if (scrubber) scrubber.value = String(pct);
                    if (progressFill) progressFill.style.width = `${pct}%`;
                    if (bufferFill) bufferFill.style.width = `${Math.min(100, buf)}%`;
                    if (timeLabel) timeLabel.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
                }, 250);
            },
            onStateChange: (ev) => {
                if (ev.data === YT.PlayerState.PLAYING) updatePlayStateUI(true);
                else if (ev.data === YT.PlayerState.PAUSED) updatePlayStateUI(false);
                else if (ev.data === YT.PlayerState.ENDED) updatePlayStateUI(false);
            }
        }
    });

    if (tapLayer) tapLayer.onclick = togglePlay;
    if (playBtn) playBtn.onclick = (e) => { e.stopPropagation(); togglePlay(); };

    if (muteBtn) {
        muteBtn.onclick = (e) => {
            e.stopPropagation();
            if (!activePlayer || typeof activePlayer.isMuted !== 'function') return;
            hapticTap('light');
            if (activePlayer.isMuted()) {
                activePlayer.unMute();
                if (muteIcon) muteIcon.className = 'vp-mute-icon ph-bold ph-speaker-high text-sm';
            } else {
                activePlayer.mute();
                if (muteIcon) muteIcon.className = 'vp-mute-icon ph-bold ph-speaker-slash text-sm';
            }
        };
    }

    if (scrubber) {
        scrubber.oninput = (e) => {
            e.stopPropagation();
            if (!activePlayer || typeof activePlayer.getDuration !== 'function') return;
            const dur = activePlayer.getDuration() || 0;
            const pct = parseFloat(scrubber.value) || 0;
            if (progressFill) progressFill.style.width = `${pct}%`;
            if (dur > 0) activePlayer.seekTo((pct / 100) * dur, true);
        };
    }

    if (cinemaBtn) {
        cinemaBtn.onclick = (e) => {
            e.stopPropagation();
            const cur = activePlayer?.getCurrentTime?.() || 0;
            destroyActiveSpotlightPlayer();
            openCinemaModal(spot, cur, getLang());
        };
    }
}

export function openCinemaModal(spot, startSeconds = 0, lang = 'de') {
    const backdrop = document.getElementById('cinema-modal-backdrop');
    const card = document.getElementById('cinema-modal-card');
    const mount = document.getElementById('cinema-player-mount');
    const ytLink = document.getElementById('cinema-yt-link');
    const titleEl = document.getElementById('cinema-video-title');
    if (!backdrop || !card || !mount) return;

    const videoId = spot?.videoId || CONFIG.spotlight.videoId || '';
    const start = Math.max(0, Math.floor(startSeconds || 0));
    cinemaUrl = spot?.url || `https://www.youtube.com/watch?v=${videoId}`;

    if (ytLink) ytLink.href = cinemaUrl;
    if (titleEl) titleEl.textContent = spot?.videoTitle || 'ir_Fabi — Spotlight';

    mount.innerHTML = `
        <iframe
            class="w-full h-full border-0"
            src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0&modestbranding=1${start > 0 ? `&start=${start}` : ''}"
            title="${spot?.videoTitle || 'YouTube Video'}"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowfullscreen>
        </iframe>
    `;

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
    const mount = document.getElementById('cinema-player-mount');
    if (!backdrop || !card) return;

    backdrop.classList.add('opacity-0');
    card.classList.remove('scale-100', 'translate-y-0');
    card.classList.add('scale-95', 'translate-y-8');

    setTimeout(() => {
        backdrop.classList.add('hidden');
        backdrop.classList.remove('flex');
        if (mount) mount.innerHTML = '';
    }, 260);
}

export async function syncLatestYouTubeVideo(getLang, isAboutOpen, onVideoSynced) {
    const channelId = CONFIG.spotlight?.channelId;
    if (!channelId || channelId.includes('xxxx')) return;

    const setSyncUI = (active) => {
        syncingYouTube = active;
        const card = document.getElementById('spotlight-card');
        const bar = document.getElementById('spotlight-sync-bar');
        const kicker = document.getElementById('spotlight-kicker-text');
        const lang = getLang?.() || 'de';
        const t = I18N[lang] || I18N.de;

        card?.classList.toggle('is-syncing', active);
        if (bar) {
            bar.classList.toggle('opacity-100', active);
            bar.classList.toggle('opacity-0', !active);
        }
        if (kicker) {
            kicker.textContent = active ? t.spotlightSyncing : t.spotlightKicker;
        }
    };

    const applyVideo = (vid) => {
        if (!vid?.videoId) return;
        CONFIG.spotlight.videoId = vid.videoId;
        CONFIG.spotlight.videoTitle = vid.title || '';
        CONFIG.spotlight.publishedAt = vid.publishedAt || '';
        CONFIG.spotlight.url = `https://www.youtube.com/watch?v=${vid.videoId}`;

        const card = document.getElementById('spotlight-card');
        if (card && !isAboutOpen?.()) {
            const thumb = card.querySelector('.video-thumb-img');
            const headline = card.querySelector('.spotlight-headline');
            const pubDate = document.getElementById('spotlight-pub-date');
            const ctaLink = card.querySelector('.spotlight-cta-link');
            const ytBtn = card.querySelector('.vp-yt-btn');

            if (thumb) {
                thumb.src = `https://i.ytimg.com/vi/${vid.videoId}/maxresdefault.jpg`;
                thumb.alt = vid.title || 'YouTube Video';
            }
            if (headline && vid.title) headline.textContent = vid.title;
            if (pubDate && vid.publishedAt) {
                const formatted = formatPublishedDate(vid.publishedAt, getLang?.() || 'de');
                if (formatted) {
                    pubDate.textContent = formatted;
                    pubDate.classList.remove('hidden');
                }
            }
            if (ctaLink) ctaLink.href = CONFIG.spotlight.url;
            if (ytBtn) ytBtn.href = CONFIG.spotlight.url;
            card.setAttribute('data-sheet-title', vid.title || 'Spotlight');
            card.setAttribute('data-sheet-url', CONFIG.spotlight.url);
        }

        onVideoSynced?.(vid.videoId);
    };

    // Convert UC... channel ID -> UULF... (Videos-only playlist, excludes streams & Shorts)
    const playlistId = channelId.startsWith('UC') ? `UULF${channelId.slice(2)}` : channelId;

    // 1. Check fresh cache first
    try {
        const cached = JSON.parse(localStorage.getItem(YT_CACHE_KEY) || 'null');
        if (cached && cached.playlistId === playlistId && (Date.now() - cached.ts) < YT_CACHE_TTL) {
            applyVideo(cached.video);
            return;
        }
    } catch {}

    // 2. Fetch newest regular video from YouTube's Videos-only RSS feed
    setSyncUI(true);
    const rssUrl = `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(playlistId)}`;
    const apiUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssUrl)}`;

    try {
        const res = await fetch(apiUrl);
        if (!res.ok) return;
        const data = await res.json();
        const latest = data?.items?.[0];
        if (!latest) return;

        const raw = latest.link || latest.guid || '';
        const match = raw.match(/(?:v=|\/shorts\/|yt:video:)([a-zA-Z0-9_-]{11})/);
        if (!match) return;

        const video = {
            videoId: match[1],
            title: latest.title || '',
            publishedAt: latest.pubDate || ''
        };

        try {
            localStorage.setItem(YT_CACHE_KEY, JSON.stringify({
                playlistId,
                ts: Date.now(),
                video
            }));
        } catch {}

        applyVideo(video);
    } catch {} finally {
        setSyncUI(false);
    }
}