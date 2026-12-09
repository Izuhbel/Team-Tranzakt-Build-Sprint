/* 1. Storage Helpers */

const Store = {
    get(key, fallback) {
        try {
            const savedData = localStorage.getItem(key);

            if (savedData === null) {
                return fallback;
            }

            return JSON.parse(savedData);
        } catch (error) {
            return fallback;
        }
    },

    set(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (error) {
            console.log("Unable to save data.");
        }
    }
};

document.addEventListener("click", function(event) {
    const target = event.target;
    const logoutLink = target instanceof Element
        ? target.closest("a.logout")
        : null;

    if (!logoutLink) {
        return;
    }

    event.preventDefault();

    try {
        localStorage.removeItem("kpako_session");
    } catch (error) {
        console.error("Could not clear the session during logout:", error);
        window.alert("Logout failed. Please enable site storage and try again.");
        return;
    }

    window.location.assign(logoutLink.href);
});

/* 2. Form Error Helpers */

function setError(fieldId, message) {
    const input = document.getElementById(fieldId);
    const errorBox = document.getElementById(fieldId + "-err");

    if (input && errorBox) {
        errorBox.textContent = message;
        input.setAttribute("aria-invalid", "true");
    }
}

function clearError(fieldId) {
    const input = document.getElementById(fieldId);
    const errorBox = document.getElementById(fieldId + "-err");

    if (input) {
        input.removeAttribute("aria-invalid");
    }

    if (errorBox) {
        errorBox.textContent = "";
    }
}

/* 3. Form Status Message */

function showStatus(message, type) {
    const status = document.getElementById("form-status");

    if (!status) {
        return;
    }

    status.textContent = message;
    status.dataset.type = type || "";
}

/* 4. Email Validation */

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/* 5. Password Visibility Toggle */

function wirePasswordToggles() {
    const toggleButtons = document.querySelectorAll(".input__toggle");

    toggleButtons.forEach(function(button) {

        button.type = "button";

        button.addEventListener("click", function() {

            const input = button.parentElement.querySelector("input");

            if (!input) {
                return;
            }

            const icon = button.querySelector("use");
            const showingPassword = input.type === "text";

            if (showingPassword) {
                input.type = "password";
                button.setAttribute("aria-label", "Show password");
                button.setAttribute("aria-pressed", "false");

                if (icon) {
                    icon.setAttribute("href", "#i-eye");
                    icon.setAttribute("xlink:href", "#i-eye");
                }

            } else {
                input.type = "text";
                button.setAttribute("aria-label", "Hide password");
                button.setAttribute("aria-pressed", "true");

                if (icon) {
                    icon.setAttribute("href", "#i-eye-off");
                    icon.setAttribute("xlink:href", "#i-eye-off");
                }
            }

        });

    });
}

/* 6. Run Password Toggles */

wirePasswordToggles();


/* 7. Number Formatting Helpers */

function formatCount(number) {
    number = Number(number) || 0;

    if (number >= 1000000) {
        return (number / 1000000).toFixed(1).replace(".0", "") + "M";
    }

    if (number >= 1000) {
        return Math.round(number / 1000) + "K";
    }

    return String(number);
}


/* 8. Video Views */

function formatViews(number) {
    return formatCount(number) + " views";
}


/* 9. Video Duration */

function formatDuration(seconds) {
    seconds = Number(seconds) || 0;

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;

    if (hours > 0) {
        return hours + "h " + String(minutes).padStart(2, "0") + "m";
    }

    return minutes + ":" + String(remainingSeconds).padStart(2, "0");
}


/* 10. HTML Text Helper */

function escapeHtml(text) {
    const div = document.createElement("div");

    if (text === null || typeof text === "undefined") {
        text = "";
    }

    div.textContent = String(text);

    return div.innerHTML;
}


/* 11. Saved Videos */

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
    }

    saved.splice(index, 1);
    Store.set("kpako_saved", saved);

    return false;
}

/* 12. Video Upload */

const uploadTrigger = document.getElementById("upload-trigger");
const videoUpload = document.getElementById("video-upload");
const uploadDialog = document.getElementById("upload-dialog");
const uploadPreview = document.getElementById("upload-preview");
const uploadFilename = document.getElementById("upload-filename");
const chooseAnother = document.getElementById("choose-another");
const closeUpload = document.getElementById("close-upload");

let videoURL = null;

// Open file picker
if (uploadTrigger && videoUpload) {
    uploadTrigger.addEventListener("click", function () {
        videoUpload.click();
    });
}

