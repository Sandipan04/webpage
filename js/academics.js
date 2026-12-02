document.addEventListener("DOMContentLoaded", async () => {
    const [dbResearchRaw, dbQualsRaw, dbAwardsRaw, dbAchievementsRaw] = await Promise.all([
        fetchAPI("/research"),
        fetchAPI("/qualifications"),
        fetchAPI("/awards"),
        fetchAPI("/achievements"),
    ]);

    const dbResearch = normalizeAcademicsList(dbResearchRaw).sort((a, b) => (b.sort_order || 0) - (a.sort_order || 0));
    const dbQuals = normalizeAcademicsList(dbQualsRaw).sort((a, b) => (b.sort_order || 0) - (a.sort_order || 0));
    const dbAwards = normalizeAcademicsList(dbAwardsRaw).sort((a, b) => (b.sort_order || 0) - (a.sort_order || 0));
    const dbAchievements = normalizeAcademicsList(dbAchievementsRaw).sort((a, b) => (b.sort_order || 0) - (a.sort_order || 0));

    const data = {
        research: dbResearch.map((r) => ({
            ...r,
            links: parseJsonSafe(r.links_json, []),
        })),
        qualifications: dbQuals.map((q) => ({
            ...q,
            semesters: parseJsonSafe(q.semesters_json, []),
        })),
        awards: dbAwards,
        achievements: dbAchievements.map((a) => ({
            ...a,
            scores: parseJsonSafe(a.scores_json, []),
        })),
    };

    renderRailSummary(data);
    renderResearch(data.research);
    renderQualifications(data.qualifications);
    renderAwards(data.awards);
    renderAchievements(data.achievements);

    if (typeof window.initScrollObserver === "function") {
        window.initScrollObserver();
    }
    if (typeof window.initMarginaliaScrollSpy === "function") {
        window.initMarginaliaScrollSpy();
    }

    focusResearchFromHash();
});

function focusResearchFromHash() {
    const hash = window.location.hash;
    if (!hash || !hash.startsWith("#research-")) return;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;

    const toggleBtn = target.querySelector(".toggle-desc-btn");
    const descPanel = target.querySelector(".research-desc");
    if (toggleBtn && descPanel && !descPanel.classList.contains("expanded")) {
        descPanel.classList.add("expanded");
        toggleBtn.setAttribute("aria-expanded", "true");
        toggleBtn.innerHTML = '<i class="fa-solid fa-align-left" aria-hidden="true"></i> Hide Description';
    }

    target.scrollIntoView({ behavior: "smooth", block: "start" });
}

function normalizeAcademicsList(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw.data)) return raw.data;
    return [];
}

function parseJsonSafe(str, fallback = []) {
    if (!str) return fallback;
    try {
        return typeof str === "string" ? JSON.parse(str) : str;
    } catch {
        return fallback;
    }
}

function renderRailSummary(data) {
    const statsEl = document.getElementById("academics-rail-stats");
    if (!statsEl) return;
    const topQual = data.qualifications[0];
    statsEl.innerHTML = `
        <div class="rail-meta-row">
            <span class="rail-meta-key">Research</span>
            <span class="rail-meta-val">${data.research.length} entries</span>
        </div>
        ${
            topQual && topQual.overall_score
                ? `
        <div class="rail-meta-row">
            <span class="rail-meta-key">Standing</span>
            <span class="rail-meta-val">${escapeHtml(topQual.overall_score)}</span>
        </div>`
                : ""
        }
        <div class="rail-meta-row">
            <span class="rail-meta-key">Awards</span>
            <span class="rail-meta-val">${data.awards.length}</span>
        </div>
        <div class="rail-meta-row">
            <span class="rail-meta-key">Active</span>
            <span class="rail-meta-val" id="rail-active-section">§ 01 Research</span>
        </div>
    `;
}

