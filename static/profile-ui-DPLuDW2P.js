import{z as e}from"./data-D-Z-E1wL.js";import{S as t,_ as n,c as r,g as i,h as a,l as o,p as s}from"./preload-helper-Djd1rLrN.js";var c=e=>e?new Date(e).toLocaleDateString(void 0,{day:`numeric`,month:`short`,year:`numeric`}):``;async function l(u,d){if(!u)return;let f=d.role===`learner`;u.innerHTML=`<div class="panel">${i(1)}${n(3)}</div>`;let p=null;try{p=await e(`GET`,`/me/access`)}catch(e){u.innerHTML=`<div class="panel">${r(navigator.onLine?s(e):`Your access is shown when you're online.`,()=>l(u,d))}</div>`;return}let m=f?[d.className||d.grade,d.school].filter(Boolean).join(` · `):[d.school,d.county].filter(Boolean).join(` · `);u.innerHTML=`
    <div class="panel profile-card">
      <div class="profile-head">
        <span class="side-avatar profile-avatar">${o(a(d.fullName||``))}</span>
        <div>
          <h2 style="margin:0">${o(d.fullName||``)}</h2>
          <p class="hint" style="margin:.15rem 0 0">${o(p.roleLabel)}${p.workspace?` · ${o(p.workspace.title)}`:``}</p>
        </div>
      </div>
      <dl class="profile-facts">
        ${f?``:`<div><dt>Email</dt><dd>${o(d.email||`—`)}</dd></div>`}
        ${d.userCode||d.learnerCode?`<div><dt>Code</dt><dd><span class="code-chip">${o(d.userCode||d.learnerCode)}</span>${d.school?` ${o(d.school)}${d.schoolCode?` (${o(d.schoolCode)})`:``}`:``}</dd></div>`:``}
        ${m?`<div><dt>${f?`Class and school`:`Based at`}</dt><dd>${o(m)}</dd></div>`:``}
        <div><dt>Your data</dt><dd>${o(p.scope.label)}${p.scope.global?``:` <span class="hint-inline">— lists, dashboards and exports show only this</span>`}</dd></div>
      </dl>
    </div>
    <div class="panel">
      <div class="panel-head"><h2>What you can do</h2></div>
      <p class="hint" style="margin-top:0">From your role${p.grants.length?` and what's been granted to you`:``}. The portal checks this on every request — the menu only shows what it allows.</p>
      <div class="access-groups">${p.groups.map(e=>`
        <div class="access-group"><b>${o(e.group)}</b>
          <ul>${e.items.map(e=>`<li>${o(e.label)}</li>`).join(``)}</ul></div>`).join(``)}</div>
    </div>
    ${p.grants.length?`<div class="panel">
      <div class="panel-head"><h2>Granted to you</h2></div>
      ${p.grants.map(e=>`<div class="task-row"><div style="flex:1;min-width:0"><b>${o(e.label)}</b>
        <span>${o(e.reason)} · ${o(c(e.grantedAt))}${e.grantedBy?` by ${o(e.grantedBy)}`:``}</span></div></div>`).join(``)}
    </div>`:``}
    ${f?`<div class="panel"><p class="hint" style="margin:0">Your teacher looks after your username and PIN. Ask them if you need a new PIN.</p></div>`:`
    <div class="panel">
      <div class="panel-head"><h2>Change your password</h2></div>
      <form class="profile-password" autocomplete="off">
        <div class="field"><label for="pf_pw">New password</label><input id="pf_pw" type="password" minlength="8" autocomplete="new-password" required></div>
        <div class="field"><label for="pf_pw2">Type it again</label><input id="pf_pw2" type="password" minlength="8" autocomplete="new-password" required></div>
        <p class="field-hint" style="margin-top:0">At least 8 characters. You stay signed in on this device.</p>
        <button class="btn btn-primary" type="submit">Change password</button>
      </form>
    </div>`}`,u.querySelector(`.profile-password`)?.addEventListener(`submit`,async n=>{n.preventDefault();let r=n.currentTarget,i=r.querySelector(`#pf_pw`).value;if(i.length<8){t(`Too short`,`Use at least 8 characters.`,`error`);return}if(i!==r.querySelector(`#pf_pw2`).value){t(`They don't match`,`Type the same password twice.`,`error`);return}if(!navigator.onLine){t(`You're offline`,`Changing your password needs a connection.`,`error`);return}let a=r.querySelector(`button`);a.disabled=!0;try{await e(`POST`,`/me/password`,{password:i}),r.reset(),t(`Password changed`,`Use the new one next time you sign in.`,`success`)}catch(e){t(`Couldn't change it`,s(e,`Check your connection and try again.`),`error`)}finally{a.disabled=!1}})}export{l as renderProfile};