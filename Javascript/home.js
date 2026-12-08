/* 1. Select Home Page Elements */

const heroEl = document.querySelector(".hero");
const trendingGrid = document.getElementById("trending-grid");
const recommendedGrid = document.getElementById("recommended-grid");
const reelsRow = document.getElementById("reels-row");
const tabList = document.querySelector('[role="tablist"]');
const pageStatus = document.getElementById("page-status");
const searchParams = new URLSearchParams(window.location.search);
const searchQuery = (searchParams.get("q") || "").trim();

const searchInput = document.getElementById("q");

if (searchInput && searchQuery) {
    searchInput.value = searchQuery;
}

let allMovies = [];
let allReels = [];
let activeFilter = "all";
let moviesLoaded = false;
let reelsLoaded = false;
let searchMovieCount = 0;
let searchReelCount = 0;


/* 2. Helper Functions */

function formatViews(number) {
    number = Number(number) || 0;

    if (number >= 1000000) {
        return (number / 1000000).toFixed(1).replace(".0", "") + "M views";
    }

    if (number >= 1000) {
        return Math.round(number / 1000) + "K views";
    }

    return number + " views";
}

function addZero(number) {
    if (number < 10) {
        return "0" + number;
    }

    return number;
}

function formatDuration(seconds) {
    seconds = Number(seconds) || 0;

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;

    if (hours > 0) {
        return hours + "h " + addZero(minutes) + "m";
    }

    return minutes + ":" + addZero(remainingSeconds);
}

function escapeHtml(text) {
    const div = document.createElement("div");

    div.textContent = String(text || "");

    return div.innerHTML;
}

function say(message) {
    if (pageStatus) {
        pageStatus.textContent = message;
    }
}

function matchesSearch(video) {
    const title = String(video.title || "").toLowerCase();
    const creator = String(video.channelTitle || "").toLowerCase();
    const query = searchQuery.toLowerCase();

    return title.includes(query) || creator.includes(query);
}

function updateSearchStatus() {
    if (!pageStatus || !searchQuery || !moviesLoaded || !reelsLoaded) {
        return;
    }

    if (searchMovieCount === 0 && searchReelCount === 0) {
        pageStatus.textContent = 'No results for "' + searchQuery + '". ';

        const clearLink = document.createElement("a");
        clearLink.href = "home.html";
        clearLink.textContent = "Clear search";
        pageStatus.appendChild(clearLink);
    } else {
        pageStatus.textContent = "";
    }
}

function getVideoThumbnail(video) {
    if (video.thumbnail) {
        return video.thumbnail;
    }

    if (video.thumbnails) {
        if (video.thumbnails.maxres) {
            return video.thumbnails.maxres.url;
        }

        if (video.thumbnails.high) {
            return video.thumbnails.high.url;
        }

        if (video.thumbnails.medium) {
            return video.thumbnails.medium.url;
        }

        if (video.thumbnails.default) {
            return video.thumbnails.default.url;
        }
    }

    if (video.id) {
        return "https://i.ytimg.com/vi/" +
            encodeURIComponent(video.id) +
            "/hqdefault.jpg";
    }

    return "";
}

function getCreatorInitials(name) {
    const words = String(name || "Creator").trim().split(/\s+/);

    if (words.length > 1) {
        return (words[0][0] + words[1][0]).toUpperCase();
    }

    return words[0].slice(0, 2).toUpperCase();
}


/* 3. Saved Videos */

function getSaved() {
    const saved = Store.get("kpako_saved", []);

    if (Array.isArray(saved)) {
        return saved;
    }

    return [];
}

function isSaved(id) {
    const saved = getSaved();

    return saved.includes(id);
}

function toggleSaved(id) {
    const saved = getSaved();
    const index = saved.indexOf(id);

    if (index === -1) {
        saved.push(id);
        Store.set("kpako_saved", saved);
        return true;
    } else {
        saved.splice(index, 1);
        Store.set("kpako_saved", saved);
        return false;
    }
}


/* 4. Display the Hero Video */