function renderResearch(projects) {
    const grid = document.getElementById("research-grid");
    if (!grid) return;

    if (!projects.length) {
        grid.innerHTML = '<div class="empty-state"><p>No research records found.</p></div>';
        return;
    }

    grid.innerHTML = projects
        .map((proj, idx) => {
            const parsedDesc = proj.description
                ? typeof marked !== "undefined"
                    ? marked.parse(proj.description)
                    : escapeHtml(proj.description)
                : "";

            const hasLinks = proj.report_url || proj.slides_url || (proj.links && proj.links.length);

            return `
                <article ${proj.id !== undefined && proj.id !== null ? `id="research-${escapeHtml(proj.id)}"` : ""} class="research-entry animate-on-scroll">
                    <span class="entry-index">${String(idx + 1).padStart(2, "0")}</span>
                    <div class="research-entry-body">
                        <div class="research-entry-top">
                            <h3>${escapeHtml(proj.title)}</h3>
                            ${proj.timeline ? `<span class="research-timeline">${escapeHtml(proj.timeline)}</span>` : ""}
                        </div>
                        <div class="research-meta">
                            ${proj.subtitle ? `<span class="research-meta-chip"><i class="fa-solid fa-tag" aria-hidden="true"></i> <span>${escapeHtml(proj.subtitle)}</span></span>` : ""}
                            ${proj.guide ? `<span class="research-meta-chip"><i class="fa-solid fa-user-tie" aria-hidden="true"></i> <span>${escapeHtml(proj.guide)}</span></span>` : ""}
                            ${proj.place ? `<span class="research-meta-chip"><i class="fa-solid fa-location-dot" aria-hidden="true"></i> <span>${escapeHtml(proj.place)}</span></span>` : ""}
                            ${proj.collaborators ? `<span class="research-meta-chip"><i class="fa-solid fa-users" aria-hidden="true"></i> <span>${escapeHtml(proj.collaborators)}</span></span>` : ""}
                        </div>

                        <div class="research-actions-bar">
                            ${
                                parsedDesc
                                    ? `
                                <button type="button" class="toggle-desc-btn" aria-expanded="false" onclick="toggleResearchDesc(this)">
                                    <i class="fa-solid fa-align-left" aria-hidden="true"></i> View Description
                                </button>`
                                    : ""
                            }
                            ${
                                hasLinks
                                    ? `
                                <div class="asset-links">
                                    ${proj.report_url ? `<a href="${escapeHtml(proj.report_url)}" class="asset-btn" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-file-pdf" aria-hidden="true"></i> Report</a>` : ""}
                                    ${proj.slides_url ? `<a href="${escapeHtml(proj.slides_url)}" class="asset-btn" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-person-chalkboard" aria-hidden="true"></i> Slides</a>` : ""}
                                    ${(proj.links || []).map((link) => `<a href="${escapeHtml(link.url)}" class="asset-btn" target="_blank" rel="noopener noreferrer"><i class="${escapeHtml(link.icon || "fa-solid fa-link")}" aria-hidden="true"></i> ${escapeHtml(link.name)}</a>`).join("")}
                                </div>`
                                    : ""
                            }
                        </div>

                        ${parsedDesc ? `<div class="research-desc markdown-content">${parsedDesc}</div>` : ""}
                    </div>
                </article>
            `;
        })
        .join("");
}

window.toggleResearchDesc = function (btn) {
    const entry = btn.closest(".research-entry-body");
    if (!entry) return;
    const panel = entry.querySelector(".research-desc");
    if (!panel) return;
    const expanded = panel.classList.toggle("expanded");
    btn.setAttribute("aria-expanded", String(expanded));
    btn.innerHTML = expanded
        ? '<i class="fa-solid fa-align-left" aria-hidden="true"></i> Hide Description'
        : '<i class="fa-solid fa-align-left" aria-hidden="true"></i> View Description';
};

