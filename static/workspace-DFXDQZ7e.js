const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./console-CEjkvVhh.js","./data-D-Z-E1wL.js","./preload-helper-Djd1rLrN.js","./base-0C5Yz18Y.css","./kpi-DWkElBFt.js","./store-Cbo6tg3s.js","./supabase-auth-YW3804RH.js","./forms-DKLk4f9E.js","./charts-DdrrxDJ5.js"])))=>i.map(i=>d[i]);
import{t as e,u as t}from"./preload-helper-Djd1rLrN.js";document.body.insertAdjacentHTML(`afterbegin`,`<!-- The shared sections of the four management workspaces (platform.html,\r
     admin.html, me.html, education.html). Loaded by workspace.js; the menu\r
     (navigation.js) decides which of these pages each person can open. -->\r
  <div class="app-shell">\r
    <aside class="app-side">\r
      <a class="wordmark" href="index.html">\r
        <span class="badge-mark">HPF</span>\r
        <span class="wordmark-text"><b>Human Practice</b><span>Digital Learning Portal</span></span>\r
      </a>\r
      <nav class="side-nav" aria-label="Main"></nav>\r
      <div class="side-user" id="sideUserBtn" tabindex="0" role="button" aria-haspopup="true" aria-expanded="false">\r
        <span class="side-avatar" id="sideAvatar">?</span>\r
        <div><b id="sideName">—</b><span id="sideMeta">—</span></div>\r
      </div>\r
      <div class="side-menu" id="sideMenu" hidden>\r
        <button class="side-signout" id="signOutBtn">Sign out</button>\r
      </div>\r
    </aside>\r
\r
    <main class="app-main">\r
      <div class="app-top">\r
        <div>\r
          <span class="pill">Workspace</span>\r
          <h1 id="greeting" style="margin-top:.5rem">Habari</h1>\r
          <p id="topSub"></p>\r
        </div>\r
        <div class="app-top-actions">\r
          <!-- Dashboards: Dark (navy) or Light, kept on the device (dash-mode.js); shown on dashboards only. -->\r
          <button type="button" class="dash-mode" id="dashMode" hidden><svg class="icon dm-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg><svg class="icon dm-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg><span class="dm-word">Dark</span></button>\r
          <button class="icon-btn" aria-label="Notifications"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 8a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6Z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg><span class="dot"></span></button>\r
        </div>\r
      </div>\r
\r
      <!-- Global filters — shown only on the pages whose data they narrow\r
           (navigation.js marks those); console.js applies them. -->\r
      <div class="panel filter-bar">\r
        <button type="button" class="btn btn-outline gf-open" aria-expanded="false" aria-controls="gfSheet">\r
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>Filters<span class="gf-count" hidden></span></button>\r
        <div class="gf-sheet" id="gfSheet" aria-label="Filters">\r
        <div class="gf-sheet-head"><b>Filters</b><button type="button" class="btn btn-primary q-small gf-done">Done</button></div>\r
        <div class="filter-bar-row">\r
          <div class="field" data-gf="county">\r
            <label for="gfCounty">County</label>\r
            <select id="gfCounty"><option value="">All counties</option></select>\r
          </div>\r
          <div class="field" data-gf="school">\r
            <label for="gfSchool">School</label>\r
            <select id="gfSchool"><option value="">All schools</option></select>\r
          </div>\r
          <div class="field" data-gf="term">\r
            <label for="gfTerm">Period</label>\r
            <select id="gfTerm"></select>\r
          </div>\r
          <div class="field" id="gfFromField" data-gf="term" hidden>\r
            <label for="gfFrom">From</label>\r
            <input type="date" id="gfFrom">\r
          </div>\r
          <div class="field" id="gfToField" data-gf="term" hidden>\r
            <label for="gfTo">To</label>\r
            <input type="date" id="gfTo">\r
          </div>\r
          <button type="button" id="gfClear" class="btn btn-ghost">Clear filters</button>\r
          <button type="button" id="gfReset" class="btn btn-ghost" title="Filters off, sections closed, tables as first drawn">Reset view</button>\r
        </div>\r
        </div>\r
        <p class="filter-summary" id="gfSummary" hidden aria-live="polite"></p>\r
      </div>\r
      <div class="gf-backdrop"></div>\r
\r
      <section class="dash-page dash-screen" data-look="platform" data-page="platform-overview" hidden>\r
        <div id="pfBody"><div data-skeleton="dashboard"></div></div>\r
      </section>\r
\r
      <section class="dash-page dash-screen" data-look="programme" data-page="admin-overview" hidden>\r
        <div id="aoBody"><div data-skeleton="dashboard"></div></div>\r
      </section>\r
\r
      <section class="dash-page dash-screen" data-look="programme" data-page="admin-detail" hidden>\r
        <div id="adBody"><div data-skeleton="dashboard"></div></div>\r
      </section>\r
\r
      <section class="dash-page" data-page="calendar" hidden>\r
        <!-- Academic calendar (calendar.manage) -->\r
        <div class="panel" id="calendarPanel">\r
          <div class="panel-head"><h2>Academic year</h2></div>\r
          <div class="shelf-sub" id="calendarText"><span data-skeleton="line"></span></div>\r
          <button type="button" class="btn btn-outline" id="startNextYear" hidden></button>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="classes" hidden>\r
        <div class="panel">\r
          <div class="panel-head"><h2 data-page-title>Classes</h2></div>\r
          <p class="hint" style="margin-top:0">School heads create classes and assign teachers in their own school.</p>\r
          <div class="filter-bar-row" style="margin-bottom:.8rem"><div class="field"><label for="clsSchool">School</label><select id="clsSchool"></select></div></div>\r
          <div id="clsBody"><div data-skeleton="table"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="subjects" hidden>\r
        <div class="panel">\r
          <div class="panel-head"><h2 data-page-title>Subjects</h2></div>\r
          <p class="hint" style="margin-top:0">Subjects can't be renamed or removed once added.</p>\r
          <form id="subjectForm" class="school-add"><input id="subjectName" type="text" maxlength="60" placeholder="New subject, e.g. Kiswahili" aria-label="Subject name" required>\r
            <button class="btn btn-primary" type="submit">Add subject</button></form>\r
          <div id="subjectsBody"><div data-skeleton="list" data-rows="2"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="learners" hidden>\r
        <!-- Learners across every school: find, see history, transfer (learners.view.all / learners.transfer) -->\r
        <div class="panel" id="learnerFinderPanel">\r
          <div class="panel-head"><h2 data-page-title>Find a learner</h2><span class="chart-meta" id="lfMeta" style="margin:0"></span></div>\r
          <form id="learnerFinder" class="school-add">\r
            <select id="lf_school" aria-label="School"><option value="">All schools</option></select>\r
            <input id="lf_q" type="text" placeholder="Name, username or learner code" aria-label="Search learners">\r
            <button class="btn btn-primary" type="submit">Search</button>\r
          </form>\r
          <label class="field-remember" style="margin:-.4rem 0 .6rem"><input type="checkbox" id="lf_archived"> <span>Include archived learners</span></label>\r
          <div id="learnerFinderResults"></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="teachers" hidden>\r
        <div class="panel">\r
          <div class="panel-head"><h2 data-page-title>Teachers and school heads</h2><span class="chart-meta" id="tchMeta" style="margin:0"></span></div>\r
          <p class="hint" style="margin-top:0">Account changes are on Staff accounts.</p>\r
          <div class="filter-bar-row" style="margin-bottom:.8rem">\r
            <div class="field"><label for="tchSearch">Search</label><input id="tchSearch" type="search" placeholder="Name, school, county…"></div>\r
            <div class="field"><label for="tchRole">Who</label><select id="tchRole"><option value="">Teachers and heads</option><option value="teacher">Teachers</option><option value="school_leader">School heads</option></select></div>\r
          </div>\r
          <div id="tchBody"><div data-skeleton="table" data-cols="6"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="consents" hidden>\r
        <div class="panel">\r
          <div class="panel-head"><h2 data-page-title>Consent forms</h2></div>\r
          <div id="cnBody"><div data-skeleton="list"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="field-officers" hidden>\r
        <div class="panel">\r
          <div class="panel-head"><h2 data-page-title>Field officers and their schools</h2></div>\r
          <div id="foBody"><div data-skeleton="list"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="school-profiles" hidden>\r
        <div class="panel" id="schoolsModule"><div data-skeleton="list" data-rows="4"></div></div>\r
      </section>\r
\r
      <section class="dash-page" data-page="assignments" hidden>\r
        <div class="panel">\r
          <div class="panel-head"><h2 data-page-title>Assignments & assessments</h2><span class="chart-meta" id="asgMeta" style="margin:0"></span></div>\r
          <div class="filter-bar-row" style="margin-bottom:.8rem">\r
            <div class="field"><label for="asgSchool">School</label><select id="asgSchool"></select></div>\r
            <div class="field"><label for="asgStatus">Status</label><select id="asgStatus" data-default=""><option value="">Open and closed</option><option value="published">Open</option><option value="closed">Closed</option></select></div>\r
            <div class="field"><label for="asgSubject">Subject</label><select id="asgSubject" data-default=""><option value="">All subjects</option></select></div>\r
          </div>\r
          <div id="asgBody"><div data-skeleton="table" data-cols="6"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="results" hidden>\r
        <div class="panel">\r
          <div class="panel-head"><h2 data-page-title>Results</h2></div>\r
          <div class="filter-bar-row" style="margin-bottom:.8rem">\r
            <div class="field"><label for="resBy">Show by</label><select id="resBy"><option value="school">School</option><option value="subject">Subject</option><option value="grade">Grade</option><option value="class">Class</option><option value="term">Term</option></select></div>\r
            <div class="field"><label for="resSchool">School</label><select id="resSchool"></select></div>\r
          </div>\r
          <p class="field-hint" id="resNote" hidden></p>\r
          <div class="res-compare" id="resCompare"><div data-skeleton="charts" data-rows="1"></div></div>\r
          <h3 class="chart-subhead">Handed in and marks, in full</h3>\r
          <div id="resBody"><div data-skeleton="table" data-cols="5"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="training" hidden>\r
        <div class="panel">\r
          <div class="panel-head"><h2 data-page-title>Training register</h2>\r
            <span class="dq-head-actions"><label class="q-choice" style="margin:0;font-size:.82rem"><input type="checkbox" id="trArchived"> Show archived</label>\r
              <button type="button" class="btn btn-outline q-small" id="trNewBtn" hidden>Record a session</button></span></div>\r
          <div id="trainingList"><div data-skeleton="list"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="field-visits" hidden>\r
        <div class="panel">\r
          <div class="panel-head"><h2 data-page-title>Field visits</h2><span class="chart-meta" id="fvMeta" style="margin:0"></span></div>\r
          <div class="filter-bar-row" style="margin-bottom:.8rem"><div class="field"><label for="fvSearch">Search</label><input id="fvSearch" type="search" placeholder="School, officer, visit type…"></div>\r
            <div class="field"><label for="fvType">Visit type</label><select id="fvType" data-default=""><option value="">All visit types</option></select></div></div>\r
          <div id="fvBody"><div data-skeleton="table" data-cols="5"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="survey-results" hidden>\r
        <div class="panel" id="surveyResultsPanel">\r
          <div class="panel-head">\r
            <h2 data-page-title>Survey results</h2>\r
            <span id="srLive" hidden></span>\r
          </div>\r
          <div class="field" id="srPickerField" hidden style="margin-bottom:.6rem">\r
            <label for="srPicker">Survey / questionnaire</label>\r
            <select id="srPicker"></select>\r
          </div>\r
          <p class="chart-meta" id="srMeta"></p>\r
          <div id="srBody"><div data-skeleton="charts"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="permissions" hidden>\r
        <div id="permBody"><div data-skeleton="table" data-rows="8" data-cols="6"></div></div>\r
      </section>\r
\r
      <section class="dash-page" data-page="changes" hidden>\r
        <div class="panel">\r
          <div class="panel-head"><h2 data-page-title>Change history</h2><span class="chart-meta" id="chScope" style="margin:0"></span></div>\r
          <div id="chBody"><div data-skeleton="list" data-rows="6"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="audit" hidden>\r
        <div class="panel">\r
          <div class="panel-head"><h2 data-page-title><span id="auditTitle">Audit log</span></h2>\r
            <span class="dq-head-actions"><label class="hint-inline" for="auditKind">Show</label>\r
              <select id="auditKind"><option value="">All actions</option><option value="security">Security events</option></select></span></div>\r
          <p class="hint" style="margin-top:0" id="auditHint">This record can't be edited or deleted.</p>\r
          <div id="auditList"><div data-skeleton="list" data-rows="5"></div></div>\r
          <button type="button" class="btn btn-outline" id="auditMore" hidden style="margin-top:.6rem">Load older</button>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="account-activity" hidden>\r
        <div id="activityBody"><div data-skeleton="table" data-cols="5"></div></div>\r
      </section>\r
\r
      <section class="dash-page dash-screen" data-look="executive" data-page="overview" hidden>\r
        <div class="panel-head" style="margin-bottom:.6rem"><h2 data-page-title style="margin:0">Executive overview</h2><span class="live-head"><span class="chart-meta" data-imp-meta style="margin:0"></span><span data-live-impact></span></span></div>\r
        <!-- Read top to bottom: the key figures, what needs doing about them, the pictures, then each programme area (docs/DASHBOARD-HIERARCHY.md). -->\r
        <div class="stat-row exec-row" id="statRow"></div>\r
        <div class="panel insights-host" id="execInsights"><div data-skeleton="list" data-rows="3"></div></div>\r
        <div class="panel">\r
          <div class="panel-head"><h2>Needs attention</h2><span class="count-badge" id="attentionCount" hidden></span></div>\r
          <div id="attentionList"><div data-skeleton="list" data-rows="2"></div></div>\r
        </div>\r
        <div class="chart-grid exec-charts" id="execCharts"><div data-skeleton="charts"></div></div>\r
        <div class="panel-head section-head"><h2>Programme areas</h2></div>\r
        <div class="intel-areas" id="intelAreas"></div>\r
      </section>\r
\r
      <section class="dash-page" data-page="education-overview" hidden>\r
        <div class="panel dash-screen" data-look="programme">\r
          <div class="panel-head"><h2 data-page-title>Education overview</h2><span class="live-head"><span class="chart-meta" data-imp-meta style="margin:0"></span><span data-live-impact></span></span></div>\r
          <div id="imp-education-overview"><div data-skeleton="dashboard"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="reach" hidden>\r
        <div class="panel dash-screen" data-look="reach">\r
          <div class="panel-head"><h2 data-page-title>Reach</h2><span class="live-head"><span class="chart-meta" data-imp-meta style="margin:0"></span><span data-live-impact></span></span></div>\r
          <div id="imp-reach"><div data-skeleton="dashboard"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="learning" hidden>\r
        <div class="panel dash-screen" data-look="learning">\r
          <div class="panel-head"><h2 data-page-title>Learning</h2><span class="live-head"><span class="chart-meta" data-imp-meta style="margin:0"></span><span data-live-impact></span></span></div>\r
          <p class="hint page-note"><b>Completion</b> (work handed in) and <b>results</b> (marks) are separate measures.</p>\r
          <div id="imp-learning"><div data-skeleton="dashboard"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="teacher-development" hidden>\r
        <div class="panel dash-screen" data-look="teachers">\r
          <div class="panel-head"><h2 data-page-title>Teacher development</h2><span class="live-head"><span class="chart-meta" data-imp-meta style="margin:0"></span><span data-live-impact></span></span></div>\r
          <div id="imp-teacher-development"><div data-skeleton="dashboard"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="field-operations" hidden>\r
        <div class="panel dash-screen" data-look="field">\r
          <div class="panel-head"><h2 data-page-title>Field operations</h2><span class="live-head"><span class="chart-meta" data-imp-meta style="margin:0"></span><span data-live-impact></span></span></div>\r
          <div id="imp-field-operations"><div data-skeleton="dashboard"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="digital-resources" hidden>\r
        <div class="panel dash-screen" data-look="resources">\r
          <div class="panel-head"><h2 data-page-title>Learner resources</h2><span class="live-head"><span class="chart-meta" data-imp-meta style="margin:0"></span><span data-live-impact></span></span></div>\r
          <div id="imp-digital-resources"><div data-skeleton="dashboard"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="me-hub" hidden>\r
        <!-- The programme's dashboard colours, Dark or Light (app.css .dash-screen). -->\r
        <div class="panel dash-screen" data-look="impact">\r
          <div class="panel-head"><h2 data-page-title><span class="hub-mark" aria-hidden="true"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 5-6"/></svg></span>Programme impact</h2><span class="chart-meta" id="hubMeta" style="margin:0"></span></div>\r
          <div id="hubBody"><div data-skeleton="dashboard"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="staff-dashboard" hidden>\r
        <!-- Every HPF staff role: Programme impact's charts for the whole programme, view only (hub-ui.js, GET /staff/dashboard). -->\r
        <div class="panel dash-screen" data-look="impact">\r
          <div class="panel-head"><h2 data-page-title><span class="hub-mark" aria-hidden="true"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 5-6"/></svg></span>Staff dashboard</h2><span class="chart-meta" id="sdMeta" style="margin:0"></span></div>\r
          <div id="sdBody"><div data-skeleton="dashboard"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="me-data" hidden>\r
        <div class="panel dash-screen" data-look="impact">\r
          <div class="panel-head"><h2 data-page-title>Data completeness</h2><span class="chart-meta" id="meDataMeta" style="margin:0"></span></div>\r
          <div id="meDataBody"><div data-skeleton="dashboard"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page dash-screen" data-look="impact" data-page="me-dashboard" hidden>\r
        <div class="panel">\r
          <div class="panel-head"><h2>M&amp;E — target against actual</h2><span class="live-head"><span class="chart-meta" id="melDashMeta" style="margin:0"></span><span id="melDashLive"></span></span></div>\r
          <p class="hint page-note">Record and verify actuals on <a href="#mel-results">Indicator results</a>.</p>\r
          <div class="insights-slot" data-live-keep data-insights-area="me" data-via="me-dashboard" hidden></div>\r
          <div class="filter-bar-row" style="margin-bottom:.8rem">\r
            <div class="field"><label for="melDashPeriod">Period</label><select id="melDashPeriod"></select></div>\r
          </div>\r
          <div id="melDash"><div data-skeleton="charts"></div></div>\r
        </div>\r
        <div class="panel" id="melDashDetailPanel" hidden>\r
          <div id="melDashDetail"></div>\r
        </div>\r
      </section>\r
      <section class="dash-page" data-page="data-quality" hidden>\r
        <div class="panel">\r
          <div class="panel-head">\r
            <h2 data-page-title>Data Quality Center</h2>\r
            <span class="dq-head-actions"><span class="chart-meta" id="dqMeta" style="margin:0"></span><span id="dqLive"></span>\r
              <button type="button" class="btn btn-outline q-small" id="dqScanBtn">Scan now</button></span>\r
          </div>\r
          <p class="hint page-note">Nothing is deleted; every fix is logged.</p>\r
          <div id="dqTop"><div data-skeleton="cards" data-rows="3"></div></div>\r
        </div>\r
        <div class="panel">\r
          <div class="panel-head"><h2>By check</h2></div>\r
          <div id="dqTypes"><div data-skeleton="table"></div></div>\r
        </div>\r
        <div class="panel">\r
          <div class="panel-head"><h2>Issues</h2><span class="chart-meta" id="dqCount" style="margin:0"></span></div>\r
          <div class="filter-bar-row" style="margin-bottom:.8rem">\r
            <div class="field"><label for="dq_type">Issue type</label><select id="dq_type" data-default=""><option value="">All types</option></select></div>\r
            <div class="field"><label for="dq_severity">Severity</label>\r
              <select id="dq_severity" data-default=""><option value="">Any</option><option value="HIGH">High</option><option value="MEDIUM">Medium</option><option value="LOW">Low</option></select></div>\r
            <div class="field"><label for="dq_status">Status</label>\r
              <select id="dq_status" data-default="active"><option value="active">Open and under review</option><option value="OPEN">Open</option><option value="UNDER_REVIEW">Under review</option><option value="RESOLVED">Resolved</option><option value="IGNORED">Ignored</option><option value="">All</option></select></div>\r
            <div class="field"><label for="dq_q">Search</label><input type="search" id="dq_q" placeholder="Name, school, code…"></div>\r
          </div>\r
          <div class="dq-bulk" id="dqBulk" hidden>\r
            <span id="dqBulkCount"></span>\r
            <input type="text" id="dqBulkNote" maxlength="1000" placeholder="Reason — required to resolve or ignore">\r
            <button type="button" class="btn btn-outline q-small" data-bulk="UNDER_REVIEW">Mark under review</button>\r
            <button type="button" class="btn btn-outline q-small" data-bulk="RESOLVED">Mark resolved</button>\r
            <button type="button" class="btn btn-ghost q-small" data-bulk="IGNORED">Ignore</button>\r
            <button type="button" class="btn btn-ghost q-small" data-bulk="clear">Clear selection</button>\r
          </div>\r
          <div id="dqList"><div data-skeleton="list"></div></div>\r
          <div id="dqPager" class="lms-actions" style="justify-content:space-between;margin-top:.6rem;font-size:.82rem"></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="mel-results" hidden>\r
        <div class="panel">\r
          <div class="panel-head"><h2 data-page-title>M&amp;E results</h2></div>\r
          <div class="filter-bar-row" style="margin-bottom:.8rem">\r
            <div class="field"><label for="melProg">Programme</label><select id="melProg"></select></div>\r
            <div class="field"><label for="melPeriod">Period</label><select id="melPeriod"></select></div>\r
          </div>\r
          <div id="melResults"><div data-skeleton="list" data-rows="4"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="mel-framework" hidden>\r
        <div class="panel">\r
          <div class="panel-head"><h2 data-page-title>Results framework</h2><button type="button" class="btn btn-outline q-small" id="melNewProgBtn" hidden>+ New programme</button></div>\r
          <form id="melProgForm" class="fill-form dq-fix" hidden>\r
            <b>New programme</b>\r
            <div class="lms-grid3" style="grid-template-columns:8rem 1fr"><div class="field" style="margin:0"><label for="mp_code">Code</label><input id="mp_code" maxlength="40" placeholder="T2030"></div>\r
              <div class="field" style="margin:0"><label for="mp_name">Name</label><input id="mp_name" maxlength="200" required placeholder="Teach2030"></div></div>\r
            <div class="field" style="margin:0"><label for="mp_desc">Description</label><textarea id="mp_desc" rows="2" maxlength="4000"></textarea></div>\r
            <div class="lms-grid3" style="grid-template-columns:1fr 1fr"><div class="field" style="margin:0"><label for="mp_start">Starts</label><input id="mp_start" type="date"></div>\r
              <div class="field" style="margin:0"><label for="mp_end">Ends</label><input id="mp_end" type="date"></div></div>\r
            <div class="lms-actions"><button class="btn btn-primary q-small" type="submit">Create</button><button class="btn btn-ghost q-small" type="button" id="melProgCancel">Cancel</button></div>\r
          </form>\r
          <div class="field" style="max-width:22rem"><label for="melFwProg">Programme</label><select id="melFwProg"></select></div>\r
          <div id="melFramework"><div data-skeleton="list"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="mel-reports" hidden>\r
        <div class="panel">\r
          <div class="panel-head"><h2 data-page-title>M&amp;E reports</h2></div>\r
          <p class="hint" style="margin-top:0">A draft can be refreshed; a final report never changes.</p>\r
          <form id="melRepForm" class="filter-bar-row" style="margin-bottom:1rem;align-items:flex-end" hidden>\r
            <div class="field"><label for="melRepProg">Programme</label><select id="melRepProg"></select></div>\r
            <div class="field"><label for="melRepPeriod">Period</label><select id="melRepPeriod"></select></div>\r
            <div class="field"><label for="melRepTitle">Title <span class="hint-inline">— optional</span></label><input id="melRepTitle" maxlength="200"></div>\r
            <button class="btn btn-primary" type="submit">Generate</button>\r
          </form>\r
          <p class="field-hint" id="melRepScope"></p>\r
          <div id="melReportList"><div data-skeleton="list"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="schools" hidden>\r
        <div class="panel">\r
          <div class="panel-head"><h2>School list</h2><span class="shelf-count" id="schoolListCount"></span></div>\r
          <form id="addSchoolForm" class="school-add">\r
            <select id="as_county" aria-label="County" required></select>\r
            <input id="as_name" type="text" placeholder="School name, e.g. Aitong Comprehensive School" maxlength="80" aria-label="School name" required>\r
            <input id="as_code" type="text" placeholder="Airtable code, e.g. KNW04" maxlength="10" aria-label="School code as in Airtable (optional)" pattern="[A-Za-z]{2,5}-?[0-9]{2,4}">\r
            <button class="btn btn-primary" type="submit">Add school</button>\r
          </form>\r
          <details class="county-manage">\r
            <summary>Manage counties</summary>\r
            <form id="addCountyForm" class="school-add">\r
              <input id="ac_name" type="text" placeholder="New county, e.g. Samburu" maxlength="40" aria-label="County name" required>\r
              <input id="ac_code" type="text" placeholder="Code, e.g. SMB" maxlength="4" aria-label="County code (2–4 letters)" required>\r
              <button class="btn btn-outline" type="submit">Add county</button>\r
            </form>\r
            <p class="field-hint">2–4 letters, e.g. SMB. Can't be changed later.</p>\r
          </details>\r
          <div id="schoolList"><div data-skeleton="list"></div></div>\r
        </div>\r
        <div class="panel">\r
          <div class="panel-head"><h2 id="schoolsHeading">Schools</h2></div>\r
          <div id="schoolsBody"><div data-skeleton="list" data-rows="4"></div></div>\r
        </div>\r
\r
\r
      </section>\r
\r
      <section class="dash-page" data-page="users" hidden>\r
        <div class="panel">\r
          <div class="panel-head">\r
            <h2 data-page-title>Staff accounts</h2>\r
            <span class="chart-meta" id="usersMeta" style="margin:0"></span>\r
          </div>\r
\r
          <!-- Invitations (users.invite) -->\r
          <div id="invitePanel" hidden style="margin-bottom:1rem">\r
            <button type="button" class="btn btn-primary" id="inviteToggle" aria-haspopup="dialog">+ Invite someone</button>\r
            <div id="inviteResult" hidden class="alert alert-ok" style="margin-top:.8rem"></div>\r
            <div id="invitationsList" style="margin-top:.6rem"></div>\r
          </div>\r
\r
          <div class="form-row users-filters" style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:.9rem;max-width:56rem;margin-bottom:.3rem">\r
            <div class="field" style="margin-bottom:0">\r
              <label for="usersSearch">Search</label>\r
              <input id="usersSearch" type="text" placeholder="Name, email, county, school…">\r
            </div>\r
            <div class="field" style="margin-bottom:0">\r
              <label for="usersRole">Role</label>\r
              <select id="usersRole"><option value="">All roles</option></select>\r
            </div>\r
            <div class="field" style="margin-bottom:0">\r
              <label for="usersStatus">Status</label>\r
              <select id="usersStatus">\r
                <option value="">All</option>\r
                <option value="pending">Waiting for approval</option>\r
                <option value="active">Active</option>\r
                <option value="suspended">Suspended</option>\r
                <option value="deactivated">Deactivated</option>\r
                <option value="rejected">Not approved</option>\r
              </select>\r
            </div>\r
            <div class="field" style="margin-bottom:0">\r
              <label for="usersSort">Sort by</label>\r
              <select id="usersSort">\r
                <option value="name">Name (A–Z)</option>\r
                <option value="county">County (A–Z)</option>\r
                <option value="school">School (A–Z)</option>\r
              </select>\r
            </div>\r
          </div>\r
          <div id="usersList"><div data-skeleton="table" data-rows="6" data-cols="6"></div></div>\r
        </div>\r
\r
      </section>\r
\r
      <section class="dash-page" data-page="content" hidden>\r
        <div class="panel lib-panel lib-page">\r
          <div class="lib-head">\r
            <div class="lib-head-text"><h2>Content library</h2><div class="lib-stats" id="libStats"></div></div>\r
            <button type="button" class="btn btn-primary" id="uploadToggle" aria-expanded="false" aria-controls="uploadForm">+ New upload</button>\r
          </div>\r
          <div class="upload-panel">\r
          <form id="uploadForm" class="upload-form" hidden>\r
            <p class="field-hint" style="margin-top:0">A file, a folder of files, or a link. New uploads start as drafts until you publish them.</p>\r
            <div class="upload-grid">\r
              <div class="field span-all">\r
                <label for="up_title">Title</label>\r
                <input id="up_title" type="text" placeholder="e.g. Fractions — visual walkthrough" required>\r
              </div>\r
              <div class="field">\r
                <label for="up_subject">Subject</label>\r
                <select id="up_subject" required></select>\r
              </div>\r
              <div class="field">\r
                <label for="up_type">Type</label>\r
                <select id="up_type" required></select>\r
              </div>\r
              <div class="field">\r
                <label for="up_audience">Destination</label>\r
                <select id="up_audience" required></select>\r
                <p class="field-hint" id="up_audience_hint"></p>\r
              </div>\r
              <div class="field">\r
                <label for="up_folder">Folder <span class="hint-inline">— optional</span></label>\r
                <select id="up_folder"><option value="">No folder</option></select>\r
                <div class="folder-inline-create" id="up_folder_new" hidden>\r
                  <input id="up_folder_new_name" type="text" placeholder="New folder name" maxlength="60">\r
                  <button type="button" class="btn btn-outline" id="up_folder_new_add">Add</button>\r
                  <button type="button" class="btn btn-ghost" id="up_folder_new_cancel">Cancel</button>\r
                </div>\r
                <button type="button" class="link-btn" id="up_folder_manage_toggle" hidden>Manage folders</button>\r
                <div class="folder-chip-row" id="up_folder_manage" hidden></div>\r
              </div>\r
              <div class="field">\r
                <label for="up_topic">Topic <span class="hint-inline">— optional</span></label>\r
                <input id="up_topic" type="text" maxlength="120" list="libTopics" placeholder="e.g. Numbers">\r
              </div>\r
              <div class="field">\r
                <label for="up_subtopic">Sub-topic <span class="hint-inline">— optional</span></label>\r
                <input id="up_subtopic" type="text" maxlength="120" list="libSubtopics" placeholder="e.g. Fractions">\r
              </div>\r
              <datalist id="libTopics"></datalist><datalist id="libSubtopics"></datalist>\r
              <div class="field span-all">\r
                <label for="up_desc">Description <span class="hint-inline">— optional</span></label>\r
                <input id="up_desc" type="text" placeholder="What is this, and who is it for?">\r
              </div>\r
              <div class="field span-all">\r
                <div class="source-toggle" role="tablist" aria-label="Content source">\r
                  <button type="button" role="tab" data-source="file" aria-selected="true">Upload a file</button>\r
                  <button type="button" role="tab" data-source="link" aria-selected="false">Add a link</button>\r
                </div>\r
                <div id="up_file_field">\r
                  <div class="upload-drop" id="uploadDrop">\r
                    <input id="up_file" type="file" multiple hidden>\r
                    <div class="upload-choices">\r
                      <button type="button" class="btn btn-outline" id="pickFileBtn">Choose a file</button>\r
                      <button type="button" class="btn btn-outline" id="pickFolderBtn">Choose a folder</button>\r
                    </div>\r
                    <p class="upload-hint" id="uploadHint">or drag a file here. Folders upload every file inside.</p>\r
                    <ul class="upload-list" id="uploadList" hidden></ul>\r
                  </div>\r
                </div>\r
                <div id="up_link_field" hidden>\r
                  <input id="up_link" type="url" placeholder="https://youtube.com/watch?v=… or any other link" aria-label="Link to another site">\r
                  <p class="upload-hint" style="text-align:left">YouTube plays right in the portal; anything else opens in a new tab.</p>\r
                </div>\r
              </div>\r
            </div>\r
            <div class="upload-actions">\r
              <button type="button" class="btn btn-ghost" id="uploadCancel">Cancel</button>\r
              <button class="btn btn-primary" type="submit">Add to library</button>\r
            </div>\r
          </form>\r
          </div>\r
          <div class="lib-toolbar">\r
            <input type="search" id="libSearch" placeholder="Search title, subject or description…" aria-label="Search the library">\r
            <select id="libFilterDest" aria-label="Filter by destination"></select>\r
            <select id="libFilterStatus" aria-label="Filter by status">\r
              <option value="">All statuses</option>\r
              <option value="published">Published</option>\r
              <option value="draft">Drafts</option>\r
            </select>\r
          </div>\r
          <div id="libraryList"><div data-skeleton="list"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="content-usage" hidden>\r
        <div class="panel dash-screen" data-look="resources">\r
          <div class="panel-head"><h2 data-page-title>Content usage</h2><span class="live-head"><span class="chart-meta" id="usageMeta" style="margin:0"></span><span id="usageLive"></span></span></div>\r
          <div id="usageBody"><div data-skeleton="dashboard"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="forms" hidden>\r
        <div class="body-grid">\r
          <div>\r
            <div class="panel">\r
              <div class="panel-head"><h2>Create a form</h2></div>\r
              <form id="formBuilder">\r
                <div class="field">\r
                  <label for="fb_title">Title</label>\r
                  <input id="fb_title" type="text" placeholder="e.g. Term 2 curriculum feedback" required>\r
                </div>\r
                <div class="field">\r
                  <label for="fb_desc">Description</label>\r
                  <input id="fb_desc" type="text" placeholder="What is this form for?">\r
                </div>\r
                <div class="field">\r
                  <label>Form type</label>\r
                  <div class="source-toggle" role="tablist" aria-label="Form type">\r
                    <button type="button" role="tab" data-fb-kind="questions" aria-selected="true">Build questions</button>\r
                    <button type="button" role="tab" data-fb-kind="file" aria-selected="false">Upload a file</button>\r
                    <button type="button" role="tab" data-fb-kind="link" aria-selected="false">Link</button>\r
                  </div>\r
                </div>\r
                <div class="form-row" style="display:grid;grid-template-columns:1fr 1fr;gap:.9rem">\r
                  <div class="field">\r
                    <label for="fb_audience">Send to</label>\r
                    <select id="fb_audience" required></select>\r
                  </div>\r
                  <div class="field">\r
                    <label for="fb_county">County</label>\r
                    <select id="fb_county"><option value="">All counties</option></select>\r
                  </div>\r
                </div>\r
                <div class="field" id="fb_due_field">\r
                  <label for="fb_due">Due date <span class="hint-inline">— optional</span></label>\r
                  <input id="fb_due" type="date">\r
                  <p class="field-hint">Reminded 3 days before, and when overdue.</p>\r
                </div>\r
                <div class="field" id="fb_visit_field">\r
                  <label for="fb_visit">Visit type</label>\r
                  <select id="fb_visit"></select>\r
                  <p class="field-hint">It appears in every field visit of that type.</p>\r
                </div>\r
                <div class="field" id="fb_questions_field">\r
                  <label>Questions</label>\r
                  <div id="questionRows"></div>\r
                  <button class="btn btn-outline" type="button" id="addQuestion" style="margin-top:.3rem">+ Add question</button>\r
                </div>\r
                <div class="field" id="fb_file_field" hidden>\r
                  <label for="fb_file">Form file</label>\r
                  <input id="fb_file" type="file">\r
                  <p class="field-hint">e.g. a PDF or Word form. Recipients fill it in and upload it back.</p>\r
                </div>\r
                <div class="field" id="fb_link_field" hidden>\r
                  <label for="fb_link">Link to the form</label>\r
                  <input id="fb_link" type="url" placeholder="https://forms.gle/… or any other form link">\r
                  <p class="field-hint">Opens in a new tab; recipients confirm here once they've filled it.</p>\r
                </div>\r
                <div class="alert alert-info form-reach" id="fb_reach"></div>\r
                <button class="btn btn-primary btn-block" type="submit" style="margin-top:.9rem">Send form</button>\r
              </form>\r
            </div>\r
          </div>\r
\r
          <div>\r
            <div class="panel">\r
              <div class="panel-head"><h2>Your forms & feedback</h2></div>\r
              <div id="formsList"><div data-skeleton="list"></div></div>\r
            </div>\r
          </div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="kobo" hidden>\r
        <div class="panel">\r
          <div class="panel-head">\r
            <h2 data-page-title>Field surveys (KoboToolbox)</h2>\r
            <button type="button" id="koboSyncBtn" hidden>Sync now</button>\r
          </div>\r
\r
          <form id="koboConnectForm" hidden>\r
            <p class="kobo-note">Each survey needs a <b>hidden</b> question named <code id="koboFieldEcho">officer_ref</code>; the portal fills it so submissions match their officer.</p>\r
            <div class="field">\r
              <label for="kb_url">KoboToolbox server</label>\r
              <input id="kb_url" type="url" value="https://eu.kobotoolbox.org" required>\r
            </div>\r
            <div class="field">\r
              <label for="kb_token">API token</label>\r
              <input id="kb_token" type="password" placeholder="Paste your KoboToolbox API token" autocomplete="off" required>\r
            </div>\r
            <div class="field">\r
              <label for="kb_field">Hidden question name</label>\r
              <input id="kb_field" type="text" value="officer_ref" required>\r
            </div>\r
            <button class="btn btn-primary btn-block" type="submit">Connect</button>\r
          </form>\r
\r
          <div id="koboManage" hidden>\r
            <form id="koboAttachForm" class="field" style="margin-bottom:1rem">\r
              <label for="kb_asset">Add a deployed survey</label>\r
              <div style="display:flex;gap:.5rem;align-items:stretch">\r
                <select id="kb_asset" style="flex:1"><option value="">Loading surveys…</option></select>\r
                <button class="btn btn-outline" type="button" id="koboViewBtn" style="flex:none">View</button>\r
                <button class="btn btn-outline" type="submit" style="flex:none">Attach</button>\r
              </div>\r
              <p class="kobo-note" style="margin-bottom:0"><b>Attach</b> sends a survey to field officers.</p>\r
              <p class="kobo-note" style="margin-bottom:0">\r
                Connected to <b id="koboServerEcho">—</b> · hidden question\r
                <code id="koboFieldEcho2">officer_ref</code>.\r
                <button type="button" id="koboReconnect" style="background:none;border:0;color:var(--brand);font-weight:600;cursor:pointer;font-family:inherit;font-size:inherit;padding:0">Change</button>\r
              </p>\r
            </form>\r
            <div id="koboPush"></div>\r
            <div id="koboFormList"><div data-skeleton="list"></div></div>\r
          </div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="notifications" hidden>\r
        <div class="panel">\r
          <div class="panel-head"><h2 data-page-title>Notifications</h2>\r
            <span class="dq-head-actions"><span class="chart-meta" id="ntfMeta" style="margin:0"></span>\r
              <button type="button" class="btn btn-outline q-small" id="ntfRunBtn">Run now</button></span></div>\r
          <div class="filter-bar-row" style="margin-bottom:.8rem">\r
            <div class="field"><label for="ntf_kind">Kind</label><select id="ntf_kind">\r
              <option value="">All kinds</option><option value="assignments_due">Assignments due tomorrow</option><option value="to_mark">Work waiting to be marked</option>\r
              <option value="work_marked">Work marked</option><option value="form_due">Forms due</option><option value="visit_incomplete">Visit forms incomplete</option>\r
              <option value="kobo_received">Kobo submissions received</option><option value="accounts_pending">Accounts awaiting approval</option></select></div>\r
            <div class="field"><label for="ntf_role">Sent to</label><select id="ntf_role">\r
              <option value="">Everyone</option><option value="teacher">Teachers</option><option value="school_leader">School heads</option><option value="field_officer">Field officers</option>\r
              <option value="education_team">Education Team</option><option value="admin">Admins</option><option value="learner">Learners</option></select></div>\r
            <div class="field"><label for="ntf_status">Status</label><select id="ntf_status"><option value="">Read and unread</option><option value="unread">Unread</option><option value="read">Read</option></select></div>\r
          </div>\r
          <div id="ntfLog"><div data-skeleton="table" data-cols="5"></div></div>\r
        </div>\r
      </section>\r
\r
      <section class="dash-page" data-page="airtable-automations" hidden>\r
        <div id="atAutomations"><div data-skeleton="table" data-cols="5"></div></div>\r
      </section>\r
\r
      <section class="dash-page" data-page="sync-problems" hidden>\r
        <div id="syncProblems"><div data-skeleton="table" data-cols="5"></div></div>\r
      </section>\r
\r
      <section class="dash-page" data-page="reports" hidden>\r
        <div class="panel export-center" id="exportCenter" data-export-center hidden></div>\r
      </section>\r
    </main>\r
  </div>\r
`),t(),e(()=>import(`./console-CEjkvVhh.js`),__vite__mapDeps([0,1,2,3,4,5,6,7,8]),import.meta.url).catch(e=>{console.error(e),document.body.insertAdjacentHTML(`afterbegin`,`<div style="max-width:32rem;margin:4rem auto;padding:0 1rem;font-family:system-ui,sans-serif">
      <h1 style="font-size:1.3rem">The portal couldn't load</h1>
      <p>Check your connection and <a href="">try again</a>.</p></div>`)});