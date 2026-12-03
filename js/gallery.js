let albumsData = [];
let currentLightboxAlbum = -1;
let currentLightboxImage = -1;
let lastFocusedElement = null;
const PREVIEW_LIMIT = 9;

document.addEventListener("DOMContentLoaded", () => {
    fetchGalleries();
    setupLightbox();
});

async function fetchGalleries() {
    const container = document.getElementById("gallery-grid");
    try {
        const response = await window.fetchAPI("/gallery");
        let galleries = Array.isArray(response) ? response : (response && response.data) || [];
        galleries.sort((a, b) => (b.sort_order || 0) - (a.sort_order || 0));

        albumsData = galleries.map((album) => {
            let images = [];
            if (album.images_json) {
                try {
                    images =
                        typeof album.images_json === "string"
                            ? JSON.parse(album.images_json)
                            : album.images_json;
                } catch (e) {
                    console.error("Error parsing images:", e);
                }
            }
            return { ...album, parsedImages: Array.isArray(images) ? images : [] };
        });

        renderGalleryRail(albumsData);
        renderGalleries(albumsData);
    } catch (error) {
        console.error("Failed to fetch galleries:", error);
        if (container) {
            container.innerHTML = '<div class="manuscript-section empty-state"><p>Unable to load gallery albums.</p></div>';
        }
    } finally {
        if (typeof window.initScrollObserver === "function") {
            window.initScrollObserver();
        }
        if (typeof window.initMarginaliaScrollSpy === "function") {
            window.initMarginaliaScrollSpy();
        }
    }
}

function renderGalleryRail(galleries) {
    const rail = document.getElementById("gallery-rail-nav");
    const albumCountEl = document.getElementById("rail-album-count");
    const frameCountEl = document.getElementById("rail-frame-count");

    const valid = galleries
        .map((a, idx) => ({ a, idx }))
        .filter(({ a }) => a.parsedImages && a.parsedImages.length > 0);

    const totalFrames = valid.reduce((sum, { a }) => sum + a.parsedImages.length, 0);
    if (albumCountEl) albumCountEl.textContent = String(valid.length);
    if (frameCountEl) frameCountEl.textContent = String(totalFrames);

    if (!rail) return;
    rail.innerHTML = valid
        .map(
            ({ a, idx }, order) => `
        <a href="#album-${idx}" class="${order === 0 ? "active" : ""}">
            <span class="rail-idx">${String(order + 1).padStart(2, "0")}</span>
            <span>${escapeHtml(a.title)}</span>
        </a>
    `,
        )
        .join("");
}

