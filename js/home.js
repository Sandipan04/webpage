const MONTH_INDEX = {
    jan: 0, january: 0,
    feb: 1, february: 1,
    mar: 2, march: 2,
    apr: 3, april: 3,
    may: 4,
    jun: 5, june: 5,
    jul: 6, july: 6,
    aug: 7, august: 7,
    sep: 8, sept: 8, september: 8,
    oct: 9, october: 9,
    nov: 10, november: 10,
    dec: 11, december: 11,
};

document.addEventListener("DOMContentLoaded", async () => {
    const [
        dbProfileRaw,
        dbContactsRaw,
        dbSkillsRaw,
        dbResearchRaw,
        dbLabRaw,
        dbActivitiesRaw,
        dbVolunteeringRaw,
    ] = await Promise.all([
        fetchAPI("/profile"),
        fetchAPI("/contacts"),
        fetchAPI("/skills"),
        fetchAPI("/research"),
        fetchAPI("/lab"),
        fetchAPI("/club_activities"),
        fetchAPI("/volunteering"),
    ]);

    const dbProfile = Array.isArray(dbProfileRaw) ? dbProfileRaw[0] || {} : dbProfileRaw || {};
    const dbContacts = normalizeList(dbContactsRaw);
    const dbSkills = normalizeList(dbSkillsRaw);

    const dbResearch = normalizeList(dbResearchRaw).sort((a, b) => {
        const valA = toSortValue(a, -Infinity);
        const valB = toSortValue(b, -Infinity);
        if (valA === valB) return 0;
        return valB - valA;
    });

    const dbLab = normalizeList(dbLabRaw).sort((a, b) => {
        const orderA = toSortValue(a, Number(a.id || 0));
        const orderB = toSortValue(b, Number(b.id || 0));
        return orderA - orderB;
    });

    const dbClubActivities = normalizeList(dbActivitiesRaw)
        .filter((act) => isUpcomingActivityDate(act.date))
        .sort((a, b) => toSortValue(b, 0) - toSortValue(a, 0));

    const dbVolunteering = normalizeList(dbVolunteeringRaw)
        .filter((vol) => isUpcomingActivityDate(vol.date))
        .sort((a, b) => toSortValue(b, 0) - toSortValue(a, 0));

    const data = {
        hero: {
            name: dbProfile.name || "Sandipan Samanta",
            tagline: dbProfile.tagline || "Integrated MSc Mathematics, NISER Bhubaneswar",
            photo: dbProfile.profile_image_url || "https://placehold.net/240x264?text=Profile",
        },
        about_markdown: dbProfile.about_markdown || "",
        contacts: dbContacts,
        skills: dbSkills.map((s) => ({
            category: s.category,
            items: parseJsonSafe(s.items_json, []),
        })),
        featuredResearch: dbResearch.slice(0, 1),
        featuredLab: dbLab.filter(
            (p) => String(p.status || "").trim().toLowerCase() === "active",
        ),
        upcomingExtra: [
            ...dbClubActivities.map((act) => ({
                kind: "club",
                title: act.title || "Untitled Activity",
                subtitle: [act.subtitle || act.club_name, act.date].filter(Boolean).join(" · "),
                href: act.club_name
                    ? `extracurriculars.html#${makeSlug(act.club_name)}`
                    : "extracurriculars.html",
            })),
            ...dbVolunteering.map((vol) => ({
                kind: "volunteering",
                title: vol.event_name || vol.title || "Volunteering",
                subtitle: [vol.subtitle, vol.date].filter(Boolean).join(" · "),
                href: "extracurriculars.html#sec-volunteering",
            })),
        ],
    };

    renderHomeHero(data.hero);
    renderAboutAndContact(data);
    renderFeaturedWork(data.featuredResearch, data.featuredLab, data.upcomingExtra);
    renderSkillsTable(data.skills);

    if (window.MathJax && typeof MathJax.typesetPromise === "function") {
        MathJax.typesetPromise().catch((err) => console.warn("MathJax error", err));
    }

    if (typeof window.initScrollObserver === "function") {
        window.initScrollObserver();
    }
    if (typeof window.initMarginaliaScrollSpy === "function") {
        window.initMarginaliaScrollSpy();
    }
});

