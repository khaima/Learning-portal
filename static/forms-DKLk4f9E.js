import{ut as e}from"./data-D-Z-E1wL.js";import{S as t,l as n,p as r,r as i,s as a}from"./preload-helper-Djd1rLrN.js";import{$n as o,c as s}from"./store-Cbo6tg3s.js";var c={questions:`Questions`,file:`File form`,link:`Link`},l=e=>new Date(`${e}T00:00:00`).toLocaleDateString([],{day:`numeric`,month:`short`,year:`numeric`});function u(e){return[`<span class="form-tag">${n(c[e.kind]||`Questions`)}</span>`,`<span class="form-tag">${n(e.county||`All counties`)}</span>`,e.visitType?`<span class="form-tag visit">${n(e.visitType)} visits</span>`:``,e.dueOn?`<span class="form-tag due">Due ${n(l(e.dueOn))}</span>`:``].join(``)}function d(e){if(e.kind===`link`)return`
      <a class="btn btn-outline form-open" href="${n(e.externalUrl||`#`)}" target="_blank" rel="noopener">Open form ↗</a>
      <p class="field-hint">It opens on another site — fill it in there, then tick the box.</p>
      <label class="form-done"><input type="checkbox" data-f-done> I've filled in this form</label>`;if(e.kind===`file`){let t=e.files?.[0];return`
      <div class="form-file-actions">
        ${t?.viewUrl?`<a class="lib-open" href="${n(t.viewUrl)}" target="_blank" rel="noopener">View form</a>`:``}
        ${t?.downloadUrl?`<a class="lib-download" href="${n(t.downloadUrl)}" download>Download to fill</a>`:``}
      </div>
      <div class="field">
        <label>Upload the filled copy <span class="hint-inline">— optional</span></label>
        <input type="file" data-f-file>
      </div>
      <label class="form-done"><input type="checkbox" data-f-done> I've filled in this form</label>`}return(e.questions||[]).map(e=>`
    <div class="field">
      <label>${n(e.prompt)}</label>
      ${e.type===`rating`?`<select data-q="${n(e.id)}"><option value="" selected disabled>Choose…</option><option value="5">5 — Excellent</option><option value="4">4 — Good</option><option value="3">3 — Okay</option><option value="2">2 — Weak</option><option value="1">1 — Poor</option></select>`:`<input type="text" data-q="${n(e.id)}" placeholder="Your answer">`}
    </div>`).join(``)}function f(e,t){return t.kind===`link`?!!e.querySelector(`[data-f-done]`)?.checked:t.kind===`file`?!!e.querySelector(`[data-f-done]`)?.checked||!!e.querySelector(`[data-f-file]`)?.files?.length:[...e.querySelectorAll(`[data-q]`)].every(e=>(e.value||``).trim())}async function p(e,t){let n={formId:t.id,answers:[],files:[]};if(t.kind===`questions`)n.answers=(t.questions||[]).map(t=>({questionId:t.id,value:e.querySelector(`[data-q="${t.id}"]`)?.value??``}));else if(t.kind===`file`){let r=e.querySelector(`[data-f-file]`)?.files?.[0];r&&(n.files=[await o(t.id,r)])}return n}function m(e){i(`[data-f-file]`,e).forEach(e=>e.addEventListener(`change`,()=>{let t=e.closest(`.fill-form, .visit-form`)?.querySelector(`[data-f-done]`);t&&e.files.length&&(t.checked=!0)}))}function h(o,{forms:c,responses:l,userId:h,onSubmitted:g}){let _=c.filter(e=>!e.visitType),v=new Set(l.filter(e=>e.respondentId===h&&!e.visitId).map(e=>e.formId));for(let t of _)e(`form:${t.id}`)&&v.add(t.id);let y=t=>e(`form:${t.id}`)?`<span class="pill">Waiting to sync</span>`:v.has(t.id)?`<span class="pill ok">Submitted</span>`:`<span class="pill warm">Pending</span>`;o.innerHTML=_.length?_.map(e=>`
        <div class="form-card" data-form="${n(e.id)}">
          <div class="fc-head"><h3>${n(e.title)}</h3>${y(e)}</div>
          <div class="fc-meta">${e.description?n(e.description):`From `+n(e.createdBy)}</div>
          <div class="form-tags">${u(e)}</div>
          ${v.has(e.id)?``:`<button class="btn btn-outline" type="button" data-fill-form>Fill out</button>
            <div class="fill-form" hidden>${d(e)}
              <button class="btn btn-primary btn-block" type="button" data-submit-form>Submit</button>
            </div>`}
        </div>`).join(``):a(`No forms yet`,`The Education Team hasn't sent anything here.`),m(o),i(`[data-fill-form]`,o).forEach(e=>e.addEventListener(`click`,()=>{e.hidden=!0,e.closest(`.form-card`).querySelector(`.fill-form`).hidden=!1})),i(`[data-submit-form]`,o).forEach(e=>e.addEventListener(`click`,async()=>{let n=e.closest(`[data-form]`),i=_.find(e=>e.id===n.dataset.form),a=n.querySelector(`.fill-form`);if(!f(a,i)){t(`Not finished yet`,i.kind===`questions`?`Answer every question before submitting.`:`Upload the filled copy or tick "I've filled in this form".`,`error`);return}e.disabled=!0,e.classList.add(`is-saving`),e.textContent=`Saving…`;try{(await s({...await p(a,i),title:i.title}))?.queued?t(`Saved on this device`,`It's sent when you're back online.`,`success`):t(`Form submitted successfully.`,``,`success`),g?.()}catch(n){console.error(`could not submit form response:`,n),t(`Couldn't submit that`,r(n),`error`),e.disabled=!1,e.classList.remove(`is-saving`),e.textContent=`Submit`}}))}function g(e,t){e.innerHTML=t.map((e,t)=>`
    <div class="visit-form" data-visit-form="${n(e.id)}">
      <div class="visit-form-head"><b>${t+1}. ${n(e.title)}</b><span class="form-tag">${n(c[e.kind]||`Questions`)}</span></div>
      ${e.description?`<p class="fc-meta">${n(e.description)}</p>`:``}
      ${d(e)}
    </div>`).join(``),m(e)}var _=(e,t)=>e.querySelector(`[data-visit-form="${t.id}"]`);function v(e,t){return t.filter(t=>{let n=_(e,t);return!n||!f(n,t)})}async function y(e,t){let n=[];for(let r of t){let t=_(e,r);t&&f(t,r)&&n.push(await p(t,r))}return n}export{g as a,h as i,y as n,v as o,u as r,c as t};