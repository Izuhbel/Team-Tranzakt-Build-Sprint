/* 1. Select Reels Page Elements */

var reelFeed = document.getElementById("reel-feed");
var reelTabs = document.querySelectorAll(".reels-tabs .tab, .tabs .tab");
var pageStatus = document.getElementById("page-status");

var commentsPanel = document.getElementById("comments-panel");
var panelBackdrop = document.querySelector(".panel-backdrop");
var closeCommentButtons = document.querySelectorAll("[data-close-comments]");

var commentCount = document.getElementById("comment-count");
var commentReelTitle = document.getElementById("comments-reel-title");
var reelComments = document.getElementById("reel-comments");

var commentForm = document.querySelector(".comment-compose");
var commentInput = document.getElementById("rc");
var commentAvatar = document.querySelector(".comment-avatar");


/* 2. Reels Page Variables */

var allReels = [];
var visibleReels = [];
var channels = [];

var chosenTab = "for-you";
var activeReel = null;
var playingReel = null;
var reelSoundEnabled = false;

var followingKey = "kpako_following";
var commentsKey = "kpako_reel_comments";
var likesKey = "kpako_reel_likes";


/* 3. Get Current User */

function getCurrentUser() {
    var session = localStorage.getItem("kpako_session");
    var user = null;

    if (session) {
        try {
            user = JSON.parse(session);
        } catch (error) {
            user = null;
        }
    }

    if (user && user.user) {
        user = user.user;
    }

    if (user && user.name) {
        var username = user.username;

        /* 3.1 Legacy Username Setup */

        if (!username) {
            var baseUsername = user.name.toLowerCase();
            baseUsername = baseUsername.replace(/\s+/g, "");
            baseUsername = baseUsername.replace(/[^a-z0-9]/g, "");

            var users = JSON.parse(localStorage.getItem("kpako_users"));

            if (!Array.isArray(users)) {
                users = [];
            }

            var usernameExists = true;

            while (usernameExists) {
                var number = Math.floor(Math.random() * 90) + 10;
                username = baseUsername + "_" + number;

                usernameExists = false;

                for (var i = 0; i < users.length; i++) {
                    if (users[i].username === username) {
                        usernameExists = true;
                        break;
                    }
                }
            }

            user.username = username;

            /* 3.2 Update Saved Session */

            localStorage.setItem("kpako_session", JSON.stringify(user));

            /* 3.3 Update Saved User Account */

            for (var j = 0; j < users.length; j++) {
                if (
                    (user.id && users[j].id === user.id) ||
                    (user.email && users[j].email === user.email)
                ) {
                    users[j].username = username;
                    break;
                }
            }

            localStorage.setItem("kpako_users", JSON.stringify(users));
        }

        return {
            name: user.name,
            username: username,
            initial: user.name.charAt(0).toUpperCase()
        };
    }

    return {
        name: "Guest",
        username: "guest",
        initial: "G"
    };
}


/* 4. Display Current User Initial */

function updateCommentAvatar() {
    if (!commentAvatar) {
        return;
    }

    var user = getCurrentUser();

    commentAvatar.textContent = user.initial;
    commentAvatar.setAttribute("aria-label", user.name);
}

updateCommentAvatar();


/* 5. Get Following List */

function getFollowing() {
    var following = JSON.parse(localStorage.getItem(followingKey));

    if (!Array.isArray(following)) {
        following = [];
    }

    return following;
}


/* 6. Save Following List */

function saveFollowing(following) {
    localStorage.setItem(followingKey, JSON.stringify(following));
}


/* 7. Check If User Follows Creator */

function isFollowing(channelId) {
    var following = getFollowing();

    return following.indexOf(channelId) !== -1;
}


/* 8. Follow or Unfollow Creator */

function toggleFollowing(channelId) {
    var following = getFollowing();
    var index = following.indexOf(channelId);

    if (index === -1) {
        following.push(channelId);
    } else {
        following.splice(index, 1);
    }

    saveFollowing(following);

    return index === -1;
}


/* 9. Get Saved Reels */

function getSavedReels() {
    return Store.get("kpako_saved", []);
}


