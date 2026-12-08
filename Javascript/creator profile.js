/* 1. Settings */

const API_KEY = typeof CONFIG !== 'undefined' ? CONFIG.apiKey : '';
const FOLLOWING_KEY = 'kpako_following';

/* 2. Select HTML Elements */

const creatorName = document.querySelector('#creator-name');
const creatorHandle = document.querySelector('#creator-handle');
const creatorImage = document.querySelector('#creator-image');
const creatorBanner = document.querySelector('#creator-banner');
const creatorBio = document.querySelector('#creator-bio');

const videoCount = document.querySelector('#video-count');
const subscriberCount = document.querySelector('#subscriber-count');
const viewCount = document.querySelector('#view-count');

const followButton = document.querySelector('#follow-btn');

const videosGrid = document.querySelector('#videos-grid');
const reelsGrid = document.querySelector('#reels-grid');

const tabs = document.querySelectorAll('.profile-tabs .tab');
const contentSections = document.querySelectorAll('.creator-content');

/* 3. Get Creator Details from URL */

const urlParams = new URLSearchParams(window.location.search);

const channelId = urlParams.get('channelId') || urlParams.get('id');
const channelHandle = urlParams.get('handle');

let currentChannelId = channelId || '';

/* 4. Format Numbers */

function formatNumber(number) {

    return Number(number).toLocaleString('en-US', {
        notation: 'compact',
        maximumFractionDigits: 1
    });

}

/* 5. Fetch Creator Information */

async function getCreatorInfo() {

    if (!channelId && !channelHandle) {

        creatorName.textContent = 'Creator not selected';
        creatorBio.textContent =
            'Open a creator profile from another Kpako screen to view their information.';

        videosGrid.innerHTML = '';
        reelsGrid.innerHTML = '';

        return;

    }

    if (!API_KEY || API_KEY === 'YOUR_YOUTUBE_API_KEY') {

        creatorName.textContent = 'YouTube API key required';
        creatorBio.textContent =
            'Add your YouTube API key in config.js to load channel information.';

        videosGrid.innerHTML = '';
        reelsGrid.innerHTML = '';

        return;

    }

    creatorBio.textContent = 'Loading creator information...';

    try {

        /* 6. Build Channel Request */

        const channelParams = {
            part: 'snippet,statistics,brandingSettings'
        };

        if (channelId) {

            channelParams.id = channelId;

        } else {

            channelParams.forHandle = channelHandle.replace(/^@/, '');

        }

        const channelData = await youtubeGet('channels', channelParams);

        if (!channelData.items || channelData.items.length === 0) {
            throw new Error('Creator was not found on YouTube.');
        }

        const creator = channelData.items[0];

        const details = creator.snippet || {};
        const statistics = creator.statistics || {};
        const branding = creator.brandingSettings || {};

        currentChannelId = creator.id;

        /* 7. Display Creator Name */

        creatorName.textContent = details.title || 'Unknown creator';

        creatorHandle.textContent = details.customUrl
            ? details.customUrl
            : '';

        document.title = (details.title || 'Creator') + ' | Kpako';

        /* 8. Display Creator Picture */

        const thumbnails = details.thumbnails || {};

        const picture =
            thumbnails.high ||
            thumbnails.medium ||
            thumbnails.default;

        if (picture) {

            creatorImage.src = picture.url;
            creatorImage.alt = (details.title || 'Creator') + ' profile picture';

        }

        /* 9. Display Creator Banner */

        if (branding.image && branding.image.bannerExternalUrl) {

            creatorBanner.style.backgroundImage =
                'url("' + branding.image.bannerExternalUrl + '")';

        }

        /* 10. Display Creator Statistics */

        if (statistics.hiddenSubscriberCount) {

            subscriberCount.textContent = 'Hidden';

        } else {

            subscriberCount.textContent = formatNumber(
                statistics.subscriberCount || 0
            );

        }

        viewCount.textContent = formatNumber(
            statistics.viewCount || 0
        );

        /* 11. Display Creator Description */

        creatorBio.textContent = details.description ||
            'This creator has not added a description yet.';

        /* 12. Turn On Follow Button */

        followButton.disabled = false;

        updateFollowButton();

        /* 13. Load Only This Creator's Kpako Comedy */

        await getCreatorVideos();

    } catch (error) {

        console.error(error);

        creatorName.textContent = 'Unable to load creator';

        creatorBio.textContent = error.message;

        videosGrid.innerHTML =
            '<p class="empty-message">Creator videos could not be loaded.</p>';

        reelsGrid.innerHTML =
            '<p class="empty-message">Creator reels could not be loaded.</p>';

    }

}

