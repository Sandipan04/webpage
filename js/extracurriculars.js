function makeSlug(text) {
    return String(text || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "");
}

function normalizeExtraList(raw) {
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

document.addEventListener("DOMContentLoaded", async () => {
    const [dbClubsRaw, dbActivitiesRaw, dbVolunteeringRaw, dbCompetitionsRaw] = await Promise.all([
        fetchAPI("/clubs"),
        fetchAPI("/club_activities"),
        fetchAPI("/volunteering"),
        fetchAPI("/competitions"),
    ]);

    const dbClubs = normalizeExtraList(dbClubsRaw).sort((a, b) => (b.sort_order || 0) - (a.sort_order || 0));
    const dbClubActivities = normalizeExtraList(dbActivitiesRaw).sort((a, b) => (b.sort_order || 0) - (a.sort_order || 0));
    const dbVolunteering = normalizeExtraList(dbVolunteeringRaw).sort((a, b) => (b.sort_order || 0) - (a.sort_order || 0));
    const dbCompetitions = normalizeExtraList(dbCompetitionsRaw);

    const activitiesMap = {};
    dbClubActivities.forEach((act) => {
        if (!activitiesMap[act.club_name]) activitiesMap[act.club_name] = [];
        activitiesMap[act.club_name].push({
            ...act,
            assets: parseJsonSafe(act.assets_json, []),
            links: parseJsonSafe(act.links_json, []),
        });
    });

    const data = {
        clubs: dbClubs.map((c) => ({
            ...c,
            roles: parseJsonSafe(c.roles_json, []),
            activities: activitiesMap[c.name] || [],
        })),
        volunteering: dbVolunteering.map((v) => ({
            ...v,
            assets: parseJsonSafe(v.assets_json, []),
            links: parseJsonSafe(v.links_json, []),
        })),
        competitions: dbCompetitions,
    };

    renderExtraRail(data.clubs);
    renderClubs(data.clubs);
    renderVolunteering(data.volunteering);

    if (window.MathJax && typeof MathJax.typesetPromise === "function") {
        MathJax.typesetPromise().catch((err) => console.warn("MathJax error", err));
    }

    if (typeof window.initScrollObserver === "function") {
        window.initScrollObserver();
    }
    if (typeof window.initMarginaliaScrollSpy === "function") {
        window.initMarginaliaScrollSpy();
    }

    if (window.location.hash) {
        setTimeout(() => {
            const targetElement = document.querySelector(window.location.hash);
            if (targetElement) {
                const y = targetElement.getBoundingClientRect().top + window.scrollY - 84;
                window.scrollTo({ top: y, behavior: "smooth" });
            }
        }, 120);
    }
});

function renderExtraRail(clubs) {
    const rail = document.getElementById("extra-rail-nav");
    if (!rail) return;

    const clubLinks = clubs
        .map(
            (club, idx) => `
        <a href="#${makeSlug(club.name)}" class="${idx === 0 ? "active" : ""}">
            <span class="rail-idx">${String(idx + 1).padStart(2, "0")}</span>
            <span>${escapeHtml(club.name.replace(/\s*\(.*?\)\s*/g, ""))}</span>
        </a>
    `,
        )
        .join("");

    rail.innerHTML = `
        ${clubLinks}
        <a href="#sec-volunteering">
            <span class="rail-idx">§ 02</span>
            <span>Volunteering</span>
        </a>
    `;
}

function renderActionLinks(assets, links) {
    const items = [
        ...(assets || []).map(
            (asset) =>
                `<a href="${escapeHtml(asset.url)}" class="asset-btn" target="_blank" rel="noopener noreferrer"><i class="${escapeHtml(asset.icon || "fa-solid fa-file")}" aria-hidden="true"></i> ${escapeHtml(asset.name)}</a>`,
        ),
        ...(links || []).map(
            (link) =>
                `<a href="${escapeHtml(link.url)}" class="asset-btn" target="_blank" rel="noopener noreferrer"><i class="${escapeHtml(link.icon || "fa-solid fa-link")}" aria-hidden="true"></i> ${escapeHtml(link.name)}</a>`,
        ),
    ];
    return items.length ? `<div class="asset-links">${items.join("")}</div>` : "";
}

function renderClubs(clubs) {
    const container = document.getElementById("clubs-container");
    if (!container) return;

    if (!clubs.length) {
        container.innerHTML = '<div class="empty-state"><p>No club records found.</p></div>';
        return;
    }

    container.innerHTML = clubs
        .map(
            (club) => `
        <section class="club-section animate-on-scroll" id="${makeSlug(club.name)}">
            <div class="club-header">
                <h3>${escapeHtml(club.name)}</h3>
                <div class="club-meta">
                    ${(club.roles || [])
                        .map(
                            (role) => `
                        <div class="role-pill">
                            <span class="role-title">${escapeHtml(role.title)}</span>
                            ${role.timeline ? `<span class="role-timeline">${escapeHtml(role.timeline)}</span>` : ""}
                        </div>
                    `,
                        )
                        .join("")}
                </div>
            </div>
            ${
                club.activities && club.activities.length > 0
                    ? `
                <div class="activity-grid">
                    ${club.activities
                        .map((act) => {
                            const parsedDesc = act.description
                                ? typeof marked !== "undefined"
                                    ? marked.parse(act.description)
                                    : escapeHtml(act.description)
                                : "";

                            return `
                            <article class="surface-card activity-card animate-on-scroll">
                                <div><span class="activity-type-tag">${escapeHtml(act.type || "Activity")}</span></div>
                                <h4>${escapeHtml(act.title)}</h4>
                                <div class="activity-meta">
                                    ${act.subtitle ? `<span><strong>Event:</strong> ${escapeHtml(act.subtitle)}</span>` : ""}
                                    ${act.date ? `<span class="meta-date">${escapeHtml(act.date)}</span>` : ""}
                                    ${act.speakers ? `<span><strong>Speaker(s):</strong> ${escapeHtml(act.speakers)}</span>` : ""}
                                </div>

                                ${
                                    parsedDesc
                                        ? `
                                    <div class="activity-desc-container">
                                        <button type="button" class="toggle-desc-btn" aria-expanded="false" onclick="toggleDescriptionPanel(this)">
                                            <i class="fa-solid fa-align-left" aria-hidden="true"></i> View Description
                                        </button>
                                        <div class="activity-desc markdown-content">${parsedDesc}</div>
                                    </div>
                                `
                                        : ""
                                }

                                ${renderActionLinks(act.assets, act.links)}
                            </article>
                            `;
                        })
                        .join("")}
                </div>
            `
                    : '<div class="empty-state"><p>No specific highlights listed yet.</p></div>'
            }
        </section>
    `,
        )
        .join("");
}

function renderVolunteering(volunteering) {
    const grid = document.getElementById("volunteering-grid");
    if (!grid) return;

    if (!volunteering.length) {
        grid.innerHTML = '<div class="empty-state"><p>No volunteering records found.</p></div>';
        return;
    }

    grid.innerHTML = volunteering
        .map((vol) => {
            const parsedDesc = vol.description
                ? typeof marked !== "undefined"
                    ? marked.parse(vol.description)
                    : escapeHtml(vol.description)
                : "";

            return `
            <article class="surface-card activity-card volunteering-card animate-on-scroll">
                <div><span class="activity-type-tag volunteering-type-tag">Volunteering</span></div>
                <h4 class="volunteering-title">${escapeHtml(vol.event_name)}</h4>
                <div class="activity-meta volunteering-meta">
                    ${vol.subtitle ? `<span>${escapeHtml(vol.subtitle)}</span>` : ""}
                    ${vol.date ? `<span class="meta-date">${escapeHtml(vol.date)}</span>` : ""}
                </div>

                ${
                    parsedDesc
                        ? `
                    <div class="activity-desc-container">
                        <button type="button" class="toggle-desc-btn" aria-expanded="false" onclick="toggleDescriptionPanel(this)">
                            <i class="fa-solid fa-align-left" aria-hidden="true"></i> View Description
                        </button>
                        <div class="activity-desc markdown-content">${parsedDesc}</div>
                    </div>
                `
                        : ""
                }

                ${renderActionLinks(vol.assets, vol.links)}
            </article>
        `;
        })
        .join("");
}