/* 10. Check If Reel Is Saved */

function isReelSaved(videoId) {
    var saved = getSavedReels();

    return saved.indexOf(videoId) !== -1;
}


/* 11. Save or Unsave Reel */

function changeSavedReel(videoId) {
    return toggleSaved(videoId);
}


/* 12. Get Liked Reels */

function getLikedReels() {
    var liked = JSON.parse(localStorage.getItem(likesKey));

    if (!Array.isArray(liked)) {
        liked = [];
    }

    return liked;
}


/* 13. Check If Reel Is Liked */

function isReelLiked(videoId) {
    var liked = getLikedReels();

    return liked.indexOf(videoId) !== -1;
}


/* 14. Like or Unlike Reel */

function toggleReelLike(videoId) {
    var liked = getLikedReels();
    var index = liked.indexOf(videoId);

    if (index === -1) {
        liked.push(videoId);
    } else {
        liked.splice(index, 1);
    }

    localStorage.setItem(likesKey, JSON.stringify(liked));

    return index === -1;
}


/* 15. Format Video Duration */

function formatVideoDuration(duration) {
    var match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);

    if (!match) {
        return "0:00";
    }

    var hours = Number(match[1]) || 0;
    var minutes = Number(match[2]) || 0;
    var seconds = Number(match[3]) || 0;

    if (hours > 0) {
        return hours + ":" +
            String(minutes).padStart(2, "0") + ":" +
            String(seconds).padStart(2, "0");
    }

    return minutes + ":" + String(seconds).padStart(2, "0");
}


/* 16. Get YouTube API Data */

async function getYouTubeData(endpoint, parameters) {
    var url = new URL("https://www.googleapis.com/youtube/v3/" + endpoint);

    parameters.key = CONFIG.apiKey;

    for (var key in parameters) {
        url.searchParams.set(key, parameters[key]);
    }

    var response = await fetch(url);

    if (!response.ok) {
        throw new Error("Unable to load YouTube data.");
    }

    return await response.json();
}


/* 17. Load Reels From Playlist */

async function loadReels() {
    var playlistItems = [];
    var nextPageToken = "";

    do {
        var parameters = {
            part: "snippet,contentDetails",
            playlistId: CONFIG.reelsPlaylist,
            maxResults: 50
        };

        if (nextPageToken) {
            parameters.pageToken = nextPageToken;
        }

        var result = await getYouTubeData("playlistItems", parameters);

        playlistItems = playlistItems.concat(result.items || []);
        nextPageToken = result.nextPageToken || "";

    } while (nextPageToken);


    /* 17.1 Get Video IDs */

    var videoIds = [];

    for (var i = 0; i < playlistItems.length; i++) {
        var videoId = playlistItems[i].contentDetails.videoId;

        if (videoIds.indexOf(videoId) === -1) {
            videoIds.push(videoId);
        }
    }

    if (videoIds.length === 0) {
        return [];
    }


    /* 17.2 Get Video Details */

    var videos = [];

    for (var start = 0; start < videoIds.length; start += 50) {
        var batch = videoIds.slice(start, start + 50);

        var videoResult = await getYouTubeData("videos", {
            part: "snippet,statistics,contentDetails,status",
            id: batch.join(","),
            maxResults: 50
        });

        videos = videos.concat(videoResult.items || []);
    }


    /* 17.3 Filter Embeddable Public Videos */

    var availableVideos = [];

    for (var j = 0; j < videos.length; j++) {
        var video = videos[j];

        if (
            video.status &&
            video.status.privacyStatus === "public" &&
            video.status.embeddable === true
        ) {
            availableVideos.push(video);
        }
    }


    /* 17.4 Preserve Playlist Order */

    var orderedVideos = [];

    for (var k = 0; k < videoIds.length; k++) {
        for (var m = 0; m < availableVideos.length; m++) {
            if (availableVideos[m].id === videoIds[k]) {
                orderedVideos.push(availableVideos[m]);
                break;
            }
        }
    }

    return orderedVideos;
}


/* 18. Load Creator Details */

