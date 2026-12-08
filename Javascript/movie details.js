
/* 1. Get the Selected Video */

const params = new URLSearchParams(window.location.search);
const videoId = params.get("id") || CONFIG.heroVideoId;


/* 2. Select Page Elements */

const playerEl = document.getElementById("player");
const titleEl = document.querySelector(".watch__title");

const channelLink = document.querySelector(".channel__name a");
const channelAvatar = document.querySelector(".channel__avatar");
const channelSubs = document.querySelector(".channel__subs");

const followBtn = document.getElementById("follow-btn");

const likeBtn = document.querySelector(".like");
const dislikeBtn = document.querySelector(".dislike");
const likeCount = document.getElementById("like-count");

const saveBtn = document.getElementById("save-btn");
const saveLabel = document.getElementById("save-label");

const shareBtn = document.getElementById("share-btn");
const shareLabel = document.getElementById("share-label");

const descMeta = document.querySelector(".desc__meta");
const descText = document.getElementById("desc-text");
const descCredits = document.querySelector(".desc__credits");

const commentForm = document.querySelector(".comment-form");
const commentInput = document.getElementById("cm");
const commentList = document.querySelector(".comment-list");
const commentCount = document.querySelector("#c-title span");
const commentAvatar = document.querySelector(".comment-avatar");

const upNextList = document.getElementById("up-next-list");

const menuBtn = document.querySelector(".menu-btn");

let video = null;
let channel = null;
let youtubeComments = [];
let youtubePlayer = null;
let youtubePlayerTimer = null;
let youtubeIframeApiPromise = null;


/* 3. Get the Current User */

function getCurrentUser() {
    let session = {};

    try {
        session = JSON.parse(localStorage.getItem("kpako_session")) || {};
    } catch (error) {
        session = {};
    }

    if (session.user) {
        session = session.user;
    }

    let name = session.name ||
        session.fullName ||
        session.username ||
        (session.email ? session.email.split("@")[0] : "Guest");

    let username = session.username || "";

    if (!username || username === name) {
        const baseUsername = name
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "");

        username = baseUsername + "_" + Math.floor(Math.random() * 90 + 10);

        session.username = username;

        try {
            localStorage.setItem("kpako_session", JSON.stringify(session));

            const users = JSON.parse(localStorage.getItem("kpako_users")) || [];

            if (Array.isArray(users)) {
                const userIndex = users.findIndex(function(user) {
                    return user.email && user.email === session.email;
                });

                if (userIndex !== -1) {
                    users[userIndex].username = username;
                    localStorage.setItem("kpako_users", JSON.stringify(users));
                }
            }
        } catch (error) {
            console.log("Username could not be saved.");
        }
    }

    return {
        name: name,
        username: username,
        initial: name.charAt(0).toUpperCase()
    };
}


/* 4. Update the Comment Avatar */

function updateCommentAvatar() {
    const user = getCurrentUser();

    if (commentAvatar) {
        commentAvatar.textContent = user.initial;
        commentAvatar.setAttribute("aria-label", user.name);
    }
}


/* 5. Custom YouTube Player Controls */

function formatPlayerTime(seconds) {
    const totalSeconds = Math.max(0, Math.floor(Number(seconds) || 0));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const remainingSeconds = totalSeconds % 60;

    if (hours > 0) {
        return hours + ":" +
            String(minutes).padStart(2, "0") + ":" +
            String(remainingSeconds).padStart(2, "0");
    }

    return minutes + ":" + String(remainingSeconds).padStart(2, "0");
}

function loadYouTubeIframeApi() {
    if (window.YT && window.YT.Player) {
        return Promise.resolve(window.YT);
    }

    if (youtubeIframeApiPromise) {
        return youtubeIframeApiPromise;
    }

    youtubeIframeApiPromise = new Promise(function(resolve, reject) {
        const previousReady = window.onYouTubeIframeAPIReady;

        window.onYouTubeIframeAPIReady = function() {
            try {
                if (typeof previousReady === "function") {
                    previousReady();
                }
            } finally {
                resolve(window.YT);
            }
        };

        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        script.async = true;
        script.onerror = function() {
            reject(new Error("The YouTube player controls could not be loaded."));
        };

        document.head.appendChild(script);
    });

    return youtubeIframeApiPromise;
}