function showHero(video) {
    if (!video || !heroEl) {
        return;
    }

    const titleEl = document.getElementById("hero-title");
    const starsEl = document.getElementById("hero-stars");
    const textEl = document.getElementById("hero-text");
    const durationEl = document.getElementById("hero-duration");
    const watchBtn = document.getElementById("hero-watch");
    const saveBtn = document.getElementById("hero-save");

    // Display the Big Fish title
    if (titleEl) {
        titleEl.innerHTML = 'BIG <span>FISH</span>';
    }

    // Display the movie cast
    if (starsEl) {
        starsEl.textContent =
            "Starring Mike Ezuruonye, Uzor Arukwe, Emem Ufot & Meggie Keje";
    }

    // Display the movie description
    if (textEl) {
        textEl.textContent =
            "When wealthy businessman Lotanna’s luxury car breaks down, a chance meeting sparks an unexpected romance with Oluchi—until her protective and hilarious brother Izuchukwu realizes Lotanna is the exact same man he once scammed! Things spiral into pure chaos and laughter when a pregnancy announcement collides with a shocking secret about Lotanna’s marital status.";
    }

    // Display video duration
    if (durationEl) {
        durationEl.textContent = formatDuration(video.seconds);
    }

    // Update Watch Now link
    if (watchBtn) {
        watchBtn.href =
            "movie%20details.html?id=" + encodeURIComponent(video.id);
    }

    // Update Save button
    if (saveBtn) {
        function updateSaveButton() {
            const saved = isSaved(video.id);
            const label = saved ? "Saved" : "Save";

            saveBtn.setAttribute("aria-label", label);
            saveBtn.setAttribute("aria-pressed", String(saved));

            const saveLabel = saveBtn.querySelector(".save-label");
            const saveIcon = saveBtn.querySelector("use");

            if (saveLabel) {
                saveLabel.textContent = label;
            }

            if (saveIcon) {
                saveIcon.setAttribute("href", saved ? "#i-bookmark-filled" : "#i-bookmark");
            }
        }

        updateSaveButton();

        saveBtn.onclick = function () {
            KpakoData.rememberVideos(video, "video");
            toggleSaved(video.id);
            updateSaveButton();
        };
    }
}


/* 5. Create a Movie Card */

function movieCard(video) {
    const thumbnail = getVideoThumbnail(video);
    const creator = video.channelTitle || "Unknown Creator";
    const avatar = video.channelAvatar;

    let avatarHTML = "";

    if (avatar) {
        avatarHTML = `
            <img
                src="${escapeHtml(avatar)}"
                alt=""
                loading="lazy"
            >
        `;
    } else {
        avatarHTML = `
            <span>${escapeHtml(getCreatorInitials(creator))}</span>
        `;
    }

    return `
        <div>
            <article class="movie-card"
                     data-category="${escapeHtml(video.category)}">

                <a class="movie-card__link"
                   href="movie%20details.html?id=${encodeURIComponent(video.id)}">

                    <span class="thumb">
                        <img
                            src="${escapeHtml(thumbnail)}"
                            alt="${escapeHtml(video.title)}"
                            loading="lazy"
                        >

                        <span class="duration">
                            ${formatDuration(video.seconds)}
                        </span>
                    </span>

                    <div class="movie-card__body">

                        <h3>${escapeHtml(video.title)}</h3>

                        <div class="movie-card__creator">

                            <span class="movie-card__avatar">
                                ${avatarHTML}
                            </span>

                            <span class="movie-card__creator-name">
                                ${escapeHtml(creator)}
                            </span>

                        </div>

                        <div class="movie-card__meta">

                            <span>
                                <svg class="icon" aria-hidden="true">
                                    <use href="#i-eye"></use>
                                </svg>
                                ${formatViews(video.views)}
                            </span>

                            <span class="movie-card__likes">
                                ♥ ${formatViews(video.likes).replace(" views", "")}
                            </span>

                        </div>

                    </div>

                </a>

            </article>
        </div>
    `;
}


/* 6. Display Movies in the Grids */

function renderMovies() {
    if (!trendingGrid || !recommendedGrid) {
        return;
    }

    let visibleMovies = [];

    if (activeFilter === "all") {
        visibleMovies = allMovies.slice();
    } else {
        for (let i = 0; i < allMovies.length; i++) {
            if (allMovies[i].category === activeFilter) {
                visibleMovies.push(allMovies[i]);
            }
        }
    }

    if (searchQuery) {
        const matchingMovies = [];

        for (let i = 0; i < visibleMovies.length; i++) {
            if (matchesSearch(visibleMovies[i])) {
                matchingMovies.push(visibleMovies[i]);
            }
        }

        visibleMovies = matchingMovies;
    }

    searchMovieCount = visibleMovies.length;

    visibleMovies.sort(function (a, b) {
        return b.views - a.views;
    });

    const trending = visibleMovies.slice(0, 6);
    const recommended = searchQuery
        ? visibleMovies.slice(6)
        : visibleMovies.slice(6, 15);

    let trendingHTML = "";

    for (let i = 0; i < trending.length; i++) {
        trendingHTML += movieCard(trending[i]);
    }

    trendingGrid.innerHTML = trendingHTML;

    let recommendedHTML = "";

    for (let i = 0; i < recommended.length; i++) {
        recommendedHTML += movieCard(recommended[i]);
    }

    recommendedGrid.innerHTML = recommendedHTML;

    const recommendedSection = recommendedGrid.closest("section");

    if (recommendedSection) {
        recommendedSection.hidden = recommended.length === 0;
    }

    if (searchQuery) {
        updateSearchStatus();
    } else if (visibleMovies.length === 0) {
        say("No videos in this category yet.");
    } else {
        say("");
    }
}