function renderGalleries(galleries) {
    const container = document.getElementById("gallery-grid");
    if (!container) return;

    container.innerHTML = "";

    const validAlbums = galleries.filter((a) => a.parsedImages && a.parsedImages.length > 0);
    if (!validAlbums.length) {
        container.innerHTML = `
            <section class="manuscript-section empty-state">
                <i class="fa-regular fa-images" aria-hidden="true"></i>
                <p>No gallery albums available yet.</p>
            </section>
        `;
        return;
    }

    let orderCounter = 0;

    galleries.forEach((album, albumIndex) => {
        const images = album.parsedImages;
        if (!images || images.length === 0) return;

        orderCounter += 1;
        const folio = document.createElement("section");
        folio.id = `album-${albumIndex}`;
        folio.className = "manuscript-section album-folio animate-on-scroll";

        const descHtml = album.description
            ? window.marked
                ? window.marked.parse(album.description)
                : escapeHtml(album.description)
            : "";

        const frameLabel = `${images.length} ${images.length === 1 ? "frame" : "frames"}`;

        let mediaHtml = "";
        if (images.length === 1) {
            const single = images[0];
            const altText = single.caption || album.title || "Gallery image";
            mediaHtml = `
                <figure class="album-single-figure">
                    <button
                        type="button"
                        class="album-single-btn"
                        aria-label="Open ${escapeHtml(altText)} in viewer"
                        onclick="openLightbox(${albumIndex}, 0)"
                    >
                        <img src="${escapeHtml(single.url)}" alt="${escapeHtml(altText)}" loading="lazy" />
                    </button>
                    ${single.caption ? `<figcaption class="album-single-caption">${escapeHtml(single.caption)}</figcaption>` : ""}
                </figure>
            `;
        } else {
            const isSmallAlbum = images.length <= 3;
            const hasOverflow = images.length > PREVIEW_LIMIT + 1;
            const thumbsHtml = images
                .map((img, imgIndex) => {
                    const isLead = !isSmallAlbum && imgIndex === 0;
                    const isExtra = hasOverflow && imgIndex >= PREVIEW_LIMIT;
                    const classes = ["sheet-thumb"];
                    if (isLead) classes.push("is-lead");
                    if (isExtra) classes.push("is-extra");
                    const altText = img.caption || `${album.title} frame ${imgIndex + 1}`;
                    return `
                        <button
                            type="button"
                            class="${classes.join(" ")}"
                            aria-label="Open ${escapeHtml(altText)} in viewer"
                            title="${escapeHtml(img.caption || `Frame ${imgIndex + 1}`)}"
                            onclick="openLightbox(${albumIndex}, ${imgIndex})"
                        >
                            <img src="${escapeHtml(img.url)}" alt="${escapeHtml(altText)}" loading="lazy" />
                            <span class="sheet-thumb-idx">${String(imgIndex + 1).padStart(2, "0")}</span>
                        </button>
                    `;
                })
                .join("");

            const sheetClass = isSmallAlbum ? "contact-sheet contact-sheet-compact" : "contact-sheet";
            mediaHtml = `<div class="${sheetClass}" id="sheet-${albumIndex}">${thumbsHtml}</div>`;

            if (hasOverflow) {
                mediaHtml += `
                    <div class="sheet-more-bar">
                        <button
                            type="button"
                            class="toggle-desc-btn"
                            aria-expanded="false"
                            onclick="toggleAlbumFrames(${albumIndex}, this)"
                        >
                            <i class="fa-regular fa-images" aria-hidden="true"></i> Show all ${images.length} frames
                        </button>
                    </div>
                `;
            }
        }

        folio.innerHTML = `
            <div class="section-header">
                <div class="section-heading-group">
                    <span class="section-index">${String(orderCounter).padStart(2, "0")}</span>
                    <h2 class="section-title">${escapeHtml(album.title)}</h2>
                </div>
                <div class="album-header-meta">
                    ${album.subtitle ? `<span class="album-subtitle-chip">${escapeHtml(album.subtitle)}</span>` : ""}
                    <span>${frameLabel}</span>
                </div>
            </div>
            ${album.description ? `<div class="album-description markdown-content">${descHtml}</div>` : ""}
            ${mediaHtml}
        `;

        container.appendChild(folio);
    });
}

window.toggleAlbumFrames = function (albumIndex, btn) {
    const sheet = document.getElementById(`sheet-${albumIndex}`);
    const album = albumsData[albumIndex];
    if (!sheet || !album) return;

    const expanded = sheet.classList.toggle("is-expanded");
    btn.setAttribute("aria-expanded", String(expanded));
    const total = album.parsedImages.length;
    btn.innerHTML = expanded
        ? `<i class="fa-solid fa-chevron-up" aria-hidden="true"></i> Show fewer frames`
        : `<i class="fa-regular fa-images" aria-hidden="true"></i> Show all ${total} frames`;
};

function setupLightbox() {
    const lightbox = document.getElementById("lightbox");
    const closeBtn = document.getElementById("lightbox-close");
    const prevBtn = document.getElementById("lightbox-prev");
    const nextBtn = document.getElementById("lightbox-next");

    if (!lightbox) return;
    if (closeBtn) closeBtn.addEventListener("click", closeLightbox);

    lightbox.addEventListener("click", (e) => {
        if (e.target === lightbox) closeLightbox();
    });

    if (prevBtn) prevBtn.addEventListener("click", () => navigateLightbox(-1));
    if (nextBtn) nextBtn.addEventListener("click", () => navigateLightbox(1));

    document.addEventListener("keydown", (e) => {
        if (lightbox.style.display === "none" || !lightbox.classList.contains("active")) return;
        if (e.key === "Escape") {
            closeLightbox();
        } else if (e.key === "ArrowLeft") {
            navigateLightbox(-1);
        } else if (e.key === "ArrowRight") {
            navigateLightbox(1);
        } else if (e.key === "Tab") {
            const thumbs = Array.from(lightbox.querySelectorAll(".lightbox-thumb"));
            const focusable = [closeBtn, prevBtn, nextBtn, ...thumbs].filter((el) => el && el.offsetParent !== null);
            if (!focusable.length) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        }
    });
}

