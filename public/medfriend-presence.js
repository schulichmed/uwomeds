/* MedFriend's visit counter on uwomeds.com.

   Added to each MedFriend page in place of MedFriend's own counter script, which
   pinged a Worker on a personal account (scripts/prepare-medfriend.mjs). It sends
   the random device id MedFriend already keeps in localStorage ("pc-visitor") to
   /api/medfriend/presence/ once per page, and fills the "N visits" pill on the
   hub when the total comes back. The id is all it sends; the server keeps no
   account with it. MedFriend itself is not changed. */
(function () {
  "use strict";

  function rid() { return Math.random().toString(36).slice(2, 12) + Date.now().toString(36); }

  var visitor = null;
  try {
    visitor = window.localStorage.getItem("pc-visitor");
    if (!/^[a-z0-9]{8,40}$/.test(visitor || "")) { visitor = rid(); window.localStorage.setItem("pc-visitor", visitor); }
  } catch (e) { visitor = rid(); }

  function show(d) {
    var el = document.getElementById("presence");
    var slot = el && el.querySelector("[data-total]");
    if (!slot || !d || typeof d.total !== "number") return;
    slot.textContent = d.total.toLocaleString();
    el.hidden = false;
  }

  if (!window.fetch) return;
  fetch("/api/medfriend/presence/", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ visitor: visitor })
  })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { show(d); });
      else show(d);
    })
    .catch(function () { /* no count shown, as before when the Worker was unreachable */ });
})();