function createPlayerControls() {
    return `
        <div class="player-controls" role="group" aria-label="Video controls">
            <input
                class="player-controls__seek"
                type="range"
                min="0"
                max="1"
                value="0"
                aria-label="Seek through video"
                disabled
            >

            <div class="player-controls__row">
                <button
                    class="player-controls__button"
                    type="button"
                    data-player-play
                    aria-label="Play"
                    disabled
                >
                    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M8 5v14l11-7z"></path>
                    </svg>
                </button>

                <div class="player-controls__volume">
                    <button
                        class="player-controls__button"
                        type="button"
                        data-player-mute
                        aria-label="Mute"
                        aria-pressed="false"
                        disabled
                    >
                        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M3 9v6h4l5 4V5L7 9zM16 9a5 5 0 0 1 0 6M18.5 6.5a9 9 0 0 1 0 11"></path>
                        </svg>
                    </button>

                    <input
                        class="player-controls__volume-range"
                        type="range"
                        min="0"
                        max="100"
                        value="100"
                        aria-label="Volume"
                        disabled
                    >
                </div>

                <span class="player-controls__time" aria-live="off">
                    <span data-player-current-time>0:00</span>
                    <span aria-hidden="true"> / </span>
                    <span data-player-duration>0:00</span>
                </span>

                <span class="player-controls__spacer"></span>
            </div>

            <span class="player-controls__status" role="status" aria-live="polite"></span>
        </div>
    `;
}

function buildEmbedUrl(id, showNativeControls) {
    const url = new URL(
        "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(id)
    );

    url.searchParams.set("controls", showNativeControls ? "1" : "0");
    url.searchParams.set("enablejsapi", "1");
    url.searchParams.set("playsinline", "1");
    url.searchParams.set("rel", "0");

    if (
        window.location.protocol === "http:" ||
        window.location.protocol === "https:"
    ) {
        url.searchParams.set("origin", window.location.origin);
    }

    return url.toString();
}

function updatePlayerControls(controls) {
    if (!youtubePlayer) {
        return;
    }

    const seekInput = controls.querySelector(".player-controls__seek");
    const volumeInput = controls.querySelector(".player-controls__volume-range");
    const currentTime = controls.querySelector("[data-player-current-time]");
    const durationText = controls.querySelector("[data-player-duration]");
    const playButton = controls.querySelector("[data-player-play]");
    const muteButton = controls.querySelector("[data-player-mute]");

    const duration = youtubePlayer.getDuration() || 0;
    const elapsed = youtubePlayer.getCurrentTime() || 0;
    const volume = youtubePlayer.getVolume();
    const isMuted = youtubePlayer.isMuted() || volume === 0;
    const isPlaying = youtubePlayer.getPlayerState() === 1;

    if (duration > 0) {
        seekInput.max = String(duration);
    }

    if (document.activeElement !== seekInput) {
        seekInput.value = String(Math.min(elapsed, duration || elapsed));
    }

    const progress = duration > 0 ? (elapsed / duration) * 100 : 0;
    seekInput.style.setProperty("--player-progress", progress + "%");
    currentTime.textContent = formatPlayerTime(elapsed);
    durationText.textContent = formatPlayerTime(duration);
    volumeInput.value = String(volume);

    playButton.setAttribute("aria-label", isPlaying ? "Pause" : "Play");
    playButton.innerHTML = isPlaying
        ? `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"></path></svg>`
        : `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"></path></svg>`;

    muteButton.setAttribute("aria-label", isMuted ? "Unmute" : "Mute");
    muteButton.setAttribute("aria-pressed", isMuted);
    muteButton.innerHTML = isMuted
        ? `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9zM16 9l5 6M21 9l-5 6"></path></svg>`
        : `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9zM16 9a5 5 0 0 1 0 6M18.5 6.5a9 9 0 0 1 0 11"></path></svg>`;
}

