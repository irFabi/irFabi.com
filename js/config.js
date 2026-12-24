export const STORAGE_KEY = 'ir_fabi_links_prefs_m3_v2';
export const YT_CACHE_KEY = 'ir_fabi_yt_latest_v1';
export const YT_CACHE_TTL = 15 * 60 * 1000;
export const ALLOWED_THEMES = ['lavender', 'blue', 'green', 'rose', 'peach', 'mint', 'amber', 'cyan', 'custom'];
export const ALLOWED_LANGS = ['de', 'en'];

export const M3_SHAPES = [
    '2rem', '50%', '3rem 0.5rem 3rem 0.5rem', '0.5rem 3rem 0.5rem 3rem',
    '1rem', '50% 50% 1rem 1rem', '1rem 1rem 50% 50%', '50% 1rem 1rem 50%',
    '1rem 50% 50% 1rem', '0.5rem 50% 50% 50%', '50% 0.5rem 50% 50%',
    '50% 50% 0.5rem 50%', '50% 50% 50% 0.5rem',
    '30% 70% 70% 30% / 30% 30% 70% 70%', '60% 40% 30% 70% / 60% 30% 70% 40%',
    '40% 60% 70% 30% / 40% 50% 60% 50%', '25% 75% 25% 75% / 75% 25% 75% 25%',
    '75% 25% 75% 25% / 25% 75% 25% 75%', '0.5rem'
];

export const CONFIG = {
    profile: { name: 'ir_Fabi', avatarUrl: './avatar.jpg' },
    spotlight: {
        id: 'spotlight',
        channelHandle: 'ir_Fabi',
        channelId: '', // Optional: paste your UC... channel ID for instant 1-step RSS sync
        url: 'https://www.youtube.com/watch?v=TkKmwf9TWnY',
        videoId: 'TkKmwf9TWnY',
        videoTitle: '',
        publishedAt: ''
    },
    twitch: {
        id: 'twitch',
        name: 'Twitch',
        handle: 'ir_fabi',
        url: 'https://twitch.tv/ir_fabi',
        isLive: false,
        streamTitle: '',
        streamGame: ''
    },
    discord: {
        id: 'discord',
        name: 'FABIS KELLER',
        handle: 'Discord',
        url: 'https://discord.gg/wmv3uJexSD'
    },
    socials: [
        { id: 'youtube', name: 'YouTube', subtitle: '@ir_Fabi', url: 'https://youtube.com/@ir_Fabi' },
        { id: 'instagram', name: 'Instagram', subtitle: '@ir_Fabi', url: 'https://instagram.com/ir_Fabi' },
        { id: 'twitter', name: 'X / Twitter', subtitle: '@ir_Fabi_', url: 'https://twitter.com/ir_Fabi_' },
        { id: 'tiktok', name: 'TikTok', subtitle: '@ir_Fabi', url: 'https://tiktok.com/@ir_Fabi' }
    ]
};

