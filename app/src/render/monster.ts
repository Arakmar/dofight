import { frenchSpaces, getLang, kindName, t, type Key } from "../i18n";
import { levelRange } from "../search";
import { cardStats, defaultGrade, distinctGrades, SONGE_MAX, SONGE_MIN, type CardLevel } from "../levels";
import type { Achievement, Display, Element, Mechanic, Monster, MonsterSummary, Spell, Tag, TagKind, TagSpec, Vocabulary } from "../types";
import { renderMechanicChips } from "./mechanic";
import { SHOW_DEDUCTIONS } from "../report";
import { achievementsButton } from "../travel";
import { CATEGORY_ICON, categoryName, esc, escText, img, prose, type IconUrl } from "./html";
import { icon as navIcon } from "./icons";
import { dispellableBoost, gateText, isPhase, phaseChip, rangeCaption, rangeMarks, spellGate, spellOrder, type Gate } from "../reach";

// danger, then mechanics, then tips (owner, 2026-11-24)
const TAG_ORDER: TagKind[] = ["danger", "mechanic"];
const TAG_SHOWN: Record<TagKind, keyof Display> = { danger: "tagsDanger", mechanic: "tagsMechanic" };
const TAG_KIND_LABEL: Record<TagKind, Key> = { danger: "opt.tagsDanger", mechanic: "opt.tagsMechanic" };
const ELEMENTS: [Element, string][] = [["n", "neutral"], ["e", "earth"], ["f", "fire"], ["w", "water"], ["a", "air"]];

/** A small label after the name for monsters that are not the zone's own (« Avis de recherche », « Spécial »…), the
 * same as in the search results. */
const kindTag = (kind: NonNullable<Monster["kind"]>) => kindName(kind);

/** A badge's label in the interface language (the French one when an English label is missing). */
export const tagLabel = (spec: TagSpec): string => (getLang() === "en" && spec.labelEn ? spec.labelEn : spec.label);

const range = (a: number, b: number) => (a === b ? `${a}` : `${a} – ${b}`).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

/** Rows shown before « + N autres sorts », the furthest reaching first (owner, 2026-11-26). */
const SPELL_ROWS = 6;
/** Badges on a spell's row: past it, the last place says « +N ». */
const SPELL_BADGES = 3;

/** The gate's mark after a spell's name (F2, owner 2026-12-15): the game's Invulnérable icon, struck through when the
 * spell is cast only without the state; its own tooltip, hover preview on or off. Plain when any gate asks for the
 * state (Asservissement d'Erazal: in melee, not at range). A boss's phases (step 2): a text chip in the same slot,
 * « P1 », « P2–3 », « P1·3 », the Exécrabe's by name. Exported for the spell's sheet, which shows the same. */
export function gateMark(gates: Gate[], icon: IconUrl): string {
  if (!gates.length) return "";
  const title = esc(gateText(gates));
  const states = gates.filter((g) => !isPhase(g));
  const not = states.length && states.every((g) => !isPhase(g) && !g.has) ? " not" : "";
  const mark = states.length ? `<span class="gate${not}" title="${title}">${img(icon, "states/stateInvulnerable.webp") || "⛨"}</span>` : "";
  return mark + gates.filter(isPhase).map((g) => `<span class="gate ph${g.named ? " named" : ""}" title="${title}">${esc(phaseChip(g))}</span>`).join("");
}

/** The glyphs after a row's range: its range marks, then the hourglass of a dispellable bonus. */
const markCount = (s: Spell) => rangeMarks(s).length + (dispellableBoost(s) ? 1 : 0);

