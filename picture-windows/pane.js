// One hole in the wall. It works out where it is on the desktop and slides the photo the other way.
const photo = document.getElementById("photo");
let area = null, last = "";
addEventListener("message", ({ data, origin, source }) => {
  if (origin !== location.origin || source !== opener || !data.area) return;
  area = data.area;
  if (photo.getAttribute("src") !== data.src) photo.src = data.src;
  photo.alt = data.alt;
  last = "";
});
function follow() {
  requestAnimationFrame(follow);
  if (!area) return;
  // The frame around the page: equal at the sides, and the rest of it on top
  const side = Math.max(0, (outerWidth - innerWidth) / 2), top = Math.max(0, outerHeight - innerHeight - side);
  const x = area.left - screenX - side, y = area.top - screenY - top, now = [x, y, area.width, area.height].join();
  if (now === last) return;
  last = now;
  photo.style.width = `${area.width}px`;
  photo.style.height = `${area.height}px`;
  photo.style.transform = `translate(${x}px, ${y}px)`;
}
follow();
addEventListener("keydown", (event) => event.key === "Escape" && close());
opener?.postMessage("ready", location.origin);
