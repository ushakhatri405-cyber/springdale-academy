// ========================================
// PUBLIC SCHOOL FEES MANAGER - Main App
// ========================================

// DOM Elements
const studentForm = document.getElementById('studentForm');
const studentList = document.getElementById('studentList');
const noStudents = document.getElementById('noStudents');
const generateFeesForm = document.getElementById('generateFeesForm');
const paymentList = document.getElementById('paymentList');
const noPayments = document.getElementById('noPayments');
const totalCollected = document.getElementById('totalCollected');
const totalPending = document.getElementById('totalPending');
const overdueCount = document.getElementById('overdueCount');
const filterStudent = document.getElementById('filterStudent');
const filterStatus = document.getElementById('filterStatus');
const filterMonth = document.getElementById('filterMonth');
const clearAllBtn = document.getElementById('clearAll');
const exportExcelBtn = document.getElementById('exportExcel');
const printReceiptsBtn = document.getElementById('printReceipts');

// ========================================
// DATA MODEL
// ========================================

// Student object structure:
// {
//     id: number,
//     name: string,
//     class: string,
//     rollNo: string,
//     monthlyFee: number,
//     transportFee: number,
//     otherFees: number
// }

// Payment object structure:
// {
//     id: number,
//     studentId: number,
//     month: string (YYYY-MM format),
//     totalAmount: number,
//     dueDate: string (YYYY-MM-DD),
//     paidDate: string (YYYY-MM-DD) or null,
//     status: "Pending" | "Paid" | "Overdue",
//     receiptNo: string,
//     paymentMode: string or null,
//     notes: string
// }

// State - Load from localStorage or start empty
let students = JSON.parse(localStorage.getItem('students')) || [];
let payments = JSON.parse(localStorage.getItem('payments')) || [];

// ========================================
// OLD DATA MIGRATION
// ========================================
function migrateOldData() {
    // Check for old "Mera Khata" transaction data
    const oldTransactions = JSON.parse(localStorage.getItem('transactions')) || [];
    
    if (oldTransactions.length > 0 && students.length === 0) {
        const migrate = confirm(
            `Found ${oldTransactions.length} old transaction records.\n\n` +
            `Would you like to migrate education-related expenses as students?\n` +
            `(Only "education" category expenses will be migrated)`
        );
        
        if (migrate) {
            // Group education expenses by description to create students
            const educationExpenses = oldTransactions.filter(t => 
                t.type === 'expense' && t.category === 'education'
            );
            
            const groupedByDesc = {};
            educationExpenses.forEach(t => {
                if (!groupedByDesc[t.description]) {
                    groupedByDesc[t.description] = [];
                }
                groupedByDesc[t.description].push(t);
            });
            
            // Create students from grouped expenses
            Object.keys(groupedByDesc).forEach((desc, index) => {
                const expenses = groupedByDesc[desc];
                const avgAmount = expenses.reduce((sum, e) => sum + e.amount, 0) / expenses.length;
                
                const student = {
                    id: Date.now() + index,
                    name: desc,
                    class: 'Migrated',
                    rollNo: String(index + 1).padStart(5, '0'),
                    monthlyFee: Math.round(avgAmount),
                    transportFee: 0,
                    otherFees: 0
                };
                
                students.push(student);
                
                // Create payment records for each expense
                expenses.forEach(expense => {
                    const month = expense.date.slice(0, 7); // YYYY-MM
                    const payment = {
                        id: Date.now() + Math.random(),
                        studentId: student.id,
                        month: month,
                        totalAmount: expense.amount,
                        dueDate: expense.date,
                        paidDate: expense.date,
                        status: 'Paid',
                        receiptNo: `OLD-${month.replace('-', '')}-${student.rollNo}`,
                        paymentMode: 'Migrated',
                        notes: 'Migrated from old data'
                    };
                    payments.push(payment);
                });
            });
            
            saveStudents();
            savePayments();
            alert(`Migrated ${students.length} students and ${payments.length} payment records!`);
        }
    }
}

