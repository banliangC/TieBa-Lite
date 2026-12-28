/**
 * 百度贴吧移动端/桌面端网页只读 DOM 提取脚本。
 *
 * 设计原则：
 * 1. 仅在用户自己的 WKWebView 中读取当前已渲染页面的可见内容（不截获密码、不伪造签名、不绕过验证码）。
 * 2. 若检测到登录跳转或安全验证/验证码，立刻回报 needsUserAction: true，交由用户本人切换至原网页完成。
 * 3. 所有图片地址统一转为 https://，过滤掉跟踪像素与头像小图标。
 */

export const TIEBA_HOME_URL = 'https://tieba.baidu.com/';

export const BAIDU_LOGIN_URL =
  'https://wappass.baidu.com/passport/?login&tpl=tb&u=https%3A%2F%2Ftieba.baidu.com%2F';

export const TIEBA_REPLY_ME_URL =
  'https://tieba.baidu.com/i/sys/jump?type=replyme';

export const TIEBA_AT_ME_URL = 'https://tieba.baidu.com/i/sys/jump?type=atme';

export function buildForumUrl(kw: string, page = 1): string {
  const safeKw = encodeURIComponent(kw.trim());
  const pn = Math.max(0, (page - 1) * 30);
  return `https://tieba.baidu.com/f?kw=${safeKw}&ie=utf-8&pn=${pn}`;
}

export function buildThreadUrl(tid: string, page = 1): string {
  const cleanTid = tid.replace(/[^\d]/g, '');
  return `https://tieba.baidu.com/p/${cleanTid}?pn=${Math.max(1, page)}`;
}

export function buildSearchUrl(query: string): string {
  return `https://tieba.baidu.com/f/search/res?ie=utf-8&qw=${encodeURIComponent(query.trim())}`;
}

export const MOBILE_SAFARI_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';

/**
 * 注入脚本工厂：根据页面类型提取真实关注吧、帖子列表或帖子楼层。
 * 会多次温和尝试（最多 3 次，间隔 600ms）以等待客户端渲染完成。
 */