async function loadChannels(videos) {
    var channelIds = [];

    for (var i = 0; i < videos.length; i++) {
        var channelId = videos[i].snippet.channelId;

        if (channelIds.indexOf(channelId) === -1) {
            channelIds.push(channelId);
        }
    }

    var result = [];

    for (var start = 0; start < channelIds.length; start += 50) {
        var batch = channelIds.slice(start, start + 50);

        var channelData = await getYouTubeData("channels", {
            part: "snippet",
            id: batch.join(","),
            maxResults: 50
        });

        result = result.concat(channelData.items || []);
    }

    channels = result;

    return result;
}


/* 19. Get Creator Information */

function getChannel(channelId) {
    for (var i = 0; i < channels.length; i++) {
        if (channels[i].id === channelId) {
            return channels[i];
        }
    }

    return null;
}


/* 20. Get Creator Avatar */

function getCreatorAvatar(channelId) {
    var channel = getChannel(channelId);

    if (
        channel &&
        channel.snippet.thumbnails &&
        channel.snippet.thumbnails.medium
    ) {
        return channel.snippet.thumbnails.medium.url;
    }

    return "";
}


/* 21. Create Reel Card */

function createReel(video) {
    var videoId = video.id;
    var snippet = video.snippet;
    var channelId = snippet.channelId;

    var channel = getChannel(channelId);
    var avatar = getCreatorAvatar(channelId);

    var creatorName = snippet.channelTitle || "Creator";
    var creatorHandle = "";

    if (channel && channel.snippet.customUrl) {
        creatorHandle = channel.snippet.customUrl;

        if (creatorHandle.charAt(0) !== "@") {
            creatorHandle = "@" + creatorHandle;
        }
    }

    var thumbnail = snippet.thumbnails.high
        ? snippet.thumbnails.high.url
        : snippet.thumbnails.medium.url;

    var saved = isReelSaved(videoId);
    var liked = isReelLiked(videoId);
    var originalLikeCount = Number(video.statistics.likeCount) || 0;

    return `
        <article class="reel"
            data-video-id="${escapeHtml(videoId)}"
            data-channel-id="${escapeHtml(channelId)}">

            <div class="thumb"
                style="background-image: url('${escapeHtml(thumbnail)}')">
            </div>

            <div class="reel__player"></div>

            <span class="reel__time">
                ${formatVideoDuration(video.contentDetails.duration)}
            </span>

            <div class="reel__rail">

                <!-- 21.1 Like Button -->
                <button class="rail-btn"
                    type="button"
                    data-action="like"
                    data-like-count="${originalLikeCount}"
                    aria-label="${liked ? "Unlike reel" : "Like reel"}"
                    aria-pressed="${liked}">

                    <span>
                        <svg class="icon ${liked ? "is-on" : ""}" aria-hidden="true">
                            <use href="#i-heart"></use>
                        </svg>
                    </span>

                    <span>${formatCount(originalLikeCount + (liked ? 1 : 0))}</span>
                </button>

                <!-- 21.2 Comment Button -->
                <button class="rail-btn"
                    type="button"
                    data-action="comment"
                    aria-label="View comments">

                    <span>
                        <svg class="icon" aria-hidden="true">
                            <use href="#i-comment"></use>
                        </svg>
                    </span>

                    <span>Comments</span>
                </button>

                <!-- 21.3 Share Button -->
                <button class="rail-btn"
                    type="button"
                    data-action="share"
                    aria-label="Share reel">

                    <span>
                        <svg class="icon" aria-hidden="true">
                            <use href="#i-share"></use>
                        </svg>
                    </span>

                    <span>Share</span>
                </button>

                <!-- 21.4 Save Button -->
                <button class="rail-btn"
                    type="button"
                    data-action="save"
                    aria-label="${saved ? "Remove saved reel" : "Save reel"}">

                    <span>
                        <svg class="icon ${saved ? "is-on" : ""}" aria-hidden="true">
                            <use href="#i-bookmark"></use>
                        </svg>
                    </span>

                    <span>${saved ? "Saved" : "Save"}</span>
                </button>

            </div>

                      <!-- 21.5 Creator Information and Video Title -->
            <div class="reel__info">

                <a class="reel__who"
                    href="creator%20profile.html?id=${encodeURIComponent(channelId)}">

                    <img class="avatar"
                        src="${escapeHtml(avatar)}"
                        alt="${escapeHtml(creatorName)}">

                    <span>
                        ${escapeHtml(creatorName)}

                        ${creatorHandle
                            ? `<small>${escapeHtml(creatorHandle)}</small>`
                            : ""}
                    </span>

                </a>

                <h2 class="reel__title">
                    ${escapeHtml(snippet.title)}
                </h2>

                <p class="reel__caption">
                    ${escapeHtml(snippet.description || "")}
                </p>

            </div>

        </article>
    `;
}


