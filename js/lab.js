let allProjects = [];
let lastModalTrigger = null;

document.addEventListener("DOMContentLoaded", () => {
    fetchLabPageData();
    setupFilters();
    setupLabModal();
});

async function fetchLabPageData() {
    try {
        const [labResp, linksResp] = await Promise.all([
            window.fetchAPI("/lab"),
            window.fetchAPI("/useful_links"),
        ]);

        const projects = normalizeArray(labResp).sort(sortByOrderAsc);
        allProjects = projects;
        updateFilterCounts(allProjects);

        if (allProjects.length > 0) {
            renderLabGrid(allProjects);
        } else {
            renderEmptyState();
        }

        const usefulLinks = normalizeArray(linksResp).sort(sortByOrderAsc);
        renderUsefulLinks(usefulLinks);
    } catch (error) {
        console.error("Error fetching lab data:", error);
        updateFilterCounts([]);
        renderEmptyState();
        renderUsefulLinks([]);
    } finally {
        if (typeof window.initMarginaliaScrollSpy === "function") {
            window.initMarginaliaScrollSpy();
        }
    }
}

function normalizeArray(response) {
    if (!response) return [];
    if (Array.isArray(response)) return response;
    if (response && Array.isArray(response.data)) return response.data;
    return [];
}

function sortByOrderAsc(a, b) {
    const orderA = a.sort_order !== undefined && a.sort_order !== null ? Number(a.sort_order) : Number(a.id || 0);
    const orderB = b.sort_order !== undefined && b.sort_order !== null ? Number(b.sort_order) : Number(b.id || 0);
    return orderA - orderB;
}

function renderUsefulLinks(links) {
    const container = document.getElementById("useful-links-list");
    if (!container) return;

    if (!links || links.length === 0) {
        container.innerHTML = `
            <div class="useful-links-empty">
                No useful links added yet. Add entries via the Admin Dashboard once the <code>useful_links</code> endpoint is connected.
            </div>
        `;
        return;
    }

    container.innerHTML = links
        .map((item, idx) => {
            const descHtml =
                typeof window.marked !== "undefined" && window.marked.parseInline && item.description
                    ? window.marked.parseInline(item.description)
                    : escapeHtml(item.description || "");

            return `
                <article class="useful-link-row animate-on-scroll">
                    <span class="useful-link-idx">${String(idx + 1).padStart(2, "0")}</span>
                    <div class="useful-link-body">
                        <div class="useful-link-heading">
                            <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="useful-link-title">
                                ${escapeHtml(item.title)}
                            </a>
                            ${item.category ? `<span class="useful-link-cat">${escapeHtml(item.category)}</span>` : ""}
                            ${item.subtitle ? `<span class="useful-link-subtitle">${escapeHtml(item.subtitle)}</span>` : ""}
                        </div>
                        ${descHtml ? `<p class="useful-link-desc">${descHtml}</p>` : ""}
                    </div>
                    <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="useful-link-cta">
                        Visit <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
                    </a>
                </article>
            `;
        })
        .join("");

    if (typeof window.initScrollObserver === "function") {
        window.initScrollObserver();
    }
}

function updateFilterCounts(projects) {
    const counts = { all: projects.length, active: 0, experimental: 0, completed: 0, archived: 0 };
    projects.forEach((p) => {
        const s = (p.status || "archived").toLowerCase();
        if (s in counts) counts[s]++;
    });
    Object.entries(counts).forEach(([key, val]) => {
        const el = document.getElementById(`count-${key}`);
        if (el) el.textContent = String(val);
    });
}

function setupFilters() {
    const filterBtns = document.querySelectorAll(".filter-btn");
    filterBtns.forEach((btn) => {
        btn.addEventListener("click", (e) => {
            filterBtns.forEach((b) => {
                b.classList.remove("active");
                b.setAttribute("aria-pressed", "false");
            });
            const current = e.currentTarget;
            current.classList.add("active");
            current.setAttribute("aria-pressed", "true");

            const filter = current.getAttribute("data-filter");
            if (filter === "all") {
                renderLabGrid(allProjects);
            } else {
                const filtered = allProjects.filter((p) => (p.status || "").toLowerCase() === filter);
                renderLabGrid(filtered);
            }
        });
    });
}