// ========================================
// INITIALIZATION
// ========================================

document.addEventListener('DOMContentLoaded', () => {
    // Migrate old data if needed
    migrateOldData();
    
    // Set default month for fee generation
    const currentDate = new Date();
    const currentMonth = currentDate.toISOString().slice(0, 7); // YYYY-MM format
    document.getElementById('feeMonth').value = currentMonth;
    
    // Populate filter dropdowns
    updateFilterStudent();
    updateFilterMonth();
    
    // Render initial state
    renderStudents();
    renderPayments();
    updateSummary();
    
    // Event listeners
    studentForm.addEventListener('submit', addStudent);
    generateFeesForm.addEventListener('submit', generateMonthlyFees);
    filterStudent.addEventListener('change', renderPayments);
    filterStatus.addEventListener('change', renderPayments);
    filterMonth.addEventListener('change', renderPayments);
    clearAllBtn.addEventListener('click', clearAllData);
    exportExcelBtn.addEventListener('click', exportToExcel);
    printReceiptsBtn.addEventListener('click', printReceipts);
});

// ========================================
// STUDENT MANAGEMENT FUNCTIONS
// ========================================

// Add a new student
function addStudent(e) {
    e.preventDefault();
    
    const student = {
        id: Date.now(),
        name: document.getElementById('studentName').value.trim(),
        class: document.getElementById('studentClass').value.trim(),
        rollNo: document.getElementById('rollNo').value.trim(),
        monthlyFee: parseFloat(document.getElementById('monthlyFee').value) || 0,
        transportFee: parseFloat(document.getElementById('transportFee').value) || 0,
        otherFees: parseFloat(document.getElementById('otherFees').value) || 0
    };
    
    students.push(student);
    saveStudents();
    renderStudents();
    updateFilterStudent();
    
    // Reset form
    studentForm.reset();
    
    alert('Student added successfully!');
}

// Delete a student
function deleteStudent(id) {
    if (confirm('Are you sure you want to delete this student? All their payment records will also be deleted.')) {
        students = students.filter(s => s.id !== id);
        payments = payments.filter(p => p.studentId !== id);
        saveStudents();
        savePayments();
        renderStudents();
        renderPayments();
        updateFilterStudent();
        updateSummary();
    }
}

// Edit a student (toggle edit mode)
function editStudent(id) {
    const student = students.find(s => s.id === id);
    if (!student) return;
    
    // Prompt for new values
    const newName = prompt('Enter student name:', student.name);
    if (newName === null) return;
    
    const newClass = prompt('Enter class:', student.class);
    if (newClass === null) return;
    
    const newRollNo = prompt('Enter roll number:', student.rollNo);
    if (newRollNo === null) return;
    
    const newMonthlyFee = prompt('Enter monthly tuition fee (₹):', student.monthlyFee);
    if (newMonthlyFee === null) return;
    
    const newTransportFee = prompt('Enter transport fee (₹):', student.transportFee);
    if (newTransportFee === null) return;
    
    const newOtherFees = prompt('Enter other fees (₹):', student.otherFees);
    if (newOtherFees === null) return;
    
    // Update student
    student.name = newName.trim() || student.name;
    student.class = newClass.trim() || student.class;
    student.rollNo = newRollNo.trim() || student.rollNo;
    student.monthlyFee = parseFloat(newMonthlyFee) || student.monthlyFee;
    student.transportFee = parseFloat(newTransportFee) || student.transportFee;
    student.otherFees = parseFloat(newOtherFees) || student.otherFees;
    
    saveStudents();
    renderStudents();
    updateFilterStudent();
    
    alert('Student updated successfully!');
}

