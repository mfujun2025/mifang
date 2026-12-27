
/* 本地静态站增强：站内搜索、榜单筛选与分页（数据来自 data/*.json） */
(function () {
  var base = document.querySelector('base');
  var BASE = base ? base.getAttribute('href') : '/';
  var cache = {};
  function load(name) {
    if (cache[name]) return cache[name];
    cache[name] = fetch(BASE + 'data/' + name + '.json').then(function (r) { return r.json(); });
    return cache[name];
  }
  function qs(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(location.search);
    return m ? decodeURIComponent(m[1]) : '';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function hl(title, q) {
    var v = esc(title);
    if (!q) return v;
    var eq = esc(q);
    return v.split(new RegExp('(' + eq.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'))
      .map(function (p, i) { return i % 2 ? '<mark>' + p + '</mark>' : p; }).join('');
  }
  function diskName(t) {
    return ({ 0: '夸克网盘', 1: '阿里云盘', 2: '百度网盘', 3: 'UC网盘', 4: '迅雷网盘' })[Number(t)] || '其它网盘';
  }
  function copyItem(item) {
    var text = '标题：' + (item.title || '') + '\n链接：' + (item.url || '');
    if (item.code) text += '\n提取码：' + item.code;
    text += '\n由【百万餐饮·每日更新 ' + location.hostname + '】提供网盘分享链接';
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { alert('复制成功'); });
    } else {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); alert('复制成功'); } catch (e) { alert('复制失败，请手动复制'); }
      ta.remove();
    }
  }
  function openUrl(item) {
    var url = String(item.url || '');
    if (/^https?:\/\//.test(url)) window.open(url, '_blank', 'noopener,noreferrer');
    else alert('资源链接无效，请联系管理员更新');
  }
  function bindDynamicActions(root, items, q) {
    root.querySelectorAll('[data-copy-idx]').forEach(function (btn) {
      btn.addEventListener('click', function (e) { e.preventDefault(); copyItem(items[Number(btn.getAttribute('data-copy-idx'))]); });
    });
    root.querySelectorAll('[data-visit-idx]').forEach(function (btn) {
      btn.addEventListener('click', function (e) { e.preventDefault(); openUrl(items[Number(btn.getAttribute('data-visit-idx'))]); });
    });
    root.querySelectorAll('[data-highlight]').forEach(function (el) {
      el.innerHTML = hl(el.getAttribute('data-highlight'), q);
    });
  }
  function pager(total, page, size, linkFn) {
    var pages = Math.max(1, Math.ceil(total / size));
    if (pages <= 1) return '';
    var out = '<nav class="site-pager" aria-label="分页">';
    if (page > 1) out += '<a href="' + linkFn(page - 1) + '">上一页</a>';
    out += '<span>第 ' + page + ' / ' + pages + ' 页</span>';
    if (page < pages) out += '<a href="' + linkFn(page + 1) + '">下一页</a>';
    return out + '</nav>';
  }
  function pagerCss() {
    var st = document.createElement('style');
    st.textContent = '.site-pager{display:flex;gap:14px;align-items:center;justify-content:center;padding:24px 0;flex-wrap:wrap}.site-pager a{padding:8px 16px;border:1px solid var(--theme-theme,#133ab3);color:var(--theme-theme,#133ab3);border-radius:6px;text-decoration:none}.site-pager span{color:#888;font-size:14px}';
    document.head.appendChild(st);
  }
  function doSearch(v) {
    v = String(v || '').trim();
    if (!v) { alert('请输入你要搜索的内容'); return; }
    location.href = BASE + '?q=' + encodeURIComponent(v);
  }
  function attachLocalNav() {
    // document-level capture beats Vue listeners attached earlier on target elements
    document.addEventListener('keydown', function (e) {
      var inp = e.target && e.target.matches && e.target.matches('input[type="search"]') ? e.target : null;
      if (inp && e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); doSearch(inp.value); }
    }, true);
    document.addEventListener('keyup', function (e) {
      if (e.target && e.target.matches && e.target.matches('input[type="search"]') && e.key === 'Enter') {
        e.stopPropagation(); e.stopImmediatePropagation();
      }
    }, true);
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var btn = t.closest('.search-btn, .search .btn');
      if (btn) {
        e.preventDefault(); e.stopPropagation();
        var box = btn.closest('.search-input-box, .search');
        var inp = box ? box.querySelector('input') : null;
        doSearch(inp ? inp.value : '');
        return;
      }
      var tab = t.closest('.pan-type-tabs button');
      if (tab) {
        e.preventDefault(); e.stopPropagation();
        var map = { '全部': '', '百度': '2', '夸克': '0', '阿里': '1', 'UC': '3', '迅雷': '4' };
        var disk = map[tab.textContent.trim()] || '';
        var p = new URLSearchParams();
        var q = qs('q');
        if (q) p.set('q', q);
        if (disk !== '') p.set('disk', disk);
        location.href = BASE + (p.toString() ? '?' + p.toString() : '');
      }
    }, true);
  }
  attachLocalNav();
  var path = location.pathname.replace(/^.*\//, '');
  Promise.all([load('resources'), load('hot')]).then(function (data) {
    var catalog = Object.values(data[0]);
    var hot = data[1] || {};
    var latest = catalog.slice().sort(function (a, b) { return (b.times || '').localeCompare(a.times || '') || b.id - a.id; });
    var topHot = catalog.slice().sort(function (a, b) { return (Number(hot[b.id]) || 0) - (Number(hot[a.id]) || 0) || b.id - a.id; });
    pagerCss();

    if (path === '' || path === 'index.html') {
      var q = qs('q');
      var disk = qs('disk');
      var page = Math.max(1, parseInt(qs('page'), 10) || 1);
      var params = new URLSearchParams();
      if (q) params.set('q', q);
      if (disk !== '' && /^[0-4]$/.test(disk)) params.set('disk', disk);
      if (page > 1) params.set('page', String(page));
      var currentQuery = params.toString();
      var expectedUrl = BASE + (currentQuery ? '?' + currentQuery : '');
      if (location.search && location.search.slice(1) !== currentQuery) {
        // normalize filter links like ?q=x&cate=0&disk=
        if (q || disk !== '' || page > 1) { location.replace(expectedUrl); return; }
      }
      if (!q && !disk && page === 1) return; // SSR home is enough
      var matched = (q ? catalog.filter(function (it) { return (it.title || '').toLowerCase().indexOf(q.toLowerCase()) >= 0; }) : catalog.slice());
      if (disk !== '' && /^[0-4]$/.test(disk)) matched = matched.filter(function (it) { return Number(it.is_type) === Number(disk); });
      if (!q) matched = latest;
      var size = 20;
      var slice = matched.slice((page - 1) * size, page * size);
      var host = document.querySelector('.home-main');
      if (!host) return;
      var old = host.querySelector('.inline-search-results');
      if (old) old.remove();
      var html = '<section class="inline-search-results"><header class="inline-search-header"><div class="inline-search-heading"><h2><i class="iconfont icon-sousuo"></i> 搜索结果</h2><span class="resource-count">共 ' + matched.length + ' 条结果</span></div><a class="inline-search-close" href="' + BASE + '">关闭</a></header>';
      html += '<nav class="inline-search-categories"><span class="inline-search-category-label">网盘</span>';
      html += '<a href="' + BASE + (q ? '?q=' + encodeURIComponent(q) : '') + '" class="resource-filter-option' + (disk === '' ? ' active' : '') + '">全部</a>';
      for (var d = 0; d <= 4; d++) {
        var p = new URLSearchParams(); if (q) p.set('q', q); p.set('disk', String(d));
        html += '<a href="' + BASE + '?' + p.toString() + '" class="resource-filter-option' + (disk === String(d) ? ' active' : '') + '">' + diskName(d) + '</a>';
      }
      html += '</nav><div class="resource-result-list">';
      if (!slice.length) html += '<p style="padding:30px;color:#888">没有找到匹配的秘方资源，换个关键词试试。</p>';
      slice.forEach(function (it, idx) {
        var globalIdx = (page - 1) * size + idx;
        html += '<article class="resource-result-item"><div class="resource-result-body">'
          + '<a href="' + BASE + 'd/' + it.id + '.html" class="resource-result-title"><span data-highlight="' + esc(it.title) + '">' + hl(it.title, q) + '</span></a>'
          + '<div class="resource-result-meta"><span class="resource-type-tag">' + diskName(it.is_type) + '</span>'
          + (it.times ? '<span class="inline-search-date">' + esc(it.times) + '</span>' : '')
          + (it.code ? '<span class="inline-search-code">提取码：' + esc(it.code) + '</span>' : '')
          + '</div></div><div class="resource-result-actions">'
          + '<button class="resource-copy" type="button" data-copy-idx="' + globalIdx + '" title="复制分享链接" aria-label="复制分享链接"><i class="iconfont icon-fenxiang1"></i></button>'
          + '<button class="resource-visit" type="button" data-visit-idx="' + globalIdx + '">获取资源</button>'
          + '</div></article>';
      });
      html += '</div>';
      html += pager(matched.length, page, size, function (n) {
        var p = new URLSearchParams(); if (q) p.set('q', q); if (disk !== '') p.set('disk', disk); if (n > 1) p.set('page', String(n));
        return BASE + '?' + p.toString();
      });
      html += '</section>';
      host.insertAdjacentHTML('beforeend', html);
      bindDynamicActions(host, slice, q);
      var input = host.querySelector('.search-input-box input');
      if (input && q) input.value = q;
      document.title = (q ? q + ' - ' : '') + '百万餐饮·每日更新';
    } else if (path === 'hot.html' || path === 'latest.html') {
      var isHot = path === 'hot.html';
      var disk2 = qs('disk');
      var page2 = Math.max(1, parseInt(qs('page'), 10) || 1);
      var arr = isHot ? topHot : latest;
      if (disk2 !== '' && /^[0-4]$/.test(disk2)) arr = arr.filter(function (it) { return Number(it.is_type) === Number(disk2); });
      var size2 = 20;
      var s2 = arr.slice((page2 - 1) * size2, page2 * size2);
      var body = document.querySelector('.collection-results');
      if (!body) return;
      var existing = body.querySelector('.site-pager'); if (existing) existing.remove();
      if (isHot) {
        var grid = body.querySelector('.collection-rank-grid');
        if (grid) {
          grid.innerHTML = s2.map(function (it, idx) {
            var rank = (page2 - 1) * size2 + idx + 1;
            var t = esc(it.title);
            return '<li><a class="collection-rank-card" href="' + BASE + 'd/' + it.id + '.html"><span class="collection-rank-cover"><span class="collection-rank-number' + (rank <= 3 ? ' top-three' : '') + '">' + rank + '</span><span class="collection-rank-cover-title">' + t + '</span></span><span class="collection-rank-info"><span class="collection-rank-title">' + t + '</span><span class="collection-rank-meta">热度 ' + (Number(hot[it.id]) || 0) + '</span></span></a></li>';
          }).join('');
        }
      } else {
        var list = body.querySelector('.collection-latest-list');
        if (list) {
          list.setAttribute('start', String((page2 - 1) * size2 + 1));
          list.innerHTML = s2.map(function (it, idx) {
            var rank = (page2 - 1) * size2 + idx + 1;
            return '<li><a class="collection-latest-item" href="' + BASE + 'd/' + it.id + '.html"><span class="collection-latest-number' + (rank <= 3 ? ' top-three' : '') + '">' + rank + '</span><span class="collection-latest-info"><span class="collection-latest-title">' + esc(it.title) + '</span><span class="collection-latest-meta"><span class="collection-latest-tag">' + diskName(it.is_type) + '</span><span>更新于 ' + esc(it.times) + '</span></span></span><span class="collection-latest-action">查看</span></a></li>';
          }).join('');
        }
      }
      body.insertAdjacentHTML('beforeend', pager(arr.length, page2, size2, function (n) {
        var p = new URLSearchParams(); if (disk2 !== '') p.set('disk', disk2); if (n > 1) p.set('page', String(n));
        return BASE + path + '?' + p.toString();
      }));
      var total = body.querySelector('.collection-total');
      if (total) total.textContent = '共 ' + arr.length + ' 条资源';
    }
  }).catch(function (e) { console.error('local-site data load failed', e); });
})();