function getStatusClass(status) {
    if (!status) return "status-archived";
    const s = status.toLowerCase();
    if (s.includes("active")) return "status-active";
    if (s.includes("experimental")) return "status-experimental";
    if (s.includes("completed")) return "status-completed";
    return "status-archived";
}

function parseJSONSafely(str, fallback = []) {
    if (!str) return fallback;
    try {
        return typeof str === "string" ? JSON.parse(str) : str;
    } catch {
        return fallback;
    }
}

function stripMarkdown(md) {
    return String(md || "")
        .replace(/[#*_`>\[\]]/g, "")
        .replace(/\([^)]*\)/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

function getProjectResources(project) {
    const assets = parseJSONSafely(project.assets_json, []).map((a) => ({
        label: a.name || a.label || "File",
        url: a.url,
        icon: a.icon || "fa-solid fa-file",
    }));
    const links = parseJSONSafely(project.links_json, []).map((l) => ({
        label: l.name || l.label || "View",
        url: l.url,
        icon: l.icon || "fa-solid fa-link",
    }));
    return [...links, ...assets].filter((item) => item.url);
}

function renderLabGrid(projects) {
    const grid = document.getElementById("lab-grid");
    if (!grid) return;

    grid.innerHTML = "";

    if (!projects || projects.length === 0) {
        renderEmptyState();
        return;
    }

    projects.forEach((project) => {
        const tags = parseJSONSafely(project.tags_json, []);
        const resources = getProjectResources(project);
        const statusStr = project.status || "Archived";
        const statusClass = getStatusClass(statusStr);
        const coverUrl = project.cover_image_url || project.image_url || "";
        const previewText = stripMarkdown(project.description || "");

        const card = document.createElement("article");
        card.className = "surface-card lab-card animate-on-scroll";

        const imageHtml = coverUrl
            ? `<img src="${escapeHtml(coverUrl)}" alt="${escapeHtml(project.title || "Lab project")}" class="lab-card-img" loading="lazy">`
            : `<div class="lab-card-fallback"><i class="fa-solid fa-flask" aria-hidden="true"></i></div>`;

        const tagsHtml = tags.length
            ? `<div class="lab-card-tags">${tags
                  .slice(0, 4)
                  .map((t) => `<span class="lab-tag">${escapeHtml(t)}</span>`)
                  .join("")}${tags.length > 4 ? `<span class="lab-tag">+${tags.length - 4}</span>` : ""}</div>`
            : "";

        const linksHtml = resources.length
            ? `<div class="lab-card-links-group">${resources
                  .slice(0, 2)
                  .map(
                      (r) =>
                          `<a href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer" class="lab-card-link"><i class="${escapeHtml(r.icon)}" aria-hidden="true"></i> ${escapeHtml(r.label)}</a>`,
                  )
                  .join("")}</div>`
            : "";

        card.innerHTML = `
            <div class="lab-card-image-wrapper">
                ${imageHtml}
                <div class="status-badge">
                    <span class="status-dot ${statusClass}" aria-hidden="true"></span>
                    <span>${escapeHtml(statusStr)}</span>
                </div>
            </div>
            <div class="lab-card-content">
                <h3 class="lab-card-title">${escapeHtml(project.title || "Untitled Project")}</h3>
                ${project.subtitle ? `<p class="lab-card-subtitle">${escapeHtml(project.subtitle)}</p>` : ""}
                ${tagsHtml}
                ${previewText ? `<p class="lab-card-preview">${escapeHtml(previewText)}</p>` : ""}
                <div class="lab-card-footer">
                    ${linksHtml}
                    <button type="button" class="lab-read-more-btn">
                        Read more <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
                    </button>
                </div>
            </div>
        `;

        const readMoreBtn = card.querySelector(".lab-read-more-btn");
        if (readMoreBtn) {
            readMoreBtn.addEventListener("click", () => openLabModal(project, readMoreBtn));
        }

        grid.appendChild(card);
    });

    if (typeof window.initScrollObserver === "function") {
        window.initScrollObserver();
    }
}

function renderEmptyState() {
    const grid = document.getElementById("lab-grid");
    if (!grid) return;
    grid.innerHTML = `
        <div class="lab-empty">
            <i class="fa-solid fa-vial-circle-check" aria-hidden="true"></i>
            <h3>No projects found</h3>
            <p>Try selecting a different status filter or check back later.</p>
        </div>
    `;
}

/* =========================================
   ACCESSIBLE PROJECT DETAIL MODAL
   ========================================= */
function setupLabModal() {
    const modal = document.getElementById("lab-modal");
    const closeBtn = document.getElementById("lab-modal-close");
    if (!modal) return;

    if (closeBtn) closeBtn.addEventListener("click", closeLabModal);

    modal.addEventListener("click", (e) => {
        if (e.target === modal) closeLabModal();
    });

    document.addEventListener("keydown", (e) => {
        if (modal.style.display === "none" || !modal.classList.contains("active")) return;

        if (e.key === "Escape") {
            closeLabModal();
        } else if (e.key === "Tab") {
            const focusable = Array.from(
                modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'),
            ).filter((el) => !el.disabled && el.offsetParent !== null);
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

function openLabModal(project, triggerEl) {
    const modal = document.getElementById("lab-modal");
    const closeBtn = document.getElementById("lab-modal-close");
    const statusEl = document.getElementById("lab-modal-status");
    const mediaEl = document.getElementById("lab-modal-media");
    const titleEl = document.getElementById("lab-modal-title");
    const subtitleEl = document.getElementById("lab-modal-subtitle");
    const tagsEl = document.getElementById("lab-modal-tags");
    const descEl = document.getElementById("lab-modal-desc");
    const actionsEl = document.getElementById("lab-modal-actions");

    if (!modal) return;

    lastModalTrigger = triggerEl || document.activeElement;

    const statusStr = project.status || "Archived";
    const statusClass = getStatusClass(statusStr);
    const coverUrl = project.cover_image_url || project.image_url || "";
    const tags = parseJSONSafely(project.tags_json, []);
    const resources = getProjectResources(project);

    if (statusEl) {
        statusEl.innerHTML = `<span class="status-dot ${statusClass}" aria-hidden="true"></span><span>${escapeHtml(statusStr)}</span>`;
    }
    if (mediaEl) {
        mediaEl.innerHTML = coverUrl
            ? `<img src="${escapeHtml(coverUrl)}" alt="${escapeHtml(project.title || "Lab project cover")}">`
            : "";
    }
    if (titleEl) titleEl.textContent = project.title || "Untitled Project";
    if (subtitleEl) subtitleEl.textContent = project.subtitle || "";
    if (tagsEl) {
        tagsEl.innerHTML = tags.map((t) => `<span class="lab-tag">${escapeHtml(t)}</span>`).join("");
    }
    if (descEl) {
        descEl.innerHTML =
            typeof window.marked !== "undefined" && window.marked.parse && project.description
                ? window.marked.parse(project.description)
                : `<p>${escapeHtml(project.description || "No description provided.")}</p>`;
    }
    if (actionsEl) {
        actionsEl.innerHTML = resources
            .map(
                (r) =>
                    `<a href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer" class="lab-card-link"><i class="${escapeHtml(r.icon)}" aria-hidden="true"></i> ${escapeHtml(r.label)}</a>`,
            )
            .join("");
    }

    modal.style.display = "flex";
    void modal.offsetWidth;
    modal.classList.add("active");
    document.body.style.overflow = "hidden";
    if (closeBtn) closeBtn.focus();
}

function closeLabModal() {
    const modal = document.getElementById("lab-modal");
    if (!modal) return;

    modal.classList.remove("active");
    setTimeout(() => {
        modal.style.display = "none";
        document.body.style.overflow = "";
        if (lastModalTrigger && typeof lastModalTrigger.focus === "function") {
            lastModalTrigger.focus();
        }
    }, 220);
}
