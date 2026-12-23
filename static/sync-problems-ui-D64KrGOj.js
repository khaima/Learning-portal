import{N as e}from"./data-D-Z-E1wL.js";import{c as t,d as n,g as r,l as i,p as a,s as o,x as s}from"./preload-helper-Djd1rLrN.js";import{c,m as l,u}from"./kpi-DWkElBFt.js";var d={"learner-work":`Learner work`,mark:`Marking`,reading:`Reading time`,"field-visit":`Field visit`,"form-response":`Form response`},f={failed:[`Refused`,`danger`],conflict:[`Conflict`,`warm`],kept_mine:[`Kept their version`,``],retried:[`Tried again`,``],discarded:[`Discarded`,``]},p=[[24,`1 day`],[48,`2 days`],[72,`3 days`],[168,`a week`]],m=(e,t,n=`${t}s`)=>`${e} ${e===1?t:n}`;function h(e){if(!e)return`never`;let t=(Date.now()-Date.parse(e))/36e5;return t<1?`just now`:t<48?`${Math.floor(t)} h ago`:`${Math.floor(t/24)} days ago`}var g=e=>new Date(e).toLocaleString([],{day:`numeric`,month:`short`,hour:`numeric`,minute:`2-digit`});function _(e){let t=[];return e.pending&&t.push(`<span class="pill">${i(m(e.pending,`waiting`,`waiting`))}</span>`),e.failed&&t.push(`<span class="pill danger">${i(m(e.failed,`refused`,`refused`))}</span>`),e.conflicts&&t.push(`<span class="pill warm">${i(m(e.conflicts,`conflict`))}</span>`),t.join(` `)}function v(e){return e>=48?`${Math.floor(e/24)} days`:`${e} h`}function y(e){return e.stuck.length?`<div class="lms-table-wrap"><table class="lms-table intel-table">
    <thead><tr><th class="lms-name">Who</th><th class="lms-name">Device</th><th>Unsent</th><th>Waiting for</th><th>Last heard from</th><th class="lms-name">Latest problem</th></tr></thead>
    <tbody>${e.stuck.map(e=>`<tr>
      <td class="lms-name"><b>${i(e.name)}</b><br><span class="hint-inline">${i(e.roleLabel)}${e.school?` · ${i(e.school)}`:``}${e.county?` · ${i(e.county)}`:``}</span></td>
      <td class="lms-name">${i(e.deviceLabel||`A device`)}<br><span class="hint-inline">app ${i(e.appVersion||`unknown`)}</span></td>
      <td>${_(e)}</td>
      <td><b>${i(v(e.waitingHours))}</b><br><span class="hint-inline">since ${i(g(e.waitingSince))}</span></td>
      <td>${i(h(e.reportedAt))}${e.lastSyncAt?`<br><span class="hint-inline">last full sync ${i(h(e.lastSyncAt))}</span>`:``}</td>
      <td class="lms-name">${e.lastEvent?`<span class="pill ${f[e.lastEvent.event]?.[1]??``}">${i(f[e.lastEvent.event]?.[0]??e.lastEvent.event)}</span> ${i(e.lastEvent.message||``)}`:`<span class="hint-inline">${e.pending&&!e.failed&&!e.conflicts?`Waiting for a connection`:`—`}</span>`}</td>
    </tr>`).join(``)}</tbody></table></div>`:`<div class="empty-state"><b>No device has work stuck for ${i(p.find(([t])=>t===e.hours)?.[1]??`${e.hours} hours`)} or more.</b></div>`}function b(e){let t=Object.entries(f).map(([t,[n,r]])=>`<span class="pill ${r}">${i(n)}: ${e.summary[t]??0}</span>`).join(` `);return e.events.length?`<p class="hint">${t}</p>
    <div class="lms-table-wrap"><table class="lms-table intel-table">
    <thead><tr><th>When</th><th class="lms-name">Who</th><th class="lms-name">What</th><th class="lms-name">The server said</th></tr></thead>
    <tbody>${e.events.map(e=>`<tr>
      <td>${i(g(e.at))}</td>
      <td class="lms-name">${i(e.name)}<br><span class="hint-inline">${i(e.roleLabel)}${e.school?` · ${i(e.school)}`:``}</span></td>
      <td class="lms-name"><span class="pill ${f[e.event]?.[1]??``}">${i(f[e.event]?.[0]??e.event)}</span> ${i(d[e.kind]||e.kind||`Activity`)}
        ${e.itemCreatedAt?`<br><span class="hint-inline">done on the device ${i(g(e.itemCreatedAt))}${e.attempts?` · ${i(m(e.attempts,`try`,`tries`))}`:``}</span>`:``}</td>
      <td class="lms-name">${e.message?i(e.message):`<span class="hint-inline">—</span>`}${e.status?` <span class="hint-inline">(${i(e.status)})</span>`:``}</td>
    </tr>`).join(``)}</tbody></table></div>`:`<p class="hint">${t}</p><div class="empty-state">No sync failures or conflicts in the last 7 days.</div>`}function x(e,t){if(!e)return s(4,5);let r=e.people.filter(e=>!t||e.role===t);return r.length?`<div class="lms-table-wrap"><table class="lms-table intel-table sc-team">
    <thead><tr><th class="lms-name">Who</th><th>Device</th><th>Last sync</th><th>Waiting</th><th class="lms-name">Status</th></tr></thead>
    <tbody>${r.map(e=>{let t=e.devices[0];return`<tr class="${e.attention&&e.devices.length?`sc-attn`:``}">
        <td class="lms-name"><b>${i(e.name)}</b><br><span class="hint-inline">${i(e.roleLabel)}${e.school?` · ${i(e.school)}`:e.county?` · ${i(e.county)}`:``}</span></td>
        <td>${t?`${i(t.deviceLabel||`Device`)}${e.devices.length>1?` <span class="hint-inline">+${e.devices.length-1}</span>`:``}`:`—`}</td>
        <td>${e.lastSyncAt?i(l(e.lastSyncAt)):`—`}</td>
        <td>${e.pending||`0`}</td>
        <td class="lms-name">${e.attention?`<span class="${e.devices.length?`field-error`:`hint-inline`}">${i(e.attention)}</span>`:`<span class="pill ok">OK</span>`}</td></tr>`}).join(``)}</tbody></table></div>
    <p class="field-hint">Devices report counts only, never the work itself.</p>`:t?n():o(`No devices have reported yet.`,`Each staff device reports here after it syncs.`)}async function S(n,{hours:i=48,perms:o=new Set}={}){n.innerHTML=`
    <div class="panel">
      <div class="panel-head"><h2>Stuck devices</h2>
        <span class="dq-head-actions">
          <label class="hint-inline" for="spbHours">Unsent for</label>
          <select id="spbHours">${p.map(([e,t])=>`<option value="${e}"${e===i?` selected`:``}>${t} or more</option>`).join(``)}</select>
          <span id="spbLive"></span></span></div>
      <div id="spbStuck">${r(3,{avatar:!1})}</div>
    </div>
    ${o.has(`sync.monitor`)?`<div class="panel">
      <div class="panel-head"><h2>Every device</h2>
        <span class="dq-head-actions"><label class="hint-inline" for="spbRole">Whose</label>
          <select id="spbRole">${[[`field_officer`,`Field officers`],[`teacher`,`Teachers`],[`school_leader`,`School heads`],[``,`Everyone`]].map(([e,t])=>`<option value="${e}">${t}</option>`).join(``)}</select></span></div>
      <div id="spbDevices">${r(3,{avatar:!1})}</div>
    </div>`:``}
    <div class="panel">
      <div class="panel-head"><h2>Sync failures and conflicts</h2><span class="chart-meta" style="margin:0">Last 7 days</span></div>
      <div id="spbEvents">${r(3,{avatar:!1})}</div>
    </div>`;let s=null,l=!1,d=!0,f=({replace:e=!1}={})=>{let t=n.querySelector(`#spbDevices`);t&&s&&u(t,x(s,n.querySelector(`#spbRole`).value),{replace:e,highlight:d})},m=c(n.querySelector(`#spbLive`),{every:3e5,refresh:async()=>{let r=Number(n.querySelector(`#spbHours`).value)||48,i=()=>m.refresh({asked:!0}),[c,p]=await Promise.allSettled([e(`/sync/problems?hours=${r}`),o.has(`sync.monitor`)?e(`/sync/devices`):null]);if(p.status===`fulfilled`?(s=p.value,f()):s||(n.querySelector(`#spbDevices`).innerHTML=t(a(p.reason),i)),c.status===`rejected`)throw l||(n.querySelector(`#spbStuck`).innerHTML=t(a(c.reason),i),n.querySelector(`#spbEvents`).innerHTML=``),c.reason;u(n.querySelector(`#spbStuck`),y(c.value),{highlight:d}),u(n.querySelector(`#spbEvents`),b(c.value),{highlight:d}),l=!0}});n.querySelector(`#spbRole`)?.addEventListener(`change`,()=>f({replace:!0})),n.querySelector(`#spbHours`).addEventListener(`change`,async()=>{d=!1,await m.refresh({asked:!0}),d=!0}),await m.refresh()}export{S as renderSyncProblems};