/* 22. Display Reels */

function displayReels(videos) {
    reelFeed.innerHTML = "";
    visibleReels = videos;

    if (videos.length === 0) {
        reelFeed.innerHTML = `
            <p class="feed-empty">
                No reels found in this section yet.
            </p>
        `;

        return;
    }

    for (var i = 0; i < videos.length; i++) {
        reelFeed.insertAdjacentHTML(
            "beforeend",
            createReel(videos[i])
        );
    }

    activeReel = null;
    updateActiveReel();
}


/* 23. Filter Reels */

function filterReels() {
    var filteredVideos = allReels.slice();

    if (chosenTab === "trending") {
        filteredVideos.sort(function (a, b) {
            return Number(b.statistics.viewCount) -
                Number(a.statistics.viewCount);
        });
    }

    if (chosenTab === "following") {
        filteredVideos = [];

        for (var i = 0; i < allReels.length; i++) {
            if (isFollowing(allReels[i].snippet.channelId)) {
                filteredVideos.push(allReels[i]);
            }
        }
    }

    displayReels(filteredVideos);
}


/* 24. Update Active Tab */

function updateTabs() {
    for (var i = 0; i < reelTabs.length; i++) {
        var tab = reelTabs[i];
        var selected = tab.dataset.filter === chosenTab;

        tab.classList.toggle("active", selected);
        tab.setAttribute("aria-selected", selected);
    }
}


/* 25. Handle Tab Clicks */

for (var i = 0; i < reelTabs.length; i++) {
    reelTabs[i].addEventListener("click", function () {
        chosenTab = this.dataset.filter;

        updateTabs();
        filterReels();
    });
}


/* 26. Reel Lookup and Cache */

function findReel(videoId) {
    for (var i = 0; i < allReels.length; i++) {
        if (allReels[i].id === videoId) {
            return allReels[i];
        }
    }

    return null;
}

function rememberReel(videoId) {
    var reel = findReel(videoId);

    if (reel) {
        KpakoData.rememberVideos(reel, "reel");
    }
}


/* 27. Local Comments */

function getAllLocalComments() {
    return JSON.parse(localStorage.getItem(commentsKey)) || {};
}

function getLocalComments(videoId) {
    var allComments = getAllLocalComments();

    return allComments[videoId] || [];
}


/* 28. Save Local Comment */

function saveLocalComment(videoId, message) {
    var allComments = getAllLocalComments();

    if (!allComments[videoId]) {
        allComments[videoId] = [];
    }

    var user = getCurrentUser();

    var newComment = {
        name: user.name,
        username: user.username,
        initial: user.initial,
        message: message,
        date: new Date().toLocaleDateString()
    };

    allComments[videoId].unshift(newComment);

    localStorage.setItem(commentsKey, JSON.stringify(allComments));
}


/* 29. Display Comments */