// Handle selected video
if (videoUpload && uploadDialog && uploadPreview && uploadFilename) {
    videoUpload.addEventListener("change", function () {

        const file = this.files[0];

        if (!file) return;

        if (!file.type.startsWith("video/")) {
            alert("Please select a video file.");
            this.value = "";
            return;
        }

        // Create temporary video URL
        videoURL = URL.createObjectURL(file);

        uploadPreview.src = videoURL;
        uploadPreview.hidden = false;

        uploadFilename.textContent = file.name;

        // Display preview
        uploadDialog.showModal();
    });
}

// Choose another video
if (chooseAnother && videoUpload) {
    chooseAnother.addEventListener("click", function () {
        videoUpload.click();
    });
}

// Close preview
if (closeUpload && uploadDialog) {
    closeUpload.addEventListener("click", function () {
        uploadDialog.close();
    });
}

// Clean up temporary video URL
if (uploadDialog) {
    uploadDialog.addEventListener("close", function () {

        if (uploadPreview) {
            uploadPreview.pause();
            uploadPreview.removeAttribute("src");
            uploadPreview.load();
            uploadPreview.hidden = true;
        }

        if (videoURL) {
            URL.revokeObjectURL(videoURL);
            videoURL = null;
        }

        if (videoUpload) {
            videoUpload.value = "";
        }
    });
}

/* 13. Catalog Search */