export function buildExtractorScript(
  mode: 'home' | 'forum' | 'thread' | 'search'
): string {
  return `
(function() {
  var MODE = ${JSON.stringify(mode)};
  var MAX_TRIES = 3;
  var tries = 0;

  function post(payload) {
    try {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
    } catch (e) {}
  }

  function normUrl(u) {
    if (!u || typeof u !== 'string') return '';
    u = u.trim();
    if (!u || u.indexOf('data:') === 0) return '';
    if (u.indexOf('//') === 0) return 'https:' + u;
    if (u.indexOf('http://') === 0) return 'https://' + u.slice(7);
    if (u.indexOf('https://') === 0) return u;
    return '';
  }

  function cleanText(s) {
    if (!s) return '';
    return String(s).replace(/\\s+/g, ' ').trim();
  }

  function getTidFromHref(href) {
    if (!href) return '';
    var m = String(href).match(/\\/p\\/(\\d{5,})/);
    if (m) return m[1];
    var m2 = String(href).match(/[?&](?:kz|tid)=(\\d{5,})/);
    return m2 ? m2[1] : '';
  }

  function getKwFromHref(href) {
    if (!href) return '';
    try {
      var m = String(href).match(/[?&]kw=([^&#]+)/);
      if (!m) return '';
      return decodeURIComponent(m[1].replace(/\\+/g, ' ')).trim();
    } catch (e) {
      return '';
    }
  }

  function detectAuthOrVerify() {
    var href = String(location.href || '').toLowerCase();
    var bodyText = cleanText((document.body && document.body.innerText) || '').slice(0, 1200);
    if (
      href.indexOf('wappass.baidu.com') !== -1 ||
      href.indexOf('passport.baidu.com') !== -1 ||
      href.indexOf('biometric') !== -1 ||
      href.indexOf('captcha') !== -1
    ) {
      return '百度贴吧要求先完成登录或安全验证';
    }
    if (
      bodyText.indexOf('百度安全验证') !== -1 ||
      bodyText.indexOf('拖动滑块') !== -1 ||
      bodyText.indexOf('请完成安全验证') !== -1 ||
      document.querySelector('.pass-captcha, .vcode, #TANGRAM__PSP_11__')
    ) {
      return '页面触发了安全验证，请切换到「原网页」亲自完成后点刷新';
    }
    return '';
  }

  function pickImages(root, maxCount) {
    var imgs = root ? root.querySelectorAll('img') : [];
    var out = [];
    var seen = {};
    for (var i = 0; i < imgs.length && out.length < (maxCount || 3); i++) {
      var el = imgs[i];
      var raw = el.getAttribute('data-original') || el.getAttribute('bpic') || el.getAttribute('data-url') || el.currentSrc || el.getAttribute('src') || '';
      var src = normUrl(raw);
      if (!src || seen[src]) continue;
      if (src.indexOf('icon') !== -1 || src.indexOf('face') !== -1 || src.indexOf('emotion') !== -1 || src.indexOf('portrait') !== -1 || src.indexOf('avatar') !== -1 || src.indexOf('logo') !== -1) continue;
      var w = el.naturalWidth || el.width || 0;
      var h = el.naturalHeight || el.height || 0;
      if (w > 0 && w < 70 && h > 0 && h < 70) continue;
      seen[src] = true;
      out.push(src);
    }
    return out;
  }

  function extractForums() {
    var anchors = document.querySelectorAll('a[href*="kw="]');
    var map = {};
    var list = [];
    for (var i = 0; i < anchors.length && list.length < 24; i++) {
      var a = anchors[i];
      var kw = getKwFromHref(a.getAttribute('href'));
      if (!kw || kw.length > 24 || map[kw]) continue;
      if (kw === 'null' || kw === 'undefined') continue;
      map[kw] = true;
      var rawLabel = cleanText(a.innerText || a.getAttribute('title') || kw);
      list.push({
        kw: kw,
        name: kw,
        hint: rawLabel && rawLabel !== kw ? rawLabel.slice(0, 28) : '贴吧实时入口',
      });
    }
    return list;
  }

  function extractThreads() {
    var out = [];
    var seen = {};

    // Strategy 1: structured desktop/mobile list containers
    var containers = document.querySelectorAll('li.j_thread_list, .tl_shadow, .j_thread_list, .forum-thread-item, .thread-item');
    for (var c = 0; c < containers.length && out.length < 40; c++) {
      var box = containers[c];
      var link = box.querySelector('a[href*="/p/"]') || box.querySelector('a.j_th_tit');
      if (!link) continue;
      var tid = getTidFromHref(link.getAttribute('href'));
      if (!tid || seen[tid]) continue;
      var title = cleanText(link.getAttribute('title') || link.innerText);
      if (!title || title.length < 2) continue;
      seen[tid] = true;

      var fullText = cleanText(box.innerText);
      var excerptEl = box.querySelector('.threadlist_abs, .ti_abs, .abstract, .content, p');
      var excerpt = excerptEl ? cleanText(excerptEl.innerText) : '';
      if (!excerpt && fullText.length > title.length + 4) {
        excerpt = fullText.replace(title, '').trim().slice(0, 100);
      }

      var authorEl = box.querySelector('.tb_icon_author, .frs-author-name, .ti_author, .author, .username');
      var timeEl = box.querySelector('.threadlist_reply_date, .ti_time, .time, .date');
      var replyEl = box.querySelector('.threadlist_rep_num, .ti_replies, .reply_num');
      var forumEl = box.querySelector('.forum-name, .bar_name, a[href*="kw="]');
      var replyCount = 0;
      if (replyEl) {
        var rm = cleanText(replyEl.innerText).match(/(\\d+)/);
        if (rm) replyCount = parseInt(rm[1], 10);
      }
      var fName = forumEl ? (getKwFromHref(forumEl.getAttribute('href')) || cleanText(forumEl.innerText).replace(/吧$/, '')) : '';
      var images = pickImages(box, 3);

      out.push({
        tid: tid,
        title: title.slice(0, 120),
        excerpt: excerpt.slice(0, 140),
        author: authorEl ? cleanText(authorEl.innerText).slice(0, 24) : '贴吧用户',
        createdAt: timeEl ? cleanText(timeEl.innerText).slice(0, 20) : '实时',
        repliesCount: replyCount,
        forumName: fName.slice(0, 20),
        images: images,
        isPinned: fullText.indexOf('置顶') !== -1 && fullText.indexOf('置顶') < 12,
        isElite: fullText.indexOf('精') !== -1 && Boolean(box.querySelector('.icon-good, .j_good')),
      });
    }

    // Strategy 2: fallback generic anchor scan (handles newer React/Vue mobile pages)
    if (out.length === 0) {
      var links = document.querySelectorAll('a[href*="/p/"], a[href*="kz="], a[href*="tid="]');
      for (var i = 0; i < links.length && out.length < 35; i++) {
        var a = links[i];
        var tid2 = getTidFromHref(a.getAttribute('href'));
        if (!tid2 || seen[tid2]) continue;
        var t2 = cleanText(a.getAttribute('title') || a.innerText);
        if (!t2 || t2.length < 4) continue;
        if (t2 === '查看原帖' || t2 === '点击查看' || t2 === '进入贴吧') continue;
        seen[tid2] = true;
        var card = a.closest('li, article, section, div') || a.parentElement;
        var imgs = pickImages(card, 3);
        var cardText = card ? cleanText(card.innerText) : '';
        var exc = cardText.replace(t2, '').trim().slice(0, 110);
        var kwLink = card ? card.querySelector('a[href*="kw="]') : null;
        var fName2 = kwLink ? (getKwFromHref(kwLink.getAttribute('href')) || cleanText(kwLink.innerText).replace(/吧$/, '')) : '';
        out.push({
          tid: tid2,
          title: t2.slice(0, 120),
          excerpt: exc,
          author: '贴吧用户',
          createdAt: '实时',
          repliesCount: 0,
          forumName: fName2.slice(0, 20),
          images: imgs,
          isPinned: false,
          isElite: false,
        });
      }
    }

    return out;
  }

  function extractThreadDetail() {
    var titleEl = document.querySelector('h1, .core_title_txt, .pb-title, .title');
    var pageTitle = cleanText(titleEl ? titleEl.innerText : (document.title || '')).replace(/_百度贴吧.*$/, '').replace(/-百度贴吧.*$/, '').trim();
    var forumLink = document.querySelector('a.card_title_fname, a[href*="kw="]');
    var forumName = forumLink ? (getKwFromHref(forumLink.getAttribute('href')) || cleanText(forumLink.innerText).replace(/吧$/, '')) : '';
    var floors = [];

    var postEls = document.querySelectorAll('.l_post, .j_l_post, .post-item, .pb-post-item, .d_post_content_main');
    var seenText = {};
    for (var i = 0; i < postEls.length && floors.length < 40; i++) {
      var el = postEls[i];
      var contentEl = el.querySelector('.d_post_content, .j_d_post_content, .post-content, .content') || el;
      var text = cleanText(contentEl.innerText);
      if (!text || text.length < 1) continue;
      if (text.length > 1600) text = text.slice(0, 1600);
      var key = text.slice(0, 60) + '_' + i;
      if (seenText[key]) continue;
      seenText[key] = true;

      var authorEl = el.querySelector('.p_author_name, .d_name a, .author-name, .user-name, .username');
      var tailText = cleanText((el.querySelector('.post-tail-wrap, .tail-info, .time') || {}).innerText || '');
      var floorNum = floors.length + 1;
      var fm = tailText.match(/(\\d+)楼/);
      if (fm) floorNum = parseInt(fm[1], 10);
      var timeMatch = tailText.match(/\\d{4}-\\d{2}-\\d{2}[\\s\\d:]*|\\d{2}-\\d{2}\\s+\\d{2}:\\d{2}|\\d+分钟前|\\d+小时前|刚刚/);
      var images = pickImages(contentEl, 6);

      floors.push({
        floorNumber: floorNum,
        author: authorEl ? cleanText(authorEl.innerText).slice(0, 24) : ('吧友 #' + floorNum),
        content: text,
        createdAt: timeMatch ? timeMatch[0] : '实时',
        images: images,
      });
    }

    // Fallback: grab meaningful paragraphs if custom mobile HTML wasn't matched
    if (floors.length === 0) {
      var paras = document.querySelectorAll('.d_post_content, p, article');
      for (var j = 0; j < paras.length && floors.length < 20; j++) {
        var p = paras[j];
        var txt = cleanText(p.innerText);
        if (!txt || txt.length < 8) continue;
        floors.push({
          floorNumber: floors.length + 1,
          author: '贴吧用户',
          content: txt.slice(0, 1000),
          createdAt: '实时',
          images: pickImages(p, 4),
        });
      }
    }

    return {
      title: pageTitle || '贴吧实时帖子',
      forumName: forumName || '',
      floors: floors,
      images: floors[0] ? floors[0].images : [],
    };
  }

  function extractLoggedInUser() {
    var el = document.querySelector(
      '.u_username_title, .user-name, .user_name, .j_user_info .name, a[href*="/home/main"]'
    );
    if (!el) return '';
    var txt = cleanText(el.innerText);
    if (!txt || txt.length > 24 || txt.indexOf('登录') !== -1 || txt.indexOf('注册') !== -1) {
      return '';
    }
    return txt;
  }

  function run() {
    tries++;
    var reason = detectAuthOrVerify();
    if (reason) {
      post({
        type: 'tieba_extract',
        mode: MODE,
        url: String(location.href || ''),
        needsUserAction: true,
        reason: reason,
        userName: '',
        forums: [],
        threads: [],
        threadDetail: null,
      });
      return;
    }

    var forums = [];
    var threads = [];
    var threadDetail = null;
    var userName = '';

    if (MODE === 'home') {
      userName = extractLoggedInUser();
      forums = extractForums();
      threads = extractThreads();
      if (forums.length === 0 && threads.length === 0 && tries < MAX_TRIES) {
        setTimeout(run, 700);
        return;
      }
    } else if (MODE === 'forum' || MODE === 'search') {
      threads = extractThreads();
      if (threads.length === 0 && tries < MAX_TRIES) {
        setTimeout(run, 700);
        return;
      }
    } else if (MODE === 'thread') {
      threadDetail = extractThreadDetail();
      if ((!threadDetail || threadDetail.floors.length === 0) && tries < MAX_TRIES) {
        setTimeout(run, 700);
        return;
      }
    }

    post({
      type: 'tieba_extract',
      mode: MODE,
      url: String(location.href || ''),
      needsUserAction: false,
      reason: '',
      userName: userName,
      forums: forums,
      threads: threads,
      threadDetail: threadDetail,
    });
  }

  setTimeout(run, 450);
})();
true;
`;
}