function displayComments(youtubeComments, localComments) {
    reelComments.innerHTML = "";

    var totalComments = youtubeComments.length + localComments.length;

    if (commentCount) {
        commentCount.textContent = totalComments;
    }

    if (totalComments === 0) {
        reelComments.innerHTML = `
            <p class="comments-empty">
                No comments available for this reel yet.
            </p>
        `;

        return;
    }


    /* 29.1 Display Comments Saved On Kpako */

    for (var i = 0; i < localComments.length; i++) {
        var localComment = localComments[i];

        var commentName = localComment.name || "Guest";
        var commentUsername = localComment.username || commentName.toLowerCase().replace(/\s+/g, "");
        var commentInitial = localComment.initial || commentName.charAt(0).toUpperCase();

        var localHTML = `
            <article class="c-item">

                <span class="avatar" aria-hidden="true">
                    ${escapeHtml(commentInitial)}
                </span>

                <div>

                    <p class="c-head">
                        <strong>@${escapeHtml(commentUsername)}</strong>
                    </p>

                    <p class="c-text">
                        ${escapeHtml(localComment.message)}
                    </p>

                </div>

            </article>
        `;

        reelComments.insertAdjacentHTML("beforeend", localHTML);
    }


    /* 29.2 Display YouTube Comments */

    for (var j = 0; j < youtubeComments.length; j++) {
        var comment = youtubeComments[j].snippet.topLevelComment.snippet;

        var avatar = comment.authorProfileImageUrl || "";
        var author = comment.authorDisplayName || "YouTube user";
        var message = comment.textDisplay || "";

        var youtubeHTML = `
            <article class="c-item">

                <img class="avatar"
                    src="${escapeHtml(avatar)}"
                    alt="${escapeHtml(author)}">

                <div>

                    <p class="c-head">
                        <strong>${escapeHtml(author)}</strong>
                    </p>

                    <p class="c-text">
                        ${escapeHtml(message)}
                    </p>

                </div>

            </article>
        `;

        reelComments.insertAdjacentHTML("beforeend", youtubeHTML);
    }
}


/* 30. Load Comments For Selected Reel */

async function loadComments(video) {
    if (!video) {
        return;
    }

    var videoId = video.id;
    var localComments = getLocalComments(videoId);

    if (commentReelTitle) {
        commentReelTitle.textContent = video.snippet.title;
    }

    /* 30.1 Show Local Comments While YouTube Comments Load */

    displayComments([], localComments);

    try {
        var result = await getYouTubeData("commentThreads", {
            part: "snippet",
            videoId: videoId,
            maxResults: 20,
            order: "relevance",
            textFormat: "plainText"
        });

        if (!activeReel || activeReel.id !== videoId) {
            return;
        }

        var youtubeComments = result.items || [];

        displayComments(youtubeComments, getLocalComments(videoId));

    } catch (error) {
        if (activeReel && activeReel.id === videoId) {
            displayComments([], getLocalComments(videoId));
        }
    }
}



/* 31. Update Active Reel */

function updateActiveReel() {
    var reelCards = reelFeed.querySelectorAll(".reel");

    if (reelCards.length === 0) {
        return;
    }

    var feedPosition = reelFeed.getBoundingClientRect();
    var feedMiddle = feedPosition.top + feedPosition.height / 2;

    var closestReel = null;
    var closestDistance = Infinity;

    for (var i = 0; i < reelCards.length; i++) {
        var position = reelCards[i].getBoundingClientRect();
        var reelMiddle = position.top + position.height / 2;
        var distance = Math.abs(feedMiddle - reelMiddle);

        if (distance < closestDistance) {
            closestDistance = distance;
            closestReel = reelCards[i];
        }
    }

    if (!closestReel) {
        return;
    }

    var videoId = closestReel.dataset.videoId;

    if (activeReel && activeReel.id === videoId) {
        return;
    }

    activeReel = findReel(videoId);

    if (activeReel) {
        loadComments(activeReel);

        /* 31.1 Automatically Play The Active Reel */

        playReel(closestReel);
    }
}


/* 32. Open Comments Panel */

function openComments() {
    commentsPanel.classList.add("is-open");

    if (panelBackdrop) {
        panelBackdrop.classList.add("is-open");
    }

    document.body.classList.add("comments-open");
}


/* 33. Close Comments Panel */

function closeComments() {
    commentsPanel.classList.remove("is-open");

    if (panelBackdrop) {
        panelBackdrop.classList.remove("is-open");
    }

    document.body.classList.remove("comments-open");
}


for (var i = 0; i < closeCommentButtons.length; i++) {
    closeCommentButtons[i].addEventListener("click", closeComments);
}

if (panelBackdrop) {
    panelBackdrop.addEventListener("click", closeComments);
}


/* 34. Send YouTube Player Command */

