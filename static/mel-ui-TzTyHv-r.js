import{S as e,c as t,g as n,l as r,o as i,p as a}from"./preload-helper-Djd1rLrN.js";import{C as o,Gt as s,Jn as c,Pn as l,Wt as u,Yn as d,ar as f,cr as p,nr as m,on as h,s as g,tr as _,w as v}from"./store-Cbo6tg3s.js";import{n as y,r as b,t as x}from"./mel-format-Bp9dAz1F.js";var S={reach:`Reach`,learning:`Learning`,teacher_development:`Teacher development`,field_operations:`Field operations`,digital_resources:`Learner resources`},C={verified:`Verified`,recorded:`Recorded`,live:`Live`,none:`—`,rejected:`Rejected`},w=e=>e?new Date(e).toLocaleDateString(void 0,{day:`numeric`,month:`short`,year:`numeric`}):`—`;function T(e){let t=e.valueSource;return`<span class="pill ${t===`verified`?`ok`:t===`recorded`?`warm`:``}" title="${t===`live`?`Worked out now from the data — not yet recorded`:``}">${r(C[t]||t)}</span>`}function E(e){if(!e.outcomes.length)return`<div class="empty-state">This programme has no outcomes or indicators yet — add them on the Framework page.</div>`;let t=e.summary;return`
    <div class="mel-summary">
      <span class="pill ok">${t.met} met</span><span class="pill warm">${t.close} close</span>
      <span class="pill danger">${t.not_met} not met</span><span class="pill">${t.no_data} without data</span>
      <span class="hint-inline">${r(e.period.label)} · ${r(e.scope.label)}</span>
    </div>
    ${e.outcomes.map(t=>`
      <div class="mel-outcome">
        <h3>${t.code?`<span class="code-chip">${r(t.code)}</span> `:``}${r(t.title)}</h3>
        ${t.indicators.length?`<div class="lms-table-wrap"><table class="lms-table intel-table mel-table">
          <thead><tr><th class="lms-name">Indicator</th><th>Baseline</th><th>Target</th><th>Actual</th><th class="lms-name">Achievement</th><th class="lms-name">Data</th><th>Evidence</th></tr></thead>
          <tbody>${t.indicators.map(t=>`
            <tr data-mel-ind="${r(t.id)}">
              <td class="lms-name"><button type="button" class="intel-link">${t.code?`${r(t.code)} `:``}${r(t.name)}</button>
                ${t.evidenceHint?`<br><small class="hint-inline">Evidence: ${r(t.evidenceHint)}</small>`:``}</td>
              <td>${y(t.baselineValue,t.unit)}</td>
              <td>${t.target?`${y(t.target.value,t.unit)}${t.target.from===`programme`&&e.scope.type!==`programme`?`<sup title='The programme-wide target'>*</sup>`:``}`:`—`}</td>
              <td class="lms-strong">${y(t.value,t.unit)}</td>
              <td class="lms-name">${b(t.achievement)}</td>
              <td class="lms-name">${T(t)}</td>
              <td>${t.recorded?t.recorded.evidence.length:`—`}</td>
            </tr>`).join(``)}</tbody>
        </table></div>`:`<p class="field-hint">No indicators yet.</p>`}
      </div>`).join(``)}
    <p class="field-hint"><b>Met</b>: 100%+ of target · <b>close</b>: 80%+. <b>Live</b>: worked out now · <b>recorded</b>: saved with evidence · <b>verified</b>: checked by a second person. ${e.scope.type===`programme`?``:`* the programme-wide target, where there's none for this county or school.`}</p>`}function D(i,o,{can:c,onChange:l=()=>{}}){let u=p({title:i.name,html:``}),d=i.recorded,v={period:o.period.id,scopeType:o.scope.type,scopeId:o.scope.id},S=i.unit,T=i.source===`kobo`?`Validated Kobo submissions — ${i.sourceConfig.questionLabel?`“${i.sourceConfig.questionLabel}”`:`count`}${i.sourceConfig.choices?` = ${i.sourceConfig.choices.join(` / `)}`:``}`:i.source===`portal`?`A portal measure`:`Entered by hand`;u.innerHTML=`
    <p class="hint" style="margin-top:0">${r(o.programme.name)} · ${r(o.period.label)} · ${r(o.scope.label)}</p>
    ${i.definition?`<p>${r(i.definition)}</p>`:``}
    <div class="chart-stats" style="grid-template-columns:repeat(4,1fr)">
      <div><b>${y(i.baselineValue,S)}</b><span>Baseline${i.baselinePeriod?` (${r(i.baselinePeriod)})`:``}</span></div>
      <div><b>${i.target?y(i.target.value,S):`—`}</b><span>Target${i.target?.from===`programme`&&o.scope.type!==`programme`?` (programme)`:``}</span></div>
      <div><b>${y(i.value,S)}</b><span>Actual · ${r(C[i.valueSource]||``)}</span></div>
      <div><b>${i.achievement.percent==null?`—`:`${Math.round(i.achievement.percent)}%`}</b><span>${x[i.achievement.status].label}</span></div>
    </div>
    <dl class="dq-facts">
      <dt>Source</dt><dd>${r(T)}</dd>
      ${i.live?`<dt>Live now</dt><dd>${y(i.live.value,S)}${i.live.denominator==null?``:` (${i.live.numerator} of ${i.live.denominator})`} — ${r(i.live.method)}</dd>`:``}
      ${d?`<dt>Recorded</dt><dd>${y(d.value,S)}${d.denominator==null?``:` (${d.numerator} of ${d.denominator})`} by ${r(d.recordedBy||`—`)} on ${r(w(d.recordedAt))} — ${r(d.method)}${d.note?`. ${r(d.note)}`:``}</dd>
        <dt>Verification</dt><dd>${d.status===`verified`?`Verified by ${r(d.verifiedBy||`—`)} on ${r(w(d.verifiedAt))}`:d.status===`rejected`?`Rejected by ${r(d.verifiedBy||`—`)}`:`Not verified yet`}${d.verificationNote?` — ${r(d.verificationNote)}`:``}</dd>`:``}
      ${i.evidenceHint?`<dt>Evidence expected</dt><dd>${r(i.evidenceHint)}</dd>`:``}
    </dl>
    ${d?`<h3 style="margin:1rem 0 .3rem">Evidence</h3>${d.evidence.length?`<ul class="mel-evidence">${d.evidence.map(e=>`<li>${O(e)}</li>`).join(``)}</ul>`:`<p class="field-hint">None yet.</p>`}
      <button type="button" class="intel-link" data-versions>All versions and files →</button>`:``}
    ${c.record?`
      <form class="dq-fix" data-record>
        <b>${d?`Record again`:`Record the actual`}</b>
        <span class="hint-inline">${i.source===`manual`?`Enter the value — then add the evidence for it.`:`Saves the value as it is now, with how it was worked out and the data behind it. Later changes to the data won't change it.`}</span>
        ${i.source===`manual`?`<div class="lms-grid3">
          <label class="field" style="margin:0"><span>Value</span><input name="value" type="number" step="any" required></label>
          <label class="field" style="margin:0"><span>Numerator <small>(optional)</small></span><input name="numerator" type="number" step="any"></label>
          <label class="field" style="margin:0"><span>Denominator <small>(optional)</small></span><input name="denominator" type="number" step="any"></label></div>`:``}
        <input type="text" name="note" maxlength="2000" placeholder="Note (optional)">
        <button class="btn btn-primary q-small" type="submit" ${i.source!==`manual`&&i.live?.value==null?`disabled title='No data yet'`:``}>${i.source===`manual`?`Record`:`Record ${y(i.live?.value,S)}`}</button>
      </form>`:``}
    ${c.verify&&d?.status===`recorded`&&d.recordedById===c.userId?`<p class="field-hint">You recorded this value, so someone else verifies it.</p>`:``}
    ${c.verify&&d?.status===`recorded`&&d.recordedById!==c.userId?`
      <form class="dq-fix" data-verify>
        <b>Verify</b><span class="hint-inline">Confirm the recorded value against its evidence — or reject it, saying why. You can't verify your own.</span>
        <input type="text" name="note" maxlength="2000" placeholder="What you checked">
        <div class="lms-actions"><button class="btn btn-primary q-small" type="submit" value="verified">Verify</button><button class="btn btn-ghost q-small" type="submit" value="rejected">Reject</button></div>
      </form>`:``}
    ${c.record&&d?`
      <form class="dq-fix" data-evidence>
        <b>Add evidence</b>
        <select name="kind"><option value="link">A link (a shared folder, a document)</option><option value="file">A file</option><option value="note">A note</option></select>
        <input type="text" name="title" maxlength="300" placeholder="Title (e.g. Teacher observation forms, Term 2)" required>
        <input type="url" name="url" placeholder="https://…" data-for="link">
        <input type="file" name="file" data-for="file" hidden>
        <textarea name="text" rows="2" maxlength="4000" placeholder="The note" data-for="note" hidden></textarea>
        <button class="btn btn-outline q-small" type="submit">Add</button>
      </form>`:``}
    <h3 style="margin:1rem 0 .3rem">By county and school</h3>
    <div data-breakdown><button type="button" class="btn btn-outline q-small" data-load-breakdown>Show the breakdown</button></div>`,u.addEventListener(`change`,e=>{if(e.target.name!==`kind`)return;let t=e.target.closest(`form`);for(let n of t.querySelectorAll(`[data-for]`))n.hidden=n.dataset.for!==e.target.value}),u.addEventListener(`click`,async e=>{if(e.target.closest(`[data-versions]`)){k(d.id,S);return}if(!e.target.closest(`[data-load-breakdown]`))return;let c=u.querySelector(`[data-breakdown]`);c.innerHTML=n(4,{avatar:!1});try{c.innerHTML=`<div class="lms-table-wrap"><table class="lms-table intel-table">
        <thead><tr><th class="lms-name">Where</th><th>Target</th><th>Actual</th><th class="lms-name">Achievement</th><th class="lms-name">Data</th></tr></thead>
        <tbody>${(await s(i.id,o.period.id)).rows.filter(e=>e.value!=null||e.target).map(e=>`
          <tr class="mel-scope-${e.scopeType}"><td class="lms-name">${r(e.label)}</td><td>${e.target?y(e.target.value,S):`—`}</td>
            <td class="lms-strong">${y(e.value,S)}${e.live?.denominator!=null&&!e.recorded?` <small class="hint-inline">(${e.live.numerator}/${e.live.denominator})</small>`:``}</td>
            <td class="lms-name">${b(e.achievement)}</td><td class="lms-name">${e.recorded?r(C[e.recorded.status]||e.recorded.status):e.live?.value==null?`—`:`Live`}</td></tr>`).join(``)}</tbody>
      </table></div><p class="field-hint">Counties and schools with no data and no target are left out.</p>`}catch(e){c.innerHTML=t(a(e))}}),u.addEventListener(`submit`,async t=>{t.preventDefault();let n=t.target,r=e=>n.querySelector(`[name="${e}"]`)?.value?.trim()??``,s=n.querySelectorAll(`button`);s.forEach(e=>{e.disabled=!0});try{if(n.matches(`[data-record]`)){let t={indicatorId:i.id,...v,note:r(`note`)};i.source===`manual`&&Object.assign(t,{value:r(`value`),numerator:r(`numerator`),denominator:r(`denominator`)});let n=await h(t);e(`Recorded`,`${y(n.value,S)} for ${o.scope.label}, ${o.period.label}.`,`success`)}else if(n.matches(`[data-verify]`))await m(d.id,t.submitter?.value,r(`note`)),e(t.submitter?.value===`verified`?`Verified`:`Rejected`,``,`success`);else if(n.matches(`[data-evidence]`)){let t=r(`kind`);if(t===`file`){let e=n.querySelector(`[name="file"]`).files?.[0];if(!e)throw Error(`Choose the file`);await _(d.id,e,r(`title`))}else await g(d.id,{kind:t,title:r(`title`),url:r(`url`),text:r(`text`)});e(`Evidence added`,``,`success`)}f(),l(i.id)}catch(t){s.forEach(e=>{e.disabled=!1}),e(`Couldn't save it`,a(t),`error`)}})}function O(e){let t={kobo_form:`Kobo survey`,portal_data:`Portal data`,file:`File`,link:`Link`,note:`Note`}[e.kind]||e.kind,n=e.kind===`kobo_form`?` — ${e.recordCount??0} validated submission${e.recordCount===1?``:`s`}${e.details?.question?`, “${r(e.details.question)}”`:``}`:e.kind===`portal_data`&&e.details?.denominator!=null?` — ${e.details.numerator} of ${e.details.denominator}`:``,i=e.kind===`link`&&e.url?`<a href="${r(e.url)}" target="_blank" rel="noopener">${r(e.title)}</a>`:e.file?.downloadUrl||e.file?.viewUrl?`<a href="${r(e.file.downloadUrl||e.file.viewUrl)}" target="_blank" rel="noopener">${r(e.title)}</a>`:r(e.title);return`<span class="code-chip">${r(t)}</span> ${i}${n}${e.details?.text?`<br><small>${r(e.details.text)}</small>`:``}`}async function k(e,i){let o=p({title:`Recorded versions`,html:n(4)});try{let{versions:t}=await u(e);o.innerHTML=`<ol class="dq-history">${t.map(e=>`
      <li><b>${y(e.value,i)}</b> ${e.current?`<span class="pill ok">Current</span>`:`<span class="pill">Replaced</span>`} <span class="pill ${e.status===`verified`?`ok`:e.status===`rejected`?`danger`:`warm`}">${r(C[e.status]||e.status)}</span>
        <div class="hint-inline">Recorded ${r(w(e.recordedAt))} by ${r(e.recordedBy||`—`)}${e.verifiedAt?` · ${e.status} ${r(w(e.verifiedAt))} by ${r(e.verifiedBy||`—`)}`:``}</div>
        <div class="hint-inline">${r(e.method)}${e.denominator==null?``:` (${e.numerator} of ${e.denominator})`}${e.note?` · ${r(e.note)}`:``}${e.verificationNote?` · ${r(e.verificationNote)}`:``}</div>
        ${e.evidence.length?`<ul class="mel-evidence">${e.evidence.map(e=>`<li>${O(e)}</li>`).join(``)}</ul>`:``}
      </li>`).join(``)}</ol>`}catch(e){o.innerHTML=t(a(e))}}function A(e,t){let n=e.programme;return`
    <div class="mel-prog-head">
      <div><h3 style="margin:0">${n.code?`${r(n.code)} · `:``}${r(n.name)}</h3>
        <p class="hint" style="margin:.2rem 0">${r(n.description||``)}${n.startDate?` · ${r(n.startDate)} – ${r(n.endDate||``)}`:``} · ${r(n.status)}</p></div>
      ${t?`<button type="button" class="btn btn-outline q-small" data-add-outcome>+ Add an outcome</button>`:``}
    </div>
    ${e.outcomes.length?e.outcomes.map(n=>`
      <div class="mel-outcome" data-outcome="${r(n.id)}">
        <div class="mel-outcome-head">
          <h3>${n.code?`<span class="code-chip">${r(n.code)}</span> `:``}${r(n.title)}</h3>
          ${t?`<span class="roster-actions"><button type="button" data-edit-outcome>Edit</button><button type="button" data-add-indicator>+ Indicator</button><button type="button" class="danger" data-archive-outcome>Archive</button></span>`:``}
        </div>
        ${n.description?`<p class="field-hint" style="margin-top:0">${r(n.description)}</p>`:``}
        ${n.indicators.length?n.indicators.map(n=>{let i=e.targets.filter(e=>e.indicatorId===n.id);return`
          <div class="mel-ind" data-indicator="${r(n.id)}">
            <div><b>${n.code?`${r(n.code)} `:``}${r(n.name)}</b>
              <div class="hint-inline">${r(n.unit)} · ${n.direction===`decrease`?`lower is better`:`higher is better`} · ${r(N(n,e))}${n.baselineValue==null?``:` · baseline ${y(n.baselineValue,n.unit)}${n.baselinePeriod?` (${r(n.baselinePeriod)})`:``}`}${n.evidenceHint?` · evidence: ${r(n.evidenceHint)}`:``}${n.dashboardTheme?` · <span class="pill">on ${r(S[n.dashboardTheme]||n.dashboardTheme)}</span>`:``}</div>
              <div class="hint-inline">Targets: ${i.length?i.map(t=>`${r(j(e,t.period))}${t.scopeType===`programme`?``:` (${r(M(e,t))})`} ${y(t.value,n.unit)}`).join(` · `):`none yet`}</div></div>
            ${t?`<span class="roster-actions"><button type="button" data-edit-indicator>Edit</button><button type="button" data-targets>Targets</button><button type="button" class="danger" data-archive-indicator>Archive</button></span>`:``}
          </div>`}).join(``):`<p class="field-hint">No indicators yet.</p>`}
      </div>`).join(``):`<div class="empty-state">No outcomes yet.${t?` Add the programme's first outcome.`:``}</div>`}`}var j=(e,t)=>e.periods.find(e=>e.id===t)?.label??t,M=(e,t)=>t.scopeType===`county`?t.scopeId:e.scopes.schools.find(e=>e.id===t.scopeId)?.name??t.scopeId;function N(e,t){let n=e.sourceConfig||{};if(e.source===`portal`)return`portal: ${t.sources.portal.find(e=>e.key===n.metric)?.label??n.metric}${n.visitType?` (${n.visitType})`:``}`;if(e.source===`kobo`){let e=t.sources.kobo.find(e=>e.id===n.formId),r={count:`number of submissions`,percent_choice:`% answering ${(n.choices||[]).join(`/`)}`,mean:`average`,percent_at_least:`% at least ${n.threshold}`}[n.measure];return`Kobo: ${e?.title??`survey`} — ${r}${n.questionLabel?` to “${n.questionLabel}”`:``}`}return`entered by hand`}function P(t,n,r){t.addEventListener(`click`,async t=>{let o=n();if(!o)return;let s=t.target.closest(`[data-outcome]`),l=t.target.closest(`[data-indicator]`),u=s?o.outcomes.find(e=>e.id===s.dataset.outcome):null,f=l?u?.indicators.find(e=>e.id===l.dataset.indicator):null;try{if(t.target.closest(`[data-add-outcome]`))return F(o,null,r);if(t.target.closest(`[data-edit-outcome]`))return F(o,u,r);if(t.target.closest(`[data-add-indicator]`))return I(o,u,null,r);if(t.target.closest(`[data-edit-indicator]`))return I(o,u,f,r);if(t.target.closest(`[data-targets]`))return L(o,f,r);if(t.target.closest(`[data-archive-outcome]`)){if(!await i({title:`Archive “${u.title}”?`,body:`It and its indicators leave the results and new reports. Recorded actuals and past reports are kept.`,confirmLabel:`Archive`,danger:!0}))return;await d(u.id,{archived:!0}),r()}if(t.target.closest(`[data-archive-indicator]`)){if(!await i({title:`Archive “${f.name}”?`,body:`It leaves the results and new reports. Its targets, recorded actuals and past reports are kept.`,confirmLabel:`Archive`,danger:!0}))return;await c(f.id,{archived:!0}),r()}}catch(t){e(`Couldn't archive it`,a(t),`error`)}})}function F(t,n,i){p({title:n?`Edit outcome`:`New outcome`,html:`<form class="fill-form" data-f>
      <div class="lms-grid3" style="grid-template-columns:8rem 1fr"><div class="field"><label>Code</label><input name="code" maxlength="20" value="${r(n?.code||``)}" placeholder="1"></div>
        <div class="field"><label>Outcome</label><input name="title" maxlength="300" required value="${r(n?.title||``)}" placeholder="Teachers use ICT effectively in teaching"></div></div>
      <div class="field"><label>Description <span class="hint-inline">— optional</span></label><textarea name="description" rows="3" maxlength="4000">${r(n?.description||``)}</textarea></div>
      <button class="btn btn-primary" type="submit">Save</button></form>`}).querySelector(`[data-f]`).addEventListener(`submit`,async r=>{r.preventDefault();let o=new FormData(r.target),s={code:o.get(`code`),title:o.get(`title`),description:o.get(`description`)};try{n?await d(n.id,s):await v({programmeId:t.programme.id,...s}),f(),i()}catch(t){e(`Couldn't save it`,a(t),`error`)}})}function I(t,n,i,s){let l=i?.sourceConfig||{},u=i?.source||`kobo`,d=p({title:i?`Edit indicator`:`New indicator — ${n.title}`,html:`<form class="fill-form" data-f>
      <div class="lms-grid3" style="grid-template-columns:8rem 1fr"><div class="field"><label>Code</label><input name="code" maxlength="20" value="${r(i?.code||``)}" placeholder="1.1"></div>
        <div class="field"><label>Indicator</label><input name="name" maxlength="300" required value="${r(i?.name||``)}" placeholder="% of teachers integrating ICT"></div></div>
      <div class="field"><label>Definition <span class="hint-inline">— how it's counted, in words</span></label><textarea name="definition" rows="2" maxlength="4000">${r(i?.definition||``)}</textarea></div>
      <div class="lms-grid3">
        <div class="field"><label>Unit</label><select name="unit">${[`percent`,`count`,`number`].map(e=>`<option${(i?.unit||`percent`)===e?` selected`:``}>${e}</option>`).join(``)}</select></div>
        <div class="field"><label>Better when it goes</label><select name="direction"><option value="increase"${i?.direction===`decrease`?``:` selected`}>up</option><option value="decrease"${i?.direction===`decrease`?` selected`:``}>down</option></select></div>
        <div class="field"><label>Evidence expected</label><input name="evidenceHint" maxlength="300" value="${r(i?.evidenceHint||``)}" placeholder="Teacher observation form"></div>
      </div>
      <div class="lms-grid3" style="grid-template-columns:1fr 1fr">
        <div class="field"><label>Baseline</label><input name="baselineValue" type="number" step="any" value="${i?.baselineValue??``}"></div>
        <div class="field"><label>Baseline period</label><input name="baselinePeriod" maxlength="40" value="${r(i?.baselinePeriod||``)}" placeholder="2026 Term 1"></div>
      </div>
      <div class="field"><label>Also show on <span class="hint-inline">— an impact dashboard, as well as M&amp;E</span></label><select name="dashboardTheme">
        <option value="">Only on M&amp;E</option>${Object.entries(S).map(([e,t])=>`<option value="${e}"${i?.dashboardTheme===e?` selected`:``}>${r(t)}</option>`).join(``)}</select></div>
      <fieldset class="mel-source"><legend>Where the actuals come from</legend>
        <label class="q-choice"><input type="radio" name="source" value="kobo"${u===`kobo`?` checked`:``}> Validated Kobo survey data</label>
        <label class="q-choice"><input type="radio" name="source" value="portal"${u===`portal`?` checked`:``}> A measure the portal already tracks</label>
        <label class="q-choice"><input type="radio" name="source" value="manual"${u===`manual`?` checked`:``}> Entered by hand (with evidence)</label>
        <div data-src="kobo">
          <div class="field"><label>Survey</label><select name="formId"><option value="">Choose…</option>${t.sources.kobo.map(e=>`<option value="${r(e.id)}"${l.formId===e.id?` selected`:``}>${r(e.title)}${e.synced?``:` (not synced yet)`}</option>`).join(``)}</select></div>
          <div class="field"><label>Measure</label><select name="measure">
            <option value="percent_choice"${l.measure===`percent_choice`||!l.measure?` selected`:``}>% of submissions giving an answer</option>
            <option value="count"${l.measure===`count`?` selected`:``}>Number of submissions</option>
            <option value="mean"${l.measure===`mean`?` selected`:``}>Average of a number</option>
            <option value="percent_at_least"${l.measure===`percent_at_least`?` selected`:``}>% at or above a threshold</option></select></div>
          <div class="field" data-need="question"><label>Question</label><select name="question"></select></div>
          <div class="field" data-need="choices"><label>Answers that count</label><div data-choices class="mel-choices"></div></div>
          <div class="field" data-need="threshold"><label>Threshold</label><input name="threshold" type="number" step="any" value="${l.threshold??``}"></div>
        </div>
        <div data-src="portal">
          <div class="field"><label>Measure</label><select name="metric">${t.sources.portal.map(e=>`<option value="${r(e.key)}"${l.metric===e.key?` selected`:``}>${r(e.label)}</option>`).join(``)}</select></div>
          <div class="field" data-need="visitType"><label>Visit type <span class="hint-inline">— optional</span></label><select name="visitType"><option value="">Any</option>${t.sources.visitTypes.map(e=>`<option${l.visitType===e?` selected`:``}>${r(e)}</option>`).join(``)}</select></div>
        </div>
      </fieldset>
      <button class="btn btn-primary" type="submit">Save</button></form>`}).querySelector(`[data-f]`),m=e=>d.querySelector(`[name="${e}"]${e===`source`?`:checked`:``}`)?.value??``;function h(){let e=m(`source`);for(let t of d.querySelectorAll(`[data-src]`))t.hidden=t.dataset.src!==e;let n=t.sources.kobo.find(e=>e.id===m(`formId`)),i=m(`measure`),a=d.querySelector(`[name="question"]`).value||l.question||``,o=(n?.fields||[]).filter(e=>i===`percent_choice`?e.choices.length:[`integer`,`decimal`,`range`].includes(e.type)||i===`count`);d.querySelector(`[name="question"]`).innerHTML=o.length?o.map(e=>`<option value="${r(e.xpath)}"${e.xpath===a?` selected`:``}>${r(e.label)}</option>`).join(``):`<option value="">${n?`No suitable question — sync the survey on Kobo Surveys`:`Choose the survey first`}</option>`;let s=o.find(e=>e.xpath===d.querySelector(`[name="question"]`).value),c=new Set(l.choices||[]);d.querySelector(`[data-choices]`).innerHTML=(s?.choices||[]).map(e=>`<label class="q-choice"><input type="checkbox" value="${r(e.name)}"${c.has(e.name)?` checked`:``}> ${r(e.label)}</label>`).join(``),d.querySelector(`[data-need="question"]`).hidden=i===`count`,d.querySelector(`[data-need="choices"]`).hidden=i!==`percent_choice`,d.querySelector(`[data-need="threshold"]`).hidden=i!==`percent_at_least`,d.querySelector(`[data-need="visitType"]`).hidden=![`schools_visited`,`field_visits`].includes(m(`metric`))}d.addEventListener(`change`,e=>{e.target.closest(`[data-choices]`)||h()}),h(),d.addEventListener(`submit`,async t=>{t.preventDefault();let r=m(`source`),l=r===`kobo`?{formId:m(`formId`),measure:m(`measure`),question:m(`question`),threshold:m(`threshold`),choices:[...d.querySelectorAll(`[data-choices] input:checked`)].map(e=>e.value)}:r===`portal`?{metric:m(`metric`),visitType:m(`visitType`)||void 0}:{},u={code:m(`code`),name:m(`name`),definition:m(`definition`),unit:m(`unit`),direction:m(`direction`),evidenceHint:m(`evidenceHint`),baselineValue:m(`baselineValue`),baselinePeriod:m(`baselinePeriod`),source:r,sourceConfig:l,dashboardTheme:m(`dashboardTheme`)};try{i?await c(i.id,u):await o({outcomeId:n.id,...u}),f(),s()}catch(t){e(`Couldn't save it`,a(t),`error`)}})}function L(t,n,i){let o=t.targets.filter(e=>e.indicatorId===n.id),s=t.periods.find(e=>e.current)?.id??t.periods[0]?.id??``,c=p({title:`Targets — ${n.name}`,html:`
      ${o.length?`<div class="lms-table-wrap"><table class="lms-table intel-table"><thead><tr><th class="lms-name">Period</th><th class="lms-name">For</th><th>Target</th><th></th></tr></thead>
        <tbody>${o.map(e=>`<tr><td class="lms-name">${r(j(t,e.period))}</td><td class="lms-name">${e.scopeType===`programme`?`Whole programme`:r(M(t,e))}</td>
          <td class="lms-strong">${y(e.value,n.unit)}</td><td><button type="button" class="intel-link" data-clear='${r(JSON.stringify({period:e.period,scopeType:e.scopeType,scopeId:e.scopeId}))}'>Clear</button></td></tr>`).join(``)}</tbody></table></div>`:`<p class="field-hint">No targets yet.</p>`}
      <form class="fill-form dq-fix" data-f style="margin-top:.8rem">
        <b>Set a target</b>
        <div class="lms-grid3">
          <div class="field" style="margin:0"><label>Period</label><select name="period">${t.periods.map(e=>`<option value="${r(e.id)}"${e.id===s?` selected`:``}>${r(e.label)}</option>`).join(``)}</select></div>
          <div class="field" style="margin:0"><label>For</label><select name="scope"><option value="programme|">Whole programme</option>
            <optgroup label="County">${t.scopes.counties.map(e=>`<option value="county|${r(e)}">${r(e)}</option>`).join(``)}</optgroup>
            <optgroup label="School">${t.scopes.schools.map(e=>`<option value="school|${r(e.id)}">${r(e.name)} (${r(e.county)})</option>`).join(``)}</optgroup></select></div>
          <div class="field" style="margin:0"><label>Target${n.unit===`percent`?` (%)`:``}</label><input name="value" type="number" step="any" required></div>
        </div>
        <input type="text" name="note" maxlength="1000" placeholder="Note (optional) — e.g. agreed in the Term 1 review">
        <button class="btn btn-primary q-small" type="submit">Save target</button>
      </form>
      <p class="field-hint">A county or school without its own target is measured against the programme-wide one. Every change is in the audit log.</p>`}),u=async()=>{f();let e=await i(),t=e?.outcomes.flatMap(e=>e.indicators).find(e=>e.id===n.id);t&&L(e,t,i)};c.addEventListener(`click`,async t=>{let r=t.target.closest(`[data-clear]`);if(r)try{await l({indicatorId:n.id,...JSON.parse(r.dataset.clear),value:null}),u()}catch(t){e(`Couldn't clear it`,a(t),`error`)}}),c.querySelector(`[data-f]`).addEventListener(`submit`,async t=>{t.preventDefault();let r=new FormData(t.target),[i,o]=String(r.get(`scope`)).split(`|`);try{await l({indicatorId:n.id,period:r.get(`period`),scopeType:i,scopeId:o,value:r.get(`value`),note:r.get(`note`)}),e(`Target saved`,``,`success`),u()}catch(t){e(`Couldn't save it`,a(t),`error`)}})}function R(e,t){let n=t;return`
    <article class="mel-report">
      <header>
        <p class="hint">${e.status===`final`?`<span class="pill ok">Final</span> ${r(w(e.finalizedAt))} by ${r(e.finalizedBy||`—`)}`:`<span class="pill warm">Draft</span>`} · generated ${r(w(e.generatedAt))} by ${r(e.generatedBy||`—`)}</p>
        <h2>${r(e.title)}</h2>
        <p>${r(n.programme.name)} · ${r(n.period.label)} (${r(n.period.from)} – ${r(n.period.to)}) · ${r(n.scope.label)}</p>
        ${e.note?`<p class="field-hint">${r(e.note)}</p>`:``}
        <p class="mel-summary"><span class="pill ok">${n.summary.met} met</span><span class="pill warm">${n.summary.close} close</span><span class="pill danger">${n.summary.not_met} not met</span><span class="pill">${n.summary.no_data} without data</span></p>
      </header>
      ${n.outcomes.map(e=>`
        <section>
          <h3>${e.code?`${r(e.code)}. `:``}${r(e.title)}</h3>
          <div class="lms-table-wrap"><table class="lms-table intel-table mel-table">
            <thead><tr><th class="lms-name">Indicator</th><th>Baseline</th><th>Target</th><th>Actual</th><th class="lms-name">Achievement</th><th class="lms-name">Data</th><th class="lms-name">Evidence</th></tr></thead>
            <tbody>${e.indicators.map(e=>`<tr>
              <td class="lms-name">${e.code?`${r(e.code)} `:``}${r(e.name)}</td><td>${y(e.baselineValue,e.unit)}</td>
              <td>${e.target?y(e.target.value,e.unit):`—`}</td><td class="lms-strong">${y(e.value,e.unit)}</td>
              <td class="lms-name">${b(e.achievement)}</td>
              <td class="lms-name">${r(C[e.valueSource]||e.valueSource)}${e.recorded?.verifiedBy?` (${r(e.recorded.verifiedBy)})`:``}</td>
              <td class="lms-name">${e.recorded?.evidence?.length?e.recorded.evidence.map(e=>r(e.title)+(e.recordCount==null?``:` (${e.recordCount})`)).join(`; `):e.evidenceHint?`<span class="hint-inline">expected: ${r(e.evidenceHint)}</span>`:`—`}</td>
            </tr>`).join(``)}</tbody>
          </table></div>
        </section>`).join(``)}
      <p class="field-hint">Live: worked out when the report was made · Recorded: saved with evidence · Verified: checked by a second person.</p>
    </article>`}function z(e,t){let n=[`Programme`,`Period`,`Scope`,`Outcome`,`Indicator code`,`Indicator`,`Unit`,`Baseline`,`Target`,`Actual`,`Achievement %`,`Status`,`Data`,`Verified by`,`Evidence`],r=e=>`"${String(e??``).replace(/"/g,`""`)}"`;return`﻿`+[n,...t.outcomes.flatMap(e=>e.indicators.map(n=>[t.programme.name,t.period.label,t.scope.label,e.title,n.code,n.name,n.unit,n.baselineValue,n.target?.value,n.value,n.achievement.percent,x[n.achievement.status].label,C[n.valueSource]||n.valueSource,n.recorded?.verifiedBy??``,(n.recorded?.evidence||[]).map(e=>e.title).join(`; `)]))].map(e=>e.map(r).join(`,`)).join(`\r
`)}export{y as fmtValue,A as frameworkHtml,D as openIndicatorPanel,b as ragPill,z as reportCsv,R as reportHtml,E as resultsHtml,P as wireFramework};