/* 14. Get This Creator's Comedy From the Kpako Playlists */

async function getCreatorVideos() {

    try {

        const results = await Promise.all([
            loadAllMovies(),
            loadReels()
        ]);

        const allMovies = results[0];
        const allReels = results[1];

        const creatorMovies = allMovies.filter(function (video) {
            return video.channelId === currentChannelId;
        });

        const creatorReels = allReels.filter(function (video) {
            return video.channelId === currentChannelId;
        });

        displayVideos(creatorMovies, creatorReels);

    } catch (error) {

        console.error(error);

        videosGrid.innerHTML =
            '<p class="empty-message">Unable to load videos.</p>';

        reelsGrid.innerHTML =
            '<p class="empty-message">Unable to load reels.</p>';

    }

}

/* 15. Create Video Cards */

function createVideoCard(video, type) {

    const article = document.createElement('article');
    article.className = 'creator-' + type + '-card';

    const link = document.createElement('a');

    if (type === 'video') {

        link.href = 'movie%20details.html?id=' + encodeURIComponent(video.id);

    } else {

        link.href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(video.id);
        link.target = '_blank';
        link.rel = 'noopener noreferrer';

    }

    const image = document.createElement('img');

    image.src = video.thumbnail || '';
    image.alt = video.title + ' thumbnail';
    image.loading = 'lazy';

    const info = document.createElement('div');
    info.className = 'creator-' + type + '-info';

    const title = document.createElement('h3');
    title.textContent = video.title;

    const views = document.createElement('p');
    views.textContent = formatNumber(video.views || 0) + ' views';

    const time = document.createElement('p');
    time.textContent = formatDuration(video.seconds);

    info.appendChild(title);
    info.appendChild(views);
    info.appendChild(time);

    link.appendChild(image);
    link.appendChild(info);

    article.appendChild(link);

    return article;

}

/* 16. Display Videos and Reels */

function displayVideos(movies, reels) {

    videosGrid.innerHTML = '';
    reelsGrid.innerHTML = '';

    videoCount.textContent = formatNumber(movies.length + reels.length);

    if (movies.length === 0) {

        videosGrid.innerHTML =
            '<p class="empty-message">No comedy movies from this creator on Kpako yet.</p>';

    } else {

        movies.forEach(function (video) {

            videosGrid.appendChild(createVideoCard(video, 'video'));

        });

    }

    if (reels.length === 0) {

        reelsGrid.innerHTML =
            '<p class="empty-message">No comedy reels from this creator on Kpako yet.</p>';

    } else {

        reels.forEach(function (video) {

            reelsGrid.appendChild(createVideoCard(video, 'reel'));

        });

    }

}

/* 17. Following Helpers */

function getFollowing() {

    const following = Store.get(FOLLOWING_KEY, []);

    if (Array.isArray(following)) {
        return following;
    }

    return [];

}

function isFollowingCreator() {

    if (!currentChannelId) {
        return false;
    }

    return getFollowing().includes(currentChannelId);

}

function updateFollowButton() {

    const following = isFollowingCreator();

    const buttonText = followButton.querySelector('span');
    const buttonIcon = followButton.querySelector('use');

    followButton.setAttribute('aria-pressed', following);

    if (following) {

        buttonText.textContent = 'Following';
        buttonIcon.setAttribute('href', '#i-check');

    } else {

        buttonText.textContent = 'Follow';
        buttonIcon.setAttribute('href', '#i-plus');

    }

}

/* 18. Follow Button */

followButton.disabled = true;

followButton.addEventListener('click', function () {

    if (!currentChannelId) {
        return;
    }

    const following = getFollowing();
    const index = following.indexOf(currentChannelId);

    if (index === -1) {
        following.push(currentChannelId);
    } else {
        following.splice(index, 1);
    }

    Store.set(FOLLOWING_KEY, following);

    updateFollowButton();

});

/* 19. Content Tabs */

tabs.forEach(function (tab) {

    tab.addEventListener('click', function () {

        const selectedTab = tab.dataset.filter;

        tabs.forEach(function (item) {

            item.classList.remove('active');

            item.setAttribute('aria-selected', 'false');

        });

        tab.classList.add('active');

        tab.setAttribute('aria-selected', 'true');

        contentSections.forEach(function (section) {

            const sectionTabs = section.dataset.tab.split(' ');

            section.hidden = !sectionTabs.includes(selectedTab);

        });

    });

});

/* 20. Load Creator Profile */

getCreatorInfo();