function initializeKpakoSearch() {
    const forms = document.querySelectorAll(".site-header form.search");
    if (!forms.length) return;

    let catalogPromise = null;
    let debounceTimer = null;
    let searchVersion = 0;

    function escapeHTML(value) {
        if (value === null || typeof value === "undefined") {
            value = "";
        }

        return String(value).replace(/[&<>"']/g, function (character) {
            const entities = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            };

            return entities[character];
        });
    }

    function getThumbnail(video) {
        const thumbnails = video.thumbnails || {};
        return video.thumbnail ||
            (thumbnails.maxres && thumbnails.maxres.url) ||
            (thumbnails.high && thumbnails.high.url) ||
            (thumbnails.medium && thumbnails.medium.url) ||
            (thumbnails.default && thumbnails.default.url) ||
            (video.id
                ? "https://i.ytimg.com/vi/" + encodeURIComponent(video.id) + "/hqdefault.jpg"
                : "");
    }

    function getCatalog() {
        if (!catalogPromise) {
            catalogPromise = Promise.resolve().then(function () {
                if (typeof loadAllMovies !== "function" || typeof loadReels !== "function") {
                    throw new Error("The Kpako catalog is unavailable.");
                }

                const loadErrors = [];
                const reportLoadError = function (error) {
                    loadErrors.push(error);
                };

                return Promise.all([
                    loadAllMovies(reportLoadError),
                    loadReels(reportLoadError)
                ]).then(function (results) {
                    const movies = results[0];
                    const reels = results[1];
                    const items = [];
                    let i;

                    if (Array.isArray(movies)) {
                        for (i = 0; i < movies.length; i++) {
                            items.push(Object.assign({}, movies[i], {
                                contentType: "video"
                            }));
                        }
                    }

                    if (Array.isArray(reels)) {
                        for (i = 0; i < reels.length; i++) {
                            items.push(Object.assign({}, reels[i], {
                                contentType: "reel"
                            }));
                        }
                    }

                    return {
                        items: items,
                        hasLoadErrors: loadErrors.length > 0
                    };
                }).then(function (catalog) {
                    if (catalog.hasLoadErrors) catalogPromise = null;
                    return catalog;
                });
            }).catch(function (error) {
                catalogPromise = null;
                throw error;
            });
        }

        return catalogPromise;
    }

    function makeResult(video) {
        const title = escapeHTML(video.title || "Untitled video");
        const creator = escapeHTML(video.channelTitle || "Unknown creator");
        const thumbnail = escapeHTML(getThumbnail(video));
        const id = encodeURIComponent(video.id || "");
        const isReel = video.contentType === "reel";
        const href = isReel
            ? `reels%20feed.html?id=${id}`
            : `movie%20details.html?id=${id}`;
        const kind = isReel ? "Reel" : "Video";

        return `
            <a class="search-result" data-kind="${kind.toLowerCase()}"
               href="${href}" aria-label="Open ${kind}: ${title}">
                <img class="search-result__thumb" src="${thumbnail}" alt="" loading="lazy">
                <span class="search-result__details">
                    <span class="search-result__title">${title}</span>
                    <span class="search-result__creator">${creator}</span>
                </span>
                <span class="search-result__type">${kind}</span>
            </a>`;
    }

    for (let formIndex = 0; formIndex < forms.length; formIndex++) {
        const form = forms[formIndex];
        const input = form.querySelector('input[type="search"]');
        if (!input) {
            continue;
        }

        const results = document.createElement("div");
        results.className = "search-results";
        results.id = "kpako-search-results";
        results.setAttribute("role", "region");
        results.setAttribute("aria-label", "Kpako search results");
        results.setAttribute("aria-live", "polite");
        results.hidden = true;
        document.body.appendChild(results);

        input.setAttribute("aria-controls", results.id);
        input.setAttribute("aria-expanded", "false");

        function positionResults() {
            const bounds = form.getBoundingClientRect();
            const width = Math.min(bounds.width, window.innerWidth - 16);
            const left = Math.max(8, Math.min(bounds.left, window.innerWidth - width - 8));

            results.style.left = left + "px";
            results.style.top = bounds.bottom + 8 + "px";
            results.style.width = width + "px";
        }

        function closeResults() {
            searchVersion++;
            results.hidden = true;
            input.setAttribute("aria-expanded", "false");
        }

        function showMessage(message) {
            results.innerHTML = `<p class="search-results__message">${escapeHTML(message)}</p>`;
        }

        async function searchCatalog(query, version) {
            if (!query) {
                closeResults();
                return;
            }

            input.setAttribute("aria-expanded", "true");
            results.hidden = false;
            positionResults();
            showMessage("Searching Kpako...");

            try {
                const catalog = await getCatalog();
                if (version !== searchVersion) return;

                const rawTerms = query.toLocaleLowerCase().split(/\s+/);
                const terms = [];
                let i;

                for (i = 0; i < rawTerms.length; i++) {
                    if (rawTerms[i]) {
                        terms.push(rawTerms[i]);
                    }
                }

                const matches = [];

                for (i = 0; i < catalog.items.length; i++) {
                    const video = catalog.items[i];
                    const searchableText = [
                        video.title,
                        video.channelTitle,
                        video.description,
                        video.category
                    ].join(" ").toLocaleLowerCase();

                    if (Array.isArray(video.tags)) {
                        searchableText += " " + video.tags.join(" ").toLocaleLowerCase();
                    }

                    let matchesEveryTerm = true;

                    for (let termIndex = 0; termIndex < terms.length; termIndex++) {
                        if (searchableText.indexOf(terms[termIndex]) === -1) {
                            matchesEveryTerm = false;
                            break;
                        }
                    }

                    if (matchesEveryTerm && matches.length < 8) {
                        matches.push(video);
                    }
                }

                if (matches.length === 0) {
                    showMessage(catalog.hasLoadErrors
                        ? "Some Kpako content could not be loaded. Try again later."
                        : "No matching videos or Reels were found on Kpako.");
                    return;
                }

                let resultsHTML = "";

                for (i = 0; i < matches.length; i++) {
                    resultsHTML += makeResult(matches[i]);
                }

                results.innerHTML = resultsHTML;
                if (catalog.hasLoadErrors) {
                    results.insertAdjacentHTML(
                        "beforeend",
                        '<p class="search-results__message">Some Kpako content could not be loaded.</p>'
                    );
                }
                positionResults();
            } catch (error) {
                console.error("Could not search the Kpako catalog:", error);
                if (version === searchVersion) {
                    showMessage("Kpako search is unavailable. Please try again.");
                }
            }
        }

        input.addEventListener("input", function () {
            clearTimeout(debounceTimer);
            const query = input.value.trim();

            if (!query) {
                closeResults();
                return;
            }

            const version = ++searchVersion;
            debounceTimer = setTimeout(
                function () {
                    searchCatalog(query, version);
                },
                180
            );
        });

        input.addEventListener("keydown", function (event) {
            if (event.key === "Escape") closeResults();
        });

        form.addEventListener("submit", function (event) {
            event.preventDefault();
            const query = input.value.trim();

            if (!query) {
                return;
            }

            const encodedQuery = encodeURIComponent(query).replace(/%20/g, "+");

            window.location.href = "home.html?q=" + encodedQuery;
        });

        document.addEventListener("click", function (event) {
            if (!form.contains(event.target) && !results.contains(event.target)) {
                closeResults();
            }
        });

        window.addEventListener("resize", positionResults);
        window.addEventListener("scroll", positionResults, true);
    }
}

