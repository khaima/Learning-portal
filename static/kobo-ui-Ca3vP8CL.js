import{S as e,c as t,g as n,l as r,o as i,p as a}from"./preload-helper-Djd1rLrN.js";import{An as o,Mt as s,Nt as c,Pt as l,Tn as u,Un as d,cr as f,fn as p,gn as m,h,wn as g,x as _,yn as v}from"./store-Cbo6tg3s.js";var y={required:`Required answers`,type:`Answer types`,school:`School code`,county:`County`,officer:`Field officer`,duplicate:`Duplicates`,date:`Dates`,outlier:`Outliers`},b=[[`duplicate`,`Duplicates`,`Copies of a submission sent twice`],[`outlier`,`Outliers`,`Numbers far from the survey's other answers (a typo like 950 learners)`],[`invalid`,`Other failing checks`,`Unknown school or officer, wrong dates, missing or mistyped answers`]],x={duplicate:`duplicates`,outlier:`outliers`,invalid:`other failing checks`},S={newest:`Newest first`,oldest:`Oldest first`,most_issues:`Most problems first`,place:`By county and school`},C={valid:`Valid`,invalid:`Failing checks`,duplicate:`Duplicate`,rejected:`Rejected in Kobo`,removed:`Deleted in Kobo`},w=e=>e?new Date(e).toLocaleString(void 0,{day:`numeric`,month:`short`,year:`numeric`,hour:`2-digit`,minute:`2-digit`}):`—`;function T(e){return e.review===`accepted`?`<span class="pill ok">Accepted</span>`:e.review===`excluded`?`<span class="pill danger">Excluded</span>`:`<span class="pill ${e.status===`valid`?`ok`:e.status===`rejected`||e.status===`removed`?``:`danger`}">${r(C[e.status]||e.status)}</span>`}var E=e=>e.length?`<ul class="kp-issues">${e.map(e=>`<li class="${e.severity}"><b>${e.severity===`error`?`Error`:`Warning`}</b> · ${r(e.message)}</li>`).join(``)}</ul>`:``,D={review:{label:`Needs review`,params:{status:`needs_review`}},duplicate:{label:`Duplicates`,params:{status:`duplicate`}},rejected:{label:`Rejected in Kobo`,params:{status:`rejected`}},valid:{label:`Valid`,params:{status:`valid`}},accepted:{label:`Accepted by a person`,params:{review:`accepted`}},excluded:{label:`Excluded by a person`,params:{review:`excluded`}},all:{label:`Everything`,params:{}}};async function O(c,{canManage:p=!1,canRecheck:_=p,canReview:C=p,canRead:A=C,schools:j=[],onChange:M=()=>{}}={}){let N=f({title:`Data pipeline`,html:n(5)}),P={view:`review`,rule:``,sort:`newest`,offset:0,clean:null},F;async function I(){try{F=await s(c)}catch(e){N.innerHTML=t(a(e),I);return}B(),V()}function L(){if(!F.fields.length)return`<p class="field-hint">Sync this survey first, so the portal knows its questions.</p>`;let e=F.mapping||{},t=(t,n,i)=>`
      <div class="field"><label for="km_${t}">${n}</label>
        <select id="km_${t}" ${p?``:`disabled`}>
          <option value="">— not in this survey —</option>
          ${F.fields.map(n=>`<option value="${r(n.xpath)}"${e[t]===n.xpath?` selected`:``}>${r(n.label)} (${r(n.xpath)})</option>`).join(``)}
        </select>
        <p class="field-hint">${i}</p></div>`;return`
      <form class="fill-form" data-mapping>
        <div class="lms-grid3" style="grid-template-columns:repeat(2,minmax(0,1fr))">
          ${t(`school`,`School`,`A school code (NRK-001), a school name, or a choice list of schools.`)}
          ${t(`county`,`County`,`Checked against the school's own county.`)}
          ${t(`officer`,`Field officer`,`The hidden question the portal fills when an officer opens the survey.`)}
          ${t(`date`,`Visit / observation date`,`Otherwise the form's own date, then when Kobo received it.`)}
        </div>
        <label class="q-choice"><input type="checkbox" id="km_schoolRequired" ${e.schoolRequired===!1?``:`checked`} ${p?``:`disabled`}> A missing school is an error</label>
        <label class="q-choice"><input type="checkbox" id="km_officerRequired" ${e.officerRequired===!1?``:`checked`} ${p?``:`disabled`}> A missing officer is an error (surveys opened from the portal always have one)</label>
        ${p?`<div class="lms-actions" style="margin-top:.6rem"><button class="btn btn-primary" type="submit">Save and re-check every submission</button></div>`:``}
      </form>`}function R(){if(!F.unknownSchools.length)return``;let e=e=>`<option value="">Choose the portal school…</option>${j.map(t=>`<option value="${r(t.id)}"${e===t.id?` selected`:``}>${r(t.name)} (${r(t.code)})</option>`).join(``)}`;return`
      <h3 style="margin:1.2rem 0 .3rem">School names it couldn't place</h3>
      <p class="field-hint" style="margin-top:0">Tell the portal which school each one means. It's remembered for every survey, and everything is re-checked.</p>
      ${F.unknownSchools.map((t,n)=>`
        <div class="task-row" style="flex-wrap:wrap">
          <div style="flex:1;min-width:12rem"><b>“${r(t.value)}”</b><span>${t.count} submission${t.count===1?``:`s`}${t.suggestion?` · looks like ${r(t.suggestion.name)}`:``}</span></div>
          ${C?`<select data-alias-school="${n}" style="max-width:16rem">${e(t.suggestion?.id)}</select>
            <div class="roster-actions"><button type="button" data-alias="${n}">Save</button></div>`:``}
        </div>`).join(``)}`}function z(){if(!C||!F.clean)return``;P.clean||(P.clean=new Set(F.autoClean?.length?F.autoClean:[`duplicate`,`outlier`]));let e=b.reduce((e,[t])=>e+(P.clean.has(t)&&F.clean[t]||0),0),t=F.autoClean||[];return`
      <section class="kp-clean" aria-labelledby="kpCleanTitle">
        <h3 id="kpCleanTitle">Clean the data</h3>
        <p class="field-hint">Takes flagged submissions off the dashboards in one go. They stay stored, with who cleaned them, when and why, and a clean-up can be undone. KoboToolbox and Airtable are not changed.</p>
        <div class="kp-clean-kinds">${b.map(([e,t,n])=>`
          <label class="kp-clean-kind${F.clean[e]?` has-some`:``}">
            <input type="checkbox" data-clean-kind="${e}" ${P.clean.has(e)?`checked`:``}>
            <span><b>${r(t)}</b><small>${r(n)}</small></span>
            <em>${F.clean[e]||0}</em>
          </label>`).join(``)}</div>
        <div class="kp-clean-actions">
          <button type="button" class="btn btn-danger" data-clean-run ${e?``:`disabled`}>${e?`Exclude ${e} submission${e===1?``:`s`}`:`Nothing to clean`}</button>
          <label class="q-choice"><input type="checkbox" data-auto-clean ${t.length?`checked`:``}> Clean ${t.length?r(t.map(e=>x[e]).join(` and `)):`the ticked kinds`} automatically after every sync</label>
        </div>
        <p class="field-hint">To keep a flagged submission, accept it below: a clean-up never overrides a person's decision.</p>
        ${F.cleanups?.length?`<h4 class="kp-clean-sub">Recent clean-ups</h4>${F.cleanups.map(e=>`
          <div class="task-row">
            <div style="flex:1;min-width:12rem"><b>${e.count} excluded</b><span>${r(e.note||``)} · ${r(e.by||`—`)} · ${r(w(e.at))}</span></div>
            <div class="roster-actions"><button type="button" data-undo-clean="${r(e.batch)}">Undo</button></div>
          </div>`).join(``)}`:``}
      </section>`}function B(){let e=F.stats;N.innerHTML=`
      <p class="hint" style="margin-top:0"><b>${r(F.form.title)}</b> · last synced ${r(w(F.form.syncedAt))} · checked ${r(w(F.form.processedAt))}
        ${_&&F.fields.length?` · <button type="button" class="intel-link" data-recheck>Re-check now</button>`:``}</p>
      <div class="chart-stats" style="grid-template-columns:repeat(5,1fr)">
        <div><b>${e.received}</b><span>Received</span></div>
        <div><b>${e.counted}</b><span>On the dashboards</span></div>
        <div><b>${e.needsReview}</b><span>Need review</span></div>
        <div><b>${e.duplicate}</b><span>Duplicates</span></div>
        <div><b>${e.rejected}</b><span>Rejected in Kobo</span></div>
      </div>
      <p class="field-hint">${e.withWarnings} with warnings (still counted) · ${e.accepted} accepted and ${e.excluded} excluded by a person${e.removed?` · ${e.removed} deleted in Kobo since`:``}.</p>
      <h3 style="margin:1rem 0 .3rem">Checks</h3>
      <div class="kp-rules">${F.issuesByRule.map(e=>`
        <button type="button" class="kp-rule${e.errors?` has-errors`:e.warnings?` has-warnings`:``}" data-rule="${r(e.rule)}">
          <b>${r(y[e.rule]||e.rule)}</b>
          <span>${e.errors?`${e.errors} failing`:`✓ passing`}${e.warnings?` · ${e.warnings} warning${e.warnings===1?``:`s`}`:``}</span>
        </button>`).join(``)}</div>
      ${z()}
      <details class="kp-section" ${F.mapping?``:`open`}>
        <summary>Which questions hold the school, county, officer and date</summary>
        ${L()}
      </details>
      ${R()}
      ${A?`<h3 style="margin:1.2rem 0 .3rem">Submissions</h3>
      <div class="filter-bar-row" style="margin-bottom:.6rem">
        <div class="field"><label for="kq_view">Show</label>
          <select id="kq_view">${Object.entries(D).map(([e,t])=>`<option value="${e}"${e===P.view?` selected`:``}>${r(t.label)}</option>`).join(``)}</select></div>
        <div class="field"><label for="kq_rule">Check</label>
          <select id="kq_rule"><option value="">Any</option>${Object.entries(y).map(([e,t])=>`<option value="${e}"${e===P.rule?` selected`:``}>${r(t)}</option>`).join(``)}</select></div>
        <div class="field"><label for="kq_sort">Sort</label>
          <select id="kq_sort">${Object.entries(S).map(([e,t])=>`<option value="${e}"${e===P.sort?` selected`:``}>${r(t)}</option>`).join(``)}</select></div>
      </div>
      <div data-queue>${n(3)}</div>`:`<p class="field-hint" style="margin-top:1.2rem">The submissions themselves are read and reviewed by the M&amp;E team.</p>`}`}async function V(){let e=N.querySelector(`[data-queue]`);if(!e||!A)return;e.innerHTML=n(3);let i;try{i=await l({formId:c,...D[P.view].params,rule:P.rule,sort:P.sort,limit:25,offset:P.offset})}catch(n){e.innerHTML=t(a(n),V);return}if(!i.records.length){e.innerHTML=`<div class="empty-state">${P.view===`review`?`Nothing waiting for review. ✓`:`No submissions in this list.`}</div>`;return}e.innerHTML=i.records.map(e=>`
      <div class="kp-record" data-rec="${r(e.id)}">
        <div class="kp-record-head">
          <div><b>#${e.koboId}</b> ${T(e)} ${e.counted?`<span class="pill ok">Counted</span>`:``}
            <span class="hint-inline">${r(w(e.submittedAt))}${e.observedOn?` · visit ${r(e.observedOn)}`:``}</span></div>
          <div class="roster-actions">
            <button type="button" data-view>View</button>
            ${C&&e.status!==`removed`?`
              ${e.review!==`accepted`&&!e.counted?`<button type="button" data-decide="accepted">Accept</button>`:``}
              ${e.review===`excluded`?``:`<button type="button" class="danger" data-decide="excluded">Exclude</button>`}
              ${e.review?`<button type="button" data-clear>Clear decision</button>`:``}`:``}
          </div>
        </div>
        <div class="hint-inline">${e.school?r(e.school):e.schoolValue?`School given: “${r(e.schoolValue)}”`:`No school`}${e.county?` · ${r(e.county)}`:``}${e.officer?` · ${r(e.officer)}`:``}</div>
        ${E(e.issues)}
        ${e.review?`<p class="field-hint" style="margin:.2rem 0 0">${e.review===`accepted`?`Accepted`:`Excluded`}: ${r(e.reviewNote||``)}</p>`:``}
        <div data-decision hidden></div>
      </div>`).join(``)+(i.total>25?`
        <div class="lms-actions" style="justify-content:space-between;margin-top:.5rem;font-size:.82rem">
          <span>${P.offset+1}–${Math.min(i.total,P.offset+25)} of ${i.total}</span>
          <span><button type="button" class="btn btn-outline q-small" data-page="-25" ${P.offset?``:`disabled`}>← Previous</button>
          <button type="button" class="btn btn-outline q-small" data-page="25" ${P.offset+25<i.total?``:`disabled`}>Next →</button></span>
        </div>`:``)}function H(e){F=e,M(),B(),V()}N.addEventListener(`change`,async t=>{t.target.id===`kq_view`&&(P.view=t.target.value,P.offset=0,V()),t.target.id===`kq_rule`&&(P.rule=t.target.value,P.offset=0,V()),t.target.id===`kq_sort`&&(P.sort=t.target.value,P.offset=0,V());let n=t.target.closest(`[data-clean-kind]`);if(n){n.checked?P.clean.add(n.dataset.cleanKind):P.clean.delete(n.dataset.cleanKind);let e=b.reduce((e,[t])=>e+(P.clean.has(t)&&F.clean[t]||0),0),t=N.querySelector(`[data-clean-run]`);t.disabled=!e,t.textContent=e?`Exclude ${e} submission${e===1?``:`s`}`:`Nothing to clean`;return}let r=t.target.closest(`[data-auto-clean]`);if(r){let t=r.checked?b.map(([e])=>e).filter(e=>P.clean.has(e)):[];if(r.checked&&!t.length){r.checked=!1,e(`Tick what to clean first`,`Duplicates, outliers or other failing checks.`,`error`);return}r.disabled=!0;try{let n=await o(c,t);e(t.length?`Cleaning after every sync`:`Automatic cleaning off`,t.length?`Each sync now excludes new ${t.map(e=>x[e]).join(` and `)}${n.cleaned?.excluded?`; ${n.cleaned.excluded} excluded now`:``}.`:`Flagged submissions wait for a person again.`,`success`),H(n.pipeline)}catch(t){r.checked=!r.checked,r.disabled=!1,e(`Couldn't change that`,a(t),`error`)}}}),N.addEventListener(`click`,async t=>{let n=t.target.closest(`[data-clean-run]`);if(n){let t=b.map(([e])=>e).filter(e=>P.clean.has(e)),r=t.reduce((e,t)=>e+(F.clean[t]||0),0);if(!await i({title:`Exclude ${r} submission${r===1?``:`s`}?`,body:`${t.map(e=>x[e]).join(`, `).replace(/^./,e=>e.toUpperCase())} leave the dashboards. They stay stored, and you can undo this clean-up under Recent clean-ups.`,confirmLabel:`Exclude`,danger:!0}))return;n.disabled=!0,n.textContent=`Cleaning…`;try{let n=await h(c,t);e(`Cleaned`,`${n.excluded} submission${n.excluded===1?``:`s`} excluded from the dashboards.`,`success`),H(n.pipeline)}catch(t){n.disabled=!1,n.textContent=`Exclude ${r} submission${r===1?``:`s`}`,e(`Couldn't clean the data`,a(t),`error`)}return}let r=t.target.closest(`[data-undo-clean]`);if(r){r.disabled=!0;try{let t=await d(c,r.dataset.undoClean);e(`Clean-up undone`,`${t.restored} submission${t.restored===1?``:`s`} back in the review queue.`,`success`),H(t.pipeline)}catch(t){r.disabled=!1,e(`Couldn't undo it`,a(t),`error`)}return}let o=t.target.closest(`[data-recheck]`);if(o){o.disabled=!0,o.textContent=`Re-checking…`;try{F=await m(c),e(`Re-checked`,`${F.stats.counted} of ${F.stats.received} submissions count.`,`success`),M(),B(),V()}catch(t){e(`Couldn't re-check`,a(t),`error`),o.disabled=!1,o.textContent=`Re-check now`}return}let s=t.target.closest(`[data-rule]`);if(s&&A){P.rule=s.dataset.rule,P.view=`all`,P.offset=0,N.querySelector(`#kq_rule`).value=P.rule,N.querySelector(`#kq_view`).value=`all`,V(),N.querySelector(`[data-queue]`).scrollIntoView({behavior:`smooth`,block:`start`});return}let l=t.target.closest(`[data-page]`);if(l){P.offset=Math.max(0,P.offset+Number(l.dataset.page)),V();return}let f=t.target.closest(`[data-alias]`);if(f){let t=F.unknownSchools[Number(f.dataset.alias)],n=N.querySelector(`[data-alias-school="${f.dataset.alias}"]`).value;if(!n){e(`Choose the school first`,``,`error`);return}f.disabled=!0;try{await u(t.value,n),e(`Saved`,`“${t.value}” now means that school, in every survey.`,`success`),M(),I()}catch(t){f.disabled=!1,e(`Couldn't save it`,a(t),`error`)}return}let g=t.target.closest(`[data-rec]`);if(!g)return;let y=g.dataset.rec;if(t.target.closest(`[data-view]`)){k(y,()=>O(c,{canManage:p,canRecheck:_,canReview:C,canRead:A,schools:j,onChange:M}));return}if(t.target.closest(`[data-clear]`)){try{await v(y,`clear`),M(),I()}catch(t){e(`Couldn't update the submission`,a(t),`error`)}return}let S=t.target.closest(`[data-decide]`);if(S){let e=g.querySelector(`[data-decision]`),t=S.dataset.decide===`accepted`;e.hidden=!1,e.innerHTML=`
        <form class="kp-decide" data-decide-form="${S.dataset.decide}">
          <input type="text" maxlength="1000" required placeholder="${t?`Why it should count anyway (e.g. checked with the school)`:`Why it should be left out (e.g. a training entry)`}">
          <button class="btn ${t?`btn-primary`:`btn-danger`} q-small" type="submit">${t?`Accept`:`Exclude`}</button>
          <button class="btn btn-ghost q-small" type="button" data-cancel-decision>Cancel</button>
        </form>`,e.querySelector(`input`).focus();return}t.target.closest(`[data-cancel-decision]`)&&(g.querySelector(`[data-decision]`).hidden=!0)}),N.addEventListener(`submit`,async t=>{let n=t.target.closest(`[data-decide-form]`);if(n){t.preventDefault();let r=n.closest(`[data-rec]`).dataset.rec,i=n.querySelector(`input`).value.trim();try{await v(r,n.dataset.decideForm,i),e(n.dataset.decideForm===`accepted`?`Accepted — it now counts`:`Excluded from the dashboards`,``,`success`),M(),I()}catch(t){e(`Couldn't save that`,a(t),`error`)}return}if(t.target.matches(`[data-mapping]`)){t.preventDefault();let n=e=>N.querySelector(`#km_${e}`).value||null,r=t.target.querySelector(`[type=submit]`);r.disabled=!0,r.textContent=`Re-checking…`;try{F=await g(c,{school:n(`school`),county:n(`county`),officer:n(`officer`),date:n(`date`),schoolRequired:N.querySelector(`#km_schoolRequired`).checked,officerRequired:N.querySelector(`#km_officerRequired`).checked}),e(`Saved`,`Every submission was re-checked: ${F.stats.counted} of ${F.stats.received} now count.`,`success`),M(),B(),V()}catch(t){r.disabled=!1,r.textContent=`Save and re-check every submission`,e(`Couldn't save the mapping`,a(t),`error`)}}}),I()}async function k(e,i){let o=f({title:`Submission`,html:n(5)}),s;try{s=await c(e)}catch(n){o.innerHTML=t(a(n),()=>k(e,i));return}let l=s.record;o.innerHTML=`
    ${i?`<button type="button" class="intel-link" data-back style="margin-bottom:.6rem">← Back to the pipeline</button>`:``}
    <p class="hint" style="margin-top:0"><b>${r(l.survey)}</b> · #${l.koboId} · received ${r(w(l.submittedAt))}${l.observedOn?` · visit ${r(l.observedOn)}`:``}</p>
    <p>${T(l)} ${l.counted?`<span class="pill ok">Counted on the dashboards</span>`:`<span class="pill">Not counted</span>`}
      ${l.duplicateOf?`<span class="hint-inline">copy of #${l.duplicateOf}</span>`:``}</p>
    <p class="hint-inline">${l.school?r(l.school):l.schoolValue?`School given: “${r(l.schoolValue)}” (not matched)`:`No school`}${l.county?` · ${r(l.county)}`:``}${l.officer?` · ${r(l.officer)}`:``}</p>
    ${l.review?`<p class="field-hint">${l.review===`accepted`?`Accepted`:`Excluded`} by ${r(l.reviewedBy||`—`)} on ${r(w(l.reviewedAt))}: ${r(l.reviewNote||``)}</p>`:``}
    ${s.issues.length?`<h3 style="margin:1rem 0 .3rem">Checks that flagged it</h3>${E(s.issues)}`:`<p class="field-hint">Passed every check.</p>`}
    <h3 style="margin:1rem 0 .3rem">Answers</h3>
    <div class="lms-table-wrap"><table class="lms-table intel-table">
      <thead><tr><th class="lms-name">Question</th><th class="lms-name">Answer</th></tr></thead>
      <tbody>${s.answers.map(e=>`<tr${s.issues.some(t=>t.field===e.xpath)?` class="kp-flagged"`:``}><td class="lms-name">${r(e.label)}<br><small class="hint-inline">${r(e.xpath)}</small></td><td class="lms-name">${r(e.value)}</td></tr>`).join(``)}</tbody>
    </table></div>`,o.querySelector(`[data-back]`)?.addEventListener(`click`,i)}function A(e,t){let n=e.webhook||{};return`
    <div class="kp-push">
      <b>Live push from KoboToolbox</b>
      <p class="field-hint" style="margin:.2rem 0 .5rem">${n.configured?`On since ${r(w(n.setAt))}.`:`Off — submissions arrive on “Sync now”.`}</p>
      ${t?`<div class="lms-actions">
        <button type="button" class="btn btn-outline q-small" data-hook-create>${n.configured?`Create a new password`:`Set up the push`}</button>
        ${n.configured?`<button type="button" class="btn btn-ghost q-small danger" data-hook-off>Turn off</button>`:``}
      </div>`:``}
      <div data-hook-secret></div>
    </div>`}function j(t,n){t.addEventListener(`click`,async o=>{if(o.target.closest(`[data-hook-create]`)){if(!await i({title:`Create the push password?`,body:`It's shown once. Any password made before stops working, so update KoboToolbox straight after.`,confirmLabel:`Create`}))return;try{let e=await _();await n(),t.querySelector(`[data-hook-secret]`).innerHTML=`
          <div class="kp-secret">
            <p><b>In KoboToolbox</b>, open each survey → <b>Settings</b> → <b>REST Services</b> → <b>Register a new service</b>:</p>
            <dl>
              <dt>Endpoint URL</dt><dd><code>${r(e.url)}</code></dd>
              <dt>Type</dt><dd>JSON</dd>
              <dt>Security</dt><dd>Basic Authorization</dd>
              <dt>Username</dt><dd><code>${r(e.username)}</code></dd>
              <dt>Password</dt><dd><code>${r(e.password)}</code> <button type="button" class="intel-link" data-copy="${r(e.password)}">Copy</button></dd>
            </dl>
            <p class="field-hint">Copy the password now — it isn't shown again. Only surveys attached here are accepted; anything else is ignored.</p>
          </div>`}catch(t){e(`Couldn't create it`,a(t),`error`)}return}let s=o.target.closest(`[data-copy]`);if(s){try{await navigator.clipboard.writeText(s.dataset.copy),e(`Copied`,``,`success`)}catch{e(`Couldn't copy`,`Select it and copy by hand.`,`error`)}return}if(o.target.closest(`[data-hook-off]`)){if(!await i({title:`Turn off the push?`,body:`KoboToolbox's calls will be refused. Remove the REST Service in KoboToolbox too. Sync keeps working.`,confirmLabel:`Turn off`,danger:!0}))return;try{await p(),e(`Push turned off`,`Sync still brings in new submissions.`,`success`),await n()}catch(t){e(`Couldn't do that`,a(t),`error`)}}})}export{O as openKoboPipeline,k as openKoboRecord,A as webhookBoxHtml,j as wireWebhookBox};