// Render student list
function renderStudents() {
    studentList.innerHTML = '';
    
    if (students.length === 0) {
        noStudents.style.display = 'block';
        return;
    }
    
    noStudents.style.display = 'none';
    
    students.forEach(student => {
        const li = document.createElement('li');
        li.className = 'student-card';
        
        const totalMonthly = student.monthlyFee + student.transportFee + student.otherFees;
        
        li.innerHTML = `
            <div class="student-details">
                <h4>${student.name}</h4>
                <div class="class-info">Class: ${student.class} | Roll No: ${student.rollNo}</div>
                <div class="fee-info">Monthly Fee: ₹${totalMonthly.toLocaleString('en-IN')} (Tuition: ₹${student.monthlyFee} + Transport: ₹${student.transportFee} + Other: ₹${student.otherFees})</div>
            </div>
            <div class="student-actions">
                <button class="btn-edit" onclick="editStudent(${student.id})">Edit</button>
                <button class="btn-delete" onclick="deleteStudent(${student.id})">Delete</button>
            </div>
        `;
        
        studentList.appendChild(li);
    });
}

// ========================================
// FEE GENERATION FUNCTIONS
// ========================================

// Generate monthly fees for all students
function generateMonthlyFees(e) {
    e.preventDefault();
    
    const month = document.getElementById('feeMonth').value;
    const dueDay = parseInt(document.getElementById('dueDay').value);
    
    if (!month) {
        alert('Please select a month!');
        return;
    }
    
    if (students.length === 0) {
        alert('Please add students first!');
        return;
    }
    
    // Check if fees already exist for this month
    const existingFees = payments.filter(p => p.month === month);
    if (existingFees.length > 0) {
        if (!confirm(`Fees for ${month} already exist. Do you want to generate again? (This will not duplicate)`)) {
            return;
        }
    }
    
    let generatedCount = 0;
    
    // Generate fees for each student
    students.forEach(student => {
        // Check if fee already exists for this student and month
        const existingFee = payments.find(p => p.studentId === student.id && p.month === month);
        if (existingFee) return; // Skip if already exists
        
        const totalAmount = student.monthlyFee + student.transportFee + student.otherFees;
        
        // Create due date (YYYY-MM-DD format)
        const dueDate = `${month}-${String(dueDay).padStart(2, '0')}`;
        
        // Generate receipt number
        const receiptNo = `FEE-${month.replace('-', '')}-${student.rollNo}`;
        
        const payment = {
            id: Date.now() + generatedCount, // Ensure unique IDs
            studentId: student.id,
            month: month,
            totalAmount: totalAmount,
            dueDate: dueDate,
            paidDate: null,
            status: 'Pending',
            receiptNo: receiptNo,
            paymentMode: null,
            notes: ''
        };
        
        payments.push(payment);
        generatedCount++;
    });
    
    savePayments();
    renderPayments();
    updateFilterMonth();
    updateSummary();
    
    alert(`Generated ${generatedCount} fee records for ${month}!`);
}

// ========================================
// PAYMENT MANAGEMENT FUNCTIONS
// ========================================

// Mark a payment as paid
function markAsPaid(id) {
    const payment = payments.find(p => p.id === id);
    if (!payment) return;
    
    const paymentMode = prompt('Enter payment mode (Cash/Online/Cheque):', 'Cash');
    if (paymentMode === null) return;
    
    const paidDate = prompt('Enter payment date (YYYY-MM-DD):', new Date().toISOString().slice(0, 10));
    if (paidDate === null) return;
    
    payment.status = 'Paid';
    payment.paidDate = paidDate;
    payment.paymentMode = paymentMode || 'Cash';
    
    savePayments();
    renderPayments();
    updateSummary();
    
    alert('Payment marked as paid!');
}

// Delete a payment
function deletePayment(id) {
    if (confirm('Are you sure you want to delete this payment record?')) {
        payments = payments.filter(p => p.id !== id);
        savePayments();
        renderPayments();
        updateSummary();
    }
}

