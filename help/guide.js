(() => {
  'use strict';
  const one = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const en = document.documentElement.lang === 'en';
  const lang = one('#lang');
  const langRoot = lang.href;
  const toggle = one('.menu');
  const links = all('#toc a');
  const sections = links.map(a => one(a.hash));
  const compact = window.matchMedia('(max-width:900px)');
  const expanded = open => toggle.setAttribute('aria-expanded', String(open));
  const find = one('.find');
  const query = one('#query');
  const results = one('#results');
  const dialog = one('dialog');
  let active = -1;
  let updatePending = false;

  function trackSection() {
    updatePending = false;
    const bound = compact.matches ? 152 : 128;
    let index = 0;
    for (let i = 1; i < sections.length; ++i) {
      if (sections[i].getBoundingClientRect().top <= bound) index = i;
    }
    if (window.scrollY + innerHeight >= document.documentElement.scrollHeight - 5) {
      index = links.length - 1;
    }
    if (index === active) return;
    active = index;
    links.forEach((a,i) => i === index ? a.setAttribute('aria-current','location') : a.removeAttribute('aria-current'));
    toggle.querySelector('span').textContent = links[index].lastChild.textContent;
    if (!compact.matches) {
      const rail = one('.rail');
      const a = links[index];
      if (a.offsetTop < rail.scrollTop || a.offsetTop + a.offsetHeight > rail.scrollTop + rail.clientHeight) {
        rail.scrollTop = a.offsetTop - rail.clientHeight / 2;
      }
    }
  }

  function reveal() {
    lang.href = langRoot + location.hash;
    const target = document.getElementById(location.hash.slice(1));
    if (target?.tagName === 'DETAILS') target.open = true;
    if (target) target.scrollIntoView({block:'start'});
    trackSection();
  }
  toggle.addEventListener('click', () => expanded(toggle.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('click', e => {
    if (!e.target.closest('.rail') || e.target.closest('a')) expanded(false);
    if (!e.target.closest('.find') || e.target.closest('a')) results.hidden = true;
    const link = e.target.closest('a[href^="#"]');
    if (link && link.hash === location.hash) reveal();
  });
  window.addEventListener('hashchange', reveal);
  window.addEventListener('resize', trackSection);
  window.addEventListener('scroll', () => {
    if (!updatePending) requestAnimationFrame(trackSection);
    updatePending = true;
  }, {passive:true});

  const normalize = s => s.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
  const entries = all('main section:not(#faq), details').map(node => {
    const title = node.querySelector('summary')?.textContent || node.querySelector('h2').childNodes[1].textContent;
    const nav = links.find(link => link.hash === '#' + node.id)?.lastChild.textContent || '';
    const heading = normalize(title + ' ' + nav);
    return {id:node.id,title,heading,body:normalize(heading + ' ' + node.textContent + ' ' + (node.dataset.keywords || ''))};
  });
  // Keep the PR abbreviation distinct from prefixes such as “project” and “preview”.
  const includes = (text, term) => term === 'pr' ? /\bpr(s)?\b/.test(text) : text.includes(term);
  const score = (entry, q) => entry.id === q ? 2 : Number(includes(entry.heading, q));

  function search() {
    results.replaceChildren();
    const q = normalize(query.value);
    results.hidden = !q;
    if (!q) return;
    const tokens = q.split(' ');
    const matches = entries.filter(e => tokens.every(token => includes(e.body, token)));
    matches.sort((a,b) => score(b,q)-score(a,q));
    for (const item of matches) {
      const link = document.createElement('a');
      link.href = '#' + item.id;
      link.textContent = item.title;
      link.append(one('#support svg').cloneNode(true));
      link.addEventListener('click', () => query.blur());
      results.append(link);
    }
    if (!matches.length) {
      const p = document.createElement('p');
      p.textContent = en ? 'No match. Try “model”, “call” or “Siri”.' : '没有匹配的内容，试试「模型」「通话」或「Siri」。';
      results.append(p);
    }
    one('#count').textContent = matches.length + (en ? ' results' : ' 个结果');
  }
  find.hidden = false;
  query.addEventListener('input',search);
  query.addEventListener('focus',search);
  query.addEventListener('click',search);
  find.querySelector('form').addEventListener('submit', e => {
    e.preventDefault();
    results.querySelector('a')?.click();
  });
  find.addEventListener('focusout', e => {
    if (e.relatedTarget && !find.contains(e.relatedTarget)) results.hidden = true;
  });
  document.addEventListener('keydown', e => {
    if (dialog.open || e.isComposing) return;
    if (e.key === 'Escape') {
      if (!results.hidden) { query.focus(); results.hidden = true; }
      if (toggle.getAttribute('aria-expanded') === 'true') { expanded(false); toggle.focus(); }
    }
    if (e.key === '/' && e.target !== query && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault();
      expanded(false);
      window.scrollTo(0,0);
      query.focus();
      query.select();
    }
    if (find.contains(e.target) && !results.hidden && ['ArrowUp','ArrowDown'].includes(e.key)) {
      e.preventDefault();
      const targets = [query,...results.querySelectorAll('a')];
      targets[(targets.indexOf(e.target)+(e.key==='ArrowDown'?1:-1)+targets.length)%targets.length].focus();
    }
  });

  all('.gallery').forEach(g => {
    const pics = [...g.querySelectorAll('figure')];
    let index = 0;
    function show(i) {
      index = (i+pics.length)%pics.length;
      pics.forEach((pic,n) => pic.hidden = n !== index);
      g.querySelector('output').textContent = (index+1)+' / '+pics.length;
    }
    g.querySelector('.arrows').hidden = pics.length < 2;
    g.querySelector('.prev').onclick = () => show(index-1);
    g.querySelector('.next').onclick = () => show(index+1);
    g.addEventListener('keydown', e => {
      if (['ArrowLeft','ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const button = g.querySelector(e.key==='ArrowLeft'?'.prev':'.next');
        button.click();button.focus({preventScroll:true});
      }
    });
    let start;
    g.addEventListener('touchstart',e => start = e.touches.length===1 ? e.touches[0] : null,{passive:true});
    g.addEventListener('touchend',e => {
      if (!start) return;
      const end = e.changedTouches[0];
      const dx = end.clientX-start.clientX;
      if (Math.abs(dx)>45 && Math.abs(dx)>Math.abs(end.clientY-start.clientY)*1.5) show(index+(dx<0?1:-1));
      start = null;
    },{passive:true});
    show(0);
  });
  if (dialog.showModal) {
    let gallery;
    const updateDialog = () => {
      const shot = gallery.querySelector('figure:not([hidden]) .shot');
      const image = dialog.querySelector('img');
      image.src = shot.href;
      image.alt = shot.querySelector('img').alt;
      dialog.querySelector('p').textContent = shot.nextElementSibling.textContent;
      dialog.querySelector('output').textContent = gallery.querySelector('output').textContent;
    };
    all('.shot').forEach(a => a.addEventListener('click',e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      gallery = a.closest('.gallery');
      updateDialog();
      dialog.showModal();
    }));
    for (const direction of ['.prev','.next']) {
      dialog.querySelector(direction).onclick = () => {
        gallery.querySelector(direction).click();
        updateDialog();
      };
    }
    dialog.onkeydown = e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        dialog.querySelector(e.key === 'ArrowLeft'?'.prev':'.next').click();
      }
    };
    dialog.onclick = e => {
      if (!e.target.closest('.arrows')) dialog.close();
    };
    dialog.onclose = () => {
      dialog.querySelector('img').removeAttribute('src');
      gallery.querySelector('figure:not([hidden]) .shot').focus({preventScroll:true});
    };
  }
  all('.copy').forEach(button => {
    button.hidden = false;
    const label = button.querySelector('span');
    const original = label.textContent;
    label.setAttribute('aria-live','polite');
    let timer;
    button.onclick = async () => {
      const paragraph = button.previousElementSibling;
      try {
        await navigator.clipboard.writeText(paragraph.textContent);
        label.textContent = en ? 'Copied' : '已复制';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(paragraph);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        label.textContent = en ? 'Select text to copy' : '请长按文字复制';
      }
      clearTimeout(timer);
      timer = setTimeout(() => label.textContent = original,2200);
    };
  });
  document.documentElement.classList.add('enhanced');
  if (location.hash) reveal();
  else trackSection();
})();
