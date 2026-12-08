(function () {
  "use strict";

  /* 1. Storage Helpers */
  const read = (key, fallback) => {
    try {
      const value = localStorage.getItem(key);
      return value === null ? fallback : JSON.parse(value);
    } catch (error) {
      console.error("KPako could not read:", key, error);
      return fallback;
    }
  };

  const write = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error("KPako could not save:", key, error);
      return false;
    }
  };

  /* 2. Video Cache */
  function normaliseVideo(video, kind) {
    if (!video) return null;

    const rawId = video.id && typeof video.id === "object"
      ? (video.id.videoId || video.id.id)
      : video.id;

    if (!rawId) return null;

    const snippet = video.snippet || {};
    const thumbs = video.thumbnails || snippet.thumbnails || {};
    const thumbnail =
      video.thumbnail ||
      thumbs.maxres?.url ||
      thumbs.high?.url ||
      thumbs.medium?.url ||
      thumbs.default?.url ||
      `https://i.ytimg.com/vi/${rawId}/hqdefault.jpg`;

    return {
      id: String(rawId),
      title: video.title || snippet.title || "Untitled video",
      thumbnail,
      kind: kind || video.kind || "video",
      channelTitle: video.channelTitle || snippet.channelTitle || "",
      channelId: video.channelId || snippet.channelId || "",
      seconds: video.seconds || video.durationSeconds || 0,
      views: video.views || video.statistics?.viewCount || 0,
      likes: video.likes || video.statistics?.likeCount || 0,
      description: video.description || snippet.description || "",
      savedAt: new Date().toISOString()
    };
  }

  function rememberVideos(videos, kind) {
    const cache = read("kpako_video_cache", {});
    const list = Array.isArray(videos) ? videos : [videos];

    list.forEach(video => {
      const normalised = normaliseVideo(video, kind);
      if (normalised) {
        cache[normalised.id] = {
          ...(cache[normalised.id] || {}),
          ...normalised
        };
      }
    });

    write("kpako_video_cache", cache);
  }

  function getVideo(id) {
    const cache = read("kpako_video_cache", {});
    return cache[String(id)] || null;
  }

  /* 3. Saved and Liked Videos */
  function getSavedVideos() {
    const ids = read("kpako_saved", []);
    const cache = read("kpako_video_cache", {});
    return (Array.isArray(ids) ? ids : [])
      .map(id => cache[String(id)])
      .filter(Boolean);
  }

  function getLegacyVideo(id, playlistCaches) {
    const videoCache = read(`kpako_video_${id}`, null);
    const cachedVideo = Array.isArray(videoCache?.data)
      ? videoCache.data.find(video => String(video.id) === id)
      : null;

    if (cachedVideo) return cachedVideo;

    for (const playlist of playlistCaches) {
      const playlistVideo = playlist.find(video => String(video.id) === id);
      if (playlistVideo) return playlistVideo;
    }

    return null;
  }

  function getLikedVideos() {
    const cache = read("kpako_video_cache", {});
    const reelLikes = read("kpako_reel_likes", []);
    const reactions = read("kpako_reactions", {});
    const likedIds = new Map();

    (Array.isArray(reelLikes) ? reelLikes : []).forEach(id => {
      likedIds.set(String(id), "reel");
    });

    Object.keys(reactions || {}).forEach(id => {
      if (reactions[id] === "like" && !likedIds.has(String(id))) {
        likedIds.set(String(id), "video");
      }
    });

    const playlistCaches = [];
    if ([...likedIds.keys()].some(id => !cache[id])) {
      for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index);
        if (!key || !key.startsWith("kpako_playlist_")) continue;

        const playlistCache = read(key, null);
        if (Array.isArray(playlistCache?.data)) {
          playlistCaches.push(playlistCache.data);
        }
      }
    }

    let cacheUpdated = false;
    const likedVideos = [];

    likedIds.forEach((kind, id) => {
      let video = cache[id];

      if (!video) {
        const legacyVideo = getLegacyVideo(id, playlistCaches);
        if (legacyVideo) {
          video = normaliseVideo(legacyVideo, kind);
          cache[id] = video;
          cacheUpdated = true;
        }
      }

      if (video) likedVideos.push(video);
    });

    if (cacheUpdated) write("kpako_video_cache", cache);
    return likedVideos;
  }

  /* 4. Upload Database */
  function openUploadsDB() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("This browser does not support IndexedDB."));
        return;
      }

      const request = indexedDB.open("kpako_uploads_db", 1);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("uploads")) {
          db.createObjectStore("uploads", { keyPath: "id" });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function getUploads() {
    const db = await openUploadsDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction("uploads", "readonly");
      const request = transaction.objectStore("uploads").getAll();

      request.onsuccess = () => {
        db.close();
        resolve((request.result || []).sort(
          (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
        ));
      };

      request.onerror = () => {
        db.close();
        reject(request.error);
      };
    });
  }

  window.KpakoData = {
    read,
    write,
    rememberVideos,
    getVideo,
    getSavedVideos,
    getLikedVideos,
    openUploadsDB,
    getUploads
  };
})();