function renderQualifications(quals) {
    const container = document.getElementById("qualifications-container");
    if (!container) return;

    if (!quals.length) {
        container.innerHTML = '<div class="empty-state"><p>No qualification records found.</p></div>';
        return;
    }

    container.innerHTML = `
        <div class="qualification-timeline">
            ${quals
                .map(
                    (qual) => `
                <article class="qualification-block animate-on-scroll">
                    <div class="qual-header">
                        <div class="qual-header-top">
                            <div>
                                <h3>${escapeHtml(qual.program)}</h3>
                                <div class="qual-institution">${escapeHtml(qual.institution)}</div>
                                <div class="timeline">${escapeHtml(qual.timeline)}</div>
                            </div>
                            ${
                                qual.overall_score
                                    ? `
                                <div class="overall-score-badge">
                                    <span class="score-label">Overall</span>
                                    <span class="score-value">${escapeHtml(qual.overall_score)}</span>
                                </div>
                            `
                                    : ""
                            }
                        </div>
                    </div>

                    ${
                        qual.semesters && qual.semesters.length > 0
                            ? `
                        <div class="qual-actions">
                            <button type="button" class="toggle-desc-btn" aria-expanded="false" onclick="toggleSemestersVisibility(this)">
                                <i class="fa-solid fa-layer-group" aria-hidden="true"></i> View Coursework (${qual.semesters.length})
                            </button>
                        </div>
                        <div class="accordions-container">
                            ${qual.semesters
                                .map(
                                    (sem) => `
                                <details class="semester-accordion">
                                    <summary>
                                        <span>${escapeHtml(sem.name)}</span>
                                        <span class="semester-summary-right">
                                            ${sem.score ? `<span class="semester-score">${escapeHtml(sem.score)}</span>` : ""}
                                            <i class="fa-solid fa-chevron-down semester-chevron" aria-hidden="true"></i>
                                        </span>
                                    </summary>
                                    <div class="semester-content">
                                        ${(sem.courses || [])
                                            .map(
                                                (course) => `
                                            <div class="course-row">
                                                <span class="course-name">${escapeHtml(course.name)}</span>
                                                <span class="course-score">${escapeHtml(course.score)}</span>
                                            </div>
                                        `,
                                            )
                                            .join("")}
                                    </div>
                                </details>
                            `,
                                )
                                .join("")}
                        </div>
                    `
                            : ""
                    }
                </article>
            `,
                )
                .join("")}
        </div>
    `;
}

window.toggleSemestersVisibility = function (btn) {
    const block = btn.closest(".qualification-block");
    if (!block) return;
    const container = block.querySelector(".accordions-container");
    if (!container) return;

    const expanded = container.classList.toggle("expanded");
    btn.setAttribute("aria-expanded", String(expanded));
    const count = block.querySelectorAll(".semester-accordion").length;
    btn.innerHTML = expanded
        ? `<i class="fa-solid fa-layer-group" aria-hidden="true"></i> Hide Coursework (${count})`
        : `<i class="fa-solid fa-layer-group" aria-hidden="true"></i> View Coursework (${count})`;
};

function renderAwards(awards) {
    const grid = document.getElementById("awards-grid");
    if (!grid) return;

    if (!awards.length) {
        grid.innerHTML = '<div class="empty-state"><p>No awards listed.</p></div>';
        return;
    }

    grid.innerHTML = awards
        .map((award) => {
            const parsedDesc = award.description
                ? typeof marked !== "undefined"
                    ? marked.parse(award.description)
                    : escapeHtml(award.description)
                : "";
            return `
                <article class="award-row animate-on-scroll">
                    <span class="award-row-date">${escapeHtml(award.date || "—")}</span>
                    <div class="award-row-body">
                        <h3>${escapeHtml(award.title)}</h3>
                        ${award.subtitle ? `<div class="award-meta">${escapeHtml(award.subtitle)}</div>` : ""}
                        ${parsedDesc ? `<div class="markdown-content">${parsedDesc}</div>` : ""}
                    </div>
                    ${award.link ? `<div class="asset-links"><a href="${escapeHtml(award.link)}" class="asset-btn" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-link" aria-hidden="true"></i> View</a></div>` : "<span></span>"}
                </article>
            `;
        })
        .join("");
}

function renderAchievements(achievements) {
    const grid = document.getElementById("achievements-grid");
    if (!grid) return;

    if (!achievements.length) {
        grid.innerHTML = '<div class="empty-state"><p>No test records listed.</p></div>';
        return;
    }

    grid.innerHTML = achievements
        .map(
            (ach) => `
            <article class="surface-card achievement-card animate-on-scroll">
                <h3>${escapeHtml(ach.title)}</h3>
                <div class="achievement-meta">${escapeHtml([ach.subtitle, ach.date].filter(Boolean).join(" · "))}</div>
                <div class="achievement-score-wrap">
                    ${(ach.scores || [])
                        .map(
                            (s) => `
                        <div class="score-box">
                            <span class="score-label">${escapeHtml(s.label)}</span>
                            <span class="score-value-large">${escapeHtml(s.value)}</span>
                        </div>
                    `,
                        )
                        .join("")}
                </div>
                ${ach.asset_url ? `<div class="asset-links"><a href="${escapeHtml(ach.asset_url)}" class="asset-btn" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i> View Record</a></div>` : ""}
            </article>
        `,
        )
        .join("");
}