function initializePlayerControls() {
    const iframe = playerEl.querySelector("#movie-youtube-player");
    const controls = playerEl.querySelector(".player-controls");
    const status = controls.querySelector(".player-controls__status");
    const playButton = controls.querySelector("[data-player-play]");
    const muteButton = controls.querySelector("[data-player-mute]");
    const seekInput = controls.querySelector(".player-controls__seek");
    const volumeInput = controls.querySelector(".player-controls__volume-range");

    playButton.addEventListener("click", function() {
        if (youtubePlayer.getPlayerState() === 1) {
            youtubePlayer.pauseVideo();
        } else {
            youtubePlayer.playVideo();
        }
    });

    muteButton.addEventListener("click", function() {
        if (youtubePlayer.isMuted() || youtubePlayer.getVolume() === 0) {
            if (youtubePlayer.getVolume() === 0) {
                youtubePlayer.setVolume(50);
            }

            youtubePlayer.unMute();
        } else {
            youtubePlayer.mute();
        }

        updatePlayerControls(controls);
    });

    seekInput.addEventListener("input", function() {
        const duration = youtubePlayer.getDuration() || 0;
        const previewTime = Number(seekInput.value);
        const progress = duration > 0 ? (previewTime / duration) * 100 : 0;

        seekInput.style.setProperty("--player-progress", progress + "%");
        controls.querySelector("[data-player-current-time]").textContent =
            formatPlayerTime(previewTime);
    });

    seekInput.addEventListener("change", function() {
        youtubePlayer.seekTo(Number(seekInput.value), true);
    });

    volumeInput.addEventListener("input", function() {
        const volume = Number(volumeInput.value);

        youtubePlayer.setVolume(volume);

        if (volume === 0) {
            youtubePlayer.mute();
        } else {
            youtubePlayer.unMute();
        }

        updatePlayerControls(controls);
    });

    loadYouTubeIframeApi()
        .then(function(YT) {
            if (!iframe.isConnected) {
                return;
            }

            youtubePlayer = new YT.Player(iframe, {
                events: {
                    onReady: function(event) {
                        youtubePlayer = event.target;

                        controls
                            .querySelectorAll("button, input")
                            .forEach(function(control) {
                                control.disabled = false;
                            });

                        updatePlayerControls(controls);
                        youtubePlayerTimer = window.setInterval(function() {
                            updatePlayerControls(controls);
                        }, 500);
                    },
                    onStateChange: function() {
                        updatePlayerControls(controls);
                    },
                    onError: function(event) {
                        status.textContent =
                            "This video cannot be played in the embedded player.";
                        console.error("YouTube player error:", event.data);
                    }
                }
            });
        })
        .catch(function(error) {
            console.error("Custom player controls could not be initialized:", error);

            if (iframe.isConnected) {
                iframe.src = buildEmbedUrl(video.id, true);
                controls.remove();
            }
        });
}


/* 6. Display the Video Player */

function showPlayer() {
    if (video.embeddable === false) {
        playerEl.innerHTML = `
            <p class="player__msg">
                This video cannot be played here.
                <a
                    href="https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}"
                    target="_blank"
                    rel="noopener"
                >
                    Watch on YouTube
                </a>
            </p>
        `;
        return;
    }

    playerEl.innerHTML = `
        <iframe
            id="movie-youtube-player"
            src="${escapeHtml(buildEmbedUrl(video.id, false))}"
            title="${escapeHtml(video.title)}"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowfullscreen
            referrerpolicy="strict-origin-when-cross-origin"
        ></iframe>
        ${createPlayerControls()}
    `;

    initializePlayerControls();
}


/* 7. Display Movie and Creator Information */

function showInfo() {
    document.title = video.title + " | Kpako";

    titleEl.textContent = video.title;

    channelLink.textContent = video.channelTitle || "Unknown Creator";

    channelLink.href =
        "creator profile.html?id=" + encodeURIComponent(video.channelId);

    channelAvatar.href =
        "creator profile.html?id=" + encodeURIComponent(video.channelId);

    if (channel && channel.avatar) {
        channelAvatar.style.backgroundImage =
            "url('" + channel.avatar + "')";
    }

    if (channel) {
        let subscriberText = "";

        if (channel.subscribers !== null && channel.subscribers !== undefined) {
            subscriberText = formatCount(channel.subscribers) + " Subscribers";
        }

        if (channel.videoCount) {
            if (subscriberText !== "") {
                subscriberText += " · ";
            }

            subscriberText += channel.videoCount + " Videos";
        }

        channelSubs.textContent = subscriberText || "Kpako Creator";
    } else {
        channelSubs.textContent = "Kpako Creator";
    }
}


/* 8. Follow and Unfollow Creator */

function getFollowing() {
    const following = Store.get("kpako_following", []);

    return Array.isArray(following) ? following : [];
}

function paintFollowButton() {
    const following = getFollowing();

    followBtn.textContent = following.includes(video.channelId)
        ? "Following"
        : "Follow";
}

