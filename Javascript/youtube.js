'use strict';

/* 1. YouTube API Settings */

const YT_API = 'https://www.googleapis.com/youtube/v3';
const CACHE_MINUTES = 60;


/* 2. Make YouTube API Requests */

async function youtubeGet(endpoint, params = {}) {
    const urlParams = new URLSearchParams({
        ...params,
        key: CONFIG.apiKey
    });

    const response = await fetch(`${YT_API}/${endpoint}?${urlParams}`);
    const data = await response.json();

    if (!response.ok) {
        const message = data.error?.message || 'Something went wrong.';

        throw new Error(message);
    }

    return data;
}


/* 3. Cache Functions */

function getCache(key) {
    const savedData = Store.get(key, null);

    if (!savedData || !savedData.savedAt || !savedData.data) {
        return null;
    }

    const currentTime = Date.now();
    const savedTime = savedData.savedAt;
    const cacheTime = CACHE_MINUTES * 60 * 1000;

    if (currentTime - savedTime > cacheTime) {
        return null;
    }

    return savedData.data;
}

function saveCache(key, data) {
    Store.set(key, {
        data: data,
        savedAt: Date.now()
    });
}


/* 4. Format Video Information */

function normalizeVideo(item) {
    const snippet = item.snippet || {};
    const details = item.contentDetails || {};
    const statistics = item.statistics || {};
    const status = item.status || {};

    const thumbnail =
        snippet.thumbnails?.maxres?.url ||
        snippet.thumbnails?.high?.url ||
        snippet.thumbnails?.medium?.url ||
        snippet.thumbnails?.default?.url ||
        '';

    return {
        id: item.id?.videoId || item.id || '',
        title: snippet.title || 'Untitled video',
        description: snippet.description || '',
        channelId: snippet.channelId || '',
        channelTitle: snippet.channelTitle || 'Unknown creator',
        publishedAt: snippet.publishedAt || '',
        thumbnail: thumbnail,
        seconds: parseDuration(details.duration || 'PT0S'),
        views: Number(statistics.viewCount || 0),
        likes: Number(statistics.likeCount || 0),
        tags: snippet.tags || [],
        embeddable: status.embeddable !== false
    };
}


/* 5. Format Creator Information */

function normalizeChannel(item) {
    const snippet = item.snippet || {};
    const statistics = item.statistics || {};

    const avatar =
        snippet.thumbnails?.high?.url ||
        snippet.thumbnails?.medium?.url ||
        snippet.thumbnails?.default?.url ||
        '';

    return {
        id: item.id || '',
        title: snippet.title || 'Unknown creator',
        avatar: avatar,
        subscribers: Number(statistics.subscriberCount || 0),
        videoCount: Number(statistics.videoCount || 0)
    };
}


/* 6. Convert Video Duration */

function parseDuration(duration) {
    const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);

    if (!match) {
        return 0;
    }

    const hours = Number(match[1] || 0);
    const minutes = Number(match[2] || 0);
    const seconds = Number(match[3] || 0);

    return (hours * 3600) + (minutes * 60) + seconds;
}


/* 7. Get Video IDs From a Playlist */

async function fetchPlaylistIds(playlistId) {
    let videoIds = [];
    let nextPageToken = '';

    do {
        const params = {
            part: 'snippet',
            playlistId: playlistId,
            maxResults: 50
        };

        if (nextPageToken) {
            params.pageToken = nextPageToken;
        }

        const data = await youtubeGet('playlistItems', params);

        for (const item of data.items || []) {
            const videoId = item.snippet?.resourceId?.videoId;

            if (videoId) {
                videoIds.push(videoId);
            }
        }

        nextPageToken = data.nextPageToken || '';

    } while (nextPageToken);

    return videoIds;
}


/* 8. Get Video Details */

async function fetchVideos(videoIds) {
    let videos = [];

    for (let i = 0; i < videoIds.length; i += 50) {
        const batch = videoIds.slice(i, i + 50);

        const data = await youtubeGet('videos', {
            part: 'snippet,contentDetails,statistics,status',
            id: batch.join(','),
            maxResults: 50
        });

        for (const item of data.items || []) {
            videos.push(normalizeVideo(item));
        }
    }

    return videos;
}


/* 9. Get Creator Details */