// Check and update overdue status
function updateOverdueStatus() {
    const today = new Date().toISOString().slice(0, 10);
    
    payments.forEach(payment => {
        if (payment.status === 'Pending' && payment.dueDate < today) {
            payment.status = 'Overdue';
        }
    });
    
    savePayments();
}

// Render payment list
function renderPayments() {
    updateOverdueStatus(); // Check for overdue payments first
    
    const studentFilter = filterStudent.value;
    const statusFilter = filterStatus.value;
    const monthFilter = filterMonth.value;
    
    let filteredPayments = [...payments];
    
    // Apply filters
    if (studentFilter !== 'all') {
        filteredPayments = filteredPayments.filter(p => p.studentId === parseInt(studentFilter));
    }
    
    if (statusFilter !== 'all') {
        filteredPayments = filteredPayments.filter(p => p.status === statusFilter);
    }
    
    if (monthFilter !== 'all') {
        filteredPayments = filteredPayments.filter(p => p.month === monthFilter);
    }
    
    // Sort by due date (newest first)
    filteredPayments.sort((a, b) => new Date(b.dueDate) - new Date(a.dueDate));
    
    paymentList.innerHTML = '';
    
    if (filteredPayments.length === 0) {
        noPayments.style.display = 'block';
        return;
    }
    
    noPayments.style.display = 'none';
    
    filteredPayments.forEach(payment => {
        const student = students.find(s => s.id === payment.studentId);
        if (!student) return;
        
        const li = document.createElement('li');
        li.className = 'transaction-item';
        
        const dueDate = new Date(payment.dueDate);
        const formattedDueDate = dueDate.toLocaleDateString('en-IN', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
        
        let paidDateHtml = '';
        if (payment.paidDate) {
            const paidDate = new Date(payment.paidDate);
            const formattedPaidDate = paidDate.toLocaleDateString('en-IN', {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
            });
            paidDateHtml = `<br><span class="date">Paid on: ${formattedPaidDate}</span>`;
        }
        
        const statusClass = payment.status.toLowerCase();
        
        li.innerHTML = `
            <div class="transaction-info">
                <h4><span class="student-name">${student.name}</span> - ${payment.month}</h4>
                <span class="fee-type">Receipt: ${payment.receiptNo}</span>
                <span class="date">Due: ${formattedDueDate}</span>
                ${paidDateHtml}
            </div>
            <span class="transaction-amount ${statusClass}">₹${payment.totalAmount.toLocaleString('en-IN')}</span>
            <span class="status-badge ${statusClass}">${payment.status}</span>
            <div class="action-buttons">
                ${payment.status !== 'Paid' ? `<button class="btn-mark-paid" onclick="markAsPaid(${payment.id})">Mark Paid</button>` : ''}
                <button class="btn-delete" onclick="deletePayment(${payment.id})">Delete</button>
            </div>
        `;
        
        paymentList.appendChild(li);
    });
}

// ========================================
// SUMMARY & FILTER FUNCTIONS
// ========================================

// Update summary cards
function updateSummary() {
    // Calculate totals
    const totalCollectedAmount = payments
        .filter(p => p.status === 'Paid')
        .reduce((sum, p) => sum + p.totalAmount, 0);
    
    const totalPendingAmount = payments
        .filter(p => p.status === 'Pending' || p.status === 'Overdue')
        .reduce((sum, p) => sum + p.totalAmount, 0);
    
    const overdueCountValue = payments
        .filter(p => p.status === 'Overdue')
        .length;
    
    // Update display
    totalCollected.textContent = `₹${totalCollectedAmount.toLocaleString('en-IN')}`;
    totalPending.textContent = `₹${totalPendingAmount.toLocaleString('en-IN')}`;
    overdueCount.textContent = overdueCountValue;
}

// Update student filter dropdown
function updateFilterStudent() {
    const currentFilter = filterStudent.value;
    
    filterStudent.innerHTML = '<option value="all">All Students</option>';
    
    students.forEach(student => {
        const option = document.createElement('option');
        option.value = student.id;
        option.textContent = student.name;
        if (student.id.toString() === currentFilter) {
            option.selected = true;
        }
        filterStudent.appendChild(option);
    });
}

// Update month filter dropdown
function updateFilterMonth() {
    const months = [...new Set(payments.map(p => p.month))].sort().reverse();
    const currentFilter = filterMonth.value;
    
    filterMonth.innerHTML = '<option value="all">All Months</option>';
    
    months.forEach(month => {
        const option = document.createElement('option');
        option.value = month;
        option.textContent = formatMonth(month);
        if (month === currentFilter) {
            option.selected = true;
        }
        filterMonth.appendChild(option);
    });
}

// Format month for display (YYYY-MM to "Month YYYY")
function formatMonth(monthString) {
    const [year, month] = monthString.split('-');
    const date = new Date(year, month - 1);
    return date.toLocaleDateString('en-IN', { year: 'numeric', month: 'long' });
}

// ========================================
// STORAGE FUNCTIONS
// ========================================

// Save students to localStorage
function saveStudents() {
    localStorage.setItem('students', JSON.stringify(students));
}

// Save payments to localStorage
function savePayments() {
    localStorage.setItem('payments', JSON.stringify(payments));
}

// Clear all data
function clearAllData() {
    if (confirm('Are you sure you want to clear ALL data? This cannot be undone.')) {
        students = [];
        payments = [];
        saveStudents();
        savePayments();
        renderStudents();
        renderPayments();
        updateFilterStudent();
        updateFilterMonth();
        updateSummary();
    }
}

// ========================================
// EXPORT & PRINT FUNCTIONS
// ========================================

// Export to Excel
function exportToExcel() {
    if (payments.length === 0) {
        alert('No payment records to export!');
        return;
    }
    
    // Prepare data for Excel
    const excelData = payments.map(payment => {
        const student = students.find(s => s.id === payment.studentId);
        return {
            'Student Name': student ? student.name : 'Unknown',
            'Class': student ? student.class : 'Unknown',
            'Roll No': student ? student.rollNo : 'Unknown',
            'Month': formatMonth(payment.month),
            'Total Amount (₹)': payment.totalAmount,
            'Due Date': formatDate(payment.dueDate),
            'Paid Date': payment.paidDate ? formatDate(payment.paidDate) : '-',
            'Status': payment.status,
            'Receipt No': payment.receiptNo,
            'Payment Mode': payment.paymentMode || '-'
        };
    });
    
    // Sort by due date (newest first)
    excelData.sort((a, b) => new Date(b['Due Date']) - new Date(a['Due Date']));
    
    // Add summary rows
    const totalCollected = payments.filter(p => p.status === 'Paid').reduce((sum, p) => sum + p.totalAmount, 0);
    const totalPending = payments.filter(p => p.status !== 'Paid').reduce((sum, p) => sum + p.totalAmount, 0);
    
    excelData.push({});
    excelData.push({ 'Student Name': 'SUMMARY', 'Total Amount (₹)': totalCollected, 'Status': 'Total Collected' });
    excelData.push({ 'Student Name': '', 'Total Amount (₹)': totalPending, 'Status': 'Total Pending' });
    
    // Create workbook
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(excelData);
    
    // Set column widths
    ws['!cols'] = [
        { wch: 20 },  // Student Name
        { wch: 15 },  // Class
        { wch: 10 },  // Roll No
        { wch: 15 },  // Month
        { wch: 15 },  // Total Amount
        { wch: 15 },  // Due Date
        { wch: 15 },  // Paid Date
        { wch: 10 },  // Status
        { wch: 20 },  // Receipt No
        { wch: 12 }   // Payment Mode
    ];
    
    // Add worksheet to workbook
    XLSX.utils.book_append_sheet(wb, ws, 'Fee Payments');
    
    // Generate Excel file and download
    const fileName = `School_Fees_${new Date().toLocaleDateString('en-IN').replace(/\//g, '-')}.xlsx`;
    XLSX.writeFile(wb, fileName);
}

// Print receipts
function printReceipts() {
    const paidPayments = payments.filter(p => p.status === 'Paid');
    
    if (paidPayments.length === 0) {
        alert('No paid receipts to print!');
        return;
    }
    
    // Sort by paid date (newest first)
    const sortedPayments = [...paidPayments].sort((a, b) => new Date(b.paidDate) - new Date(a.paidDate));
    
    // Create print content
    const printContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>Fee Receipts - Springdale Academy</title>
            <style>
                body { font-family: Arial, sans-serif; padding: 20px; }
                h1 { text-align: center; color: #1976D2; margin-bottom: 5px; }
                .subtitle { text-align: center; color: #666; margin-bottom: 30px; }
                .receipt { border: 2px solid #1976D2; border-radius: 10px; padding: 20px; margin-bottom: 30px; page-break-inside: avoid; }
                .receipt-header { text-align: center; border-bottom: 1px solid #ddd; padding-bottom: 15px; margin-bottom: 15px; }
                .receipt-header h2 { color: #1976D2; margin: 0; }
                .receipt-details { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
                .receipt-row { display: flex; justify-content: space-between; padding: 5px 0; border-bottom: 1px dotted #eee; }
                .receipt-row label { font-weight: bold; color: #555; }
                .receipt-row span { color: #333; }
                .receipt-amount { text-align: center; font-size: 1.5rem; font-weight: bold; color: #4CAF50; margin: 20px 0; padding: 15px; background: #E8F5E9; border-radius: 5px; }
                .receipt-footer { text-align: center; font-size: 0.9rem; color: #888; margin-top: 20px; }
                @media print { .receipt { margin: 0; } }
            </style>
        </head>
        <body>
            <h1>Springdale Academy</h1>
            <p class="subtitle">Fee Payment Receipts</p>
            
            ${sortedPayments.map(payment => {
                const student = students.find(s => s.id === payment.studentId);
                return `
                    <div class="receipt">
                        <div class="receipt-header">
                            <h2>Fee Receipt</h2>
                            <p>Receipt No: ${payment.receiptNo}</p>
                        </div>
                        <div class="receipt-details">
                            <div class="receipt-row">
                                <label>Student Name:</label>
                                <span>${student ? student.name : 'Unknown'}</span>
                            </div>
                            <div class="receipt-row">
                                <label>Class:</label>
                                <span>${student ? student.class : 'Unknown'}</span>
                            </div>
                            <div class="receipt-row">
                                <label>Roll No:</label>
                                <span>${student ? student.rollNo : 'Unknown'}</span>
                            </div>
                            <div class="receipt-row">
                                <label>Fee Month:</label>
                                <span>${formatMonth(payment.month)}</span>
                            </div>
                            <div class="receipt-row">
                                <label>Payment Date:</label>
                                <span>${formatDate(payment.paidDate)}</span>
                            </div>
                            <div class="receipt-row">
                                <label>Payment Mode:</label>
                                <span>${payment.paymentMode || 'Cash'}</span>
                            </div>
                        </div>
                        <div class="receipt-amount">
                            Amount Paid: ₹${payment.totalAmount.toLocaleString('en-IN')}
                        </div>
                        <div class="receipt-footer">
                            <p>This is a computer-generated receipt.</p>
                            <p>Generated on: ${new Date().toLocaleDateString('en-IN')}</p>
                        </div>
                    </div>
                `;
            }).join('')}
            
            <script>
                window.onload = function() { window.print(); }
            <\/script>
        </body>
        </html>
    `;
    
    // Open new window and write content
    const printWindow = window.open('', '_blank');
    printWindow.document.write(printContent);
    printWindow.document.close();
}

// ========================================
// UTILITY FUNCTIONS
// ========================================

// Format date for display
function formatDate(dateString) {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

// Format currency for display
function formatCurrency(amount) {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR'
    }).format(amount);
}
