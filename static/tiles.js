(function () {
  var D = window.Didban;
  var nf = new Intl.NumberFormat("fa-IR");

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function typeLabel(t) {
    var x = String(t || "").toLowerCase();
    if (x === "video") return "ویدیو";
    if (x === "sidecar") return "آلبوم";
    return "";
  }
  function ts(a) {
    var t = a.latest && a.latest.date_utc ? Date.parse(a.latest.date_utc) : NaN;
    return isNaN(t) ? 0 : t;
  }
  function find(accounts, user) {
    for (var i = 0; i < accounts.length; i++) if (accounts[i].username === user) return accounts[i];
    return null;
  }

  function cell(a, isNew) {
    var l = a.latest;
    var src = l.thumb_data || l.thumb_url;
    var img = src
      ? '<img class="thumb" src="' + esc(src) + '" alt="" loading="lazy" onerror="this.remove()">'
      : "";
    var badge = typeLabel(l.typename);
    return '<div class="tcell">' +
      '<a class="tile' + (isNew ? "" : " seen") + '" href="' + esc(l.url) +
      '" target="_blank" rel="noopener noreferrer" data-user="' + esc(a.username) +
      '" title="' + esc(l.caption || "") + '">' +
      '<div class="ph">' + esc((a.username || "?").charAt(0).toUpperCase()) + "</div>" + img +
      (isNew ? '<span class="dot"></span>' : '<span class="seen-mark">✓</span>') +
      (badge ? '<span class="badge">' + badge + "</span>" : "") +
      '<div class="shade">@' + esc(a.username) + "</div></a>" +
      '<button class="tile-x" type="button" data-del="' + esc(a.username) + '" aria-label="حذف">✕</button>' +
      "</div>";
  }

  // Unseen posts first (newest first), then seen ones. Deleted posts are hidden.
  function build(accounts) {
    var map = D.readMap();
    var shown = [], deleted = 0, missing = 0;
    accounts.forEach(function (a) {
      if (!a.latest || !a.latest.url) { missing++; return; }
      if (D.isDeleted(a.latest.shortcode)) { deleted++; return; }
      shown.push(a);
    });
    function unseen(a) { return ts(a) > map[a.username]; }
    shown.sort(function (a, b) {
      var na = unseen(a), nb = unseen(b);
      if (na !== nb) return na ? -1 : 1;
      return ts(b) - ts(a);
    });
    return {
      html: shown.map(function (a) { return cell(a, unseen(a)); }).join(""),
      count: shown.length, missing: missing, deleted: deleted, accounts: accounts
    };
  }

  function notes(r) {
    var h = "";
    if (r.missing > 0 && r.count > 0) {
      h += '<p class="note">' + nf.format(r.missing) + " پیج هنوز پستی ثبت‌شده ندارن.</p>";
    }
    if (r.deleted > 0) {
      h += '<p class="note">' + nf.format(r.deleted) +
        ' پست حذف شده. <button class="linkbtn" type="button" data-restore-all>بازگردانی همه</button></p>';
    }
    return h;
  }

  function removeTile(user, getAccounts, rerender) {
    var a = find(getAccounts(), user);
    if (!a || !a.latest) return;
    var sc = a.latest.shortcode;
    var prev = D.readMap()[user];
    D.deletePost(sc);
    D.markRead(user, a.latest);
    rerender();
    D.toast("پست حذف شد", function () {
      D.restorePost(sc);
      D.setRead(user, prev);
      rerender();
    });
  }

  function bind(container, getAccounts, rerender) {
    container.addEventListener("click", function (e) {
      var del = e.target.closest("[data-del]");
      if (del) {
        e.preventDefault();
        removeTile(del.getAttribute("data-del"), getAccounts, rerender);
        return;
      }
      if (e.target.closest("[data-restore-all]")) {
        getAccounts().forEach(function (a) {
          if (a.latest && a.latest.shortcode && D.isDeleted(a.latest.shortcode)) D.restorePost(a.latest.shortcode);
        });
        rerender();
        return;
      }
      var tile = e.target.closest("a.tile");
      if (tile) {
        var a = find(getAccounts(), tile.getAttribute("data-user"));
        if (a && a.latest) {
          D.markRead(a.username, a.latest);
          setTimeout(rerender, 400);
        }
      }
    });
  }

  window.Tiles = { build: build, notes: notes, bind: bind };
})();
