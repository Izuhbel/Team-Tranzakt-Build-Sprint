/* 1. Page Elements */
const followingStatus = document.getElementById("following-status");
const followingEmpty = document.getElementById("following-empty");
const followingCreatorsSection = document.getElementById("following-creators-section");
const followingCreatorsList = document.getElementById("following-creators");
const videosSection = document.getElementById("following-videos-section");
const reelsSection = document.getElementById("following-reels-section");
const videosGrid = document.getElementById("following-videos");
const reelsRow = document.getElementById("following-reels");

/* 1.1 Mobile Navigation */
const menuButton = document.querySelector(".menu-btn");
const sidebar = document.getElementById("site-nav");

if (menuButton && sidebar) {
    menuButton.setAttribute("aria-expanded", "false");

    menuButton.addEventListener("click", () => {
        const isOpen = sidebar.classList.toggle("is-open");
        menuButton.setAttribute("aria-expanded", String(isOpen));
    });

    sidebar.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", () => {
            sidebar.classList.remove("is-open");
            menuButton.setAttribute("aria-expanded", "false");
        });
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            sidebar.classList.remove("is-open");
            menuButton.setAttribute("aria-expanded", "false");
        }
    });
}

/* 2. Formatting Helpers */
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function formatViews(value) {
    const views = Number(value) || 0;

    if (views >= 1000000) {
        return (views / 1000000).toFixed(1).replace(".0", "") + "M views";
    }

    if (views >= 1000) {
        return Math.round(views / 1000) + "K views";
    }

    return views + " views";
}

function formatDuration(value) {
    const seconds = Number(value) || 0;
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;
    const paddedSeconds = remainingSeconds < 10
        ? "0" + remainingSeconds
        : String(remainingSeconds);

    if (hours > 0) {
        const paddedMinutes = minutes < 10 ? "0" + minutes : String(minutes);
        return hours + "h " + paddedMinutes + "m";
    }

    return minutes + ":" + paddedSeconds;
}

function getThumbnail(video) {
    if (video.thumbnail) return video.thumbnail;

    const thumbnails = video.thumbnails || {};
    return thumbnails.maxres?.url ||
        thumbnails.high?.url ||
        thumbnails.medium?.url ||
        thumbnails.default?.url ||
        (video.id
            ? "https://i.ytimg.com/vi/" + encodeURIComponent(video.id) + "/hqdefault.jpg"
            : "");
}

/* 3. Creator Cards */
function creatorInitials(name) {
    const words = String(name || "Creator").trim().split(/\s+/);
    const initials = words.length > 1
        ? words[0][0] + words[1][0]
        : words[0].slice(0, 2);

    return (initials || "C").toUpperCase();
}

function creatorAvatar(video, creator, className) {
    const avatar = video.channelAvatar
        ? `<img src="${escapeHTML(video.channelAvatar)}" alt="" loading="lazy">`
        : `<span>${escapeHTML(creatorInitials(creator))}</span>`;

    return `<span class="${className}">${avatar}</span>`;
}

function followedCreatorCard(channelId, channel) {
    const name = channel && channel.title
        ? channel.title
        : "Creator";
    const avatar = channel && channel.avatar
        ? `<img src="${escapeHTML(channel.avatar)}" alt="" loading="lazy">`
        : `<span aria-hidden="true">${escapeHTML(creatorInitials(name))}</span>`;

    return `
        <a
            class="following-creator"
            role="listitem"
            href="creator%20profile.html?id=${encodeURIComponent(channelId)}"
            aria-label="View ${escapeHTML(name)}'s profile"
        >
            <span class="following-creator__avatar" aria-hidden="true">
                ${avatar}
            </span>
            <span class="following-creator__name">${escapeHTML(name)}</span>
        </a>
    `;
}

/* 4. Content Cards and Empty States */
function movieCard(video) {
    const title = escapeHTML(video.title);
    const thumbnail = escapeHTML(getThumbnail(video));
    const creator = video.channelTitle || "Unknown Creator";
    const creatorHTML = creatorAvatar(video, creator, "movie-card__avatar");

    return `
        <div>
            <article class="movie-card" data-category="${escapeHTML(video.category)}">
                <a class="movie-card__link"
                   href="movie%20details.html?id=${encodeURIComponent(video.id)}">
                    <span class="thumb">
                        <img src="${thumbnail}" alt="${title}" loading="lazy">
                        <span class="duration">${formatDuration(video.seconds)}</span>
                    </span>
                    <div class="movie-card__body">
                        <h3>${title}</h3>
                        <div class="movie-card__creator">
                            ${creatorHTML}
                            <span class="movie-card__creator-name">${escapeHTML(creator)}</span>
                        </div>
                        <div class="movie-card__meta">
                            <span>
                                <svg class="icon" aria-hidden="true"><use href="#i-eye"></use></svg>
                                ${formatViews(video.views)}
                            </span>
                            <span class="movie-card__likes">
                                &hearts; ${formatViews(video.likes).replace(" views", "")}
                            </span>
                        </div>
                    </div>
                </a>
            </article>
        </div>`;
}

function reelCard(video) {
    const title = escapeHTML(video.title);
    const thumbnail = escapeHTML(getThumbnail(video));
    const creator = video.channelTitle || "Unknown Creator";

    return `
        <article class="reel-card">
            <a href="reels%20feed.html?id=${encodeURIComponent(video.id)}"
               aria-label="Watch reel: ${title}">
                <span class="thumb">
                    <img src="${thumbnail}" alt="${title}" loading="lazy">
                    <span class="views">
                        <svg class="icon" aria-hidden="true"><use href="#i-eye"></use></svg>
                        ${formatViews(video.views).replace(" views", "")}
                    </span>
                </span>
                <div class="reel-card__info">
                    <div class="reel-card__creator">
                        ${creatorAvatar(video, creator, "reel-card__avatar")}
                        <p>${escapeHTML(creator)}</p>
                    </div>
                    <p>${title}</p>
                </div>
            </a>
        </article>`;
}

