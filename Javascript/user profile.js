document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  /* 1. Profile Data */

  const $ = selector => document.querySelector(selector);

  /* 1.1 Mobile Navigation */

  const menuBtn = $(".menu-btn");
  const sidebar = $("#site-nav");

  if (menuBtn && sidebar) {
    menuBtn.setAttribute("aria-expanded", "false");

    menuBtn.addEventListener("click", () => {
      const isOpen = sidebar.classList.toggle("is-open");
      menuBtn.setAttribute("aria-expanded", String(isOpen));
    });

    sidebar.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => {
        sidebar.classList.remove("is-open");
        menuBtn.setAttribute("aria-expanded", "false");
      });
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        sidebar.classList.remove("is-open");
        menuBtn.setAttribute("aria-expanded", "false");
      }
    });
  }

  const session = KpakoData.read("kpako_session", null);
  const users = KpakoData.read("kpako_users", []);

  if (!session) {
    window.location.href = "sign in.html";
    return;
  }

  const currentUser = users.find(user =>
    String(user.id) === String(session.id) ||
    (user.email && session.email &&
      user.email.toLowerCase() === session.email.toLowerCase())
  );

  if (!currentUser) {
    window.location.href = "sign in.html";
    return;
  }

  const nameEl = $("#pname");
  const handleEl = $("#profile-handle");
  const bioEl = $("#profile-bio");
  const initialEl = $("#profile-initial");
  const editButton = $("#edit-profile-btn");
  const dialog = $("#edit-profile-dialog");
  const form = $("#edit-profile-form");
  const closeButton = $("#close-edit-btn");
  const cancelButton = $("#cancel-edit-btn");
  const nameInput = $("#edit-name");
  const handleInput = $("#edit-handle");
  const bioInput = $("#edit-bio");
  const tabs = document.querySelectorAll(".profile-tabs [data-filter]");
  const emptyMessage = $("#profile-empty");
  const videosGrid = $("#profile-videos-grid");
  const reelsGrid = $("#profile-reels-grid");
  const requestedTab = new URLSearchParams(window.location.search).get("tab");
  let activeTabName = Array.from(tabs).some(tab => tab.dataset.filter === requestedTab)
    ? requestedTab
    : "my-uploads";

  const following = KpakoData.read("kpako_following", []);
  const followingCount = Array.isArray(following) ? following.length : 0;

  /* 2. Profile Identity and Editing */

  function usernameFor(user) {
    return (user.username || session.username || user.email?.split("@")[0] || "kpako_user")
      .replace(/^@/, "");
  }

  function displayProfile() {
    const displayName = currentUser.name || "KPako user";
    const username = usernameFor(currentUser);

    if (nameEl) nameEl.textContent = displayName;
    if (handleEl) handleEl.textContent = "@" + username;
    if (bioEl) bioEl.textContent = currentUser.bio || "No bio added yet.";
    if (initialEl) initialEl.textContent = displayName.charAt(0).toUpperCase();

    const followingEl = $("#following-count");
    const likesEl = $("#likes-count");
    if (followingEl) followingEl.textContent = followingCount;
    if (likesEl) likesEl.textContent = KpakoData.getLikedVideos().length;

    const followersEl = $("#followers-count");
    if (followersEl) followersEl.textContent = "—";

    const headerAvatar = $(".site-header .avatar");
    if (headerAvatar) headerAvatar.textContent = displayName.charAt(0).toUpperCase();
  }

  function saveUserChanges() {
    KpakoData.write("kpako_users", users);
    KpakoData.write("kpako_session", {
      ...session,
      id: currentUser.id,
      name: currentUser.name,
      username: currentUser.username,
      email: currentUser.email
    });
  }

  editButton?.addEventListener("click", () => {
    nameInput.value = currentUser.name || "";
    handleInput.value = usernameFor(currentUser);
    bioInput.value = currentUser.bio || "";
    dialog.showModal();
  });

  function closeDialog() {
    if (dialog?.open) dialog.close();
  }

  closeButton?.addEventListener("click", closeDialog);
  cancelButton?.addEventListener("click", closeDialog);

  form?.addEventListener("submit", event => {
    event.preventDefault();

    const newName = nameInput.value.trim();
    const newUsername = handleInput.value.trim().replace(/^@/, "").replace(/\s+/g, "").toLowerCase();
    const newBio = bioInput.value.trim();

    if (!newName || !newUsername) {
      alert("Please enter your name and username.");
      return;
    }

    const usernameTaken = users.some(user =>
      String(user.id) !== String(currentUser.id) &&
      (user.username || "").replace(/^@/, "").toLowerCase() === newUsername
    );

    if (usernameTaken) {
      alert("That username is already taken. Please choose another one.");
      return;
    }

    currentUser.name = newName;
    currentUser.username = newUsername;
    currentUser.bio = newBio;

    saveUserChanges();
    displayProfile();
    closeDialog();
  });

  /* 3. Video Formatting and Cards */

  function formatViews(value) {
    const number = Number(value) || 0;
    if (number >= 1000000) return (number / 1000000).toFixed(1).replace(".0", "") + "M views";
    if (number >= 1000) return Math.round(number / 1000) + "K views";
    return number + " views";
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

  function creatorAvatar(video, creator) {
    if (video.channelAvatar) {
      return `<img src="${escapeHTML(video.channelAvatar)}" alt="" loading="lazy">`;
    }

    const words = String(creator || "Creator").trim().split(/\s+/);
    const initials = words.length > 1
      ? words[0][0] + words[1][0]
      : words[0].slice(0, 2);

    return `<span>${escapeHTML(initials.toUpperCase())}</span>`;
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;",
      '"': "&quot;", "'": "&#039;"
    })[character]);
  }

  function videoCard(video, isReel) {
    const title = escapeHTML(video.title);
    const image = escapeHTML(video.thumbnail || "");
    const id = encodeURIComponent(video.id);
    const creator = video.channelTitle || "Unknown Creator";
    const href = isReel
      ? `reels%20feed.html?id=${id}`
      : `movie%20details.html?id=${id}`;

    if (isReel) {
      return `
        <article class="reel-card profile-content-item" data-group="saved-or-liked">
          <a href="${href}" aria-label="Watch reel: ${title}">
            <span class="thumb">
              <img src="${image}" alt="${title}" loading="lazy">
              <span class="views">
                <svg class="icon" aria-hidden="true"><use href="#i-eye"></use></svg>
                ${formatViews(video.views).replace(" views", "")}
              </span>
            </span>
            <div class="reel-card__info">
              <div class="reel-card__creator">
                <span class="reel-card__avatar">${creatorAvatar(video, creator)}</span>
                <p>${escapeHTML(creator)}</p>
              </div>
              <p>${title}</p>
            </div>
          </a>
        </article>`;
    }

    return `
      <div class="profile-content-item" data-group="saved-or-liked">
        <article class="movie-card" data-category="${escapeHTML(video.category)}">
          <a class="movie-card__link" href="${href}">
            <span class="thumb">
              <img src="${image}" alt="${title}" loading="lazy">
              <span class="duration">${formatDuration(video.seconds)}</span>
            </span>
            <div class="movie-card__body">
              <h3>${title}</h3>
              <div class="movie-card__creator">
                <span class="movie-card__avatar">${creatorAvatar(video, creator)}</span>
                <span class="movie-card__creator-name">${escapeHTML(creator)}</span>
              </div>
              <div class="movie-card__meta">
                <span>
                  <svg class="icon" aria-hidden="true"><use href="#i-eye"></use></svg>
                  ${formatViews(video.views)}
                </span>
                <span class="movie-card__likes">♥ ${formatViews(video.likes).replace(" views", "")}</span>
              </div>
            </div>
          </a>
        </article>
      </div>`;
  }

  function renderCollection(container, videos, kind) {
    if (!container) return;
    container.innerHTML = "";

    const filtered = videos.filter(video =>
      kind === "reel" ? video.kind === "reel" : video.kind !== "reel"
    );

    filtered.forEach(video => {
      container.insertAdjacentHTML("beforeend", videoCard(video, kind === "reel"));
    });
  }

  function renderUploads(container, uploads) {
    if (!container) return;
    container.innerHTML = "";

    uploads.forEach(upload => {
      if (!upload.blob) return;

      const videoUrl = URL.createObjectURL(upload.blob);
      const card = document.createElement("article");
      card.className = "movie-card profile-content-item";
      card.innerHTML = `
        <div class="movie-card__link">
          <video controls playsinline preload="metadata"
            style="display:block;width:100%;aspect-ratio:16/9;object-fit:cover">
            <source src="${videoUrl}" type="${escapeHTML(upload.fileType || "video/mp4")}">
          </video>
          <div class="movie-card__body">
            <div><h3>${escapeHTML(upload.title || upload.fileName || "My upload")}</h3>
            <p class="cast">Your upload</p></div>
          </div>
        </div>`;
      container.appendChild(card);
    });
  }

  /* 4. Profile Collections */

  async function renderProfileContent() {
    const saved = KpakoData.getSavedVideos();
    const liked = KpakoData.getLikedVideos();
    const collections = {
      uploads: [],
      savedVideos: saved.filter(video => video.kind !== "reel"),
      savedReels: saved.filter(video => video.kind === "reel"),
      likedVideos: liked.filter(video => video.kind !== "reel"),
      likedReels: liked.filter(video => video.kind === "reel")
    };

    window.kpakoProfileCollections = collections;
    activateTab(activeTabName);

    let uploads = [];
    try {
      uploads = await KpakoData.getUploads();
    } catch (error) {
      console.warn("Could not load uploads:", error);
    }

    collections.uploads = uploads;

    if (activeTabName === "my-uploads") {
      renderUploads(videosGrid, uploads);
    }
  }

  function refreshProfileCollections() {
    const collections = window.kpakoProfileCollections;
    if (!collections) return;

    const saved = KpakoData.getSavedVideos();
    const liked = KpakoData.getLikedVideos();

    collections.savedVideos = saved.filter(video => video.kind !== "reel");
    collections.savedReels = saved.filter(video => video.kind === "reel");
    collections.likedVideos = liked.filter(video => video.kind !== "reel");
    collections.likedReels = liked.filter(video => video.kind === "reel");
  }

  function activateTab(tabName) {
    activeTabName = tabName;
    refreshProfileCollections();

    tabs.forEach(tab => {
      const active = tab.dataset.filter === tabName;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });

    const collections = window.kpakoProfileCollections || {
      uploads: [], savedVideos: [], savedReels: [], likedVideos: [], likedReels: []
    };

    let videos = [];
    let reels = [];

    if (tabName === "saved") {
      videos = collections.savedVideos;
      reels = collections.savedReels;
      renderCollection(videosGrid, videos, "video");
      renderCollection(reelsGrid, reels, "reel");
    } else if (tabName === "likes") {
      videos = collections.likedVideos;
      reels = collections.likedReels;
      renderCollection(videosGrid, videos, "video");
      renderCollection(reelsGrid, reels, "reel");
    } else {
      videos = collections.uploads;
      reels = [];
      renderUploads(videosGrid, videos);
      if (reelsGrid) reelsGrid.innerHTML = "";
    }

    const hasItems = videos.length + reels.length > 0;
    if (emptyMessage) {
      emptyMessage.hidden = hasItems;
      emptyMessage.textContent = tabName === "my-uploads"
        ? "You haven't uploaded anything yet."
        : tabName === "saved"
          ? "You haven't saved any videos yet."
          : "You haven't liked any videos yet.";
    }
  }

  /* 5. Page Events */
  
  tabs.forEach(tab => {
    tab.addEventListener("click", () => activateTab(tab.dataset.filter));
  });

  window.addEventListener("storage", event => {
    const updatedKeys = [
      "kpako_saved",
      "kpako_reactions",
      "kpako_reel_likes",
      "kpako_video_cache"
    ];

    if (event.key === null || updatedKeys.includes(event.key)) {
      displayProfile();
      activateTab(activeTabName);
    }
  });

  displayProfile();
  renderProfileContent();
});