export function renderMonster(
  m: Monster,
  spells: Map<number, Spell>,
  summary: MonsterSummary | undefined,
  show: Display,
  icon: IconUrl,
  open = true,
  vocab: Vocabulary = { tags: {} },
  count?: number,
  /** A summon that drives the boss fight (« bossSummons »): shown right under its boss, like a boss. */
  summon?: { of: string },
  /** A boss's own summons (their ids): they fold and unfold with it. */
  summons?: number[],
  /** The mechanic sheets, for the chips of the monster's own sheets. */
  mechanics?: Map<string, Mechanic>,
  /** Its own challenge achievements (an anomaly boss: no dungeon to hold them): the « Succès » button on its card. */
  achievements?: Achievement[],
  /** The level its stats are shown at (levels.ts); by default its lowest grade (defaultGrade). */
  at?: CardLevel,
  /** In a Songe: the Songes level field. */
  songe = false,
  /** The slider and the field: not in the hover preview, which the pointer never reaches. */
  controls = true,
): string {
  const parts: string[] = [];
  const kind = summon ? t("monster.summonOf") : kindTag(m.kind ?? "normal");
  // with the hover preview on, the card shows beside the panel: a native tooltip would cover it
  const kindTitle = summon && !show.hoverPeek ? ` title="${esc(summon.of)}"` : "";
  const cls = `mob${m.boss || summon ? " boss" : ""}${summon ? " summon" : ""}`;
  const more = summons?.length ? ` data-summons="${summons.join(",")}"` : "";
  const thumb = show.thumbnails ? img(icon, `monsters/${m.id}.webp`, 'class="thumb"') : "";
  // folded: its danger badges as icons on the line (at most 3, then « +N »), so the list warns without opening
  const cue = open ? "" : dangerCue(summary, vocab, show, icon);
  // an anomaly boss's own achievements: « Succès » next to its name (owner, 2026-11-25), folded or open
  const achv = achievements?.length ? achievementsButton(m.id) : "";
  parts.push(`<div class="mh" role="button" tabindex="0" aria-expanded="${open}">${thumb}<span class="mtitle"><span class="mline"><span class="mname">${esc(m.name)}</span>${count && count > 1 ? `<small class="mcount">×${count}</small>` : ""}${achv}</span>${kind ? `<small class="mkind"${kindTitle}>${esc(kind)}</small>` : ""}</span>${cue}<span class="chev" aria-hidden="true">${navIcon("chevron")}</span></div>`);
  if (!open) return `<div class="${cls}" data-monster="${m.id}"${more} data-open="false">${parts.join("")}</div>`;
  const stats = renderStats(m, at, songe, icon, show, summary, controls);
  if (stats) parts.push(stats);
  // the states it keeps the whole fight (Indéplaçable, Lourd…), from the game data: a line of their own before the
  // badges, the game's icon and name, its description on hover (owner, 2026-11-27); none when the name already is the
  // text, as for what the game forbids doing to it, « Ne peut pas être porté » (owner, 2026-12-14)
  if (m.states?.length) {
    const hover = (s: { name: string; text: string }) => (s.text && s.text !== s.name ? ` title="${esc(frenchSpaces(s.text))}"` : "");
    parts.push(`<div class="states">${m.states.map((s) => `<span class="st"${hover(s)}>${img(icon, `states/${s.icon}.webp`)}${esc(s.name)}</span>`).join("")}</div>`);
  }
  // (the « Change de phase » badge stays as well: owner, 2026-11-19)
  const tags =renderTags(summary?.tags ?? [], vocab, show, icon);
  if (tags) {
    parts.push(tags);
  } else if (summary && summary.tags.length === 0) {
    parts.push(`<div class="empty">${t("monster.harmless")}</div>`);
  }
  if (summary?.detail) {
    // the « ? » on an unconfirmed deduction is off for now (report.ts SHOW_DEDUCTIONS); the text itself stays
    const unsure = SHOW_DEDUCTIONS ? (summary.deductions ?? []).filter((d) => d.status !== "validé").map((d) => frenchSpaces(d.text)) : [];
    parts.push(prose(frenchSpaces(summary.detail), "detail", unsure));
  }
  const chips = renderMechanicChips(summary?.mechanics, mechanics);
  if (chips) parts.push(chips);
  // a monster with its own guide (a wanted poster's « On recherche » guide page)
  if (summary?.guide && /^https:\/\//.test(summary.guide)) {
    parts.push(`<a class="guide" href="${esc(summary.guide)}" target="_blank" rel="noopener">${t("room.guide")}${navIcon("external")}</a>`);
  }
  const spellBox = renderSpells(m, at, spells, show, icon);
  if (spellBox) parts.push(spellBox);
  return `<div class="${cls}" data-monster="${m.id}"${more} data-open="true">${parts.join("")}</div>`;
}