window.openLightbox = function (albumIndex, imageIndex) {
    const lightbox = document.getElementById("lightbox");
    const closeBtn = document.getElementById("lightbox-close");
    const prevBtn = document.getElementById("lightbox-prev");
    const nextBtn = document.getElementById("lightbox-next");
    if (!lightbox) return;

    lastFocusedElement = document.activeElement;
    currentLightboxAlbum = albumIndex;
    currentLightboxImage = imageIndex;

    const album = albumsData[albumIndex];
    const hasMultiple = Boolean(album && album.parsedImages && album.parsedImages.length > 1);
    if (prevBtn) prevBtn.style.display = hasMultiple ? "" : "none";
    if (nextBtn) nextBtn.style.display = hasMultiple ? "" : "none";

    renderLightboxStrip();
    updateLightboxContent();

    lightbox.style.display = "flex";
    void lightbox.offsetWidth;
    lightbox.classList.add("active");
    document.body.style.overflow = "hidden";
    if (closeBtn) closeBtn.focus();
};

function renderLightboxStrip() {
    const strip = document.getElementById("lightbox-strip");
    if (!strip) return;

    const album = albumsData[currentLightboxAlbum];
    if (!album || !album.parsedImages || album.parsedImages.length <= 1) {
        strip.innerHTML = "";
        return;
    }

    strip.innerHTML = album.parsedImages
        .map(
            (img, idx) => `
            <button
                type="button"
                class="lightbox-thumb ${idx === currentLightboxImage ? "active" : ""}"
                aria-label="View frame ${idx + 1}"
                onclick="jumpLightboxSlide(${idx})"
            >
                <img src="${escapeHtml(img.url)}" alt="" />
            </button>
        `,
        )
        .join("");
}

window.jumpLightboxSlide = function (imageIndex) {
    currentLightboxImage = imageIndex;
    updateLightboxContent();
};

function closeLightbox() {
    const lightbox = document.getElementById("lightbox");
    if (!lightbox) return;

    lightbox.classList.remove("active");
    setTimeout(() => {
        lightbox.style.display = "none";
        document.body.style.overflow = "";
        if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
            lastFocusedElement.focus();
        }
    }, 240);
}

function navigateLightbox(direction) {
    if (currentLightboxAlbum === -1 || currentLightboxImage === -1) return;
    const album = albumsData[currentLightboxAlbum];
    if (!album || !album.parsedImages.length) return;

    currentLightboxImage += direction;
    if (currentLightboxImage < 0) {
        currentLightboxImage = album.parsedImages.length - 1;
    } else if (currentLightboxImage >= album.parsedImages.length) {
        currentLightboxImage = 0;
    }
    updateLightboxContent();
}

function updateLightboxContent() {
    const album = albumsData[currentLightboxAlbum];
    if (!album) return;

    const imgData = album.parsedImages[currentLightboxImage];
    if (!imgData) return;

    const albumTitleEl = document.getElementById("lightbox-album-title");
    const imgEl = document.getElementById("lightbox-img");
    const captionEl = document.getElementById("lightbox-caption");
    const counterEl = document.getElementById("lightbox-counter");
    const strip = document.getElementById("lightbox-strip");

    if (albumTitleEl) {
        albumTitleEl.textContent = album.title || "";
    }
    if (imgEl) {
        imgEl.src = imgData.url;
        imgEl.alt = imgData.caption || album.title;
    }
    if (captionEl) {
        captionEl.textContent = imgData.caption || "";
    }
    if (counterEl) {
        counterEl.textContent = `${currentLightboxImage + 1} / ${album.parsedImages.length}`;
    }
    if (strip) {
        strip.querySelectorAll(".lightbox-thumb").forEach((thumb, idx) => {
            const isActive = idx === currentLightboxImage;
            thumb.classList.toggle("active", isActive);
            if (isActive) {
                thumb.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
            }
        });
    }
}
