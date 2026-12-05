"use strict";
/**
 * CricketMitra - YouTube Live URL Parser & Embed Helper
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.extractYouTubeVideoId = extractYouTubeVideoId;
exports.getYouTubeEmbedUrl = getYouTubeEmbedUrl;
function extractYouTubeVideoId(input) {
    const trimmed = input.trim();
    if (!trimmed)
        return null;
    // Raw 11-char YouTube video ID
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
        return trimmed;
    }
    try {
        const url = new URL(trimmed);
        const host = url.hostname.replace(/^www\./, '');
        if (host === 'youtu.be') {
            const id = url.pathname.split('/').filter(Boolean)[0];
            return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
        }
        if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
            const vParam = url.searchParams.get('v');
            if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) {
                return vParam;
            }
            const parts = url.pathname.split('/').filter(Boolean);
            // /live/<id>, /embed/<id>, /shorts/<id>
            if (parts.length >= 2 && ['live', 'embed', 'shorts'].includes(parts[0])) {
                const id = parts[1];
                return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
            }
        }
    }
    catch {
        return null;
    }
    return null;
}
function getYouTubeEmbedUrl(input) {
    const id = extractYouTubeVideoId(input);
    if (!id)
        return null;
    return `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1&playsinline=1`;
}
//# sourceMappingURL=youtubeHelper.js.map