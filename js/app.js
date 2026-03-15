// =============================================
// SMART STUDY PLANNER – SUPABASE CLIENT & LOGIC
// =============================================
// Replace these with your own Supabase project details
const SUPABASE_URL = 'https://orfowkqkeewdrfvqtocp.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9yZm93a3FrZWV3ZHJmdnF0b2NwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM1NDAzMTIsImV4cCI6MjA4OTExNjMxMn0._blA1XzhhiEvvmNxl7aFq8me7X25Vsl4fQNbXvNRzXU';

// Initialize Supabase client
const { createClient } = supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ========== AUTHENTICATION ==========
async function signUp(email, password) {
  try {
    const { data, error } = await supabaseClient.auth.signUp({ email, password });
    if (error) throw error;
    console.log('Signup success:', data);
    return { data, error: null };
  } catch (error) {
    console.error('Signup error:', error.message);
    return { data: null, error };
  }
}

async function signIn(email, password) {
  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) throw error;
    console.log('Login success:', data);
    return { data, error: null };
  } catch (error) {
    console.error('Login error:', error.message);
    return { data: null, error };
  }
}

async function signOut() {
  try {
    const { error } = await supabaseClient.auth.signOut();
    if (error) throw error;
    console.log('Signed out');
  } catch (error) {
    console.error('Logout error:', error.message);
  }
}

async function getCurrentUser() {
  const { data: { user } } = await supabaseClient.auth.getUser();
  return user;
}

// Redirect to index if not logged in (for protected pages)
async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) {
    window.location.href = 'index.html';
    return null;
  }
  return user;
}

// Redirect to dashboard if already logged in (for index page)
async function checkSessionAndRedirect() {
  const user = await getCurrentUser();
  if (user) {
    window.location.href = 'dashboard.html';
  }
}

// ========== SUBJECTS CRUD ==========
async function fetchSubjects() {
  try {
    const user = await getCurrentUser();
    if (!user) return [];

    const { data, error } = await supabaseClient
      .from('subjects')
      .select('*')
      .eq('user_id', user.id)
      .order('exam_date', { ascending: true });

    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error('fetchSubjects error:', error.message);
    return [];
  }
}

async function addSubject({ name, examDate, difficulty, dailyHours }) {
  try {
    const user = await getCurrentUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabaseClient
      .from('subjects')
      .insert([{
        user_id: user.id,
        subject_name: name,
        exam_date: examDate,
        difficulty,
        daily_hours: dailyHours
      }])
      .select();

    if (error) throw error;
    console.log('Subject added:', data);
    return { data, error: null };
  } catch (error) {
    console.error('addSubject error:', error.message);
    return { data: null, error };
  }
}

async function deleteSubject(subjectId) {
  try {
    const { error } = await supabaseClient
      .from('subjects')
      .delete()
      .eq('id', subjectId);

    if (error) throw error;
    console.log('Subject deleted');
    // Also delete related study plan tasks (optional – cascade delete can be set in DB)
    await supabaseClient.from('study_plan').delete().eq('subject_id', subjectId);
  } catch (error) {
    console.error('deleteSubject error:', error.message);
  }
}