export const I18N = {
    de: {
        greeting: 'Hi! Ich bin',
        linksTab: 'Übersicht',
        aboutTab: 'Über mich',
        share: 'Teilen',
        bio: 'Hier ist ein Link zu jeglicher Form von geistigem Durchfall, den ich so ins Internet schieße 🦄',
        back: 'Zurück',
        customization: 'Anpassung',
        theme: 'Modus',
        colorTheme: 'Farbschema',
        lightMode: 'Hell',
        darkMode: 'Dunkel',
        shareTheme: 'Design teilen',
        themeCopied: 'Design-Link kopiert!',
        copiedToast: 'Link kopiert!',
        sharedToast: 'Geteilt!',
        qrTitle: 'QR-Code teilen',
        qrCopy: 'Link kopieren',
        qrShare: 'Teilen',
        spotlightKicker: 'NEUESTES VIDEO AUF YOUTUBE',
        spotlightSyncing: 'SUCHE NEUESTES VIDEO...',
        spotlightBadge: 'AUTO-SYNC',
        spotlightPreviewBadge: 'VORSCHAU',
        spotlightPlayingBadge: 'LÄUFT',
        spotlightPlay: 'Abspielen',
        spotlightPause: 'Pause',
        spotlightMute: 'Stummschalten',
        spotlightUnmute: 'Ton einschalten',
        spotlightCinema: 'Theater-Modus',
        spotlightCinemaHint: 'Theater-Modus • ESC zum Schließen',
        spotlightCopyLink: 'Link',
        spotlightOpenHint: 'Auf YouTube ansehen',
        spotlightHeadline: 'Neuestes Video auf YouTube',
        spotlightDesc: 'Klicke auf das Video zum Abspielen oder öffne es im Theater-Modus.',
        spotlightCta: 'Auf YouTube ansehen',
        twitchKicker: 'LIVESTREAM',
        twitchOfflineBadge: 'OFFLINE',
        twitchOfflineDesc: 'Schau auf Twitch vorbei für Gaming, Speedruns & Chaos im Chat.',
        twitchCta: 'Zu Twitch',
        nowStreaming: 'JETZT LIVE',
        watchLive: 'Jetzt live ansehen',
        discordKicker: 'COMMUNITY-SERVER',
        discordDesc: 'Tritt Fabis Keller bei für Updates, Community-Events & Talk.',
        discordCta: 'Server beitreten',
        socialsKicker: 'NICHTS MEHR VERPASSEN',
        socialsTitle: 'Alle Kanäle & Socials',
        socialsSub: 'Videos, Clips, Updates und alles weitere findest du hier:',
        about: {
            title: 'Über mich',
            description: [
                "Hey, ich bin <strong>Fabi</strong> (aka <a href='https://youtube.com/@ir_Fabi' target='_blank' rel='noopener' class='text-md-primary font-bold hover:underline'>ir_Fabi</a>).",
                "Ich mache jetzt seit rund <strong>6 Jahren</strong> Content im Internet (ungefähr seit 2020). Mit Höhen und Tiefen, aktiven Phasen und diesen typischen <em>'Ich suche mir einen neuen Sinn im Leben und habe gerade keinen Bock auf YouTube'</em>-Phasen – ein Haufen davon, um genau zu sein.",
                "Während meiner Zeit auf <strong>YouTube</strong> und <strong>Twitch</strong> habe ich glaube ich nichts öfter geändert als mein Streaming-Layout. Ich weiß nicht wieso, aber es macht mir wahnsinnig Spaß, immer wieder kleine Veränderungen daran vorzunehmen und zu schauen, was mir alles so einfällt.",
                "Außerdem ist <strong>alles daran selbst gestaltet</strong>. Jedes Mal. Das ist für mich auch ein kleines Zeichen gegen die Nutzung von AI und Ähnlichem. Alles ist selbst mit dem umgesetzt, was ich in <strong>Adobe Photoshop</strong> und <strong>After Effects</strong> weiß und kann. Also nichts Vorgefertigtes gekauft oder so. <br><span class='text-sm opacity-70 mt-2 block'>(Ich habe damals 2020-21 einfach Huebis Design geklont und, you know, habe noch Schulden zu begleichen oder so).</span>"
            ],
            deeper: {
                title: 'Deep shit (also no joke, bisschen dark stuff)',
                content: ['W.I.P.']
            }
        }
    },
    en: {
        greeting: "Hi! I'm",
        linksTab: 'Overview',
        aboutTab: 'About',
        share: 'Share',
        bio: 'Here is a link to every single form of brainrot I shoot onto the internet 🦄',
        back: 'Back',
        customization: 'Customization',
        theme: 'Theme',
        colorTheme: 'Color Theme',
        lightMode: 'Light',
        darkMode: 'Dark',
        shareTheme: 'Share Theme',
        themeCopied: 'Theme URL copied!',
        copiedToast: 'Link copied!',
        sharedToast: 'Shared!',
        qrTitle: 'Share QR Code',
        qrCopy: 'Copy Link',
        qrShare: 'Share',
        spotlightKicker: 'LATEST VIDEO ON YOUTUBE',
        spotlightSyncing: 'FETCHING LATEST VIDEO...',
        spotlightBadge: 'AUTO-SYNC',
        spotlightPreviewBadge: 'PREVIEW',
        spotlightPlayingBadge: 'PLAYING',
        spotlightPlay: 'Play',
        spotlightPause: 'Pause',
        spotlightMute: 'Mute',
        spotlightUnmute: 'Unmute',
        spotlightCinema: 'Theater Mode',
        spotlightCinemaHint: 'Theater Mode • Press ESC to close',
        spotlightCopyLink: 'Link',
        spotlightOpenHint: 'Watch on YouTube',
        spotlightHeadline: 'Latest Video on YouTube',
        spotlightDesc: 'Click the video to play right here or expand into Theater Mode.',
        spotlightCta: 'Watch on YouTube',
        twitchKicker: 'LIVESTREAM',
        twitchOfflineBadge: 'OFFLINE',
        twitchOfflineDesc: 'Drop by on Twitch for gaming, speedruns & chat chaos.',
        twitchCta: 'Go to Twitch',
        nowStreaming: 'NOW STREAMING',
        watchLive: 'Watch Live Now',
        discordKicker: 'COMMUNITY SERVER',
        discordDesc: 'Join Fabis Keller for updates, community events & hangouts.',
        discordCta: 'Join Server',
        socialsKicker: "DON'T MISS ANYTHING",
        socialsTitle: 'All Channels & Socials',
        socialsSub: 'Videos, clips, updates, and everything else right here:',
        about: {
            title: 'About me',
            description: [
                "Hey, I'm <strong>Fabi</strong> (aka <a href='https://youtube.com/@ir_Fabi' target='_blank' rel='noopener' class='text-md-primary font-bold hover:underline'>ir_Fabi</a>).",
                "I've been making content on the internet for around <strong>6 years</strong> (since about 2020). With ups and downs, active streaks, and those classic <em>'I'm searching for a new meaning in life and don't feel like doing YouTube right now'</em> phases—a whole bunch of those, to be exact.",
                "During my time on <strong>YouTube</strong> and <strong>Twitch</strong>, I don't think I've changed anything more often than my streaming layout. I don't know why, but tweaking tiny details over and over and seeing what I can come up with is just ridiculously fun.",
                "On top of that, <strong>everything is self-made</strong>. Every single time. Everything is built with what I know in <strong>Adobe Photoshop</strong> and <strong>After Effects</strong>—no pre-made templates bought anywhere. <br><span class='text-sm opacity-70 mt-2 block'>(Back in 2020–21 I basically cloned Huebi's design, so, you know, still paying off my debts).</span>"
            ],
            deeper: {
                title: 'Deep shit (no joke, a bit of dark stuff)',
                content: ['W.I.P.']
            }
        }
    }
};

