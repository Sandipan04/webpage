let albumsData = [];
let albumCurrentSlides = [];
let currentLightboxAlbum = -1;
let currentLightboxImage = -1;
let lastFocusedElement = null;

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

        albumCurrentSlides = new Array(albumsData.length).fill(0);
        renderGalleryRail(albumsData);
        renderGalleries(albumsData);
    } catch (error) {
        console.error("Failed to fetch galleries:", error);
        if (container) {
            container.innerHTML = '<div class="empty-state"><p>Unable to load gallery albums.</p></div>';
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
            <div class="empty-state">
                <i class="fa-regular fa-images" aria-hidden="true"></i>
                <p>No gallery albums available yet.</p>
            </div>
        `;
        return;
    }

    galleries.forEach((album, albumIndex) => {
        if (!album.parsedImages || album.parsedImages.length === 0) return;

        const card = document.createElement("article");
        card.id = `album-${albumIndex}`;
        card.className = "surface-card gallery-card animate-on-scroll";

        const descHtml = album.description
            ? window.marked
                ? window.marked.parse(album.description)
                : escapeHtml(album.description)
            : "";

        let html = `
            <div class="gallery-info">
                <div class="gallery-card-top">
                    <h2 class="gallery-title">${escapeHtml(album.title)}</h2>
                    <span class="gallery-frame-count">${album.parsedImages.length} ${album.parsedImages.length === 1 ? "frame" : "frames"}</span>
                </div>
                ${album.description ? `<div class="gallery-description markdown-content">${descHtml}</div>` : ""}
            </div>
            <div class="slideshow-container" id="slideshow-${albumIndex}">
        `;

        album.parsedImages.forEach((img, imgIndex) => {
            html += `
                <div class="slide ${imgIndex === 0 ? "active" : ""}" id="slide-${albumIndex}-${imgIndex}">
                    <img
                        src="${escapeHtml(img.url)}"
                        alt="${escapeHtml(img.caption || album.title)}"
                        loading="lazy"
                        tabindex="0"
                        role="button"
                        aria-label="Open ${escapeHtml(img.caption || album.title)} in viewer"
                        onclick="openLightbox(${albumIndex}, ${imgIndex})"
                        onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openLightbox(${albumIndex}, ${imgIndex});}"
                    />
                    ${img.caption ? `<div class="slide-caption">${escapeHtml(img.caption)}</div>` : ""}
                </div>
            `;
        });

        if (album.parsedImages.length > 1) {
            html += `
                <button type="button" class="slide-btn prev-btn" onclick="changeSlide(${albumIndex}, -1)" aria-label="Previous image">
                    <i class="fa-solid fa-chevron-left" aria-hidden="true"></i>
                </button>
                <button type="button" class="slide-btn next-btn" onclick="changeSlide(${albumIndex}, 1)" aria-label="Next image">
                    <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
                </button>
                <div class="slide-indicators" id="indicators-${albumIndex}">
                    ${album.parsedImages
                        .map(
                            (_, imgIndex) => `
                        <button type="button" class="dot ${imgIndex === 0 ? "active" : ""}" onclick="goToSlide(${albumIndex}, ${imgIndex})" aria-label="Slide ${imgIndex + 1}"></button>
                    `,
                        )
                        .join("")}
                </div>
            `;
        }

        html += `</div>`;

        if (album.subtitle) {
            html += `<div class="gallery-meta">${escapeHtml(album.subtitle)}</div>`;
        }

        card.innerHTML = html;
        container.appendChild(card);
    });
}

window.changeSlide = function (albumIndex, direction) {
    const album = albumsData[albumIndex];
    if (!album || !album.parsedImages.length) return;

    let newIndex = albumCurrentSlides[albumIndex] + direction;
    if (newIndex < 0) newIndex = album.parsedImages.length - 1;
    if (newIndex >= album.parsedImages.length) newIndex = 0;

    goToSlide(albumIndex, newIndex);
};

window.goToSlide = function (albumIndex, slideIndex) {
    const slideshow = document.getElementById(`slideshow-${albumIndex}`);
    if (!slideshow) return;

    slideshow.querySelectorAll(".slide").forEach((slide, idx) => {
        slide.classList.toggle("active", idx === slideIndex);
    });

    slideshow.querySelectorAll(".dot").forEach((dot, idx) => {
        dot.classList.toggle("active", idx === slideIndex);
    });

    albumCurrentSlides[albumIndex] = slideIndex;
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
            const focusable = [closeBtn, prevBtn, nextBtn].filter((el) => el && el.offsetParent !== null);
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
    if (!lightbox) return;

    lastFocusedElement = document.activeElement;
    currentLightboxAlbum = albumIndex;
    currentLightboxImage = imageIndex;
    updateLightboxContent();

    lightbox.style.display = "flex";
    void lightbox.offsetWidth;
    lightbox.classList.add("active");
    document.body.style.overflow = "hidden";
    if (closeBtn) closeBtn.focus();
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

    const imgEl = document.getElementById("lightbox-img");
    const captionEl = document.getElementById("lightbox-caption");
    const counterEl = document.getElementById("lightbox-counter");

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
}
