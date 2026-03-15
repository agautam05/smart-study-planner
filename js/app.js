// js/app.js
(function() {
  // ---------- LOCAL STORAGE KEYS ----------
  const STORAGE_KEYS = {
    AUTH: 'planner_logged_in',
    SUBJECTS: 'planner_subjects',
    TASKS: 'planner_tasks'
  };

  // ---------- UTILS ----------
  function generateId() {
    return Date.now() + '-' + Math.random().toString(36).substr(2, 9);
  }

  function getSubjects() {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.SUBJECTS)) || [];
  }

  function saveSubjects(subjects) {
    localStorage.setItem(STORAGE_KEYS.SUBJECTS, JSON.stringify(subjects));
  }

  function getTasks() {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.TASKS)) || [];
  }

  function saveTasks(tasks) {
    localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks));
  }

  // clear tasks (when subjects change)
  function clearTasks() {
    localStorage.removeItem(STORAGE_KEYS.TASKS);
  }

  // ---------- AUTH (placeholder) ----------
  function checkAuth() {
    const isLoggedIn = localStorage.getItem(STORAGE_KEYS.AUTH) === 'true';
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    if (currentPage !== 'index.html' && !isLoggedIn) {
      window.location.href = 'index.html';
    }
    if (currentPage === 'index.html' && isLoggedIn) {
      window.location.href = 'dashboard.html';
    }
  }

  function initAuthForms() {
    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');
    if (loginForm) {
      loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        localStorage.setItem(STORAGE_KEYS.AUTH, 'true');
        window.location.href = 'dashboard.html';
      });
    }
    if (signupForm) {
      signupForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const pwd = document.getElementById('signupPassword')?.value;
        const confirm = document.getElementById('confirmPassword')?.value;
        if (pwd !== confirm) {
          alert('Passwords do not match!');
          return;
        }
        localStorage.setItem(STORAGE_KEYS.AUTH, 'true');
        window.location.href = 'dashboard.html';
      });
    }
  }

  // ---------- LOGOUT ----------
  function attachLogout() {
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        localStorage.removeItem(STORAGE_KEYS.AUTH);
        window.location.href = 'index.html';
      });
    }
  }

  // ---------- SUBJECTS PAGE ----------
  function initSubjectsPage() {
    const form = document.getElementById('subjectForm');
    const container = document.getElementById('subjectsList');
    if (!form || !container) return;

    function renderSubjects() {
      const subjects = getSubjects();
      if (subjects.length === 0) {
        container.innerHTML = '<p class="placeholder-text">No subjects yet. Add one above.</p>';
        return;
      }
      container.innerHTML = subjects.map(sub => `
        <div class="subject-card" data-id="${sub.id}">
          <h4>${sub.name}</h4>
          <div class="subject-meta">📅 ${sub.examDate}</div>
          <div class="subject-meta">⚡ ${sub.difficulty}</div>
          <div class="subject-meta">⏱️ ${sub.dailyHours} hr/day</div>
          <button class="delete-subject" data-id="${sub.id}">Delete</button>
        </div>
      `).join('');

      // attach delete events
      document.querySelectorAll('.delete-subject').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const id = btn.getAttribute('data-id');
          let subjects = getSubjects();
          subjects = subjects.filter(s => s.id !== id);
          saveSubjects(subjects);
          clearTasks();          // tasks no longer valid
          renderSubjects();
        });
      });
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('subjectName').value.trim();
      const examDate = document.getElementById('examDate').value;
      const difficulty = document.getElementById('difficulty').value;
      const dailyHours = parseFloat(document.getElementById('dailyHours').value) || 1;

      if (!name || !examDate) return;

      const newSubject = {
        id: generateId(),
        name,
        examDate,
        difficulty,
        dailyHours
      };
      const subjects = getSubjects();
      subjects.push(newSubject);
      saveSubjects(subjects);
      clearTasks(); // subjects changed → plan outdated
      form.reset();
      renderSubjects();
    });

    renderSubjects();
  }

  // ---------- DASHBOARD PAGE ----------
  function initDashboard() {
    const generateBtn = document.getElementById('generatePlanBtn');
    const planContainer = document.getElementById('todayPlanContainer');
    const upcomingList = document.getElementById('upcomingExamsList');
    const statSubjects = document.getElementById('statSubjects');
    const statHours = document.getElementById('statHours');
    const statCompleted = document.getElementById('statCompleted');
    const statTotalTasks = document.getElementById('statTotalTasks');

    if (!planContainer) return;

    // render upcoming & stats (always based on subjects)
    function renderWidgets() {
      const subjects = getSubjects();
      // upcoming exams (sorted by date)
      if (upcomingList) {
        if (subjects.length === 0) {
          upcomingList.innerHTML = '<li class="placeholder-text">No subjects</li>';
        } else {
          const sorted = [...subjects].sort((a,b) => new Date(a.examDate) - new Date(b.examDate));
          upcomingList.innerHTML = sorted.map(s => `<li>📘 ${s.name} – due ${s.examDate}</li>`).join('');
        }
      }
      // stats
      if (statSubjects) statSubjects.innerText = subjects.length;
      const totalHours = subjects.reduce((acc, s) => acc + (s.dailyHours || 0), 0);
      if (statHours) statHours.innerText = totalHours.toFixed(1);

      // tasks completion stats
      const tasks = getTasks();
      const completedCount = tasks.filter(t => t.completed).length;
      if (statCompleted) statCompleted.innerText = completedCount;
      if (statTotalTasks) statTotalTasks.innerText = tasks.length;
    }

    // render today's plan (tasks)
    function renderPlan() {
      const tasks = getTasks();
      if (!tasks.length) {
        planContainer.innerHTML = '<p class="placeholder-text">No study plan. Click "Generate study plan".</p>';
        return;
      }
      planContainer.innerHTML = tasks.map(task => `
        <div class="task-item" data-task-id="${task.id}">
          <span class="task-subject">${task.subjectName}</span>
          <span class="task-hours">${task.recommendedHours} hr</span>
          <input type="checkbox" class="task-check" data-id="${task.id}" ${task.completed ? 'checked' : ''}>
        </div>
      `).join('');

      // attach checkbox listeners
      document.querySelectorAll('.task-check').forEach(cb => {
        cb.addEventListener('change', (e) => {
          const taskId = cb.getAttribute('data-id');
          const tasks = getTasks();
          const task = tasks.find(t => t.id === taskId);
          if (task) {
            task.completed = cb.checked;
            saveTasks(tasks);
            renderWidgets();   // update stats
            renderPlan();      // re-render to keep sync (optional but safe)
          }
        });
      });
    }

    // generate plan from subjects
    function generatePlan() {
      const subjects = getSubjects();
      if (subjects.length === 0) {
        alert('Add subjects first.');
        return;
      }
      // simple plan: one task per subject with dailyHours, not completed.
      const newTasks = subjects.map(sub => ({
        id: generateId(),
        subjectId: sub.id,
        subjectName: sub.name,
        recommendedHours: sub.dailyHours,
        completed: false
      }));
      saveTasks(newTasks);
      renderPlan();
      renderWidgets();
    }

    if (generateBtn) {
      generateBtn.addEventListener('click', generatePlan);
    }

    renderWidgets();
    renderPlan();
  }

  // ---------- PROGRESS PAGE ----------
  function initProgressPage() {
    const totalPercentEl = document.getElementById('totalCompletionPercent');
    const completedPendingEl = document.getElementById('completedPending');
    const totalSubjectsStat = document.getElementById('totalSubjectsStat');
    const progressList = document.getElementById('subjectProgressList');

    if (!progressList) return;

    function renderProgress() {
      const subjects = getSubjects();
      const tasks = getTasks();

      const totalSubjects = subjects.length;
      if (totalSubjectsStat) totalSubjectsStat.innerText = totalSubjects;

      const completedTasks = tasks.filter(t => t.completed).length;
      const totalTasks = tasks.length;
      const percent = totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0;
      if (totalPercentEl) totalPercentEl.innerText = percent + '%';
      if (completedPendingEl) completedPendingEl.innerText = `${completedTasks}/${totalTasks}`;

      // build per‑subject progress (based on tasks)
      if (!tasks.length || !subjects.length) {
        progressList.innerHTML = '<p class="placeholder-text">No tasks yet. Generate a plan in dashboard.</p>';
        return;
      }

      // group tasks by subject (each subject appears once in tasks)
      const subjectProgress = subjects.map(sub => {
        const task = tasks.find(t => t.subjectId === sub.id);
        const completed = task ? task.completed : false;
        return {
          subjectName: sub.name,
          completed,
          total: 1  // each subject has exactly one task per day
        };
      });

      progressList.innerHTML = subjectProgress.map(sp => `
        <div class="progress-subject-item">
          <span style="min-width:140px; font-weight:500;">${sp.subjectName}</span>
          <div class="progress-bar-wrapper">
            <div class="progress-fill" style="width: ${sp.completed ? 100 : 0}%;"></div>
          </div>
          <span style="font-size:0.9rem; color:#3a5670;">${sp.completed ? '✅ done' : '⏳ pending'}</span>
        </div>
      `).join('');
    }

    renderProgress();

    // optional: refresh when tasks change (event listener can be added, but simple: re-run on visibility)
    window.addEventListener('storage', (e) => {
      if (e.key === STORAGE_KEYS.TASKS || e.key === STORAGE_KEYS.SUBJECTS) renderProgress();
    });
  }

  // ---------- INIT DISPATCHER ----------
  document.addEventListener('DOMContentLoaded', () => {
    checkAuth();

    const path = window.location.pathname.split('/').pop() || 'index.html';

    if (path === 'index.html') {
      initAuthForms();
    } else {
      attachLogout();
    }

    if (path === 'subjects.html') {
      initSubjectsPage();
    } else if (path === 'dashboard.html') {
      initDashboard();
    } else if (path === 'progress.html') {
      initProgressPage();
    }

    // re-check auth for any page (already did)
  });
})();