function toSortValue(item, fallback) {
    const raw = item && item.sort_order;
    if (raw === null || raw === undefined || String(raw).trim() === "") return fallback;
    const n = Number(raw);
    return Number.isFinite(n) ? n : fallback;
}

function makeSlug(text) {
    return String(text || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "");
}

function parseSingleDateBoundary(token) {
    if (!token) return null;
    const cleaned = String(token).trim().replace(/,/g, " ").replace(/\s+/g, " ");

    // ISO YYYY-MM-DD
    let m = cleaned.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (m) {
        return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59, 999);
    }

    // DD MMM YYYY (e.g. "14 mar 2024")
    m = cleaned.match(/^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/i);
    if (m && Object.prototype.hasOwnProperty.call(MONTH_INDEX, m[2].toLowerCase())) {
        return new Date(
            Number(m[3]),
            MONTH_INDEX[m[2].toLowerCase()],
            Number(m[1]),
            23, 59, 59, 999,
        );
    }

    // MMM DD YYYY (e.g. "Jan 11 2025")
    m = cleaned.match(/^([a-z]+)\s+(\d{1,2})\s+(\d{4})$/i);
    if (m && Object.prototype.hasOwnProperty.call(MONTH_INDEX, m[1].toLowerCase())) {
        return new Date(
            Number(m[3]),
            MONTH_INDEX[m[1].toLowerCase()],
            Number(m[2]),
            23, 59, 59, 999,
        );
    }

    // MMM YYYY (e.g. "mar 2024" -> last day of month)
    m = cleaned.match(/^([a-z]+)\s+(\d{4})$/i);
    if (m && Object.prototype.hasOwnProperty.call(MONTH_INDEX, m[1].toLowerCase())) {
        return new Date(Number(m[2]), MONTH_INDEX[m[1].toLowerCase()] + 1, 0, 23, 59, 59, 999);
    }

    return null;
}

function parseActivityEndDate(dateStr) {
    if (!dateStr || typeof dateStr !== "string") return null;
    const trimmed = dateStr.trim();
    if (!trimmed) return null;

    // Range like "14 mar 2024 - 15 mar 2024", "oct 2024 - nov 2024", or "14 mar 2024 to 15 mar 2024"
    let parts = trimmed.split(/\s+(?:–|—|-|to)\s+/i).filter(Boolean);
    if (parts.length === 1) {
        parts = trimmed.split(/\s*[–—]\s*/).filter(Boolean);
    }
    const lastToken = parts[parts.length - 1];
    return parseSingleDateBoundary(lastToken);
}

function isUpcomingActivityDate(dateStr) {
    const endDate = parseActivityEndDate(dateStr);
    if (!endDate || Number.isNaN(endDate.getTime())) return false;
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);
    return endDate.getTime() > todayEnd.getTime();
}

function normalizeList(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw.data)) return raw.data;
    return [];
}

function parseJsonSafe(value, fallback = []) {
    if (!value) return fallback;
    try {
        return typeof value === "string" ? JSON.parse(value) : value;
    } catch {
        return fallback;
    }
}

function renderHomeHero(heroData) {
    const heroContent = document.getElementById("hero-content");
    if (!heroContent) return;

    heroContent.innerHTML = `
        <div class="hero-text-wrap">
            <span class="hero-kicker font-mono">NISER Bhubaneswar · Harmonic &amp; Functional Analysis</span>
            <h1 class="hero-title">${escapeHtml(heroData.name)}</h1>
            <p class="hero-subtitle">${escapeHtml(heroData.tagline)}</p>
            <div class="hero-actions">
                <a href="academics.html" class="btn-primary">
                    View Research <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>
                </a>
                <a href="lab.html" class="btn-secondary">
                    Explore The Lab
                </a>
            </div>
        </div>

        <figure class="hero-portrait-frame">
            <div class="hero-image-box">
                <img
                    src="${escapeHtml(heroData.photo)}"
                    alt="${escapeHtml(heroData.name)}"
                    class="hero-image"
                    onerror="this.src='https://placehold.net/240x264?text=Profile'"
                />
            </div>
            <figcaption class="hero-portrait-caption">
                <span>Fig 01 · Portrait</span>
                <span>NISER</span>
            </figcaption>
        </figure>
    `;
}

