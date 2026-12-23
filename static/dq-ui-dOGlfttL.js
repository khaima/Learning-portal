import{S as e,c as t,g as n,l as r,o as i,p as a}from"./preload-helper-Djd1rLrN.js";import{t as o}from"./kpi-DWkElBFt.js";import{L as s,R as c,V as l,cr as u}from"./store-Cbo6tg3s.js";var d={OPEN:`Open`,UNDER_REVIEW:`Under review`,RESOLVED:`Resolved`,IGNORED:`Ignored`},f={HIGH:`High`,MEDIUM:`Medium`,LOW:`Low`},p=e=>e?new Date(e).toLocaleString(void 0,{day:`numeric`,month:`short`,year:`numeric`,hour:`2-digit`,minute:`2-digit`}):`—`,m=e=>e?new Date(e).toLocaleDateString(void 0,{day:`numeric`,month:`short`,year:`numeric`}):`—`,h=e=>`<span class="pill dq-sev dq-${r(String(e).toLowerCase())}">${r(f[e]||e)}</span>`;function g(e){return`<span class="pill ${e===`RESOLVED`?`ok`:e===`IGNORED`?``:e===`UNDER_REVIEW`?`warm`:`danger`}">${r(d[e]||e)}</span>`}function _(e){let t=(e||[]).filter(e=>e.score!=null);if(t.length<2)return``;let n=t.map((e,n)=>[n/(t.length-1)*160,36-Math.max(0,Math.min(100,e.score))/100*36]),i=e=>e?new Date(e).toLocaleDateString(void 0,{day:`numeric`,month:`short`}):``,a=t[0].at&&t.at(-1).at?`, ${i(t[0].at)} – ${i(t.at(-1).at)}`:``,[o,s]=n.at(-1);return`<svg class="dq-spark" viewBox="-4 -4 168 44" role="img" aria-label="Score out of 100 over the last ${t.length} scans${r(a)}: ${r(t.map(e=>e.score).join(`, `))}">
    <polyline fill="none" stroke="var(--chart-1)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="${n.map(e=>e.map(e=>e.toFixed(1)).join(`,`)).join(` `)}"/>
    <circle cx="${o.toFixed(1)}" cy="${s.toFixed(1)}" r="3.5" fill="var(--chart-1)" stroke="var(--paper-raised)" stroke-width="2"/></svg>
    <small class="dq-spark-note">Score out of 100, last ${t.length} scans${r(a)}: ${r(String(t[0].score))} → ${r(String(t.at(-1).score))}</small>`}function v(e){let t=e.totals,n=e.score;return`
    <div class="dq-top">
      <div class="dq-score ${n?n.value>=90?`ok`:n.value>=75?`warm`:`danger`:``}">
        <b>${n?`${n.value}`:`—`}</b>
        <span>Data quality score${n?` · ${r(n.label)}`:``}</span>
        ${_(e.history)}
      </div>
      <div class="stat-row dq-tiles">
        ${o({label:`Open issues`,icon:`alert`,value:t.byStatus.OPEN+t.byStatus.UNDER_REVIEW,tone:t.bySeverity.HIGH?`warn`:``,sub:`<span class="dq-high">${t.bySeverity.HIGH} high</span> · <span class="dq-medium">${t.bySeverity.MEDIUM} medium</span> · ${t.bySeverity.LOW} low<br>${t.byStatus.UNDER_REVIEW?`${t.byStatus.UNDER_REVIEW} being looked at · `:``}${t.affectedRecords} record${t.affectedRecords===1?``:`s`} affected`})}
        ${o({label:`Closed issues`,icon:`check`,value:t.byStatus.RESOLVED+t.byStatus.IGNORED,sub:`${t.byStatus.RESOLVED} fixed here or at the source · ${t.byStatus.IGNORED} accepted as they are`})}
      </div>
    </div>
    <p class="field-hint">Score: pass rate, weighted by severity.</p>`}function y(e){return`<div class="lms-table-wrap"><table class="lms-table intel-table dq-types">
    <thead><tr><th class="lms-name">Check</th><th class="lms-name">Severity</th><th>Records checked</th><th>Pass rate</th><th>Open</th><th>Under review</th><th>Resolved</th><th>Ignored</th></tr></thead>
    <tbody>${e.byType.map(e=>`
      <tr data-dq-type="${r(e.type)}" class="${e.OPEN+e.UNDER_REVIEW?`dq-has-open`:``}">
        <td class="lms-name"><button type="button" class="intel-link">${r(e.label)}</button></td>
        <td class="lms-name">${h(e.severity)}</td>
        <td>${e.checked}</td><td class="lms-strong">${e.passRate==null?`—`:`${e.passRate}%`}</td>
        <td>${e.OPEN}</td><td>${e.UNDER_REVIEW}</td><td>${e.RESOLVED}</td><td>${e.IGNORED}</td>
      </tr>`).join(``)}</tbody>
  </table></div>`}function b(e,t,n,i=!1){return e.length?e.map(e=>`
    <div class="dq-row" data-dq-issue="${r(e.id)}">
      ${n?`<input type="checkbox" data-dq-select="${r(e.id)}" ${t.has(e.id)?`checked`:``} aria-label="Select: ${r(e.typeLabel)} — ${r(e.entity.label)}">`:``}
      <div class="dq-row-main">
        <div class="dq-row-head">${h(e.severity)} <b>${r(e.typeLabel)}</b> ${g(e.status)}${e.reopenedCount?` <span class="pill warm">Reopened ×${e.reopenedCount}</span>`:``}</div>
        <div>${r(e.summary)}</div>
        <div class="hint-inline">${r(e.entity.label)}${e.related.length?` + ${e.related.length} more`:``} · ${r(e.school||`no school`)}${e.county?`, ${r(e.county)}`:``} · first found ${r(m(e.firstDetectedAt))}${e.status===`RESOLVED`?` · resolved ${r(m(e.resolvedAt))} by ${r(e.resolvedBy||`—`)}`:``}</div>
      </div>
      <button type="button" class="btn btn-outline q-small" data-dq-open>Open</button>
    </div>`).join(``):i?`<div class="empty-state">No issues match these choices. <button type="button" class="link-btn" data-dq-clear>Show every open issue</button></div>`:`<div class="empty-state">No open issues — nothing needs fixing here. ✓</div>`}var x={detected:`Found by a scan`,reopened:`Reopened`,auto_resolved:`Resolved — no longer found`,status_changed:`Status changed`,corrected:`Corrected`};async function S(o,{onChange:f=()=>{}}={}){let m=u({title:`Data quality issue`,html:n(5)}),_;async function v(){try{_=await c(o)}catch(e){m.innerHTML=t(a(e),v);return}y()}function y(){let e=_.issue,t=[e.entity,...e.related],n=Object.entries(_.details||{}).filter(([,e])=>e!=null&&e!==``&&!(Array.isArray(e)&&!e.length));m.innerHTML=`
      <p>${h(e.severity)} <b>${r(e.typeLabel)}</b> ${g(e.status)}</p>
      <h3 style="margin:.3rem 0 .5rem">${r(e.summary)}</h3>
      <dl class="dq-facts">
        <dt>Where</dt><dd>${r(e.school||`No school`)}${e.county?`, ${r(e.county)}`:``}</dd>
        <dt>First found</dt><dd>${r(p(e.firstDetectedAt))}</dd>
        <dt>Still there</dt><dd>${e.stillPresent?`Yes, at the last scan`:`No — the last scan didn't find it`}</dd>
        ${e.status===`RESOLVED`?`<dt>Resolved</dt><dd>${r(p(e.resolvedAt))} by ${r(e.resolvedBy||`—`)}${e.resolution?` — ${r(e.resolution)}`:``}</dd>`:``}
        ${e.statusChangedAt?`<dt>Last status change</dt><dd>${r(p(e.statusChangedAt))}${e.statusChangedBy?` by ${r(e.statusChangedBy)}`:``}</dd>`:``}
        ${e.note?`<dt>Note</dt><dd>${r(e.note)}</dd>`:``}
      </dl>
      <h3 style="margin:1rem 0 .3rem">Affected record${t.length===1?``:`s`}</h3>
      <ul class="dq-records">${t.map(e=>`<li><span class="code-chip">${r(e.type.replace(`_`,` `))}</span> ${r(e.label)}</li>`).join(``)}</ul>
      ${n.length?`<details class="kp-section"><summary>Details</summary><dl class="dq-facts">${n.map(([e,t])=>`<dt>${r(e)}</dt><dd>${r(Array.isArray(t)?t.join(`, `):typeof t==`object`?JSON.stringify(t):String(t))}</dd>`).join(``)}</dl></details>`:``}
      ${_.fixes.length?`
        <h3 style="margin:1rem 0 .3rem">Correct it</h3>
        <p class="field-hint" style="margin-top:0">Changes the record through the portal's normal edit, records exactly what changed, and resolves the issue. Nothing is deleted.</p>
        ${_.fixes.map((e,t)=>`
          <form class="dq-fix" data-fix="${t}">
            <b>${r(e.label)}</b><span class="hint-inline">${r(e.description)}</span>
            ${e.params.map(e=>`<label class="field" style="margin:.4rem 0 0"><span>${r(e.label)}</span>
              <select name="${r(e.name)}" required><option value="">Choose…</option>${e.options.map(t=>`<option value="${r(t.value)}"${t.value===e.value?` selected`:``}>${r(t.label)}</option>`).join(``)}</select></label>`).join(``)}
            <input type="text" name="note" maxlength="1000" placeholder="Note — what you checked${e.action.startsWith(`kobo_`)?` (required)`:` (optional)`}" ${e.action.startsWith(`kobo_`)?`required`:``}>
            <button class="btn btn-primary q-small" type="submit">Apply</button>
          </form>`).join(``)}`:``}
      ${_.moves.length?`
        <h3 style="margin:1rem 0 .3rem">Status</h3>
        <form class="dq-move" data-move>
          <input type="text" name="note" maxlength="1000" placeholder="Reason — required to resolve or ignore">
          <div class="lms-actions">${_.moves.map(e=>`<button type="submit" class="btn ${e===`IGNORED`?`btn-ghost`:`btn-outline`} q-small" value="${e}">${e===`OPEN`?`Reopen`:e===`UNDER_REVIEW`?`Mark under review`:e===`RESOLVED`?`Mark resolved`:`Ignore`}</button>`).join(``)}</div>
          ${_.moves.includes(`RESOLVED`)&&e.stillPresent?`<p class="field-hint">If the next scan still finds it, it reopens — correct the record, or ignore it if it's right as it is.</p>`:``}
        </form>`:``}
      <h3 style="margin:1rem 0 .3rem">History</h3>
      <ol class="dq-history">${_.events.map(e=>`
        <li><b>${r(x[e.action]||e.action)}</b>${e.from||e.to?` <span class="hint-inline">${r(d[e.from]||e.from||``)}${e.from&&e.to?` → `:``}${r(d[e.to]||e.to||``)}</span>`:``}
          <div class="hint-inline">${r(p(e.at))} · ${r(e.by)}</div>
          ${e.note?`<div>${r(e.note)}</div>`:``}
          ${e.action===`corrected`&&e.details?.before?`<div class="dq-change"><span>Before: ${r(JSON.stringify(e.details.before))}</span><span>After: ${r(JSON.stringify(e.details.after))}</span></div>`:``}
        </li>`).join(``)}</ol>`}m.addEventListener(`submit`,async t=>{t.preventDefault();let n=t.target,r=n.querySelector(`[name="note"]`)?.value.trim()||``,c=n.querySelectorAll(`button`);if(n.matches(`[data-fix]`)){let e=_.fixes[Number(n.dataset.fix)],t=e.params.map(e=>{let t=n.querySelector(`[name="${e.name}"]`);return`${e.label}: ${t.selectedOptions[0]?.textContent||t.value}`}).join(` · `);if(!await i({title:`${e.label}?`,body:`${t?`${t}. `:``}This changes the record itself. What changed, and who changed it, is kept in this issue's history.`,confirmLabel:`Apply the change`}))return}try{if(c.forEach(e=>{e.disabled=!0}),n.matches(`[data-move]`)){let n=t.submitter?.value;_=await l(o,n,r),e(`Marked ${(d[n]||n).toLowerCase()}`,``,`success`)}else if(n.matches(`[data-fix]`)){let t=_.fixes[Number(n.dataset.fix)],i={action:t.action,note:r};for(let e of t.params)i[e.name]=n.querySelector(`[name="${e.name}"]`).value;_=await s(o,i),e(_.issue.status===`RESOLVED`?`Corrected`:`Changed, but not fixed yet`,_.issue.status===`RESOLVED`?`The record was changed and the issue resolved.`:`The record was changed, but the check still finds a problem.`,_.issue.status===`RESOLVED`?`success`:`info`)}y(),f()}catch(t){c.forEach(e=>{e.disabled=!1}),e(n.matches(`[data-fix]`)?`Couldn't correct the record`:`Couldn't change the status`,a(t),`error`)}}),v()}export{f as SEVERITY_LABEL,d as STATUS_LABEL,b as dqListHtml,v as dqTopHtml,y as dqTypesHtml,S as openDqIssue,h as severityPill,g as statusPill};