followBtn.addEventListener("click", function() {
    if (!video) return;

    const following = getFollowing();
    const index = following.indexOf(video.channelId);

    if (index === -1) {
        following.push(video.channelId);
    } else {
        following.splice(index, 1);
    }

    Store.set("kpako_following", following);
    paintFollowButton();
});


/* 9. Like and Dislike Videos */

function getReactions() {
    const reactions = Store.get("kpako_reactions", {});

    if (reactions && typeof reactions === "object" && !Array.isArray(reactions)) {
        return reactions;
    }

    return {};
}

function getReaction() {
    return getReactions()[videoId] || "";
}

function setReaction(reaction) {
    const reactions = getReactions();

    if (reaction) {
        reactions[videoId] = reaction;
    } else {
        delete reactions[videoId];
    }

    Store.set("kpako_reactions", reactions);
}

function paintReaction() {
    const reaction = getReaction();
    let displayedLikes = Number(video.likes) || 0;

    if (reaction === "like") {
        displayedLikes++;
    }

    likeCount.textContent = formatCount(displayedLikes);

    likeBtn.setAttribute("aria-pressed", reaction === "like");
    dislikeBtn.setAttribute("aria-pressed", reaction === "dislike");

    const likeIcon = likeBtn.querySelector("use");
    const dislikeIcon = dislikeBtn.querySelector("use");

    if (likeIcon) {
        likeIcon.setAttribute(
            "href",
            reaction === "like" ? "#i-like-filled" : "#i-like"
        );
    }

    if (dislikeIcon) {
        dislikeIcon.setAttribute(
            "href",
            reaction === "dislike" ? "#i-dislike-filled" : "#i-dislike"
        );
    }
}

likeBtn.addEventListener("click", function() {
    if (!video) return;

    const nextReaction = getReaction() === "like" ? "" : "like";

    if (nextReaction === "like") {
        KpakoData.rememberVideos(video, "video");
    }

    setReaction(nextReaction);
    paintReaction();
});

dislikeBtn.addEventListener("click", function() {
    if (!video) return;

    setReaction(getReaction() === "dislike" ? "" : "dislike");
    paintReaction();
});


/* 10. Save Video to Library */

function paintSaveButton() {
    const saved = isSaved(videoId);
    const saveIcon = saveBtn.querySelector("use");

    if (saved) {
        saveLabel.textContent = "Saved to Library";
        saveBtn.setAttribute("aria-pressed", "true");

        if (saveIcon) {
            saveIcon.setAttribute("href", "#i-bookmark-filled");
        }
    } else {
        saveLabel.textContent = "Save to Library";
        saveBtn.setAttribute("aria-pressed", "false");

        if (saveIcon) {
            saveIcon.setAttribute("href", "#i-bookmark");
        }
    }
}

saveBtn.addEventListener("click", function() {
    if (!video) return;

    KpakoData.rememberVideos(video, "video");
    toggleSaved(videoId);
    paintSaveButton();
});


/* 11. Share Video Link */

shareBtn.addEventListener("click", async function() {
    try {
        await navigator.clipboard.writeText(window.location.href);
        shareLabel.textContent = "Link Copied!";
    } catch (error) {
        shareLabel.textContent = "Copy link from address bar";
    }

    setTimeout(function() {
        shareLabel.textContent = "Share";
    }, 2000);
});


/* 12. Display Movie Description */

function showDescription() {
    const views = Number(video.views) || 0;
    const publishedDate = new Date(video.publishedAt);

    let dateText = "";

    if (!isNaN(publishedDate.getTime())) {
        dateText = publishedDate.toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }

    descMeta.textContent =
        views.toLocaleString() +
        " views" +
        (dateText ? " · Published " + dateText : "");

    descText.textContent =
        video.description || "No description available.";

    const tags = Array.isArray(video.tags) ? video.tags : [];

    for (let i = 0; i < Math.min(tags.length, 3); i++) {
        const tag = document.createElement("span");
        tag.className = "tag";
        tag.textContent = "#" + tags[i].replace(/\s+/g, "");
        descMeta.appendChild(tag);
    }

    const cast = parseCast(video.description);
    const music = parseMusic(video.description);

    let creditsHTML = "";

    if (cast) {
        creditsHTML += `<span><b>Starring:</b> ${escapeHtml(cast)}</span>`;
    }

    if (music) {
        creditsHTML += `<span><b>Music &amp; Score:</b> ${escapeHtml(music)}</span>`;
    }

    descCredits.innerHTML = creditsHTML;
    descCredits.hidden = creditsHTML === "";
}