function showEmptyState(message, actionHref, actionLabel) {
    followingStatus.hidden = true;
    followingEmpty.textContent = "";

    const description = document.createElement("p");
    description.textContent = message;
    followingEmpty.appendChild(description);

    if (actionHref && actionLabel) {
        const link = document.createElement("a");
        link.className = "btn btn--primary";
        link.href = actionHref;
        link.textContent = actionLabel;
        followingEmpty.appendChild(link);
    }

    followingEmpty.hidden = false;
}

/* 5. Session and Feed Loading */
function currentSessionUser() {
    const session = Store.get("kpako_session", null);
    return session && session.user ? session.user : session;
}

async function loadFollowingContent() {
    followingStatus.hidden = false;
    followingStatus.textContent = "Loading content from creators you follow...";
    followingEmpty.hidden = true;
    followingCreatorsSection.hidden = true;
    followingCreatorsList.innerHTML = "";
    videosSection.hidden = true;
    reelsSection.hidden = true;

    const user = currentSessionUser();
    if (!user || (!user.id && !user.email)) {
        showEmptyState(
            "Sign in to see videos and Reels from creators you follow.",
            "sign%20in.html",
            "Sign In"
        );
        return;
    }

    const following = Store.get("kpako_following", []);
    const followedChannelIds = new Set(
        (Array.isArray(following) ? following : [])
            .map(channelId => String(channelId).trim())
            .filter(Boolean)
    );

    if (followedChannelIds.size === 0) {
        showEmptyState(
            "You are not following any creators yet. Follow creators to see their videos and Reels here.",
            "reels%20feed.html",
            "Browse Reels"
        );
        return;
    }

    try {
        const loadErrors = [];
        const reportLoadError = error => loadErrors.push(error);
        const [movies, reels] = await Promise.all([
            loadAllMovies(reportLoadError),
            loadReels(reportLoadError)
        ]);

        const creatorDetails = new Map();
        for (const video of [...movies, ...reels]) {
            const channelId = String(video.channelId || "").trim();
            if (!channelId) continue;

            const current = creatorDetails.get(channelId) || {};
            creatorDetails.set(channelId, {
                id: channelId,
                title: video.channelTitle || current.title || "Creator",
                avatar: video.channelAvatar || current.avatar || ""
            });
        }

        const missingCreatorIds = [];
        for (const channelId of followedChannelIds) {
            const cachedChannel = getCache("kpako_channel_" + channelId);
            if (cachedChannel) {
                creatorDetails.set(channelId, cachedChannel);
            }

            const creator = creatorDetails.get(channelId);
            if (!creator || !creator.avatar) {
                missingCreatorIds.push(channelId);
            }
        }

        let creatorAvatarLoadFailed = false;
        if (missingCreatorIds.length > 0) {
            try {
                const channels = await fetchChannels(missingCreatorIds);
                for (const channel of channels) {
                    creatorDetails.set(channel.id, channel);
                }
            } catch (error) {
                console.error("Could not load followed creator avatars:", error);
                creatorAvatarLoadFailed = true;
            }
        }

        followingCreatorsList.innerHTML = Array.from(followedChannelIds)
            .map(channelId =>
                followedCreatorCard(channelId, creatorDetails.get(channelId))
            )
            .join("");
        followingCreatorsSection.hidden = followedChannelIds.size === 0;

        const followedMovies = movies.filter(video =>
            followedChannelIds.has(String(video.channelId))
        );
        const followedReels = reels.filter(video =>
            followedChannelIds.has(String(video.channelId))
        );

        videosGrid.innerHTML = followedMovies.map(movieCard).join("");
        reelsRow.innerHTML = followedReels.map(reelCard).join("");
        videosSection.hidden = followedMovies.length === 0;
        reelsSection.hidden = followedReels.length === 0;

        if (followedMovies.length === 0 && followedReels.length === 0) {
            if (loadErrors.length > 0) {
                showEmptyState(
                    "Following content could not be retrieved. Please check your connection and try again.",
                    "following.html",
                    "Try Again"
                );
            } else {
                showEmptyState(
                    "No videos or Reels from creators you follow are available in the current KPako playlists."
                );
            }
            if (creatorAvatarLoadFailed) {
                followingStatus.hidden = false;
                followingStatus.textContent =
                    "Some followed creator avatars could not be loaded.";
            }
        } else {
            followingStatus.hidden =
                loadErrors.length === 0 && !creatorAvatarLoadFailed;
            if (loadErrors.length > 0) {
                followingStatus.textContent =
                    "Some followed content could not be loaded. Refresh to try again.";
            } else if (creatorAvatarLoadFailed) {
                followingStatus.textContent =
                    "Some followed creator avatars could not be loaded.";
            }
            followingEmpty.hidden = true;
        }
    } catch (error) {
        console.error("Could not load content from followed creators:", error);
        showEmptyState(
            "Following content could not be loaded. Please try again.",
            "following.html",
            "Try Again"
        );
    }
}

/* 6. Page Events */
document.addEventListener("DOMContentLoaded", loadFollowingContent);

window.addEventListener("storage", event => {
    if (event.key === "kpako_following") {
        loadFollowingContent();
    }
});
