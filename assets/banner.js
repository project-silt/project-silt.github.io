/* Mining countdown banner. Reads the chain height and recent block times from the public RPC.
   Until the live numbers load, or if they can't be read, it shows a fixed line. */
(function () {
  "use strict";
  var RPC = "https://rpc.siltnetwork.org/";
  var PAGE = "https://mining.siltnetwork.org/";
  var STAKE = "https://siltnetwork.org/docs/stake-day-1.html";
  var LAST_MINED = 400000;
  var OLD_GENESIS = "0x3ba972a4c718bbd1ee2fbd3470232011ded4b5b9fbc484777b23b0c534ac3b0b";
  var el = null;

  function rpc(batch) {
    return fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(batch) })
      .then(function (r) { if (!r.ok) throw new Error("rpc"); return r.json(); });
  }
  function ok(x) { if (!x || x.error || x.result == null) throw new Error("rpc"); return x.result; }
  function millis(header) {
    var logs = (header && header.digest && header.digest.logs) || [];
    var hits = logs.filter(function (l) { return /^0x0653494c5430/i.test(l); });
    if (hits.length !== 1) return null;
    var hex = hits[0].slice(14), v = 0;
    for (var i = 7; i >= 0; i--) v = v * 256 + parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return Number.isSafeInteger(v) ? v : null;
  }
  // Blocks per segment and number of segments. The estimate is the median of the segment
  // averages, so one stalled stretch doesn't skew it.
  var SEG = 200, SEGS = 6;
  function median(a) { a = a.slice().sort(function (x, y) { return x - y; }); return a[Math.floor(a.length / 2)]; }
  var avgMs = null, haveAvg = false;
  function readHead() {
    return rpc([{ jsonrpc: "2.0", id: 1, method: "chain_getHeader", params: [] },
                { jsonrpc: "2.0", id: 2, method: "chain_getBlockHash", params: [0] }]).then(function (a) {
      var head = ok(a.find(function (x) { return x.id === 1; }));
      var genesis = ok(a.find(function (x) { return x.id === 2; }));
      return { head: head, genesis: genesis, height: parseInt(head.number, 16) };
    });
  }
  // The block-time estimate is read once per page load, then reused.
  function readAverage(s) {
    var first = s.height - SEG * SEGS;
    if (first < 1) return Promise.resolve(null);
    var heights = [];
    for (var i = 0; i < SEGS; i++) heights.push(first + i * SEG);
    return rpc(heights.map(function (h, i) { return { jsonrpc: "2.0", id: i, method: "chain_getBlockHash", params: [h] }; })).then(function (hs) {
      return rpc(hs.map(function (x, i) { return { jsonrpc: "2.0", id: i, method: "chain_getHeader", params: [ok(x)] }; }));
    }).then(function (hd) {
      var times = hd.map(function (x) { return millis(ok(x)); });
      times.push(millis(s.head));
      var rates = [];
      for (var j = 0; j < SEGS; j++) {
        var end = j === SEGS - 1 ? s.height : heights[j + 1];
        if (times[j] != null && times[j + 1] != null && times[j + 1] > times[j]) rates.push((times[j + 1] - times[j]) / (end - heights[j]));
      }
      return rates.length ? median(rates) : null;
    });
  }
  // On the new chain, "Staking is live" waits for its first finalized block (the chain's own number 1 or more).
  function readFinalized(s) {
    return rpc([{ jsonrpc: "2.0", id: 1, method: "chain_getFinalizedHead", params: [] }]).then(function (a) {
      return rpc([{ jsonrpc: "2.0", id: 1, method: "chain_getHeader", params: [ok(a[0])] }]);
    }).then(function (h) {
      s.finalized = parseInt(ok(h[0]).number, 16);
      return s;
    });
  }
  function read() {
    return readHead().then(function (s) {
      // If the finalized block can't be read, never claim "live" and never keep a stale old-chain count.
      if (s.genesis !== OLD_GENESIS) return readFinalized(s).catch(function () { s.finalized = 0; return s; });
      // Only the old chain, still counting down, needs a block-time estimate.
      if (haveAvg || s.genesis !== OLD_GENESIS || s.height >= LAST_MINED) return s;
      return readAverage(s).then(function (v) { avgMs = v; haveAvg = true; return s; });
    });
  }
  function fmt(ms) {
    var d = new Date(ms);
    var day = function (tz) { return d.toLocaleString("en-US", { timeZone: tz, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); };
    var utc = d.toLocaleString("en-US", { timeZone: "UTC", hour: "numeric", minute: "2-digit", hour12: false });
    return day("America/Chicago") + " Chicago / " + utc + " UTC";
  }
  function render(s) {
    var html;
    if (s.fallback === "open") {
      html = "Mining is open until block 400,000 (around Dec 19). <a href=\"" + PAGE + "\">Mine SILT →</a>";
    } else if (s.fallback === "ends") {
      html = "Mining ends at block 400,000, around Dec 19. <a href=\"" + SILTAPP + "\">See the latest on Siltapp →</a>";
    } else if (!isFinite(s.height) || s.height < 0) {
      return;
    } else if (s.genesis !== OLD_GENESIS) {
      html = s.finalized >= 1
        ? "Staking is live. <a href=\"" + STAKE + "\">Stake SILT →</a>"
        : "Mining has ended. Staking starts shortly. <a href=\"" + STAKE + "\">Stake on day one →</a>";
    } else if (s.height >= LAST_MINED) {
      html = "Mining has ended. Staking starts shortly. <a href=\"" + STAKE + "\">Stake on day one →</a>";
    } else {
      var left = LAST_MINED - s.height;
      var when = avgMs ? " (about " + fmt(Date.now() + left * avgMs) + ", an estimate)" : "";
      html = "Mining ends in <strong>" + left.toLocaleString("en-US") + " blocks</strong>" + when + ". Mining? Make sure you're on the latest node. <a href=\"" + PAGE + "\">Mining guide →</a>";
    }
    if (!el) {
      el = document.createElement("div");
      el.className = "silt-banner";
      el.setAttribute("role", "status");
      document.body.insertBefore(el, document.body.firstChild);
    }
    if (el.innerHTML !== html) el.innerHTML = html; // skip identical writes so screen readers don't repeat it
    if (!s.fallback) live = true;
  }
  // Fixed lines, used until live numbers have been shown and whenever the chain can't be read.
  // Mining may end from about 07:00 UTC on Dec 19, so "open" is shown only until 06:00 UTC that day.
  // After that the line is true either way, and it is dropped on Dec 21. Checked every minute, so
  // an open tab changes too. Once live numbers have been shown, the fixed lines never come back.
  var OPEN_UNTIL = Date.UTC(2026, 11, 19, 6, 0), DROP_AT = Date.UTC(2026, 11, 21, 0, 0);
  var SILTAPP = "https://siltapp.io/#explorer";
  var live = false;
  function renderStatic() {
    if (live) return;
    var now = Date.now();
    if (now >= DROP_AT) { if (el) { el.remove(); el = null; } return; }
    render({ fallback: now < OPEN_UNTIL ? "open" : "ends" });
  }
  function tick() { if (document.hidden) return; read().then(render).catch(renderStatic); }
  function start() {
    var css = document.createElement("style");
    css.textContent = ".silt-banner{background:var(--raised,#2A255A);color:var(--ink,#F6F2FF);border-bottom:1px solid var(--line,#3D3775);font:500 .92rem/1.45 Figtree,system-ui,sans-serif;padding:.55rem 1rem;text-align:center}.silt-banner a{color:var(--accent,#FFB27A);font-weight:650;white-space:nowrap}.silt-banner strong{font-weight:700}";
    document.head.appendChild(css);
    renderStatic();
    tick();
    setInterval(tick, 300000);
    setInterval(renderStatic, 60000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
