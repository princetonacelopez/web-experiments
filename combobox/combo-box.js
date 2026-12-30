import { places } from "./places.js";

const fold = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Letters in order, gaps allowed. Word starts and runs score higher. Returns null when it doesn't fit. */
function match(wanted, text) {
  const plain = fold(text), found = [];
  let score = 0, at = -1;
  const whole = plain.indexOf(wanted);
  if (whole >= 0) {
    for (let i = 0; i < wanted.length; i++) found.push(whole + i);
    return { found, score: 100 - whole + (whole === 0 || plain[whole - 1] === " " ? 50 : 0) };
  }
  for (const letter of wanted) {
    const next = plain.indexOf(letter, at + 1);
    if (next < 0) return null;
    score += next === at + 1 ? 3 : plain[next - 1] === " " || next === 0 ? 4 : -Math.min(4, next - at);
    found.push(next);
    at = next;
  }
  return score > 0 ? { found, score } : null;
}

const sheet = `
  :host { position: relative; }
  .box { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; min-height: 48px; padding: 4px 48px 4px 4px; border-radius: 12px; background: var(--fill); cursor: text; }
  :host(:hover) .box { background: var(--fill-strong); }
  .box:has(input:focus) { outline: 2px solid var(--ink); outline-offset: 0; }
  :host(:state(wrong)) .box { outline: 2px solid light-dark(#c02626, #ff8a80); }
  input { flex: 1; min-width: 7ch; height: 40px; padding: 0 10px; border: 0; outline: 0; background: none; color: inherit; font: inherit; }
  .token ~ input { min-width: 4ch; padding: 0 6px; }
  input::placeholder { color: var(--ink-muted); }
  .open { position: absolute; top: 4px; right: 4px; display: grid; place-items: center; width: 40px; height: 40px; border: 0; border-radius: 8px; background: none; color: var(--ink-muted); cursor: pointer; }
  .open svg { width: 18px; transition: rotate .2s; } .is-open .open svg { rotate: 180deg; }
  svg { fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .token { display: inline-flex; align-items: center; height: 40px; padding: 0 4px 0 12px; border: 0; border-radius: 8px; background: var(--surface); color: inherit; font: 500 .9375rem var(--font-sans); cursor: pointer; }
  .token svg { width: 16px; margin: 0 6px; color: var(--ink-muted); } .token:hover svg { color: var(--ink); }
  .token:focus-visible { outline: 2px solid var(--ink); outline-offset: 1px; }
  ul { position: absolute; z-index: 5; inset: calc(100% + 6px) 0 auto; max-height: 292px; margin: 0; padding: 6px; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; list-style: none; border-radius: 12px; background: var(--surface); box-shadow: var(--shadow), 0 0 0 1px var(--rule); }
  ul.is-above { inset: auto 0 calc(100% + 6px); }
  li { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 0 12px; min-height: 44px; padding: 4px 10px; border-radius: 8px; cursor: pointer; }
  li.is-active { background: var(--fill-strong); }
  li small { grid-area: 2 / 1; margin-top: -4px; color: var(--ink-muted); font-size: .8125rem; }
  li svg { grid-area: 1 / 2 / 3; width: 18px; }
  mark { background: none; color: light-dark(#0b7285, #66d9e8); font-weight: 600; }
  .none { padding: 12px 10px; color: var(--ink-soft); cursor: default; }
  .said { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .problem { margin: 6px 0 0; color: light-dark(#a31c1c, #ff9a90); font-size: .875rem; }
  [hidden] { display: none !important; }
  @media (forced-colors: active) { li.is-active { outline: 2px solid; outline-offset: -2px; } .box, ul { border: 1px solid; } }
`;

