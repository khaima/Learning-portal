import{xt as e}from"./data-D-Z-E1wL.js";import{S as t,c as n,g as r,l as i,p as a}from"./preload-helper-Djd1rLrN.js";import{Hn as o,Y as s,ar as c,cr as l,jn as u,rt as d}from"./store-Cbo6tg3s.js";var f=e({STATUS_LABEL:()=>p,openArchiveDialog:()=>_,openHistoryPanel:()=>v,openTransferDialog:()=>y,statusPill:()=>m}),p={ACTIVE:`Active`,TRANSFERRED:`Transferred`,DROPPED_OUT:`Dropped out`,COMPLETED:`Completed`,INACTIVE:`Inactive`};function m(e){return!e||e===`ACTIVE`?``:`<span class="pill ${e===`COMPLETED`?`ok`:e===`TRANSFERRED`?`warm`:`danger`}">${i(p[e]||e)}</span>`}var h=()=>new Date().toISOString().slice(0,10),g=e=>e?new Date(`${e}T00:00:00`).toLocaleDateString(void 0,{day:`numeric`,month:`short`,year:`numeric`}):``;function _(e){return new Promise(n=>{let r=!1,i=e=>{r||(r=!0,n(e))},o=l({title:`Archive ${e.fullName}`,html:`
        <form class="fill-form" data-archive style="max-width:30rem">
          <p class="field-hint" style="margin-top:0">They leave the active roster and can no longer sign in. Their record, history and work are kept, and they can be reactivated later.</p>
          <div class="field"><label for="ar_status">Why are they leaving?</label>
            <select id="ar_status">
              <option value="TRANSFERRED">Moved to a school outside the portal</option>
              <option value="DROPPED_OUT">Dropped out</option>
              <option value="COMPLETED">Completed school</option>
              <option value="INACTIVE" selected>Inactive (other reason)</option>
            </select></div>
          <div class="field"><label for="ar_date">Date</label><input id="ar_date" type="date" value="${h()}" max="${h()}"></div>
          <div class="field"><label for="ar_reason">Reason <span class="hint-inline">— optional</span></label><input id="ar_reason" type="text" maxlength="300" placeholder="e.g. Family moved to Nairobi"></div>
          <div class="field-error" data-error hidden></div>
          <div style="display:flex;gap:.6rem">
            <button class="btn btn-danger" type="submit">Archive learner</button>
            <button class="btn btn-ghost" type="button" data-cancel>Cancel</button>
          </div>
        </form>`},()=>i(null));o.querySelector(`[data-cancel]`).addEventListener(`click`,()=>{c(),i(null)}),o.querySelector(`[data-archive]`).addEventListener(`submit`,async n=>{n.preventDefault();let r=n.target.querySelector(`[type=submit]`),s=o.querySelector(`[data-error]`);r.disabled=!0;try{let n=await u(e.id,o.querySelector(`#ar_status`).value,{reason:o.querySelector(`#ar_reason`).value.trim(),exitDate:o.querySelector(`#ar_date`).value});t(`Learner archived`,`${e.fullName} is no longer on the active roster.`,`success`),i(n),c()}catch(e){r.disabled=!1,s.textContent=a(e,`Couldn't archive the learner.`),s.hidden=!1}})})}async function v(e,t){let o=l({title:`${t||`Learner`} — enrollment history`,html:r(3,{avatar:!1})});try{let{learner:t,enrollments:n}=await d(e);o.innerHTML=`
      <p class="hint" style="margin-top:0">Learner code <b>${i(t.learnerCode||`—`)}</b> stays the same for life, whichever school they're in.</p>
      ${n.length?n.map(e=>`
        <div class="task-row">
          <div style="flex:1;min-width:0">
            <b>${i(e.school||e.schoolId)}${e.className?` · ${i(e.className)}`:``}</b>
            <span>${i(e.grade||``)}${e.grade?` · `:``}${i(e.academicYear)}${e.term?` ${i(e.term.replace(/^\d{4}-/,``))}`:``}
              · from ${i(g(e.enrollmentDate))}${e.exitDate?` to ${i(g(e.exitDate))}`:``}${e.teacherName?` · ${i(e.teacherName)}`:``}
              ${e.exitReason?`<br>${i(e.exitReason)}`:``}</span>
          </div>
          ${e.status===`ACTIVE`?`<span class="pill ok">Current</span>`:m(e.status)}
        </div>`).join(``):`<div class="empty-state"><b>No enrollment records yet.</b><div>A record is added each time they join a school or a class.</div></div>`}`}catch(r){o.innerHTML=n(a(r),()=>v(e,t))}}function y(e,n){return new Promise(r=>{let u=!1,d=e=>{u||(u=!0,r(e))},f=n.filter(t=>t.id!==e.schoolId).map(e=>`<option value="${i(e.id)}">${i(e.name)} (${i(e.code)}) · ${i(e.county)}</option>`).join(``),p=l({title:`Transfer ${e.fullName}`,html:`
        <form class="fill-form" data-transfer style="max-width:32rem">
          <p class="field-hint" style="margin-top:0">Now at <b>${i(e.school||``)}</b>${e.className?` · ${i(e.className)}`:``}. Their record there is closed as Transferred and kept; they get a new school code, keep learner code <b>${i(e.learnerCode||``)}</b>, and keep their sign-in, work and history.</p>
          <div class="field"><label for="tr_school">Moving to</label><select id="tr_school" required><option value="">Choose a school</option>${f}</select></div>
          <div class="field"><label for="tr_class">Class <span class="hint-inline">— optional</span></label><select id="tr_class" disabled><option value="">Choose the school first</option></select></div>
          <div class="field"><label for="tr_date">Date</label><input id="tr_date" type="date" value="${h()}" max="${h()}"></div>
          <div class="field"><label for="tr_reason">Reason <span class="hint-inline">— optional</span></label><input id="tr_reason" type="text" maxlength="300" placeholder="e.g. Family moved"></div>
          <div class="field-error" data-error hidden></div>
          <div style="display:flex;gap:.6rem">
            <button class="btn btn-primary" type="submit">Transfer learner</button>
            <button class="btn btn-ghost" type="button" data-cancel>Cancel</button>
          </div>
        </form>`},()=>d(null)),m=p.querySelector(`#tr_school`),g=p.querySelector(`#tr_class`);m.addEventListener(`change`,async()=>{if(g.disabled=!0,g.innerHTML=`<option value="">Loading…</option>`,!m.value){g.innerHTML=`<option value="">Choose the school first</option>`;return}try{let{classes:e}=await s({schoolId:m.value});g.innerHTML=`<option value="">Not in a class yet</option>${e.map(e=>`<option value="${i(e.id)}">${i(e.name)} (${i(e.grade)})</option>`).join(``)}`,g.disabled=!1}catch{g.innerHTML=`<option value="">Not in a class yet</option>`,g.disabled=!1}}),p.querySelector(`[data-cancel]`).addEventListener(`click`,()=>{c(),d(null)}),p.querySelector(`[data-transfer]`).addEventListener(`submit`,async n=>{n.preventDefault();let r=n.target.querySelector(`[type=submit]`),i=p.querySelector(`[data-error]`);r.disabled=!0;try{let n=await o(e.id,{toSchoolId:m.value,toClassId:g.value||void 0,reason:p.querySelector(`#tr_reason`).value.trim(),effectiveDate:p.querySelector(`#tr_date`).value});t(`Learner transferred`,`${e.fullName} is now at ${n.school}.`,`success`),d(n),c()}catch(e){r.disabled=!1,i.textContent=a(e,`Couldn't transfer the learner.`),i.hidden=!1}})})}export{m as i,_ as n,v as r,f as t};