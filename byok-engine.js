/**
 * Ruxi Theater — Source-Available BYOK (Bring Your Own Key) AI Engine
 * Works both by opening index.html directly (file://) or hosting on any static/Node server.
 * Supports any OpenAI-compatible API (DeepSeek, OpenAI, OpenRouter, Gemini proxy, Claude proxy, Ollama, etc.).
 */
(function () {
  const K_API = 'ruxi_os_api_cfg_v1';
  const PRESETS = {
    deepseek: { label: 'DeepSeek 官方', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
    openai: { label: 'OpenAI 官方', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
    openrouter: { label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'anthropic/claude-3.5-sonnet' },
    siliconflow: { label: '硅基流动', baseUrl: 'https://api.siliconflow.cn/v1', model: 'deepseek-ai/DeepSeek-V3' },
    ollama: { label: '本地 Ollama', baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen2.5:14b' }
  };

  function getCfg() {
    try {
      const raw = JSON.parse(localStorage.getItem(K_API) || '{}') || {};
      return {
        baseUrl: (raw.baseUrl || 'https://api.deepseek.com/v1').replace(/\/+$/, ''),
        apiKey: raw.apiKey || '',
        model: raw.model || 'deepseek-chat',
        temperature: typeof raw.temperature === 'number' ? raw.temperature : 0.85,
        useProxy: !!raw.useProxy,
        ttsBaseUrl: (raw.ttsBaseUrl || '').replace(/\/+$/, ''),
        ttsKey: raw.ttsKey || '',
        ttsModel: raw.ttsModel || 'tts-1',
        ttsVoice: raw.ttsVoice || 'onyx',
        browserTts: raw.browserTts !== false
      };
    } catch (_) {
      return { baseUrl: 'https://api.deepseek.com/v1', apiKey: '', model: 'deepseek-chat', temperature: 0.85, useProxy: false, ttsBaseUrl: '', ttsKey: '', ttsModel: 'tts-1', ttsVoice: 'onyx', browserTts: true };
    }
  }

  function saveCfg(cfg) {
    localStorage.setItem(K_API, JSON.stringify(cfg));
  }

  function stripJsonFence(str) {
    const s = String(str || '').trim();
    const m = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (m) return m[1].trim();
    const first = s.indexOf('{');
    const last = s.lastIndexOf('}');
    if (first >= 0 && last > first) return s.slice(first, last + 1);
    return s;
  }

  const nativeFetch = window.fetch.bind(window);

  async function callChatLLM(messages, cfg, maxTokens) {
    if (!cfg.apiKey && !cfg.baseUrl.includes('127.0.0.1') && !cfg.baseUrl.includes('localhost')) {
      window.openRuxiApiModal && window.openRuxiApiModal();
      throw new Error('请先点击右上角「AI 接口」填好你的 API Key 哦');
    }
    const targetUrl = `${cfg.baseUrl}/chat/completions`;
    const payload = {
      model: cfg.model,
      messages,
      temperature: cfg.temperature,
      max_tokens: maxTokens || 2000
    };
    let resp;
    if (cfg.useProxy && location.protocol.startsWith('http')) {
      resp = await nativeFetch('/api/proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl, apiKey: cfg.apiKey, payload })
      });
    } else {
      const headers = { 'Content-Type': 'application/json' };
      if (cfg.apiKey) headers['Authorization'] = `Bearer ${cfg.apiKey}`;
      resp = await nativeFetch(targetUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
    }
    if (!resp.ok) {
      const errTxt = await resp.text().catch(() => '');
      throw new Error(`AI 接口返回 ${resp.status}：${errTxt.slice(0, 160)}`);
    }
    const data = await resp.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) throw new Error('AI 接口没有返回正文内容');
    return content;
  }

  function buildTurnMessages(b) {
    const card = b.card || {};
    const targetWords = Math.max(120, Math.min(2500, Number(b.targetWords) || 500));
    const nsfwNote = b.nsfw
      ? `当前已开启成人亲密氛围（节奏：${b.pace === 'wild' ? '放纵升温' : b.pace === 'edge' ? '克制边缘拉扯' : '慢热细腻'}），注重感官细节、动作落点与情绪拉扯。`
      : '当前为剧情向模式，注重人物张力、心理克制与场景描写。';
    const sys = [
      `你正在进行沉浸式双人角色扮演剧场。`,
      `剧本：《${card.title || '未命名剧本'}》`,
      `你的角色：${card.roleName || '主角'}`,
      `世界观与人物设定：${card.setting || '按当前对话自然演绎'}`,
      `对方角色（玩家马甲）：${b.persona || '你的搭档'}`,
      `当前演绎基调：${b.mode || '克制温柔'}。${nsfwNote}`,
      `字数要求：本幕正文约 ${targetWords} 字，用第一人称「我」与第二人称「你」写作，不要替玩家写台词或决定。`,
      `请严格只输出一个合法 JSON 对象，字段如下：`,
      `{"text":"本幕正文（自然分段，对话用引号）","thought":"角色此刻未说出口的一两句心事","restraintDelta":-5,"arousalDelta":8,"wetDelta":6,"weakDelta":5,"newBuff":{"name":"可选新状态名或空字符串","note":"简短说明"},"choices":["方向1：检查新线索（约15-28字）","方向2：追问矛盾记录（约15-28字）","方向3：转移到另一处现场（约15-28字）"]}`
    ].join('\n');

    const hist = (b.history || []).slice(-10).map(h => `${h.who === 'user' || h.who === 'player' ? '你' : (card.roleName || '角色')}：${h.text}`).join('\n\n');
    const extras = [
      b.worldHits && b.worldHits.length ? `触发设定词条：${b.worldHits.join('；')}` : '',
      b.directorNote ? `导演纸条（暗中按此推进）：${b.directorNote}` : '',
      b.backstageHints && b.backstageHints.length ? `幕后火候微调：${b.backstageHints.join('；')}` : '',
      b.propEffect ? `本幕使用道具效果：${b.propEffect}` : '',
      b.npcName ? `本幕有配角「${b.npcName}（${b.npcRole || '路人'}）」短暂插话或敲门制造紧张感。` : '',
      b.eventDesc ? `突发事件：${b.eventDesc}` : ''
    ].filter(Boolean).join('\n');

    const userMsg = [
      hist ? `【近期剧情】\n${hist}` : '',
      extras ? `【本幕附加指令】\n${extras}` : '',
      `【对方本轮动作/台词】\n${b.userText || (b.action === 'continue' ? '（请顺着上一幕继续往下写）' : '（请开启这一幕）')}`
    ].filter(Boolean).join('\n\n');

    return [{ role: 'system', content: sys }, { role: 'user', content: userMsg }];
  }

  async function handleRuxiEndpoint(path, body) {
    const cfg = getCfg();
    if (path === '/health') {
      return { ok: true, mode: 'byok', configured: !!cfg.apiKey };
    }
    if (path === '/turn') {
      const raw = await callChatLLM(buildTurnMessages(body), cfg, Math.max(1200, Math.round((Number(body.targetWords) || 500) * 3)));
      let parsed = null;
      try { parsed = JSON.parse(stripJsonFence(raw)); } catch (_) {}
      if (!parsed || !parsed.text) {
        parsed = { text: raw.trim(), thought: '', restraintDelta: -4, arousalDelta: 6, choices: [] };
      }
      const curRest = Number(body.character?.restraint ?? 80);
      const curArousal = Number(body.character?.arousal ?? 20);
      const curWet = Number(body.player?.wet ?? 15);
      const curWeak = Number(body.player?.weak ?? 10);
      return {
        ok: true,
        text: parsed.text,
        thought: parsed.thought || '',
        restraint: Math.max(0, Math.min(100, curRest + (Number(parsed.restraintDelta) || -4))),
        arousal: Math.max(0, Math.min(100, curArousal + (Number(parsed.arousalDelta) || 6))),
        wet: Math.max(0, Math.min(100, curWet + (Number(parsed.wetDelta) || 5))),
        weak: Math.max(0, Math.min(100, curWeak + (Number(parsed.weakDelta) || 4))),
        newBuff: parsed.newBuff && parsed.newBuff.name ? parsed.newBuff : null,
        choices: Array.isArray(parsed.choices) ? parsed.choices.slice(0, 3) : []
      };
    }
    if (path === '/thought') {
      const raw = await callChatLLM([
        { role: 'system', content: `你是《${body.card?.title || '剧本'}》里的${body.card?.roleName || '主角'}。只用第一人称输出一两句藏在心里没说出口的真实念头，30-70字，不要引号和前缀。` },
        { role: 'user', content: `刚才的场景：\n${body.lastText || ''}\n请再补充一句更具体的心里话。` }
      ], cfg, 300);
      return { ok: true, thought: raw.trim() };
    }
    if (path === '/choices') {
      const raw = await callChatLLM([
        { role: 'system', content: `你是互动剧本分支设计师。请基于当前剧情，给出3条走向截然不同的玩家行动选项（1检查线索、2追问角色、3意外转折），每条15-30字。只输出 JSON：{"choices":["...","...","..."]}` },
        { role: 'user', content: `剧本：《${body.card?.title || ''}》\n上一幕：\n${body.lastText || ''}` }
      ], cfg, 400);
      let arr = [];
      try { arr = JSON.parse(stripJsonFence(raw)).choices || []; } catch (_) {}
      return { ok: true, choices: arr.slice(0, 3) };
    }
    if (path === '/backstage') {
      const raw = await callChatLLM([
        { role: 'system', content: `你是剧场角色演员本人，正从戏里短暂跳出来在「幕后小隔间」跟搭档私聊调火候。语气自然、贴合角色，回应对方给下一幕的悄悄话，50-120字。` },
        { role: 'user', content: body.note || body.userText || '下一幕放慢节奏。' }
      ], cfg, 400);
      return { ok: true, reply: raw.trim() };
    }
    if (path === '/blindbox') {
      const raw = await callChatLLM([
        { role: 'system', content: `根据剧本《${body.card?.title || ''}》的时代背景与设定（${body.card?.setting || ''}），生成一个绝对贴合世界观的突发小意外，绝不出现出戏的现代物件。只输出 JSON：{"title":"4-8字标题","desc":"35-65字突发情景描述"}` },
        { role: 'user', content: `当前剧情进展：${body.lastText || '刚开场'}` }
      ], cfg, 300);
      let j = { title: '骤雨拍窗', desc: '窗外忽然滚过一声闷雷，吹灭了案头最亮的那盏烛火，屋里瞬间暗了下来。' };
      try { j = Object.assign(j, JSON.parse(stripJsonFence(raw))); } catch (_) {}
      return { ok: true, ...j };
    }
    if (path === '/phone') {
      const raw = await callChatLLM([
        { role: 'system', content: `根据剧本《${body.card?.title || ''}》的背景，生成主角随身物品（如现代就是手机备忘录/未发草稿，历史背景则使用纸质笔记/未寄信笺）里的3条剧情记录。只输出 JSON：{"deviceTitle":"物品名称","items":[{"tag":"分类","time":"时间","text":"内容"}]}` },
        { role: 'user', content: `角色：${body.card?.roleName || '主角'}\n设定：${body.card?.setting || ''}\n近期剧情：${body.lastText || ''}` }
      ], cfg, 600);
      let j = { deviceTitle: '随身手记', items: [{ tag: '夹页', time: '昨夜', text: '不该再看你，可视线还是先落在了你身上。' }] };
      try { j = Object.assign(j, JSON.parse(stripJsonFence(raw))); } catch (_) {}
      return { ok: true, ...j };
    }
    if (path === '/tts') {
      const text = String(body.text || '').trim();
      if (cfg.ttsBaseUrl && cfg.ttsKey) {
        const ttsResp = await nativeFetch(`${cfg.ttsBaseUrl}/audio/speech`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cfg.ttsKey}` },
          body: JSON.stringify({ model: cfg.ttsModel, voice: cfg.ttsVoice, input: text })
        });
        if (!ttsResp.ok) throw new Error('TTS 接口返回 ' + ttsResp.status);
        const blob = await ttsResp.blob();
        const url = URL.createObjectURL(blob);
        return { ok: true, audioUrl: url, url };
      }
      if (cfg.browserTts && 'speechSynthesis' in window && text) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'zh-CN';
        u.rate = 0.94;
        window.speechSynthesis.speak(u);
        return { ok: true, spokenByBrowser: true };
      }
      throw new Error('未配置语音接口，可在右上角「AI 接口」里填写 TTS 地址或开启浏览器朗读');
    }
    throw new Error('未知接口：' + path);
  }

  window.fetch = async function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    if (url.includes('/ruxi-api/')) {
      const path = '/' + url.split('/ruxi-api/')[1].split('?')[0];
      let body = {};
      try { body = init && init.body ? JSON.parse(init.body) : {}; } catch (_) {}
      try {
        const res = await handleRuxiEndpoint(path, body);
        return new Response(JSON.stringify(res), { status: 200, headers: { 'Content-Type': 'application/json' } });
      } catch (err) {
        return new Response(JSON.stringify({ ok: false, error: err.message || String(err) }), { status: 500, headers: { 'Content-Type': 'application/json' } });
      }
    }
    return nativeFetch(input, init);
  };

  // === UI: 注入「AI 接口」配置弹窗与按钮 ===
  function mountApiUI() {
    if (document.getElementById('maskApiConfig')) return;
    const style = document.createElement('style');
    style.textContent = `
      #maskApiConfig{position:fixed;inset:0;background:rgba(28,22,20,.56);backdrop-filter:blur(4px);z-index:9999;display:none;align-items:center;justify-content:center;padding:16px}
      #maskApiConfig.show{display:flex}
      .api-card{width:100%;max-width:420px;max-height:88vh;overflow-y:auto;background:#f8f4ec;color:#2e2624;border:1px solid rgba(122,45,57,.22);border-radius:14px;padding:18px 18px 20px;box-shadow:0 16px 40px rgba(0,0,0,.22);font-family:var(--ff-ui,serif)}
      .api-hd{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}
      .api-hd h3{margin:0;font-size:17px;color:#7a2d39;font-weight:600}
      .api-close{border:none;background:transparent;font-size:20px;color:#7a6a65;cursor:pointer;padding:2px 6px}
      .api-presets{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}
      .api-chip{border:1px solid rgba(122,45,57,.26);background:#fffdf9;color:#5a4642;border-radius:999px;padding:4px 10px;font-size:12px;cursor:pointer}
      .api-chip:hover{background:#7a2d39;color:#fff}
      .api-field{margin-bottom:10px}
      .api-field label{display:block;font-size:12px;color:#6e5e59;margin-bottom:4px}
      .api-field input{width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid rgba(122,45,57,.24);border-radius:8px;background:#fffdf9;color:#2e2624;font-size:13px}
      .api-row{display:flex;align-items:center;gap:8px;font-size:12px;color:#5a4c48;margin:8px 0}
      .api-btns{display:flex;gap:8px;margin-top:14px}
      .api-btn{flex:1;padding:9px 12px;border-radius:9px;border:1px solid rgba(122,45,57,.3);background:#fffdf9;color:#7a2d39;font-size:13px;cursor:pointer}
      .api-btn.pri{background:#7a2d39;color:#fff;border-color:#7a2d39}
      .api-msg{font-size:12px;margin-top:8px;min-height:16px;color:#7a2d39}
    `;
    document.head.appendChild(style);

    const div = document.createElement('div');
    div.id = 'maskApiConfig';
    div.innerHTML = `
      <div class="api-card">
        <div class="api-hd">
          <h3>AI 接口配置（仅存本地浏览器）</h3>
          <button class="api-close" onclick="closeRuxiApiModal()">×</button>
        </div>
        <div class="api-presets" id="apiPresetBar"></div>
        <div class="api-field"><label>接口地址（Base URL，兼容 OpenAI 格式）</label><input id="cfgBaseUrl" placeholder="https://api.deepseek.com/v1"></div>
        <div class="api-field"><label>API Key（仅保存在你的设备，绝不上传）</label><input id="cfgApiKey" type="password" placeholder="sk-..."></div>
        <div class="api-field"><label>模型名称（Model）</label><input id="cfgModel" placeholder="deepseek-chat / gpt-4o-mini / gemini-2.5-pro"></div>
        <div class="api-row"><input type="checkbox" id="cfgUseProxy" style="width:auto"><label for="cfgUseProxy" style="margin:0">走本地 server.js 代理（遇到浏览器跨域 CORS 时勾选）</label></div>
        <hr style="border:none;border-top:1px dashed rgba(122,45,57,.18);margin:12px 0">
        <div class="api-field"><label>可选：语音 TTS 接口地址（留空则使用浏览器自带朗读）</label><input id="cfgTtsUrl" placeholder="https://api.openai.com/v1"></div>
        <div class="api-field"><label>可选：TTS Key / 音色（如 onyx, alloy）</label>
          <div style="display:flex;gap:6px"><input id="cfgTtsKey" type="password" placeholder="sk-..."><input id="cfgTtsVoice" placeholder="onyx" style="max-width:100px"></div>
        </div>
        <div class="api-btns">
          <button class="api-btn" onclick="testRuxiApiConn()">测试连通</button>
          <button class="api-btn pri" onclick="saveRuxiApiModal()">保存配置</button>
        </div>
        <div class="api-msg" id="apiCfgMsg"></div>
      </div>
    `;
    div.addEventListener('click', (e) => { if (e.target === div) window.closeRuxiApiModal(); });
    document.body.appendChild(div);

    const bar = document.getElementById('apiPresetBar');
    Object.keys(PRESETS).forEach(k => {
      const p = PRESETS[k];
      const b = document.createElement('button');
      b.className = 'api-chip';
      b.textContent = p.label;
      b.onclick = () => {
        document.getElementById('cfgBaseUrl').value = p.baseUrl;
        document.getElementById('cfgModel').value = p.model;
        document.getElementById('apiCfgMsg').textContent = `已填入 ${p.label} 默认地址，补上你的 API Key 即可使用`;
      };
      bar.appendChild(b);
    });

    // 在顶栏插入「AI 接口」按钮
    const topNav = document.querySelector('.nav-group, .top-nav, .h-actions');
    if (topNav && !document.getElementById('btnOpenApiCfg')) {
      const btn = document.createElement('button');
      btn.id = 'btnOpenApiCfg';
      btn.className = topNav.querySelector('button,a')?.className || '';
      btn.textContent = 'AI 接口';
      btn.style.cssText = 'cursor:pointer;color:#7a2d39;font-weight:600;';
      btn.onclick = () => window.openRuxiApiModal();
      topNav.insertBefore(btn, topNav.firstChild);
    }
  }

  window.openRuxiApiModal = function () {
    mountApiUI();
    const c = getCfg();
    document.getElementById('cfgBaseUrl').value = c.baseUrl;
    document.getElementById('cfgApiKey').value = c.apiKey;
    document.getElementById('cfgModel').value = c.model;
    document.getElementById('cfgUseProxy').checked = c.useProxy;
    document.getElementById('cfgTtsUrl').value = c.ttsBaseUrl;
    document.getElementById('cfgTtsKey').value = c.ttsKey;
    document.getElementById('cfgTtsVoice').value = c.ttsVoice;
    document.getElementById('apiCfgMsg').textContent = c.apiKey ? '已保存本地 Key，随时可改。' : '还没填 Key，挑一个常用预设或填你自己的中转站即可开玩。';
    document.getElementById('maskApiConfig').classList.add('show');
  };

  window.closeRuxiApiModal = function () {
    const m = document.getElementById('maskApiConfig');
    if (m) m.classList.remove('show');
  };

  window.saveRuxiApiModal = function () {
    const c = getCfg();
    c.baseUrl = (document.getElementById('cfgBaseUrl').value || '').trim().replace(/\/+$/, '');
    c.apiKey = (document.getElementById('cfgApiKey').value || '').trim();
    c.model = (document.getElementById('cfgModel').value || '').trim();
    c.useProxy = document.getElementById('cfgUseProxy').checked;
    c.ttsBaseUrl = (document.getElementById('cfgTtsUrl').value || '').trim().replace(/\/+$/, '');
    c.ttsKey = (document.getElementById('cfgTtsKey').value || '').trim();
    c.ttsVoice = (document.getElementById('cfgTtsVoice').value || 'onyx').trim();
    saveCfg(c);
    document.getElementById('apiCfgMsg').textContent = '已保存到本地浏览器！现在点剧本就能直接开演。';
    setTimeout(() => window.closeRuxiApiModal(), 700);
  };

  window.testRuxiApiConn = async function () {
    const msg = document.getElementById('apiCfgMsg');
    msg.textContent = '正在测试连通性…';
    const c = getCfg();
    c.baseUrl = (document.getElementById('cfgBaseUrl').value || '').trim().replace(/\/+$/, '');
    c.apiKey = (document.getElementById('cfgApiKey').value || '').trim();
    c.model = (document.getElementById('cfgModel').value || '').trim();
    c.useProxy = document.getElementById('cfgUseProxy').checked;
    try {
      const reply = await callChatLLM([{ role: 'user', content: '请只回复两个字：连通' }], c, 20);
      saveCfg(c);
      msg.textContent = `连通成功！AI 回复：${reply.slice(0, 30)}`;
    } catch (e) {
      msg.textContent = '测试失败：' + (e.message || e);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountApiUI);
  } else {
    mountApiUI();
  }
})();
