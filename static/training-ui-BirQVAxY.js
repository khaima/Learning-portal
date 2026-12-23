import{S as e,c as t,g as n,l as r,o as i,p as a}from"./preload-helper-Djd1rLrN.js";import{Ct as o,O as s,Vn as c,Xn as l,ar as u,cr as d}from"./store-Cbo6tg3s.js";var f=[[`workshop`,`Workshop`],[`cluster`,`Cluster meeting`],[`coaching`,`Coaching`],[`online`,`Online course`],[`other`,`Other`]],p=e=>e?new Date(`${e}T00:00:00`).toLocaleDateString(void 0,{day:`numeric`,month:`short`,year:`numeric`}):``;async function m(p,g){let _=d({title:p?`Training session`:`Record a training session`,html:n(5)}),v=null,y=[];try{[v,y]=await Promise.all([p?o(p):null,g.canManage?c():[]])}catch(e){_.innerHTML=t(a(e),()=>m(p,g));return}if(!g.canManage){_.innerHTML=h(v);return}let b=new Set((v?.attendance||[]).filter(e=>e.attended).map(e=>e.teacherId)),x=new Set(b),S=new Map(y.map(e=>[e.id,e]));for(let e of v?.attendance||[])S.has(e.teacherId)||S.set(e.teacherId,{id:e.teacherId,name:e.name,school:e.school,county:e.county});let C=[...S.values()];_.innerHTML=`
    <form class="fill-form" data-f>
      <div class="field"><label for="tr_title">Title</label><input id="tr_title" name="title" maxlength="200" required value="${r(v?.title||``)}" placeholder="ICT integration workshop"></div>
      <div class="lms-grid3">
        <div class="field"><label for="tr_kind">Kind</label><select id="tr_kind" name="kind">${f.map(([e,t])=>`<option value="${e}"${(v?.kind||`workshop`)===e?` selected`:``}>${t}</option>`).join(``)}</select></div>
        <div class="field"><label for="tr_held">Held on</label><input id="tr_held" name="heldOn" type="date" required value="${r(v?.heldOn||``)}"></div>
        <div class="field"><label for="tr_ends">Last day <span class="hint-inline">— if longer</span></label><input id="tr_ends" name="endsOn" type="date" value="${r(v?.endsOn||``)}"></div>
      </div>
      <div class="lms-grid3" style="grid-template-columns:1fr 1fr">
        <div class="field"><label for="tr_county">County</label><select id="tr_county" name="county"><option value="">Not one place (e.g. online)</option>${g.counties.map(e=>`<option${(v?.county||``)===e?` selected`:``}>${r(e)}</option>`).join(``)}</select></div>
        <div class="field"><label for="tr_school">School</label><select id="tr_school" name="schoolId"></select></div>
      </div>
      <div class="lms-grid3" style="grid-template-columns:1fr 1fr">
        <div class="field"><label for="tr_fac">Facilitator</label><input id="tr_fac" name="facilitator" maxlength="200" value="${r(v?.facilitator||``)}"></div>
        <div class="field"><label for="tr_topic">Topic</label><input id="tr_topic" name="topic" maxlength="300" value="${r(v?.topic||``)}" placeholder="Using tablets in literacy lessons"></div>
      </div>
      <div class="field"><label for="tr_notes">Notes</label><textarea id="tr_notes" name="notes" rows="2" maxlength="4000">${r(v?.notes||``)}</textarea></div>
      <fieldset class="mel-source"><legend>Who attended <span class="hint-inline" data-count></span></legend>
        <div class="lms-actions" style="margin-bottom:.5rem">
          <input type="search" data-q placeholder="Search teachers, schools…" style="flex:1 1 12rem">
          <label class="q-choice" style="margin:0"><input type="checkbox" data-all-places> All counties</label>
          <button type="button" class="btn btn-ghost q-small" data-select-shown>Tick all shown</button>
        </div>
        <div class="training-people" data-people></div>
        <p class="field-hint">Taking someone off the list keeps them on record as not attended.</p>
      </fieldset>
      <div class="lms-actions">
        <button class="btn btn-primary" type="submit">${v?`Save`:`Record session`}</button>
        ${v?`<button type="button" class="btn btn-ghost" data-archive>${v.archived?`Restore`:`Archive`}</button>`:``}
      </div>
    </form>`;let w=_.querySelector(`[data-f]`),T=e=>w.querySelector(`[name="${e}"]`).value.trim();function E(){let e=T(`county`),t=w.querySelector(`[name="schoolId"]`).value||v?.schoolId||``,n=g.schools.filter(t=>!e||t.county===e);w.querySelector(`[name="schoolId"]`).innerHTML=`<option value="">${e?`The whole county`:`—`}</option>`+n.map(e=>`<option value="${r(e.id)}"${e.id===t?` selected`:``}>${r(e.name)} (${r(e.code)})</option>`).join(``),w.querySelector(`[name="schoolId"]`).disabled=!e}function D(){let e=w.querySelector(`[data-q]`).value.trim().toLowerCase(),t=T(`county`),n=w.querySelector(`[data-all-places]`).checked||!t;return C.filter(r=>x.has(r.id)||(n||r.county===t)&&(!e||`${r.name} ${r.school} ${r.county}`.toLowerCase().includes(e))).sort((e,t)=>Number(x.has(t.id))-Number(x.has(e.id))||String(e.name).localeCompare(String(t.name)))}function O(){let e=D();w.querySelector(`[data-people]`).innerHTML=e.length?e.map(e=>`
      <label class="q-choice training-person"><input type="checkbox" value="${r(e.id)}"${x.has(e.id)?` checked`:``}>
        <span>${r(e.name)} <small class="hint-inline">${r(e.school||`No school`)}${e.county?` · ${r(e.county)}`:``}</small></span></label>`).join(``):`<p class="field-hint">No teachers match.</p>`,w.querySelector(`[data-count]`).textContent=`— ${x.size} ticked`}E(),O(),w.querySelector(`[name="county"]`).addEventListener(`change`,()=>{E(),O()}),w.querySelector(`[data-q]`).addEventListener(`input`,O),w.querySelector(`[data-all-places]`).addEventListener(`change`,O),w.querySelector(`[data-people]`).addEventListener(`change`,e=>{let t=e.target.closest(`input[type=checkbox]`);t&&(t.checked?x.add(t.value):x.delete(t.value),w.querySelector(`[data-count]`).textContent=`— ${x.size} ticked`)}),w.querySelector(`[data-select-shown]`).addEventListener(`click`,()=>{for(let e of D())x.add(e.id);O()}),w.addEventListener(`submit`,async t=>{t.preventDefault();let n={title:T(`title`),kind:T(`kind`),heldOn:T(`heldOn`),endsOn:T(`endsOn`)||null,county:T(`county`)||null,schoolId:T(`schoolId`)||null,facilitator:T(`facilitator`),topic:T(`topic`),notes:T(`notes`)},r=w.querySelector(`[type=submit]`);r.disabled=!0;try{if(v){let t=[...[...x].filter(e=>!b.has(e)).map(e=>({teacherId:e,attended:!0})),...[...b].filter(e=>!x.has(e)).map(e=>({teacherId:e,attended:!1}))];await l(v.id,{...n,attendance:t}),e(`Saved`,``,`success`)}else await s({...n,teacherIds:[...x]}),e(`Session recorded`,`${x.size} teacher${x.size===1?``:`s`} on the list.`,`success`);u(),g.onChange?.()}catch(t){e(`Couldn't save it`,a(t),`error`),r.disabled=!1}}),w.querySelector(`[data-archive]`)?.addEventListener(`click`,async()=>{if(v.archived||await i({title:`Archive this session?`,body:`It's kept, with its attendance, but no longer counted on the dashboards. You can restore it.`,confirmLabel:`Archive`}))try{await l(v.id,{archived:!v.archived}),e(v.archived?`Restored`:`Archived`,``,`success`),u(),g.onChange?.()}catch(t){e(v.archived?`Couldn't restore the session`:`Couldn't archive the session`,a(t),`error`)}})}function h(e){let t=e.attendance.filter(e=>e.attended),n=e.attendance.filter(e=>!e.attended);return`
    <h3 style="margin:.2rem 0">${r(e.title)}</h3>
    <p class="hint">${r((f.find(([t])=>t===e.kind)||[,e.kind])[1])} · ${r(p(e.heldOn))}${e.endsOn&&e.endsOn!==e.heldOn?` – ${r(p(e.endsOn))}`:``}
      · ${r(e.school||(e.county?`${e.county} County`:`No one place`))}${e.archived?` · <span class="pill">Archived</span>`:``}</p>
    ${e.facilitator?`<p><b>Facilitator:</b> ${r(e.facilitator)}</p>`:``}
    ${e.topic?`<p><b>Topic:</b> ${r(e.topic)}</p>`:``}
    ${e.notes?`<p>${r(e.notes)}</p>`:``}
    <h4>Attended (${t.length})</h4>
    ${t.length?`<ul class="mel-evidence">${t.map(e=>`<li>${r(e.name)} <span class="hint-inline">${r(e.school||``)}</span></li>`).join(``)}</ul>`:`<p class="field-hint">Nobody on the list yet.</p>`}
    ${n.length?`<p class="field-hint">Taken off the list: ${n.map(e=>r(e.name)).join(`, `)}</p>`:``}`}export{m as openTrainingPanel};