async function fetchChannels(channelIds) {
    const uniqueIds = [];

    for (const id of channelIds) {
        if (id && !uniqueIds.includes(id)) {
            uniqueIds.push(id);
        }
    }

    let channels = [];

    for (let i = 0; i < uniqueIds.length; i += 50) {
        const batch = uniqueIds.slice(i, i + 50);

        const data = await youtubeGet('channels', {
            part: 'snippet,statistics',
            id: batch.join(','),
            maxResults: 50
        });

        for (const item of data.items || []) {
            const channel = normalizeChannel(item);

            channels.push(channel);

            saveCache(`kpako_channel_${channel.id}`, channel);
        }
    }

    return channels;
}


/* 10. Add Creator Pictures to Videos */

async function addChannelDetails(videos) {
    const channelIds = [];

    for (const video of videos) {
        if (video.channelId) {
            channelIds.push(video.channelId);
        }
    }

    const channels = await fetchChannels(channelIds);

    for (const video of videos) {
        for (const channel of channels) {
            if (video.channelId === channel.id) {
                video.channelAvatar = channel.avatar;
                video.channelTitle = channel.title;
                break;
            }
        }
    }

    return videos;
}


/* 11. Load a Playlist */

async function loadPlaylist(playlistId, category, onError) {
    const cacheKey = `kpako_playlist_${playlistId}`;

    try {
        let videos = getCache(cacheKey);

        if (!videos) {
            const videoIds = await fetchPlaylistIds(playlistId);

            videos = await fetchVideos(videoIds);

            videos = videos.filter(function (video) {
                return video.embeddable;
            });

            saveCache(cacheKey, videos);
        }

        videos = await addChannelDetails(videos);

        for (const video of videos) {
            video.category = category;
        }

        return videos;

    } catch (error) {
        console.error(`Could not load playlist ${playlistId}:`, error);
        if (typeof onError === 'function') {
            onError(error, playlistId);
        }
        return [];
    }
}


/* 12. Load All Movie Categories */

async function loadAllMovies(onError) {
    let allMovies = [];

    for (const category in CONFIG.playlists) {
        const playlistId = CONFIG.playlists[category];

        const videos = await loadPlaylist(playlistId, category, onError);

        allMovies = allMovies.concat(videos);
    }

    return allMovies;
}


/* 13. Load Reels */

async function loadReels(onError) {
    return await loadPlaylist(CONFIG.reelsPlaylist, 'reels', onError);
}


/* 14. Load One Video */

async function loadVideo(videoId) {
    try {
        const cacheKey = `kpako_video_${videoId}`;

        let videos = getCache(cacheKey);

        if (!videos) {
            videos = await fetchVideos([videoId]);

            saveCache(cacheKey, videos);
        }

        if (videos.length === 0) {
            return null;
        }

        videos = await addChannelDetails(videos);

        return videos[0];

    } catch (error) {
        console.error('Could not load video:', error);
        return null;
    }
}


/* 15. Load a Creator by Channel ID */

async function loadChannel(channelId) {
    try {
        const cacheKey = `kpako_channel_${channelId}`;

        let channel = getCache(cacheKey);

        if (!channel) {
            const channels = await fetchChannels([channelId]);

            channel = channels[0] || null;

            if (channel) {
                saveCache(cacheKey, channel);
            }
        }

        return channel;

    } catch (error) {
        console.error('Could not load creator:', error);
        return null;
    }
}


/* 16. Load a Creator by Handle */

async function loadChannelByHandle(handle) {
    try {
        const cleanHandle = handle.replace('@', '');

        const data = await youtubeGet('channels', {
            part: 'snippet,statistics',
            forHandle: cleanHandle
        });

        if (!data.items || data.items.length === 0) {
            return null;
        }

        const channel = normalizeChannel(data.items[0]);

        saveCache(`kpako_channel_${channel.id}`, channel);

        return channel;

    } catch (error) {
        console.error(`Could not load creator @${handle}:`, error);
        return null;
    }
}


/* 17. Find a Line in a Video Description */

function findLine(description, label) {
    const lines = description.split('\n');

    for (const line of lines) {
        if (line.toLowerCase().includes(label.toLowerCase())) {
            return line;
        }
    }

    return '';
}


/* 18. Get Cast Information */

function parseCast(description) {
    const line = findLine(description, 'cast');

    if (!line) {
        return '';
    }

    return line
        .replace(/cast\s*[:\-]\s*/i, '')
        .trim();
}


/* 19. Get Music Information */

function parseMusic(description) {
    const line = findLine(description, 'music');

    if (!line) {
        return '';
    }

    return line
        .replace(/music\s*[:\-]\s*/i, '')
        .trim();
}
