export const STORAGE_KEY = 'ir_fabi_prefs_v2';
export const YT_CACHE_KEY = 'ir_fabi_yt_cache_v1';
export const YT_CACHE_TTL = 15 * 60 * 1000;

export const ALLOWED_THEMES = ['lavender', 'ocean', 'forest', 'sunset', 'berry', 'custom', 'video'];
export const ALLOWED_LANGS = ['de', 'en'];

export const M3_SHAPES = [
    '50%',
    '38% 62% 63% 37% / 41% 44% 56% 59%',
    '28% 72% 44% 56% / 49% 40% 60% 51%',
    '60% 40% 30% 70% / 60% 30% 70% 40%',
    '22px',
    '42% 58% 36% 64% / 56% 38% 62% 44%'
];

export const CONFIG = {
    profile: {
        name: 'ir_Fabi',
        avatarUrl: 'avatar.jpg'
    },
    spotlight: {
        channelHandle: '@ir_Fabi',
        channelId: 'UC0g4pmWtNqlAiye25p03vRQ',
        videoId: 'dQw4w9WgXcQ',
        url: 'https://youtube.com/@ir_Fabi',
        videoTitle: '',
        publishedAt: ''
    },
    twitch: {
        handle: 'ir_fabi',
        url: 'https://twitch.tv/ir_fabi',
        isLive: false,
        streamTitle: '',
        streamGame: ''
    },
    discord: {
        name: 'Community Server',
        url: 'https://discord.gg/irfabi'
    },
    socials: [
        {
            id: 'youtube',
            name: 'YouTube',
            subtitle: '@ir_Fabi',
            url: 'https://youtube.com/@ir_Fabi'
        },
        {
            id: 'instagram',
            name: 'Instagram',
            subtitle: '@ir_Fabi',
            url: 'https://instagram.com/ir_Fabi'
        },
        {
            id: 'twitter',
            name: 'X / Twitter',
            subtitle: '@ir_Fabi_',
            url: 'https://x.com/ir_Fabi_'
        },
        {
            id: 'tiktok',
            name: 'TikTok',
            subtitle: '@ir_Fabi',
            url: 'https://tiktok.com/@ir_Fabi'
        }
    ]
};