function sendReelPlayerCommand(functionName, argumentsList) {
    if (!playingReel) {
        return;
    }

    var iframe = playingReel.querySelector(".reel__player iframe");

    if (!iframe || !iframe.contentWindow) {
        return;
    }

    iframe.contentWindow.postMessage(JSON.stringify({
        event: "command",
        func: functionName,
        args: argumentsList
    }), "*");
}


/* 34.1 Enable Reel Sound */

function enableReelSound() {
    if (reelSoundEnabled) {
        return;
    }

    reelSoundEnabled = true;
    sendReelPlayerCommand("unMute", "");
    sendReelPlayerCommand("setVolume", [100]);
}

document.addEventListener("touchstart", enableReelSound, { once: true });
document.addEventListener("click", enableReelSound, { once: true });


/* 34.2 Play Selected Reel */

function playReel(reelCard) {
    var videoId = reelCard.dataset.videoId;
    var player = reelCard.querySelector(".reel__player");

    if (!player || !videoId) {
        return;
    }

    stopPlayingReel();

    playingReel = reelCard;

    var playerParameters = new URLSearchParams({
        autoplay: "1",
        controls: "0",
        enablejsapi: "1",
        mute: reelSoundEnabled ? "0" : "1",
        rel: "0",
        playsinline: "1"
    });

    player.innerHTML = `
        <iframe
            src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?${playerParameters.toString()}"
            title="Kpako comedy reel"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowfullscreen>
        </iframe>
    `;

    var iframe = player.querySelector("iframe");

    if (iframe) {
        iframe.addEventListener("load", function () {
            if (reelSoundEnabled && playingReel === reelCard) {
                sendReelPlayerCommand("unMute", "");
                sendReelPlayerCommand("setVolume", [100]);
            }
        });
    }
}


/* 35. Stop Previous Reel */

function stopPlayingReel() {
    if (!playingReel) {
        return;
    }

    var player = playingReel.querySelector(".reel__player");

    if (player) {
        player.innerHTML = "";
    }

    playingReel = null;
}


/* 36. Handle Reel Action Buttons */

if (reelFeed) {
    reelFeed.addEventListener("click", function (event) {
        var button = event.target.closest("[data-action]");

        if (!button) {
            return;
        }

        var action = button.dataset.action;
        var reelCard = button.closest(".reel");

        if (!reelCard) {
            return;
        }

        var videoId = reelCard.dataset.videoId;
        var channelId = reelCard.dataset.channelId;


        /* 36.2 Open Comments */

        if (action === "comment") {
            activeReel = findReel(videoId);
            loadComments(activeReel);
            openComments();
        }


        /* 36.3 Follow Creator */

        if (action === "follow") {
            var nowFollowing = toggleFollowing(channelId);
            var plus = button.querySelector(".plus");

            if (plus) {
                plus.hidden = nowFollowing;
            }

            button.setAttribute(
                "aria-label",
                nowFollowing ? "Unfollow creator" : "Follow creator"
            );

            if (chosenTab === "following") {
                filterReels();
            }
        }


        /* 36.4 Save Reel */

        if (action === "save") {
            if (!isReelSaved(videoId)) {
                rememberReel(videoId);
            }

            var nowSaved = changeSavedReel(videoId);

            var icon = button.querySelector(".icon");
            var label = button.querySelector("span:last-child");

            if (icon) {
                icon.classList.toggle("is-on", nowSaved);
            }

            if (label) {
                label.textContent = nowSaved ? "Saved" : "Save";
            }

            button.setAttribute(
                "aria-label",
                nowSaved ? "Remove saved reel" : "Save reel"
            );
        }

        /* 36.5 Copy Reel Link */

        function copyReelLink(shareUrl) {
            var temporaryInput = document.createElement("textarea");

            temporaryInput.value = shareUrl;
            temporaryInput.style.position = "fixed";
            temporaryInput.style.opacity = "0";

            document.body.appendChild(temporaryInput);

            temporaryInput.select();
            document.execCommand("copy");

            document.body.removeChild(temporaryInput);
        }


        /* 36.6 Share Reel */

        if (action === "share") {
            var shareUrl = "https://www.youtube.com/watch?v=" + videoId;

            if (navigator.clipboard && window.isSecureContext) {
                navigator.clipboard.writeText(shareUrl).catch(function () {
                    copyReelLink(shareUrl);
                });
            } else {
                copyReelLink(shareUrl);
            }
        }

        /* 36.7 Like Reel */

        if (action === "like") {
            rememberReel(videoId);

            var nowLiked = toggleReelLike(videoId);

            var likeIcon = button.querySelector(".icon");
            var likeLabel = button.querySelector("span:last-child");
            var originalCount = Number(button.dataset.likeCount) || 0;

            if (likeIcon) {
                likeIcon.classList.toggle("is-on", nowLiked);
            }

            if (likeLabel) {
                likeLabel.textContent = formatCount(
                    originalCount + (nowLiked ? 1 : 0)
                );
            }

            button.setAttribute(
                "aria-label",
                nowLiked ? "Unlike reel" : "Like reel"
            );

            button.setAttribute("aria-pressed", nowLiked);
        }
    });
}