/** The spell a monster casts as the fight begins (Monster.startSpellId), when it says more than the states already on
 * their line: Boostache's only puts Enraciné and Lourd, the Ravalame's Fanatisme reacts to every enemy hit. */
export function passiveSpell(m: Monster, spells: Map<number, Spell>): Spell | null {
  const sp = m.startSpellId === undefined ? undefined : spells.get(m.startSpellId);
  if (!sp?.effects.length) return null;
  const onLine = new Set((m.states ?? []).map((st) => st.name));
  // « État Lourd », « Rooted state »: a state put on for good, already on the states line
  const said = (text: string) => [...onLine].some((n) => text === `État ${n}` || text === `${n} state`);
  return sp.effects.some((e) => e.trigger || e.then?.length || !said(e.text)) ? sp : null;
}

/** The preview shown beside the panel when a folded monster is hovered: its whole card, as it reads unfolded (its
 * numbers, resistances, badges, summary and spells; owner, 2026-11-26: the badges alone left the spells out). The
 * chevron is hidden there (styles.css `.mob.peek`). */
export function renderPeek(m: Monster, spells: Map<number, Spell>, summary: MonsterSummary | undefined, show: Display, icon: IconUrl, vocab: Vocabulary, at?: CardLevel, songe = false): string {
  const card = renderMonster(m, spells, summary, show, icon, true, vocab, undefined, undefined, undefined, undefined, undefined, at, songe, false);
  // a preview cannot be clicked (the pointer never reaches it): « + N autres sorts » comes unfolded
  return card.replace(/^<div class="mob\b/, '<div class="mob peek').replace(/<details class="spmore"/g, '<details class="spmore" open');
}

/** The card's stats at its level (the level line, HP, AP, MP, initiative) and its resistances, in one node that is
 * redrawn in place when the level changes. A monster with two grades or more has a slider over them; in a Songe a
 * field takes any level from 50 to 9,999 (levels.ts). With no sure level, today's ranges (owner, 2026-12-12). */
export function renderStats(m: Monster, at: CardLevel | undefined, songe: boolean, icon: IconUrl, show: Display, summary?: MonsterSummary, controls = true): string {
  // its phases: HP thresholds only (a « Change de phase » badge with percentages), beside its HP with the yellow heart,
  // « P1 75 % - P2 50 % - P3 25 % » on hover (owner, 2026-11-19: a phase is an HP threshold; a change on an event
  // stays a badge)
  const isPhase = (tag: Tag) => tag.id === "phase" && phaseThresholds([tag.param ?? ""]).length > 0;
  const thresholds = phaseThresholds((summary?.tags ?? []).filter(isPhase).map((tag) => tag.param ?? ""));
  const phaseSpan = thresholds.length
    ? `<span class="phase">${img(icon, "badges/phase.webp")}${esc(t("monster.phases"))}</span>`
    : "";
  const grades = m.grades ?? [];
  const now = cardStats(m, at);
  const parts: string[] = [];
  if (show.details) {
    // the grade shown (by its place: several grades often share a level), else the default one; among identical
    // grades, the first of them (distinctGrades)
    const stops = distinctGrades(grades);
    const sameAs = (i: number) => stops.find((j) => JSON.stringify(grades[j]) === JSON.stringify(grades[i])) ?? i;
    const index = sameAs(at?.kind === "grade" ? at.index : defaultGrade(grades));
    const boss = m.boss ? `${t("monster.boss")} · ` : "";
    // grades that share a level: the chips are numbered, the level written beside them (« Niv. 60 grade [1][2]… »)
    const shared = new Set(stops.map((i) => grades[i].level)).size < stops.length;
    const songeLevel = at?.kind === "songe" ? at.level : null;
    const gradeShown = !!now && at?.kind !== "songe";
    // a chip per grade worth a choice, the one shown lit (Fable's design, owner 2026-12-12: the player reads the level
    // in the game and clicks it); none when the grades are all alike
    const chips = controls && stops.length > 1
      ? `<span class="lvlchips" role="radiogroup" aria-label="${esc(t("monster.levelSlider"))}">${stops.map((i, k) =>
          `<label><input type="radio" name="lvl-${m.id}" value="${i}" data-monster="${m.id}"${gradeShown && i === index ? " checked" : ""} aria-label="${esc(shared ? t("monster.chipGrade", { n: k + 1 }) : t("monster.chipLevel", { n: grades[i].level }))}"><span>${shared ? k + 1 : grades[i].level}</span></label>`).join("")}</span>`
      : "";
    const levelText = now && at?.kind === "songe" ? t("monster.level", { level: now.level }) : now ? t("monster.level", { level: now.level }) : levelRange(m);
    let row = "";
    let level = "";
    if (!controls) level = `<span>${boss}${levelText}</span>`; // the preview: the level written
    else if (songe) {
      // in a Songe the field comes first, lit when it is the level shown, marked when nothing was read; the grades
      // after it, dimmed until hovered (the two never both lit)
      const state = songeLevel !== null ? " on" : at?.kind === "songe" ? " unread" : "";
      const field = `<label class="songelvl${state}">${boss}${esc(t("monster.songeLevel"))} <input type="number" min="${SONGE_MIN}" max="${SONGE_MAX}" step="1" placeholder="?" value="${songeLevel ?? ""}" data-monster="${m.id}"${m.scale ? "" : " disabled"}></label>`;
      const now_ = gradeShown && (shared || !chips) ? t("monster.level", { level: now!.level }) : "";
      row = `<span class="lvlrow in-songe">${field}${chips ? `<span class="lvlsep">·</span>${chips}` : ""}<span class="lvlnow">${now_}</span></span>`;
    } else if (chips) {
      row = shared
        ? `<span class="lvlrow"><span>${boss}${levelText}</span><span class="lvlsep">${esc(t("monster.gradeWord"))}</span>${chips}</span>`
        : `<span class="lvlrow"><span>${boss}${esc(t("monster.songeLevel"))}</span>${chips}</span>`;
    } else level = `<span>${boss}${levelText}</span>`;
    const hp = now ? range(now.hp, now.hp) : range(m.hpMin, m.hpMax);
    const init = now ? range(now.init, now.init) : range(m.initMin, m.initMax);
    parts.push(
      `<div class="lvl stats">${row}${level}` +
        `<span>${img(icon, "hud/health.webp") || `${t("monster.hp")} `}${hp}</span>${phaseSpan}` +
        `<span>${img(icon, "hud/ap.webp") || `${t("monster.ap")} `}${now?.ap ?? m.ap}</span><span>${img(icon, "hud/mp.webp") || `${t("monster.mp")} `}${now?.mp ?? m.mp}</span>` +
        // its initiative, after the MP, the game's icon (owner, 2026-12-12); its name for screen readers, no tooltip
        `<span aria-label="${esc(t("monster.initiative"))} ${init}">${img(icon, "hud/initiative.webp") || `${t("monster.initiative")} `}${init}</span></div>`,
    );
  }
  if (show.resistances) {
    const res = now?.res ?? m.res;
    parts.push(
      // no tooltip: the element's icon says it (owner, 2026-12-08); its name stays for screen readers
      `<div class="resrow">${ELEMENTS.map(([k, file]) => {
        const v = res[k] ?? 0;
        const label = t(`element.${k}` as Key);
        const ic = img(icon, `characteristics/resper_${file}.webp`) || `${label} `;
        return `<span class="r${v < 0 ? " neg" : v === 0 ? " zero" : ""}" aria-label="${esc(t("monster.resistance", { element: label }))} ${v} %">${ic}${v} %</span>`;
      }).join("")}</div>`,
    );
  }
  return parts.length ? `<div class="lvlstats" data-monster="${m.id}">${parts.join("")}</div>` : "";
}

/** The card's spells at its level: those of the grade shown (a grade may cast a spell at another level, with
 * other numbers: the Bwork Mage's first spell is level 1 on its grade 1), else its own list. One node, redrawn in
 * place when the slider changes the grade. "" when none is shown. */
export function renderSpells(m: Monster, at: CardLevel | undefined, spells: Map<number, Spell>, show: Display, icon: IconUrl): string {
  const passive = passiveSpell(m, spells);
  // the passive spell once: some monsters also list it among their spells (the Comte Harebourg's « Tic, Tac »,
  // review of 1.19.0, 2026-11-29)
  const own = (cardStats(m, at)?.spellIds ?? m.spellIds).map((id) => spells.get(id)).filter((s): s is Spell => !!s && s !== passive);
  if (show.spells && (own.length || passive)) {
    // one row per spell, in reach.ts spellOrder's order (the damage, then the moves, then the rest, each the furthest
    // reaching first): its icon, its name, its badges (the damage elements first, SPELL_BADGES at most), its range in
    // a column of its own (owner, 2026-11-26). The ones that cannot touch you nor move anyone (a buff, a summon) come
    // last, greyed; past SPELL_ROWS, the rest folds under « + N autres sorts ». Each is still a `.sp` with its `data-spell`: hovering shows its sheet, a click pins it
    // the gate and the hourglass in words too, lower case, after the range's shape (owner, 2026-12-15)
    const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
    const label = (s: Spell) => {
      const gates = spellGate(s);
      return [s.name, rangeCaption(s), ...rangeMarks(s).map((k) => k.label), ...(gates.length ? [lower(gateText(gates))] : []),
        ...(dispellableBoost(s) ? [t("spell.dispellableBoostLabel")] : [])].join(" · ");
    };
    // with the hover preview on, its sheet shows beside the panel: a native tooltip would cover it
    const title = (s: Spell) => (show.hoverPeek ? "" : ` title="${esc(label(s))}"`);
    const face = (s: Spell) => img(icon, `spells/${s.spellId ?? s.id}.webp`) || `<span class="abbr">${esc(s.name.slice(0, 4))}</span>`;
    const badges = (s: Spell) => {
      if (!show.spellBadges) return `<span class="cats"></span>`;
      const cats = [...s.categories].sort((a, b) => Number(!a.startsWith("dmg")) - Number(!b.startsWith("dmg")));
      // a gated row gives one badge's place to its mark (owner, 2026-12-15)
      const most = spellGate(s).length ? SPELL_BADGES - 1 : SPELL_BADGES;
      const fits = cats.length > most ? most - 1 : most;
      const shown = cats.slice(0, fits).map((c) => img(icon, `spell/effect/${CATEGORY_ICON[c]}.webp`, `class="c-${c.split("_")[0]}" title="${esc(categoryName(c))}"`));
      const rest = cats.slice(fits);
      const more = rest.length ? `<span class="more" title="${esc(rest.map(categoryName).join(", "))}">+${rest.length}</span>` : "";
      return `<span class="cats">${shown.join("")}${more}</span>`;
    };
    const { listed, calm } = spellOrder(own, m.mp);
    const hits = [...listed, ...calm]; // the ones that cannot touch you last (owner, 2026-11-26: no line apart)
    const row = (s: Spell) => {
      // its range and how it is shaped (in a line, a diagonal, without line of sight), read at a glance
      const shape = rangeMarks(s).map((k) => `<span class="mk" title="${esc(k.label)}">${navIcon(k.icon)}</span>`).join("") +
        // a bonus the players can dispel: the game's hourglass, last, never dropped (owner, 2026-12-15)
        (dispellableBoost(s) ? `<span class="mk disp" title="${esc(t("spell.dispellableBoost"))}">${img(icon, "spell/dispell/1.webp") || "⧗"}</span>` : "");
      // the range and its marks in two columns of their own, so every range lines up (owner, 2026-11-26)
      const rng = `<span class="rng">${esc(rangeCaption(s))}</span><span class="mks">${shape}</span>`;
      // one that cannot touch you (a buff, a summon) is greyed, but kept: a summon or a state can be the fight
      const off = calm.includes(s) ? " off" : "";
      return `<button class="sp${off}" aria-pressed="false"${title(s)} aria-label="${esc(label(s))}" data-spell="${s.id}">${face(s)}<span class="spn"><span class="spt">${esc(s.name)}</span>${gateMark(spellGate(s), icon)}</span>${badges(s)}${rng}</button>`;
    };
    // what it does from the start of the fight, first (owner, 2026-11-27: the Ravalame's Fanatisme, hit by an enemy
    // it takes 1 turn off Frappe Cardinale): « Passif » in the range's column, its sheet on hover like the others
    const passiveRow = passive
      ? `<button class="sp passive" aria-pressed="false"${show.hoverPeek ? "" : ` title="${esc(`${t("spells.passive")} · ${passive.name}`)}"`} aria-label="${esc(`${t("spells.passive")} · ${passive.name}`)}" data-spell="${passive.id}">${face(passive)}<span class="spn"><span class="spt">${esc(passive.name)}</span></span>${badges(passive)}<span class="rng">${esc(t("spells.passive"))}</span><span class="mks"></span></button>`
      : "";
    const rest = hits.slice(SPELL_ROWS);
    const folded = rest.length
      ? `<details class="spmore" data-monster="${m.id}"><summary>${esc(t(rest.length > 1 ? "spells.more" : "spells.moreOne", { count: rest.length }))}</summary><div class="spells">${rest.map(row).join("")}</div></details>`
      : "";
    // the marks' column widens for the whole card when a row has three glyphs or four (a range mark or two and the
    // hourglass), so its ranges stay lined up (Fable's §7.C, owner 2026-12-15)
    const glyphs = Math.max(0, ...hits.map(markCount));
    const wide = glyphs > 2 ? ` data-mks="${Math.min(glyphs, 4)}"` : "";
    return `<div class="spellbox" data-monster="${m.id}"${wide}><div class="spells">${passiveRow}${hits.slice(0, SPELL_ROWS).map(row).join("")}</div>${folded}</div>`;
  }
  return "";
}

/** Redraws a card's stats (`node`, a « .lvlstats ») from renderStats' new HTML, in place: every part is replaced but
 * the one holding a control (the slider, the Songes field), which stays the same element, so a drag or the typing
 * goes on. The two renderings of one monster have the same parts. */
export function patchStats(node: HTMLElement, html: string): void {
  const holder = node.ownerDocument.createElement("div");
  holder.innerHTML = html;
  const fresh = holder.firstElementChild as HTMLElement | null;
  if (!fresh) return;
  // a part holding a control is gone through, its other parts replaced; a control keeps itself and takes the new
  // rendering's value, checked and disabled state; a part's classes follow (the Songes field lit or not)
  const sync = (old: HTMLElement, next: HTMLElement): void => {
    const a = [...old.children] as HTMLElement[];
    const b = [...next.children] as HTMLElement[];
    if (a.length !== b.length || old.tagName !== next.tagName) return old.replaceWith(next);
    if (old.className !== next.className) old.className = next.className;
    a.forEach((child, k) => {
      const twin = b[k];
      if (child instanceof HTMLInputElement && twin instanceof HTMLInputElement) {
        if (child.value !== twin.value && child.type !== "radio") child.value = twin.value;
        child.checked = twin.checked;
        child.disabled = twin.disabled;
        return;
      }
      if (!child.querySelector("input")) return child.replaceWith(twin);
      sync(child, twin);
    });
  };
  sync(node, fresh);
}

/** Tags from the vocabulary as badges: danger, then tip, then mechanic; unknown ids skipped; "" when none shown. */
/** A badge's icon: a state badge (« Met en état · Pesanteur ») shows its first state's own icon when known, other
 * badges their tag's icon. */
function tagIcon(tag: Tag, spec: TagSpec, vocab: Vocabulary): string | null {
  if ((tag.id === "inflicts" || tag.id === "state") && tag.param && vocab.stateIcons) {
    const first = tag.param.trim().split(/,\s*/)[0];
    const name = Object.keys(vocab.stateIcons)
      .filter((k) => k !== "_note" && (first === k || first.startsWith(`${k} `)))
      .sort((a, b) => b.length - a.length)[0];
    if (name) return vocab.stateIcons[name];
  }
  return spec.icon;
}

/** A folded monster's danger badges as small icons (at most 3, then « +N »), the labels in its accessible name and,
 * without the hover preview, in its tooltip (the preview shows the badges, a tooltip would cover it). "" when it has
 * none or the danger badges are hidden. */
function dangerCue(summary: MonsterSummary | undefined, vocab: Vocabulary, show: Display, icon: IconUrl): string {
  if (!show.tagsDanger) return "";
  const danger = (summary?.tags ?? []).filter((tag) => vocab.tags[tag.id]?.category === "danger");
  if (!danger.length) return "";
  const labels = danger.map((tag) => frenchSpaces(tagLabel(vocab.tags[tag.id])) + (tag.param?.trim() ? ` · ${frenchSpaces(tag.param.trim())}` : ""));
  const icons = danger.slice(0, 3).map((tag) => {
    const path = tagIcon(tag, vocab.tags[tag.id], vocab);
    return `<span class="ic-d">${(path ? img(icon, path) : "") || '<i class="dot" aria-hidden="true"></i>'}</span>`;
  });
  const more = danger.length > 3 ? `<small>+${danger.length - 3}</small>` : "";
  const all = esc(labels.join(", "));
  const title = show.hoverPeek ? "" : ` title="${all}"`;
  return `<span class="mdanger"${title} aria-label="${all}">${icons.join("")}${more}</span>`;
}

export function renderTags(list: Tag[], vocab: Vocabulary, show: Display, icon: IconUrl, cls = "tags"): string {
  const known = list.filter((tag) => vocab.tags[tag.id]);
  const tags = TAG_ORDER.flatMap((k) => (show[TAG_SHOWN[k]] ? known.filter((tag) => vocab.tags[tag.id].category === k) : []));
  if (!tags.length) return "";
  // every badge is shown, however many (owner, 2026-11-24): danger, then mechanic, then tip
  const badge = (tag: Tag) => {
    const spec = vocab.tags[tag.id];
    // no icon (or a missing file): a small dot in the badge's colour keeps the labels aligned
    const path = tagIcon(tag, spec, vocab);
    const ic = (path ? img(icon, path) : "") || '<i class="dot" aria-hidden="true"></i>';
    const param = tag.param?.trim() ? ` · ${escText(frenchSpaces(tag.param.trim()))}` : "";
    // the category is told by colour on screen, and in words to screen readers
    const kind = `<span class="sr-only">${esc(t(TAG_KIND_LABEL[spec.category]))}, </span>`;
    // a phase badge with HP thresholds says just them: « Change de phase · 70 % | 30 % » (owner, 2026-11-19)
    const steps = tag.id === "phase" ? phaseThresholds([tag.param ?? ""]) : [];
    const shown = steps.length ? ` · ${escText(frenchSpaces(steps.map((p) => `${p} %`).join(" | ")))}` : param;
    // the text in one span: the badge is a flexbox, and a raised ordinal (« 4<sup>e</sup> ») split loose text into
    // three columns (« Se rend invisible · … dès son 4 », « e », « tour »; owner, 2026-12-08)
    return `<span class="tag ${spec.category}">${kind}${ic}<span class="tl">${escText(frenchSpaces(tagLabel(spec)))}${shown}</span></span>`;
  };
  return `<div class="${cls}">${tags.map(badge).join("")}</div>`;
}

/** The HP percentages at which a monster changes phase, read off its « Change de phase » badges: only those after
 * « à » / « at » (« à 75, 50 et 25 % PV », « à 70 % et 40 % PV »), not a heal or another percentage (« soin 25 % »). */
export function phaseThresholds(phases: string[]): number[] {
  const out: number[] = [];
  for (const text of phases) {
    for (const m of text.matchAll(/(?<![\p{L}])(?:à|at)\s+((?:\d+\s*%?\s*(?:,|et|and)\s*)*\d+)\s*%/giu)) {
      for (const n of m[1].match(/\d+/g) ?? []) out.push(Number(n));
    }
  }
  return [...new Set(out)].sort((a, b) => b - a);
}
