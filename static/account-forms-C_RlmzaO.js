import{S as e,h as t,l as n,p as r}from"./preload-helper-Djd1rLrN.js";import{Et as i,Zn as a,ir as o}from"./store-Cbo6tg3s.js";var s={teacher:`Teaches classes at one school: registers, classwork and marks.`,school_leader:`Runs one school: its teachers, classes and learners.`,field_officer:`Visits schools in a county and reports on them.`,education_team:`Runs learning and education across the programme.`,me:`Measures the programme: indicators, results and reports.`,super_admin:`Runs the whole portal: accounts, data and settings.`},c=new Set([`teacher`,`school_leader`]),l=[[``,`Not recorded`],[`female`,`Female`],[`male`,`Male`],[`prefer_not_to_say`,`Prefer not to say`]],u=[[``,`Not specified`],[`BOM`,`BOM`],[`TSC`,`TSC`]],d={active:`Active`,pending:`Waiting for approval`,suspended:`Suspended`,deactivated:`Deactivated`,rejected:`Not approved`},f=/^[^\s@]+@[^\s@]+\.[^\s@]+$/,p=`<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>`,m=`<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>`,h=0;function g({title:e,head:t=``,body:r}){let i=`sf${++h}`,a=document.createElement(`dialog`);return a.className=`side-form`,a.setAttribute(`aria-labelledby`,`${i}-title`),a.innerHTML=`
    <div class="sf-head">
      <div class="sf-head-text"><h2 id="${i}-title">${n(e)}</h2>${t}</div>
      <button type="button" class="sf-close" data-sf-close aria-label="Close">${p}</button>
    </div>
    <div class="sf-body">${r}</div>`,document.body.appendChild(a),a.addEventListener(`close`,()=>a.remove()),a.addEventListener(`click`,e=>{(e.target===a||e.target.closest(`[data-sf-close]`))&&a.dispatchEvent(new Event(`cancel`,{cancelable:!0}))&&a.close()}),a.showModal(),a}function _(e,t){let n=e.closest(`.field, .sf-section`),r=n.querySelector(`:scope > .field-error`);r||(r=document.createElement(`p`),r.className=`field-error`,r.id=`${e.id||e.name}-error`,n.appendChild(r)),r.textContent=t,r.hidden=!t,n.classList.toggle(`is-invalid`,!!t),e.setAttribute&&(t?(e.setAttribute(`aria-invalid`,`true`),e.setAttribute(`aria-describedby`,r.id)):e.removeAttribute(`aria-invalid`))}var v=e=>e.querySelectorAll(`.is-invalid`).forEach(e=>{e.classList.remove(`is-invalid`),e.querySelector(`:scope > .field-error`)?.setAttribute(`hidden`,``)});function y(e,t){let n=e.querySelector(`[data-sf-error]`);n.textContent=t||``,n.hidden=!t}var b=[`teacher`,`school_leader`,`field_officer`,`education_team`,`admin`,`me`,`super_admin`],x=(e,t)=>b.indexOf(e.value)-b.indexOf(t.value);function S(e,t,{name:r=`role`,disabled:i=!1}={}){return`<div class="role-choices" role="radiogroup">${[...e].sort(x).map(e=>`
    <label class="role-choice">
      <input type="radio" name="${r}" value="${n(e.value)}"${e.value===t?` checked`:``}${i?` disabled`:``}>
      <span class="rc-text"><b>${n(e.label)}</b>${s[e.value]?`<span>${n(s[e.value])}</span>`:``}</span>
    </label>`).join(``)}</div>`}var C=(e,t)=>e.map(([e,r])=>`<option value="${n(e)}"${e===(t??``)?` selected`:``}>${n(r)}</option>`).join(``),w=(e,t,n)=>e.find(e=>e.value===t)?.label||n||t;function T({grantable:e,schoolDir:t,emailReady:n,onDone:r=()=>{}}){D(g({title:`Invite someone`,head:`<p class="sf-sub">They get a link to make their own account, with the role and place you choose here.</p>`,body:E(e,e.some(e=>e.value===`teacher`)?`teacher`:e[0]?.value||``,n)}),{grantable:e,schoolDir:t,emailReady:n,onDone:r})}function E(e,t,n){return`<form class="sf-form" novalidate>
    <fieldset class="sf-section">
      <legend>Their role</legend>
      ${S(e,t)}
    </fieldset>
    <div class="sf-section">
      <div class="field"><label for="sfi_email">Their email</label>
        <input id="sfi_email" type="email" autocomplete="off" spellcheck="false" placeholder="name@example.org" required>
        <p class="field-hint">The invitation goes to this address, and they sign in with it.</p></div>
    </div>
    <fieldset class="sf-section" data-where>
      <legend>Where they'll work</legend>
      <div class="sf-grid">
        <div class="field"><label for="sfi_county">County</label><select id="sfi_county"></select></div>
        <div class="field" data-school-field><label for="sfi_school">School</label><select id="sfi_school"></select></div>
      </div>
      <p class="field-hint" data-where-hint></p>
    </fieldset>
    <div class="sf-summary" data-summary aria-live="polite"></div>
    ${n?``:`<p class="field-hint sf-note">Email isn't set up for the portal yet, so you'll copy the link and send it yourself.</p>`}
    <div class="alert alert-warn sf-error" data-sf-error role="alert" hidden></div>
    <div class="sf-foot">
      ${n?`<button class="btn btn-primary" type="submit" value="email">Send invitation email</button>
           <button class="btn btn-outline" type="submit" value="link">Create link to copy</button>`:`<button class="btn btn-primary" type="submit" value="link">Create invitation link</button>`}
      <button class="btn btn-ghost" type="button" data-sf-close>Cancel</button>
    </div>
  </form>`}function D(e,{grantable:t,schoolDir:a,emailReady:s,onDone:l}){let u=e.querySelector(`form`),d=u.querySelector(`#sfi_email`),p=u.querySelector(`#sfi_county`),m=u.querySelector(`#sfi_school`),h=()=>u.querySelector(`input[name="role"]:checked`)?.value||``,g=o(p,m,a,{onChange:b});function b(){let e=h(),r=c.has(e),i=r||e===`field_officer`;u.querySelector(`[data-where]`).hidden=!i,u.querySelector(`[data-school-field]`).hidden=!r;let a=g.current();u.querySelector(`[data-where-hint]`).textContent=r?a?`They'll be placed at ${a.name} and get a code under ${a.code}.`:`Teachers and school heads belong to one school.`:e===`field_officer`?`Field officers belong to a county. The schools they support are set on Field officers.`:``;let o=d.value.trim()||`them`,s=r&&a?` at <b>${n(a.name)} (${n(a.code)})</b>`:e===`field_officer`&&g.county()?` in <b>${n(g.county())} County</b>`:!i&&e?` — across every school and county`:``;u.querySelector(`[data-summary]`).innerHTML=e?`An invitation for <b>${n(o)}</b> to join as <b>${n(w(t,e))}</b>${s}.`:`Choose their role.`}u.addEventListener(`change`,e=>{e.target.name===`role`&&b()}),d.addEventListener(`input`,()=>{_(d,``),b()}),p.addEventListener(`change`,()=>_(p,``)),m.addEventListener(`change`,()=>_(m,``)),b(),d.focus(),u.addEventListener(`submit`,async n=>{n.preventDefault(),v(u),y(u,``);let o=h(),b=c.has(o),x=g.current(),S=g.county(),C=d.value.trim(),w=null,E=(e,t)=>{_(e,t),w||(w=e)};if(C?f.test(C)||E(d,`That doesn't look like an email address — check it for a typo.`):E(d,`Enter their email address.`),b&&!S?E(p,`Choose the county their school is in.`):b&&!x&&E(m,`Choose their school.`),o===`field_officer`&&!S&&E(p,`Choose the county they'll work in.`),w){w.focus();return}let D=s&&n.submitter?.value===`email`,k=[...u.querySelectorAll(`button`)];k.forEach(e=>{e.disabled=!0});try{O(e,await i({email:C,role:o,schoolId:b?x.id:void 0,county:o===`field_officer`?S:void 0,send:D}),{again:()=>{e.close(),T({grantable:t,schoolDir:a,emailReady:s,onDone:l})}}),l()}catch(e){k.forEach(e=>{e.disabled=!1});let t=r(e);/email/i.test(t)&&/account|valid/i.test(t)?(_(d,t),d.focus()):y(u,t)}})}function O(e,{invitation:t,token:r,emailed:i,emailError:a},{again:o}){let s=new URL(`index.html?invite=${encodeURIComponent(r)}`,location.href).href,c=new Date(t.expiresAt).toLocaleDateString(void 0,{day:`numeric`,month:`long`,year:`numeric`}),l=i?`Invitation emailed to ${t.email}`:`Invitation ready for ${t.email}`,u=i?`They can open it from their inbox. You can also copy the link below to send another way.`:a?`${a}`:`Copy the link and send it to them — by SMS, WhatsApp or email. It's shown only now.`;e.querySelector(`.sf-body`).innerHTML=`
    <div class="sf-done" role="status">
      <span class="sf-done-icon">${m}</span>
      <h3>${n(l)}</h3>
      <p>${n(t.roleLabel)}. ${n(u)} The link works once and expires on ${n(c)}.</p>
      <div class="sf-link">
        <label class="sr-only" for="sfi_link">Invitation link</label>
        <input id="sfi_link" type="text" readonly value="${n(s)}">
        <button type="button" class="btn btn-outline" data-copy>Copy link</button>
      </div>
      <div class="sf-foot">
        <button type="button" class="btn btn-primary" data-again>Invite someone else</button>
        <button type="button" class="btn btn-ghost" data-sf-close>Done</button>
      </div>
    </div>`;let d=e.querySelector(`#sfi_link`);e.querySelector(`[data-copy]`).addEventListener(`click`,async e=>{try{await navigator.clipboard.writeText(s),e.target.textContent=`Copied`}catch{d.select()}}),e.querySelector(`[data-again]`).addEventListener(`click`,o),(i?e.querySelector(`[data-again]`):e.querySelector(`[data-copy]`)).focus()}function k(e,{grantable:r,schoolDir:i,can:a,roleLabel:o,onSaved:s=()=>{}}){let c=r.some(t=>t.value===e.role)?r:[{value:e.role,label:o(e.role)},...r],l=[e.school,e.county?`${e.county} County`:``].filter(Boolean).join(` · `);j(g({title:`Edit profile`,head:`<div class="sf-person">
      <span class="sf-avatar" aria-hidden="true">${n(t(e.fullName||e.email||``))}</span>
      <div><b>${n(e.fullName||e.email||`(no name)`)}</b>
        <span>${n([o(e.role),l,e.userCode].filter(Boolean).join(` · `))}</span>
        <span class="pill ${e.status&&e.status!==`active`?`warm`:`ok`} sf-status">${n(d[e.status||`active`]||e.status)}</span></div>
    </div>`,body:A(e,c,a)}),e,{roles:c,schoolDir:i,can:a,roleLabel:o,onSaved:s})}function A(e,t,r){let i=e=>e?``:` disabled`;return`<form class="sf-form" novalidate>
    <fieldset class="sf-section">
      <legend>Their details</legend>
      <div class="sf-grid">
        <div class="field span-2"><label for="sfp_name">Full name</label>
          <input id="sfp_name" type="text" autocomplete="off" value="${n(e.fullName||``)}" required${i(r.details)}></div>
        <div class="field span-2"><label for="sfp_email">Email</label>
          <input id="sfp_email" type="email" autocomplete="off" spellcheck="false" value="${n(e.email||``)}" required${i(r.details)}>
          <p class="field-hint">They sign in with this address, so changing it changes their sign-in.</p></div>
        <div class="field"><label for="sfp_gender">Gender <span class="hint-inline">optional</span></label>
          <select id="sfp_gender"${i(r.details)}>${C(l,e.gender)}</select></div>
        <div class="field" data-employment><label for="sfp_tt">Employment</label>
          <select id="sfp_tt"${i(r.details)}>${C(u,e.teacherType)}</select></div>
      </div>
    </fieldset>
    <fieldset class="sf-section">
      <legend>Role and school</legend>
      ${S(t,e.role,{disabled:!r.role})}
      <div class="sf-grid" data-where>
        <div class="field"><label for="sfp_county">County</label><select id="sfp_county"${i(r.place)}></select></div>
        <div class="field" data-school-field><label for="sfp_school">School</label><select id="sfp_school"${i(r.place)}></select></div>
      </div>
      <p class="field-hint" data-where-hint></p>
    </fieldset>
    <div class="sf-summary" data-changes aria-live="polite"></div>
    <div class="alert alert-warn sf-error" data-sf-error role="alert" hidden></div>
    <div class="sf-foot">
      <button class="btn btn-primary" type="submit" disabled>Save changes</button>
      <button class="btn btn-ghost" type="button" data-sf-close>Cancel</button>
    </div>
  </form>`}function j(t,i,{roles:s,schoolDir:l,can:u,roleLabel:d,onSaved:p}){let m=t.querySelector(`form`),h=e=>m.querySelector(e),g=h(`#sfp_name`),b=h(`#sfp_email`),x=h(`#sfp_gender`),S=h(`#sfp_tt`),C=h(`#sfp_county`),w=h(`#sfp_school`),T=h(`button[type="submit"]`),E=()=>h(`input[name="role"]:checked`)?.value||i.role,D=o(C,w,l,{schoolId:i.schoolId,countyId:l.counties.includes(i.county)?i.county:``,onChange:A}),O=e=>l.schools.find(t=>t.id===e)?.name||`no school`;function k(){let e=E(),t=c.has(e),n=D.current(),r=D.county(),a={},o=[];return u.details&&(g.value.trim()!==(i.fullName||``)&&(a.fullName=g.value.trim(),o.push(`name`)),b.value.trim().toLowerCase()!==(i.email||``).toLowerCase()&&(a.email=b.value.trim(),o.push(`email (their sign-in)`)),x.value!==(i.gender||``)&&(a.gender=x.value,o.push(`gender`)),e===`teacher`&&S.value!==(i.teacherType||``)&&(a.teacherType=S.value,o.push(`employment`))),e!==i.role&&(a.role=e,o.push(`role, ${d(i.role)} → ${d(e)}`)),(u.place||a.role)&&(t&&n&&(n.id!==i.schoolId||a.role)&&(a.schoolId=n.id,n.id!==i.schoolId&&o.push(`school, ${O(i.schoolId)} → ${n.name}`)),e===`field_officer`&&r&&(r!==(i.county||``)||a.role)&&(a.county=r,r!==(i.county||``)&&o.push(`county, ${i.county||`none`} → ${r}`))),{patch:a,said:o,r:e,inSchool:t,school:n,county:r}}function A(){let{said:e,r:t,inSchool:r,school:a}=k(),o=r||t===`field_officer`;h(`[data-where]`).hidden=!o,h(`[data-school-field]`).hidden=!r,h(`[data-employment]`).hidden=t!==`teacher`;let s=r&&a&&(a.id!==i.schoolId||t!==i.role);h(`[data-where-hint]`).textContent=o?t===`field_officer`?`Field officers belong to a county. The schools they support are set on Field officers.`:s?`They'll get a new code under ${a.code}${t===`teacher`?`, and their learners move to this school with new codes too`:``}.`:i.userCode?`Their code stays ${i.userCode}.`:``:`This role works across every school and county.`;let c=h(`[data-changes]`);c.innerHTML=e.length?`<b>Saving changes:</b> ${n(e.join(`; `))}.`:`No changes yet.`,c.classList.toggle(`is-set`,e.length>0),T.disabled=!e.length}m.addEventListener(`input`,e=>{_(e.target,``),A()}),m.addEventListener(`change`,A),A(),(u.details?g:m.querySelector(`input:not([disabled]), select:not([disabled])`))?.focus();let j=!1;t.addEventListener(`cancel`,e=>{T.disabled||j||(e.preventDefault(),j=!0,y(m,`You have changes that aren't saved. Save them, or close again to leave without saving.`))}),m.addEventListener(`submit`,async n=>{n.preventDefault(),v(m),y(m,``);let{patch:o,inSchool:s,school:c,county:l,r:d}=k(),h=null,x=(e,t)=>{_(e,t),h||(h=e)};if(u.details&&!g.value.trim()&&x(g,`Enter their full name.`),u.details&&!f.test(b.value.trim())&&x(b,`That doesn't look like an email address — check it for a typo.`),s&&!l?x(C,`Choose the county their school is in.`):s&&!c&&x(w,`Teachers and school heads belong to a school — choose one.`),d===`field_officer`&&!l&&x(C,`Choose the county they'll work in.`),h){h.focus();return}T.disabled=!0,T.textContent=`Saving…`;try{let n=await a(i.id,o);t.close(),e(`Profile saved`,n.userCode&&o.schoolId?`${n.fullName} is now ${n.userCode}.`:`${n.fullName||`Their`} profile is up to date.`,`success`),p(n)}catch(e){T.textContent=`Save changes`,T.disabled=!1;let t=r(e);/email/i.test(t)?(_(b,t),b.focus()):y(m,t)}})}export{T as openInviteForm,k as openProfileForm};