export class ComboBox extends HTMLElement {
  static formAssociated = true;
  #internals = this.attachInternals();
  #chosen = [];
  #list = [];
  #active = -1;
  #parts;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open", delegatesFocus: true });
    root.innerHTML = `<style>${sheet}</style><div class="box"><input role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="list" aria-describedby="problem" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Type a place"><button type="button" class="open" tabindex="-1" aria-label="Show all places"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9.500 6 6 6-6"/></svg></button></div><ul role="listbox" id="list" hidden></ul><p class="problem" id="problem" hidden></p><span class="said" role="status"></span>`;
    const get = (selector) => root.querySelector(selector);
    this.#parts = { box: get(".box"), input: get("input"), open: get(".open"), list: get("ul"), problem: get(".problem"), said: get(".said") };
    const { box, input, open, list } = this.#parts;
    input.addEventListener("input", () => this.#show(input.value));
    input.addEventListener("keydown", (event) => this.#key(event));
    input.addEventListener("blur", () => this.#leave());
    input.addEventListener("click", () => !this.#isOpen && this.#show(""));
    // Pressing the list or the arrow must not take focus from the text
    for (const part of [list, open]) part.addEventListener("mousedown", (event) => event.preventDefault());
    open.addEventListener("click", () => {
      input.focus();
      if (this.#isOpen) this.#hide();
      else this.#show("");
    });
    box.addEventListener("click", (event) => event.target === box && input.focus());
    list.addEventListener("click", (event) => {
      const row = event.target.closest("[role=option]");
      if (row) this.#choose(this.#list[row.dataset.at].place);
    });
    list.addEventListener("pointermove", (event) => {
      const row = event.target.closest("[role=option]");
      if (row && +row.dataset.at !== this.#active) this.#point(+row.dataset.at, false);
    });
  }

  connectedCallback() {
    // A label outside can't reach inside the shadow, so its words are copied in
    const words = [...this.#internals.labels].map((label) => label.textContent).join(" ");
    this.#parts.input.ariaLabel = words;
    this.#parts.list.ariaLabel = words;
    if (this.hasAttribute("multiple")) this.#parts.list.setAttribute("aria-multiselectable", "true");
    this.formResetCallback();
  }

  /* What a form expects of its fields */
  get value() {
    return this.#chosen.map((place) => place.name).join(", ");
  }
  get chosen() {
    return [...this.#chosen];
  }
  get validity() {
    return this.#internals.validity;
  }
  formResetCallback() {
    this.#chosen = places.filter((place) => place.name === this.getAttribute("value"));
    this.#wrong("");
    this.#update();
  }
  formDisabledCallback(isDisabled) {
    for (const part of this.#parts.box.children) part.disabled = isDisabled;
  }
  formStateRestoreCallback(state) {
    const names = state instanceof FormData ? state.getAll(this.getAttribute("name")) : [state];
    this.#chosen = places.filter((place) => names.includes(place.name));
    this.#update();
  }

  get #many() {
    return this.hasAttribute("multiple");
  }
  get #isOpen() {
    return !this.#parts.list.hidden;
  }

  #update() {
    const { box, input } = this.#parts;
    for (const token of box.querySelectorAll(".token")) token.remove();
    if (this.#many) {
      for (const place of this.#chosen) {
        const token = document.createElement("button");
        token.type = "button";
        token.className = "token";
        token.ariaLabel = `Remove ${place.name}`;
        token.append(place.name);
        token.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>');
        token.addEventListener("click", () => {
          this.#remove(place);
          input.focus();
        });
        input.before(token);
      }
      input.placeholder = this.#chosen.length ? "" : "Type a place";
      input.value = "";
    } else input.value = this.#chosen[0]?.name ?? "";
    // More than one value goes in as separate entries, as with a native multiple select
    const data = new FormData();
    for (const place of this.#chosen) data.append(this.getAttribute("name"), place.name);
    this.#internals.setFormValue(data);
    if (this.hasAttribute("required") && !this.#chosen.length) this.#internals.setValidity({ valueMissing: true }, "Choose a place from the list", input);
    else {
      this.#internals.setValidity({});
      this.#wrong("");
    }
  }
  #changed() {
    this.#update();
    this.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    this.dispatchEvent(new Event("change", { bubbles: true }));
  }
  #remove(place) {
    this.#chosen = this.#chosen.filter((item) => item !== place);
    this.#say(`${place.name} removed`);
    this.#changed();
  }
  #choose(place) {
    const { input } = this.#parts;
    if (this.#many) {
      const max = Number(this.getAttribute("max")) || Infinity;
      if (this.#chosen.includes(place)) this.#remove(place);
      else if (this.#chosen.length >= max) return this.#wrong(`Up to ${max} stops. Remove one first.`);
      else {
        this.#chosen.push(place);
        this.#say(`${place.name} added`);
        this.#changed();
      }
      this.#show("");
    } else {
      this.#chosen = [place];
      this.#changed();
      this.#hide();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }

  #show(text) {
    const { input, list, box } = this.#parts;
    const wanted = fold(text.trim());
    this.#list = places.map((place) => {
      if (!wanted) return { place, score: 0, found: [] };
      const name = match(wanted, place.name);
      if (name) return { place, ...name, score: name.score + 20 };
      const region = fold(place.region).includes(wanted);
      return region && { place, score: 10, found: [] };
    }).filter(Boolean).sort((a, b) => b.score - a.score || a.place.name.localeCompare(b.place.name));
    // Loose matches only help when nothing fits exactly
    if (this.#list[0]?.score > 60) this.#list = this.#list.filter((item) => item.score > 5);
    list.replaceChildren(...this.#list.map(({ place, found }, at) => {
      const row = document.createElement("li");
      row.role = "option";
      row.id = `option-${at}`;
      row.dataset.at = at;
      const name = document.createElement("span");
      [...place.name].forEach((letter, i) => {
        if (!found.includes(i)) return name.append(letter);
        const mark = document.createElement("mark");
        mark.textContent = letter;
        name.append(mark);
      });
      name.normalize();
      const region = document.createElement("small");
      region.textContent = place.region;
      row.append(name, region);
      const isChosen = this.#chosen.includes(place);
      row.ariaSelected = String(isChosen);
      if (isChosen) row.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.500 4.500 4.500L19 7.500"/></svg>');
      return row;
    }));
    if (!this.#list.length) {
      const none = document.createElement("li");
      none.className = "none";
      none.role = "presentation";
      none.textContent = `No place matches “${text.trim()}”`;
      list.append(none);
    }
    list.hidden = false;
    box.classList.add("is-open");
    input.ariaExpanded = "true";
    const room = innerHeight - box.getBoundingClientRect().bottom;
    list.classList.toggle("is-above", room < list.offsetHeight + 12 && box.getBoundingClientRect().top > room);
    const chosen = this.#many || wanted ? -1 : this.#list.findIndex((item) => item.place === this.#chosen[0]);
    this.#point(wanted && this.#list.length ? 0 : chosen);
    if (wanted) this.#say(this.#list.length ? `${this.#list.length} ${this.#list.length === 1 ? "place" : "places"}` : `No place matches ${text.trim()}`);
    this.dispatchEvent(new CustomEvent("look", { detail: wanted ? this.#list.map((item) => item.place) : [] }));
  }
  #hide() {
    const { list, input, box } = this.#parts;
    list.hidden = true;
    box.classList.remove("is-open");
    input.ariaExpanded = "false";
    input.removeAttribute("aria-activedescendant");
    this.#active = -1;
    this.dispatchEvent(new CustomEvent("look", { detail: [] }));
  }
  #point(at, scrolls = true) {
    const { list, input } = this.#parts;
    list.children[this.#active]?.classList.remove("is-active");
    this.#active = at;
    const row = at < 0 ? null : list.children[at];
    row?.classList.add("is-active");
    if (row) input.setAttribute("aria-activedescendant", row.id);
    else input.removeAttribute("aria-activedescendant");
    // Only the list moves, never the page
    if (row && scrolls) {
      if (row.offsetTop < list.scrollTop + 6) list.scrollTop = row.offsetTop - 6;
      else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight - 6) list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight + 6;
    }
  }
  #key(event) {
    const { input } = this.#parts;
    const last = this.#list.length - 1;
    if (event.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!this.#isOpen) return this.#show("");
      if (last < 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      this.#point(this.#active < 0 ? (step > 0 ? 0 : last) : (this.#active + step + last + 1) % (last + 1));
    } else if (event.key === "Enter") {
      if (this.#isOpen && this.#active >= 0) {
        event.preventDefault();
        this.#choose(this.#list[this.#active].place);
      } else this.#internals.form?.requestSubmit();
    } else if (event.key === "Escape" && this.#isOpen) {
      event.preventDefault();
      this.#leave();
    } else if (event.key === "Backspace" && this.#many && !input.value && this.#chosen.length) {
      this.#remove(this.#chosen.at(-1));
      if (this.#isOpen) this.#show("");
    }
  }
  /** Leaving with half a word keeps the last real choice. An empty box clears it. */
  #leave() {
    const { input } = this.#parts;
    if (this.#isOpen) this.#hide();
    if (this.#many) input.value = "";
    else if (!input.value.trim() && this.#chosen.length) {
      this.#chosen = [];
      this.#changed();
    } else input.value = this.#chosen[0]?.name ?? "";
  }
  #wrong(words) {
    const { problem, input } = this.#parts;
    problem.textContent = words;
    problem.hidden = !words;
    input.ariaInvalid = words ? "true" : null;
    try {
      this.#internals.states[words ? "add" : "delete"]("wrong");
    } catch {
      // Older browsers have no custom states. The message still shows.
    }
  }
  explain() {
    this.#wrong(this.#internals.validationMessage);
  }
  #say(words) {
    this.#parts.said.textContent = words;
  }
}
customElements.define("combo-box", ComboBox);