function renderAboutAndContact(data) {
    const grid = document.getElementById("about-contact-grid");
    if (!grid) return;

    const parsedAbout =
        typeof marked !== "undefined" && data.about_markdown
            ? marked.parse(data.about_markdown)
            : escapeHtml(data.about_markdown || "Biography unavailable.");

    grid.innerHTML = `
        <div class="editorial-bio animate-on-scroll">
            <div class="markdown-content">${parsedAbout}</div>
        </div>
        <aside class="contact-ledger animate-on-scroll">
            <div class="ledger-heading">
                <span>Correspondence</span>
                <span class="ledger-heading-meta">${data.contacts.length} ${data.contacts.length === 1 ? "channel" : "channels"}</span>
            </div>
            <div class="contact-list">
                ${
                    data.contacts.length
                        ? data.contacts
                              .map(
                                  (c) => `
                            <a href="${escapeHtml(c.url)}" class="contact-item" target="_blank" rel="noopener noreferrer">
                                <i class="${escapeHtml(c.icon)}" aria-hidden="true"></i>
                                <span>${escapeHtml(c.label)}</span>
                                <i class="fa-solid fa-arrow-up-right-from-square contact-arrow" aria-hidden="true"></i>
                            </a>
                        `,
                              )
                              .join("")
                        : '<p style="color: var(--text-muted); font-size: var(--fs-sm); padding: 8px 0;">No contact links configured.</p>'
                }
            </div>
        </aside>
    `;
}

function renderFeaturedWork(researchList, labList, upcomingExtra = []) {
    const container = document.getElementById("featured-work");
    if (!container) return;

    const items = [
        ...researchList.map((r) => ({
            categoryLabel: "Academic Project",
            title: r.title || "Untitled Research",
            subtitle: r.subtitle || [r.place, r.timeline].filter(Boolean).join(" · "),
            href: "academics.html#sec-research",
        })),
        ...labList.map((p) => ({
            categoryLabel: "Personal Project · The Lab",
            title: p.title || "Untitled Project",
            subtitle: p.subtitle || "",
            href: "lab.html#sec-projects",
        })),
        ...upcomingExtra.map((ext) => ({
            categoryLabel: "Extracurricular",
            title: ext.title,
            subtitle: ext.subtitle,
            href: ext.href,
        })),
    ];

    if (!items.length) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fa-regular fa-folder-open" aria-hidden="true"></i>
                <p>Recent research, active lab builds, and upcoming activities will appear here once loaded.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = items
        .map(
            (item) => `
            <article class="surface-card work-card animate-on-scroll">
                <span class="work-card-type">${escapeHtml(item.categoryLabel)}</span>
                <h3>${escapeHtml(item.title)}</h3>
                ${item.subtitle ? `<div class="work-card-meta">${escapeHtml(item.subtitle)}</div>` : ""}
                <div class="work-card-footer">
                    <a href="${item.href}" class="asset-btn">
                        Read more <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>
                    </a>
                </div>
            </article>
        `,
        )
        .join("");
}

function renderSkillsTable(skills) {
    const grid = document.getElementById("skills-grid");
    if (!grid) return;

    if (!skills.length) {
        grid.innerHTML = `<div class="empty-state"><p>No skill categories available.</p></div>`;
        return;
    }

    grid.innerHTML = skills
        .map(
            (skillGroup) => `
            <div class="spec-row animate-on-scroll">
                <div class="spec-category">
                    <span class="spec-category-name">${escapeHtml(skillGroup.category)}</span>
                    <span class="spec-category-count">${String(skillGroup.items.length).padStart(2, "0")}</span>
                </div>
                <div class="skill-tags-wrap">
                    ${skillGroup.items
                        .map((item) =>
                            item.url
                                ? `<a href="${escapeHtml(item.url)}" class="tag-chip" target="_blank" rel="noopener noreferrer">${escapeHtml(item.label)}</a>`
                                : `<span class="tag-chip">${escapeHtml(item.label)}</span>`,
                        )
                        .join("")}
                </div>
            </div>
        `,
        )
        .join("");
}
