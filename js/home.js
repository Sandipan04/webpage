const PORTRAIT_FALLBACK_SVG =
    "data:image/svg+xml;charset=UTF-8," +
    encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 267" fill="none">
            <rect width="240" height="267" fill="#efe9dd"/>
            <circle cx="120" cy="96" r="38" stroke="#6e6458" stroke-width="2"/>
            <path d="M52 224c8-38 35-60 68-60s60 22 68 60" stroke="#6e6458" stroke-width="2" stroke-linecap="round"/>
        </svg>`,
    );

document.addEventListener("DOMContentLoaded", () => {
    loadHomepageData();
});

async function fetchEndpoint(endpoint) {
    if (typeof window.fetchAPIWithStatus === "function") {
        return window.fetchAPIWithStatus(endpoint);
    }
    const data = await window.fetchAPI(endpoint);
    return {
        ok: data !== null,
        data,
        error: data === null ? "Unable to reach the server." : null,
    };
}

async function loadHomepageData() {
    const liveStatus = document.getElementById("home-status-live");
    const [profileRes, contactsRes, skillsRes, researchRes, labRes] = await Promise.all([
        fetchEndpoint("/profile"),
        fetchEndpoint("/contacts"),
        fetchEndpoint("/skills"),
        fetchEndpoint("/research"),
        fetchEndpoint("/lab"),
    ]);

    const errors = {
        profile: !profileRes.ok ? profileRes.error : null,
        contacts: !contactsRes.ok ? contactsRes.error : null,
        skills: !skillsRes.ok ? skillsRes.error : null,
        research: !researchRes.ok ? researchRes.error : null,
        lab: !labRes.ok ? labRes.error : null,
    };

    const dbProfileRaw = profileRes.data;
    const dbProfile = Array.isArray(dbProfileRaw) ? dbProfileRaw[0] || {} : dbProfileRaw || {};
    const dbContacts = normalizeList(contactsRes.data);
    const dbSkills = normalizeList(skillsRes.data);
    const dbResearch = normalizeList(researchRes.data).sort(
        (a, b) => (b.sort_order || 0) - (a.sort_order || 0),
    );
    const dbLab = normalizeList(labRes.data).sort((a, b) => {
        const orderA =
            a.sort_order !== undefined && a.sort_order !== null ? Number(a.sort_order) : Number(a.id || 0);
        const orderB =
            b.sort_order !== undefined && b.sort_order !== null ? Number(b.sort_order) : Number(b.id || 0);
        return orderA - orderB;
    });

    const data = {
        hero: {
            name: dbProfile.name || "Sandipan Samanta",
            tagline:
                dbProfile.tagline ||
                "Integrated MSc Mathematics graduate (July 2026), NISER Bhubaneswar",
            photo: dbProfile.profile_image_url || PORTRAIT_FALLBACK_SVG,
        },
        about_markdown: dbProfile.about_markdown || "",
        contacts: dbContacts,
        skills: dbSkills.map((s) => ({
            category: s.category,
            items: parseJsonSafe(s.items_json, []),
        })),
        featuredResearch: dbResearch.slice(0, 3),
        featuredLab: dbLab.slice(0, 2),
    };

    renderHomeHero(data.hero);
    renderAboutAndContact(data, errors);
    renderFeaturedWork(data.featuredResearch, data.featuredLab, errors);
    renderSkillsTable(data.skills, errors.skills);

    if (liveStatus) {
        const failedCount = Object.values(errors).filter(Boolean).length;
        liveStatus.textContent = failedCount
            ? "Some portfolio sections could not be loaded. Retry buttons are available."
            : "Portfolio content loaded.";
    }

    if (window.MathJax && typeof MathJax.typesetPromise === "function") {
        MathJax.typesetPromise().catch((err) => console.warn("MathJax error", err));
    }

    if (typeof window.initScrollObserver === "function") {
        window.initScrollObserver();
    }
    if (typeof window.initMarginaliaScrollSpy === "function") {
        window.initMarginaliaScrollSpy();
    }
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

function renderRetryBanner(message) {
    return `
        <div class="api-error-banner" role="alert">
            <div class="api-error-text">
                <i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i>
                <span>${escapeHtml(message)}</span>
            </div>
            <button type="button" class="btn-secondary api-retry-btn" onclick="loadHomepageData()">
                <i class="fa-solid fa-rotate-right" aria-hidden="true"></i> Retry
            </button>
        </div>
    `;
}

function renderHomeHero(heroData) {
    const titleEl = document.getElementById("hero-title");
    const subtitleEl = document.getElementById("hero-subtitle");
    const imageBox = document.getElementById("hero-image-box");

    if (titleEl) {
        titleEl.textContent = heroData.name;
    }
    if (subtitleEl) {
        subtitleEl.textContent = heroData.tagline;
    }
    if (imageBox) {
        const img = document.createElement("img");
        img.src = heroData.photo;
        img.alt = heroData.name;
        img.className = "hero-image";
        img.decoding = "async";
        img.addEventListener(
            "error",
            () => {
                img.src = PORTRAIT_FALLBACK_SVG;
            },
            { once: true },
        );
        imageBox.replaceChildren(img);
    }
}

function renderAboutAndContact(data, errors = {}) {
    const grid = document.getElementById("about-contact-grid");
    if (!grid) return;

    let bioHtml = "";
    if (errors.profile) {
        bioHtml = renderRetryBanner(`Could not load biography (${errors.profile}).`);
    } else if (data.about_markdown) {
        const parsed =
            typeof marked !== "undefined"
                ? marked.parse(data.about_markdown)
                : `<p>${escapeHtml(data.about_markdown)}</p>`;
        bioHtml = `<div class="markdown-content">${parsed}</div>`;
    } else {
        bioHtml = '<p class="empty-inline-note">No biography published yet.</p>';
    }

    let contactsHtml = "";
    if (errors.contacts) {
        contactsHtml = renderRetryBanner(`Could not load correspondence links (${errors.contacts}).`);
    } else if (data.contacts.length) {
        contactsHtml = data.contacts
            .map(
                (c) => `
                    <a href="${escapeHtml(c.url)}" class="contact-item" target="_blank" rel="noopener noreferrer">
                        <i class="${escapeHtml(c.icon)}" aria-hidden="true"></i>
                        <span>${escapeHtml(c.label)}</span>
                        <i class="fa-solid fa-arrow-up-right-from-square contact-arrow" aria-hidden="true"></i>
                    </a>
                `,
            )
            .join("");
    } else {
        contactsHtml = '<p class="empty-inline-note">No contact links configured.</p>';
    }

    grid.innerHTML = `
        <div class="editorial-bio animate-on-scroll">
            ${bioHtml}
        </div>
        <aside class="contact-ledger animate-on-scroll">
            <div class="ledger-heading">
                <span>Correspondence</span>
                <span class="ledger-heading-meta">${data.contacts.length} ${data.contacts.length === 1 ? "channel" : "channels"}</span>
            </div>
            <div class="contact-list">
                ${contactsHtml}
            </div>
        </aside>
    `;
}

function buildWorkRowHtml(item, idx) {
    const assetLinksHtml = (item.assetLinks || [])
        .map(
            (link) => `
                <a href="${escapeHtml(link.url)}" class="work-asset-link" target="_blank" rel="noopener noreferrer">
                    ${escapeHtml(link.label)} <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
                </a>
            `,
        )
        .join("");

    const tagsHtml = (item.tags || [])
        .map((tag) => `<span class="work-tag-inline">${escapeHtml(tag)}</span>`)
        .join("");

    return `
        <article class="work-row animate-on-scroll">
            <span class="work-idx">${String(idx + 1).padStart(2, "0")}</span>
            <div class="work-main">
                <div class="work-kicker-row">
                    <span class="work-kind">${escapeHtml(item.kind)}</span>
                    ${tagsHtml}
                </div>
                <h4 class="work-title">${escapeHtml(item.title)}</h4>
                ${item.desc ? `<p class="work-desc">${escapeHtml(item.desc)}${item.truncated ? "..." : ""}</p>` : ""}
            </div>
            <div class="work-aside">
                ${item.date ? `<span class="work-date">${escapeHtml(item.date)}</span>` : ""}
                <div class="work-aside-links">
                    ${assetLinksHtml}
                    <a href="${escapeHtml(item.href)}" class="work-link">
                        ${escapeHtml(item.linkLabel)} <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>
                    </a>
                </div>
            </div>
        </article>
    `;
}

function renderFeaturedWork(researchList, labList, errors = {}) {
    const container = document.getElementById("featured-work");
    if (!container) return;

    const researchItems = researchList.map((r) => {
        const assetLinks = [];
        if (r.report_url) assetLinks.push({ label: "PDF", url: r.report_url });
        if (r.slides_url) assetLinks.push({ label: "Slides", url: r.slides_url });

        return {
            kind: "Research",
            date: r.timeline || "",
            tags: [],
            title: r.title,
            desc: [r.subtitle, r.place, r.guide ? `Guide: ${r.guide}` : ""].filter(Boolean).join(" · "),
            truncated: false,
            href:
                r.id !== undefined && r.id !== null
                    ? `academics.html#research-${encodeURIComponent(r.id)}`
                    : "academics.html",
            linkLabel: "Read in Academics",
            assetLinks,
        };
    });

    const labItems = labList.map((p) => {
        const tags = parseJsonSafe(p.tags_json, []);
        const rawLinks = parseJsonSafe(p.links_json, []);
        const assetLinks = rawLinks
            .filter((l) => l && l.url)
            .slice(0, 1)
            .map((l) => ({ label: l.name || l.label || "Site", url: l.url }));

        const plainDesc = stripMarkdown(p.description || "");
        const useSubtitle = Boolean(p.subtitle);
        const descText = useSubtitle ? p.subtitle : plainDesc.slice(0, 140);

        return {
            kind: "Lab",
            date: p.status || "",
            tags: tags.slice(0, 2),
            title: p.title || "Untitled Project",
            desc: descText,
            truncated: !useSubtitle && plainDesc.length > 140,
            href:
                p.id !== undefined && p.id !== null
                    ? `lab.html?project=${encodeURIComponent(p.id)}`
                    : "lab.html",
            linkLabel: "Open in The Lab",
            assetLinks,
        };
    });

    if (errors.research && errors.lab) {
        container.innerHTML = renderRetryBanner(
            `Could not load featured research or lab projects (${errors.research}).`,
        );
        return;
    }

    if (!researchItems.length && !labItems.length && !errors.research && !errors.lab) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fa-regular fa-folder-open" aria-hidden="true"></i>
                <p>No featured research or lab highlights published yet.</p>
            </div>
        `;
        return;
    }

    const groupsHtml = [];

    if (errors.research) {
        groupsHtml.push(renderRetryBanner(`Could not load research highlights (${errors.research}).`));
    } else if (researchItems.length) {
        groupsHtml.push(`
            <div class="work-group">
                <h3 class="work-group-label">Research</h3>
                ${researchItems.map((item, idx) => buildWorkRowHtml(item, idx)).join("")}
            </div>
        `);
    }

    if (errors.lab) {
        groupsHtml.push(renderRetryBanner(`Could not load Lab projects (${errors.lab}).`));
    } else if (labItems.length) {
        groupsHtml.push(`
            <div class="work-group">
                <h3 class="work-group-label">The Lab</h3>
                ${labItems.map((item, idx) => buildWorkRowHtml(item, idx)).join("")}
            </div>
        `);
    }

    container.innerHTML = groupsHtml.join("");
}

function stripMarkdown(md) {
    return String(md)
        .replace(/[#*_`>\[\]]/g, "")
        .replace(/\([^)]*\)/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

function renderSkillsTable(skills, errorMessage = null) {
    const grid = document.getElementById("skills-grid");
    if (!grid) return;

    if (errorMessage) {
        grid.innerHTML = renderRetryBanner(`Could not load skills and interests (${errorMessage}).`);
        return;
    }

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
                                ? `<a href="${escapeHtml(item.url)}" class="tag-chip" target="_blank" rel="noopener noreferrer">${escapeHtml(item.label)} <i class="fa-solid fa-arrow-up-right-from-square tag-chip-icon" aria-hidden="true"></i></a>`
                                : `<span class="tag-chip">${escapeHtml(item.label)}</span>`,
                        )
                        .join("")}
                </div>
            </div>
        `,
        )
        .join("");
}
