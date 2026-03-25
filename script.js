const API_BASE_URL = 'http://localhost:5000/api';

// --- Initialization Functions ---

const initStudentForm = () => {
    const studentForm = document.getElementById('studentFormData');
    if (!studentForm) return;

    studentForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        const submitBtn = this.querySelector('button[type="submit"]');
        const originalBtnText = submitBtn.innerHTML;
        
        try {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Submitting...';

            const bookingOpen = await fetchData('/settings/bookingOpen');
            if (bookingOpen === false) {
                showMessage('Admit card booking is currently closed. Please contact admin.', 'error');
                return;
            }
            
            const examDetails = await fetchData('/exam-details');
            if (!examDetails) {
                showMessage('No exam details available. Please contact admin to setup exams first.', 'error');
                return;
            }
            
            const formData = {
                name: document.getElementById('studentName').value,
                rollNumber: document.getElementById('rollNumber').value,
                regNumber: document.getElementById('regNumber').value,
                mobileNumber: document.getElementById('mobileNumber').value,
                email: document.getElementById('emailAddress').value
            };
            
            const result = await postData('/applications', formData);
            if (result && result._id) {
                this.reset();
                showMessage('you are sumbit is complete wait for the acadamic clearence detalis ', 'success');
                setTimeout(() => showPage('mainPage'), 3000);
            } else {
                showMessage('Error: ' + (result ? (result.message || 'Registration number already exists.') : 'Server unreachable'), 'error');
            }
        } catch (err) {
            console.error('Submission error:', err);
            showMessage('Error: ' + err.message, 'error');
        } finally {
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalBtnText;
        }
    });
};

const initAdminLogin = () => {
    const adminForm = document.getElementById('adminLoginForm');
    if (!adminForm) return;

    adminForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        const username = document.getElementById('adminUser').value;
        const password = document.getElementById('adminPass').value;
        
        try {
            const result = await postData('/admin-login', { username, password });
            if (result && result.success) {
                localStorage.setItem('adminLoggedIn', 'true');
                showPage('adminDashboard');
            } else {
                alert('Invalid credentials!');
            }
        } catch (err) {
            alert('Login error: ' + err.message);
        }
    });
};

const initExamSetup = () => {
    const examForm = document.getElementById('examSetupForm');
    if (!examForm) return;

    examForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        console.log('Saving exam details...');
        
        const submitBtn = this.querySelector('button[type="submit"]');
        const originalBtnText = submitBtn.innerHTML;

        try {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';

            const examDetails = {
                uniName: document.getElementById('uniName').value,
                semester: document.getElementById('semester').value,
                centre: document.getElementById('centre').value,
                program: document.getElementById('program').value,
                exams: []
            };
            
            const numExams = parseInt(document.getElementById('numExams').value);
            for (let i = 0; i < numExams; i++) {
                examDetails.exams.push({
                    subjectName: document.getElementById(`subjectName_${i}`).value,
                    subjectCode: document.getElementById(`subjectCode_${i}`).value,
                    date: document.getElementById(`examDate_${i}`).value,
                    time: document.getElementById(`examTime_${i}`).value,
                    reportingTime: document.getElementById(`reportingTime_${i}`).value
                });
            }
            
            const result = await postData('/exam-details', examDetails);
            if (result) {
                alert('Exam details saved successfully!');
            } else {
                alert('Failed to save exam details. Check server connection.');
            }
        } catch (err) {
            console.error('Exam setup error:', err);
            alert('Error: ' + err.message);
        } finally {
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalBtnText;
        }
    });
};

const initDownloadForm = () => {
    const downloadForm = document.getElementById('downloadForm');
    if (!downloadForm) return;

    downloadForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const regNumber = document.getElementById('downloadRegNum').value;
        const password = document.getElementById('downloadPassword').value;
        const expectedPassword = `${regNumber}@nist`;
        
        if (password !== expectedPassword) {
            alert('Invalid password!');
            return;
        }
        
        try {
            const applications = await fetchData('/applications');
            const application = (applications || []).find(app => app.regNumber === regNumber && app.status === 'approved');
            
            if (!application) {
                alert('Admit card not found or not approved yet!');
                return;
            }
            
            const examDetails = await fetchData('/exam-details');
            if (!examDetails) {
                alert('Exam details not found! Please contact admin.');
                return;
            }

            const admitCard = {
                studentName: application.name,
                regNumber: application.regNumber,
                rollNumber: application.rollNumber,
                admitCardNumber: `NIST/26/${application.regNumber.slice(-3)}`,
                semester: examDetails.semester,
                program: examDetails.program,
                centre: examDetails.centre,
                exams: examDetails.exams,
                generatedDate: new Date().toLocaleString()
            };
            
            showAdmitCardModal(admitCard);
        } catch (err) {
            alert('Download error: ' + err.message);
        }
    });
};

// --- Core App Logic ---

document.addEventListener('DOMContentLoaded', async () => {
    console.log('App Initializing...');
    initStudentForm();
    initAdminLogin();
    initExamSetup();
    initDownloadForm();
    
    await updateBookingStatus();
    await checkAdminLogin();
    generateExamFields();
    
    const adminDashboard = document.getElementById('adminDashboard');
    if (adminDashboard && adminDashboard.classList.contains('active')) {
        await updateApplicationsList();
    }
});

