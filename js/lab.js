let allProjects = [];

document.addEventListener("DOMContentLoaded", () => {
    fetchLabData();
    setupFilters();
});

async function fetchLabData() {
    try {
        const response = await window.fetchAPI("/lab");
        let projects = [];

        if (response && response.success && Array.isArray(response.data)) {
            projects = response.data;
        } else if (Array.isArray(response)) {
            projects = response;
        } else if (response && Array.isArray(response.data)) {
            projects = response.data;
        }

        allProjects = projects.sort((a, b) => (b.sort_order || b.id || 0) - (a.sort_order || a.id || 0));
        updateFilterCounts(allProjects);

        if (allProjects.length > 0) {
            renderLabGrid(allProjects);
        } else {
            renderEmptyState();
        }
    } catch (error) {
        console.error("Error fetching lab data:", error);
        updateFilterCounts([]);
        renderEmptyState();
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
        const links = parseJSONSafely(project.links_json, []);
        const statusStr = project.status || "Archived";
        const statusClass = getStatusClass(statusStr);

        const card = document.createElement("article");
        card.className = "surface-card lab-card animate-on-scroll";

        const imageHtml = project.image_url
            ? `<img src="${escapeHtml(project.image_url)}" alt="${escapeHtml(project.title || "Lab project")}" class="lab-card-img" loading="lazy">`
            : `<div class="lab-card-fallback"><i class="fa-solid fa-flask" aria-hidden="true"></i></div>`;

        const tagsHtml = tags.length
            ? `<div class="lab-card-tags">${tags.map((t) => `<span class="lab-tag">${escapeHtml(t)}</span>`).join("")}</div>`
            : "";

        const linksHtml = links.length
            ? `<div class="lab-card-footer">${links
                  .map(
                      (l) =>
                          `<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer" class="lab-card-link"><i class="${escapeHtml(l.icon || "fa-solid fa-link")}" aria-hidden="true"></i> ${escapeHtml(l.label || l.name || "View")}</a>`,
                  )
                  .join("")}</div>`
            : "";

        const descHtml =
            typeof window.marked !== "undefined" && window.marked.parse && project.description
                ? window.marked.parse(project.description)
                : escapeHtml(project.description || "");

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
                ${tagsHtml}
                <div class="lab-card-desc markdown-content">${descHtml}</div>
                ${linksHtml}
            </div>
        `;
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