const PNG_LOGOS = new Set(['youtube', 'twitter', 'discord', 'tiktok', 'twitch']);

export function getLogoSvg(id, sizeClass = 'w-[24px] h-[24px]') {
    if (PNG_LOGOS.has(id)) {
        return `<img src="./${id}.png" alt="${id}" class="${sizeClass} object-contain pointer-events-none select-none">`;
    }

    switch (id) {
        case 'spotlight':
            return `<svg viewBox="0 0 24 24" class="${sizeClass}" fill="none" aria-hidden="true"><path d="M12 2.2L14.65 8.55L21.4 9.25L16.3 13.75L17.85 20.4L12 16.9L6.15 20.4L7.7 13.75L2.6 9.25L9.35 8.55L12 2.2Z" fill="url(#spot-brand-grad)"/><circle cx="19.5" cy="4.8" r="1.4" fill="#FEF08A"/></svg>`;
        case 'instagram':
            return `<svg viewBox="0 0 24 24" class="${sizeClass}" fill="none" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5.5" fill="url(#ig-brand-grad)"/><rect x="5.6" y="5.6" width="12.8" height="12.8" rx="3.8" stroke="#FFFFFF" stroke-width="1.8"/><circle cx="12" cy="12" r="3.1" stroke="#FFFFFF" stroke-width="1.8"/><circle cx="16.2" cy="7.8" r="1.05" fill="#FFFFFF"/></svg>`;
        default:
            return `<i class="ph-bold ph-link text-xl text-md-primary"></i>`;
    }
}