async function showPage(pageId) {
    document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
    document.getElementById(pageId).classList.add('active');
    
    if (pageId === 'adminDashboard') {
        await updateApplicationsList();
        await updateBookingStatus();
    } else if (pageId === 'mainPage') {
        await updateBookingStatus();
    }
}

function showAdminTab(tabId) {
    document.querySelectorAll('.admin-tab').forEach(tab => tab.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    
    document.getElementById(tabId).classList.add('active');
    if (window.event) {
        window.event.target.classList.add('active');
    }
}

// --- API Helpers ---

async function fetchData(endpoint) {
    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await response.json();
    } catch (err) {
        console.error('Fetch error:', err);
        return null;
    }
}

async function postData(endpoint, data, method = 'POST') {
    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.message || `HTTP ${response.status}`);
        }
        return await response.json();
    } catch (err) {
        console.error('Post error:', err);
        return null;
    }
}

// --- Admin Actions ---

async function updateApplicationsList() {
    const applications = await fetchData('/applications');
    const container = document.getElementById('applicationsList');
    if (!container) return;
    
    if (!applications || applications.length === 0) {
        container.innerHTML = '<p>No applications found.</p>';
        return;
    }
    
    container.innerHTML = applications.map(app => `
        <div class="application-item">
            <h4>${app.name}</h4>
            <p><strong>Reg No:</strong> ${app.regNumber} | <strong>Roll:</strong> ${app.rollNumber}</p>
            <p><strong>Status:</strong> <span class="status ${app.status}">${app.status.toUpperCase()}</span></p>
            <div class="application-actions">
                ${app.status === 'pending' ? `
                    <button class="btn-approve" onclick="handleApplication('${app._id}', 'approved')">Approve</button>
                    <button class="btn-reject" onclick="handleApplication('${app._id}', 'rejected')">Reject</button>
                ` : ''}
            </div>
        </div>
    `).join('');
}

async function handleApplication(appId, status) {
    const result = await postData(`/applications/${appId}`, { status }, 'PATCH');
    if (result) await updateApplicationsList();
}

async function toggleBookingStatus() {
    const isOpen = document.getElementById('bookingOpen').checked;
    await postData('/settings', { key: 'bookingOpen', value: isOpen });
    await updateBookingStatus();
}

async function updateBookingStatus() {
    const isOpen = await fetchData('/settings/bookingOpen');
    const checkbox = document.getElementById('bookingOpen');
    if (checkbox) checkbox.checked = isOpen !== false;
    
    const msg = document.getElementById('formMessage');
    if (msg) {
        msg.innerHTML = isOpen === false ? '<div class="message error">Admit card booking is closed.</div>' : '';
    }
}

async function clearAllData() {
    if (confirm('Clear all data?')) {
        await postData('/clear-all', {});
        location.reload();
    }
}

// --- UI Helpers ---

function generateExamFields() {
    const num = parseInt(document.getElementById('numExams').value) || 0;
    const container = document.getElementById('examFields');
    if (!container) return;
    container.innerHTML = '';
    
    for (let i = 0; i < num; i++) {
        const div = document.createElement('div');
        div.className = 'form-row';
        div.innerHTML = `
            <div class="form-group">
                <label>Subject ${i+1}</label>
                <input type="text" id="subjectName_${i}" required>
            </div>
            <div class="form-group">
                <label>Code ${i+1}</label>
                <input type="text" id="subjectCode_${i}" required>
            </div>
            <div class="form-group">
                <label>Date ${i+1}</label>
                <input type="date" id="examDate_${i}" required>
            </div>
            <div class="form-group">
                <label>Time ${i+1}</label>
                <input type="time" id="examTime_${i}" required>
            </div>
            <div class="form-group">
                <label>Reporting ${i+1}</label>
                <input type="time" id="reportingTime_${i}" required>
            </div>
        `;
        container.appendChild(div);
    }
}

function showAdmitCardModal(card) {
    const examsTable = card.exams.map(e => `
        <tr><td>${e.subjectName}</td><td>${e.subjectCode}</td><td>${e.date}</td><td>${e.time}</td><td>${e.reportingTime}</td></tr>
    `).join('');
    
    document.getElementById('admitCardContent').innerHTML = `
        <div class="admit-card">
            <h1>NIST UNIVERSITY</h1>
            <p>ADMIT CARD</p>
            <div class="student-info">
                <p><strong>Name:</strong> ${card.studentName}</p>
                <p><strong>Reg No:</strong> ${card.regNumber}</p>
            </div>
            <table border="1" style="width:100%">${examsTable}</table>
        </div>
    `;
    document.getElementById('admitCardModal').style.display = 'block';
}

function closeModal() {
    document.getElementById('admitCardModal').style.display = 'none';
}

function showMessage(message, type = 'info') {
    const msgDiv = document.getElementById('formMessage');
    if (!msgDiv) return;
    msgDiv.innerHTML = `<div class="message ${type}">${message}</div>`;
    setTimeout(() => { msgDiv.innerHTML = ''; }, 5000);
}

function checkAdminLogin() {
    if (localStorage.getItem('adminLoggedIn') === 'true') {
        const active = document.querySelector('.page.active');
        if (active && active.id === 'adminLogin') showPage('adminDashboard');
    }
}

function logoutAdmin() {
    localStorage.removeItem('adminLoggedIn');
    showPage('mainPage');
}

window.onclick = (e) => {
    const modal = document.getElementById('admitCardModal');
    if (e.target == modal) closeModal();
};