/* 13. Local Comment Helpers */

function commentsKey() {
    return "kpako_comments_" + videoId;
}

function getComments() {
    const comments = Store.get(commentsKey(), []);

    return Array.isArray(comments) ? comments : [];
}

function timeAgo(timestamp) {
    const minutes = Math.floor((Date.now() - timestamp) / 60000);

    if (minutes < 1) return "Just now";

    if (minutes < 60) {
        return minutes + (minutes === 1 ? " minute ago" : " minutes ago");
    }

    const hours = Math.floor(minutes / 60);

    if (hours < 24) {
        return hours + (hours === 1 ? " hour ago" : " hours ago");
    }

    const days = Math.floor(hours / 24);

    return days + (days === 1 ? " day ago" : " days ago");
}


/* 14. Create Local Comment Cards */

function localCommentItem(comment) {
    const name = comment.name || "Guest";
    const username = comment.username ||
        name.toLowerCase().replace(/[^a-z0-9]/g, "");

    const initial = comment.initial ||
        name.charAt(0).toUpperCase();

    const timestamp = comment.time || Date.now();

    return `
        <li class="c-item">
            <span class="avatar comment-avatar" aria-hidden="true">
                ${escapeHtml(initial)}
            </span>

            <div>
                <p class="c-head">
                    <strong>@${escapeHtml(username)}</strong>
                    <time>${timeAgo(timestamp)}</time>
                </p>

                <p class="c-text">${escapeHtml(comment.text || comment.message || "")}</p>
            </div>
        </li>
    `;
}


/* 15. Load YouTube Comments */

async function loadYouTubeComments() {
    try {
        const response = await youtubeGet("commentThreads", {
            part: "snippet",
            videoId: videoId,
            maxResults: 30,
            order: "relevance",
            textFormat: "plainText"
        });

        youtubeComments = response.items.map(function(item) {
            const comment = item.snippet.topLevelComment.snippet;

            return {
                name: comment.authorDisplayName || "YouTube User",
                username: comment.authorDisplayName || "YouTube User",
                text: comment.textDisplay || "",
                image: comment.authorProfileImageUrl || "",
                time: new Date(comment.publishedAt).getTime(),
                source: "youtube"
            };
        });

    } catch (error) {
        youtubeComments = [];
        console.log("YouTube comments are unavailable.");
    }
}


/* 16. Create YouTube Comment Cards */

function youtubeCommentItem(comment) {
    const avatar = comment.image
        ? `<img class="avatar" src="${escapeHtml(comment.image)}" alt="">`
        : `<span class="avatar comment-avatar">${escapeHtml(comment.name.charAt(0).toUpperCase())}</span>`;

    return `
        <li class="c-item">
            ${avatar}

            <div>
                <p class="c-head">
                    <strong>${escapeHtml(comment.name)}</strong>
                    <time>${timeAgo(comment.time)}</time>
                </p>

                <p class="c-text">${escapeHtml(comment.text)}</p>
            </div>
        </li>
    `;
}


/* 17. Display Combined Comments */

function renderComments() {
    const localComments = getComments();

    const allComments = [
        ...localComments.map(function(comment) {
            return {
                ...comment,
                source: "kpako"
            };
        }),
        ...youtubeComments
    ];

    allComments.sort(function(a, b) {
        return (b.time || 0) - (a.time || 0);
    });

    commentCount.textContent = "(" + allComments.length + ")";

    if (allComments.length === 0) {
        commentList.innerHTML = `
            <li class="c-text">
                No comments yet. Be the first to drop your punchline!
            </li>
        `;
        return;
    }

    let commentsHTML = "";

    for (let i = 0; i < allComments.length; i++) {
        if (allComments[i].source === "youtube") {
            commentsHTML += youtubeCommentItem(allComments[i]);
        } else {
            commentsHTML += localCommentItem(allComments[i]);
        }
    }

    commentList.innerHTML = commentsHTML;
}


/* 18. Add a New Kpako Comment */

commentForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const text = commentInput.value.trim();

    if (text === "") {
        commentInput.focus();
        return;
    }

    const user = getCurrentUser();
    const comments = getComments();

    comments.unshift({
        name: user.name,
        username: user.username,
        initial: user.initial,
        text: text,
        time: Date.now()
    });

    Store.set(commentsKey(), comments);

    commentForm.reset();
    renderComments();
});


