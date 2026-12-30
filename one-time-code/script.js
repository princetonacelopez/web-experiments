const $ = (id) => document.getElementById(id);
const input = $("code");
const field = $("field");
const boxes = [...field.querySelectorAll(".box")];
let answer = "";

function newCode() {
  const [n] = crypto.getRandomValues(new Uint32Array(1));
  answer = String(n % 1_000_000).padStart(6, "0");
  $("sent").textContent = `${answer.slice(0, 3)} ${answer.slice(3)}`;
}

function draw() {
  const value = input.value;
  boxes.forEach((box, i) => {
    const digit = value[i] ?? "";
    if (box.textContent !== digit) {
      box.replaceChildren();
      if (digit) box.append(Object.assign(document.createElement("span"), { textContent: digit }));
    }
    box.classList.toggle("is-next", i === Math.min(input.selectionStart ?? value.length, 5));
  });
}

function setResult(text, state = "") {
  $("result").textContent = text;
  $("result").classList.toggle("is-wrong", state === "wrong");
  field.classList.toggle("is-wrong", state === "wrong");
  field.classList.toggle("is-right", state === "right");
  input.setAttribute("aria-invalid", String(state === "wrong"));
}

input.addEventListener("input", () => {
  // Pasted codes often carry spaces or a dash
  const clean = input.value.replace(/\D/g, "").slice(0, 6);
  if (clean !== input.value) {
    const caret = clean.length;
    input.value = clean;
    input.setSelectionRange(caret, caret);
  }
  setResult("");
  draw();
  if (clean.length === 6) $("form").requestSubmit();
});
document.addEventListener("selectionchange", draw);

$("form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (input.value.length < 6) {
    setResult(`Enter all 6 digits. ${6 - input.value.length} to go.`, "wrong");
    input.focus();
  } else if (input.value === answer) {
    setResult("Phone number confirmed.", "right");
  } else {
    setResult("That code doesn’t match. Try again.", "wrong");
    input.focus();
    input.select();
  }
});

$("again").addEventListener("click", () => {
  newCode();
  input.value = "";
  setResult("");
  draw();
  input.focus();
});

newCode();
draw();