/* 7. Category Tab Events */

if (tabList) {
    tabList.addEventListener("click", function (event) {
        const tab = event.target.closest(".tab");

        if (!tab) {
            return;
        }

        activeFilter = tab.dataset.filter;

        const tabs = tabList.querySelectorAll(".tab");

        for (let i = 0; i < tabs.length; i++) {
            tabs[i].classList.remove("active");
            tabs[i].setAttribute("aria-selected", "false");
        }

        tab.classList.add("active");
        tab.setAttribute("aria-selected", "true");

        renderMovies();
    });
}


/* 8. Create a Reel Card */

function reelCard(video) {
    const thumbnail = getVideoThumbnail(video);
    const creator = video.channelTitle || "Unknown Creator";
    const avatar = video.channelAvatar;

    let avatarHTML = "";

    if (avatar) {
        avatarHTML = `
            <img
                src="${escapeHtml(avatar)}"
                alt=""
                loading="lazy"
            >
        `;
    } else {
        avatarHTML = `
            <span>${escapeHtml(getCreatorInitials(creator))}</span>
        `;
    }

    return `
        <article class="reel-card">

            <a href="reels%20feed.html?id=${encodeURIComponent(video.id)}"
               aria-label="Watch reel: ${escapeHtml(video.title)}">

                <span class="thumb">

                    <img
                        src="${escapeHtml(thumbnail)}"
                        alt="${escapeHtml(video.title)}"
                        loading="lazy"
                    >

                    <span class="views">
                        <svg class="icon" aria-hidden="true">
                            <use href="#i-eye"></use>
                        </svg>
                        ${formatViews(video.views).replace(" views", "")}
                    </span>

                </span>

                <div class="reel-card__info">

                    <div class="reel-card__creator">

                        <span class="reel-card__avatar">
                            ${avatarHTML}
                        </span>

                        <p>${escapeHtml(creator)}</p>

                    </div>

                    <p>${escapeHtml(video.title)}</p>

                </div>

            </a>

        </article>
    `;
}


/* 9. Load and Display Reels */

async function showReels() {
    if (!reelsRow) {
        return;
    }

    allReels = await loadReels();

    allReels.sort(function (a, b) {
        return b.views - a.views;
    });

    let visibleReels = allReels.slice();

    if (searchQuery) {
        const matchingReels = [];

        for (let i = 0; i < visibleReels.length; i++) {
            if (matchesSearch(visibleReels[i])) {
                matchingReels.push(visibleReels[i]);
            }
        }

        visibleReels = matchingReels;
    }

    searchReelCount = visibleReels.length;
    const topReels = searchQuery
        ? visibleReels
        : visibleReels.slice(0, 8);

    let reelsHTML = "";

    for (let i = 0; i < topReels.length; i++) {
        reelsHTML += reelCard(topReels[i]);
    }

    reelsRow.innerHTML = reelsHTML;
    reelsLoaded = true;
    updateSearchStatus();
}


/* 10. Start the Home Page */

async function startHome() {
    say("Loading comedy...");

    try {
        const hero = await loadVideo(CONFIG.heroVideoId);

        if (hero) {
            showHero(hero);
        }
    } catch (error) {
        say(error.message);
    }

    try {
        allMovies = await loadAllMovies();
        moviesLoaded = true;

        renderMovies();
    } catch (error) {
        say(error.message);
    }

    try {
        await showReels();
    } catch (error) {
        if (reelsRow) {
            const reelsSection = reelsRow.closest("section");

            if (reelsSection) {
                reelsSection.hidden = true;
            }
        }
    }
}

startHome();


/* 11. Mobile Navigation */

const menuBtn = document.querySelector(".menu-btn");
const sidebar = document.querySelector(".sidebar");

if (menuBtn && sidebar) {
    menuBtn.setAttribute("aria-expanded", "false");

    menuBtn.addEventListener("click", function () {
        sidebar.classList.toggle("is-open");

        const isOpen = sidebar.classList.contains("is-open");

        menuBtn.setAttribute("aria-expanded", isOpen);
    });

    const sidebarLinks = sidebar.querySelectorAll("a");

    for (let i = 0; i < sidebarLinks.length; i++) {
        sidebarLinks[i].addEventListener("click", function () {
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