/* 19. Create a Recommended Video Card */

function upNextCard(item) {
    const thumbnail = item.thumbnail ||
        "https://i.ytimg.com/vi/" + encodeURIComponent(item.id) + "/hqdefault.jpg";

    const creator = item.channelTitle || "Unknown Creator";

    return `
        <a
            class="up-next__card"
            href="movie%20details.html?id=${encodeURIComponent(item.id)}"
        >
            <span class="up-next__thumb">
                <img
                    src="${escapeHtml(thumbnail)}"
                    alt="${escapeHtml(item.title)}"
                    loading="lazy"
                >

                <span class="up-next__duration">
                    ${formatDuration(item.seconds)}
                </span>
            </span>

            <span class="up-next__details">
                <h3>${escapeHtml(item.title)}</h3>

                <p class="up-next__creator">
                    ${escapeHtml(creator)}
                </p>

                <p class="up-next__views">
                    ${formatViews(item.views)}
                </p>
            </span>
        </a>
    `;
}


/* 20. Load Recommended Videos */

async function showUpNext() {
    upNextList.innerHTML = `
        <p class="up-next__status">Loading recommendations...</p>
    `;

    const movies = await loadAllMovies();
    const recommendations = [];

    for (let i = 0; i < movies.length; i++) {
        if (movies[i].id !== videoId) {
            recommendations.push(movies[i]);
        }
    }

    recommendations.sort(function(a, b) {
        return b.views - a.views;
    });

    const topRecommendations = recommendations.slice(0, 6);

    if (topRecommendations.length === 0) {
        upNextList.innerHTML = `
            <p class="up-next__status">
                No recommendations available right now.
            </p>
        `;
        return;
    }

    let recommendationsHTML = "";

    for (let i = 0; i < topRecommendations.length; i++) {
        recommendationsHTML += upNextCard(topRecommendations[i]);
    }

    upNextList.innerHTML = recommendationsHTML;
}


/* 21. Hamburger Menu */

if (menuBtn) {
    menuBtn.setAttribute("aria-controls", "site-nav");
    menuBtn.setAttribute("aria-expanded", "false");

    menuBtn.addEventListener("click", function() {
        const isOpen = document.body.classList.toggle("sidebar-open");

        menuBtn.setAttribute("aria-expanded", isOpen);
        menuBtn.setAttribute(
            "aria-label",
            isOpen ? "Close navigation menu" : "Open navigation menu"
        );
    });
}

document.addEventListener("click", function(event) {
    const sidebar = document.getElementById("site-nav");

    if (
        document.body.classList.contains("sidebar-open") &&
        sidebar &&
        !sidebar.contains(event.target) &&
        !menuBtn.contains(event.target)
    ) {
        document.body.classList.remove("sidebar-open");
        menuBtn.setAttribute("aria-expanded", "false");
        menuBtn.setAttribute("aria-label", "Open navigation menu");
    }
});

document.addEventListener("keydown", function(event) {
    if (event.key === "Escape") {
        document.body.classList.remove("sidebar-open");

        if (menuBtn) {
            menuBtn.setAttribute("aria-expanded", "false");
            menuBtn.setAttribute("aria-label", "Open navigation menu");
        }
    }
});


/* 22. Start the Watch Page */

async function startWatch() {
    updateCommentAvatar();

    try {
        video = await loadVideo(videoId);

        if (!video) {
            throw new Error("We could not find this video.");
        }

        if (video.channelId) {
            channel = await loadChannel(video.channelId);
        }

        showPlayer();
        showInfo();

        paintFollowButton();
        paintReaction();
        paintSaveButton();

        showDescription();

        await loadYouTubeComments();
        renderComments();

        showUpNext().catch(function() {
            upNextList.innerHTML = `
                <p class="up-next__status">
                    Recommendations could not be loaded.
                </p>
            `;
        });

    } catch (error) {
        playerEl.innerHTML = `
            <p class="player__msg">
                ${escapeHtml(error.message)}
            </p>
        `;

        titleEl.textContent = "Video unavailable";

        descText.textContent =
            "We could not load this video. Please try again.";

        upNextList.innerHTML = `
            <p class="up-next__status">
                Recommendations are unavailable.
            </p>
        `;
    }
}

startWatch();