document.addEventListener("DOMContentLoaded", initializeKpakoSearch);


/* 14. Desktop Sidebar Toggle */

function initializeDesktopSidebarToggle() {
    var sidebar = document.querySelector(".sidebar");
    var header = document.querySelector(".site-header");

    if (!sidebar || !header) {
        return;
    }

    var desktopButton = document.createElement("button");
    var searchForm = header.querySelector(".search");
    var desktopScreen = window.matchMedia("(min-width: 56.25em)");

    desktopButton.className = "desktop-menu-btn";
    desktopButton.type = "button";
    desktopButton.setAttribute("aria-controls", "site-nav");
    desktopButton.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-menu"></use></svg>';

    if (searchForm) {
        header.insertBefore(desktopButton, searchForm);
    } else {
        header.appendChild(desktopButton);
    }

    desktopButton.addEventListener("click", function () {
        if (!desktopScreen.matches) {
            return;
        }

        var isHidden = document.body.classList.toggle("sidebar-hidden");

        try {
            localStorage.setItem("kpako_sidebar_hidden", String(isHidden));
        } catch (error) {
            console.log("Unable to save the sidebar choice.");
        }

        desktopButton.setAttribute("aria-expanded", String(!isHidden));
        desktopButton.setAttribute(
            "aria-label",
            isHidden ? "Show sidebar" : "Hide sidebar"
        );
    });

    desktopButton.hidden = !desktopScreen.matches;

    if (desktopScreen.matches) {
        var savedChoice = false;

        try {
            savedChoice = localStorage.getItem("kpako_sidebar_hidden") === "true";
        } catch (error) {
            savedChoice = false;
        }

        document.body.classList.toggle("sidebar-hidden", savedChoice);
        desktopButton.setAttribute("aria-expanded", String(!savedChoice));
        desktopButton.setAttribute(
            "aria-label",
            savedChoice ? "Show sidebar" : "Hide sidebar"
        );
    }

    var screenChangeHandler = function (event) {
        desktopButton.hidden = !event.matches;

        if (!event.matches) {
            document.body.classList.remove("sidebar-hidden");
            return;
        }

        var savedChoice = false;

        try {
            savedChoice = localStorage.getItem("kpako_sidebar_hidden") === "true";
        } catch (error) {
            savedChoice = false;
        }

        document.body.classList.toggle("sidebar-hidden", savedChoice);
        desktopButton.setAttribute("aria-expanded", String(!savedChoice));
        desktopButton.setAttribute(
            "aria-label",
            savedChoice ? "Show sidebar" : "Hide sidebar"
        );
    };

    if (desktopScreen.addEventListener) {
        desktopScreen.addEventListener("change", screenChangeHandler);
    } else {
        desktopScreen.addListener(screenChangeHandler);
    }
}

document.addEventListener("DOMContentLoaded", initializeDesktopSidebarToggle);


/* 15. Mobile Sidebar Outside Click */

function initializeMobileSidebarOutsideClick() {
    document.addEventListener("click", function (event) {
        if (!window.matchMedia("(max-width: 48em)").matches) {
            return;
        }

        var sidebar = document.querySelector(".sidebar");
        var menuButton = document.querySelector(".menu-btn");
        var isOpen = sidebar && (
            sidebar.classList.contains("is-open") ||
            document.body.classList.contains("sidebar-open")
        );

        if (menuButton && menuButton.contains(event.target)) {
            var wasOpen = document.body.classList.contains("mobile-sidebar-open");

            if (isOpen === wasOpen) {
                isOpen = !wasOpen;

                if (document.body.classList.contains("page-watch")) {
                    document.body.classList.toggle("sidebar-open", isOpen);
                } else {
                    sidebar.classList.toggle("is-open", isOpen);
                }
            }

            document.body.classList.toggle("mobile-sidebar-open", isOpen);
            menuButton.setAttribute("aria-expanded", String(isOpen));
            return;
        }

        if (!isOpen) {
            document.body.classList.remove("mobile-sidebar-open");
            return;
        }

        if (
            sidebar.contains(event.target) ||
            (menuButton && menuButton.contains(event.target))
        ) {
            return;
        }

        sidebar.classList.remove("is-open");
        document.body.classList.remove("sidebar-open");
        document.body.classList.remove("mobile-sidebar-open");

        if (menuButton) {
            menuButton.setAttribute("aria-expanded", "false");
        }
    });
}

initializeMobileSidebarOutsideClick();