/* 37. Update Reel When Scrolling */

if (reelFeed) {
    reelFeed.addEventListener("scroll", function () {
        updateActiveReel();

        if (playingReel) {
            var playerPosition = playingReel.getBoundingClientRect();
            var feedPosition = reelFeed.getBoundingClientRect();

            if (
                playerPosition.bottom < feedPosition.top ||
                playerPosition.top > feedPosition.bottom
            ) {
                stopPlayingReel();
            }
        }
    });
}


/* 38. Handle Comment Form */

if (commentForm) {
    commentForm.addEventListener("submit", function (event) {
        event.preventDefault();

        if (!commentInput || commentInput.value.trim() === "") {
            return;
        }

        if (!activeReel) {
            return;
        }

        var message = commentInput.value.trim();

        saveLocalComment(activeReel.id, message);

        commentInput.value = "";

        loadComments(activeReel);
    });
}


/* 39. Load Reels Page */

async function startReelsPage() {
    if (!reelFeed) {
        return;
    }

    try {
        if (pageStatus) {
            pageStatus.textContent = "Loading comedy reels...";
        }

        allReels = await loadReels();

        if (allReels.length === 0) {
            if (pageStatus) {
                pageStatus.textContent =
                    "No available reels were found in your playlist.";
            }

            displayReels([]);
            return;
        }

        await loadChannels(allReels);
        if (pageStatus) {
            pageStatus.textContent = "";
        }

        updateTabs();
        filterReels();

        var requestedReelId = new URLSearchParams(window.location.search).get("id");
        if (requestedReelId) {
            var requestedReel = Array.from(reelFeed.querySelectorAll(".reel"))
                .find(function (card) {
                    return card.dataset.videoId === requestedReelId;
                });

            if (requestedReel) {
                requestedReel.scrollIntoView({ block: "start" });
                activeReel = findReel(requestedReelId);
                playReel(requestedReel);
            }
        }

    } catch (error) {
        console.log("Reels loading error:", error);

        if (pageStatus) {
            pageStatus.textContent =
                "We couldn't load the reels. Please check your connection and API settings.";
        }
    }
}


/* 40. Start Reels Page */

startReelsPage();


/* 41. Mobile Navigation */

var menuBtn = document.querySelector(".menu-btn");
var sidebar = document.querySelector(".sidebar");

if (menuBtn && sidebar) {
    menuBtn.setAttribute("aria-expanded", "false");

    menuBtn.addEventListener("click", function () {
        sidebar.classList.toggle("is-open");

        var isOpen = sidebar.classList.contains("is-open");
        menuBtn.setAttribute("aria-expanded", isOpen);
    });

    var sidebarLinks = sidebar.querySelectorAll("a");

    for (var linkIndex = 0; linkIndex < sidebarLinks.length; linkIndex++) {
        sidebarLinks[linkIndex].addEventListener("click", function () {
            sidebar.classList.remove("is-open");
            menuBtn.setAttribute("aria-expanded", "false");
        });
    }

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
            sidebar.classList.remove("is-open");
            menuBtn.setAttribute("aria-expanded", "false");
        }
    });
}