// ========== STUDY PLAN ==========
async function fetchStudyPlan() {
  try {
    const user = await getCurrentUser();
    if (!user) return [];

    // Join with subjects to get subject names
    const { data, error } = await supabaseClient
      .from('study_plan')
      .select(`
        id,
        study_date,
        study_hours,
        completed,
        subject_id,
        subjects ( subject_name )
      `)
      .eq('user_id', user.id)
      .order('study_date', { ascending: true });

    if (error) throw error;

    // Flatten the response
    return (data || []).map(item => ({
      id: item.id,
      subject_id: item.subject_id,
      subject_name: item.subjects?.subject_name || 'Unknown',
      study_date: item.study_date,
      study_hours: item.study_hours,
      completed: item.completed
    }));
  } catch (error) {
    console.error('fetchStudyPlan error:', error.message);
    return [];
  }
}
async function generateStudyPlan() {

const { data: { user } } = await supabaseClient.auth.getUser();

const { data: subjects, error } = await supabaseClient
.from("subjects")
.select("*");

if(error){
console.log(error);
return;
}

for(let subject of subjects){

await supabaseClient
.from("study_plan")
.insert({
user_id: user.id,
subject_id: subject.id,
study_date: new Date().toISOString().split("T")[0],
study_hours: subject.daily_hours,
completed: false
});

}

alert("Study Plan Generated");

}

    // 2. Delete existing study_plan entries for this user (clean slate)
    await supabaseClient.from('study_plan').delete().eq('user_id', user.id);

    // 3. For each subject, create daily tasks from today until exam date (max 30 days)
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const tasksToInsert = [];

    for (const subject of subjects) {
      const examDate = new Date(subject.exam_date);
      examDate.setHours(0, 0, 0, 0);

      // Days between today and exam date (inclusive)
      let current = new Date(today);
      while (current <= examDate) {
        // Limit to 30 days to avoid huge plans
        const diffTime = current - today;
        const diffDays = diffTime / (1000 * 60 * 60 * 24);
        if (diffDays > 30) break;

        tasksToInsert.push({
          user_id: user.id,
          subject_id: subject.id,
          study_date: current.toISOString().split('T')[0], // YYYY-MM-DD
          study_hours: subject.daily_hours,
          completed: false
        });

        // next day
        current.setDate(current.getDate() + 1);
      }
    }

    if (tasksToInsert.length === 0) return;

    // 4. Insert all tasks
    const { error } = await supabaseClient.from('study_plan').insert(tasksToInsert);
    if (error) throw error;

    console.log(`Generated ${tasksToInsert.length} study tasks`);
    catch (error) {
    console.error('generateStudyPlan error:', error.message);
    alert('Failed to generate plan. Check console.');
  }


async function updateTaskCompletion(taskId, completed) {
  try {
    const { error } = await supabaseClient
      .from('study_plan')
      .update({ completed })
      .eq('id', taskId);

    if (error) throw error;
    console.log(`Task ${taskId} marked as ${completed ? 'done' : 'pending'}`);
  } catch (error) {
    console.error('updateTaskCompletion error:', error.message);
  }
}

// ========== PROGRESS DATA ==========
async function getProgressData() {
  try {
    const user = await getCurrentUser();
    if (!user) return { overall: 0, subjects: [] };

    // Fetch all study tasks with subject info
    const tasks = await fetchStudyPlan();
    if (tasks.length === 0) return { overall: 0, subjects: [] };

    // Group by subject
    const subjectMap = new Map();
    tasks.forEach(task => {
      const subId = task.subject_id;
      if (!subjectMap.has(subId)) {
        subjectMap.set(subId, {
          id: subId,
          name: task.subject_name,
          total: 0,
          completed: 0
        });
      }
      const sub = subjectMap.get(subId);
      sub.total += 1;
      if (task.completed) sub.completed += 1;
    });

    const subjects = Array.from(subjectMap.values());
    const totalTasks = subjects.reduce((acc, s) => acc + s.total, 0);
    const completedTasks = subjects.reduce((acc, s) => acc + s.completed, 0);
    const overall = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

    return { overall, subjects };
  } catch (error) {
    console.error('getProgressData error:', error.message);
    return { overall: 0, subjects: [] };
  }
}

// Expose functions globally so inline scripts can use them
window.signUp = signUp;
window.signIn = signIn;
window.signOut = signOut;
window.requireAuth = requireAuth;
window.checkSessionAndRedirect = checkSessionAndRedirect;

window.fetchSubjects = fetchSubjects;
window.addSubject = addSubject;
window.deleteSubject = deleteSubject;

window.fetchStudyPlan = fetchStudyPlan;
window.generateStudyPlan = generateStudyPlan;
window.updateTaskCompletion = updateTaskCompletion;

window.getProgressData = getProgressData;