export const I18N = {
    de: {
        bio: 'Hellouu, hier findest du jegliche Art von geistigem Dünnpfiff den ich so ins World Wide Web schieße - 🦄',
        linksTab: 'Links',
        aboutTab: 'Über mich',
        back: 'Zurück',
        share: 'Profil teilen',
        customization: 'Anpassung',
        theme: 'Modus',
        colorTheme: 'Farbschema',
        lightMode: 'Hell',
        darkMode: 'Dunkel',
        shareTheme: 'Design teilen',
        qrTitle: 'QR-Code',
        qrCopy: 'Kopieren',
        qrShare: 'Teilen',
        copiedToast: 'Link kopiert!',
        sharedToast: 'Erfolgreich geteilt!',

        spotlightKicker: 'Neuestes Video',
        spotlightSyncing: 'Suche neuestes Video…',
        spotlightBadge: 'SPOTLIGHT',
        spotlightHeadline: 'Neuestes Video auf YouTube',
        spotlightDesc: 'Direkt hier abspielen oder im Kino-Modus öffnen.',
        spotlightPlay: 'Video abspielen',
        spotlightPause: 'Pausieren',
        spotlightMute: 'Stummschalten',
        spotlightPlayingBadge: 'Läuft',
        spotlightCinema: 'Kino',
        spotlightCinemaHint: 'Kino-Modus — ESC zum Schließen',
        spotlightCopyLink: 'Link kopieren',
        spotlightOpenHint: 'Auf YouTube öffnen',
        spotlightCta: 'Auf YouTube ansehen',

        twitchKicker: 'Livestreams',
        nowStreaming: 'LIVE',
        twitchOfflineBadge: 'OFFLINE',
        twitchOfflineDesc: 'Aktuell offline — lass ein Follow da, damit du den nächsten Stream nicht verpasst!',
        watchLive: 'Stream ansehen',
        twitchCta: 'Zum Twitch-Kanal',

        discordKicker: 'Discord - Fabis Keller',
        discordDesc: 'Geistiger Dünnpfiff, massiver IQ Verlust UND Kopfschmerzen',
        discordCta: 'Muss ich verpassen',

        socialsKicker: 'Nichts mehr verpassen',
        socialsTitle: 'Alle Kanäle & Socials',
        socialsSub: 'Videos, Clips, Updates und alles weitere findest du hier:',

        about: {
            title: 'Hey, ich bin Fabi (aka ir_Fabi).',
            description: [
                'Ich mache jetzt seit rund 6 Jahren Content im Internet (ungefähr seit 2020). Mit Höhen und Tiefen, aktiven Phasen und diesen typischen „Ich suche mir einen neuen Sinn im Leben und habe gerade keinen Bock auf YouTube“-Phasen – ein Haufen davon, um genau zu sein.',
                'Während meiner Zeit auf YouTube und Twitch habe ich glaube ich nichts öfter geändert als mein Streaming-Layout. Ich weiß nicht wieso, aber es macht mir wahnsinnig Spaß, immer wieder kleine Veränderungen daran vorzunehmen und zu schauen, was mir alles so einfällt.',
                'Außerdem ist alles daran selbst gestaltet. Jedes Mal. Das ist für mich auch ein kleines Zeichen gegen die Nutzung von AI und Ähnlichem. Alles ist selbst mit dem umgesetzt, was ich in Adobe Photoshop und After Effects weiß und kann. Also nichts Vorgefertigtes gekauft oder so.',
                '(Ich habe damals 2020–21 einfach Huebis Design geklont und, you know, habe noch Schulden zu begleichen oder so).'
            ],
            deeper: {
                title: 'Mehr über mich',
                content: [
                    'W.I.P.'
                ]
            }
        }
    },
    en: {
        bio: 'Hellouu, here you\'ll find all kinds of nonsense I shoot into the World Wide Web - 🦄',
        linksTab: 'Links',
        aboutTab: 'About',
        back: 'Back',
        share: 'Share profile',
        customization: 'Customize',
        theme: 'Mode',
        colorTheme: 'Color theme',
        lightMode: 'Light',
        darkMode: 'Dark',
        shareTheme: 'Share design',
        qrTitle: 'QR Code',
        qrCopy: 'Copy',
        qrShare: 'Share',
        copiedToast: 'Link copied!',
        sharedToast: 'Shared successfully!',

        spotlightKicker: 'Latest Video',
        spotlightSyncing: 'Checking latest video…',
        spotlightBadge: 'SPOTLIGHT',
        spotlightHeadline: 'Latest Video on YouTube',
        spotlightDesc: 'Play directly here or open in Cinema Mode.',
        spotlightPlay: 'Play video',
        spotlightPause: 'Pause',
        spotlightMute: 'Mute',
        spotlightPlayingBadge: 'Playing',
        spotlightCinema: 'Cinema',
        spotlightCinemaHint: 'Cinema Mode — press ESC to close',
        spotlightCopyLink: 'Copy link',
        spotlightOpenHint: 'Open on YouTube',
        spotlightCta: 'Watch on YouTube',

        twitchKicker: 'Livestreams',
        nowStreaming: 'LIVE',
        twitchOfflineBadge: 'OFFLINE',
        twitchOfflineDesc: 'Currently offline — drop a follow so you never miss the next stream!',
        watchLive: 'Watch live',
        twitchCta: 'Visit Twitch channel',

        discordKicker: 'Community',
        discordDesc: 'Hang out, play together, and get notified whenever a new stream or video drops.',
        discordCta: 'Join server',

        socialsKicker: 'Stay in the loop',
        socialsTitle: 'All Channels & Socials',
        socialsSub: 'Videos, clips, updates, and everything else right here:',

        about: {
            title: 'Hey, I\'m Fabi (aka ir_Fabi).',
            description: [
                'I\'ve been making content on the internet for around 6 years now (roughly since 2020). With ups and downs, active phases, and those classic "I\'m looking for a new meaning in life and just don\'t feel like doing YouTube right now" phases – a whole bunch of those, to be exact.',
                'During my time on YouTube and Twitch, I don\'t think I\'ve changed anything more often than my streaming layout. I don\'t know why, but I have way too much fun constantly tweaking little details and seeing what new ideas I can come up with.',
                'On top of that, every single bit of it is self-made. Every time. For me, that\'s also a small statement against using AI and similar shortcuts. Everything is built from scratch using what I know in Adobe Photoshop and After Effects – nothing pre-made or bought.',
                '(Back in 2020–21 I straight-up cloned Huebi\'s design and, you know, still have some karma to pay off or whatever).'
            ],
            deeper: {
                title: 'More about me',
                content: [
                    'W.I.P.'
                ]
            }
        }
    }
};

export function getLogoSvg(id, sizeClass = 'w-6 h-6') {
    switch (id) {
        case 'youtube':
        case 'spotlight':
            return `<img src="youtube.png" alt="YouTube" class="${sizeClass} object-contain pointer-events-none">`;
        case 'instagram':
            return `<img src="instagram.png" alt="Instagram" class="${sizeClass} object-contain pointer-events-none">`;
        case 'twitter':
            return `<img src="twitter.png" alt="X / Twitter" class="${sizeClass} object-contain pointer-events-none">`;
        case 'tiktok':
            return `<img src="tiktok.png" alt="TikTok" class="${sizeClass} object-contain pointer-events-none">`;
        case 'twitch':
            return `<img src="twitch.png" alt="Twitch" class="${sizeClass} object-contain pointer-events-none">`;
        case 'discord':
            return `<img src="discord.png" alt="Discord" class="${sizeClass} object-contain pointer-events-none">`;
        default:
            return `<i class="ph-bold ph-link text-lg pointer-events-none"></i>`;
    }
}
